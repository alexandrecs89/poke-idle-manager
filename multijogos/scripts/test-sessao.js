// Prova da leitura dos tokens do Poke Idle World, da renovacao do acesso e da
// leitura das lives com um servidor local simulado. Sem Electron e sem rede.
const http = require('node:http')
const path = require('node:path')
const {
  lerTokens,
  accessTokenDe,
  refreshTokenDe,
  renovarTokens,
  buscarParceirosWorld,
  ErroWorld,
  tokenExpirado,
  tokensUtilizaveis,
} = require(path.resolve(__dirname, '..', 'dist', 'jogos', 'pokeidle-world', 'sessao.js'))

let falhas = 0
function conferir(nome, condicao) {
  console.log((condicao ? 'ok   ' : 'FALHA ') + nome)
  if (!condicao) falhas += 1
}

function jwtComExp(exp) {
  const parte = (valor) => Buffer.from(JSON.stringify(valor)).toString('base64url')
  return parte({ alg: 'HS256' }) + '.' + parte({ exp }) + '.assinatura'
}

const tokens = lerTokens(JSON.stringify({ accessToken: 'abc', refreshToken: 'def' }))
conferir('le json valido', tokens && tokens.accessToken === 'abc')
conferir('accessTokenDe', accessTokenDe(tokens) === 'abc')
conferir('refreshTokenDe', refreshTokenDe(tokens) === 'def')
conferir('json invalido vira null', lerTokens('nao e json') === null)
conferir('string vazia vira null', lerTokens('') === null)
conferir('array vira null', lerTokens('[]') === null)
conferir('token ausente vira vazio', accessTokenDe({}) === '')
conferir('token vencido', tokenExpirado(jwtComExp(1000), 2000_000) === true)
conferir('token valido', tokenExpirado(jwtComExp(2000), 1000_000) === false)
conferir('token opaco nao expira', tokenExpirado('abc.def', Date.now()) === false)

const agoraSeg = Math.floor(Date.now() / 1000)
const futuro = jwtComExp(agoraSeg + 3600)
const passado = jwtComExp(agoraSeg - 3600)
conferir('tokens validos', tokensUtilizaveis(JSON.stringify({ accessToken: passado, refreshToken: futuro })) === true)
conferir('refresh vencido nao serve', tokensUtilizaveis(JSON.stringify({ accessToken: futuro, refreshToken: passado })) === false)
conferir('sem refresh, access vencido nao serve', tokensUtilizaveis(JSON.stringify({ accessToken: passado })) === false)
conferir('sem tokens nao serve', tokensUtilizaveis(JSON.stringify({})) === false)
conferir('json invalido nao serve', tokensUtilizaveis('nao e json') === false)
conferir('token opaco vale', tokensUtilizaveis(JSON.stringify({ accessToken: 'abc', refreshToken: 'def' })) === true)

function resposta(status, corpo) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return corpo
    },
  }
}

async function main() {
  const chamadas = []
  const novo = await renovarTokens(async (url, init) => {
    chamadas.push({ url, init })
    return resposta(200, { accessToken: 'novo', refreshToken: 'novo-refresh' })
  }, 'refresh-antigo')
  conferir('renova com sucesso', novo && novo.accessToken === 'novo' && novo.refreshToken === 'novo-refresh')
  conferir('chama /api/auth/refresh', chamadas.length === 1 && chamadas[0].url === 'https://poke.idleworld.online/api/auth/refresh')
  conferir('envia POST json com refreshToken', chamadas[0].init.method === 'POST' && JSON.parse(chamadas[0].init.body).refreshToken === 'refresh-antigo')
  conferir('mantem refresh antigo se a resposta nao trouxer', (await renovarTokens(async () => resposta(200, { accessToken: 'x' }), 'antigo')).refreshToken === 'antigo')
  conferir('devolve null quando a API recusa', (await renovarTokens(async () => resposta(401, {}), 'r')) === null)
  conferir('devolve null quando a rede falha', (await renovarTokens(async () => { throw new Error('sem rede') }, 'r')) === null)
  conferir('devolve null sem refreshToken', (await renovarTokens(async () => resposta(200, { accessToken: 'x' }), '')) === null)
  conferir('devolve null sem accessToken na resposta', (await renovarTokens(async () => resposta(200, { foo: 1 }), 'r')) === null)

  // Servidor local simulado: confere o fluxo 401 -> refresh -> nova tentativa.
  const pedidos = []
  const servidor = http.createServer((req, res) => {
    let bruto = ''
    req.on('data', (pedaco) => { bruto += pedaco })
    req.on('end', () => {
      pedidos.push({ metodo: req.method, url: req.url, auth: req.headers.authorization || '', corpo: bruto })
      res.setHeader('content-type', 'application/json')
      if (req.url === '/api/auth/refresh' && req.method === 'POST') {
        let dados = {}
        try { dados = JSON.parse(bruto) } catch {}
        if (dados.refreshToken === 'refresh-bom') {
          res.writeHead(200)
          res.end(JSON.stringify({ accessToken: 'access-novo', refreshToken: 'refresh-novo' }))
        } else {
          res.writeHead(401)
          res.end(JSON.stringify({ message: 'refresh invalido' }))
        }
        return
      }
      if (req.url === '/api/live-store/partners' && req.method === 'GET') {
        if (req.headers.authorization === 'Bearer access-bom' || req.headers.authorization === 'Bearer access-novo') {
          res.writeHead(200)
          res.end(JSON.stringify({ partners: [{ platform: 'twitch', login: 'canal_oficial', live: true }] }))
        } else if (req.headers.authorization === 'Bearer access-servidor') {
          res.writeHead(500)
          res.end(JSON.stringify({ message: 'erro interno' }))
        } else {
          res.writeHead(401)
          res.end(JSON.stringify({ message: 'Sessão inválida ou expirada.' }))
        }
        return
      }
      res.writeHead(404)
      res.end('{}')
    })
  })
  await new Promise((resolve) => servidor.listen(0, '127.0.0.1', resolve))
  const porta = servidor.address().port
  const base = 'http://127.0.0.1:' + porta
  const buscar = async (url, init) => {
    const r = await fetch(url, init)
    return { ok: r.ok, status: r.status, json: () => r.json() }
  }

  const renovado = await buscarParceirosWorld(
    { accessToken: 'expirado', refreshToken: 'refresh-bom' },
    buscar,
    base,
  )
  conferir('401 renova e le as lives', renovado.partners.length === 1 && renovado.partners[0].login === 'canal_oficial')
  conferir('devolve tokens novos', renovado.tokensNovos && renovado.tokensNovos.accessToken === 'access-novo')
  conferir(
    'ordem parceiros -> refresh -> parceiros',
    pedidos.map((p) => p.metodo + ' ' + p.url).join(' | ') ===
      'GET /api/live-store/partners | POST /api/auth/refresh | GET /api/live-store/partners',
  )
  conferir('usa o token novo na segunda tentativa', pedidos[2].auth === 'Bearer access-novo')
  conferir('envia o refreshToken no corpo', JSON.parse(pedidos[1].corpo).refreshToken === 'refresh-bom')

  pedidos.length = 0
  const direto = await buscarParceirosWorld({ accessToken: 'access-bom', refreshToken: 'x' }, buscar, base)
  conferir('token bom nao renova', direto.partners.length === 1 && direto.tokensNovos === null && pedidos.length === 1)

  let erro = null
  try {
    await buscarParceirosWorld({ accessToken: 'expirado', refreshToken: 'refresh-ruim' }, buscar, base)
  } catch (e) {
    erro = e
  }
  conferir('refresh ruim vira sessao-expirada', erro instanceof ErroWorld && erro.motivo === 'sessao-expirada' && erro.status === 401)

  erro = null
  try {
    await buscarParceirosWorld(null, buscar, base)
  } catch (e) {
    erro = e
  }
  conferir('sem token vira sem-login', erro instanceof ErroWorld && erro.motivo === 'sem-login')

  erro = null
  try {
    await buscarParceirosWorld({ accessToken: 'access-servidor', refreshToken: 'x' }, buscar, base)
  } catch (e) {
    erro = e
  }
  conferir('HTTP 500 vira servidor', erro instanceof ErroWorld && erro.motivo === 'servidor' && erro.status === 500)

  await new Promise((resolve) => servidor.close(resolve))
  erro = null
  try {
    await buscarParceirosWorld({ accessToken: 'access-bom', refreshToken: 'x' }, buscar, base)
  } catch (e) {
    erro = e
  }
  conferir('sem servidor vira rede', erro instanceof ErroWorld && erro.motivo === 'rede')

  console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.')
  process.exitCode = falhas ? 1 : 0
}

main()

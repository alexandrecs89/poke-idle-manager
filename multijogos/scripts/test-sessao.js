// Prova da leitura dos tokens do Poke Idle World e da renovacao do acesso.
// Sem Electron e sem rede: usa as funcoes de dist/jogos/pokeidle-world/sessao.js.
const path = require('node:path')
const { lerTokens, accessTokenDe, refreshTokenDe, renovarTokens } = require(
  path.resolve(__dirname, '..', 'dist', 'jogos', 'pokeidle-world', 'sessao.js'),
)

let falhas = 0
function conferir(nome, condicao) {
  console.log((condicao ? 'ok   ' : 'FALHA ') + nome)
  if (!condicao) falhas += 1
}

const tokens = lerTokens(JSON.stringify({ accessToken: 'abc', refreshToken: 'def' }))
conferir('le json valido', tokens && tokens.accessToken === 'abc')
conferir('accessTokenDe', accessTokenDe(tokens) === 'abc')
conferir('refreshTokenDe', refreshTokenDe(tokens) === 'def')
conferir('json invalido vira null', lerTokens('nao e json') === null)
conferir('string vazia vira null', lerTokens('') === null)
conferir('array vira null', lerTokens('[]') === null)
conferir('token ausente vira vazio', accessTokenDe({}) === '')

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
  console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.')
  process.exitCode = falhas ? 1 : 0
}

main()

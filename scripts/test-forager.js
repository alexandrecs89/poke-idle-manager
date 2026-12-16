// Prova da busca de empresa na Forager, com servidor falso local.
//
// Uso: npm run build && node scripts/test-forager.js
// Sem Electron, sem rede e sem credito: o fetch so aceita o endereco local.
// Nenhum dado pessoal real e usado nos testes.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { FORAGER_API_URL, limparDominio, buscarEmpresaPorDominio } = require(
  path.resolve(__dirname, '..', 'dist', 'forager.js'),
)

let falhas = 0
function conferir(nome, condicao) {
  if (condicao) {
    console.log('ok   ' + nome)
    return
  }
  falhas += 1
  console.log('FALHA ' + nome)
}

const ENV_TESTE = { FORAGER_API_KEY: 'chave-de-teste-local', FORAGER_ACCOUNT_ID: '12345' }
const EMPRESA_MOCK = {
  id: 42,
  name: 'Empresa Exemplo Ltda',
  domain: 'exemplo.com',
  website: 'https://exemplo.com',
  description: 'Empresa de teste local',
  employees_range: '51-200',
  location: { id: 7, name: 'Sao Paulo' },
  email: 'nao-deve-passar@exemplo.com',
  phone: '+550000000000',
}

let cenario = 'ok'
let ultimoPedido = null

function responderJson(res, status, corpo) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(corpo))
}

const servidor = http.createServer((req, res) => {
  let corpo = ''
  req.on('data', (pedaco) => {
    corpo += pedaco
  })
  req.on('end', () => {
    ultimoPedido = { metodo: req.method, url: req.url, cabecalhos: req.headers, corpo }
    if (cenario === 'atraso') {
      setTimeout(() => responderJson(res, 200, { search_results: [], total_search_results: 0 }), 300)
      return
    }
    if (cenario === 'ok') {
      responderJson(res, 200, { search_results: [EMPRESA_MOCK], total_search_results: 1 })
      return
    }
    if (cenario === 'vazio') {
      responderJson(res, 200, { search_results: [], total_search_results: 0 })
      return
    }
    if (cenario === 'json-invalido') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end('isto nao e json')
      return
    }
    if (cenario === 'sem-campos') {
      responderJson(res, 200, { total_search_results: 0 })
      return
    }
    responderJson(res, Number(cenario), { detail: 'erro de teste' })
  })
})

function iniciarServidor() {
  return new Promise((resolve, reject) => {
    servidor.once('error', reject)
    servidor.listen(0, '127.0.0.1', () => resolve(servidor.address().port))
  })
}

function fetchLocal(base) {
  return (url, init) => {
    if (!url.startsWith(base + '/')) {
      throw new Error('teste tentou sair do servidor local: ' + url)
    }
    return fetch(url, init)
  }
}

async function main() {
  const porta = await iniciarServidor()
  const base = 'http://127.0.0.1:' + porta
  const fetchFalso = fetchLocal(base)
  const opcoes = { fetch: fetchFalso, env: ENV_TESTE, urlBase: base, timeoutMs: 1000 }

  // 1. Endereco oficial, chave fora do renderer/preload e limpeza do dominio.
  conferir('endereco oficial da Forager', FORAGER_API_URL === 'https://api-v2.forager.ai')
  const raiz = path.resolve(__dirname, '..')
  const arquivosInterface = [
    path.join(raiz, 'src', 'preload.ts'),
    ...fs.readdirSync(path.join(raiz, 'renderer')).map((nome) => path.join(raiz, 'renderer', nome)),
  ].filter((arquivo) => /\.(ts|js|html)$/.test(arquivo))
  const segredo = /FORAGER_API_KEY|FORAGER_ACCOUNT_ID|X-API-KEY|api-v2\.forager\.ai/i
  const vazou = arquivosInterface.filter((arquivo) => segredo.test(fs.readFileSync(arquivo, 'utf8')))
  conferir('preload e renderer nao citam a chave nem o endereco da Forager', vazou.length === 0)
  conferir('dominio com https e caminho vira so o dominio', limparDominio('https://Exemplo.com/contato?x=1') === 'exemplo.com')

  // 2. Resposta valida: usa o caminho documentado, o cabecalho X-API-KEY e o corpo certo.
  cenario = 'ok'
  const achado = await buscarEmpresaPorDominio('exemplo.com', opcoes)
  conferir('pedido usa POST no caminho da organization_search', ultimoPedido.metodo === 'POST' && ultimoPedido.url === '/api/12345/datastorage/organization_search/')
  conferir('pedido manda o cabecalho X-API-KEY', ultimoPedido.cabecalhos['x-api-key'] === 'chave-de-teste-local')
  conferir('pedido manda Content-Type JSON', String(ultimoPedido.cabecalhos['content-type']).includes('application/json'))
  conferir('pedido filtra pelo dominio na pagina 0', ultimoPedido.corpo === JSON.stringify({ domains: ['exemplo.com'], page: 0 }))
  conferir('resposta valida devolve a empresa', achado.ok === true && achado.empresa !== null)
  conferir('campos publicos da empresa sao lidos', achado.ok && achado.empresa.nome === 'Empresa Exemplo Ltda' && achado.empresa.dominio === 'exemplo.com' && achado.empresa.cidade === 'Sao Paulo' && achado.empresa.id === 42)
  conferir('campos fora da lista nao passam', achado.ok && !('email' in achado.empresa) && !('phone' in achado.empresa))

  // 3. Sem registro: resposta 200 com lista vazia.
  cenario = 'vazio'
  const vazio = await buscarEmpresaPorDominio('sem-registro.exemplo.com', opcoes)
  conferir('sem registro devolve empresa nula', vazio.ok === true && vazio.empresa === null)

  // 4. Erros de autenticacao.
  cenario = '401'
  const semChave = await buscarEmpresaPorDominio('exemplo.com', opcoes)
  conferir('401 vira chave_invalida', semChave.ok === false && semChave.erro === 'chave_invalida' && semChave.status === 401)
  cenario = '403'
  const semAcesso = await buscarEmpresaPorDominio('exemplo.com', opcoes)
  conferir('403 vira acesso_negado', semAcesso.ok === false && semAcesso.erro === 'acesso_negado' && semAcesso.status === 403)
  cenario = '429'
  const semLimite = await buscarEmpresaPorDominio('exemplo.com', opcoes)
  conferir('429 vira limite_tentativas', semLimite.ok === false && semLimite.erro === 'limite_tentativas' && semLimite.status === 429)

  // 5. Creditos esgotados.
  cenario = '402'
  const semCreditos = await buscarEmpresaPorDominio('exemplo.com', opcoes)
  conferir('402 vira sem_creditos', semCreditos.ok === false && semCreditos.erro === 'sem_creditos' && semCreditos.status === 402)

  // 6. Outros erros do servidor.
  cenario = '400'
  const pedidoRuim = await buscarEmpresaPorDominio('exemplo.com', opcoes)
  conferir('400 vira requisicao_invalida', pedidoRuim.ok === false && pedidoRuim.erro === 'requisicao_invalida' && pedidoRuim.status === 400)
  cenario = '500'
  const erroServidor = await buscarEmpresaPorDominio('exemplo.com', opcoes)
  conferir('500 vira http com status', erroServidor.ok === false && erroServidor.erro === 'http' && erroServidor.status === 500)
  cenario = 'json-invalido'
  const jsonRuim = await buscarEmpresaPorDominio('exemplo.com', opcoes)
  conferir('200 sem JSON vira resposta_invalida', jsonRuim.ok === false && jsonRuim.erro === 'resposta_invalida')
  cenario = 'sem-campos'
  const semCampos = await buscarEmpresaPorDominio('exemplo.com', opcoes)
  conferir('200 sem search_results vira resposta_invalida', semCampos.ok === false && semCampos.erro === 'resposta_invalida')

  // 7. Tempo esgotado: servidor demora mais que o limite.
  cenario = 'atraso'
  const atraso = await buscarEmpresaPorDominio('exemplo.com', { ...opcoes, timeoutMs: 50 })
  conferir('demora acima do limite vira tempo_esgotado', atraso.ok === false && atraso.erro === 'tempo_esgotado')
  await new Promise((resolve) => setTimeout(resolve, 350))

  // 8. Configuracao ausente ou invalida: nada e enviado.
  cenario = 'ok'
  ultimoPedido = null
  const semEnv = await buscarEmpresaPorDominio('exemplo.com', { fetch: fetchFalso, env: {}, urlBase: base })
  conferir('sem chave vira configuracao', semEnv.ok === false && semEnv.erro === 'configuracao' && ultimoPedido === null)
  const contaInvalida = await buscarEmpresaPorDominio('exemplo.com', { fetch: fetchFalso, env: { ...ENV_TESTE, FORAGER_ACCOUNT_ID: '12/../' }, urlBase: base })
  conferir('account id fora do formato vira configuracao', contaInvalida.ok === false && contaInvalida.erro === 'configuracao' && ultimoPedido === null)
  const dominioRuim = await buscarEmpresaPorDominio('nao e dominio', opcoes)
  conferir('dominio invalido nao faz pedido', dominioRuim.ok === false && dominioRuim.erro === 'dominio_invalido' && ultimoPedido === null)

  // 9. Sem conexao: porta fechada.
  const portaFechada = await new Promise((resolve) => {
    const tmp = http.createServer()
    tmp.listen(0, '127.0.0.1', () => {
      const p = tmp.address().port
      tmp.close(() => resolve(p))
    })
  })
  const semRede = await buscarEmpresaPorDominio('exemplo.com', {
    fetch: (url, init) => fetch(url, init),
    env: ENV_TESTE,
    urlBase: 'http://127.0.0.1:' + portaFechada,
    timeoutMs: 1000,
  })
  conferir('porta fechada vira sem_conexao', semRede.ok === false && semRede.erro === 'sem_conexao')

  servidor.closeAllConnections()
  servidor.close()

  if (falhas) {
    console.log('\n' + falhas + ' teste(s) falharam.')
    process.exit(1)
  }
  console.log('\nTodos os testes passaram.')
}

main().catch((erro) => {
  console.error(erro)
  try {
    servidor.closeAllConnections()
    servidor.close()
  } catch {}
  process.exit(1)
})

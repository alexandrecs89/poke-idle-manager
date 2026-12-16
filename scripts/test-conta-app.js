// Testa os fluxos novos da conta do app contra um servidor falso local.
//
// Uso: npm run build && node scripts/test-conta-app.js
//
// O servidor falso imita web/conta.php. O app roda no Electron com uma pasta
// de dados temporaria e fala com o servidor falso. O teste cobre: cadastro,
// bloqueio de skin ate confirmar o e-mail, reenvio, sincronizacao de ajustes,
// cor de destaque, idioma espanhol e o link de senha.
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const net = require('node:net')
const { spawn } = require('node:child_process')
const { randomBytes } = require('node:crypto')

const raiz = path.resolve(__dirname, '..')
const webDir = path.join(raiz, 'web')
const electron = require('electron')
const EMAIL = 'ana@exemplo.test'
const SENHA = 'senha-forte-1'
const SENHA_NOVA = 'nova-senha-123'
const SENHA_APP = 'senha-app-456'

let falhas = 0
function conferir(nome, condicao, detalhe) {
  if (condicao) {
    console.log('ok   ' + nome)
    return true
  }
  falhas += 1
  console.log('FALHA ' + nome + (detalhe === undefined ? '' : ' :: ' + JSON.stringify(detalhe)))
  return false
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------- servidor falso (imita web/conta.php) ----------
const SKINS = ['claro', 'escuro', 'win95', 'xp', 'pokemon', 'gbc']
const TEMAS = ['claro', 'escuro']
const CORES = ['tijolo', 'azul', 'verde', 'roxo', 'laranja']
const IDIOMAS = ['pt', 'en', 'es']

const estado = {
  contas: [],
  sessoes: {},
  verificacoes: {},
  redefinicoes: {},
  emails: [],
  acoes: [],
}

function limparAjustes(entrada) {
  const out = {}
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return out
  if (['grid', 'spotlight', 'single'].includes(entrada.layout)) out.layout = entrada.layout
  if (['left', 'right', 'top', 'bottom'].includes(entrada.sidebarPosition)) {
    out.sidebarPosition = entrada.sidebarPosition
  }
  if (typeof entrada.compact === 'boolean') out.compact = entrada.compact
  if (typeof entrada.autoBonus === 'boolean') out.autoBonus = entrada.autoBonus
  if (entrada.alerts && typeof entrada.alerts === 'object') {
    const al = entrada.alerts
    const alerts = {}
    if (Number.isFinite(Number(al.potions))) alerts.potions = Math.max(0, Math.min(9999, Math.trunc(Number(al.potions))))
    if (Number.isFinite(Number(al.balls))) alerts.balls = Math.max(0, Math.min(9999, Math.trunc(Number(al.balls))))
    if (['painel', 'notificacao', 'ambos'].includes(al.mode)) alerts.mode = al.mode
    if (Object.keys(alerts).length) out.alerts = alerts
  }
  return out
}

function skinPermitida(conta, skin) {
  return SKINS.includes(skin) && (TEMAS.includes(skin) || Boolean(conta.email_verificado))
}

function publico(conta) {
  const confirmado = Boolean(conta.email_verificado)
  let skin = SKINS.includes(conta.skin) ? conta.skin : 'claro'
  if (!confirmado && !TEMAS.includes(skin)) skin = 'claro'
  const ajustes = limparAjustes(conta.ajustes || {})
  if (IDIOMAS.includes(conta.idioma)) ajustes.idioma = conta.idioma
  return {
    id: conta.id,
    email: conta.email,
    nome: conta.nome || '',
    skin,
    tema: TEMAS.includes(conta.tema) ? conta.tema : 'claro',
    cor: confirmado && CORES.includes(conta.cor) ? conta.cor : 'tijolo',
    idioma: IDIOMAS.includes(conta.idioma) ? conta.idioma : 'pt',
    email_verificado: confirmado,
    ajustes,
    criado: conta.criado || '',
  }
}

function acharContaPorEmail(email) {
  return estado.contas.find((c) => c.email === email) || null
}
function acharContaPorId(id) {
  return estado.contas.find((c) => c.id === id) || null
}
function novoToken() {
  return randomBytes(32).toString('hex')
}
function criarSessao(conta) {
  const token = novoToken()
  estado.sessoes[token] = { conta: conta.id, expira: Date.now() + 30 * 86400_000 }
  return token
}
function sessaoValida(token) {
  const s = estado.sessoes[token]
  if (!s || s.expira < Date.now()) return null
  return acharContaPorId(s.conta)
}
function enviarEmail(tipo, conta, assunto, token, codigo) {
  const pagina = tipo === 'reset' ? 'recuperar-senha.html' : 'verificar-email.html'
  const link = 'https://pokeidlemanager.com/' + pagina + '?token=' + token
  const texto =
    'Ola,\n\n' +
    (tipo === 'reset'
      ? 'No navegador: ' + link + '\n\nNo app, use o codigo: ' + codigo + '\n'
      : 'Use este link:\n' + link + '\n')
  estado.emails.push({
    tipo,
    para: conta.email,
    assunto,
    token,
    codigo: codigo || '',
    link,
    texto,
  })
}
function removerTokens(chave, idConta) {
  for (const [token, item] of Object.entries(estado[chave])) {
    if (item && item.conta === idConta) delete estado[chave][token]
  }
}
function removerSessoes(idConta) {
  for (const [token, item] of Object.entries(estado.sessoes)) {
    if (item && item.conta === idConta) delete estado.sessoes[token]
  }
}

function tratarConta(dados) {
  const acao = String(dados.acao || '')
  estado.acoes.push({ acao, dados })
  const email = String(dados.email || '').trim().toLowerCase()
  const senha = String(dados.senha || '')
  const token = String(dados.token || '')

  if (acao === 'registrar') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return { status: 400, corpo: { ok: false, erro: 'e-mail invalido' } }
    }
    if (senha.length < 8 || senha.length > 72) {
      return { status: 400, corpo: { ok: false, erro: 'a senha precisa ter de 8 a 72 caracteres' } }
    }
    if (acharContaPorEmail(email)) {
      return { status: 409, corpo: { ok: false, erro: 'ja existe uma conta com este e-mail' } }
    }
    const conta = {
      id: randomBytes(12).toString('hex'),
      email,
      nome: String(dados.nome || '').trim().slice(0, 40),
      senha,
      skin: TEMAS.includes(dados.skin) ? dados.skin : 'claro',
      tema: TEMAS.includes(dados.tema) ? dados.tema : 'claro',
      cor: 'tijolo',
      idioma: 'pt',
      email_verificado: false,
      ajustes: {},
      criado: new Date().toISOString(),
    }
    estado.contas.push(conta)
    const sessao = criarSessao(conta)
    const tokenVerificacao = novoToken()
    estado.verificacoes[tokenVerificacao] = { conta: conta.id, expira: Date.now() + 24 * 3600_000 }
    enviarEmail('verificacao', conta, 'Confirme o seu e-mail no Poke Idle Manager', tokenVerificacao)
    return { status: 200, corpo: { ok: true, token: sessao, usuario: publico(conta), email_enviado: true } }
  }

  if (acao === 'entrar') {
    const conta = acharContaPorEmail(email)
    if (!conta || conta.senha !== senha) {
      return { status: 401, corpo: { ok: false, erro: 'e-mail ou senha incorretos' } }
    }
    const sessao = criarSessao(conta)
    return { status: 200, corpo: { ok: true, token: sessao, usuario: publico(conta) } }
  }

  if (acao === 'verificar') {
    const item = estado.verificacoes[token]
    if (!item || item.expira < Date.now() || !acharContaPorId(item.conta)) {
      return { status: 400, corpo: { ok: false, erro: 'link invalido ou vencido' } }
    }
    const conta = acharContaPorId(item.conta)
    conta.email_verificado = true
    removerTokens('verificacoes', conta.id)
    return { status: 200, corpo: { ok: true } }
  }

  if (acao === 'reenviar-verificacao') {
    const conta = acharContaPorEmail(email)
    if (conta && !conta.email_verificado) {
      const novo = novoToken()
      estado.verificacoes[novo] = { conta: conta.id, expira: Date.now() + 24 * 3600_000 }
      enviarEmail('verificacao', conta, 'Confirme o seu e-mail no Poke Idle Manager', novo)
    }
    return { status: 200, corpo: { ok: true } }
  }

  if (acao === 'pedir-reset') {
    const conta = acharContaPorEmail(email)
    if (conta) {
      removerTokens('redefinicoes', conta.id)
      const novo = novoToken()
      const codigo = String(Math.floor(Math.random() * 100000000)).padStart(8, '0')
      estado.redefinicoes[novo] = { conta: conta.id, expira: Date.now() + 60 * 60_000, codigo }
      enviarEmail('reset', conta, 'Trocar a senha da conta do Poke Idle Manager', novo, codigo)
    }
    return { status: 200, corpo: { ok: true } }
  }

  if (acao === 'redefinir') {
    if (senha.length < 8 || senha.length > 72) {
      return { status: 400, corpo: { ok: false, erro: 'a senha precisa ter de 8 a 72 caracteres' } }
    }
    const codigo = String(dados.codigo || '').trim()
    let item = null
    if (token) {
      item = estado.redefinicoes[token] || null
    } else if (email && /^[0-9]{8}$/.test(codigo)) {
      const contaPorEmail = acharContaPorEmail(email)
      if (contaPorEmail) {
        item =
          Object.values(estado.redefinicoes).find(
            (x) => x && x.conta === contaPorEmail.id && x.codigo === codigo,
          ) || null
      }
    }
    if (!item || item.expira < Date.now() || !acharContaPorId(item.conta)) {
      return { status: 400, corpo: { ok: false, erro: 'link ou codigo invalido ou vencido' } }
    }
    const conta = acharContaPorId(item.conta)
    conta.senha = senha
    conta.email_verificado = true
    removerTokens('redefinicoes', conta.id)
    removerSessoes(conta.id)
    return { status: 200, corpo: { ok: true } }
  }

  if (acao === 'estado' || acao === 'atualizar' || acao === 'fechar-outras' || acao === 'sair' || acao === 'apagar') {
    const conta = sessaoValida(token)
    if (!conta) {
      return { status: 401, corpo: { ok: false, erro: 'sessao expirada; entre de novo' } }
    }
    if (acao === 'estado') {
      return { status: 200, corpo: { ok: true, usuario: publico(conta) } }
    }
    if (acao === 'atualizar') {
      if (!conta.email_verificado) {
        if (!TEMAS.includes(conta.skin)) conta.skin = 'claro'
        conta.cor = 'tijolo'
      }
      if (skinPermitida(conta, dados.skin)) conta.skin = dados.skin
      if (TEMAS.includes(dados.tema)) conta.tema = dados.tema
      if (conta.email_verificado && CORES.includes(dados.cor)) conta.cor = dados.cor
      if (IDIOMAS.includes(dados.idioma)) conta.idioma = dados.idioma
      if (dados.ajustes && typeof dados.ajustes === 'object') {
        conta.ajustes = { ...(conta.ajustes || {}), ...limparAjustes(dados.ajustes) }
      }
      return { status: 200, corpo: { ok: true, usuario: publico(conta) } }
    }
    if (acao === 'fechar-outras') {
      let fechadas = 0
      for (const [outro, sessao] of Object.entries(estado.sessoes)) {
        if (outro !== token && sessao && sessao.conta === conta.id) {
          delete estado.sessoes[outro]
          fechadas += 1
        }
      }
      return { status: 200, corpo: { ok: true, fechadas } }
    }
    if (acao === 'sair') {
      delete estado.sessoes[token]
      return { status: 200, corpo: { ok: true } }
    }
    // apagar
    removerSessoes(conta.id)
    removerTokens('verificacoes', conta.id)
    removerTokens('redefinicoes', conta.id)
    estado.contas = estado.contas.filter((c) => c.id !== conta.id)
    return { status: 200, corpo: { ok: true } }
  }

  return { status: 400, corpo: { ok: false, erro: 'acao invalida' } }
}

function responderJson(res, status, corpo) {
  const texto = JSON.stringify(corpo)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(texto),
    'Cache-Control': 'no-store',
  })
  res.end(texto)
}

const ESTATICOS = {
  '/recuperar-senha.html': ['recuperar-senha.html', 'text/html; charset=utf-8'],
  '/verificar-email.html': ['verificar-email.html', 'text/html; charset=utf-8'],
  '/estilo.css': ['estilo.css', 'text/css; charset=utf-8'],
  '/tema.js': ['tema.js', 'text/javascript; charset=utf-8'],
}

function lerCorpo(req) {
  return new Promise((resolve) => {
    const partes = []
    req.on('data', (c) => partes.push(c))
    req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')))
  })
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  const rota = url.pathname

  if (req.method === 'GET' && ESTATICOS[rota]) {
    const [arquivo, tipo] = ESTATICOS[rota]
    const cheio = path.join(webDir, arquivo)
    if (!fs.existsSync(cheio)) {
      res.writeHead(404)
      return res.end('nao encontrado')
    }
    res.writeHead(200, { 'Content-Type': tipo })
    return res.end(fs.readFileSync(cheio))
  }
  if (req.method === 'GET' && rota === '/__debug/state') {
    return responderJson(res, 200, {
      contas: estado.contas,
      emails: estado.emails,
      acoes: estado.acoes,
      sessoes: Object.keys(estado.sessoes),
      verificacoes: Object.keys(estado.verificacoes),
      redefinicoes: Object.keys(estado.redefinicoes),
    })
  }
  if (req.method === 'POST' && rota === '/__debug/account') {
    const bruto = await lerCorpo(req)
    let corpo = {}
    try {
      corpo = JSON.parse(bruto)
    } catch {
      return responderJson(res, 400, { ok: false })
    }
    const conta = acharContaPorEmail(String(corpo.email || '').trim().toLowerCase())
    if (!conta) return responderJson(res, 404, { ok: false })
    if (SKINS.includes(corpo.skin)) conta.skin = corpo.skin
    if (TEMAS.includes(corpo.tema)) conta.tema = corpo.tema
    if (CORES.includes(corpo.cor)) conta.cor = corpo.cor
    if (IDIOMAS.includes(corpo.idioma)) conta.idioma = corpo.idioma
    if (typeof corpo.email_verificado === 'boolean') conta.email_verificado = corpo.email_verificado
    if (corpo.ajustes && typeof corpo.ajustes === 'object') {
      conta.ajustes = { ...(conta.ajustes || {}), ...limparAjustes(corpo.ajustes) }
    }
    return responderJson(res, 200, { ok: true, usuario: publico(conta) })
  }
  if (req.method === 'GET' && rota === '/latest.json') {
    return responderJson(res, 200, { version: '0.1.10', url: '' })
  }
  if (req.method === 'GET' && rota === '/dados.json') {
    return responderJson(res, 200, { parceiros: [], streamers: [] })
  }
  if (req.method === 'POST' && (rota === '/contar.php' || rota === '/relato.php')) {
    await lerCorpo(req)
    return responderJson(res, 200, { ok: true })
  }
  if (rota === '/conta.php') {
    if (req.method !== 'POST') return responderJson(res, 405, { ok: false, erro: 'use POST' })
    const bruto = await lerCorpo(req)
    let dados
    try {
      dados = JSON.parse(bruto)
    } catch {
      return responderJson(res, 400, { ok: false, erro: 'corpo invalido' })
    }
    if (!dados || typeof dados !== 'object') return responderJson(res, 400, { ok: false, erro: 'corpo invalido' })
    const r = tratarConta(dados)
    return responderJson(res, r.status, r.corpo)
  }
  res.writeHead(404)
  res.end('nao encontrado')
})

function portaFalsa() {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.once('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port
      s.close(() => resolve(p))
    })
  })
}

// ---------- CDP para falar com a pagina do app ----------
class Cdp {
  constructor(ws) {
    this.ws = ws
    this.proximo = 0
    this.pendentes = new Map()
    ws.onmessage = (evento) => {
      let data
      try {
        data = JSON.parse(evento.data)
      } catch {
        return
      }
      if (!data.id || !this.pendentes.has(data.id)) return
      const { resolve, reject } = this.pendentes.get(data.id)
      this.pendentes.delete(data.id)
      if (data.error) reject(new Error(data.error.message || 'erro CDP'))
      else resolve(data.result)
    }
    ws.onclose = () => {
      for (const { reject } of this.pendentes.values()) reject(new Error('CDP fechado'))
      this.pendentes.clear()
    }
  }

  send(method, params) {
    return new Promise((resolve, reject) => {
      const id = ++this.proximo
      const relogio = setTimeout(() => {
        this.pendentes.delete(id)
        reject(new Error('tempo esgotado no CDP: ' + method))
      }, 20000)
      this.pendentes.set(id, {
        resolve: (v) => {
          clearTimeout(relogio)
          resolve(v)
        },
        reject: (e) => {
          clearTimeout(relogio)
          reject(e)
        },
      })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  async evaluate(expression) {
    let ultimoErro = null
    for (let tentativa = 0; tentativa < 40; tentativa += 1) {
      try {
        const r = await this.send('Runtime.evaluate', {
          expression,
          awaitPromise: true,
          returnByValue: true,
          userGesture: true,
        })
        if (r.exceptionDetails) {
          const texto =
            r.exceptionDetails.exception && r.exceptionDetails.exception.description
              ? r.exceptionDetails.exception.description
              : r.exceptionDetails.text || 'erro na pagina'
          if (/Execution context was destroyed|Cannot find context/i.test(texto)) {
            await sleep(150)
            continue
          }
          throw new Error(texto)
        }
        return r.result ? r.result.value : undefined
      } catch (erro) {
        ultimoErro = erro
        if (/Execution context was destroyed|Cannot find context|CDP fechado/i.test(String(erro && erro.message))) {
          await sleep(150)
          continue
        }
        throw erro
      }
    }
    throw ultimoErro || new Error('pagina sem contexto')
  }

  close() {
    try {
      this.ws.close()
    } catch {
      // ja fechado
    }
  }
}

async function listarAlvos(portaCdp) {
  try {
    const r = await fetch('http://127.0.0.1:' + portaCdp + '/json/list')
    if (!r.ok) return []
    return await r.json()
  } catch {
    return []
  }
}

async function conectarCdp(portaCdp, limiteMs = 30000) {
  const inicio = Date.now()
  while (Date.now() - inicio < limiteMs) {
    const alvos = await listarAlvos(portaCdp)
    const alvo = alvos.find((a) => a.type === 'page' && /renderer[\\/]index\.html/.test(a.url || ''))
    if (alvo && alvo.webSocketDebuggerUrl) {
      const ws = new WebSocket(alvo.webSocketDebuggerUrl)
      await new Promise((resolve, reject) => {
        const relogio = setTimeout(() => reject(new Error('WebSocket sem resposta')), 5000)
        ws.onopen = () => {
          clearTimeout(relogio)
          resolve()
        }
        ws.onerror = () => {
          clearTimeout(relogio)
          reject(new Error('WebSocket com erro'))
        }
      })
      return new Cdp(ws)
    }
    await sleep(200)
  }
  throw new Error('nao achei a janela do app no CDP')
}

function pageScript(corpo) {
  return `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const waitFor = async (fn, ms = 8000) => {
      const inicio = Date.now();
      while (Date.now() - inicio < ms) {
        try {
          const v = fn();
          if (v) return v;
        } catch (e) {}
        await sleep(60);
      }
      return null;
    };
    ${corpo}
  })()`
}

let appProc = null
let paginaProc = null
let cdp = null
let userData = null
let abrirLog = ''
let saidaGlobal = ''

async function main() {
  await new Promise((resolve) => servidor.listen(0, '127.0.0.1', resolve))
  const porta = servidor.address().port
  const portaCdp = await portaFalsa()
  userData = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-conta-teste-'))
  abrirLog = path.join(userData, 'abrir.log')

  const env = {
    ...process.env,
    PIM_DEBUG: '1',
    PIM_DEBUG_PORT: String(portaCdp),
    PIM_CONTA_URL: 'http://127.0.0.1:' + porta + '/conta.php',
    PIM_CONTAR_URL: 'http://127.0.0.1:' + porta + '/contar.php',
    PIM_RELATO_URL: 'http://127.0.0.1:' + porta + '/relato.php',
    PIM_UPDATE_URL: 'http://127.0.0.1:' + porta + '/latest.json',
    PIM_DADOS_URL: 'http://127.0.0.1:' + porta + '/dados.json',
    PIM_ABRIR_LOG: abrirLog,
  }

  appProc = spawn(electron, ['.', '--conta-test', userData], {
    cwd: raiz,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let saidaApp = ''
  appProc.stdout.on('data', (d) => {
    saidaApp += String(d)
    saidaGlobal += String(d)
  })
  appProc.stderr.on('data', (d) => {
    saidaApp += String(d)
    saidaGlobal += String(d)
  })

  const postConta = async (corpo) => {
    const r = await fetch('http://127.0.0.1:' + porta + '/conta.php', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(corpo),
    })
    let dados = {}
    try {
      dados = await r.json()
    } catch {
      dados = {}
    }
    return { status: r.status, dados }
  }

  const contaAtual = () => estado.contas.find((c) => c.email === EMAIL) || null
  const esperarServidor = async (condicao, nome, limiteMs = 7000) => {
    const inicio = Date.now()
    while (Date.now() - inicio < limiteMs) {
      try {
        if (condicao()) return true
      } catch {
        // segue tentando
      }
      await sleep(100)
    }
    console.log('FALHA tempo esgotado no servidor: ' + nome)
    falhas += 1
    return false
  }

  cdp = await conectarCdp(portaCdp)
  const esperarExpressao = async (expr, nome, limiteMs = 15000) => {
    const inicio = Date.now()
    while (Date.now() - inicio < limiteMs) {
      try {
        const v = await cdp.evaluate(expr)
        if (v) return v
      } catch {
        // pagina carregando
      }
      await sleep(150)
    }
    throw new Error('tempo esgotado: ' + nome)
  }
  const recarregarApp = async () => {
    try {
      await cdp.evaluate('setTimeout(() => location.reload(), 10); true')
    } catch {
      // a pagina pode cair no meio do reload
    }
    cdp.close()
    cdp = null
    await sleep(700)
    cdp = await conectarCdp(portaCdp)
    try {
      await esperarExpressao(
        'document.readyState === "complete" && !!document.body && document.body.dataset.app === "ready"',
        'app pronto depois do reload',
      )
    } catch (erro) {
      let info = ''
      try {
        info = await cdp.evaluate(
          'JSON.stringify({ url: location.href, ready: document.readyState, app: document.body && document.body.dataset.app, texto: document.body ? document.body.textContent.slice(0, 160) : "" })',
        )
      } catch (e) {
        info = String(e && e.message)
      }
      throw new Error(erro.message + ' :: ' + info)
    }
  }

  // 1. App abre sem conta.
  const inicial = await cdp.evaluate(
    pageScript(`
      const ok = await waitFor(() => document.body.dataset.app === 'ready' && !!document.getElementById('conta'), 15000);
      return { ok: Boolean(ok), botaoConta: document.getElementById('conta').textContent, lang: document.documentElement.lang, barraVisivel: !document.getElementById('email-bar').hidden };
    `),
  )
  conferir('app abriu a interface', inicial.ok === true, inicial)
  conferir('app comeca sem conta', inicial.botaoConta === 'Entrar', inicial)
  conferir('barra de e-mail fica escondida sem conta', inicial.barraVisivel === false, inicial)

  // 2. Cadastro pelo modal.
  const cadastro = await cdp.evaluate(
    pageScript(`
      document.getElementById('conta').click();
      await waitFor(() => !document.getElementById('conta-modal').hidden && document.querySelectorAll('#conta-body .conta-form').length >= 2);
      const forms = document.querySelectorAll('#conta-body .conta-form');
      if (forms.length < 2) return { erro: 'formularios=' + forms.length };
      const criar = forms[1];
      const inputs = criar.querySelectorAll('input');
      inputs[0].value = 'Ana';
      inputs[1].value = ${JSON.stringify(EMAIL)};
      inputs[2].value = ${JSON.stringify(SENHA)};
      criar.querySelector('button').click();
      const entrou = await waitFor(() => document.getElementById('conta').textContent !== 'Entrar', 9000);
      const aviso = await waitFor(() => /Conta criada/.test(document.getElementById('toast').textContent), 5000);
      return { entrou: Boolean(entrou), aviso: Boolean(aviso), botao: document.getElementById('conta').textContent, toast: document.getElementById('toast').textContent };
    `),
  )
  conferir('cadastro entra na conta pelo app', cadastro.entrou === true, cadastro)
  conferir('cadastro mostra botao da conta', cadastro.botao === 'Ana', cadastro)
  conferir(
    'cadastro avisa para confirmar o e-mail',
    cadastro.aviso === true && /Confirme o seu e-mail para liberar as skins extras/.test(cadastro.toast || ''),
    cadastro,
  )
  const acaoRegistrar = estado.acoes.find((a) => a.acao === 'registrar')
  conferir('cadastro chegou ao servidor', Boolean(acaoRegistrar && acaoRegistrar.dados.email === EMAIL))
  conferir('cadastro levou skin e tema', Boolean(acaoRegistrar && typeof acaoRegistrar.dados.skin === 'string' && typeof acaoRegistrar.dados.tema === 'string'), acaoRegistrar)
  const contaRegistrada = contaAtual()
  conferir('conta nova nasce com e-mail pendente', Boolean(contaRegistrada && contaRegistrada.email_verificado === false), contaRegistrada)
  conferir('conta nova guarda o nome', Boolean(contaRegistrada && contaRegistrada.nome === 'Ana'), contaRegistrada)
  conferir('cadastro enviou e-mail de confirmacao', estado.emails.some((e) => e.tipo === 'verificacao' && e.para === EMAIL), estado.emails)

  // 2b. O servidor tambem bloqueia skin extra e cor com e-mail pendente.
  const sessaoPendente = Object.entries(estado.sessoes).find(([, s]) => contaRegistrada && s.conta === contaRegistrada.id)
  const tentarExtra = await postConta({
    acao: 'atualizar',
    token: sessaoPendente ? sessaoPendente[0] : '',
    skin: 'xp',
    cor: 'roxo',
  })
  conferir(
    'servidor ignora skin extra e cor com e-mail pendente',
    tentarExtra.status === 200 && tentarExtra.dados.usuario && tentarExtra.dados.usuario.skin !== 'xp' && tentarExtra.dados.usuario.cor === 'tijolo',
    tentarExtra,
  )
  const pendenteDepois = contaAtual()
  conferir(
    'conta pendente fica sem skin extra e sem cor no servidor',
    Boolean(pendenteDepois && pendenteDepois.skin !== 'xp' && pendenteDepois.cor === 'tijolo'),
    pendenteDepois,
  )

  // 3. Skin e cor bloqueadas ate confirmar o e-mail.
  const bloqueio = await cdp.evaluate(
    pageScript(`
      const barra = { visivel: !document.getElementById('email-bar').hidden, texto: document.getElementById('email-bar').textContent };
      document.getElementById('skin-toggle').click();
      await waitFor(() => !document.getElementById('skin-modal').hidden && !!document.querySelector('.skin-card[data-skin="win95"]'));
      const win95 = document.querySelector('.skin-card[data-skin="win95"]');
      const claro = document.querySelector('.skin-card[data-skin="claro"]');
      const azul = document.querySelector('.cor-card[data-cor="azul"]');
      const lockedSkin = Boolean(win95 && win95.classList.contains('locked'));
      const claroLivre = Boolean(claro && !claro.classList.contains('locked'));
      const lockedCor = Boolean(azul && azul.classList.contains('locked'));
      const antes = { tema: document.documentElement.dataset.tema, cor: document.documentElement.dataset.cor, tijolo: document.documentElement.style.getPropertyValue('--tijolo') };
      if (win95) win95.click();
      await sleep(250);
      const depois = { tema: document.documentElement.dataset.tema, cor: document.documentElement.dataset.cor, tijolo: document.documentElement.style.getPropertyValue('--tijolo'), skinFechado: document.getElementById('skin-modal').hidden, contaAberto: !document.getElementById('conta-modal').hidden, toast: document.getElementById('toast').textContent };
      const textoConta = document.getElementById('conta-body').textContent;
      const temReenviar = [...document.querySelectorAll('#conta-body button')].some((b) => /Reenviar e-mail de confirmação/.test(b.textContent));
      // Fecha a conta e testa a cor bloqueada.
      document.getElementById('conta-close').click();
      document.getElementById('skin-toggle').click();
      await waitFor(() => !document.getElementById('skin-modal').hidden && !!document.querySelector('.cor-card[data-cor="azul"]'));
      const azul2 = document.querySelector('.cor-card[data-cor="azul"]');
      if (azul2) azul2.click();
      await sleep(250);
      const corDepois = { cor: document.documentElement.dataset.cor, tijolo: document.documentElement.style.getPropertyValue('--tijolo'), contaAberto: !document.getElementById('conta-modal').hidden, toast: document.getElementById('toast').textContent };
      return { barra, lockedSkin, claroLivre, lockedCor, antes, depois, corDepois, notaPendente: textoConta.includes('Confirme o seu e-mail para liberar as skins extras e a cor de destaque'), temReenviar };
    `),
  )
  conferir(
    'barra de e-mail aparece com confirmacao pendente e botao de reenviar',
    bloqueio.barra && bloqueio.barra.visivel === true && /Reenviar e-mail/.test(bloqueio.barra.texto || ''),
    bloqueio.barra,
  )
  conferir('skin extra aparece bloqueada com e-mail pendente', bloqueio.lockedSkin === true, bloqueio)
  conferir('skin livre continua liberada', bloqueio.claroLivre === true, bloqueio)
  conferir('cor de destaque aparece bloqueada com e-mail pendente', bloqueio.lockedCor === true, bloqueio)
  conferir('clique em skin bloqueada nao troca o tema', bloqueio.depois && bloqueio.depois.tema === bloqueio.antes.tema, bloqueio)
  conferir('clique em skin bloqueada abre a conta e avisa', Boolean(bloqueio.depois && bloqueio.depois.skinFechado && bloqueio.depois.contaAberto && /Confirme o seu e-mail para usar esta skin/.test(bloqueio.depois.toast)), bloqueio)
  conferir('modal da conta mostra aviso de confirmacao', bloqueio.notaPendente === true, bloqueio)
  conferir('modal da conta mostra botao de reenviar', bloqueio.temReenviar === true, bloqueio)
  conferir('clique em cor bloqueada nao aplica a cor', Boolean(bloqueio.corDepois && bloqueio.corDepois.cor === 'tijolo' && !bloqueio.corDepois.tijolo.trim()), bloqueio)
  conferir('clique em cor bloqueada abre a conta e avisa', Boolean(bloqueio.corDepois && bloqueio.corDepois.contaAberto && /Confirme o seu e-mail para usar a cor de destaque/.test(bloqueio.corDepois.toast)), bloqueio)

  // 4. Reenvio do e-mail de confirmacao pela barra de aviso.
  const reenvio = await cdp.evaluate(
    pageScript(`
      const btn = document.getElementById('email-resend');
      if (!btn || document.getElementById('email-bar').hidden) return { erro: 'sem botao de reenviar na barra' };
      btn.click();
      const ok = await waitFor(() => /Se o e-mail estiver pendente/.test(document.getElementById('toast').textContent), 8000);
      return { ok: Boolean(ok), toast: document.getElementById('toast').textContent };
    `),
  )
  conferir('reenvio mostra aviso de envio', reenvio.ok === true, reenvio)
  const enviosVerificacao = estado.emails.filter((e) => e.tipo === 'verificacao' && e.para === EMAIL)
  conferir('reenvio gerou outro e-mail de confirmacao', enviosVerificacao.length >= 2, enviosVerificacao.length)
  conferir(
    'reenvio chegou ao servidor com o e-mail da conta',
    estado.acoes.some((a) => a.acao === 'reenviar-verificacao' && a.dados.email === EMAIL),
    estado.acoes.filter((a) => a.acao === 'reenviar-verificacao'),
  )
  const tokenVerificacao = enviosVerificacao[enviosVerificacao.length - 1].token

  // 5. Confirmacao do e-mail (como a pagina verificar-email.html faz) e recarga do app.
  const verificar = await postConta({ acao: 'verificar', token: tokenVerificacao })
  conferir('verificar confirma o e-mail', verificar.status === 200 && verificar.dados.ok === true, verificar)
  const verificarDeNovo = await postConta({ acao: 'verificar', token: tokenVerificacao })
  conferir('link de confirmacao nao vale duas vezes', verificarDeNovo.status === 400 && verificarDeNovo.dados.ok === false, verificarDeNovo)
  await recarregarApp()
  const posConfirmacao = await cdp.evaluate(
    pageScript(`
      const ok = await waitFor(() => document.body.dataset.app === 'ready' && document.getElementById('conta').textContent !== 'Entrar' && !!document.querySelector('.skin-card[data-skin="win95"]') && !document.querySelector('.skin-card[data-skin="win95"]').classList.contains('locked'), 15000);
      return { ok: Boolean(ok), botao: document.getElementById('conta').textContent, lang: document.documentElement.lang, barraVisivel: !document.getElementById('email-bar').hidden };
    `),
  )
  conferir('app recarrega com a conta confirmada e skins liberadas', posConfirmacao.ok === true, posConfirmacao)
  conferir('barra de e-mail some depois de confirmar', posConfirmacao.barraVisivel === false, posConfirmacao)

  // 6. Skin extra e cor de destaque liberadas.
  const liberado = await cdp.evaluate(
    pageScript(`
      document.getElementById('skin-toggle').click();
      await waitFor(() => !document.getElementById('skin-modal').hidden && !!document.querySelector('.skin-card[data-skin="win95"]'));
      const win95 = document.querySelector('.skin-card[data-skin="win95"]');
      const win95Livre = Boolean(win95 && !win95.classList.contains('locked'));
      if (win95) win95.click();
      const temaOk = await waitFor(() => document.documentElement.dataset.tema === 'win95', 6000);
      const azul = document.querySelector('.cor-card[data-cor="azul"]');
      const corLivre = Boolean(azul && !azul.classList.contains('locked'));
      if (azul) azul.click();
      const corOk = await waitFor(() => document.documentElement.dataset.cor === 'azul', 6000);
      await sleep(500);
      return { win95Livre, temaOk: Boolean(temaOk), corLivre, corOk: Boolean(corOk), tema: document.documentElement.dataset.tema, cor: document.documentElement.dataset.cor, tijolo: document.documentElement.style.getPropertyValue('--tijolo'), accent: document.documentElement.style.getPropertyValue('--accent'), azulAtivo: Boolean(document.querySelector('.cor-card[data-cor="azul"]') && document.querySelector('.cor-card[data-cor="azul"]').classList.contains('active')) };
    `),
  )
  conferir('skin extra fica liberada depois de confirmar', liberado.win95Livre === true, liberado)
  conferir('troca para skin extra funciona', liberado.temaOk === true && liberado.tema === 'win95', liberado)
  conferir('cor de destaque fica liberada depois de confirmar', liberado.corLivre === true && liberado.corOk === true && liberado.cor === 'azul', liberado)
  conferir('cor de destaque aplica as variaveis do tema', liberado.tijolo.trim() === '#1f5f99' && liberado.accent.trim() === '#1f5f99', liberado)
  conferir('cor de destaque marca o cartao escolhido', liberado.azulAtivo === true, liberado)
  await esperarServidor(() => {
    const c = contaAtual()
    return Boolean(c && c.skin === 'win95' && c.cor === 'azul')
  }, 'skin e cor gravadas no servidor')
  conferir('skin e cor chegaram ao servidor', contaAtual().skin === 'win95' && contaAtual().cor === 'azul', { skin: contaAtual().skin, cor: contaAtual().cor })

  // 7. Sincronizacao de ajustes: mudar no app envia para a conta.
  const ajustesUi = await cdp.evaluate(
    pageScript(`
      await window.api.setLayout('spotlight');
      await window.api.setSidebarPosition('top');
      await window.api.setCompact(true);
      await window.api.setAlerts({ potions: 15, balls: 7, mode: 'painel' });
      await window.api.setAutoBonus(true);
      const s = await window.api.getState();
      return { state: { layout: s.layout, sidebarPosition: s.sidebarPosition, compact: s.compact, alerts: s.alerts, autoBonus: s.autoBonus } };
    `),
  )
  conferir(
    'ajustes mudam no estado local',
    ajustesUi.state.layout === 'spotlight' &&
      ajustesUi.state.sidebarPosition === 'top' &&
      ajustesUi.state.compact === true &&
      ajustesUi.state.autoBonus === true &&
      ajustesUi.state.alerts.potions === 15 &&
      ajustesUi.state.alerts.balls === 7 &&
      ajustesUi.state.alerts.mode === 'painel',
    ajustesUi,
  )
  await esperarServidor(() => {
    const c = contaAtual()
    const a = (c && c.ajustes) || {}
    return (
      a.layout === 'spotlight' &&
      a.sidebarPosition === 'top' &&
      a.compact === true &&
      a.autoBonus === true &&
      a.alerts &&
      a.alerts.potions === 15 &&
      a.alerts.balls === 7 &&
      a.alerts.mode === 'painel'
    )
  }, 'ajustes no servidor')
  const aServidor = (contaAtual() && contaAtual().ajustes) || {}
  conferir(
    'ajustes do app chegam ao servidor',
    aServidor.layout === 'spotlight' &&
      aServidor.sidebarPosition === 'top' &&
      aServidor.compact === true &&
      aServidor.autoBonus === true &&
      aServidor.alerts &&
      aServidor.alerts.potions === 15 &&
      aServidor.alerts.balls === 7 &&
      aServidor.alerts.mode === 'painel',
    aServidor,
  )

  // 8. Outro computador: o servidor tem outros ajustes, cor, skin e idioma.
  const outro = await fetch('http://127.0.0.1:' + porta + '/__debug/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: EMAIL,
      idioma: 'es',
      cor: 'verde',
      skin: 'xp',
      ajustes: {
        layout: 'single',
        sidebarPosition: 'right',
        compact: false,
        autoBonus: false,
        alerts: { potions: 33, balls: 22, mode: 'notificacao' },
      },
    }),
  })
  conferir('servidor falso aceitou os ajustes do outro computador', outro.ok === true)
  await recarregarApp()
  const remoto = await cdp.evaluate(
    pageScript(`
      const ok = await waitFor(() => document.body.dataset.app === 'ready' && document.getElementById('conta').textContent === 'Ana' && window.PIM_I18N.idioma() === 'es' && document.documentElement.dataset.tema === 'xp' && document.documentElement.dataset.cor === 'verde', 15000);
      const s = await window.api.getState();
      return { ok: Boolean(ok), lang: document.documentElement.lang, idioma: window.PIM_I18N.idioma(), botaoIdioma: document.getElementById('idioma').textContent, recarregar: document.getElementById('reload-all').textContent, tema: document.documentElement.dataset.tema, cor: document.documentElement.dataset.cor, tijolo: document.documentElement.style.getPropertyValue('--tijolo'), botaoConta: document.getElementById('conta').textContent, state: { layout: s.layout, sidebarPosition: s.sidebarPosition, compact: s.compact, alerts: s.alerts, autoBonus: s.autoBonus } };
    `),
  )
  conferir('app aplica idioma espanhol da conta ao abrir', remoto.ok === true && remoto.lang === 'es' && remoto.idioma === 'es', remoto)
  conferir('textos da tela ficam em espanhol', remoto.recarregar === 'Recargar' && remoto.botaoIdioma === 'PT', remoto)
  conferir(
    'app aplica ajustes do outro computador',
    remoto.state.layout === 'single' &&
      remoto.state.sidebarPosition === 'right' &&
      remoto.state.compact === false &&
      remoto.state.autoBonus === false &&
      remoto.state.alerts &&
      remoto.state.alerts.potions === 33 &&
      remoto.state.alerts.balls === 22 &&
      remoto.state.alerts.mode === 'notificacao',
    remoto.state,
  )
  conferir('app aplica skin e cor do outro computador', remoto.tema === 'xp' && remoto.cor === 'verde' && remoto.tijolo.trim() === '#1d7a52', remoto)

  // 9. Ciclo do botao de idioma: es -> pt -> en -> es, gravando na conta.
  const alternarIdioma = async (esperado) => {
    await cdp.evaluate('document.getElementById("idioma").click(); true')
    await esperarExpressao(
      'window.PIM_I18N.idioma() === ' + JSON.stringify(esperado),
      'idioma da tela: ' + esperado,
      5000,
    )
    await esperarServidor(() => {
      const c = contaAtual()
      return Boolean(c && c.idioma === esperado)
    }, 'idioma no servidor: ' + esperado)
  }
  await alternarIdioma('pt')
  await alternarIdioma('en')
  await alternarIdioma('es')
  conferir('idioma da conta termina em espanhol', contaAtual() && contaAtual().idioma === 'es', contaAtual() && contaAtual().idioma)
  const telaEspanhol = await cdp.evaluate(
    `({
      lang: document.documentElement.lang,
      idioma: window.PIM_I18N.idioma(),
      botao: document.getElementById('idioma').textContent,
      recarregar: document.getElementById('reload-all').textContent
    })`,
  )
  conferir(
    'tela segue em espanhol depois do ciclo',
    telaEspanhol.lang === 'es' && telaEspanhol.idioma === 'es' && telaEspanhol.botao === 'PT' && telaEspanhol.recarregar === 'Recargar',
    telaEspanhol,
  )

  // 10. Sair da conta.
  const saiu = await cdp.evaluate(
    pageScript(`
      if (document.getElementById('conta-modal').hidden) document.getElementById('conta').click();
      await waitFor(() => !document.getElementById('conta-modal').hidden);
      const rotuloSair = window.PIM_I18N.tr('Sair da conta');
      const sair = [...document.querySelectorAll('#conta-body button')].find((b) => b.textContent === rotuloSair);
      if (!sair) return { erro: 'sem botao sair', texto: document.getElementById('conta-body').textContent.slice(0, 200) };
      sair.click();
      const rotuloEsqueci = window.PIM_I18N.tr('Esqueci minha senha');
      const temEsqueci = await waitFor(() => document.getElementById('conta-body').textContent.includes(rotuloEsqueci), 9000);
      const estadoConta = await window.api.contaEstado();
      return { temEsqueci: Boolean(temEsqueci), estadoLogado: estadoConta.ok, tema: document.documentElement.dataset.tema, cor: document.documentElement.dataset.cor, tijolo: document.documentElement.style.getPropertyValue('--tijolo'), barraVisivel: !document.getElementById('email-bar').hidden };
    `),
  )
  conferir('sair da conta funciona', saiu.estadoLogado === false && saiu.temEsqueci === true, saiu)
  conferir('sair volta a skin livre e tira a cor extra', saiu.cor === 'tijolo' && !saiu.tijolo.trim() && ['claro', 'escuro'].includes(saiu.tema), saiu)
  conferir('barra de e-mail fica escondida depois de sair', saiu.barraVisivel === false, saiu)

  // 11. Pagina recuperar-senha.html contra o servidor falso.
  const sessaoAntiga = await postConta({ acao: 'entrar', email: EMAIL, senha: SENHA })
  conferir('senha antiga entra antes da troca', sessaoAntiga.status === 200 && sessaoAntiga.dados.ok === true, sessaoAntiga)
  // O executor da pagina precisa ficar fora do projeto: dentro dele,
  // require('electron') resolve para o pacote npm local em vez do Electron.
  const executorPagina = path.join(userData, 'test-conta-web.js')
  fs.copyFileSync(path.join(__dirname, 'test-conta-web.js'), executorPagina)
  const logPagina = path.join(userData, 'pagina.log')
  const pagina = await new Promise((resolve) => {
    paginaProc = spawn(electron, [executorPagina], {
      cwd: userData,
      env: {
        ...process.env,
        PIM_WEB_BASE: 'http://127.0.0.1:' + porta,
        PIM_WEB_EMAIL: EMAIL,
        PIM_WEB_SENHA: SENHA_NOVA,
        PIM_WEB_LOG: logPagina,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let out = ''
    paginaProc.stdout.on('data', (d) => (out += String(d)))
    paginaProc.stderr.on('data', (d) => (out += String(d)))
    const relogio = setTimeout(() => {
      try {
        paginaProc.kill()
      } catch {}
    }, 30000)
    paginaProc.on('exit', (code) => {
      clearTimeout(relogio)
      resolve({ code, out })
    })
  })
  let logPaginaTexto = ''
  try {
    logPaginaTexto = fs.readFileSync(logPagina, 'utf8')
  } catch {}
  conferir(
    'pagina de senha pede o link e troca a senha',
    pagina.code === 0 && /WEB OK/.test(pagina.out),
    { code: pagina.code, out: pagina.out, log: logPaginaTexto },
  )
  conferir(
    'pagina de senha chamou as acoes do servidor',
    estado.acoes.some((a) => a.acao === 'pedir-reset' && a.dados.email === EMAIL) && estado.acoes.some((a) => a.acao === 'redefinir'),
    estado.acoes.filter((a) => a.acao === 'pedir-reset' || a.acao === 'redefinir').map((a) => a.acao),
  )
  const estadoAntigo = await postConta({ acao: 'estado', token: sessaoAntiga.dados.token })
  conferir('troca de senha fecha as sessoes antigas', estadoAntigo.status === 401, estadoAntigo)
  const loginVelho = await postConta({ acao: 'entrar', email: EMAIL, senha: SENHA })
  conferir('senha antiga nao entra mais', loginVelho.status === 401, loginVelho)

  // 12. Recuperar senha dentro do app com o codigo do e-mail.
  const pedirNoApp = await cdp.evaluate(
    pageScript(`
      const rotuloEsqueci = window.PIM_I18N.tr('Esqueci minha senha');
      const esqueci = [...document.querySelectorAll('#conta-body button')].find((b) => b.textContent === rotuloEsqueci);
      if (!esqueci) return { erro: 'sem botao esqueci' };
      esqueci.click();
      const abriu = await waitFor(() => !!document.getElementById('recuperar-email'), 3000);
      if (!abriu) return { erro: 'nao abriu formulario de recuperar' };
      document.getElementById('recuperar-email').value = ${JSON.stringify(EMAIL)};
      document.getElementById('recuperar-enviar').click();
      const pediu = await waitFor(() => !document.getElementById('recuperar-trocar').hidden, 8000);
      return { abriu: Boolean(abriu), pediu: Boolean(pediu), toast: document.getElementById('toast').textContent };
    `),
  )
  conferir('app abre a recuperacao de senha dentro da janela', pedirNoApp.abriu === true, pedirNoApp)
  conferir('app pede o codigo de senha ao servidor', pedirNoApp.pediu === true, pedirNoApp)
  const pedidosReset = estado.acoes.filter((a) => a.acao === 'pedir-reset' && a.dados.email === EMAIL)
  conferir('pedido de codigo chegou ao servidor', pedidosReset.length >= 2, pedidosReset.length)
  const enviosReset = estado.emails.filter((e) => e.tipo === 'reset' && e.para === EMAIL)
  const envioCodigo = enviosReset[enviosReset.length - 1]
  conferir('e-mail de senha traz codigo de 8 digitos', Boolean(envioCodigo && /^[0-9]{8}$/.test(envioCodigo.codigo || '')), envioCodigo)
  const codigoSenha = envioCodigo ? envioCodigo.codigo : ''
  const emailsAntesDesconhecido = estado.emails.length
  const resetDesconhecido = await postConta({ acao: 'pedir-reset', email: 'ninguem@exemplo.com' })
  conferir(
    'pedir senha responde igual para e-mail sem conta',
    resetDesconhecido.status === 200 && resetDesconhecido.dados.ok === true && estado.emails.length === emailsAntesDesconhecido,
    resetDesconhecido,
  )
  const codigoErrado = codigoSenha === '00000000' ? '11111111' : '00000000'
  const resetErrado = await postConta({ acao: 'redefinir', email: EMAIL, codigo: codigoErrado, senha: SENHA_APP })
  conferir(
    'codigo errado nao troca a senha',
    resetErrado.status === 400 && resetErrado.dados.ok === false && /link ou codigo/i.test(resetErrado.dados.erro || ''),
    resetErrado,
  )
  const resetCurta = await postConta({ acao: 'redefinir', email: EMAIL, codigo: codigoSenha, senha: '1234567' })
  conferir('senha curta e recusada antes de gastar o codigo', resetCurta.status === 400, resetCurta)
  const arquivoConta = path.join(userData, 'conta.json')
  fs.writeFileSync(arquivoConta, JSON.stringify({ token: sessaoAntiga.dados.token, usuario: { email: EMAIL, nome: 'Ana' } }))
  const trocarNoApp = await cdp.evaluate(
    pageScript(`
      document.getElementById('recuperar-codigo').value = ${JSON.stringify(codigoSenha)};
      document.getElementById('recuperar-senha').value = ${JSON.stringify(SENHA_APP)};
      document.getElementById('recuperar-senha2').value = ${JSON.stringify(SENHA_APP)};
      document.getElementById('recuperar-trocar-btn').click();
      const ok = await waitFor(() => document.getElementById('toast').textContent.includes(window.PIM_I18N.tr('Senha trocada. Entre de novo com a senha nova.')), 8000);
      const voltou = await waitFor(() => !document.getElementById('recuperar-trocar') && !!document.querySelector('#conta-body .conta-form input'), 5000);
      const emailLembrado = document.querySelector('#conta-body .conta-form input') ? document.querySelector('#conta-body .conta-form input').value : '';
      return { ok: Boolean(ok), voltou: Boolean(voltou), emailLembrado, toast: document.getElementById('toast').textContent };
    `),
  )
  conferir('app troca a senha com o codigo do e-mail', trocarNoApp.ok === true && trocarNoApp.voltou === true, trocarNoApp)
  conferir('app volta ao login com o e-mail preenchido', trocarNoApp.emailLembrado === EMAIL, trocarNoApp)
  conferir('troca de senha apaga a sessao local antiga', !fs.existsSync(arquivoConta), arquivoConta)
  const resetReuso = await postConta({ acao: 'redefinir', email: EMAIL, codigo: codigoSenha, senha: 'outra-senha-789' })
  conferir('codigo de senha nao vale duas vezes', resetReuso.status === 400 && /link ou codigo/i.test(resetReuso.dados.erro || ''), resetReuso)
  const resetLinkAntigo = await postConta({ acao: 'redefinir', token: envioCodigo ? envioCodigo.token : '', senha: 'outra-senha-789' })
  conferir('link de senha do mesmo e-mail deixa de valer', resetLinkAntigo.status === 400, resetLinkAntigo)
  const loginComAnterior = await postConta({ acao: 'entrar', email: EMAIL, senha: SENHA_NOVA })
  conferir('senha anterior nao entra depois da troca no app', loginComAnterior.status === 401, loginComAnterior)

  // 12b. App entra com a senha nova e restaura a conta.
  const loginApp = await cdp.evaluate(
    pageScript(`
      const forms = document.querySelectorAll('#conta-body .conta-form');
      if (!forms.length) return { erro: 'sem formulario de login' };
      const login = forms[0];
      let inputs = login.querySelectorAll('input');
      inputs[0].value = ${JSON.stringify(EMAIL)};
      inputs[1].value = ${JSON.stringify(SENHA_NOVA)};
      login.querySelector('button').click();
      const erroEsperado = window.PIM_I18N.tr('E-mail ou senha incorretos.');
      const erroOk = await waitFor(() => document.getElementById('toast').textContent.includes(erroEsperado), 8000);
      const login2 = document.querySelectorAll('#conta-body .conta-form')[0];
      inputs = login2.querySelectorAll('input');
      inputs[0].value = ${JSON.stringify(EMAIL)};
      inputs[1].value = ${JSON.stringify(SENHA_APP)};
      login2.querySelector('button').click();
      const entrou = await waitFor(() => document.getElementById('conta').textContent === 'Ana', 9000);
      const toastOk = await waitFor(() => document.getElementById('toast').textContent.includes(window.PIM_I18N.tr('Voce entrou na conta.')), 5000);
      await sleep(300);
      const estadoConta = await window.api.contaEstado();
      return { erroOk: Boolean(erroOk), entrou: Boolean(entrou), toastOk: Boolean(toastOk), estadoLogado: estadoConta.ok, tema: document.documentElement.dataset.tema, cor: document.documentElement.dataset.cor, idioma: window.PIM_I18N.idioma(), lang: document.documentElement.lang };
    `),
  )
  conferir('app recusa a senha anterior', loginApp.erroOk === true, loginApp)
  conferir('app entra com a senha nova', loginApp.entrou === true && loginApp.toastOk === true && loginApp.estadoLogado === true, loginApp)
  conferir(
    'login restaura skin, cor e idioma da conta',
    loginApp.tema === 'xp' && loginApp.cor === 'verde' && loginApp.idioma === 'es' && loginApp.lang === 'es',
    loginApp,
  )

  // 13. Fechar as sessoes abertas em outros computadores.
  const outroLogin = await postConta({ acao: 'entrar', email: EMAIL, senha: SENHA_APP })
  conferir('outro computador entra antes de fechar', outroLogin.status === 200 && outroLogin.dados.ok === true, outroLogin)
  const tokenOutro = outroLogin.dados.token
  const fecharOutras = await cdp.evaluate(
    pageScript(`
      window.confirm = () => true;
      const rotulo = window.PIM_I18N.tr('Sair dos outros computadores');
      const btn = [...document.querySelectorAll('#conta-body button')].find((b) => b.textContent === rotulo);
      if (!btn) return { erro: 'sem botao de fechar outras sessoes', texto: document.getElementById('conta-body').textContent.slice(0, 300) };
      btn.click();
      const ok = await waitFor(() => document.getElementById('toast').textContent.includes(window.PIM_I18N.tr('Outras sessoes fechadas.')), 8000);
      btn.click();
      const vazio = await waitFor(() => document.getElementById('toast').textContent.includes(window.PIM_I18N.tr('Nenhuma outra sessao aberta.')), 8000);
      return { ok: Boolean(ok), vazio: Boolean(vazio), toast: document.getElementById('toast').textContent };
    `),
  )
  conferir('app fecha as sessoes dos outros computadores', fecharOutras.ok === true, fecharOutras)
  conferir('app avisa quando nao ha outra sessao aberta', fecharOutras.vazio === true, fecharOutras)
  const contaLogada = contaAtual()
  const sessoesConta = Object.entries(estado.sessoes).filter(([, s]) => contaLogada && s.conta === contaLogada.id)
  conferir('servidor mantem so a sessao deste app', sessoesConta.length === 1, sessoesConta.length)
  const estadoOutro = await postConta({ acao: 'estado', token: tokenOutro })
  conferir('sessao do outro computador deixa de valer', estadoOutro.status === 401, estadoOutro)

  // Revisao visual opcional: PIM_SHOTS_DIR=<pasta> grava as 6 skins em tela.
  const shotsDir = process.env.PIM_SHOTS_DIR
  if (shotsDir) {
    fs.mkdirSync(shotsDir, { recursive: true })
    const capturar = async (arquivo) => {
      const resposta = await cdp.send('Page.captureScreenshot', { format: 'png' })
      fs.writeFileSync(path.join(shotsDir, arquivo), Buffer.from(resposta.data, 'base64'))
    }
    await cdp.evaluate(
      pageScript(`
        window.PIM_I18N.definir('pt');
        if (!document.getElementById('conta-modal').hidden) document.getElementById('conta-close').click();
        if (document.getElementById('skin-modal').hidden) document.getElementById('skin-toggle').click();
        await waitFor(() => !document.getElementById('skin-modal').hidden);
        return true;
      `),
    )
    for (const skin of ['claro', 'escuro', 'win95', 'xp', 'pokemon', 'gbc']) {
      await cdp.evaluate(
        pageScript(`
          const card = document.querySelector('.skin-card[data-skin="${skin}"]');
          if (card) card.click();
          await waitFor(() => document.documentElement.dataset.tema === '${skin}', 5000);
          await sleep(150);
          return true;
        `),
      )
      await sleep(150)
      await capturar('skin-' + skin + '-modal.png')
      await cdp.evaluate(
        pageScript(`
          document.getElementById('skin-close').click();
          await sleep(120);
          return true;
        `),
      )
      await capturar('skin-' + skin + '-painel.png')
      await cdp.evaluate(
        pageScript(`
          document.getElementById('skin-toggle').click();
          await waitFor(() => !document.getElementById('skin-modal').hidden);
          return true;
        `),
      )
    }
  }

  if (falhas) {
    console.log('\n' + falhas + ' teste(s) falharam.')
    if (saidaApp.trim()) console.log('--- saida do app ---\n' + saidaApp.slice(-3000))
  } else {
    console.log('\nTodos os testes de conta passaram.')
  }
  return saidaApp
}

main()
  .catch((erro) => {
    falhas += 1
    console.log('FALHA erro no teste: ' + (erro && erro.stack ? erro.stack : erro))
    if (saidaGlobal.trim()) console.log('--- saida do app ---\n' + saidaGlobal.slice(-3000))
  })
  .finally(async () => {
    if (cdp) cdp.close()
    if (appProc) {
      try {
        appProc.kill()
      } catch {}
    }
    if (paginaProc) {
      try {
        paginaProc.kill()
      } catch {}
    }
    await new Promise((resolve) => servidor.close(() => resolve()))
    await sleep(300)
    if (userData) {
      try {
        fs.rmSync(userData, { recursive: true, force: true })
      } catch {}
    }
    process.exit(falhas ? 1 : 0)
  })

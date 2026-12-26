const api = window.idle
const STATUS_TEXTO = {
  carregando: 'Carregando',
  ok: 'Rodando',
  login: 'Precisa de login',
  offline: 'Sem conexão',
  travada: 'Travada',
  parada: 'Parada',
}

const SESSAO_TEXTO = {
  ativa: 'Ativa',
  expirada: 'Expirada',
  'sem-login': 'Sem login',
  desconhecida: 'Desconhecida',
}

const BOOST_NOMES = {
  cast: 'Cast',
  stream: 'Live',
  xp: 'XP',
  pokexp: 'XP Pokémon',
  loot: 'Loot',
  capture: 'Captura',
  vip: 'VIP',
  event: 'Evento',
  mentor: 'Mentoria',
}

const BOOST_ICONES = {
  cast: '📡',
  stream: '📺',
  xp: '✨',
  pokexp: '✨',
  loot: '💰',
  capture: '🎯',
  vip: '💎',
  event: '🎉',
  mentor: '🎓',
}

function T(texto, ...args) {
  if (window.IDLE_I18N) return window.IDLE_I18N.tr(texto, ...args)
  return String(texto == null ? '' : texto).replace(/\{(\d+)\}/g, (tudo, i) => {
    const v = args[Number(i)]
    return v === undefined || v === null ? tudo : String(v)
  })
}

const el = (id) => document.getElementById(id)
const nomeAppEl = el('app-nome')
const blocoJogos = el('bloco-jogos')
const listaJogos = el('jogos')
const listaContas = el('contas')
const contador = el('contador')
const addConta = el('add-conta')
const limiteNota = el('limite-nota')
const alertaPocoes = el('alerta-pocoes')
const alertaBolas = el('alerta-bolas')
const alertaRevives = el('alerta-revives')
const alertaPocoesAtivo = el('alerta-pocoes-ativo')
const alertaBolasAtivo = el('alerta-bolas-ativo')
const alertaRevivesAtivo = el('alerta-revives-ativo')
const alertaRevivesItem = el('alerta-revives-item')
const alertaTipoPainel = el('alerta-tipo-painel')
const alertaTipoAvisos = el('alerta-tipo-avisos')
const alertaTipoSom = el('alerta-tipo-som')
const alertaTipos = el('alerta-tipos')
const alertaTiposBtn = el('alerta-tipos-btn')
const alertaTiposMenu = el('alerta-tipos-menu')
const alertaTiposResumo = el('alerta-tipos-resumo')
const alertasToggle = el('alertas-toggle')
const alertasConteudo = el('alertas-conteudo')
const limparAvisosBtn = el('limpar-avisos')
const avisosBox = el('avisos')
const painelMenu = el('painel')
const minimizarMenu = el('minimizar-menu')
const restaurarMenu = el('restaurar-menu')
const menuLives = el('menu-lives')
const menuLivesLista = el('menu-lives-lista')
const menuLivesContador = el('menu-lives-contador')
const liveAnterior = el('live-anterior')
const liveProxima = el('live-proxima')
const seletorTema = el('tema')
const seletorPainel = el('painel-pos')
const compactoCb = el('compacto')
const autoLivesCb = el('auto-lives')
const autoLivesMain = el('auto-lives-main')
const livesMaximoEl = el('lives-maximo')
const memoriaGpuLimiteEl = el('memoria-gpu-limite')
const memoriaContaLimiteEl = el('memoria-conta-limite')
const desempenhoCpuEl = el('desempenho-cpu')
const desempenhoCpuSubEl = el('desempenho-cpu-sub')
const desempenhoMemoriaEl = el('desempenho-memoria')
const desempenhoMemoriaSubEl = el('desempenho-memoria-sub')
const desempenhoGpuEl = el('desempenho-gpu')
const desempenhoGpuSubEl = el('desempenho-gpu-sub')
const desempenhoGpuCartao = el('desempenho-gpu-cartao')
const desempenhoAvisoEl = el('desempenho-aviso')
const desempenhoGruposEl = el('desempenho-grupos')
const discordWebhookEl = el('discord-webhook')
const modoTransmissaoCb = el('modo-transmissao')
const abrirComWindowsCb = el('abrir-com-windows')
const resumoBloco = el('resumo-bloco')
const resumoConteudo = el('resumo-conteudo')
const resumoFechar = el('resumo-fechar')
const resumoDiarioBloco = el('resumo-diario-bloco')
const resumoDiarioConteudo = el('resumo-diario-conteudo')
const resumoDiarioFechar = el('resumo-diario-fechar')
const resumoHistoricoBloco = el('resumo-historico-bloco')
const resumoHistoricoConteudo = el('resumo-historico-conteudo')
const autoLivesNota = el('auto-lives-nota')
const autoLivesToggle = el('auto-lives-toggle')
const autoLivesConteudo = el('auto-lives-conteudo')
const verLivesBtn = el('ver-lives')
const barraParceiro = el('barra-parceiro')
const discordBanner = el('discord-banner')
const apoioBox = el('apoio-box')
const parceiroArea = el('parceiro-area')
const apoioToggle = el('apoio-toggle')
const apoioSwitch = el('apoio-switch')
const apoioMaisWrap = el('apoio-mais-wrap')
const apoioMais = el('apoio-mais')
const apoioPop = el('apoio-pop')
const apoioConfigToggle = el('apoio-config-toggle')
const apoioConfigSwitch = el('apoio-config-switch')
const apoioGerenciar = el('apoio-gerenciar')
const parceiroSelo = el('parceiro-selo')
const parceiroGrupo = el('parceiro-grupo')
const parceiroNome = el('parceiro-nome')
const parceiroTexto = el('parceiro-texto')
const parceiroVisitar = el('parceiro-visitar')
const atualizacaoBox = el('atualizacao')
const atualizacaoTexto = el('atualizacao-texto')
const atualizacaoAcao = el('atualizacao-acao')
const verificarAtualizacaoBtn = el('verificar-atualizacao')
let layoutVisualAtual = ''
// Cartoes ja montados por conta: so sao redesenhados quando os dados mudam.
const cardsCache = new Map()
let vazioCard = null
let historicoRev = 0

let appState = null
let pointerDown = false
let pendingRender = false
let historico = []
let atualizacaoEstado = null
const ATUALIZACAO_CHECK_KEY = 'idle:update-check'

const TEMA_CHAVE = 'idle:tema'
const TEMA_VERSAO_CHAVE = 'idle:tema-versao'
const TEMAS = ['escuro', 'claro', 'papel-claro', 'papel-escuro', 'win95', 'xp', 'pokemon', 'prompt', 'gbc', 'gbclassic']

const BACKUP_ERROS = {
  json: 'Arquivo JSON inválido.',
  formato: 'Formato de backup inválido.',
  'sem-contas': 'Backup sem lista de contas.',
  limite: 'O backup tem mais contas do que o permitido.',
  id: 'Conta sem id válido no backup.',
  repetida: 'Conta repetida no backup.',
  jogo: 'O backup tem um jogo desconhecido.',
}

function num(valor) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return null
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

function compacto(valor) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return '—'
  return Math.round(valor).toLocaleString('pt-BR')
}

function formatarMemoriaMb(mb) {
  const n = Number(mb)
  if (!Number.isFinite(n) || n < 0) return '—'
  const locales = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' }
  const locale = locales[idiomaAtual()] || 'pt-BR'
  if (n >= 1024) {
    return (
      (n / 1024).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) +
      ' GB'
    )
  }
  return Math.round(n).toLocaleString(locale) + ' MB'
}

function tempo(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return null
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const dois = (n) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${dois(m)}:${dois(s)}` : `${dois(m)}:${dois(s)}`
}

function texto(valor, padrao = '—') {
  return valor === null || valor === undefined || valor === '' ? padrao : String(valor)
}

function botao(rotulo, titulo, acao, classe) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = rotulo
  b.title = titulo
  // Botoes so com simbolo (✎, ↻, A−, ▾) recebem o titulo como nome acessivel.
  if (titulo && !/[A-Za-zÀ-ÖØ-öø-ÿ]{2}/.test(rotulo)) b.setAttribute('aria-label', titulo)
  if (classe) b.className = classe
  b.addEventListener('click', (event) => {
    event.stopPropagation()
    acao()
  })
  return b
}

function linhaHud(dl, rotulo, valor) {
  const dt = document.createElement('dt')
  dt.textContent = rotulo
  const dd = document.createElement('dd')
  dd.textContent = valor === null || valor === undefined ? '—' : String(valor)
  dl.append(dt, dd)
}

function contasDoJogo(jogoId) {
  return (appState.contas || []).filter((c) => c.jogoId === jogoId)
}

// ---------- historico de 24 h ----------

function serieDaConta(id) {
  return (Array.isArray(historico) ? historico : []).filter((p) => p && p.id === id)
}

function valoresXp(serie) {
  return (Array.isArray(serie) ? serie : [])
    .map((p) => (p && typeof p.xpPerHour === 'number' ? p.xpPerHour : null))
    .filter((v) => typeof v === 'number' && Number.isFinite(v))
}

function mediaXp(serie) {
  const vals = valoresXp(serie)
  if (!vals.length) return null
  let soma = 0
  for (const v of vals) soma += v
  return Math.round(soma / vals.length)
}

function sparkline(serie) {
  const vals = valoresXp(serie)
  if (vals.length < 3) return null
  const largura = 96
  const altura = 20
  const margem = 2
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const faixa = max - min || 1
  const pontos = vals
    .map((valor, i) => {
      const x = margem + (i * (largura - margem * 2)) / (vals.length - 1)
      const y = altura - margem - ((valor - min) / faixa) * (altura - margem * 2)
      return x.toFixed(1) + ',' + y.toFixed(1)
    })
    .join(' ')
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 ' + largura + ' ' + altura)
  svg.setAttribute('class', 'card-spark')
  svg.setAttribute('aria-hidden', 'true')
  const linha = document.createElementNS('http://www.w3.org/2000/svg', 'polyline')
  linha.setAttribute('points', pontos)
  linha.setAttribute('fill', 'none')
  linha.setAttribute('stroke-width', '1.6')
  svg.append(linha)
  const caixa = document.createElement('span')
  caixa.className = 'spark-box'
  caixa.title = T('XP por hora nas últimas 24 h: mínimo {0}, máximo {1}', compacto(min), compacto(max))
  caixa.append(svg)
  return caixa
}

function idiomaAtual() {
  return window.IDLE_I18N && window.IDLE_I18N.idioma ? window.IDLE_I18N.idioma() : 'pt'
}

// Tudo que renderCard le para montar o cartao entra na assinatura. Se nada
// mudou, o cartao anterior e reaproveitado sem recriar elementos nem ouvintes.
function assinaturaCard(conta, indice, total) {
  const contasMundo = (appState.contas || [])
    .filter((c) => c.jogoId === 'pokeidle-world')
    .map((c) => c.id)
  return JSON.stringify([
    conta,
    indice,
    total,
    idiomaAtual(),
    historicoRev,
    appState.ativoId,
    appState.alertas,
    appState.autoLives,
    appState.mainId,
    appState.mainWorldId,
    appState.twitchCanais && appState.twitchCanais[conta.id],
    appState.twitchConflitos,
    contasMundo,
    appState.desempenho && appState.desempenho.contas && appState.desempenho.contas[conta.id],
  ])
}


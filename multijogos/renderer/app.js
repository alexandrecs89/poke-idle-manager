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
const autoLivesNota = el('auto-lives-nota')
const autoLivesToggle = el('auto-lives-toggle')
const autoLivesConteudo = el('auto-lives-conteudo')
const verLivesBtn = el('ver-lives')
const barraParceiro = el('barra-parceiro')
const parceiroArea = el('parceiro-area')
const apoioToggle = el('apoio-toggle')
const apoioSwitch = el('apoio-switch')
const apoioMaisWrap = el('apoio-mais-wrap')
const apoioMais = el('apoio-mais')
const apoioPop = el('apoio-pop')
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
  ])
}

function renderCard(conta, indice, total) {
  const minimizado = cardsMinimizados.has(conta.id)
  const card = document.createElement('div')
  card.className = 'card' + (conta.id === appState.ativoId ? ' ativo' : '') + (minimizado ? ' minimizado' : '')
  const corpo = document.createElement('div')
  corpo.className = 'card-corpo'
  corpo.hidden = minimizado

  const topo = document.createElement('div')
  topo.className = 'card-topo'
  const dot = document.createElement('span')
  dot.className = 'dot ' + conta.status
  const nome = document.createElement('span')
  nome.className = 'card-nome'
  nome.textContent = conta.rotulo
  nome.title = conta.rotulo
  const minimizar = botao(minimizado ? '▸' : '▾', T(minimizado ? 'Expandir conta' : 'Minimizar conta'), () => {
    const fechar = !cardsMinimizados.has(conta.id)
    alternarCardMinimizado(conta.id)
    corpo.hidden = fechar
    card.classList.toggle('minimizado', fechar)
    minimizar.textContent = fechar ? '▸' : '▾'
    const rotulo = T(fechar ? 'Expandir conta' : 'Minimizar conta')
    minimizar.title = rotulo
    minimizar.setAttribute('aria-label', rotulo)
    minimizar.setAttribute('aria-expanded', fechar ? 'false' : 'true')
    informarPerfilUso()
  })
  minimizar.className = 'card-minimizar'
  minimizar.setAttribute('aria-expanded', minimizado ? 'false' : 'true')
  topo.append(
    dot,
    nome,
    minimizar,
    botao('✎', T('Renomear conta'), () => {
      const novo = window.prompt(T('Nome da conta'), conta.rotulo)
      if (novo && novo.trim()) api.updateConta(conta.id, { rotulo: novo.trim() })
    }),
  )
  card.append(topo)

  const serie = serieDaConta(conta.id)
  const statusLinha = document.createElement('div')
  statusLinha.className = 'status-linha'
  const statusTexto = document.createElement('span')
  statusTexto.className = 'status-texto ' + conta.status
  statusTexto.textContent = T(STATUS_TEXTO[conta.status] || conta.status)
  statusLinha.append(statusTexto)
  const media = mediaXp(serie)
  if (media !== null) {
    const histTexto = document.createElement('span')
    histTexto.className = 'dim'
    histTexto.textContent = T('24h {0} XP/h', compacto(media))
    statusLinha.append(histTexto)
  }
  const sessaoInfo = conta.sessaoInfo || { estado: 'desconhecida' }
  const sessaoEl = document.createElement('span')
  sessaoEl.className = 'sessao-estado ' + sessaoInfo.estado
  sessaoEl.textContent = T('Sessão: {0}', T(SESSAO_TEXTO[sessaoInfo.estado] || sessaoInfo.estado))
  statusLinha.append(sessaoEl)
  const atalho = document.createElement('span')
  atalho.textContent = indice < 9 ? 'Ctrl+' + (indice + 1) : ''
  statusLinha.append(atalho)
  const spark = sparkline(serie)
  if (spark) statusLinha.append(spark)
  corpo.append(statusLinha)

  const hud = conta.hud || null
  if (hud && hud.tela === 'jogo') {
    const dl = document.createElement('dl')
    dl.className = 'hud'
    const nivel = hud.nivel == null ? '' : ' (' + T('Nv {0}', hud.nivel) + ')'
    linhaHud(dl, T('Ouro'), num(hud.ouro))
    linhaHud(dl, T('Ouro/h'), num(hud.porHora && hud.porHora.ouro))
    linhaHud(dl, 'XP', hud.xpPct != null ? num(hud.xpPct) + '%' + nivel : hud.nivel == null ? '—' : T('Nv {0}', hud.nivel))
    linhaHud(dl, T('XP/h'), num(hud.porHora && hud.porHora.xp))
    if (hud.pokemon) {
      const partes = [hud.pokemon.nome || '—']
      if (hud.pokemon.nivel != null) partes.push(T('Nv {0}', hud.pokemon.nivel))
      if (hud.pokemon.hpPct != null) partes.push(T('HP {0}%', num(hud.pokemon.hpPct)))
      linhaHud(dl, 'Pokémon', partes.join(' · '))
    }
    linhaHud(dl, T('Mapa'), texto(hud.mapa))
    const itens = []
    if (hud.bolas != null) itens.push(T('{0} bolas', num(hud.bolas)))
    if (hud.pocoes != null) itens.push(T('{0} poções', num(hud.pocoes)))
    if (hud.revives != null) itens.push(T('{0} revives', num(hud.revives)))
    linhaHud(dl, T('Itens'), itens.length ? itens.join(' · ') : '—')
    const extras = hud.extras || {}
    if (extras.diamantes != null || extras.gemas != null) {
      const moedas = []
      if (extras.diamantes != null) moedas.push(T('{0} diamantes', num(extras.diamantes)))
      if (extras.gemas != null) moedas.push(T('{0} gemas', num(extras.gemas)))
      linhaHud(dl, T('Extras'), moedas.join(' · '))
    }
    corpo.append(dl)

    const huntPartes = []
    if (extras.huntAbatesPorHora != null) huntPartes.push(T('{0} abates/h', compacto(extras.huntAbatesPorHora)))
    if (extras.huntSaldo != null) huntPartes.push(T('{0} de saldo', num(extras.huntSaldo)))
    if (extras.huntXpSessao != null) huntPartes.push(T('{0} XP na sessão', compacto(extras.huntXpSessao)))
    if (huntPartes.length) {
      const hunt = document.createElement('p')
      hunt.className = 'card-sessao'
      hunt.textContent = T('Hunt: {0}', huntPartes.join(' · '))
      hunt.title = T('Lido do Hunt Analyzer do jogo')
      corpo.append(hunt)
    }

    if (extras.sessaoFonte) {
      const sessao = document.createElement('p')
      sessao.className = 'card-sessao'
      const partes = []
      if (extras.sessaoOuro != null) partes.push(T('{0} ouro', num(extras.sessaoOuro)))
      if (extras.sessaoXpTreinador != null) partes.push(T('{0} XP', num(extras.sessaoXpTreinador)))
      if (extras.sessaoAbates != null) partes.push(T('{0} abates', num(extras.sessaoAbates)))
      const t = tempo(extras.sessaoTempoMs)
      if (t) partes.push(t)
      sessao.textContent = T('Sessão: {0}', partes.length ? partes.join(' · ') : T('sem dados'))
      sessao.title =
        extras.sessaoFonte === 'sessao-salva' ? T('Lida da sessão salva do jogo') : T('Lida do WebSocket')
      corpo.append(sessao)
    }

    if (conta.jogoId === 'pokeidle-io') corpo.append(blocoTwitch(conta, hud, extras))

    const limites = appState.alertas || {}
    const temRevives = conta.jogoId !== 'pokeidle-world'
    const baixos = []
    const abaixoDoLimite = (chave, valor) =>
      Boolean(limites[chave + 'Ativo']) &&
      limites[chave] > 0 &&
      typeof valor === 'number' &&
      valor <= limites[chave]
    if (abaixoDoLimite('pocoes', hud.pocoes)) {
      baixos.push(T('{0} poções', num(hud.pocoes)))
    }
    if (abaixoDoLimite('bolas', hud.bolas)) {
      baixos.push(T('{0} bolas', num(hud.bolas)))
    }
    if (temRevives && abaixoDoLimite('revives', hud.revives)) {
      baixos.push(T('{0} revives', num(hud.revives)))
    }
    if (limites.painel !== false && baixos.length) {
      const aviso = document.createElement('div')
      aviso.className = 'card-aviso'
      aviso.textContent = '⚠ ' + T('Acabando: {0}', baixos.join(' · '))
      corpo.append(aviso)
    }
  } else if (hud && hud.tela === 'login') {
    const p = document.createElement('p')
    p.className = 'card-sessao'
    p.textContent = T('Faça login no jogo desta conta.')
    corpo.append(p)
  } else if (hud && hud.tela === 'carregando') {
    const p = document.createElement('p')
    p.className = 'card-sessao'
    p.textContent = T('Carregando o jogo...')
    corpo.append(p)
  }

  const boostsBox = blocoBoosts(conta)
  if (boostsBox) corpo.append(boostsBox)
  if (conta.jogoId === 'pokeidle-world') {
    const livesBox = blocoLivesWorld(conta)
    if (livesBox) corpo.append(livesBox)
  }

  const acoes = document.createElement('div')
  acoes.className = 'acoes'
  acoes.append(
    botao(T('Abrir'), T('Trazer esta conta para a frente (Ctrl+{0})', indice + 1), () => api.focarConta(conta.id)),
    botao('↻', T('Recarregar'), () => api.recarregarConta(conta.id)),
    botao(conta.mudo ? '🔇' : '🔊', conta.mudo ? T('Ativar som') : T('Silenciar'), () =>
      api.updateConta(conta.id, { mudo: !conta.mudo }),
    ),
    botao('A−', T('Diminuir zoom'), () => api.updateConta(conta.id, { zoom: conta.zoom - 0.1 })),
    botao('A+', T('Aumentar zoom'), () => api.updateConta(conta.id, { zoom: conta.zoom + 0.1 })),
    botao(conta.rodando ? T('Parar') : T('Iniciar'), conta.rodando ? T('Parar esta conta') : T('Voltar a rodar'), () =>
      api.updateConta(conta.id, { rodando: !conta.rodando }),
    ),
    botao('▲', T('Mover para cima'), () => api.moverConta(conta.id, -1)),
    botao('▼', T('Mover para baixo'), () => api.moverConta(conta.id, 1)),
    botao(T('Relogar'), T('Apagar a sessão e abrir o login do jogo nesta conta'), async () => {
      if (!window.confirm(T('Relogar {0}? A sessão salva será apagada e o jogo vai pedir login.', conta.rotulo))) return
      await api.relogarConta(conta.id)
    }),
    botao(T('Limpar sessão'), T('Apagar a sessão salva desta conta (faz logout)'), async () => {
      if (!window.confirm(T('Apagar a sessão salva de {0}? Você terá que entrar de novo no jogo.', conta.rotulo))) return
      await api.limparSessao(conta.id)
    }),
    botao(T('Remover'), T('Remover esta conta do painel'), async () => {
      if (!window.confirm(T('Remover {0} do painel? A sessão salva continua no computador.', conta.rotulo))) return
      await api.removeConta(conta.id)
    }),
  )
  corpo.append(acoes)
  card.append(corpo)
  card.title = T('Clique para ver esta conta')
  card.addEventListener('click', (event) => {
    if (!event.target.closest('button') && conta.id !== appState.ativoId) api.focarConta(conta.id)
  })
  return card
}

const BONUS_TWITCH = [
  ['xp', 'XP'],
  ['captura', 'Captura'],
  ['shiny', 'Shiny'],
]

function restanteTwitch(ate) {
  if (typeof ate !== 'number' || !Number.isFinite(ate)) return ''
  if (ate <= Date.now()) return ''
  return tempo(ate - Date.now()) || ''
}

// Bloco da Twitch no cartao: vinculo, bonus ativo, canais oficiais e conflito.
// O bonus do Pokeidle.io vem dos pontos do canal: o app so assiste escondido
// e no mudo; o resgate e sempre do usuario, na Twitch.
function blocoTwitch(conta, hud, extras) {
  const box = document.createElement('div')
  box.className = 'tw-box'

  const titulo = document.createElement('div')
  titulo.className = 'tw-titulo'
  titulo.textContent = 'Twitch'
  box.appendChild(titulo)

  const tw = hud.twitch || null
  const login = (tw && tw.login) || conta.twitchLogin || ''
  const pct = (tw && tw.pct) || 15
  const situacao = tw ? tw.situacao : 'desconhecido'

  const estado = document.createElement('p')
  estado.className = 'tw-linha'
  if (situacao === 'sem-vinculo' || (tw && tw.vinculado === false)) {
    estado.textContent = T('Não vinculada. Use "Vincular Twitch" no jogo. O vínculo é para sempre.')
  } else if (login) {
    estado.textContent = T('Vinculada: {0} · para sempre', login)
  } else if (tw && tw.vinculado) {
    estado.textContent = T('Vinculada · para sempre')
  } else if (conta.twitchLogin) {
    estado.textContent = T('Twitch conectada: {0}', conta.twitchLogin)
  } else {
    estado.textContent = T('Sem dados da Twitch no jogo.')
  }
  box.appendChild(estado)

  const ativos = []
  if (tw && tw.bonus) {
    for (const [chave, nome] of BONUS_TWITCH) {
      const resta = restanteTwitch(tw.bonus[chave])
      if (resta) ativos.push('+' + pct + '% ' + T(nome) + ' (' + resta + ')')
    }
  }
  if (!ativos.length && tw) {
    const resta = restanteTwitch(tw.bonusFim)
    if (resta) ativos.push('+' + pct + '% (' + resta + ')')
  }
  const bonus = document.createElement('p')
  bonus.className = 'tw-linha ' + (ativos.length ? 'tw-bonus' : 'tw-dim')
  if (ativos.length) {
    bonus.textContent = T('Bônus ativo: {0}', ativos.join(' · '))
  } else if (situacao === 'ao-vivo' || situacao === 'ativo') {
    bonus.textContent = T('Sem bônus ativo. Resgate pontos do canal na live oficial.')
  } else if (situacao === 'vinculado') {
    bonus.textContent = T('Sem bônus ativo. Assista à live oficial e resgate os pontos do canal.')
  } else {
    bonus.textContent = T('Resgates valem +{0}% por 1 hora e as horas se somam.', pct)
  }
  box.appendChild(bonus)

  const autoPrincipal = Boolean(appState.autoLives && appState.mainId === conta.id)
  const canais = (appState.twitchCanais && appState.twitchCanais[conta.id]) || (tw && tw.canais) || []
  if (autoPrincipal) {
    const abertas = Array.isArray(conta.twitchLives) ? conta.twitchLives : []
    const linhaAuto = document.createElement('p')
    linhaAuto.className = 'tw-linha ' + (abertas.length ? 'tw-bonus' : 'tw-dim')
    linhaAuto.textContent = abertas.length
      ? T('Lives automáticas abertas: {0}', abertas.join(', '))
      : T(
          'Lives automáticas ligadas. Abra o painel "Bônus Twitch" no jogo para o app ler os canais oficiais.',
        )
    box.appendChild(linhaAuto)
  } else if (canais.length) {
    const select = document.createElement('select')
    select.className = 'tw-canal'
    select.title = T('Canal oficial que o app assiste escondido e no mudo')
    const auto = document.createElement('option')
    auto.value = ''
    auto.textContent = T('Automático (ao vivo com pontos)')
    select.appendChild(auto)
    for (const canal of canais) {
      const opt = document.createElement('option')
      opt.value = canal.login
      const marcas = []
      if (canal.aoVivo) marcas.push(T('ao vivo'))
      if (canal.pontosAtivos) marcas.push(T('pontos ativos'))
      opt.textContent = (canal.nome || canal.login) + (marcas.length ? ' · ' + marcas.join(' · ') : '')
      select.appendChild(opt)
    }
    select.value = conta.twitchCanal || ''
    select.addEventListener('click', (event) => event.stopPropagation())
    select.addEventListener('change', () => api.setTwitch(conta.id, { canal: select.value }))
    box.appendChild(select)
  } else {
    const nota = document.createElement('p')
    nota.className = 'tw-linha tw-dim'
    nota.textContent = T('Abra o painel "Bônus Twitch" no jogo para o app ler os canais oficiais.')
    box.appendChild(nota)
  }

  const acoes = document.createElement('div')
  acoes.className = 'tw-acoes'
  const entrar = botao(T('Entrar na Twitch'), T('Abrir a Twitch nesta conta para fazer login'), () =>
    api.loginTwitch(conta.id),
  )
  if (autoPrincipal) {
    // As lives abertas e fechadas ficam com o modo automatico.
  } else if (conta.twitchOn) {
    acoes.appendChild(
      botao(T('Parar de assistir'), T('Fecha o canal oficial escondido desta conta.'), () =>
        api.setTwitch(conta.id, { on: false }),
      ),
    )
  } else {
    const assistir = botao(
      T('Assistir escondido'),
      conta.twitchLogin
        ? T('Abre o canal oficial atrás do jogo, no mudo, para ganhar pontos do canal. Mantenha a janela do app aberta.')
        : T('Entre na Twitch nesta conta antes de assistir escondido.'),
      () => api.setTwitch(conta.id, { on: true }),
    )
    if (!conta.twitchLogin) assistir.disabled = true
    acoes.appendChild(assistir)
  }
  if (!conta.twitchLogin) acoes.appendChild(entrar)
  if (!conta.twitchLogin) {
    const notaLogin = document.createElement('p')
    notaLogin.className = 'tw-linha tw-dim'
    notaLogin.textContent = T('Cada conta tem sua própria sessão da Twitch. Entre na Twitch para liberar o canal escondido.')
    box.appendChild(notaLogin)
  }
  box.appendChild(acoes)

  const conflito = (appState.twitchConflitos || []).find((c) => c.ids.includes(conta.id))
  if (conflito) {
    const aviso = document.createElement('div')
    aviso.className = 'tw-aviso'
    aviso.textContent =
      '⚠ ' +
      T(
        'A Twitch "{0}" também está em: {1}.',
        conflito.login,
        conflito.rotulos.filter((r) => r !== conta.rotulo).join(', '),
      )
    box.appendChild(aviso)
  }
  if (tw && tw.login && conta.twitchLogin && tw.login !== conta.twitchLogin) {
    const aviso = document.createElement('div')
    aviso.className = 'tw-aviso'
    aviso.textContent =
      '⚠ ' + T('A Twitch conectada ({0}) é diferente da vinculada no jogo ({1}).', conta.twitchLogin, tw.login)
    box.appendChild(aviso)
  }

  return box
}

// Bloco de lives do Poke Idle World no cartao: entradas na Twitch e na Kick
// (uma vez por conta) e o estado das lives abertas pelo modo automatico.
// Os botoes de login ficam so na conta principal e somem quando a sessao ja
// existe; nesse caso o cartao mostra que a rede esta conectada.
function blocoLivesWorld(conta) {
  // O aviso de lives so aparece nas contas principais, e sem texto de aviso:
  // ficam apenas os botoes de login e os selos de sessao conectada.
  const contasMundo = (appState.contas || []).filter((c) => c.jogoId === 'pokeidle-world')
  const principalId =
    appState.mainWorldId || (contasMundo[0] && contasMundo[0].id) || ''
  if (conta.id !== principalId) return null

  const box = document.createElement('div')
  box.className = 'tw-box'
  const logins = conta.loginsWorld || { twitch: false, kick: false }

  const redes = document.createElement('div')
  redes.className = 'tw-redes'
  const acoes = document.createElement('div')
  acoes.className = 'tw-acoes'
  const chipConectado = (rotulo, titulo) => {
    const chip = document.createElement('span')
    chip.className = 'tw-conectado-chip'
    chip.textContent = '✓ ' + T(rotulo)
    chip.title = T(titulo)
    redes.appendChild(chip)
  }
  if (logins.twitch) {
    chipConectado('Twitch conectada', 'Sessão da Twitch salva neste computador.')
  } else {
    acoes.append(
      botao(T('Entrar na Twitch'), T('Abrir a Twitch nesta conta para fazer login'), () =>
        api.loginLiveWorld(conta.id, 'twitch'),
      ),
    )
  }
  if (logins.kick) {
    chipConectado('Kick conectada', 'Sessão da Kick salva neste computador.')
  } else {
    acoes.append(
      botao(T('Entrar na Kick'), T('Abrir a Kick nesta conta para fazer login'), () =>
        api.loginLiveWorld(conta.id, 'kick'),
      ),
    )
  }
  if (redes.childElementCount) box.appendChild(redes)
  if (acoes.childElementCount) box.appendChild(acoes)
  if (!box.childElementCount) return null
  return box
}

// Bonus que o jogo manda pelo WebSocket: o cast e os outros bonus ativos.
function blocoBoosts(conta) {
  if (!conta.boostsVistos) return null
  const lista = (Array.isArray(conta.boosts) ? conta.boosts : []).filter(
    (b) => b && typeof b.key === 'string' && Number(b.pct) > 0,
  )
  const box = document.createElement('div')
  box.className = 'card-boosts'
  const cast = lista.find((b) => b.key === 'cast')
  const castEl = document.createElement('span')
  castEl.className = cast ? 'boost-chip' : 'boost-off'
  castEl.textContent = cast ? '📡 ' + T('Cast ativo: +{0}%', num(cast.pct)) : '📡 ' + T('Cast desligado')
  box.append(castEl)
  for (const b of lista) {
    if (b.key === 'cast') continue
    const chip = document.createElement('span')
    chip.className = 'boost-chip boost-' + b.key
    const nome = T(BOOST_NOMES[b.key] || b.key)
    chip.textContent = (BOOST_ICONES[b.key] || '✨') + ' ' + nome + ' ' + num(b.pct) + '%'
    box.append(chip)
  }
  return box
}

const INTERVALO_PARCEIRO_MS = 60_000
let parceirosChave = ''
let parceirosAtuais = []
let parceiroIndice = 0
let parceiroTimer = null

function agendarTrocaParceiro() {
  if (parceiroTimer) clearTimeout(parceiroTimer)
  parceiroTimer = null
  if (parceirosAtuais.length < 2) return
  parceiroTimer = setTimeout(() => {
    parceiroTimer = null
    parceiroIndice = (parceiroIndice + 1) % parceirosAtuais.length
    mostrarParceiro(true)
    agendarTrocaParceiro()
  }, INTERVALO_PARCEIRO_MS)
}

function mostrarParceiro(animar) {
  if (!barraParceiro) return
  const p = parceirosAtuais[parceiroIndice]
  if (!p) {
    if (parceiroArea) parceiroArea.hidden = true
    return
  }
  if (parceiroArea) parceiroArea.hidden = false
  barraParceiro.setAttribute('aria-label', T('Parceiro') + ': ' + p.nome)
  if (parceiroSelo) parceiroSelo.textContent = T('Parceiro')
  if (parceiroGrupo) {
    parceiroGrupo.textContent = p.grupo || ''
    parceiroGrupo.hidden = !p.grupo
  }
  if (parceiroNome) parceiroNome.textContent = p.nome
  if (parceiroTexto) {
    parceiroTexto.textContent = p.texto || ''
    parceiroTexto.hidden = !p.texto
    parceiroTexto.title = T('Abrir {0} em uma nova janela do navegador', p.nome)
    parceiroTexto.dataset.link = p.link
  }
  if (parceiroVisitar) {
    parceiroVisitar.textContent = T('Conhecer oferta')
    parceiroVisitar.title = T('Abrir {0} em uma nova janela do navegador', p.nome)
    parceiroVisitar.dataset.link = p.link
  }
  if (animar) {
    barraParceiro.classList.remove('trocando')
    void barraParceiro.offsetWidth
    barraParceiro.classList.add('trocando')
  }
}

function renderParceiros() {
  if (!barraParceiro) return
  const lista = (Array.isArray(appState.parceiros) ? appState.parceiros : []).filter(
    (p) => p && p.nome && p.link,
  )
  const idioma = window.IDLE_I18N && window.IDLE_I18N.idioma ? window.IDLE_I18N.idioma() : 'pt'
  const chave = JSON.stringify(lista) + '|' + idioma
  if (chave === parceirosChave) return
  parceirosChave = chave
  const linkAtual = parceirosAtuais[parceiroIndice] && parceirosAtuais[parceiroIndice].link
  parceirosAtuais = lista
  if (!lista.length) {
    if (parceiroTimer) clearTimeout(parceiroTimer)
    parceiroTimer = null
    if (parceiroArea) parceiroArea.hidden = true
    return
  }
  const atual = linkAtual ? lista.findIndex((p) => p.link === linkAtual) : 0
  parceiroIndice = atual >= 0 ? atual : 0
  mostrarParceiro(false)
  agendarTrocaParceiro()
}

// Apoio via compartilhamento de banda (Mellowtel): switch na barra superior.
function pintarApoio(info) {
  const disponivel = Boolean(info && info.available)
  if (apoioToggle) {
    apoioToggle.disabled = !disponivel
    apoioToggle.checked = Boolean(info && info.optIn)
  }
  if (apoioSwitch) {
    apoioSwitch.title = T(
      disponivel
        ? 'Ativar ou desativar o apoio via compartilhamento de banda'
        : 'Apoio indisponível neste momento',
    )
  }
}

function atualizarApoio() {
  if (!apoioToggle || typeof api.mellowtelStatus !== 'function') return
  api.mellowtelStatus().then(pintarApoio).catch(() => pintarApoio(null))
}

let apoioPopFixado = false
function fecharPopApoio() {
  apoioPopFixado = false
  if (apoioPop) apoioPop.hidden = true
  if (apoioMais) apoioMais.setAttribute('aria-expanded', 'false')
  if (typeof api.setOverlay === 'function') api.setOverlay(false)
}

function ligarApoio() {
  if (apoioToggle) {
    apoioToggle.addEventListener('change', async () => {
      apoioToggle.disabled = true
      const result = await api.toggleSupport().catch(() => null)
      if (!result || result.ok === false) {
        adicionarAviso((result && result.error) || 'Não consegui mudar o apoio.')
        atualizarApoio()
        return
      }
      const optIn = Boolean(result.optIn)
      apoioToggle.checked = optIn
      apoioToggle.disabled = false
      adicionarAviso(optIn ? 'Apoio ativado.' : 'Apoio desativado.')
    })
    atualizarApoio()
  }
  if (!apoioMaisWrap || !apoioMais || !apoioPop) return
  const mostrar = () => {
    apoioPop.hidden = false
    apoioMais.setAttribute('aria-expanded', 'true')
    if (typeof api.setOverlay === 'function') api.setOverlay(true)
  }
  const esconder = () => {
    if (apoioPopFixado) return
    apoioPop.hidden = true
    apoioMais.setAttribute('aria-expanded', 'false')
    if (typeof api.setOverlay === 'function') api.setOverlay(false)
  }
  apoioMaisWrap.addEventListener('mouseenter', mostrar)
  apoioMaisWrap.addEventListener('mouseleave', esconder)
  apoioMaisWrap.addEventListener('focusin', mostrar)
  apoioMaisWrap.addEventListener('focusout', esconder)
  apoioMais.addEventListener('click', (evento) => {
    evento.stopPropagation()
    if (!apoioPop.hidden && apoioPopFixado) {
      fecharPopApoio()
      return
    }
    apoioPopFixado = true
    mostrar()
  })
  document.addEventListener('click', (evento) => {
    if (apoioPopFixado && !apoioMaisWrap.contains(evento.target)) fecharPopApoio()
  })
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !apoioPop.hidden) fecharPopApoio()
  })
  for (const link of apoioPop.querySelectorAll('.apoio-link')) {
    link.addEventListener('click', (evento) => {
      evento.preventDefault()
      const url = link.dataset.url
      if (url && typeof api.abrirExterno === 'function') api.abrirExterno(url)
    })
  }
}

const ALERTAS_ABERTO_CHAVE = 'idle:alertas-aberto'
let alertasAberto = true
try {
  alertasAberto = localStorage.getItem(ALERTAS_ABERTO_CHAVE) !== '0'
} catch {
  // sem armazenamento: comeca aberto
}

const CARDS_MIN_CHAVE = 'idle:cards-minimizados'
const cardsMinimizados = (() => {
  try {
    const lista = JSON.parse(localStorage.getItem(CARDS_MIN_CHAVE) || '[]')
    return new Set(Array.isArray(lista) ? lista.filter((id) => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
})()

function alternarCardMinimizado(id) {
  if (cardsMinimizados.has(id)) cardsMinimizados.delete(id)
  else cardsMinimizados.add(id)
  try {
    localStorage.setItem(CARDS_MIN_CHAVE, JSON.stringify([...cardsMinimizados]))
  } catch {
    // sem armazenamento: vale so nesta sessao
  }
}

// Perfil anonimo para as metricas: so tema, idioma e quantidade de cards
// minimizados. O app principal junta os outros campos e envia uma vez ao dia.
function informarPerfilUso() {
  if (!api.enviarPerfil) return
  const idioma = window.IDLE_I18N && window.IDLE_I18N.idioma ? window.IDLE_I18N.idioma() : 'pt'
  try {
    void api
      .enviarPerfil({
        tema: document.documentElement.dataset.tema || '',
        idioma,
        minimizados: cardsMinimizados.size,
      })
      .catch(() => undefined)
  } catch {
    // sem perfil: nao atrapalha o app
  }
}

const AUTO_LIVES_ABERTO_CHAVE = 'idle:auto-lives-aberto'
let autoLivesAberto = true
try {
  autoLivesAberto = localStorage.getItem(AUTO_LIVES_ABERTO_CHAVE) !== '0'
} catch {
  // sem armazenamento: comeca aberto
}

function aplicarAutoLivesAberto() {
  if (autoLivesConteudo) autoLivesConteudo.hidden = !autoLivesAberto
  if (autoLivesToggle) {
    autoLivesToggle.textContent = autoLivesAberto ? '−' : '+'
    autoLivesToggle.setAttribute('aria-expanded', autoLivesAberto ? 'true' : 'false')
    const rotulo = T(autoLivesAberto ? 'Recolher lives automáticas' : 'Expandir lives automáticas')
    autoLivesToggle.title = rotulo
    autoLivesToggle.setAttribute('aria-label', rotulo)
  }
}

function aplicarAlertasAberto() {
  if (alertasConteudo) alertasConteudo.hidden = !alertasAberto
  if (alertasToggle) {
    alertasToggle.textContent = alertasAberto ? '−' : '+'
    alertasToggle.setAttribute('aria-expanded', alertasAberto ? 'true' : 'false')
    const rotulo = T(alertasAberto ? 'Recolher alertas' : 'Expandir alertas')
    alertasToggle.title = rotulo
    alertasToggle.setAttribute('aria-label', rotulo)
  }
}

let avisoSeq = 0
const avisoLista = []
function adicionarAviso(textoAviso, ...args) {
  avisoSeq += 1
  avisoLista.push({ id: avisoSeq, texto: textoAviso, args, em: Date.now() })
  while (avisoLista.length > 8) avisoLista.shift()
  renderAvisos()
}

function horaDoAviso(ms) {
  const d = new Date(ms)
  const dois = (n) => String(n).padStart(2, '0')
  return `${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`
}

function renderAvisos() {
  if (!avisosBox) return
  if (limparAvisosBtn) limparAvisosBtn.disabled = !avisoLista.length
  if (!avisoLista.length) {
    avisosBox.textContent = ''
    const p = document.createElement('p')
    p.className = 'nota dim'
    p.textContent = T('Sem avisos.')
    avisosBox.append(p)
    return
  }
  avisosBox.textContent = ''
  for (const item of avisoLista) {
    const div = document.createElement('div')
    div.className = 'aviso-item'
    const hora = document.createElement('span')
    hora.className = 'aviso-hora'
    hora.textContent = horaDoAviso(item.em)
    hora.title = new Date(item.em).toLocaleString()
    const texto = document.createElement('span')
    texto.className = 'aviso-texto'
    texto.textContent = T(item.texto, ...(item.args || []))
    div.append(hora, texto)
    avisosBox.append(div)
  }
}

let audioAlerta = null

function tocarAlertaSom() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    if (!audioAlerta) audioAlerta = new Ctx()
    if (audioAlerta.state === 'suspended') audioAlerta.resume().catch(() => {})
    const inicio = audioAlerta.currentTime + 0.02
    const notas = [880, 660, 880]
    notas.forEach((freq, i) => {
      const osc = audioAlerta.createOscillator()
      const ganho = audioAlerta.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const t = inicio + i * 0.18
      ganho.gain.setValueAtTime(0.0001, t)
      ganho.gain.exponentialRampToValueAtTime(0.22, t + 0.02)
      ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
      osc.connect(ganho)
      ganho.connect(audioAlerta.destination)
      osc.start(t)
      osc.stop(t + 0.18)
    })
  } catch {
    // Sem audio disponivel, o aviso visual continua.
  }
}

function livesAtuais() {
  if (!appState) return []
  return (Array.isArray(appState.lives) ? appState.lives : []).filter((l) => l && l.id)
}

function focarLivePorIndice(passo) {
  const lives = livesAtuais()
  if (lives.length < 2) return
  const atual = lives.findIndex((l) => l.ativa)
  const base = atual >= 0 ? atual : 0
  const alvo = lives[(base + passo + lives.length) % lives.length]
  if (alvo) api.focarLive(alvo.id)
}

function renderMenuLives() {
  if (!menuLives) return
  const vendo = Boolean(appState && appState.vendoLives)
  menuLives.hidden = !vendo
  if (!vendo) return
  const lives = livesAtuais()
  if (menuLivesContador) menuLivesContador.textContent = lives.length ? `(${lives.length})` : ''
  if (menuLivesLista) {
    menuLivesLista.textContent = ''
    if (!lives.length) {
      const vazio = document.createElement('p')
      vazio.className = 'nota dim'
      vazio.textContent = T('Nenhuma live aberta.')
      menuLivesLista.append(vazio)
    }
    for (const live of lives) {
      const item = document.createElement('button')
      item.type = 'button'
      item.className = 'live-item' + (live.ativa ? ' ativa' : '')
      item.title = T('Ir para esta live')
      item.setAttribute('aria-pressed', live.ativa ? 'true' : 'false')
      const topo = document.createElement('span')
      topo.className = 'live-item-topo'
      const plataforma = document.createElement('span')
      plataforma.className = 'live-plataforma ' + (live.plataforma === 'kick' ? 'kick' : 'twitch')
      plataforma.textContent = live.plataforma === 'kick' ? 'Kick' : 'Twitch'
      const canal = document.createElement('span')
      canal.className = 'live-canal'
      canal.textContent = live.canal || ''
      topo.append(plataforma, canal)
      const conta = document.createElement('span')
      conta.className = 'live-conta'
      conta.textContent = live.conta || ''
      item.append(topo, conta)
      item.addEventListener('click', () => api.focarLive(live.id))
      menuLivesLista.append(item)
    }
  }
  if (liveAnterior) liveAnterior.disabled = lives.length < 2
  if (liveProxima) liveProxima.disabled = lives.length < 2
}

function jogosHtml() {
  const jogos = appState.jogos || []
  const mostrar = jogos.length > 1
  // Com um jogo so, a edicao nao mostra o seletor nem cria os botoes.
  blocoJogos.hidden = !mostrar
  listaJogos.textContent = ''
  if (!mostrar) return
  for (const jogo of jogos) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = jogo.nome
    b.title = jogo.urlJogo
    b.classList.toggle('ativo', jogo.id === appState.jogoSelecionado)
    b.addEventListener('click', () => api.selecionarJogo(jogo.id))
    listaJogos.append(b)
  }
}

function render() {
  if (pointerDown) {
    pendingRender = true
    return
  }
  if (!appState) return
  if (appState.nomeApp && document.title !== appState.nomeApp) {
    document.title = appState.nomeApp
    if (nomeAppEl) nomeAppEl.textContent = appState.nomeApp
  }
  jogosHtml()
  renderParceiros()

  for (const b of document.querySelectorAll('.layouts button[data-layout]')) {
    b.classList.toggle('ativo', b.dataset.layout === appState.layout)
  }
  for (const b of document.querySelectorAll('button[data-layout-live]')) {
    b.classList.toggle('ativo', b.dataset.layoutLive === (appState.layoutLives || 'mosaico'))
  }
  const painelPos = ['esquerda', 'direita', 'superior', 'inferior'].includes(appState.painelPos)
    ? appState.painelPos
    : 'esquerda'
  const compacto = Boolean(appState.compacto)
  const minimizado = Boolean(appState.menuMinimizado)
  if (painelMenu) painelMenu.classList.toggle('minimizado', minimizado)
  if (restaurarMenu) {
    restaurarMenu.textContent = painelPos === 'direita' ? '«' : '»'
    const rotulo = T('Mostrar menu')
    restaurarMenu.title = rotulo
    restaurarMenu.setAttribute('aria-label', rotulo)
  }
  if (minimizarMenu) {
    const rotulo = T('Minimizar menu')
    minimizarMenu.title = rotulo
    minimizarMenu.setAttribute('aria-label', rotulo)
  }
  const chaveVisual = painelPos + '|' + (compacto ? '1' : '0') + '|' + (minimizado ? '1' : '0')
  if (chaveVisual !== layoutVisualAtual) {
    layoutVisualAtual = chaveVisual
    document.body.dataset.painel = painelPos
    document.body.dataset.compacto = compacto ? '1' : '0'
    requestAnimationFrame(medirPalco)
  }
  if (seletorPainel && document.activeElement !== seletorPainel) seletorPainel.value = painelPos
  if (compactoCb && document.activeElement !== compactoCb) compactoCb.checked = compacto
  const manter = el('manter-ativo')
  if (manter) manter.checked = Boolean(appState.manterAtivo)

  const autoLigado = Boolean(appState.autoLives)
  if (autoLivesCb && document.activeElement !== autoLivesCb) autoLivesCb.checked = autoLigado
  const jogoSel = appState.jogoSelecionado
  const contasJogo = (appState.contas || []).filter((c) => c.jogoId === jogoSel)
  const mainJogo = jogoSel === 'pokeidle-world' ? appState.mainWorldId : appState.mainId
  const mainMostrado = mainJogo || (contasJogo[0] && contasJogo[0].id) || ''
  if (autoLivesMain) {
    const assinatura = contasJogo.map((c) => c.id + ':' + c.rotulo).join('|')
    if (autoLivesMain.dataset.assinatura !== assinatura) {
      autoLivesMain.dataset.assinatura = assinatura
      autoLivesMain.textContent = ''
      for (const c of contasJogo) {
        const opt = document.createElement('option')
        opt.value = c.id
        opt.textContent = c.rotulo
        autoLivesMain.append(opt)
      }
    }
    if (document.activeElement !== autoLivesMain) autoLivesMain.value = mainMostrado
    autoLivesMain.disabled = !contasJogo.length
  }
  if (autoLivesNota) {
    if (!contasJogo.length) {
      autoLivesNota.textContent = T('Adicione uma conta para abrir as lives automaticamente.')
    } else if (!autoLigado) {
      autoLivesNota.textContent = T('Desligado. Ligue para abrir as lives oficiais sozinho.')
    } else if (!mainJogo) {
      autoLivesNota.textContent = T('Ligado. Escolha a conta principal.')
    } else if (jogoSel === 'pokeidle-world') {
      autoLivesNota.textContent = T(
        'Ligado. A conta principal do Poke Idle World abre até 5 lives oficiais ao vivo com bônus e troca quando a live cair. O cast é iniciado em todas as contas do Poke Idle World.',
      )
    } else {
      autoLivesNota.textContent = T(
        'Ligado. A conta principal abre até 2 lives oficiais ao vivo com pontos e troca quando a live cair. Abra o painel "Bônus Twitch" no jogo para o app ler os canais.',
      )
    }
  }

  if (verLivesBtn) {
    const vendo = Boolean(appState.vendoLives)
    verLivesBtn.textContent = vendo ? T('Ver jogos') : T('Ver lives')
    verLivesBtn.title = vendo
      ? T('Volta a mostrar as telas dos jogos')
      : T('Mostra as lives abertas no lugar dos jogos')
    verLivesBtn.setAttribute('aria-pressed', vendo ? 'true' : 'false')
    verLivesBtn.classList.toggle('ativo', vendo)
    verLivesBtn.disabled = !vendo && !appState.livesAbertas
  }

  const temRevives = appState.jogoSelecionado !== 'pokeidle-world'
  if (alertaRevivesItem) alertaRevivesItem.hidden = !temRevives
  const limites = appState.alertas || {}
  const camposAlerta = [
    { chave: 'pocoes', ativo: alertaPocoesAtivo, input: alertaPocoes },
    { chave: 'bolas', ativo: alertaBolasAtivo, input: alertaBolas },
    { chave: 'revives', ativo: alertaRevivesAtivo, input: alertaRevives },
  ]
  for (const campo of camposAlerta) {
    const ativo = Boolean(limites[campo.chave + 'Ativo'])
    if (campo.ativo && document.activeElement !== campo.ativo) campo.ativo.checked = ativo
    if (campo.input) {
      if (document.activeElement !== campo.input) campo.input.value = String(limites[campo.chave] ?? 0)
      campo.input.disabled = !ativo
    }
  }
  const painelAtivo = limites.painel !== false
  const avisosAtivo = limites.avisos !== false
  const somAtivo = limites.som !== false
  if (alertaTipoPainel && document.activeElement !== alertaTipoPainel) alertaTipoPainel.checked = painelAtivo
  if (alertaTipoAvisos && document.activeElement !== alertaTipoAvisos) alertaTipoAvisos.checked = avisosAtivo
  if (alertaTipoSom && document.activeElement !== alertaTipoSom) alertaTipoSom.checked = somAtivo
  const escolhidos = []
  if (painelAtivo) escolhidos.push(T('Painel'))
  if (avisosAtivo) escolhidos.push(T('Avisos'))
  if (somAtivo) escolhidos.push(T('Som'))
  if (alertaTiposResumo) alertaTiposResumo.textContent = escolhidos.length ? escolhidos.join(', ') : T('Nenhum')
  aplicarAlertasAberto()
  aplicarAutoLivesAberto()
  renderMenuLives()

  const doJogo = contasDoJogo(appState.jogoSelecionado)
  contador.textContent = `${doJogo.length}/${appState.max}`
  addConta.disabled = doJogo.length >= appState.max
  limiteNota.textContent =
    doJogo.length >= appState.max ? T('Limite de {0} contas neste jogo atingido.', appState.max) : ''

  const idsAtuais = new Set((appState.contas || []).map((c) => c.id))
  for (const id of [...cardsCache.keys()]) {
    if (!idsAtuais.has(id)) cardsCache.delete(id)
  }
  const desejados = []
  if (!doJogo.length) {
    const chaveVazio = idiomaAtual()
    if (!vazioCard || vazioCard.chave !== chaveVazio) {
      const vazio = document.createElement('div')
      vazio.className = 'vazio'
      vazio.textContent = T('Nenhuma conta neste jogo. Clique em + Conta e faça o login no jogo.')
      vazioCard = { chave: chaveVazio, node: vazio }
    }
    desejados.push(vazioCard.node)
  } else {
    doJogo.forEach((conta, indice) => {
      const assinatura = assinaturaCard(conta, indice, doJogo.length)
      const salvo = cardsCache.get(conta.id)
      if (salvo && salvo.assinatura === assinatura) {
        desejados.push(salvo.node)
        return
      }
      const node = renderCard(conta, indice, doJogo.length)
      cardsCache.set(conta.id, { assinatura, node })
      desejados.push(node)
    })
  }
  const atuais = [...listaContas.children]
  const mudouLista =
    atuais.length !== desejados.length || desejados.some((node, i) => atuais[i] !== node)
  if (mudouLista) listaContas.replaceChildren(...desejados)
  renderAtualizacao()
  renderAvisos()
}

document.addEventListener('mousedown', () => {
  pointerDown = true
}, true)
document.addEventListener('mouseup', () => {
  pointerDown = false
  if (pendingRender) {
    pendingRender = false
    render()
  }
}, true)
window.addEventListener('blur', () => {
  pointerDown = false
  pendingRender = false
})

function medirPalco() {
  const palco = el('palco')
  const rect = palco.getBoundingClientRect()
  api.setPalco({
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  })
}

function aoMudar() {
  if (!appState) return
  const alvo = appState.jogoSelecionado || (appState.jogos[0] && appState.jogos[0].id)
  if (!alvo) return
  api.addConta(alvo)
}

function converterLimite(input) {
  const n = Math.floor(Number(input.value))
  return Number.isFinite(n) && n >= 0 ? n : 0
}

// ---------- tema ----------

function temaSalvo() {
  try {
    const salvo = localStorage.getItem(TEMA_CHAVE)
    // O antigo Game Boy Color virou Prompt; o novo Game Boy Color usa outra chave.
    if (salvo === 'gbc' && localStorage.getItem(TEMA_VERSAO_CHAVE) !== '2') {
      localStorage.setItem(TEMA_CHAVE, 'prompt')
      localStorage.setItem(TEMA_VERSAO_CHAVE, '2')
      return 'prompt'
    }
    return TEMAS.includes(salvo) ? salvo : 'escuro'
  } catch {
    return 'escuro'
  }
}

function aplicarTema(tema) {
  const escolhido = TEMAS.includes(tema) ? tema : 'escuro'
  document.documentElement.dataset.tema = escolhido
  if (seletorTema) seletorTema.value = escolhido
}

function trocarTema(tema) {
  aplicarTema(tema)
  try {
    localStorage.setItem(TEMA_CHAVE, document.documentElement.dataset.tema)
    localStorage.setItem(TEMA_VERSAO_CHAVE, '2')
  } catch {
    // sem armazenamento: vale so nesta sessao
  }
  informarPerfilUso()
}

// ---------- atualizacao automatica ----------

function renderAtualizacao() {
  if (!atualizacaoBox) return
  const st = atualizacaoEstado || { fase: 'ociosa' }
  atualizacaoBox.hidden = st.fase === 'ociosa'
  atualizacaoBox.classList.toggle('pronto', st.fase === 'pronto')
  atualizacaoBox.classList.toggle('erro', st.fase === 'erro')
  if (atualizacaoBox.hidden) return
  const versao = st.versao || ''
  if (st.fase === 'disponivel') {
    atualizacaoTexto.textContent = T('Versão {0} disponível.', versao)
    atualizacaoAcao.textContent = T('Atualizar agora')
    atualizacaoAcao.disabled = false
  } else if (st.fase === 'baixando') {
    const pct = Math.max(0, Math.min(100, Number(st.percentual) || 0))
    atualizacaoTexto.textContent = pct > 0
      ? T('Baixando atualização... {0}%', pct)
      : T('Baixando atualização...')
    atualizacaoAcao.textContent = T('Baixando...')
    atualizacaoAcao.disabled = true
  } else if (st.fase === 'pronto') {
    atualizacaoTexto.textContent = T(
      'Versão {0} pronta. Reinicie para carregar a nova versão.',
      versao,
    )
    atualizacaoAcao.textContent = T('Reiniciar e atualizar')
    atualizacaoAcao.disabled = false
  } else if (st.fase === 'instalando') {
    atualizacaoTexto.textContent = T('Reiniciando para atualizar...')
    atualizacaoAcao.textContent = T('Reiniciando...')
    atualizacaoAcao.disabled = true
  } else if (st.fase === 'erro') {
    atualizacaoTexto.textContent = T('Falha na atualização: {0}', st.erro || '')
    atualizacaoAcao.textContent = T('Tentar novamente')
    atualizacaoAcao.disabled = false
  }
}

function aplicarEstadoAtualizacao(novo) {
  if (!novo || typeof novo !== 'object') return
  atualizacaoEstado = novo
  renderAtualizacao()
}

async function verificarAtualizacaoApp(manual) {
  let ultima = 0
  try {
    ultima = Number(localStorage.getItem(ATUALIZACAO_CHECK_KEY) || 0)
  } catch {
    // Sem armazenamento: verifica sempre.
  }
  if (!manual && Date.now() - ultima < 24 * 60 * 60_000) return
  const r = await api.verificarAtualizacao()
  try {
    if (r && r.ok) localStorage.setItem(ATUALIZACAO_CHECK_KEY, String(Date.now()))
  } catch {
    // Sem armazenamento: segue sem salvar o horario.
  }
  if (!r || !r.ok) {
    if (manual) {
      adicionarAviso(
        T('Não foi possível verificar a atualização: {0}', r && r.erro ? r.erro : ''),
      )
    }
    return
  }
  if (manual) {
    if (r.disponivel) adicionarAviso(T('Versão {0} disponível.', r.versao))
    else adicionarAviso(T('Você está na versão mais recente.'))
  }
}

function ligarAtualizacao() {
  api.onAtualizacao((novo) => aplicarEstadoAtualizacao(novo))
  if (atualizacaoAcao) {
    atualizacaoAcao.addEventListener('click', async () => {
      const st = atualizacaoEstado || {}
      if (st.fase === 'disponivel' || st.fase === 'erro') {
        const r = await api.baixarAtualizacao()
        if (!r || !r.ok) {
          adicionarAviso(T('Falha na atualização: {0}', (r && r.erro) || ''))
        }
      } else if (st.fase === 'pronto') {
        atualizacaoAcao.disabled = true
        const r = await api.instalarAtualizacao()
        if (!r || !r.ok) {
          atualizacaoAcao.disabled = false
          renderAtualizacao()
          adicionarAviso(T('Não foi possível iniciar a atualização.'))
        }
      }
    })
  }
  if (verificarAtualizacaoBtn) {
    verificarAtualizacaoBtn.addEventListener('click', () => void verificarAtualizacaoApp(true))
  }
}

// ---------- dados: CSV e backup ----------

function ligarDados() {
  const botaoHistorico = el('export-history')
  if (botaoHistorico) {
    botaoHistorico.addEventListener('click', async () => {
      const r = await api.exportarHistorico()
      if (r && r.ok) adicionarAviso('Histórico salvo: {0} linha(s).', r.linhas)
      else if (r && r.erro) adicionarAviso('Falha ao salvar: {0}', r.erro)
    })
  }
  const botaoExportar = el('backup-export')
  if (botaoExportar) {
    botaoExportar.addEventListener('click', async () => {
      const r = await api.exportarBackup()
      if (r && r.ok) adicionarAviso('Backup salvo: {0}', r.file)
      else if (r && r.erro) adicionarAviso('Falha no backup: {0}', r.erro)
    })
  }
  const botaoImportar = el('backup-import')
  if (botaoImportar) {
    botaoImportar.addEventListener('click', async () => {
      if (!window.confirm(T('Importar backup substitui as contas e ajustes atuais. Continuar?'))) return
      const r = await api.importarBackup()
      if (r && r.ok) {
        adicionarAviso('Backup importado.')
        appState = await api.getEstado()
        render()
      } else if (r && r.erro) {
        adicionarAviso('Falha na importação: {0}', BACKUP_ERROS[r.erro] ? T(BACKUP_ERROS[r.erro]) : r.erro)
      }
    })
  }
}

async function iniciar() {
  aplicarTema(temaSalvo())
  if (seletorTema) seletorTema.addEventListener('change', () => trocarTema(seletorTema.value))

  for (const b of document.querySelectorAll('.layouts button[data-layout]')) {
    b.addEventListener('click', () => api.setLayout(b.dataset.layout))
  }
  for (const b of document.querySelectorAll('button[data-layout-live]')) {
    b.addEventListener('click', () => api.setLayoutLives(b.dataset.layoutLive))
  }
  if (minimizarMenu) minimizarMenu.addEventListener('click', () => api.setMenuMinimizado(true))
  if (restaurarMenu) restaurarMenu.addEventListener('click', () => api.setMenuMinimizado(false))
  if (liveAnterior) liveAnterior.addEventListener('click', () => focarLivePorIndice(-1))
  if (liveProxima) liveProxima.addEventListener('click', () => focarLivePorIndice(1))
  if (seletorPainel) seletorPainel.addEventListener('change', () => api.setPainelPos(seletorPainel.value))
  if (compactoCb) compactoCb.addEventListener('change', () => api.setCompacto(compactoCb.checked))
  addConta.addEventListener('click', aoMudar)
  el('reload-all').addEventListener('click', () => api.recarregarTudo())
  const ligarAlerta = (chave, input, checkbox, padrao) => {
    if (input) {
      input.addEventListener('change', () => api.setAlertas({ [chave]: converterLimite(input) }))
    }
    if (checkbox && input) {
      checkbox.addEventListener('change', () => {
        const patch = { [chave + 'Ativo']: checkbox.checked }
        if (checkbox.checked && converterLimite(input) <= 0) {
          input.value = String(padrao)
          patch[chave] = padrao
        }
        api.setAlertas(patch)
      })
    }
  }
  ligarAlerta('pocoes', alertaPocoes, alertaPocoesAtivo, 20)
  ligarAlerta('bolas', alertaBolas, alertaBolasAtivo, 10)
  ligarAlerta('revives', alertaRevives, alertaRevivesAtivo, 5)
  for (const [controle, chave] of [
    [alertaTipoPainel, 'painel'],
    [alertaTipoAvisos, 'avisos'],
    [alertaTipoSom, 'som'],
  ]) {
    if (controle) {
      controle.addEventListener('change', () => api.setAlertas({ [chave]: controle.checked }))
    }
  }
  if (autoLivesToggle) {
    autoLivesToggle.addEventListener('click', () => {
      autoLivesAberto = !autoLivesAberto
      try {
        localStorage.setItem(AUTO_LIVES_ABERTO_CHAVE, autoLivesAberto ? '1' : '0')
      } catch {
        // sem armazenamento: vale so nesta sessao
      }
      aplicarAutoLivesAberto()
    })
  }
  if (alertasToggle) {
    alertasToggle.addEventListener('click', () => {
      alertasAberto = !alertasAberto
      try {
        localStorage.setItem(ALERTAS_ABERTO_CHAVE, alertasAberto ? '1' : '0')
      } catch {
        // sem armazenamento: vale so nesta sessao
      }
      aplicarAlertasAberto()
    })
  }
  if (alertaTiposBtn && alertaTiposMenu) {
    alertaTiposBtn.addEventListener('click', (evento) => {
      evento.stopPropagation()
      const abrir = alertaTiposMenu.hidden
      alertaTiposMenu.hidden = !abrir
      alertaTiposBtn.setAttribute('aria-expanded', abrir ? 'true' : 'false')
      if (abrir) {
        // Se nao couber abaixo do botao, abre para cima para mostrar as 3 opcoes.
        alertaTiposMenu.classList.remove('para-cima')
        const botaoRect = alertaTiposBtn.getBoundingClientRect()
        const menuAltura = alertaTiposMenu.offsetHeight
        if (window.innerHeight - botaoRect.bottom < menuAltura + 12) {
          alertaTiposMenu.classList.add('para-cima')
        }
        const primeiro = alertaTiposMenu.querySelector('input')
        if (primeiro) primeiro.focus()
      } else {
        alertaTiposMenu.classList.remove('para-cima')
      }
    })
    document.addEventListener('click', (evento) => {
      if (alertaTiposMenu.hidden) return
      if (alertaTiposBtn.contains(evento.target) || alertaTiposMenu.contains(evento.target)) return
      alertaTiposMenu.hidden = true
      alertaTiposBtn.setAttribute('aria-expanded', 'false')
    })
    document.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Escape' || alertaTiposMenu.hidden) return
      alertaTiposMenu.hidden = true
      alertaTiposBtn.setAttribute('aria-expanded', 'false')
      alertaTiposBtn.focus()
    })
  }
  if (limparAvisosBtn) {
    limparAvisosBtn.addEventListener('click', () => {
      avisoLista.length = 0
      renderAvisos()
    })
  }
  ligarApoio()
  el('manter-ativo').addEventListener('change', (event) => api.setManterAtivo(event.target.checked))
  if (autoLivesCb) autoLivesCb.addEventListener('change', () => api.setAutoLives(autoLivesCb.checked))
  if (autoLivesMain)
    autoLivesMain.addEventListener('change', () => api.setMainAccount(autoLivesMain.value))
  if (verLivesBtn)
    verLivesBtn.addEventListener('click', () => api.setVerLives(!(appState && appState.vendoLives)))
  el('sair').addEventListener('click', () => api.sair())
  if (parceiroVisitar) {
    parceiroVisitar.addEventListener('click', () => {
      const link = parceiroVisitar.dataset.link
      if (link) api.abrirLink(link)
    })
  }
  if (parceiroTexto) {
    const abrirAnuncio = () => {
      const link = parceiroTexto.dataset.link
      if (link) api.abrirLink(link)
    }
    parceiroTexto.addEventListener('click', abrirAnuncio)
    parceiroTexto.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Enter' && evento.key !== ' ') return
      evento.preventDefault()
      abrirAnuncio()
    })
  }
  ligarDados()
  ligarAtualizacao()

  if (window.IDLE_I18N) {
    window.IDLE_I18N.onChange(() => {
      render()
      informarPerfilUso()
    })
  }

  api.onEstado((novo) => {
    appState = novo
    render()
  })
  api.onAviso((mensagem) => adicionarAviso(mensagem))
  api.onAlertaSom(() => tocarAlertaSom())
  api.onHistorico((pontos) => {
    historico = Array.isArray(pontos) ? pontos : []
    historicoRev += 1
    render()
  })

  const palco = el('palco')
  new ResizeObserver(medirPalco).observe(palco)
  window.addEventListener('resize', medirPalco)
  medirPalco()

  try {
    const pontos = await api.getHistorico()
    if (Array.isArray(pontos)) historico = pontos
  } catch {
    // sem historico: o grafico fica vazio ate a proxima amostra
  }
  appState = await api.getEstado()
  render()
  informarPerfilUso()
  try {
    const st = await api.estadoAtualizacao()
    if (st) aplicarEstadoAtualizacao(st)
  } catch {
    // Sem estado de atualizacao salvo: segue para a verificacao normal.
  }
  void verificarAtualizacaoApp(false)
  setInterval(() => void verificarAtualizacaoApp(false), 60 * 60_000)
}

void iniciar()

/* Interface do painel: roda isolada para nao conflitar com window.api do preload. */
(() => {
const api = window.api

const STATUS_TEXT = {
  loading: 'Carregando',
  ok: 'Rodando',
  login: 'Precisa de login',
  offline: 'Sem conexao',
  crashed: 'Travada',
  stopped: 'Parada',
}

const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const full = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

let appState = {
  accounts: [],
  layout: 'grid',
  sidebarPosition: 'left',
  compact: false,
  activeId: null,
  max: 4,
  keepAwake: true,
  alerts: { potions: 20, balls: 10, mode: 'ambos' },
  mosaicOpen: false,
  autoBonus: false,
  mainId: null,
}
let statsById = {}
let historyById = {}
let historySeries = {}

const el = (id) => document.getElementById(id)
const list = el('account-list')
const stage = el('stage')
const counter = el('counter')
const limitNote = el('limit-note')
const empty = el('stage-empty')
const addButton = el('add-account')
const alertPotions = el('alert-potions')
const alertBalls = el('alert-balls')
const alertMode = el('alert-mode')
const toastEl = el('toast')
const livesModal = el('lives-modal')
const livesBody = el('lives-body')
const livesTitle = el('lives-title')
const mosaicBar = el('mosaic-bar')
const mosaicInfo = el('mosaic-info')
const viewToggle = el('view-toggle')
const affiliateName = el('affiliate-name')
const affiliateTag = el('affiliate-tag')
let livesId = null
let partnersFor = null
let partnersList = null
let recModal = el('rec-modal')
let recBody = el('rec-body')

// Link de indicação para criar conta no jogo.
const SIGNUP_URL = 'https://poke.idleworld.online/?ref=QS84C9H'
// Link de indicação do FreeBuff.
const FREEBUFF_URL = 'https://freebuff.com/?ref=ref-26d6608c-1e68-453f-9140-69efc555cded&via=rewards_link'
// Link de indicação da Hostinger.
const HOSTINGER_URL = 'https://www.hostinger.com/br?REFERRALCODE=BS8ALEXANWSI'

// Lives abertas por conta. O jogo conta ate 5 lives oficiais ao mesmo tempo.
const MAX_LIVES = 5

let RECOMMENDATIONS = [
  { group: 'Hospedagem de sites', items: [
    { name: 'Hostinger', short: 'Hospedagem, domínio e e-mail para publicar seu site.', url: HOSTINGER_URL },
  ]},
  { group: 'Ferramentas de IA', items: [
    { name: 'FreeBuff', short: 'Agente de código que trabalha no seu projeto, direto no computador.', url: FREEBUFF_URL },
  ]},
  { group: 'Privacidade', items: [
    { name: 'NordVPN', short: 'Link de afiliado para o site oficial da NordVPN.', url: 'https://go.nordvpn.net/aff_c?offer_id=15&aff_id=163631&url_id=902' },
    { name: 'NordPass', short: 'Link de afiliado para o site oficial da NordPass.', url: 'https://go.nordpass.io/aff_c?offer_id=488&aff_id=163631&url_id=9356' },
  ]},
]

// Parceiros do site (dados.json, via processo principal). Sem lista, ficam os de cima.
function atualizarParceiros(lista) {
  if (!Array.isArray(lista) || !lista.length) return
  const ordem = []
  const grupos = new Map()
  for (const item of lista) {
    const nome = String((item && item.nome) || '').trim()
    const link = String((item && item.link) || '').trim()
    if (!nome || !/^https?:\/\//i.test(link)) continue
    const grupo = String((item && item.grupo) || '').trim() || 'Parceiros'
    if (!grupos.has(grupo)) {
      grupos.set(grupo, [])
      ordem.push(grupo)
    }
    grupos
      .get(grupo)
      .push({
        id: String((item && item.id) || ''),
        name: nome,
        short: String((item && item.texto) || '').trim(),
        url: link,
      })
  }
  if (!ordem.length) return
  RECOMMENDATIONS = ordem.map((grupo) => ({ group: grupo, items: grupos.get(grupo) }))
  montarAfiliados()
  if (recModal && !recModal.hidden) renderRec()
  // So redesenha o parceiro do topo. Sem isso, o box troca a cada leitura nova.
  pintarAfiliado()
}

function openRec() {
  if (!recModal) return
  fecharPopApoio()
  // O jogo e as lives ficam por cima do HTML. Sem isso so o fundo escuro aparece.
  api.setOverlay(true)
  recModal.hidden = false
  renderRec()
}

function closeRec() {
  if (recModal) recModal.hidden = true
  api.setOverlay(false)
}

// Apoio via Mellowtel: o botao do topo mostra e troca o mesmo estado do modal.
function trApp(texto) {
  return window.PIM_I18N ? window.PIM_I18N.tr(texto) : texto
}
function pintarApoio(info) {
  const caixa = el('support-toggle')
  if (!caixa) return
  const disponivel = Boolean(info && info.available)
  caixa.disabled = !disponivel
  caixa.checked = Boolean(info && info.optIn)
  const rotulo = el('support-switch')
  if (rotulo) {
    rotulo.title = trApp(
      disponivel
        ? 'Ativar ou desativar o apoio via compartilhamento de banda'
        : 'Apoio indisponível neste momento',
    )
  }
}
function atualizarApoio() {
  if (typeof api.mellowtelStatus !== 'function') return
  api.mellowtelStatus().then(pintarApoio).catch(() => pintarApoio(null))
}

function renderRec() {
  if (!recBody) return
  recBody.textContent = ''
  const intro = document.createElement('p')
  intro.className = 'rec-intro'
  intro.textContent = 'Serviços que apoiam o app. Ao assinar por estes links, parte do valor vai para o projeto, sem custo extra para você. Nenhum site de aposta ou jogo de azar aparece aqui.'
  recBody.append(intro)
  for (const group of RECOMMENDATIONS) {
    const title = document.createElement('p')
    title.className = 'rec-section'
    title.textContent = group.group
    recBody.append(title)
    const grid = document.createElement('div')
    grid.className = 'rec-grid'
    for (const item of group.items) {
      const card = document.createElement('div')
      card.className = 'rec-card'
      const name = document.createElement('span')
      name.className = 'rec-name'
      name.textContent = item.name
      const text = document.createElement('span')
      text.className = 'rec-text'
      text.textContent = item.short
      const link = button(
        'Ver oferta',
        'Abrir o site em uma nova janela',
        () => {
          if (item.id) api.contar('parceiro', item.id)
          api.openExternal(item.url)
        },
        'rec-link',
      )
      card.append(name, text, link)
      grid.append(card)
    }
    recBody.append(grid)
  }
  // Apoio via compartilhamento de banda.
  const supportTitle = document.createElement('p')
  supportTitle.className = 'modal-note'
  supportTitle.style.fontWeight = '600'
  supportTitle.textContent = 'Apoiar o app (opcional)'
  recBody.append(supportTitle)
  const supportNote = document.createElement('p')
  supportNote.className = 'modal-note dim'
  supportNote.textContent = 'Compartilhe banda não usada com consentimento. Você pode ativar ou desativar a qualquer momento.'
  recBody.append(supportNote)
  const supportRow = document.createElement('div')
  supportRow.className = 'modal-row'
  const status = document.createElement('span')
  status.className = 'modal-note'
  status.textContent = 'Apoio: verificando…'
  const toggle = button('Alternar apoio', 'Ativar ou desativar o compartilhamento de banda', async () => {
    const result = await api.toggleSupport()
    if (result && result.ok === false) {
      toast(result.error || 'Falha no apoio.')
      return
    }
    const opted = Boolean(result && result.optIn)
    status.textContent = 'Apoio: ' + (opted ? 'ativo' : 'inativo')
    toast(opted ? 'Apoio ativado.' : 'Apoio desativado.')
    atualizarApoio()
  }, 'primary')
  supportRow.append(status, toggle)
  recBody.append(supportRow)
  // Status inicial.
  api.mellowtelStatus()
    .then((info) => {
      pintarApoio(info)
      if (!info || !info.available) {
        status.textContent = 'Apoio: indisponível (sem chave configurada)'
        return
      }
      status.textContent = 'Apoio: ' + (info.optIn ? 'ativo' : 'inativo')
    })
    .catch(() => { status.textContent = 'Apoio: indisponível' })
  const policy = document.createElement('p')
  policy.className = 'modal-note dim'
  policy.innerHTML = 'Termos e privacidade do apoio: <a href="https://www.mellowtel.com/terms-and-conditions" target="_blank" rel="noopener">Termos</a> · <a href="https://www.mellowtel.com/privacy-policy" target="_blank" rel="noopener">Privacidade</a>'
  recBody.append(policy)
}

let toastTimer = null
function toast(message) {
  toastEl.textContent = message
  toastEl.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3600)
}

function num(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  return compact.format(value)
}

function numFull(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return ''
  return full.format(value)
}

function button(label, title, onClick, extraClass) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.title = title
  b.className = extraClass || ''
  b.addEventListener('click', onClick)
  return b
}

// Imagem do pokemon pelo numero da pokedex. O mesmo elemento e reaproveitado
// entre as atualizacoes do card, senao a imagem pisca a cada leitura nova.
const spriteCache = new Map()

// Cada sprite tem uma margem vazia diferente. Mede o desenho e amplia para ele
// ocupar quase todo o quadro do card.
function fitSprite(img) {
  const box = 40
  const target = 34
  try {
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let minX = canvas.width
    let minY = canvas.height
    let maxX = 0
    let maxY = 0
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        if (data[(y * canvas.width + x) * 4 + 3] <= 20) continue
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
    const longest = Math.max(maxX - minX + 1, maxY - minY + 1)
    if (longest <= 0) return
    const shown = (longest * box) / canvas.width
    const scale = Math.min(3, target / shown)
    img.style.transform = `scale(${scale.toFixed(2)})`
  } catch {
    img.style.transform = 'scale(1.6)'
  }
}

function sprite(dex, label) {
  if (typeof dex !== 'number' || dex <= 0) return document.createTextNode('')
  let img = spriteCache.get(dex)
  if (!img) {
    img = document.createElement('img')
    img.className = 'card-sprite'
    img.draggable = false
    img.crossOrigin = 'anonymous'
    img.addEventListener('load', () => fitSprite(img), { once: true })
    img.addEventListener('error', () => img.remove(), { once: true })
    // O app guarda a imagem no proprio disco; o servidor externo so e usado uma vez.
    img.src = `pim://sprite/${dex}.png`
    spriteCache.set(dex, img)
  }
  img.alt = label || ''
  const box = document.createElement('span')
  box.className = 'card-sprite-box'
  box.append(img)
  return box
}

const BOOST_ICON = {
  stream: '📺',
  cast: '📡',
  vip: '💎',
  event: '🎉',
  gym: '🏅',
  guild: '🛡️',
  held: '🎽',
  star: '⭐',
  discord: '🎧',
  album: '🃏',
  completion: '📖',
  codex: '📜',
  mentor: '🧑‍🏫',
  typeDay: '🔮',
  debuff: '🌀',
}

const BOOST_NAME = {
  stream: 'Bônus por assistir live oficial',
  cast: 'Bônus do seu cast no ar (sem senha)',
  vip: 'VIP',
  event: 'Evento',
  gym: 'Medalhas',
  guild: 'Guilda',
  held: 'Item X-Experience',
  star: 'Bônus de slot',
  discord: 'Discord',
  album: 'Álbum de cards',
  completion: 'Coleção',
  codex: 'Códice',
  mentor: 'Mentoria',
  typeDay: 'Tipo do dia',
  debuff: 'Distorção',
}

function minutes(seconds) {
  if (typeof seconds !== 'number' || seconds < 30) return '0 min'
  const total = Math.round(seconds / 60)
  if (total < 60) return total + ' min'
  return Math.floor(total / 60) + 'h' + String(total % 60).padStart(2, '0')
}

// ---------- lives da Twitch e da Kick ----------

function closeLives() {
  livesModal.hidden = true
  api.setOverlay(false)
  livesId = null
  partnersFor = null
  partnersList = null
}

function openLives(id) {
  livesId = id
  partnersFor = null
  partnersList = null
  fecharPopApoio()
  // Esconde o jogo e as lives para o painel das lives ficar visivel.
  api.setOverlay(true)
  livesModal.hidden = false
  renderLives()
}

function renderLives() {
  const account = (appState.accounts || []).find((a) => a.id === livesId)
  if (!account) {
    closeLives()
    return
  }
  livesTitle.textContent = 'Lives · ' + account.label
  livesBody.textContent = ''

  const live = account.live
  const status = document.createElement('p')
  status.className = 'modal-note'
  if (!live) {
    status.textContent = 'Lendo o bônus e as moedas do jogo…'
  } else if (live.error) {
    status.textContent = 'Não consegui ler as lives: ' + live.error
  } else {
    const bits = [
      'Twitch ' + (live.linked.twitch ? 'vinculada' : 'não vinculada'),
      'Kick ' + (live.linked.kick ? 'vinculada' : 'não vinculada'),
      '🪙 ' + num(live.coins) + ' moedas',
      minutes(live.todaySeconds) + ' hoje de ' + minutes(live.capSeconds),
    ]
    if (live.family) bits.push('família ' + live.family)
    status.textContent = bits.join(' · ')
  }
  livesBody.append(status)

  const autoRow = document.createElement('div')
  autoRow.className = 'modal-row'
  const autoLabel = document.createElement('label')
  autoLabel.className = 'switch'
  autoLabel.title = 'Escolhe e abre as melhores lives sozinho e vigia o bônus de cast'
  const autoInput = document.createElement('input')
  autoInput.type = 'checkbox'
  autoInput.checked = Boolean(appState.autoBonus)
  autoInput.addEventListener('change', () => api.setAutoBonus(autoInput.checked))
  const autoText = document.createElement('span')
  autoText.textContent = 'Auto bônus (lives e cast)'
  autoLabel.append(autoInput, autoText)
  const isMain = appState.mainId === account.id
  const mainBtn = button(
    isMain ? 'Principal' : 'Tornar principal',
    'A conta principal abre as lives automáticas',
    () => api.setMainAccount(account.id),
    isMain ? 'on' : '',
  )
  autoRow.append(autoLabel, mainBtn)
  livesBody.append(autoRow)

  const autoNote = document.createElement('p')
  autoNote.className = 'modal-note dim'
  const mainAccount = (appState.accounts || []).find((a) => a.id === appState.mainId)
  autoNote.textContent = appState.autoBonus
    ? 'Ligado. ' +
      (mainAccount ? mainAccount.label : 'A conta vinculada') +
      ' abre até ' +
      MAX_LIVES +
      ' lives de maior bônus e depois as de menor audiência. O cast de 10% o jogo liga sozinho.'
    : 'Desligado. Ligue para escolher e abrir as lives sozinho.'
  livesBody.append(autoNote)

  const ruleNote = document.createElement('p')
  ruleNote.className = 'modal-note dim'
  ruleNote.textContent =
    'Regra do jogo: o bônus soma as lives abertas de uma plataforma por vez. Até ' +
    MAX_LIVES +
    ' lives da mesma plataforma contam, e cada uma soma um pouco, e cada live em destaque (⭐) soma 5%. ' +
    'Teste do app: 5 lives da Twitch com as 2 em destaque deram 35%; sem as 2 em destaque, 25%; 4 em Twitch e Kick, 17,5%. ' +
    'Ordem do auto bônus: as 2 lives em destaque (⭐), depois os streamers parceiros do app, depois as de menos espectadores.'
  livesBody.append(ruleNote)

  if (live && !live.error && live.watching.length) {
    const seen = document.createElement('p')
    seen.className = 'modal-note ok'
    seen.textContent = 'O jogo está vendo você em: ' + live.watching.join(', ')
    livesBody.append(seen)
  }

  const loginRow = document.createElement('div')
  loginRow.className = 'modal-row'
  loginRow.append(
    button('Entrar na Twitch', 'Abrir a Twitch para entrar nesta conta', () =>
      api.liveLogin(account.id, 'twitch')),
    button('Entrar na Kick', 'Abrir a Kick para entrar nesta conta', () =>
      api.liveLogin(account.id, 'kick')),
  )
  livesBody.append(loginRow)

  const hint = document.createElement('p')
  hint.className = 'modal-note dim'
  hint.textContent =
    'Entre na Twitch e na Kick uma vez por conta. A sessão fica no seu computador. ' +
    'O vínculo com o bônus é feito na página Bônus de live do próprio jogo.'
  livesBody.append(hint)

  const chosenTitle = document.createElement('p')
  chosenTitle.className = 'modal-note'
  chosenTitle.textContent = 'Canais desta conta (' + account.lives.length + '/' + MAX_LIVES + ')'
  livesBody.append(chosenTitle)

  const chosen = document.createElement('div')
  chosen.className = 'modal-chips'
  if (!account.lives.length) {
    const none = document.createElement('span')
    none.className = 'modal-note dim'
    none.textContent = 'Nenhum canal escolhido ainda.'
    chosen.append(none)
  }
  for (const ref of account.lives) {
    const chip = document.createElement('span')
    chip.className = 'live-chip'
    const label = document.createElement('b')
    label.textContent = (ref.platform === 'kick' ? 'Kick' : 'Twitch') + ' · ' + ref.login
    chip.append(
      label,
      button(
        '✕',
        'Remover este canal',
        () =>
          api.setLives(
            account.id,
            account.lives.filter(
              (item) => !(item.platform === ref.platform && item.login === ref.login),
            ),
            account.livesOn,
          ),
        'icon',
      ),
    )
    chosen.append(chip)
  }
  livesBody.append(chosen)

  const form = document.createElement('div')
  form.className = 'modal-row'
  const platform = document.createElement('select')
  for (const value of ['twitch', 'kick']) {
    const option = document.createElement('option')
    option.value = value
    option.textContent = value === 'kick' ? 'Kick' : 'Twitch'
    platform.append(option)
  }
  const input = document.createElement('input')
  input.type = 'text'
  input.placeholder = 'canal (ex.: lokiivlr)'
  const add = button('Adicionar canal', 'Adicionar este canal à conta', () => {
    const login = input.value.trim().toLowerCase()
    if (!/^[a-z0-9_]{2,30}$/.test(login)) {
      toast('Nome de canal inválido.')
      return
    }
    if (account.lives.length >= MAX_LIVES) {
      toast('Máximo de ' + MAX_LIVES + ' lives por conta.')
      return
    }
    api.setLives(account.id, account.lives.concat([{ platform: platform.value, login }]), account.livesOn)
    input.value = ''
  })
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') add.click()
  })
  form.append(platform, input, add)
  livesBody.append(form)

  const partnersTitle = document.createElement('p')
  partnersTitle.className = 'modal-note'
  partnersTitle.textContent = 'Canais oficiais ao vivo (lido do jogo)'
  livesBody.append(partnersTitle)

  const partnersBox = document.createElement('div')
  partnersBox.className = 'modal-chips'
  livesBody.append(partnersBox)

  if (partnersList === null) {
    partnersBox.textContent = 'Carregando…'
    if (partnersFor !== account.id) {
      partnersFor = account.id
      api.livePartners(account.id).then((result) => {
        if (partnersFor !== account.id) return
        partnersList = result
        renderLives()
      })
    }
  } else if (!Array.isArray(partnersList)) {
    const fail = document.createElement('span')
    fail.className = 'modal-note dim'
    fail.textContent = 'Não consegui ler os canais: ' + (partnersList.error || 'erro')
    partnersBox.append(fail)
  } else {
    const sorted = partnersList.slice().sort((a, b) =>
      Number(b.live) - Number(a.live) ||
      Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
      b.viewers - a.viewers,
    )
    for (const partner of sorted) {
      const chip = document.createElement('button')
      chip.type = 'button'
      chip.className = 'partner-chip'
      chip.textContent =
        (partner.platform === 'kick' ? '🟩' : '🟪') +
        ' ' +
        partner.name +
        (partner.featured ? ' ⭐' : '') +
        (partner.live ? ' · ' + num(partner.viewers) : ' · offline')
      chip.title =
        'Adicionar ' +
        partner.login +
        (partner.featured ? ' (live em destaque: bônus maior)' : '') +
        (partner.bonus ? '' : ' (sem selo de bônus no jogo: não soma)')
      const already = account.lives.some(
        (item) => item.platform === partner.platform && item.login === partner.login,
      )
      chip.disabled = already
      chip.addEventListener('click', () => {
        if (account.lives.length >= MAX_LIVES) {
          toast('Máximo de ' + MAX_LIVES + ' lives. Remova um canal antes de adicionar outro.')
          return
        }
        api.setLives(
          account.id,
          account.lives.concat([{ platform: partner.platform, login: partner.login }]),
          account.livesOn,
        )
      })
      partnersBox.append(chip)
    }
  }

  const footer = document.createElement('div')
  footer.className = 'modal-row'
  footer.append(
    button(
      account.livesOn ? 'Desligar lives' : 'Ligar lives',
      'Abrir as lives desta conta, escondidas',
      () => {
        if (!account.lives.length) {
          toast('Escolha pelo menos um canal.')
          return
        }
        api.setLives(account.id, account.lives, !account.livesOn)
      },
      account.livesOn ? '' : 'primary',
    ),
    button(
      appState.mosaicOpen ? 'Fechar mosaico' : 'Ver mosaico',
      'Mostrar as lives abertas lado a lado',
      () => api.setMosaic(!appState.mosaicOpen),
    ),
    button('Atualizar', 'Ler o bônus e as moedas de novo', () => api.refreshLive(account.id)),
  )
  livesBody.append(footer)

  if (appState.mosaicOpen) {
    const close = document.createElement('p')
    close.className = 'modal-note dim'
    close.textContent = 'O mosaico está aberto por cima. Feche a janela dele para esconder as lives.'
    livesBody.append(close)
  }
}

function moneyClass(value) {
  if (!Number.isFinite(value) || value === 0) return ''
  return value < 0 ? ' loss' : ' profit'
}

// Historico de XP por hora das ultimas 24 h, em uma linha pequena.
function sparkline(serie) {
  const vals = (Array.isArray(serie) ? serie : [])
    .map((ponto) => (ponto && typeof ponto.xpPerHour === 'number' ? ponto.xpPerHour : null))
    .filter((valor) => typeof valor === 'number' && Number.isFinite(valor))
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
  caixa.title =
    'XP por hora nas últimas 24 h: mínimo ' + compact.format(min) + ', máximo ' + compact.format(max)
  caixa.append(svg)
  return caixa
}

function hudRow(label, perHour, total, hint, signed) {
  const row = document.createElement('div')
  row.className = 'card-hud'
  row.title = hint || ''
  const name = document.createElement('span')
  name.className = 'hud-label'
  name.textContent = label
  const rate = document.createElement('span')
  rate.className = 'hud-rate' + (signed ? moneyClass(perHour) : '')
  rate.textContent = (typeof perHour === 'number' ? num(perHour) : '—') + '/h'
  const totalEl = document.createElement('span')
  totalEl.className = 'hud-total' + (signed ? moneyClass(total) : '')
  totalEl.textContent = numFull(total)
  row.append(name, rate, totalEl)
  return row
}

function renderCard(account) {
  const card = document.createElement('div')
  card.className = 'card' + (account.id === appState.activeId ? ' active' : '')

  const head = document.createElement('div')
  head.className = 'card-head'
  const dot = document.createElement('span')
  dot.className = 'dot ' + account.status
  const name = document.createElement('span')
  name.className = 'card-name'
  name.textContent = account.label
  name.title = account.title || account.label
  const rename = button('✎', 'Renomear conta', () => {
    const next = window.prompt('Nome da conta', account.label)
    if (next) api.updateAccount(account.id, { label: next })
  }, 'icon')
  head.append(dot, name)
  if (account.id === appState.mainId) {
    const badge = document.createElement('span')
    badge.className = 'card-main'
    badge.textContent = 'Principal'
    badge.title = 'Conta principal: abre as lives automáticas'
    head.append(badge)
  }
  head.append(rename)

  const statusRow = document.createElement('div')
  statusRow.className = 'card-status'
  const statusText = document.createElement('span')
  statusText.className = 'status-text ' + account.status
  statusText.textContent = STATUS_TEXT[account.status] || account.status
  const stat = statsById[account.id]
  const statText = document.createElement('span')
  statText.textContent = stat && stat.ram ? `${stat.ram} MB` : ''
  const histText = document.createElement('span')
  const avg = historyById[account.id]
  histText.textContent = avg !== null && avg !== undefined ? `24h ${compact.format(avg)} XP/h` : ''
  histText.className = 'dim'
  statusRow.append(statusText, statText, histText)
  const spark = sparkline(historySeries[account.id])
  if (spark) statusRow.append(spark)

  const hud = account.hud || {}

  const hudBox = document.createElement('div')
  hudBox.className = 'card-hudbox'
  hudBox.append(
    hudRow('XP', hud.xpPerHour, hud.sessionXp !== null && hud.sessionXp !== undefined ? hud.sessionXp : hud.xp,
      'XP por hora lido do proprio jogo'),
    hudRow('Ouro', hud.goldPerHour, hud.balance !== null && hud.balance !== undefined ? hud.balance : hud.gold,
      'Ouro por hora liquido: loot + capturas - supply', true),
  )
  if (hud.updatedAt && Date.now() - hud.updatedAt > 120000) {
    hudBox.title = 'Leitura parada ha mais de 2 minutos.'
  }

  const actions = document.createElement('div')
  actions.className = 'card-actions'
  actions.append(
    button('Lives', 'Abrir as lives oficiais desta conta', () => openLives(account.id)),
    button('Abrir', 'Trazer esta conta para a frente (Ctrl+' + (appState.accounts.indexOf(account) + 1) + ')', () =>
      api.focus(account.id)),
    button('↻', 'Recarregar', () => api.reload(account.id)),
    button(account.muted ? '🔇' : '🔊', account.muted ? 'Ativar som' : 'Silenciar', () =>
      api.updateAccount(account.id, { muted: !account.muted })),
    button('A−', 'Diminuir zoom', () =>
      api.updateAccount(account.id, { zoom: Math.max(0.5, account.zoom - 0.1) })),
    button('A+', 'Aumentar zoom', () =>
      api.updateAccount(account.id, { zoom: Math.min(2, account.zoom + 0.1) })),
    button(account.running ? 'Parar' : 'Iniciar', account.running ? 'Parar o farm desta conta' : 'Voltar a rodar', () =>
      api.updateAccount(account.id, { running: !account.running })),
    button('Proxy', 'Definir proxy desta conta (vazio = direto)', async () => {
      const current = (account.proxy || '')
      const value = window.prompt('Proxy desta conta (ex.: http://user:pass@host:port). Vazio remove.', current)
      if (value === null) return
      await api.updateAccount(account.id, { proxy: value })
      toast(value.trim() ? 'Proxy salvo.' : 'Proxy removido.')
    }),
    button('Sel.', 'Definir seletores CSS do ouro e do XP nesta conta', async () => {
      const gold = window.prompt(
        'Seletor CSS do ouro nesta conta (vazio = detectar sozinho)',
        (account.selectors && account.selectors.gold) || '',
      )
      if (gold === null) return
      const xp = window.prompt(
        'Seletor CSS do XP nesta conta (vazio = detectar sozinho)',
        (account.selectors && account.selectors.xp) || '',
      )
      if (xp === null) return
      await api.updateAccount(account.id, { selectors: { gold: gold, xp: xp } })
      toast('Seletores salvos. A leitura reinicia.')
    }),
    button('Diag', 'Salvar o texto que o app consegue ler na pagina do jogo', async () => {
      const result = await api.diagnose(account.id)
      toast(result.ok ? 'Diagnostico salvo: ' + result.file : 'Falha: ' + result.error)
    }),
    button('Sessao', 'Apagar a sessao salva desta conta (faz logout)', async () => {
      if (!window.confirm(`Apagar a sessao salva da ${account.label}? Voce tera que entrar de novo no jogo.`)) return
      await api.clearSession(account.id)
      toast('Sessao apagada.')
    }),
    button('Remover', 'Remover esta conta do painel', () => {
      if (!window.confirm(`Remover ${account.label} do painel? A sessao salva desta conta continua no computador.`)) return
      api.removeAccount(account.id)
    }),
  )

  const limits = appState.alerts || {}
  const low = []
  if (limits.potions > 0 && typeof hud.potions === 'number' && hud.potions <= limits.potions) {
    low.push(`${hud.potions} poções`)
  }
  if (limits.balls > 0 && typeof hud.balls === 'number' && hud.balls <= limits.balls) {
    low.push(`${hud.balls} bolas`)
  }

  // Nivel do personagem, pokemon ativo e mapa vem da leitura do jogo.
  const temNivel = typeof account.characterLevel === 'number'
  let game = null
  if (hud.pokemon || hud.map || temNivel) {
    game = document.createElement('div')
    game.className = 'card-game'
    if (temNivel) {
      const charRow = document.createElement('span')
      charRow.append(trApp('Personagem:') + ' ')
      const charLevel = document.createElement('b')
      charLevel.textContent = trApp('Nível') + ' ' + account.characterLevel
      charRow.append(charLevel)
      game.append(charRow)
    }
    if (hud.pokemon) {
      const mon = document.createElement('span')
      mon.append(sprite(hud.pokemonDex, hud.pokemon), trApp('Pokémon:') + ' ')
      const monName = document.createElement('b')
      monName.textContent = hud.pokemon
      mon.append(monName)
      if (typeof hud.pokemonLevel === 'number') {
        mon.append(' · ' + trApp('Nível') + ' ' + hud.pokemonLevel)
      }
      game.append(mon)
    }
    if (hud.map) {
      const mapRow = document.createElement('span')
      mapRow.append(sprite(hud.mapDex, hud.map), trApp('Mapa:') + ' ')
      const mapName = document.createElement('b')
      mapName.textContent = hud.map
      mapRow.append(mapName)
      game.append(mapRow)
    }
  }

  // Bonus de XP que o jogo mostra no topo (live, cast, VIP, evento...).
  let boostsRow = null
  if (hud.boostsSeen) {
    // Boost de 0% nao diz nada; o chip so ocupa espaco.
    const list = (hud.boosts || []).filter((boost) => Number(boost.pct) > 0)
    boostsRow = document.createElement('div')
    boostsRow.className = 'card-boosts'
    for (const boost of list) {
      const chip = document.createElement('span')
      chip.className = 'boost-chip'
      chip.textContent = `${BOOST_ICON[boost.key] || '✨'} ${num(boost.pct)}%`
      chip.title = BOOST_NAME[boost.key] || boost.key
      boostsRow.append(chip)
    }
    if (!list.some((boost) => boost.key === 'stream')) {
      const off = document.createElement('span')
      off.className = 'boost-off'
      off.textContent = '📺 live desligado'
      off.title = 'Sem o bônus de live o XP de cada abate fica menor. Assista uma live oficial.'
      boostsRow.append(off)
    }
  }

  card.append(head, statusRow)
  if (game) card.append(game)
  if (boostsRow) card.append(boostsRow)

  // Bonus e moedas das lives vem da leitura do jogo.
  const live = account.live
  if (live || account.lives.length) {
    const row = document.createElement('div')
    row.className = 'card-live' + (account.livesOn ? ' on' : '')
    if (live && live.error) {
      row.textContent = '📺 lives: sem leitura do jogo'
      row.title = live.error
    } else if (live) {
      const bits = [
        account.lives.length
          ? '📺 ' + account.lives.length + (account.lives.length === 1 ? ' live' : ' lives')
          : '📺 sem live',
      ]
      if (live.watching.length) {
        bits.push('🪙 ' + num(live.coins), minutes(live.todaySeconds) + ' hoje', 'contando')
      } else if (live.linked.twitch || live.linked.kick) {
        bits.push('🪙 ' + num(live.coins), minutes(live.todaySeconds) + ' hoje')
      } else if (live.family) {
        bits.push('👪 ' + live.family)
      } else {
        bits.push('Twitch/Kick não vinculada')
      }
      row.textContent = bits.join(' · ')
      row.title =
        'Moedas e tempo assistido lidos do jogo. ' +
        (account.livesOn ? 'As lives estão abertas.' : 'As lives estão desligadas.')
    } else {
      row.textContent = account.livesOn ? '📺 ligando as lives…' : '📺 lives desligadas'
    }
    card.append(row)
  }
  card.append(hudBox)
  if (low.length) {
    const warn = document.createElement('div')
    warn.className = 'card-warn'
    warn.textContent = '⚠ Acabando: ' + low.join(' e ')
    card.append(warn)
  }
  card.append(actions)
  card.title = 'Clique para ver esta conta'
  card.draggable = true
  card.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('text/plain', account.id)
    event.dataTransfer.effectAllowed = 'move'
    card.classList.add('dragging')
  })
  card.addEventListener('dragend', () => {
    card.classList.remove('dragging')
    for (const c of list.querySelectorAll('.card')) c.classList.remove('drag-over', 'drag-over-after')
  })
  card.addEventListener('dragover', (event) => {
    if (!event.dataTransfer.types.includes('text/plain')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const rect = card.getBoundingClientRect()
    const horizontal = appState.sidebarPosition === 'top' || appState.sidebarPosition === 'bottom'
    const after = horizontal
      ? (event.clientX - rect.left) > rect.width / 2
      : (event.clientY - rect.top) > rect.height / 2
    card.classList.toggle('drag-over', !after)
    card.classList.toggle('drag-over-after', after)
  })
  card.addEventListener('dragleave', () => {
    card.classList.remove('drag-over', 'drag-over-after')
  })
  card.addEventListener('drop', (event) => {
    event.preventDefault()
    event.stopPropagation()
    const draggedId = event.dataTransfer.getData('text/plain')
    if (!draggedId || draggedId === account.id) return
    const current = appState.accounts || []
    const draggedIndex = current.findIndex((a) => a.id === draggedId)
    if (draggedIndex < 0) return
    const visible = current.filter((a) => a.id !== draggedId)
    const targetIndex = visible.findIndex((a) => a.id === account.id)
    if (targetIndex < 0) return
    const rect = card.getBoundingClientRect()
    const horizontal = appState.sidebarPosition === 'top' || appState.sidebarPosition === 'bottom'
    const after = horizontal
      ? (event.clientX - rect.left) > rect.width / 2
      : (event.clientY - rect.top) > rect.height / 2
    const insertIndex = after ? targetIndex + 1 : targetIndex
    const beforeAccount = visible[insertIndex]
    // Atualiza a ordem na hora, sem esperar a ida e volta do processo principal.
    const moved = current[draggedIndex]
    const next = [...current]
    next.splice(draggedIndex, 1)
    const insertAt = next.findIndex((a) => a.id === (beforeAccount ? beforeAccount.id : null))
    if (beforeAccount && insertAt >= 0) next.splice(insertAt, 0, moved)
    else next.push(moved)
    appState.accounts = next
    pointerDown = false
    pendingRender = false
    render()
    api.moveAccount(draggedId, beforeAccount ? beforeAccount.id : null)
  })
  card.addEventListener('click', (event) => {
    if (!event.target.closest('button') && account.id !== appState.activeId) api.focus(account.id)
  })
  return card
}

// Os cards sao refeitos a cada atualizacao. Nao refaca com o mouse apertado,
// senao o clique se perde entre o aperto e a solta.
let pointerDown = false
let pendingRender = false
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

function render() {
  if (pointerDown) {
    pendingRender = true
    return
  }
  const accounts = appState.accounts || []
  counter.textContent = `${accounts.length}/${appState.max}`
  addButton.disabled = accounts.length >= appState.max
  limitNote.textContent = accounts.length >= appState.max ? `Limite de ${appState.max} contas atingido.` : ''

  for (const btn of document.querySelectorAll('.layouts button')) {
    btn.classList.toggle('active', btn.dataset.layout === appState.layout)
  }
  el('keepawake').checked = Boolean(appState.keepAwake)
  const sidebarPos = appState.sidebarPosition || 'left'
  document.body.dataset.sidebar = sidebarPos
  document.body.dataset.compact = appState.compact ? '1' : '0'
  const sidebarEl = document.querySelector('.sidebar')
  if (sidebarEl) sidebarEl.classList.toggle('compact', Boolean(appState.compact))
  const posSelect = el('sidebar-position')
  if (posSelect && document.activeElement !== posSelect) posSelect.value = sidebarPos
  const compactCb = el('compact-list')
  if (compactCb && document.activeElement !== compactCb) compactCb.checked = Boolean(appState.compact)

  const limits = appState.alerts || {}
  if (document.activeElement !== alertPotions) alertPotions.value = String(limits.potions ?? 0)
  if (document.activeElement !== alertBalls) alertBalls.value = String(limits.balls ?? 0)
  if (document.activeElement !== alertMode) alertMode.value = limits.mode || 'ambos'

  list.textContent = ''
  for (const account of accounts) list.append(renderCard(account))
  empty.style.display = accounts.length === 0 ? 'flex' : 'none'

  // Botao do topo: alterna entre o jogo e as lives.
  const hasLives = accounts.some((a) => a.livesOn && a.lives.length > 0)
  viewToggle.textContent = appState.mosaicOpen ? 'Jogo' : 'Lives'
  viewToggle.classList.toggle('on', Boolean(appState.mosaicOpen))
  viewToggle.disabled = !hasLives
  viewToggle.title = hasLives
    ? appState.mosaicOpen
      ? 'Voltar para as contas'
      : 'Ver as lives abertas lado a lado'
    : 'Nenhuma live aberta agora'

  // O mosaico das lives ocupa o palco: a barra fica livre para fechar.
  mosaicBar.hidden = !appState.mosaicOpen
  if (appState.mosaicOpen) {
    const total = accounts.reduce((sum, account) => sum + account.lives.length, 0)
    mosaicInfo.textContent = 'Mosaico das lives · ' + total + (total === 1 ? ' canal' : ' canais')
  }

  sendStage()
}

let stageFrame = null
function sendStage() {
  if (stageFrame) return
  stageFrame = requestAnimationFrame(() => {
    stageFrame = null
    let rect = stage.getBoundingClientRect()
    if (appState.mosaicOpen) {
      // Deixa a barra do mosaico livre por cima das lives.
      const bar = mosaicBar.getBoundingClientRect().height || 0
      rect = { x: rect.x, y: rect.y + bar, width: rect.width, height: Math.max(0, rect.height - bar) }
    }
    api.setStage({ x: rect.x, y: rect.y, width: rect.width, height: rect.height })
  })
}

new ResizeObserver(sendStage).observe(stage)
window.addEventListener('resize', sendStage)

for (const btn of document.querySelectorAll('.layouts button')) {
  btn.addEventListener('click', () => api.setLayout(btn.dataset.layout))
}

for (const input of [alertPotions, alertBalls]) {
  input.addEventListener('change', () => {
    api.setAlerts({ potions: Number(alertPotions.value) || 0, balls: Number(alertBalls.value) || 0 })
  })
}
alertMode.addEventListener('change', () => api.setAlerts({ mode: alertMode.value }))

addButton.addEventListener('click', async () => {
  const result = await api.addAccount()
  if (result && result.ok === false) toast(result.error)
})

el('reload-all').addEventListener('click', () => api.reloadAll())
el('keepawake').addEventListener('change', (event) => api.setKeepAwake(event.target.checked))
el('sidebar-position').addEventListener('change', (event) => api.setSidebarPosition(event.target.value))
el('compact-list').addEventListener('change', (event) => api.setCompact(event.target.checked))
el('data-folder').addEventListener('click', () => api.openDataFolder())
el('backup-config').addEventListener('click', async () => {
  const result = await api.exportConfig()
  if (result && result.ok) toast('Backup salvo: ' + result.file)
  else toast('Falha no backup: ' + (result && result.error ? result.error : ''))
})
el('restore-config').addEventListener('click', async () => {
  if (!window.confirm('Importar configuracao substitui a atual. Continuar?')) return
  const result = await api.importConfig()
  if (result && result.ok) { toast('Configuracao importada. Reinicie o app.'); }
  else toast('Falha na importacao: ' + (result && result.error ? result.error : ''))
})
el('mosaic-close').addEventListener('click', () => api.setMosaic(false))
viewToggle.addEventListener('click', () => api.setMosaic(!appState.mosaicOpen))

// Abre o painel de lives (com o auto bônus) da conta principal.
function openMainLives() {
  const main =
    (appState.accounts || []).find((a) => a.id === appState.mainId) || appState.accounts[0]
  if (!main) {
    toast('Adicione uma conta primeiro.')
    return
  }
  openLives(main.id)
}
el('lives-settings').addEventListener('click', openMainLives)
el('mosaic-config').addEventListener('click', openMainLives)

// Box do topo: mostra um programa de afiliado por vez, trocando a cada minuto.
// A troca e so do relogio: uma leitura nova do estado nao muda o parceiro.
let AFFILIATES = []
let affiliateIndex = 0
function montarAfiliados() {
  AFFILIATES = RECOMMENDATIONS.flatMap((group) =>
    group.items.map((item) => ({ name: item.name, group: group.group })),
  )
}
function pintarAfiliado() {
  if (!affiliateName || !AFFILIATES.length) return
  const item = AFFILIATES[affiliateIndex % AFFILIATES.length]
  affiliateName.textContent = item.name
  affiliateTag.textContent = item.group
  el('affiliate-box').title =
    'Parceiro: ' + item.name + ' (' + item.group + '). Clique para ver todos.'
}
function trocarAfiliado() {
  if (!AFFILIATES.length) return
  affiliateIndex = (affiliateIndex + 1) % AFFILIATES.length
  pintarAfiliado()
}
montarAfiliados()
if (affiliateName) {
  pintarAfiliado()
  setInterval(trocarAfiliado, 60_000)
  el('affiliate-box').addEventListener('click', openRec)
}

livesTitle.textContent = 'Lives'
el('lives-close').addEventListener('click', closeLives)
el('rec-close').addEventListener('click', closeRec)
el('recommendations').addEventListener('click', openRec)
el('signup').addEventListener('click', () => api.openExternal(SIGNUP_URL))

// Botao de apoio no topo: liga, desliga e mostra a explicacao em "Saiba mais".
const supportToggle = el('support-toggle')
if (supportToggle) {
  supportToggle.addEventListener('change', async () => {
    supportToggle.disabled = true
    const result = await api.toggleSupport()
    supportToggle.disabled = false
    if (!result || result.ok === false) {
      toast((result && result.error) || 'Não consegui mudar o apoio.')
      atualizarApoio()
      return
    }
    const optIn = Boolean(result.optIn)
    supportToggle.checked = optIn
    toast(optIn ? 'Apoio ativado.' : 'Apoio desativado.')
    if (recModal && !recModal.hidden) renderRec()
  })
  atualizarApoio()
}
const supportWrap = el('support-more-wrap')
const supportMore = el('support-more')
const supportPop = el('support-pop')
let apoioPopFixado = false
// A caixa do "Saiba mais" passa por cima do jogo. O jogo e uma view nativa
// por cima do HTML, entao as views precisam ficar escondidas enquanto a caixa aparece.
function fecharPopApoio() {
  apoioPopFixado = false
  if (supportPop) supportPop.hidden = true
  if (supportMore) supportMore.setAttribute('aria-expanded', 'false')
}
if (supportWrap && supportMore && supportPop) {
  const mostrarPop = () => {
    supportPop.hidden = false
    supportMore.setAttribute('aria-expanded', 'true')
    api.setOverlay(true)
  }
  const esconderPop = () => {
    if (apoioPopFixado) return
    supportPop.hidden = true
    supportMore.setAttribute('aria-expanded', 'false')
    if (livesModal.hidden && (!recModal || recModal.hidden)) api.setOverlay(false)
  }
  const fecharPop = () => {
    fecharPopApoio()
    if (livesModal.hidden && (!recModal || recModal.hidden)) api.setOverlay(false)
  }
  supportWrap.addEventListener('mouseenter', mostrarPop)
  supportWrap.addEventListener('mouseleave', esconderPop)
  supportWrap.addEventListener('focusin', mostrarPop)
  supportWrap.addEventListener('focusout', esconderPop)
  supportMore.addEventListener('click', (evento) => {
    evento.stopPropagation()
    if (!supportPop.hidden && apoioPopFixado) {
      fecharPop()
      return
    }
    apoioPopFixado = true
    mostrarPop()
  })
  document.addEventListener('click', (evento) => {
    if (apoioPopFixado && !supportWrap.contains(evento.target)) fecharPop()
  })
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && apoioPopFixado) fecharPop()
  })
}

// Relatar um problema: abre o e-mail com a versao e o sistema ja escritos.
const botaoRelatar = el('reportar')
if (botaoRelatar) {
  botaoRelatar.addEventListener('click', () => {
    const estado = appState || {}
    const contas = Array.isArray(estado.accounts) ? estado.accounts : []
    const tema = (document.body && document.body.dataset ? document.body.dataset.theme : '') || 'padrao'
    const detalhes = 'Tema: ' + tema + '; Layout: ' + (estado.layout || '?') + '; Contas: ' + contas.length
    api.reportar(detalhes)
    toast('E-mail aberto com os dados do app.')
  })
}

// Atalhos: 1 a 4 abrem a conta; G, D e U trocam o layout.
const atalhosContas = () => (appState && Array.isArray(appState.accounts) ? appState.accounts : [])
document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const alvo = event.target
  const tag = alvo && alvo.tagName ? alvo.tagName : ''
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (alvo && alvo.isContentEditable)) return
  const contas = atalhosContas()
  if (/^[1-4]$/.test(event.key)) {
    const conta = contas[Number(event.key) - 1]
    if (conta) {
      event.preventDefault()
      api.focus(conta.id)
    }
    return
  }
  const layout = event.key.toLowerCase()
  if (layout === 'g') api.setLayout('grid')
  else if (layout === 'd') api.setLayout('spotlight')
  else if (layout === 'u') api.setLayout('single')
})
recModal.addEventListener('click', (event) => { if (event.target === recModal) closeRec() })
livesModal.addEventListener('click', (event) => {
  if (event.target === livesModal) closeLives()
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !livesModal.hidden) closeLives()
  if (event.key === 'Escape' && recModal && !recModal.hidden) closeRec()
})

api.onState((state) => {
  appState = state
  atualizarParceiros(state && state.parceiros)
  render()
  if (livesId) renderLives()
})
api.onStats((stats) => {
  statsById = stats || {}
  render()
})
api.onLog((message) => toast(message))
async function loadHistory() {
  for (const account of (appState.accounts || [])) {
    try {
      const h = await api.statsHistory(account.id)
      if (Array.isArray(h)) {
        historySeries[account.id] = h
        const vals = h.map(x => x.xpPerHour).filter(v => typeof v === 'number')
        historyById[account.id] = vals.length ? Math.round(vals.reduce((a,b)=>a+b,0)/vals.length) : null
      }
    } catch {}
  }
  render()
}
setInterval(loadHistory, 5 * 60 * 1000)
setTimeout(loadHistory, 5000)

setInterval(async () => {
  try {
    const data = await api.getMetrics()
    if (!data) return
    const total = data.total || {}
    const text = document.getElementById('resource-text')
    if (text) text.textContent = 'Recursos: ' + (total.ram || 0) + ' MB RAM · ' + (total.cpu || 0) + '% CPU'
  } catch {}
}, 10000)
// ---------- versao nova ----------

// Uma verificacao por dia. O aviso so volta se a versao for outra.
const UPDATE_KEY = 'pim:update-check'
const UPDATE_DISMISS = 'pim:update-dismiss'
let updateInfo = null

function mostrarAvisoAtualizacao(info) {
  const barra = el('update-bar')
  if (!barra || !info) return
  updateInfo = info
  el('update-text').textContent = 'Versão ' + info.version + ' disponível.'
  barra.hidden = false
}

function esconderAvisoAtualizacao() {
  const barra = el('update-bar')
  if (barra) barra.hidden = true
}

async function checarAtualizacao(manual) {
  let ultima = 0
  let dispensada = ''
  try {
    ultima = Number(localStorage.getItem(UPDATE_KEY) || 0)
    dispensada = localStorage.getItem(UPDATE_DISMISS) || ''
  } catch {
    // sem armazenamento: verifica sempre
  }
  if (!manual && Date.now() - ultima < 24 * 60 * 60_000) return
  const r = await api.checkUpdate()
  try {
    localStorage.setItem(UPDATE_KEY, String(Date.now()))
  } catch {
    // ignora
  }
  if (!r || !r.ok) {
    if (manual) toast('Falha ao verificar: ' + (r && r.error ? r.error : ''))
    return
  }
  if (!r.available) {
    if (manual) toast('Você está na versão mais recente.')
    return
  }
  if (manual) toast('Versão ' + r.version + ' disponível.')
  if (manual || dispensada !== r.version) mostrarAvisoAtualizacao(r)
}

const checkBtn = document.getElementById('check-update')
if (checkBtn) checkBtn.addEventListener('click', () => checarAtualizacao(true))
// O botao baixa o instalador e depois abre o instalador. Sem site no meio.
const updateDownload = el('update-download')
if (updateDownload) {
  updateDownload.addEventListener('click', async () => {
    if (!updateInfo) return
    if (updateInfo.file) {
      updateDownload.disabled = true
      updateDownload.textContent = trApp('Instalando...')
      const r = await api.installUpdate(updateInfo.file)
      if (!r || !r.ok) {
        updateDownload.disabled = false
        updateDownload.textContent = trApp('Instalar e fechar')
        toast('Não consegui abrir o instalador. Baixe pelo site.')
      }
      return
    }
    updateDownload.disabled = true
    updateDownload.textContent = '0%'
    const r = await api.downloadUpdate(updateInfo.url, updateInfo.version)
    updateDownload.disabled = false
    if (!r || !r.ok) {
      updateDownload.textContent = trApp('Baixar')
      toast('Falha ao baixar: ' + (r && r.error ? r.error : ''))
      return
    }
    updateInfo.file = r.file
    updateDownload.textContent = trApp('Instalar e fechar')
    el('update-text').textContent = 'Versão ' + updateInfo.version + ' pronta para instalar.'
  })
}
api.onUpdateProgress((info) => {
  if (!info || !info.total) return
  const botao = el('update-download')
  if (!botao || !botao.disabled) return
  const pct = Math.min(100, Math.round((info.recebido / info.total) * 100))
  botao.textContent = pct + '%'
})

// Historico de 30 dias em CSV, para abrir no Excel.
const botaoHistorico = el('export-history')
if (botaoHistorico) {
  botaoHistorico.addEventListener('click', async () => {
    const r = await api.exportHistory()
    if (r && r.ok) toast('Histórico salvo: ' + r.linhas + ' linha(s).')
    else if (r && r.error) toast('Falha ao salvar: ' + r.error)
  })
}
const updateLater = el('update-later')
if (updateLater) {
  updateLater.addEventListener('click', () => {
    if (updateInfo) {
      try {
        localStorage.setItem(UPDATE_DISMISS, updateInfo.version)
      } catch {
        // ignora
      }
    }
    esconderAvisoAtualizacao()
  })
}
setTimeout(() => checarAtualizacao(false), 15000)


api.getState().then((state) => {
  appState = state
  atualizarParceiros(state && state.parceiros)
  render()
  document.body.dataset.app = 'ready'
})

// Tema claro/escuro. O site usa o mesmo desenho; aqui a escolha fica salva.
const TEMA_CHAVE = 'pim:tema'
function aplicarTema(tema) {
  const escolhido = tema === 'escuro' ? 'escuro' : 'claro'
  document.documentElement.dataset.tema = escolhido
  const botao = el('theme-toggle')
  if (botao) {
    botao.textContent = escolhido === 'escuro' ? '☀' : '☾'
    botao.title = escolhido === 'escuro' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'
  }
}
try {
  const salvo = localStorage.getItem(TEMA_CHAVE)
  const prefereEscuro = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  aplicarTema(salvo || (prefereEscuro ? 'escuro' : 'claro'))
} catch {
  aplicarTema('claro')
}
const botaoTema = el('theme-toggle')
if (botaoTema) {
  botaoTema.addEventListener('click', () => {
    const novo = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'
    aplicarTema(novo)
    try {
      localStorage.setItem(TEMA_CHAVE, novo)
    } catch {
      // Sem armazenamento, a escolha vale só nesta sessão.
    }
  })
}
})()

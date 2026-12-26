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
  // Aviso novo entra no topo; os antigos descem e o mais antigo sai no fim.
  avisoLista.unshift({ id: avisoSeq, texto: textoAviso, args, em: Date.now() })
  while (avisoLista.length > 8) avisoLista.pop()
  renderAvisos()
  if (avisosBox) avisosBox.scrollTop = 0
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

function renderResumo() {
  if (!resumoBloco || !resumoConteudo) return
  const r = appState && appState.resumo
  if (!r || !r.ms) {
    resumoBloco.hidden = true
    return
  }
  resumoBloco.hidden = false
  resumoConteudo.textContent = ''
  const titulo = document.createElement('p')
  titulo.className = 'resumo-titulo'
  titulo.textContent = T('Você ficou fora por {0}.', tempo(r.ms) || '—')
  resumoConteudo.append(titulo)
  const contas = Array.isArray(r.contas) ? r.contas : []
  let quedas = 0
  let recargas = 0
  for (const c of contas) {
    quedas += c.queda || 0
    recargas += c.recarga || 0
  }
  const totais = document.createElement('p')
  totais.className = 'nota dim'
  totais.textContent = T('Quedas: {0} · Recargas: {1}', String(quedas), String(recargas))
  resumoConteudo.append(totais)
  if (!contas.length) {
    const nada = document.createElement('p')
    nada.className = 'nota'
    nada.textContent = T('Nenhuma conta caiu ou recarregou enquanto você estava fora.')
    resumoConteudo.append(nada)
    return
  }
  const lista = document.createElement('div')
  lista.className = 'resumo-lista'
  for (const c of contas) {
    const conta = (appState.contas || []).find((item) => item.id === c.id)
    const partes = []
    if (c.queda) partes.push(T('{0} queda(s)', String(c.queda)))
    if (c.volta) partes.push(T('{0} volta(s)', String(c.volta)))
    if (c.recarga) partes.push(T('{0} recarga(s)', String(c.recarga)))
    if (c.login) partes.push(T('{0} login', String(c.login)))
    const linha = document.createElement('div')
    linha.className = 'aviso-item'
    const nome = document.createElement('span')
    nome.className = 'aviso-texto'
    nome.textContent = (conta && conta.rotulo) || 'Conta'
    const detalhe = document.createElement('span')
    detalhe.className = 'aviso-hora'
    detalhe.textContent = partes.join(' · ')
    linha.append(nome, detalhe)
    lista.append(linha)
  }
  resumoConteudo.append(lista)
}

function dataCurta(ms) {
  const d = new Date(ms)
  const dois = (n) => String(n).padStart(2, '0')
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`
}

function renderResumoDiario() {
  if (!resumoDiarioBloco || !resumoDiarioConteudo) return
  const r = appState && appState.resumoDiario
  if (!r || !r.ate) {
    resumoDiarioBloco.hidden = true
    return
  }
  resumoDiarioBloco.hidden = false
  resumoDiarioConteudo.textContent = ''
  const titulo = document.createElement('p')
  titulo.className = 'resumo-titulo'
  titulo.textContent = T('Resumo de {0}.', dataCurta(r.ate))
  resumoDiarioConteudo.append(titulo)
  const t = r.totais || {}
  const totais = document.createElement('p')
  totais.className = 'nota dim'
  totais.textContent = T(
    'Quedas: {0} · Voltas: {1} · Recargas: {2} · Logins: {3}',
    String(t.queda || 0),
    String(t.volta || 0),
    String(t.recarga || 0),
    String(t.login || 0),
  )
  resumoDiarioConteudo.append(totais)
  if (t.semLogin) {
    const semLogin = document.createElement('p')
    semLogin.className = 'nota dim'
    semLogin.textContent = T('Sem login agora: {0}', String(t.semLogin))
    resumoDiarioConteudo.append(semLogin)
  }
  const contas = Array.isArray(r.contas) ? r.contas : []
  if (!contas.length) {
    const nada = document.createElement('p')
    nada.className = 'nota'
    nada.textContent = T('Nenhuma conta caiu, recarregou ou ficou sem login nas últimas 24 h.')
    resumoDiarioConteudo.append(nada)
    return
  }
  const lista = document.createElement('div')
  lista.className = 'resumo-lista'
  for (const c of contas) {
    const partes = []
    if (c.queda) partes.push(T('{0} queda(s)', String(c.queda)))
    if (c.volta) partes.push(T('{0} volta(s)', String(c.volta)))
    if (c.recarga) partes.push(T('{0} recarga(s)', String(c.recarga)))
    if (c.login) partes.push(T('{0} login', String(c.login)))
    if (c.semLogin) partes.push(T('sem login'))
    if (typeof c.ouroHora === 'number') partes.push(T('{0} ouro/h', compacto(c.ouroHora)))
    if (typeof c.xpHora === 'number') partes.push(T('{0} XP/h', compacto(c.xpHora)))
    const linha = document.createElement('div')
    linha.className = 'aviso-item'
    const nome = document.createElement('span')
    nome.className = 'aviso-texto'
    nome.textContent = c.nome || 'Conta'
    const detalhe = document.createElement('span')
    detalhe.className = 'aviso-hora'
    detalhe.textContent = partes.join(' · ')
    linha.append(nome, detalhe)
    lista.append(linha)
  }
  resumoDiarioConteudo.append(lista)
}

function deltaComparacao(diferenca) {
  if (!diferenca || !diferenca.delta) return ''
  return (diferenca.delta > 0 ? '+' : '') + compacto(diferenca.delta)
}

function partesComparacao(comparacao) {
  if (!comparacao) return ''
  const itens = []
  const contadores = [
    ['queda', 'quedas {0}'],
    ['volta', 'voltas {0}'],
    ['recarga', 'recargas {0}'],
    ['login', 'logins {0}'],
    ['semLogin', 'sem login {0}'],
  ]
  for (const [chave, rotulo] of contadores) {
    const d = comparacao[chave]
    if (!d || !d.delta) continue
    itens.push(T(rotulo, deltaComparacao(d)))
  }
  const medias = [
    ['ouroHora', 'ouro/h {0}'],
    ['xpHora', 'XP/h {0}'],
  ]
  for (const [chave, rotulo] of medias) {
    const d = comparacao[chave]
    if (!d || !d.delta) continue
    let texto = T(rotulo, deltaComparacao(d))
    if (d.pct != null) texto += ' (' + (d.pct > 0 ? '+' : '') + d.pct + '%)'
    itens.push(texto)
  }
  return itens.length ? itens.join(', ') : T('sem mudança')
}

// Historico dos ultimos 7 resumos: so totais e medias, sem nomes de conta.
function renderResumoHistorico() {
  if (!resumoHistoricoBloco || !resumoHistoricoConteudo) return
  const dias = Array.isArray(appState && appState.resumoHistorico) ? appState.resumoHistorico : []
  if (!dias.length) {
    resumoHistoricoBloco.hidden = true
    return
  }
  resumoHistoricoBloco.hidden = false
  resumoHistoricoConteudo.textContent = ''
  const comparacao = (appState && appState.resumoComparacao) || {}
  if (comparacao.vsDia) {
    const p = document.createElement('p')
    p.className = 'nota dim'
    p.textContent = T(
      'Comparado ao dia anterior ({0}): {1}.',
      dataCurta(comparacao.anteriorAte),
      partesComparacao(comparacao.vsDia),
    )
    resumoHistoricoConteudo.append(p)
  }
  if (comparacao.vsSemana) {
    const p = document.createElement('p')
    p.className = 'nota dim'
    p.textContent = T(
      'Comparado à média dos dias anteriores: {0}.',
      partesComparacao(comparacao.vsSemana),
    )
    resumoHistoricoConteudo.append(p)
  }
  const lista = document.createElement('div')
  lista.className = 'resumo-lista'
  for (const r of dias) {
    const linha = document.createElement('div')
    linha.className = 'aviso-item'
    const data = document.createElement('span')
    data.className = 'aviso-texto'
    data.textContent = dataCurta(r.ate)
    const t = r.totais || {}
    const partes = [
      T('Quedas {0}', String(t.queda || 0)),
      T('Voltas {0}', String(t.volta || 0)),
      T('Recargas {0}', String(t.recarga || 0)),
      T('Logins {0}', String(t.login || 0)),
      T('Sem login {0}', String(t.semLogin || 0)),
    ]
    if (typeof r.ouroHora === 'number') partes.push(T('{0} ouro/h', compacto(r.ouroHora)))
    if (typeof r.xpHora === 'number') partes.push(T('{0} XP/h', compacto(r.xpHora)))
    const detalhe = document.createElement('span')
    detalhe.className = 'aviso-hora'
    detalhe.textContent = partes.join(' · ')
    linha.append(data, detalhe)
    lista.append(linha)
  }
  resumoHistoricoConteudo.append(lista)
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

function renderDesempenho() {
  const d = (appState && appState.desempenho) || {}
  const total = d.total || { cpu: 0, memoriaMb: 0 }
  const gpu = d.gpu || { cpu: 0, memoriaMb: 0 }
  const grupos = d.grupos || {}
  const nucleos = Math.max(1, Number(d.nucleos) || 1)
  const semDados = !(Number(total.memoriaMb) > 0 || Number(total.cpu) > 0)
  const cpuTotal = Number(total.cpu) || 0
  if (desempenhoCpuEl) {
    const pct = Math.round(cpuTotal / nucleos)
    desempenhoCpuEl.textContent = semDados
      ? '—'
      : cpuTotal > 0 && pct === 0
        ? '<1%'
        : pct + '%'
    desempenhoCpuEl.title = semDados ? '' : T('{0}% de um núcleo', String(Math.round(cpuTotal)))
  }
  if (desempenhoCpuSubEl) desempenhoCpuSubEl.textContent = T('{0} núcleos', String(nucleos))
  if (desempenhoMemoriaEl) {
    desempenhoMemoriaEl.textContent = semDados ? '—' : formatarMemoriaMb(total.memoriaMb)
  }
  if (desempenhoMemoriaSubEl) desempenhoMemoriaSubEl.textContent = T('soma dos processos')
  if (desempenhoGpuEl) {
    desempenhoGpuEl.textContent = semDados ? '—' : formatarMemoriaMb(gpu.memoriaMb)
  }
  const limite = Number(appState.memoriaGpuLimiteMb) || 0
  let estado = 'desligado'
  if (limite > 0) {
    const mb = Number(gpu.memoriaMb) || 0
    estado = mb >= limite ? 'acima' : mb >= limite * 0.85 ? 'perto' : 'ok'
  }
  if (desempenhoGpuSubEl) {
    desempenhoGpuSubEl.textContent =
      limite > 0 ? T('limite {0}', formatarMemoriaMb(limite)) : T('Recarga automática desligada')
  }
  if (desempenhoGpuCartao) {
    desempenhoGpuCartao.classList.toggle('perto', !semDados && estado === 'perto')
    desempenhoGpuCartao.classList.toggle('acima', !semDados && estado === 'acima')
  }
  if (desempenhoAvisoEl) {
    if (semDados || estado === 'ok' || estado === 'desligado') {
      desempenhoAvisoEl.hidden = true
      desempenhoAvisoEl.textContent = ''
      desempenhoAvisoEl.classList.remove('acima')
    } else {
      desempenhoAvisoEl.hidden = false
      desempenhoAvisoEl.textContent =
        estado === 'acima'
          ? T('Acima do limite da recarga automática')
          : T('Perto do limite da recarga automática')
      desempenhoAvisoEl.classList.toggle('acima', estado === 'acima')
    }
  }
  if (desempenhoGruposEl) {
    const linhas = []
    if (!semDados) {
      const contas = Object.keys(d.contas || {}).length
      const itens = [
        [T('Jogos ({0})', String(contas)), grupos.jogos || {}],
        [T('Lives abertas ({0})', String(Number(d.lives) || 0)), grupos.lives || {}],
        [T('App e GPU'), grupos.app || {}],
      ]
      for (const [nome, uso] of itens) {
        const cpuMaquina = Math.round((Number(uso.cpu) || 0) / nucleos)
        linhas.push([nome, T('{0}% CPU · {1}', String(cpuMaquina), formatarMemoriaMb(uso.memoriaMb || 0))])
      }
    }
    const assinatura = JSON.stringify(linhas)
    if (desempenhoGruposEl.dataset.assinatura !== assinatura) {
      desempenhoGruposEl.dataset.assinatura = assinatura
      desempenhoGruposEl.textContent = ''
      for (const [nome, valor] of linhas) {
        const linha = document.createElement('div')
        linha.className = 'desempenho-grupo'
        const rotulo = document.createElement('span')
        rotulo.className = 'desempenho-grupo-nome'
        rotulo.textContent = nome
        const numeros = document.createElement('span')
        numeros.className = 'desempenho-grupo-valor'
        numeros.textContent = valor
        linha.append(rotulo, numeros)
        desempenhoGruposEl.append(linha)
      }
    }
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
  const limiteLives = appState.livesMaximo === 5 ? 5 : 3
  if (livesMaximoEl && document.activeElement !== livesMaximoEl) {
    livesMaximoEl.value = String(limiteLives)
  }
  if (memoriaGpuLimiteEl && document.activeElement !== memoriaGpuLimiteEl) {
    memoriaGpuLimiteEl.value = String(appState.memoriaGpuLimiteMb ?? '')
  }
  if (memoriaContaLimiteEl && document.activeElement !== memoriaContaLimiteEl) {
    memoriaContaLimiteEl.value = String(appState.memoriaContaLimiteMb ?? '')
  }
  renderDesempenho()
  if (modoTransmissaoCb && document.activeElement !== modoTransmissaoCb) {
    modoTransmissaoCb.checked = Boolean(appState.modoTransmissao)
  }
  if (abrirComWindowsCb && document.activeElement !== abrirComWindowsCb) {
    abrirComWindowsCb.checked = Boolean(appState.abrirComWindows)
  }
  if (discordWebhookEl && document.activeElement !== discordWebhookEl) {
    discordWebhookEl.value = appState.discordWebhook || ''
  }
  renderResumo()
  renderResumoDiario()
  renderResumoHistorico()
  if (autoLivesNota) {
    if (!contasJogo.length) {
      autoLivesNota.textContent = T('Adicione uma conta para abrir as lives automaticamente.')
    } else if (!autoLigado) {
      autoLivesNota.textContent = T('Desligado. Ligue para abrir as lives oficiais sozinho.')
    } else if (!mainJogo) {
      autoLivesNota.textContent = T('Ligado. Escolha a conta principal.')
    } else if (jogoSel === 'pokeidle-world') {
      autoLivesNota.textContent = T(
        'Ligado. A conta principal do Poke Idle World abre até {0} lives oficiais ao vivo com bônus e troca quando a live cair. O cast é iniciado em todas as contas do Poke Idle World.',
        String(limiteLives),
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


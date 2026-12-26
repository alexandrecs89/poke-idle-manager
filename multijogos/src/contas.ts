import { app, WebContentsView, session } from 'electron'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { randomUUID } from 'node:crypto'
import { type HudJogo } from './jogos'
import { normalizarBoosts } from './boosts'
import { estadoAlertasInicial } from './alertas'
import { EDICAO } from './edicao'
import { criarTokensWorld, TOKENS_KEY } from './tokensWorld'
import type { Conta, Rect, Runtime, SessaoWs, Status } from './tipos'
import { bloquearViewDoJogo, ehLoginGoogle } from './navegacao'
import { contaPrincipalAuto } from './twitch'
import { ESPERA_RECARGA_CONTA_MS, ESPERA_RECARGA_MEMORIA_MS, ESPERA_RECUPERACAO_MAX_MS, ESPERA_RECUPERACAO_MS, ESPERA_RECUPERACAO_TRAVADA_MS, GAP, MAX_CONTAS, MAX_RECUPERACOES_ESTADO } from './config'
import { avisar, contaPorId, contasDoJogo, enviarDiscord, jogoDe, limparHistoricoDeContas, notificarSistema, numeroSeguro, publicarAgora, publish, registrarEventoNoDiario, rotuloPublico, salvarEstado, textoLimitado } from './dados'
import { cpuPercentualDe, deveRecarregarPorMemoria, esperaRecuperacaoMs, memoriaMbDe } from './recursos'
import { registrarEvento, type TipoEventoResumo } from './resumo'
import { aplicarCastWorld } from './leitura'
import { aplicarAutoLives, chromeUserAgent, fecharTwitch, posicionarTwitch, syncTwitch, verificarLoginsWorld } from './lives'
import { S } from './runtime'

// ---------- sessao do Pokeidle.io pelo WebSocket (somente leitura) ----------

function novaSessaoWs(): SessaoWs {
  return { inicio: null, ouro: 0, xpTreinador: 0, abates: 0, capturas: 0 }
}

function processarMensagemWs(rt: Runtime, texto: string): void {
  let msg: Record<string, unknown>
  try {
    msg = JSON.parse(texto) as Record<string, unknown>
  } catch {
    return
  }
  if (!msg || typeof msg !== 'object') return
  // O Poke Idle World responde ao cast-get/cast-set com este quadro.
  if (msg.type === 'cast-state') {
    const ligado = Boolean(msg.on)
    rt.castOn = ligado
    if (!ligado) rt.castAuto = false
    return
  }
  // O jogo manda os bonus ativos (live, cast, VIP...) neste quadro.
  if (msg.type === 'boosts') {
    rt.boosts = normalizarBoosts(msg.boosts)
    rt.boostsEm = Date.now()
    publish()
    return
  }
  if (msg.t === 'welcome') return
  if (rt.sessaoWs.inicio === null) rt.sessaoWs.inicio = Date.now()
  if (msg.t !== 'batalha' || !Array.isArray(msg.ev)) return
  for (const evento of msg.ev as Array<Record<string, unknown>>) {
    if (!evento || typeof evento !== 'object') continue
    const k = String(evento.k || '')
    if (k === 'morte' && evento.quem === 'selvagem') {
      rt.sessaoWs.abates += 1
      rt.sessaoWs.ouro += numeroSeguro(evento.ouro)
      rt.sessaoWs.xpTreinador += numeroSeguro(evento.xpTreinador)
    } else if (/captura/i.test(k)) {
      rt.sessaoWs.capturas += 1
    }
  }
}

export function aplicarSessaoWs(rt: Runtime, hud: HudJogo): void {
  if (!hud || hud.tela !== 'jogo') return
  // A sessao salva do jogo ja usa a mesma regra do painel.
  if (hud.extras && hud.extras.sessaoFonte === 'sessao-salva') return
  const s = rt.sessaoWs
  if (s.inicio === null) return
  const horas = (Date.now() - s.inicio) / 3600000
  if (horas <= 0) return
  const ouroH = Math.round(s.ouro / horas)
  const xpH = Math.round(s.xpTreinador / horas)
  hud.porHora = { ouro: ouroH, xp: xpH }
  hud.extras = hud.extras || {}
  hud.extras.sessaoOuro = s.ouro
  hud.extras.sessaoXpTreinador = s.xpTreinador
  hud.extras.sessaoAbates = s.abates
  hud.extras.sessaoCapturas = s.capturas
  hud.extras.sessaoOuroPorHora = ouroH
  hud.extras.sessaoXpPorHora = xpH
  hud.extras.sessaoFonte = 'websocket'
}

// Instalado antes da pagina carregar: guarda os WebSockets do jogo e o
// ultimo cast-state recebido, para o app ligar o cast pela propria conexao.
const CAPTURAR_CAST_SCRIPT = `(() => {
  try {
    const Nativo = window.WebSocket;
    if (!Nativo || Nativo.__idleMultiCapturado) return;
    const Capturado = function (url, protocolos) {
      const ws = protocolos === undefined ? new Nativo(url) : new Nativo(url, protocolos);
      try {
        window.__idleMultiSockets = window.__idleMultiSockets || [];
        window.__idleMultiSockets.push(ws);
        ws.addEventListener('message', (evento) => {
          try {
            const texto = String(evento.data || '');
            if (texto.includes('cast-state') || texto.includes('"boosts"') || texto.includes('"welcome"')) {
              ws.__idleMultiJogo = true;
            }
            const dados = JSON.parse(evento.data);
            if (dados && dados.type === 'cast-state') {
              window.__idleMultiCastState = dados;
              window.__idleMultiCastEstadoEm = Date.now();
            }
          } catch (e) {}
        });
      } catch (e) {}
      return ws;
    };
    Capturado.prototype = Nativo.prototype;
    Capturado.CONNECTING = Nativo.CONNECTING;
    Capturado.OPEN = Nativo.OPEN;
    Capturado.CLOSING = Nativo.CLOSING;
    Capturado.CLOSED = Nativo.CLOSED;
    Object.defineProperty(Capturado, '__idleMultiCapturado', { value: true });
    window.WebSocket = Capturado;
  } catch (e) {}
})()`

function registrarWs(rt: Runtime, conta: Conta, wc: Electron.WebContents): Promise<void> {
  const saida = process.env.PIM_WS_SAIDA
  try {
    if (!wc.debugger.isAttached()) wc.debugger.attach('1.3')
  } catch {
    return Promise.resolve()
  }
  void wc.debugger.sendCommand('Network.enable').catch(() => undefined)
  let pronto: Promise<void> = Promise.resolve()
  if (conta.jogoId === 'pokeidle-world') {
    pronto = wc.debugger
      .sendCommand('Page.enable')
      .then(() =>
        wc.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', {
          source: CAPTURAR_CAST_SCRIPT,
        }),
      )
      .then(() => undefined)
      .catch(() => undefined)
  }
  let wsUrlAtual: string | null = null
  wc.debugger.on('message', (_evento, metodo, params) => {
    if (metodo === 'Network.webSocketCreated') {
      wsUrlAtual = (params as { url?: string }).url || null
      return
    }
    if (
      metodo !== 'Network.webSocketFrameReceived' &&
      metodo !== 'Network.webSocketFrameSent'
    ) {
      return
    }
    if (metodo === 'Network.webSocketFrameReceived') rt.ultimoQuadroEm = Date.now()
    const quadro = (params as { response?: { opcode?: number; payloadData?: string } }).response
    if (!quadro) return
    const recebido = metodo === 'Network.webSocketFrameReceived'
    const dados = String(quadro.payloadData || '')
    if (recebido && quadro.opcode === 1) {
      processarMensagemWs(rt, dados)
    }
    if (!saida) return
    try {
      fs.appendFileSync(
        saida,
        JSON.stringify({
          em: new Date().toISOString(),
          contaId: conta.id,
          url: wsUrlAtual,
          direcao: recebido ? 'recebido' : 'enviado',
          opcode: quadro.opcode,
          dados: dados.slice(0, 4000),
        }) + '\n',
        'utf8',
      )
    } catch {
      // Sem arquivo de saida, segue igual.
    }
  })
  return pronto
}

// ---------- views das contas ----------

function urlDoJogo(conta: Conta): string | null {
  return jogoDe(conta.jogoId)?.urlJogo || null
}

// Conta o evento nos dois resumos: o de ausencia e o diario.
function contarEvento(contaId: string, tipo: TipoEventoResumo): void {
  registrarEvento(S.resumo, contaId, tipo)
  registrarEventoNoDiario(contaId, tipo)
}

export function setStatus(rt: Runtime, conta: Conta, proximo: Status): void {
  if (rt.status === proximo) return
  const anterior = rt.status
  rt.status = proximo
  if (proximo !== 'ok') {
    rt.producaoBaixaDesde = 0
    rt.producaoParada = false
  }
  if (proximo === 'ok') {
    rt.recuperacoesEstado = 0
    rt.recuperacaoPausada = false
  }
  const pedeAtencao = proximo === 'offline' || proximo === 'travada' || proximo === 'login'
  if (proximo === 'offline' || proximo === 'travada') {
    contarEvento(conta.id, 'queda')
  } else if (proximo === 'login') {
    contarEvento(conta.id, 'login')
  } else if (proximo === 'ok' && (anterior === 'offline' || anterior === 'travada' || anterior === 'login')) {
    contarEvento(conta.id, 'volta')
  }
  if (pedeAtencao && anterior !== 'carregando') {
    const nome = rotuloPublico(conta)
    const mensagem =
      proximo === 'login'
        ? `${nome} precisa de login.`
        : proximo === 'offline'
          ? `${nome} perdeu a conexao. Tentando reconectar.`
          : `${nome} travou. Reiniciando.`
    notificarSistema(EDICAO.nome, mensagem)
    enviarDiscord(mensagem)
  }
  publish()
}

function cancelarReconexao(rt: Runtime): void {
  if (rt.timer) clearTimeout(rt.timer)
  rt.timer = null
}

function agendarRecarga(rt: Runtime, contaId: string, espera: number): void {
  cancelarReconexao(rt)
  rt.timer = setTimeout(() => {
    rt.timer = null
    const atual = contaPorId(contaId)
    if (!atual || !atual.rodando) return
    const alvo = S.runtimes.get(contaId)
    if (!alvo || alvo.view.webContents.isDestroyed()) return
    const url = urlDoJogo(atual)
    if (url) {
      contarEvento(contaId, 'recarga')
      void alvo.view.webContents.loadURL(url)
    }
  }, espera)
}

export function agendarReconexao(contaId: string, atraso = 6000): void {
  const rt = S.runtimes.get(contaId)
  const conta = contaPorId(contaId)
  if (!rt || !conta) return
  rt.retries += 1
  agendarRecarga(rt, contaId, Math.min(atraso * rt.retries, 60000))
}

// Recuperacao automatica de conta parada: recarrega a view quando o estado
// fica em Travada, Sem conexao ou Precisa de login. A espera dobra a cada
// tentativa e para depois do limite, avisando no painel e no Discord. A conta
// so volta a tentar depois de jogar de novo ou de uma recarga manual.
export function recuperarConta(
  contaId: string,
  motivo: string,
  atrasoMs = ESPERA_RECUPERACAO_MS,
): boolean {
  const conta = contaPorId(contaId)
  const rt = S.runtimes.get(contaId)
  if (!conta || !rt || !conta.rodando || rt.view.webContents.isDestroyed()) return false
  if (rt.timer || rt.view.webContents.isLoading()) return false
  const nome = rotuloPublico(conta)
  if (rt.recuperacoesEstado >= MAX_RECUPERACOES_ESTADO) {
    if (!rt.recuperacaoPausada) {
      rt.recuperacaoPausada = true
      const mensagem = `${nome}: ${motivo}. Recargas automáticas pausadas após ${MAX_RECUPERACOES_ESTADO} tentativas.`
      avisar(mensagem)
      enviarDiscord(mensagem)
    }
    return false
  }
  rt.recuperacoesEstado += 1
  const mensagem = `${nome}: ${motivo}. Recarregando a tela (${rt.recuperacoesEstado}/${MAX_RECUPERACOES_ESTADO}).`
  avisar(mensagem)
  enviarDiscord(mensagem)
  agendarRecarga(
    rt,
    contaId,
    esperaRecuperacaoMs(rt.recuperacoesEstado, atrasoMs, ESPERA_RECUPERACAO_MAX_MS),
  )
  return true
}

export function anexarConta(conta: Conta): void {
  if (!S.win || S.runtimes.has(conta.id)) return
  const jogo = jogoDe(conta.jogoId)
  if (!jogo) return
  const opcoes: Electron.WebPreferences = {
    contextIsolation: true,
    sandbox: true,
    backgroundThrottling: false,
    spellcheck: false,
    preload: path.join(__dirname, 'preload-conta.js'),
  }
  if (conta.sessao && conta.sessao !== 'default') opcoes.partition = conta.sessao
  const view = new WebContentsView({ webPreferences: opcoes })
  const wc = view.webContents
  wc.setAudioMuted(conta.mudo)
  wc.setZoomFactor(conta.zoom)
  // Seguranca da view do jogo: nega janelas novas, permissoes e navegacao
  // para fora dos dominios do jogo.
  const sesConta =
    conta.sessao && conta.sessao !== 'default'
      ? session.fromPartition(conta.sessao)
      : session.defaultSession
  // O Poke Idle World usa o botao do Google Identity Services, que abre um
  // popup em accounts.google.com. A janela do jogo nao tem o Electron no
  // user agent para o Google nao barrar o login como navegador embutido.
  const ehWorld = conta.jogoId === 'pokeidle-world'
  if (ehWorld) {
    try {
      sesConta.setUserAgent(chromeUserAgent())
    } catch {
      // Sem trocar o user agent, o jogo e o login continuam como antes.
    }
  }
  bloquearViewDoJogo(wc, sesConta, (url) => jogo.corresponde(url), { loginGoogle: ehWorld })
  // So o login Google do World abre janela filha. Ela fica presa as contas
  // Google e ao jogo, sem abrir outras janelas.
  if (ehWorld) {
    wc.on('did-create-window', (janela, detalhes) => {
      // O bloqueio acima ja so libera contas Google; confere de novo.
      if (!ehLoginGoogle(detalhes.url)) {
        janela.destroy()
        return
      }
      janela.removeMenu()
      bloquearViewDoJogo(
        janela.webContents,
        sesConta,
        (url) => ehLoginGoogle(url) || jogo.corresponde(url),
      )
    })
  }
  const rt: Runtime = {
    view,
    status: 'carregando',
    retries: 0,
    timer: null,
    lendo: false,
    leituraSeq: 0,
    lendoDesde: 0,
    falhasLeitura: 0,
    ultimoHudTexto: '',
    ultimaMudancaHud: Date.now(),
    ultimoQuadroEm: Date.now(),
    recargasSaude: 0,
    ultimaRecargaSaude: 0,
    leituraSuspeita: false,
    producaoBaixaDesde: 0,
    producaoParada: false,
    recuperacoesEstado: 0,
    recuperacaoPausada: false,
    eventosRaros: { pronto: false, linhas: [], shinies: [] },
    sessaoWs: novaSessaoWs(),
    boosts: [],
    boostsEm: null,
    alertaEstado: estadoAlertasInicial(),
    restaurando: false,
    restauracaoTimer: null,
    castOn: null,
    castAuto: false,
    castTentativaEm: 0,
    reduzida: false,
    throttled: false,
  }
  S.runtimes.set(conta.id, rt)
  // Le os quadros do WebSocket dos dois jogos (sessao, bonus de cast/live).
  let debuggerPronto: Promise<void> | null = null
  if (conta.jogoId === 'pokeidle-io' || conta.jogoId === 'pokeidle-world') {
    debuggerPronto = registrarWs(rt, conta, wc)
  }

  wc.on('did-start-loading', () => {
    rt.boosts = []
    rt.boostsEm = null
    if (!wc.getURL() || wc.getURL().startsWith('about:')) setStatus(rt, conta, 'carregando')
    publish()
  })
  wc.on('dom-ready', () => {
    if (!wc.isDestroyed()) wc.send('conta:reduzida', rt.reduzida)
  })
  wc.on('did-finish-load', () => {
    rt.retries = 0
    rt.falhasLeitura = 0
    rt.ultimoHudTexto = ''
    rt.ultimaMudancaHud = Date.now()
    rt.ultimoQuadroEm = Date.now()
    publish()
    if (wc.getURL().startsWith('about:')) return
    if (conta.jogoId === 'pokeidle-world' && conta.rodando) {
      void salvarTokens(conta, wc)
      void restaurarTokens(conta, wc)
      if (S.estado.autoLives) setTimeout(() => void aplicarCastWorld(), 4000)
    }
  })
  wc.on('did-navigate-in-page', (_event, _url, isMainFrame) => {
    if (isMainFrame && conta.jogoId === 'pokeidle-world' && conta.rodando) {
      void salvarTokens(conta, wc)
    }
  })
  wc.on('did-fail-load', (_event, code, _desc, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return
    setStatus(rt, conta, 'offline')
    recuperarConta(conta.id, 'perdeu a conexão')
    publish()
  })
  wc.on('render-process-gone', () => {
    setStatus(rt, conta, 'travada')
    recuperarConta(conta.id, 'travou', ESPERA_RECUPERACAO_TRAVADA_MS)
    publish()
  })
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    if (input.control && !input.shift && /^[1-9]$/.test(input.key)) {
      const alvo = contasDoJogo(conta.jogoId)[Number(input.key) - 1]
      if (alvo) {
        event.preventDefault()
        focarConta(alvo.id)
      }
    } else if (input.control && input.shift && input.key.toLowerCase() === 'l') {
      event.preventDefault()
      cicloLayout()
    } else if (input.control && !input.shift && input.key.toLowerCase() === 'r') {
      event.preventDefault()
      recarregarConta(conta.id)
    } else if (input.key === 'Escape') {
      event.preventDefault()
      S.win?.webContents.focus()
    }
  })

  S.win.contentView.addChildView(view)
  view.setVisible(false)
  if (conta.rodando) {
    const url = urlDoJogo(conta)
    if (url) {
      if (debuggerPronto) {
        // O depurador so responde depois que a view oculta tem um renderer;
        // about:blank cria o renderer sem carregar o jogo antes do script.
        void wc.loadURL('about:blank').catch(() => undefined)
        void debuggerPronto.then(() => {
          if (wc.isDestroyed()) return
          const atual = contaPorId(conta.id)
          if (atual && atual.rodando) void wc.loadURL(url)
        })
      } else {
        void wc.loadURL(url)
      }
    }
  }
  placeViews()
}

export function fecharConta(contaId: string): void {
  fecharTwitch(contaId)
  const rt = S.runtimes.get(contaId)
  if (!rt) return
  cancelarReconexao(rt)
  pararRestauracao(rt)
  const conta = contaPorId(contaId)
  if (conta && conta.jogoId === 'pokeidle-world' && !rt.view.webContents.isDestroyed()) {
    void salvarTokens(conta, rt.view.webContents)
  }
  try {
    if (rt.view.webContents.debugger.isAttached()) rt.view.webContents.debugger.detach()
  } catch {
    // Segue sem o depurador.
  }
  try {
    if (S.win && !S.win.isDestroyed()) S.win.contentView.removeChildView(rt.view)
  } catch {
    // A view ja saiu da janela.
  }
  try {
    ;(rt.view.webContents as unknown as { close?: () => void }).close?.()
  } catch {
    // A view ja estava fechada.
  }
  S.runtimes.delete(contaId)
}

// ---------- sessao do Poke Idle World entre reinicios ----------

const {
  arquivoTokens,
  apagarTokens,
  limparTokensOrfaos,
  salvarTokens,
  pararRestauracao,
  restaurarTokens,
  salvarTokensDeTodas,
} = criarTokensWorld({
  userDataDir: () => app.getPath('userData'),
  contas: () => S.estado.contas,
  contaPorId,
  runtimeDe: (id) => S.runtimes.get(id),
  urlDoJogo,
})

export { arquivoTokens, limparTokensOrfaos, salvarTokensDeTodas }

// ---------- layout do palco ----------

export function contasVisiveis(): Conta[] {
  return S.estado.contas.filter(
    (c) => c.jogoId === S.estado.jogoSelecionado && c.rodando && S.runtimes.has(c.id),
  )
}

function layoutRects(visiveis: Conta[]): Map<string, Rect> {
  const rects = new Map<string, Rect>()
  const n = visiveis.length
  if (n === 0 || S.palco.width < 10 || S.palco.height < 10) return rects
  const { x, y, width, height } = S.palco
  const cell = (col: number, row: number, cols: number, rows: number, spanCols = 1): Rect => {
    const cellW = (width - GAP * (cols + 1)) / cols
    const cellH = (height - GAP * (rows + 1)) / rows
    return {
      x: Math.round(x + GAP + col * (cellW + GAP)),
      y: Math.round(y + GAP + row * (cellH + GAP)),
      width: Math.round(cellW * spanCols + GAP * (spanCols - 1)),
      height: Math.round(cellH),
    }
  }
  if (S.estado.layout === 'unica') {
    const so = visiveis.find((c) => c.id === S.estado.ativoId) ?? visiveis[0]
    if (so) rects.set(so.id, cell(0, 0, 1, 1))
    return rects
  }
  if (S.estado.layout === 'destaque' && n > 1) {
    const principal = visiveis.find((c) => c.id === S.estado.ativoId) ?? visiveis[0]
    const laterais = visiveis.filter((c) => c.id !== principal.id)
    const larguraLado = Math.round((width - GAP * 3) * 0.32)
    rects.set(principal.id, {
      x: Math.round(x + GAP),
      y: Math.round(y + GAP),
      width: Math.round(width - larguraLado - GAP * 3),
      height: Math.round(height - GAP * 2),
    })
    const alturaLado = (height - GAP * (laterais.length + 1)) / laterais.length
    laterais.forEach((conta, index) => {
      rects.set(conta.id, {
        x: Math.round(x + width - larguraLado - GAP),
        y: Math.round(y + GAP + index * (alturaLado + GAP)),
        width: larguraLado,
        height: Math.round(alturaLado),
      })
    })
    return rects
  }
  const cols = n <= 1 ? 1 : 2
  const rows = Math.ceil(n / cols)
  visiveis.forEach((conta, index) => {
    const row = Math.floor(index / cols)
    const col = index % cols
    const naLinha = Math.min(cols, n - row * cols)
    if (naLinha === 1 && cols > 1) {
      // Conta sozinha na linha (3 contas): mantem o tamanho de uma celula e
      // centraliza na horizontal. Esticada, a pagina fica larga demais e corta.
      const base = cell(0, row, cols, rows)
      const larguraLivre = width - GAP * 2
      rects.set(conta.id, {
        x: Math.round(x + GAP + (larguraLivre - base.width) / 2),
        y: base.y,
        width: base.width,
        height: base.height,
      })
    } else {
      rects.set(conta.id, cell(col, row, cols, rows))
    }
  })
  return rects
}

export function placeViews(): void {
  if (!S.win) return
  const visiveis = contasVisiveis()
  const rects = layoutRects(visiveis)
  const janelaNaTela = !S.win.isDestroyed() && S.win.isVisible() && !S.win.isMinimized()
  const principalId =
    S.estado.layout === 'destaque' && visiveis.length > 1
      ? (visiveis.find((c) => c.id === S.estado.ativoId) ?? visiveis[0]).id
      : ''
  for (const [id, rt] of S.runtimes) {
    const wc = rt.view.webContents
    if (wc.isDestroyed()) continue
    const rect = rects.get(id)
    if (rect) rt.view.setBounds(rect)
    // Ao ver as lives (ou com um popover aberto), as telas dos jogos ficam escondidas.
    const aparece = Boolean(rect) && !S.verLives && !S.overlayOpen
    rt.view.setVisible(aparece)
    const reduzida = Boolean(principalId && id !== principalId && rect)
    if (rt.reduzida !== reduzida) {
      rt.reduzida = reduzida
      wc.send('conta:reduzida', reduzida)
    }
    // View fora da tela (outro jogo, conta fora do layout, lives abertas,
    // popover ou janela escondida/minimizada): o Chromium limita timers e
    // animacoes. O jogo continua andando pelo WebSocket e a leitura do HUD
    // segue normal.
    const throttled = !(aparece && janelaNaTela)
    if (rt.throttled !== throttled) {
      rt.throttled = throttled
      wc.setBackgroundThrottling(throttled)
    }
  }
  posicionarTwitch()
}

// ---------- operacoes das contas ----------

export function adicionarConta(jogoId: string): { ok: boolean; erro?: string } {
  const jogo = jogoDe(jogoId)
  if (!jogo) return { ok: false, erro: 'Jogo nao encontrado.' }
  const atuais = contasDoJogo(jogo.id)
  if (atuais.length >= MAX_CONTAS) {
    return { ok: false, erro: `Limite de ${MAX_CONTAS} contas neste jogo.` }
  }
  const id = randomUUID().slice(0, 8)
  const conta: Conta = {
    id,
    jogoId: jogo.id,
    rotulo: `Conta ${atuais.length + 1}`,
    nomeAuto: true,
    rodando: true,
    mudo: false,
    zoom: 1,
    sessao: 'persist:idle-multi-' + id,
    twitchOn: false,
    twitchCanal: '',
    twitchLogin: null,
    twitchLives: [],
    worldLives: [],
    worldLivesOn: false,
  }
  S.estado.contas.push(conta)
  if (!S.estado.ativoId) S.estado.ativoId = id
  anexarConta(conta)
  salvarEstado()
  placeViews()
  if (conta.jogoId === 'pokeidle-world') void verificarLoginsWorld(conta.id)
  publish()
  return { ok: true }
}

export function removerConta(id: string): void {
  const index = S.estado.contas.findIndex((c) => c.id === id)
  if (index < 0) return
  fecharConta(id)
  S.loginsWorld.delete(id)
  delete S.estado.huds[id]
  delete S.estado.twitchCanais[id]
  S.estado.contas.splice(index, 1)
  apagarTokens(id)
  if (S.estado.mainId === id) {
    S.estado.mainId = S.estado.autoLives
      ? contaPrincipalAuto(S.estado.contas, null, 'pokeidle-io')
      : null
  }
  if (S.estado.mainWorldId === id) {
    S.estado.mainWorldId = S.estado.autoLives
      ? contaPrincipalAuto(S.estado.contas, null, 'pokeidle-world')
      : null
  }
  if (S.estado.ativoId === id) {
    const mesma = contasDoJogo(S.estado.jogoSelecionado || '')
    S.estado.ativoId = mesma[0]?.id ?? S.estado.contas[0]?.id ?? null
  }
  ultimaRecargaConta.delete(id)
  limparHistoricoDeContas()
  salvarEstado()
  placeViews()
  publish()
}

export function atualizarConta(id: string, patch: Record<string, unknown>): void {
  const conta = contaPorId(id)
  if (!conta || !patch || typeof patch !== 'object') return
  let rodandoMudou = false
  if (typeof patch.rodando === 'boolean' && patch.rodando !== conta.rodando) {
    conta.rodando = patch.rodando
    rodandoMudou = true
  }
  if (typeof patch.mudo === 'boolean') {
    conta.mudo = patch.mudo
    const rt = S.runtimes.get(id)
    if (rt && !rt.view.webContents.isDestroyed()) rt.view.webContents.setAudioMuted(conta.mudo)
  }
  if (typeof patch.zoom === 'number' && Number.isFinite(patch.zoom)) {
    conta.zoom = Math.max(0.5, Math.min(2, Math.round(patch.zoom * 10) / 10))
    const rt = S.runtimes.get(id)
    if (rt && !rt.view.webContents.isDestroyed()) rt.view.webContents.setZoomFactor(conta.zoom)
  }
  // No modo transmissao a tela mostra nomes trocados; nao deixa o rotulo
  // publico sobrescrever o nome real da conta.
  if (typeof patch.rotulo === 'string' && !S.estado.modoTransmissao) {
    const novo = textoLimitado(patch.rotulo, 40)
    if (novo) {
      conta.rotulo = novo
      conta.nomeAuto = false
    }
  }
  if (rodandoMudou) {
    if (conta.rodando) anexarConta(conta)
    else {
      const rt = S.runtimes.get(id)
      if (rt) rt.status = 'parada'
      fecharConta(id)
    }
    if (conta.rodando && S.estado.ativoId === null) S.estado.ativoId = id
  }
  syncTwitch(conta)
  salvarEstado()
  placeViews()
  if (rodandoMudou && S.estado.autoLives) void aplicarAutoLives()
  publish()
}

export function moverConta(id: string, direcao: number): void {
  const conta = contaPorId(id)
  if (!conta) return
  const passo = direcao < 0 ? -1 : 1
  const mesma = contasDoJogo(conta.jogoId)
  const pos = mesma.findIndex((c) => c.id === id)
  const alvo = mesma[pos + passo]
  if (!alvo) return
  const i = S.estado.contas.indexOf(conta)
  const j = S.estado.contas.indexOf(alvo)
  S.estado.contas[i] = alvo
  S.estado.contas[j] = conta
  salvarEstado()
  publish()
}

export function focarConta(id: string): void {
  const conta = contaPorId(id)
  if (!conta) return
  if (!conta.rodando) {
    conta.rodando = true
    anexarConta(conta)
    salvarEstado()
  }
  S.estado.ativoId = id
  placeViews()
  const rt = S.runtimes.get(id)
  if (rt && !rt.view.webContents.isDestroyed()) rt.view.webContents.focus()
  publicarAgora()
}

export function recarregarConta(id: string): void {
  const conta = contaPorId(id)
  const rt = S.runtimes.get(id)
  if (!conta || !rt || rt.view.webContents.isDestroyed()) return
  // Recarga manual devolve as recargas automaticas da conta e cancela uma
  // recuperacao que ainda ia disparar.
  cancelarReconexao(rt)
  rt.recargasSaude = 0
  rt.ultimaRecargaSaude = 0
  rt.recuperacoesEstado = 0
  rt.recuperacaoPausada = false
  rt.producaoBaixaDesde = 0
  rt.producaoParada = false
  contarEvento(id, 'recarga')
  const url = urlDoJogo(conta)
  if (url) void rt.view.webContents.loadURL(url)
}

export function recarregarTudo(): void {
  for (const conta of S.estado.contas) {
    if (conta.rodando) recarregarConta(conta.id)
  }
}

let ultimaRecargaMemoria = 0

// Memoria privada do processo GPU em MB. O Electron informa privateBytes e
// workingSetSize em KB; usa workingSetSize se privateBytes nao vier.
function medirMemoriaGpuMb(): number {
  const gpu = app.getAppMetrics().find((m) => m.type === 'GPU')
  if (!gpu) return 0
  return (gpu.memory.privateBytes || gpu.memory.workingSetSize) / 1024
}

// Uso de CPU e memoria do app e de cada conta (pelo PID do renderer da view).
// O painel mostra os numeros e a recarga por conta usa a memoria de cada uma.
export function atualizarDesempenho(): void {
  const metricas = app.getAppMetrics()
  const porPid = new Map<number, { cpu: number; memoriaMb: number }>()
  let cpu = 0
  let memoriaMb = 0
  for (const m of metricas) {
    const usoCpu = cpuPercentualDe(m.cpu && m.cpu.percentCPUUsage)
    const usoMemoria = memoriaMbDe(m.memory)
    cpu += usoCpu
    memoriaMb += usoMemoria
    porPid.set(m.pid, { cpu: usoCpu, memoriaMb: usoMemoria })
  }
  const pidsContas = new Set<number>()
  const contas: Record<string, { cpu: number; memoriaMb: number }> = {}
  for (const [id, rt] of S.runtimes) {
    if (rt.view.webContents.isDestroyed()) continue
    let pid = 0
    try {
      pid = rt.view.webContents.getOSProcessId()
    } catch {
      pid = 0
    }
    const uso = porPid.get(pid)
    if (uso) {
      contas[id] = uso
      pidsContas.add(pid)
    }
  }
  const pidsLives = new Set<number>()
  for (const [, rt] of S.twitchViews) {
    if (rt.view.webContents.isDestroyed()) continue
    let pid = 0
    try {
      pid = rt.view.webContents.getOSProcessId()
    } catch {
      pid = 0
    }
    if (pid && porPid.has(pid)) pidsLives.add(pid)
  }
  const grupos = {
    jogos: { cpu: 0, memoriaMb: 0 },
    lives: { cpu: 0, memoriaMb: 0 },
    app: { cpu: 0, memoriaMb: 0 },
  }
  let gpu = { cpu: 0, memoriaMb: 0 }
  for (const m of metricas) {
    const uso = porPid.get(m.pid)
    if (!uso) continue
    if (m.type === 'GPU') gpu = uso
    const grupo = pidsContas.has(m.pid) ? grupos.jogos : pidsLives.has(m.pid) ? grupos.lives : grupos.app
    grupo.cpu += uso.cpu
    grupo.memoriaMb += uso.memoriaMb
  }
  const arredondar = (uso: { cpu: number; memoriaMb: number }) => ({
    cpu: Math.round(uso.cpu),
    memoriaMb: Math.round(uso.memoriaMb),
  })
  S.desempenho = {
    total: { cpu: Math.round(cpu), memoriaMb: Math.round(memoriaMb) },
    gpu: arredondar(gpu),
    grupos: { jogos: arredondar(grupos.jogos), lives: arredondar(grupos.lives), app: arredondar(grupos.app) },
    contas,
    lives: pidsLives.size,
    nucleos: Math.max(1, os.cpus().length),
  }
  publish()
}

const ultimaRecargaConta = new Map<string, number>()

// Recarrega so a conta cuja memoria passou do limite configurado. Espera a
// tela parar de carregar e respeita a espera minima entre duas recargas.
export function verificarMemoriaContas(): void {
  const limite = S.estado.memoriaContaLimiteMb
  if (limite <= 0) return
  const agora = Date.now()
  for (const conta of S.estado.contas) {
    if (!conta.rodando) continue
    const rt = S.runtimes.get(conta.id)
    if (!rt || rt.view.webContents.isDestroyed()) continue
    if (rt.timer || rt.status === 'carregando') continue
    const uso = S.desempenho.contas[conta.id]
    if (!uso) continue
    const ultima = ultimaRecargaConta.get(conta.id) || 0
    if (!deveRecarregarPorMemoria(uso.memoriaMb, limite, agora, ultima, ESPERA_RECARGA_CONTA_MS)) {
      continue
    }
    ultimaRecargaConta.set(conta.id, agora)
    avisar(
      `${rotuloPublico(conta)}: memória em ${uso.memoriaMb} MB (limite ${limite} MB). Recarregando a tela.`,
    )
    recarregarConta(conta.id)
  }
}

// Recarrega as paginas dos jogos quando a memoria do GPU passa do limite.
// Nao recarrega enquanto alguma conta carrega nem antes da espera minima.
export function verificarMemoriaGpu(): void {
  const limite = S.estado.memoriaGpuLimiteMb
  if (limite <= 0 || medirMemoriaGpuMb() < limite) return
  const agora = Date.now()
  if (agora - ultimaRecargaMemoria < ESPERA_RECARGA_MEMORIA_MS) return
  const carregando = S.estado.contas.some(
    (conta) => conta.rodando && S.runtimes.get(conta.id)?.status === 'carregando',
  )
  if (carregando) return
  ultimaRecargaMemoria = agora
  recarregarTudo()
}

async function encerrarSessao(id: string): Promise<void> {
  const conta = contaPorId(id)
  if (!conta) return
  apagarTokens(id)
  const rt = S.runtimes.get(id)
  if (rt && !rt.view.webContents.isDestroyed()) {
    try {
      await rt.view.webContents.executeJavaScript(
        `try { sessionStorage.removeItem('${TOKENS_KEY}') } catch (e) {}`,
      )
    } catch {
      // A pagina pode estar em transicao.
    }
  }
  try {
    const ses = conta.sessao === 'default' ? session.defaultSession : session.fromPartition(conta.sessao)
    await ses.clearStorageData()
  } catch {
    // Sem permissao para limpar, tenta recarregar mesmo assim.
  }
  if (rt) {
    rt.boosts = []
    rt.boostsEm = null
    rt.sessaoWs = novaSessaoWs()
    rt.status = 'carregando'
  }
  delete S.estado.huds[id]
  salvarEstado()
  publish()
}

// Sessao do Poke Idle World recusada pelo servidor: apaga a copia salva, tira
// os tokens da pagina e recarrega o jogo. Sem tokens, o jogo abre o login.
const ultimaLimpezaSessao = new Map<string, number>()
export async function limparSessaoInvalidaWorld(contaId: string): Promise<void> {
  const conta = contaPorId(contaId)
  if (!conta || conta.jogoId !== 'pokeidle-world') return
  const agora = Date.now()
  if (agora - (ultimaLimpezaSessao.get(contaId) || 0) < 15000) return
  ultimaLimpezaSessao.set(contaId, agora)
  apagarTokens(contaId)
  const rt = S.runtimes.get(contaId)
  if (!rt || rt.view.webContents.isDestroyed()) return
  pararRestauracao(rt)
  try {
    await rt.view.webContents.executeJavaScript(
      `try { sessionStorage.removeItem('${TOKENS_KEY}') } catch (e) {}`,
    )
  } catch {
    // A pagina pode estar em transicao.
  }
  rt.recuperacoesEstado = 0
  rt.recuperacaoPausada = false
  rt.retries = 0
  delete S.estado.huds[contaId]
  salvarEstado()
  if (conta.rodando) {
    const url = urlDoJogo(conta)
    if (url) {
      contarEvento(contaId, 'recarga')
      void rt.view.webContents.loadURL(url)
    }
  }
  publish()
}

export async function limparSessao(id: string): Promise<void> {
  const conta = contaPorId(id)
  if (!conta) return
  await encerrarSessao(id)
  if (conta.rodando) recarregarConta(id)
}

export async function relogarConta(id: string): Promise<void> {
  const conta = contaPorId(id)
  if (!conta) return
  await encerrarSessao(id)
  if (conta.rodando) {
    recarregarConta(id)
  } else {
    conta.rodando = true
    salvarEstado()
    anexarConta(conta)
  }
  focarConta(id)
  publish()
}

export function cicloLayout(): void {
  S.estado.layout =
    S.estado.layout === 'grade' ? 'destaque' : S.estado.layout === 'destaque' ? 'unica' : 'grade'
  salvarEstado()
  placeViews()
  publish()
}



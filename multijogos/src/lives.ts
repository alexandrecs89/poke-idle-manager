import { BrowserWindow, WebContentsView, net, session } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { type HudJogo } from './jogos'
import { buscarParceirosWorld, ErroWorld, lerTokens, type TokensWorld } from './jogos/pokeidle-world/sessao'
import { calcularLives } from './livesLayout'
import { TOKENS_KEY } from './tokensWorld'
import type { Conta, TwitchRuntime } from './tipos'
import { conflitosTwitch, contaPrincipalAuto, escolherCanaisAuto, escolherCanalTwitch, escolherLives, normalizarLiveRef, normalizarLoginTwitch, particaoTwitch, podeAssistirTwitch, rankedPlatform, type LivePlatform, type ParceiroLive } from './twitch'
import { INTERVALO_AUTO_LIVES_MS, MAX_LIVES_IO } from './config'
import { arquivoTokens, contasVisiveis, placeViews } from './contas'
import { agendarSalvar, avisar, contaPorId, listaLoginsTwitch, livesDoJogo, loginTwitchDa, loginsDaConta, publish, rotuloPublico, salvarEstado } from './dados'
import { aplicarCastWorld } from './leitura'
import { carregarParceirosSite } from './parceirosSite'
import { S, limiteLivesAtivo } from './runtime'

let autoLivesTimer: NodeJS.Timeout | null = null
let autoLivesBusy = false

// ---------- Twitch: login por conta, canal escondido e mudo ----------
// Regra atual do Pokeidle.io (v1.563.8): o bonus vem dos pontos do canal.
// A Twitch so da pontos a quem assiste com o video rodando na pagina do canal.

// Sem login da Twitch na sessao da conta ou sem permissao, o canal nao carrega.
function twitchPermitido(conta: Conta): boolean {
  return Boolean(S.win && conta.jogoId === 'pokeidle-io' && podeAssistirTwitch(conta))
}

interface LiveDesejada {
  plataforma: LivePlatform
  canal: string
}

function chaveTwitch(contaId: string, plataforma: LivePlatform, canal: string): string {
  return contaId + '|' + plataforma + '|' + canal
}

// Sessao propria de lives (Twitch/Kick) para cada conta do Poke Idle World.
function particaoLiveWorld(contaId: string, plataforma: LivePlatform): string {
  const id = String(contaId == null ? '' : contaId).replace(/[^a-zA-Z0-9_-]/g, '')
  return 'persist:idle-multi-live-' + (id || 'conta') + '-' + plataforma
}

// Confere se a sessao separada de lives da conta ja tem login salvo.
async function verificarLoginLiveWorld(
  contaId: string,
  plataforma: LivePlatform,
): Promise<boolean> {
  try {
    const ses = session.fromPartition(particaoLiveWorld(contaId, plataforma))
    const cookies = await ses.cookies.get({})
    if (plataforma === 'twitch') {
      return cookies.some(
        (c) =>
          c.name === 'auth-token' &&
          /(^|\.)twitch\.tv$/i.test(String(c.domain || '')) &&
          Boolean(c.value),
      )
    }
    return cookies.some(
      (c) =>
        c.name === 'kick_session' &&
        /(^|\.)kick\.com$/i.test(String(c.domain || '')) &&
        Boolean(c.value),
    )
  } catch {
    return false
  }
}

// Atualiza o estado de login das lives do World e avisa a tela quando muda.
export async function verificarLoginsWorld(contaId?: string): Promise<void> {
  const contas = S.estado.contas.filter(
    (c) => c.jogoId === 'pokeidle-world' && (!contaId || c.id === contaId),
  )
  if (!contas.length) return
  let mudou = false
  for (const conta of contas) {
    const [twitch, kick] = await Promise.all([
      verificarLoginLiveWorld(conta.id, 'twitch'),
      verificarLoginLiveWorld(conta.id, 'kick'),
    ])
    if (!contaPorId(conta.id)) continue
    const antes = loginsDaConta(conta.id)
    if (antes.twitch !== twitch || antes.kick !== kick) {
      S.loginsWorld.set(conta.id, { twitch, kick })
      mudou = true
    }
  }
  if (mudou) publish()
}

export function chromeUserAgent(): string {
  const chrome = process.versions.chrome ?? '130.0.0.0'
  const platform =
    process.platform === 'win32'
      ? 'Windows NT 10.0; Win64; x64'
      : process.platform === 'darwin'
        ? 'Macintosh; Intel Mac OS X 10_15_7'
        : 'X11; Linux x86_64'
  return `Mozilla/5.0 (${platform}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome} Safari/537.36`
}

// Canais que esta conta deve assistir escondido. No Pokeidle.io: no modo
// automatico sao as lives escolhidas para a conta principal; no manual, o
// canal escolhido. No Poke Idle World: as lives escolhidas pelo modo automatico.
function livesDesejadas(conta: Conta): LiveDesejada[] {
  if (!S.win) return []
  if (conta.jogoId === 'pokeidle-io') {
    if (!twitchPermitido(conta)) return []
    if (S.estado.autoLives && S.estado.mainId === conta.id) {
      const lista: string[] = []
      for (const item of conta.twitchLives) {
        const login = normalizarLoginTwitch(item)
        if (login && !lista.includes(login)) lista.push(login)
      }
      return lista.slice(0, MAX_LIVES_IO).map((canal) => ({ plataforma: 'twitch' as LivePlatform, canal }))
    }
    const canal = escolherCanalTwitch(S.estado.twitchCanais[conta.id] || [], conta.twitchCanal)
    return canal ? [{ plataforma: 'twitch', canal }] : []
  }
  if (conta.jogoId === 'pokeidle-world') {
    if (!conta.rodando) return []
    if (!(S.estado.autoLives && S.estado.mainWorldId === conta.id && conta.worldLivesOn)) return []
    const vistas: string[] = []
    const lista: LiveDesejada[] = []
    for (const item of conta.worldLives) {
      const ref = normalizarLiveRef(item)
      if (!ref) continue
      const chave = ref.platform + '|' + ref.login
      if (vistas.includes(chave)) continue
      vistas.push(chave)
      lista.push({ plataforma: ref.platform, canal: ref.login })
      if (lista.length >= limiteLivesAtivo()) break
    }
    return lista
  }
  return []
}

function fecharTwitchCanal(chave: string): void {
  const rt = S.twitchViews.get(chave)
  if (!rt) return
  S.twitchViews.delete(chave)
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
  if (S.verLives && !livesDoJogo(S.estado.jogoSelecionado).length) {
    S.verLives = false
    placeViews()
  }
}

// Fecha todos os canais escondidos de uma conta.
export function fecharTwitch(contaId: string): void {
  for (const [chave, rt] of [...S.twitchViews]) {
    if (rt.contaId === contaId) fecharTwitchCanal(chave)
  }
}

export function fecharTodasTwitch(): void {
  for (const chave of [...S.twitchViews.keys()]) fecharTwitchCanal(chave)
}

// As views ficam atras das views do jogo, dentro da area do palco. Se a view
// sumisse da tela, a Twitch pausava o video e os pontos nao contavam.
// Com mais de um canal (modo automatico), as views se dividem em grade.
// Com "ver lives" ligado, as telas dos jogos ficam escondidas e as lives
// aparecem. Ao voltar para os jogos, eles cobrem as lives de novo.
export function posicionarTwitch(): void {
  const todas = [...S.twitchViews.entries()].filter(
    ([, rt]) => !rt.view.webContents.isDestroyed(),
  )
  if (!todas.length) {
    S.liveAtiva = ''
    if (S.verLives) {
      S.verLives = false
      placeViews()
    }
    return
  }
  const selecionadas = todas.filter(([, rt]) => rt.jogoId === S.estado.jogoSelecionado)
  const outras = todas.filter(([, rt]) => rt.jogoId !== S.estado.jogoSelecionado)
  const janelaVisivel = Boolean(S.win && !S.win.isDestroyed() && S.win.isVisible())
  const temJogo = contasVisiveis().length > 0
  const baseOutras = {
    x: S.palco.x + 4,
    y: S.palco.y + 4,
    width: Math.max(1, S.palco.width - 8),
    height: Math.max(1, S.palco.height - 8),
  }
  // Com "Ver lives" desligado a live fica visivel (para o video nao pausar e
  // os pontos contarem) numa view pequena: a superficie de GPU cai muito.
  // O CSS economico (aplicarEcoLive) esconde a interface e para animacoes.
  const rectOculto = { x: S.palco.x + 4, y: S.palco.y + 4, width: 160, height: 90 }
  for (const [, rt] of todas) aplicarEcoLive(rt, deveEcoLive(rt))
  if (!selecionadas.length) {
    S.liveAtiva = ''
    if (S.verLives) {
      S.verLives = false
      placeViews()
      return
    }
    const visivel = Boolean(janelaVisivel && !S.overlayOpen && temJogo)
    for (const [, rt] of outras) {
      rt.view.setBounds(S.verLives ? baseOutras : rectOculto)
      rt.view.setVisible(visivel)
    }
    return
  }
  const chaves = selecionadas.map(([chave]) => chave)
  const calculo = calcularLives(chaves, S.liveAtiva, S.estado.layoutLives, S.palco, 4)
  S.liveAtiva = calculo.ativa
  const visivel = Boolean(janelaVisivel && !S.overlayOpen && (temJogo || S.verLives))
  for (const [chave, rt] of selecionadas) {
    const pos = calculo.posicoes.get(chave)
    if (!pos) {
      rt.view.setVisible(false)
      continue
    }
    if (!S.verLives) {
      rt.view.setBounds(rectOculto)
      rt.view.setVisible(visivel)
      continue
    }
    rt.view.setBounds(pos.rect)
    rt.view.setVisible(visivel && pos.visivel)
  }
  // As lives do outro jogo continuam carregadas no fundo, cobertas pela live
  // selecionada ou pelas telas dos jogos, para o video nao pausar.
  const primeira = selecionadas
    .map(([chave]) => calculo.posicoes.get(chave))
    .find((pos) => pos && pos.visivel)
  const rectOutras = S.verLives ? (primeira ? primeira.rect : baseOutras) : rectOculto
  const outrasVisiveis = Boolean(janelaVisivel && !S.overlayOpen && (temJogo || S.verLives))
  for (const [, rt] of outras) {
    rt.view.setBounds(rectOutras)
    rt.view.setVisible(outrasVisiveis)
  }
  try {
    if (S.win && !S.win.isDestroyed()) {
      for (const [, rt] of outras) S.win.contentView.addChildView(rt.view, 0)
      for (const [, rt] of selecionadas) S.win.contentView.addChildView(rt.view, outras.length)
    }
  } catch {
    // Sem reordenar, as views continuam carregando normalmente.
  }
}

// Kick usa o player Amazon IVS dentro do React. Acha a instancia pelo video e
// pede a menor resolucao da lista, sem abrir menu nem recarregar a pagina.
const FORCAR_QUALIDADE_KICK_SCRIPT = `(() => {
  try {
    if (window.__idleMultiKickQualidade) return;
    window.__idleMultiKickQualidade = true;
    const pegarVideo = () => {
      const escopo = document.querySelector('#video-player video');
      if (escopo) return escopo;
      const todos = [...document.querySelectorAll('video')]
        .filter((v) => v.getClientRects().length && v.clientWidth * v.clientHeight > 1000);
      todos.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight);
      return todos[0] || null;
    };
    const ehIvs = (o) => {
      try { return o && typeof o === 'object' && typeof o.setQuality === 'function' && typeof o.getQualities === 'function'; }
      catch (e) { return false; }
    };
    const ehRuim = (o) => !o || o === window || o === document || (typeof Node !== 'undefined' && o instanceof Node);
    const coletar = (raiz, saida) => {
      if (ehRuim(raiz) || typeof raiz !== 'object') return;
      const vistos = new WeakSet();
      const pilha = [[raiz, 0]];
      let passos = 0;
      while (pilha.length && passos < 40000) {
        passos += 1;
        const [o, d] = pilha.pop();
        if (ehRuim(o) || typeof o !== 'object') continue;
        try { if (vistos.has(o)) continue; vistos.add(o); } catch (e) { continue; }
        if (ehIvs(o)) { if (!saida.includes(o)) saida.push(o); continue; }
        if (d >= 4) continue;
        let chaves = [];
        try { chaves = Object.keys(o); } catch (e) { continue; }
        if (chaves.length > 60) continue;
        for (const k of chaves) {
          if (['return','_owner','child','sibling','alternate','stateNode','ownerDocument','defaultView','parentNode','window','document'].includes(k)) continue;
          let v; try { v = o[k]; } catch (e) { continue; }
          if (v && typeof v === 'object') pilha.push([v, d + 1]);
        }
      }
    };
    const aplicar = () => {
      try {
        if (window.__idleMultiKickTentativas >= 4) {
          window.__idleMultiKickParar = true;
          return;
        }
        if (window.__idleMultiKickBaixaEm && Date.now() - window.__idleMultiKickBaixaEm < 5000) return;
        const video = pegarVideo();
        if (!video) return;
        const fk = Object.keys(video).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
        if (!fk) return;
        let fibra = video[fk];
        let guarda = 0;
        while (fibra && fibra.return && guarda++ < 500) fibra = fibra.return;
        if (!fibra) return;
        const candidatos = [];
        const fila = [fibra];
        let nos = 0;
        while (fila.length && nos < 3000) {
          nos += 1;
          const f = fila.pop();
          if (!f) continue;
          coletar(f.memoizedState, candidatos);
          coletar(f.memoizedProps, candidatos);
          coletar(f.stateNode, candidatos);
          if (f.child) fila.push(f.child);
          if (f.sibling) fila.push(f.sibling);
        }
        for (const player of candidatos) {
          let lista = [];
          try { lista = player.getQualities() || []; } catch (e) { continue; }
          const usaveis = Array.from(lista).filter((q) => q && q.height);
          if (!usaveis.length) continue;
          usaveis.sort((a, b) => a.height - b.height);
          const menor = usaveis[0];
          let atual = null;
          try { atual = player.getQuality ? player.getQuality() : null; } catch (e) {}
          const nome = (q) => (q ? String(q.name || (q.height + 'p')) : '');
          if (atual && nome(atual) === nome(menor)) {
            window.__idleMultiKickTentativas = 4;
            return;
          }
          window.__idleMultiKickTentativas = (window.__idleMultiKickTentativas || 0) + 1;
          window.__idleMultiKickBaixaEm = Date.now();
          try { player.setQuality(menor, true); } catch (e) { try { player.setQuality(menor); } catch (e2) {} }
          return;
        }
      } catch (e) {}
    };
    // Quando a qualidade ja esta na menor (ou apos 4 tentativas), o timer para.
    const timer = setInterval(() => {
      if (window.__idleMultiKickParar) {
        clearInterval(timer);
        return;
      }
      aplicar();
      if (window.__idleMultiKickTentativas >= 4) clearInterval(timer);
    }, 5000);
    setTimeout(aplicar, 1500);
    setTimeout(aplicar, 5000);
  } catch (e) {}
})()`

// Forca a menor qualidade disponivel e o mudo no player das lives.
// Twitch le a qualidade do localStorage antes de criar o player; Kick guarda
// a preferencia em sessionStorage/localStorage e usa o player Amazon IVS.
function prepararLiveWebContents(wc: Electron.WebContents, plataforma: LivePlatform): Promise<void> {
  const scriptInicial =
    plataforma === 'twitch'
      ? `(() => { try {
          localStorage.setItem('video-quality', JSON.stringify({ default: '160p30' }));
          localStorage.setItem('video-quality-highest-available', 'false');
          localStorage.setItem('video-muted', JSON.stringify({ default: true }));
        } catch (e) {} })()`
      : `(() => { try {
          const q = '160';
          for (const s of [localStorage, sessionStorage]) {
            s.setItem('kick_quality', q);
            s.setItem('stream_quality', q);
            s.setItem('video-quality', q);
          }
        } catch (e) {} })()`
  const aplicar = (): void => {
    if (wc.isDestroyed()) return
    const codigo =
      plataforma === 'twitch'
        ? `(() => { try {
            localStorage.setItem('video-quality', JSON.stringify({ default: '160p30' }));
            localStorage.setItem('video-quality-highest-available', 'false');
            localStorage.setItem('video-muted', JSON.stringify({ default: true }));
            document.querySelectorAll('video').forEach((v) => { try { v.muted = true; } catch (e) {} });
          } catch (e) {} })()`
        : `(() => { try {
            const q = '160';
            for (const s of [localStorage, sessionStorage]) {
              s.setItem('kick_quality', q);
              s.setItem('stream_quality', q);
              s.setItem('video-quality', q);
            }
            document.querySelectorAll('video').forEach((v) => { try { v.muted = true; } catch (e) {} });
          } catch (e) {} })()`
    void wc.executeJavaScript(codigo).catch(() => undefined)
    if (plataforma === 'kick') {
      void wc.executeJavaScript(FORCAR_QUALIDADE_KICK_SCRIPT).catch(() => undefined)
    }
  }
  let pronto: Promise<void> = Promise.resolve()
  try {
    if (!wc.debugger.isAttached()) wc.debugger.attach('1.3')
    pronto = wc.debugger
      .sendCommand('Page.enable')
      .then(() =>
        wc.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: scriptInicial }),
      )
      .then(() => undefined)
      .catch(() => undefined)
  } catch {
    // Sem depurador, o ajuste roda depois da carga.
  }
  wc.on('dom-ready', aplicar)
  wc.on('did-finish-load', aplicar)
  wc.on('did-navigate-in-page', aplicar)
  // O depurador so responde depois que a view oculta tem um renderer;
  // about:blank cria o renderer sem abrir a live antes do ajuste inicial.
  try {
    if (!wc.getURL() || wc.getURL() === 'about:blank') {
      void wc.loadURL('about:blank').catch(() => undefined)
    }
  } catch {
    // Sem about:blank, o ajuste roda depois da carga.
  }
  return pronto
}

// Modo economico das lives ocultas: esconde a interface da Twitch/Kick e para
// as animacoes, deixando so o video tocando (mudo, 160p). Vale quando "Ver
// lives" esta desligado ou quando a live e do outro jogo.
const ESTILO_ECO_LIVE =
  'html,body{background:#000!important} *,*::before,*::after{animation:none!important;transition:none!important} body *{visibility:hidden!important} video{visibility:visible!important}'

function deveEcoLive(rt: TwitchRuntime): boolean {
  return !S.verLives || rt.jogoId !== S.estado.jogoSelecionado
}

function aplicarEcoLive(rt: TwitchRuntime, esconder: boolean): void {
  if (rt.eco === esconder) return
  const wc = rt.view.webContents
  if (wc.isDestroyed()) return
  rt.eco = esconder
  const codigo = esconder
    ? `(() => { try { if (document.getElementById('pim-eco-live')) return; const s = document.createElement('style'); s.id = 'pim-eco-live'; s.textContent = ${JSON.stringify(ESTILO_ECO_LIVE)}; (document.head || document.documentElement).appendChild(s); } catch (e) {} })()`
    : `(() => { try { const s = document.getElementById('pim-eco-live'); if (s) s.remove(); } catch (e) {} })()`
  void wc.executeJavaScript(codigo).catch(() => {
    if (rt.eco === esconder) rt.eco = null
  })
}

function anexarTwitchCanal(conta: Conta, desejada: LiveDesejada): void {
  if (!S.win) return
  if (conta.jogoId === 'pokeidle-io' && !twitchPermitido(conta)) return
  if (conta.jogoId !== 'pokeidle-io' && conta.jogoId !== 'pokeidle-world') return
  const chave = chaveTwitch(conta.id, desejada.plataforma, desejada.canal)
  if (S.twitchViews.has(chave)) return
  const peIo = conta.jogoId === 'pokeidle-io'
  const opcoes: Electron.WebPreferences = {
    contextIsolation: true,
    sandbox: true,
    backgroundThrottling: false,
    spellcheck: false,
  }
  // Sessao propria das lives para esta conta do jogo. Nunca usa a sessao padrao.
  opcoes.partition = peIo
    ? particaoTwitch(conta.id)
    : particaoLiveWorld(conta.id, desejada.plataforma)
  if (!peIo) session.fromPartition(opcoes.partition).setUserAgent(chromeUserAgent())
  const view = new WebContentsView({ webPreferences: opcoes })
  const wc = view.webContents
  // Mudo em todos os pontos da carga: Twitch e Kick podem recarregar ou
  // trocar de pagina sozinhos e o audio nao pode voltar.
  const garantirMudo = (): void => {
    if (!wc.isDestroyed()) wc.setAudioMuted(true)
  }
  garantirMudo()
  wc.setZoomFactor(0.5)
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  const preparo = prepararLiveWebContents(wc, desejada.plataforma)
  const rt: TwitchRuntime = {
    view,
    contaId: conta.id,
    jogoId: conta.jogoId,
    plataforma: desejada.plataforma,
    canal: desejada.canal,
    eco: null,
  }
  S.twitchViews.set(chave, rt)
  const url =
    desejada.plataforma === 'kick'
      ? 'https://kick.com/' + desejada.canal
      : 'https://www.twitch.tv/' + desejada.canal
  const recarregar = (): void => {
    if (!S.twitchViews.has(chave)) return
    const atualConta = contaPorId(conta.id)
    if (!atualConta) return
    const ainda = livesDesejadas(atualConta).some(
      (item) => item.plataforma === desejada.plataforma && item.canal === desejada.canal,
    )
    if (!ainda) return
    if (!wc.isDestroyed()) void wc.loadURL(url)
  }
  wc.on('did-start-loading', garantirMudo)
  wc.on('media-started-playing', garantirMudo)
  wc.on('did-finish-load', () => {
    garantirMudo()
    rt.eco = null
    if (wc.getURL().startsWith('about:')) return
    if (S.twitchViews.get(chave) === rt) aplicarEcoLive(rt, deveEcoLive(rt))
    if (peIo) void lerLoginTwitch(conta.id, wc)
  })
  wc.on('did-fail-load', (_event, code, _desc, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return
    setTimeout(recarregar, 15000)
  })
  wc.on('render-process-gone', () => {
    setTimeout(recarregar, 10000)
  })
  S.win.contentView.addChildView(view, 0)
  posicionarTwitch()
  // Espera o ajuste de qualidade/mudo ser instalado antes da pagina carregar.
  void preparo.then(() => {
    if (!wc.isDestroyed()) void wc.loadURL(url)
  })
}

export function syncTwitch(conta: Conta | undefined): void {
  if (!conta) return
  const desejados = livesDesejadas(conta)
  for (const [chave, rt] of [...S.twitchViews]) {
    if (rt.contaId !== conta.id) continue
    const manter = desejados.some(
      (item) => item.plataforma === rt.plataforma && item.canal === rt.canal,
    )
    if (!manter) fecharTwitchCanal(chave)
  }
  for (const item of desejados) anexarTwitchCanal(conta, item)
  posicionarTwitch()
}

// ---------- lives automaticas (auto bonus) ----------
// Como no Poke Idle Manager: a conta principal abre sozinha ate 5 lives
// oficiais ao vivo com pontos. A cada 5 min o app le a lista do jogo de novo
// e troca o que caiu, mantendo as lives que ainda valem.
// No Pokeidle.io a lista vem do painel "Bonus Twitch" do jogo (Twitch).
// No Poke Idle World a lista vem da leitura das lives oficiais do jogo
// (Twitch e Kick), pela sessao salva da conta, como no app antigo.
export function pararTimerAutoLives(): void {
  if (autoLivesTimer) clearInterval(autoLivesTimer)
  autoLivesTimer = null
}

export function iniciarTimerAutoLives(): void {
  if (autoLivesTimer) clearInterval(autoLivesTimer)
  autoLivesTimer = setInterval(() => void aplicarAutoLives(), INTERVALO_AUTO_LIVES_MS)
}

function avisarAutoLives(mensagem: string): void {
  if (S.autoLivesAvisou) return
  S.autoLivesAvisou = true
  avisar(mensagem)
}

export function lerBrutoTokens(contaId: string): string {
  const arquivo = arquivoTokens(contaId)
  if (!arquivo) return ''
  try {
    return fs.readFileSync(arquivo, 'utf8')
  } catch {
    return ''
  }
}

// Grava os tokens renovados no arquivo da conta e na pagina do jogo, para o
// jogo e o app usarem sempre a mesma sessao.
async function gravarTokensRenovados(conta: Conta, tokens: TokensWorld): Promise<void> {
  const arquivo = arquivoTokens(conta.id)
  if (!arquivo) return
  try {
    const bruto = JSON.stringify(tokens)
    fs.mkdirSync(path.dirname(arquivo), { recursive: true })
    fs.writeFileSync(arquivo, bruto, 'utf8')
    const rt = S.runtimes.get(conta.id)
    const wc = rt?.view.webContents
    if (wc && !wc.isDestroyed()) {
      await wc
        .executeJavaScript(`sessionStorage.setItem('${TOKENS_KEY}', ${JSON.stringify(bruto)})`)
        .catch(() => undefined)
    }
    publish()
  } catch {
    // Sem gravar, a renovacao vale so para esta leitura.
  }
}

async function lerParceirosWorld(conta: Conta): Promise<ParceiroLive[]> {
  const tokens = lerTokens(lerBrutoTokens(conta.id))
  const resposta = await buscarParceirosWorld(tokens, (url, init) =>
    net.fetch(url, init as RequestInit),
  )
  if (resposta.tokensNovos) await gravarTokensRenovados(conta, resposta.tokensNovos)
  const list = resposta.partners
  // O jogo poe as 2 lives em destaque no topo da lista de cada plataforma.
  let twitchTop = 0
  let kickTop = 0
  const result: ParceiroLive[] = []
  for (const item of list) {
    const p = item as { platform?: unknown; login?: unknown; displayName?: unknown; live?: unknown; viewers?: unknown; bonusActive?: unknown }
    const platform: LivePlatform = p?.platform === 'kick' ? 'kick' : 'twitch'
    const login = normalizarLoginTwitch(p?.login)
    if (!login) continue
    if (result.some((c) => c.platform === platform && c.login === login)) continue
    const live = Boolean(p?.live)
    const name =
      typeof p?.displayName === 'string' && p.displayName.trim()
        ? p.displayName.trim().slice(0, 80)
        : login
    result.push({
      platform,
      login,
      name,
      live,
      viewers: Number(p?.viewers) || 0,
      bonus: Boolean(p?.bonusActive),
      featured: live && (platform === 'kick' ? kickTop++ < 2 : twitchTop++ < 2),
    })
  }
  return result
}

function aplicarAutoLivesIo(): void {
  const escolhido = contaPrincipalAuto(S.estado.contas, S.estado.mainId, 'pokeidle-io')
  if (!escolhido) {
    avisarAutoLives('Lives automáticas: adicione uma conta do Pokeidle.io para abrir as lives.')
    return
  }
  if (S.estado.mainId !== escolhido) {
    const anterior = S.estado.mainId ? contaPorId(S.estado.mainId) : undefined
    if (anterior && anterior.id !== escolhido && anterior.jogoId === 'pokeidle-io') {
      anterior.twitchOn = false
      anterior.twitchLives = []
      syncTwitch(anterior)
    }
    S.estado.mainId = escolhido
    agendarSalvar()
  }
  const main = contaPorId(escolhido)
  if (!main || main.jogoId !== 'pokeidle-io') return
  const canais = S.estado.twitchCanais[main.id] || []
  if (!canais.length) {
    avisarAutoLives(
      'Lives automáticas: abra o painel "Bônus Twitch" no jogo da conta principal para o app ler os canais oficiais.',
    )
    return
  }
  S.autoLivesAvisou = false
  if (!loginTwitchDa(main)) {
    if (!S.autoLivesAvisouLogin) {
      S.autoLivesAvisouLogin = true
      avisar(`Lives automáticas: entre na Twitch na conta ${rotuloPublico(main)} para assistir às lives.`)
    }
    return
  }
  S.autoLivesAvisouLogin = false
  const melhores = escolherCanaisAuto(main.twitchLives, canais, MAX_LIVES_IO)
  if (!melhores.length) {
    // Sem live oficial ao vivo com pontos agora: mantem o que esta aberto.
    syncTwitch(main)
    return
  }
  const iguais =
    melhores.length === main.twitchLives.length &&
    melhores.every((canal) => main.twitchLives.includes(canal))
  if (!iguais || !main.twitchOn) {
    main.twitchLives = melhores
    main.twitchOn = true
    salvarEstado()
    syncTwitch(main)
    publish()
  } else {
    syncTwitch(main)
  }
}

function avisarAutoLivesWorld(motivo: string, mensagem: string): void {
  if (S.autoLivesMotivoWorld === motivo) return
  S.autoLivesMotivoWorld = motivo
  avisar(mensagem)
}

async function aplicarAutoLivesWorld(): Promise<void> {
  const escolhido = contaPrincipalAuto(S.estado.contas, S.estado.mainWorldId, 'pokeidle-world')
  if (!escolhido) {
    avisarAutoLivesWorld(
      'sem-conta',
      'Lives automáticas: adicione uma conta do Poke Idle World para abrir as lives.',
    )
    return
  }
  if (S.estado.mainWorldId !== escolhido) {
    const anterior = S.estado.mainWorldId ? contaPorId(S.estado.mainWorldId) : undefined
    if (anterior && anterior.id !== escolhido && anterior.jogoId === 'pokeidle-world') {
      anterior.worldLivesOn = false
      anterior.worldLives = []
      syncTwitch(anterior)
    }
    S.estado.mainWorldId = escolhido
    agendarSalvar()
  }
  const main = contaPorId(escolhido)
  if (!main || main.jogoId !== 'pokeidle-world') return
  await carregarParceirosSite()
  let parceiros: ParceiroLive[]
  try {
    parceiros = await lerParceirosWorld(main)
  } catch (erro) {
    const motivo = erro instanceof ErroWorld ? erro.motivo : 'servidor'
    if (motivo === 'sem-login') {
      avisarAutoLivesWorld(
        'sem-login',
        `Lives automáticas: entre no jogo na conta ${rotuloPublico(main)} do Poke Idle World para o app ler as lives oficiais.`,
      )
    } else if (motivo === 'sessao-expirada') {
      avisarAutoLivesWorld(
        'sessao-expirada',
        `Lives automáticas: a sessão do Poke Idle World na conta ${rotuloPublico(main)} expirou. Entre no jogo de novo.`,
      )
    } else if (motivo === 'rede') {
      avisarAutoLivesWorld(
        'rede',
        `Lives automáticas: sem conexão para ler as lives do Poke Idle World na conta ${rotuloPublico(main)}. Vou tentar de novo.`,
      )
    } else {
      const status = erro instanceof ErroWorld && erro.status ? ` (HTTP ${erro.status})` : ''
      avisarAutoLivesWorld(
        'servidor' + status,
        `Lives automáticas: o servidor do Poke Idle World não respondeu certo na conta ${rotuloPublico(main)}${status}. Vou tentar de novo.`,
      )
    }
    return
  }
  // O estado pode mudar enquanto a leitura acontecia.
  if (!S.estado.autoLives || S.estado.mainWorldId !== main.id) return
  S.autoLivesMotivoWorld = ''
  const pool = rankedPlatform(parceiros, S.APP_PARTNERS)
  if (!pool.length) {
    // Sem nenhuma live valida agora: mantem o que esta aberto.
    syncTwitch(main)
    return
  }
  const melhores = escolherLives(main.worldLives, pool, S.APP_PARTNERS, limiteLivesAtivo())
  const iguais =
    melhores.length === main.worldLives.length &&
    melhores.every((ref) =>
      main.worldLives.some((old) => old.platform === ref.platform && old.login === ref.login),
    )
  if (!iguais || !main.worldLivesOn) {
    main.worldLives = melhores
    main.worldLivesOn = true
    salvarEstado()
    syncTwitch(main)
    publish()
  } else {
    syncTwitch(main)
  }
}

export async function aplicarAutoLives(): Promise<void> {
  if (!S.estado.autoLives || autoLivesBusy) return
  autoLivesBusy = true
  try {
    aplicarAutoLivesIo()
    await aplicarAutoLivesWorld()
    if (S.estado.autoLives) void aplicarCastWorld()
  } finally {
    autoLivesBusy = false
  }
}

const LEITOR_LOGIN_TWITCH = String.raw`
(async () => {
  try {
    const r = await fetch('https://gql.twitch.tv/gql', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Client-ID': 'kimne78kx3ncx6brgo4mv6wki5h1ko',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: '{currentUser{login}}' }),
    })
    if (r.ok) {
      const d = await r.json()
      const login = d && d.data && d.data.currentUser && d.data.currentUser.login
      return JSON.stringify({ ok: true, login: login ? String(login) : null })
    }
  } catch (e) {}
  try {
    const b = document.querySelector('[data-a-target="user-menu-toggle"]')
    const aria = (b && b.getAttribute('aria-label')) || ''
    const m = aria.match(/(?:of|de)\s+([A-Za-z0-9_]+)/i)
    return JSON.stringify({ ok: true, login: m ? m[1] : null })
  } catch (e) {}
  return JSON.stringify({ ok: false, login: null })
})()
`

async function lerLoginTwitch(contaId: string, wc: Electron.WebContents): Promise<void> {
  const conta = contaPorId(contaId)
  if (!conta || wc.isDestroyed()) return
  let bruto: unknown = null
  try {
    bruto = await wc.executeJavaScript(LEITOR_LOGIN_TWITCH)
  } catch {
    // Pagina em transicao: mantem o estado atual.
    return
  }
  let resposta: { ok?: boolean; login?: unknown } | null = null
  try {
    resposta = typeof bruto === 'string' ? JSON.parse(bruto) : null
  } catch {
    resposta = null
  }
  // Nao conseguiu ler a pagina: nao muda o estado salvo.
  if (!resposta || resposta.ok !== true) return
  const login = normalizarLoginTwitch(resposta.login) || null
  if (conta.twitchLogin === login) return
  conta.twitchLogin = login
  salvarEstado()
  // Sem login, o canal escondido fecha. Com login, so abre se o usuario permitiu.
  syncTwitch(conta)
  checarTwitch()
  publish()
}

// Janela de login da Twitch por conta, na mesma sessao do jogo da conta.
export function abrirLoginTwitch(id: string): void {
  const conta = contaPorId(id)
  if (!conta || !S.win || S.win.isDestroyed()) return
  const opcoes: Electron.WebPreferences = {
    contextIsolation: true,
    sandbox: true,
    partition: particaoTwitch(conta.id),
  }
  const loginWin = new BrowserWindow({
    width: 1020,
    height: 780,
    title: 'Entrar na Twitch - ' + rotuloPublico(conta),
    backgroundColor: '#0a0d10',
    parent: S.win,
    webPreferences: opcoes,
  })
  loginWin.removeMenu()
  loginWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  S.twitchLoginWins.add(loginWin)
  const timer = setInterval(() => {
    if (loginWin.isDestroyed()) return
    void lerLoginTwitch(id, loginWin.webContents)
  }, 3000)
  loginWin.on('closed', () => {
    S.twitchLoginWins.delete(loginWin)
    clearInterval(timer)
    syncTwitch(contaPorId(id))
    publish()
  })
  void loginWin.loadURL('https://www.twitch.tv/login')
}

// Janela de login da Twitch ou da Kick para as lives do Poke Idle World.
// A sessao fica no computador, separada por conta e por plataforma.
export function abrirLoginLiveWorld(id: string, plataforma: string): void {
  const conta = contaPorId(id)
  if (!conta || conta.jogoId !== 'pokeidle-world' || !S.win || S.win.isDestroyed()) return
  const plat: LivePlatform = plataforma === 'kick' ? 'kick' : 'twitch'
  const partition = particaoLiveWorld(conta.id, plat)
  session.fromPartition(partition).setUserAgent(chromeUserAgent())
  const loginWin = new BrowserWindow({
    width: 1020,
    height: 780,
    title: (plat === 'kick' ? 'Entrar na Kick - ' : 'Entrar na Twitch - ') + rotuloPublico(conta),
    backgroundColor: '#0a0d10',
    parent: S.win,
    webPreferences: { partition, contextIsolation: true, sandbox: true },
  })
  loginWin.removeMenu()
  loginWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  S.liveLoginWins.add(loginWin)
  const timer = setInterval(() => {
    if (!loginWin.isDestroyed()) void verificarLoginsWorld(conta.id)
  }, 2500)
  loginWin.on('closed', () => {
    clearInterval(timer)
    S.liveLoginWins.delete(loginWin)
    void verificarLoginsWorld(conta.id).finally(() => {
      if (S.estado.autoLives) void aplicarAutoLives()
    })
  })
  void verificarLoginsWorld(conta.id)
  void loginWin.loadURL(plat === 'kick' ? 'https://kick.com/' : 'https://www.twitch.tv/login')
}

// Avisa quando a mesma Twitch aparece em mais de uma conta do jogo e quando a
// Twitch conectada e diferente da vinculada no jogo.
export function checarTwitch(): void {
  const ativos = new Set<string>()
  for (const conflito of conflitosTwitch(listaLoginsTwitch())) {
    const chave = 'conflito:' + conflito.login
    ativos.add(chave)
    if (S.avisosTwitch.has(chave)) continue
    S.avisosTwitch.add(chave)
    avisar(
      `Twitch "${conflito.login}" está em ${conflito.rotulos.join(' e ')}. Cada Twitch só pode ficar vinculada a uma conta do jogo.`,
    )
  }
  for (const conta of S.estado.contas) {
    const noJogo = normalizarLoginTwitch(S.estado.huds[conta.id]?.twitch?.login)
    const naSessao = normalizarLoginTwitch(conta.twitchLogin)
    if (!noJogo || !naSessao || noJogo === naSessao) continue
    const chave = `diferente:${conta.id}:${naSessao}:${noJogo}`
    ativos.add(chave)
    if (S.avisosTwitch.has(chave)) continue
    S.avisosTwitch.add(chave)
    avisar(
      `${rotuloPublico(conta)}: a Twitch conectada (${naSessao}) é diferente da vinculada no jogo (${noJogo}).`,
    )
  }
  for (const chave of [...S.avisosTwitch]) {
    if (!ativos.has(chave)) S.avisosTwitch.delete(chave)
  }
}

export function atualizarTwitch(conta: Conta, hud: HudJogo): void {
  const tw = hud.twitch
  let mudou = false
  if (tw) {
    if (Array.isArray(tw.canais) && tw.canais.length) {
      const antes = JSON.stringify(S.estado.twitchCanais[conta.id] || [])
      if (JSON.stringify(tw.canais) !== antes) {
        S.estado.twitchCanais[conta.id] = tw.canais
        agendarSalvar()
        mudou = true
      }
    }
  }
  syncTwitch(conta)
  checarTwitch()
  if (S.estado.autoLives && (mudou || S.estado.mainId === conta.id)) aplicarAutoLives()
}



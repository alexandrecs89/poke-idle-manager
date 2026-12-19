import {
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  WebContentsView,
  dialog,
  ipcMain,
  nativeImage,
  net,
  powerSaveBlocker,
  screen,
  session,
  shell,
} from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  listarJogos,
  obterJogo,
  type AdaptadorJogo,
  type CanalTwitch,
  type HudJogo,
  type JogoResumo,
} from './jogos'
import {
  adicionarAmostra,
  csvHistorico,
  lerHistorico,
  podarHistorico,
  validarBackup,
  type PontoHistorico,
} from './historico'
import {
  accessTokenDe,
  buscarParceirosWorld,
  refreshTokenDe,
  ErroWorld,
  lerTokens,
  tokenExpirado,
  type TokensWorld,
} from './jogos/pokeidle-world/sessao'
import {
  normalizarParceiros,
  PARCEIROS_PADRAO,
  paisesDoParceiro,
  type ParceiroSite,
} from './parceiros'
import { normalizarBoosts, type BoostInfo } from './boosts'
import {
  ALERTAS_PADRAO,
  avaliarAlertas,
  estadoAlertasInicial,
  normalizarAlertas,
  type AlertasConfig,
  type ChaveAlerta,
  type EstadoAlertas,
} from './alertas'
import { calcularLives, type LayoutLives } from './livesLayout'
import {
  conflitosTwitch,
  contaPrincipalAuto,
  escolherCanaisAuto,
  escolherCanalTwitch,
  escolherLives,
  normalizarLiveRef,
  normalizarLoginTwitch,
  particaoTwitch,
  podeAssistirTwitch,
  rankedPlatform,
  type LivePlatform,
  type LiveRef,
  type ParceiroLive,
} from './twitch'

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

type LayoutMode = 'grade' | 'destaque' | 'unica'
type PainelPos = 'esquerda' | 'direita' | 'superior' | 'inferior'
type Status = 'carregando' | 'ok' | 'login' | 'offline' | 'travada' | 'parada'

interface Conta {
  id: string
  jogoId: string
  rotulo: string
  nomeAuto: boolean
  rodando: boolean
  mudo: boolean
  zoom: number
  // Nome da sessao do Electron. 'default' usa a sessao original do app.
  sessao: string
  // Twitch: assistir escondido ao canal oficial e detectar conflito de login.
  twitchOn: boolean
  twitchCanal: string
  twitchLogin: string | null
  // Canais abertos pelo modo automatico (so na conta principal).
  twitchLives: string[]
  // Poke Idle World: lives oficiais (Twitch/Kick) abertas pelo modo automatico.
  worldLives: LiveRef[]
  worldLivesOn: boolean
}

interface JanelaSalva {
  maximizada: boolean
  bounds?: Rect
}

interface EstadoSalvo {
  contas: Conta[]
  huds: Record<string, HudJogo>
  layout: LayoutMode
  layoutLives: LayoutLives
  painelPos: PainelPos
  compacto: boolean
  menuMinimizado: boolean
  ativoId: string | null
  jogoSelecionado: string | null
  alertas: AlertasConfig
  manterAtivo: boolean
  twitchCanais: Record<string, CanalTwitch[]>
  autoLives: boolean
  mainId: string | null
  mainWorldId: string | null
  janela: JanelaSalva
}

interface SessaoWs {
  inicio: number | null
  ouro: number
  xpTreinador: number
  abates: number
  capturas: number
}

interface Runtime {
  view: WebContentsView
  status: Status
  retries: number
  timer: NodeJS.Timeout | null
  lendo: boolean
  sessaoWs: SessaoWs
  boosts: BoostInfo[]
  boostsEm: number | null
  alertaEstado: EstadoAlertas
  restaurando: boolean
  restauracaoTimer: NodeJS.Timeout | null
}

interface TwitchRuntime {
  view: WebContentsView
  contaId: string
  plataforma: LivePlatform
  canal: string
}

const INTERVALO_LEITURA_MS = 2000
const INTERVALO_AUTO_LIVES_MS = 5 * 60_000
const MAX_CONTAS = 4
const MAX_LIVES = 5
const GAP = 6
const ARQUIVO_ESTADO = 'estado.json'
const ARQUIVO_HISTORICO = 'historico.json'
const DADOS_URL = process.env.PIM_DADOS_URL || 'https://pokeidlemanager.com/dados.json'

const isSmokeLeitor = process.argv.includes('--smoke-leitor')
// O canal escondido da Twitch so ganha pontos com o video rodando.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

let estadoNovo = false
let estado: EstadoSalvo = estadoPadrao()
let win: BrowserWindow | null = null
let janelaPronta = false
let tray: Tray | null = null
let palco: Rect = { x: 380, y: 0, width: 1020, height: 700 }
const runtimes = new Map<string, Runtime>()
const twitchViews = new Map<string, TwitchRuntime>()
const loginsWorld = new Map<string, { twitch: boolean; kick: boolean }>()
const twitchLoginWins = new Set<BrowserWindow>()
const liveLoginWins = new Set<BrowserWindow>()
const avisosTwitch = new Set<string>()
let leituraTimer: NodeJS.Timeout | null = null
let loginsWorldTimer: NodeJS.Timeout | null = null
let salvarTimer: NodeJS.Timeout | null = null
let publishTimer: NodeJS.Timeout | null = null
let keepAwakeId: number | null = null
let quitting = false
let hudSujo = false
// Mostra as lives abertas no palco, escondendo as telas dos jogos.
// As views das lives ficam sempre no fundo: quando os jogos aparecem,
// eles cobrem as lives e os pontos continuam contando.
let verLives = false
// Chave da live escolhida no menu lateral para destaque ou tela unica.
let liveAtiva = ''

if (isSmokeLeitor && process.env.PIM_TESTE_DIR) {
  app.setPath('userData', path.resolve(process.env.PIM_TESTE_DIR))
}

const temTrava = isSmokeLeitor || app.requestSingleInstanceLock()
if (!temTrava) {
  app.quit()
} else {
  app.on('second-instance', () => mostrarJanela())
}

function jogoDe(id: string | null): AdaptadorJogo | null {
  if (!id) return null
  return obterJogo(id) || null
}

function estadoPadrao(): EstadoSalvo {
  return {
    contas: [],
    huds: {},
    layout: 'grade',
    layoutLives: 'mosaico',
    painelPos: 'esquerda',
    compacto: false,
    menuMinimizado: false,
    ativoId: null,
    jogoSelecionado: null,
    alertas: { ...ALERTAS_PADRAO },
    manterAtivo: true,
    twitchCanais: {},
    autoLives: false,
    mainId: null,
    mainWorldId: null,
    janela: { maximizada: true },
  }
}

function arquivoEstado(): string {
  return path.join(app.getPath('userData'), ARQUIVO_ESTADO)
}

function numeroSeguro(valor: unknown): number {
  const n = Number(valor)
  return Number.isFinite(n) ? n : 0
}

function textoLimitado(valor: unknown, max: number): string {
  return String(valor == null ? '' : valor).trim().slice(0, max)
}

function normalizarBoundsJanela(valor: unknown): Rect | undefined {
  if (!valor || typeof valor !== 'object') return undefined
  const b = valor as Partial<Rect>
  const x = Number(b.x)
  const y = Number(b.y)
  const width = Number(b.width)
  const height = Number(b.height)
  if (![x, y, width, height].every((n) => Number.isFinite(n))) return undefined
  if (width < 960 || height < 600 || width > 20000 || height > 20000) return undefined
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }
}

function boundsDaJanelaVisiveis(bounds: Rect | undefined): Rect | undefined {
  if (!bounds) return undefined
  try {
    const visivel = screen.getAllDisplays().some(({ workArea }) => {
      return (
        bounds.x < workArea.x + workArea.width - 80 &&
        bounds.x + bounds.width > workArea.x + 80 &&
        bounds.y < workArea.y + workArea.height - 40 &&
        bounds.y + bounds.height > workArea.y + 40
      )
    })
    return visivel ? bounds : undefined
  } catch {
    return bounds
  }
}

function carregarEstado(): void {
  estadoNovo = false
  let bruto = ''
  try {
    bruto = fs.readFileSync(arquivoEstado(), 'utf8')
  } catch {
    estadoNovo = true
    estado = estadoPadrao()
    return
  }
  try {
    const dados = JSON.parse(bruto) as Partial<EstadoSalvo>
    const jogos = new Set(listarJogos().map((j) => j.id))
    const contas: Conta[] = []
    for (const item of Array.isArray(dados.contas) ? dados.contas : []) {
      if (!item || typeof item !== 'object') continue
      const jogoId = textoLimitado((item as Conta).jogoId, 60)
      if (!jogos.has(jogoId)) continue
      const idBruto = textoLimitado((item as Conta).id, 40)
      const id = /^[A-Za-z0-9_-]{1,40}$/.test(idBruto) ? idBruto : randomUUID().slice(0, 8)
      const zoom = Number((item as Conta).zoom)
      contas.push({
        id,
        jogoId,
        rotulo: textoLimitado((item as Conta).rotulo, 40) || 'Conta',
        nomeAuto: Boolean((item as Conta).nomeAuto),
        rodando: (item as Conta).rodando !== false,
        mudo: Boolean((item as Conta).mudo),
        zoom: Number.isFinite(zoom) ? Math.max(0.5, Math.min(2, zoom)) : 1,
        sessao: textoLimitado((item as Conta).sessao, 80) || 'persist:idle-multi-' + id,
        twitchOn: Boolean((item as Conta).twitchOn),
        twitchCanal: normalizarLoginTwitch((item as Conta).twitchCanal),
        twitchLogin: normalizarLoginTwitch((item as Conta).twitchLogin) || null,
        twitchLives: Array.isArray((item as Conta).twitchLives)
          ? Array.from(
              new Set(
                ((item as Conta).twitchLives as unknown[])
                  .map((login) => normalizarLoginTwitch(login))
                  .filter(Boolean),
              ),
            ).slice(0, MAX_LIVES)
          : [],
        worldLives: Array.isArray((item as Conta).worldLives)
          ? ((item as Conta).worldLives as unknown[])
              .map((ref) => normalizarLiveRef(ref))
              .filter((ref): ref is LiveRef => ref !== null)
              .filter(
                (ref, i, arr) =>
                  arr.findIndex((o) => o.platform === ref.platform && o.login === ref.login) === i,
              )
              .slice(0, MAX_LIVES)
          : [],
        worldLivesOn: Boolean((item as Conta).worldLivesOn),
      })
      if (contas.length >= MAX_CONTAS * Math.max(1, jogos.size)) break
    }
    const layout: LayoutMode =
      dados.layout === 'destaque' || dados.layout === 'unica' ? dados.layout : 'grade'
    const painelPos: PainelPos =
      dados.painelPos === 'direita' ||
      dados.painelPos === 'superior' ||
      dados.painelPos === 'inferior'
        ? dados.painelPos
        : 'esquerda'
    const compacto = dados.compacto === true
    const layoutLives: LayoutLives =
      dados.layoutLives === 'destaque' || dados.layoutLives === 'unica'
        ? dados.layoutLives
        : 'mosaico'
    const menuMinimizado = dados.menuMinimizado === true
    const janelaDados =
      dados.janela && typeof dados.janela === 'object' ? (dados.janela as Partial<JanelaSalva>) : null
    const janelaBounds = normalizarBoundsJanela(janelaDados?.bounds)
    const janela: JanelaSalva = {
      maximizada: janelaDados ? janelaDados.maximizada !== false : true,
      ...(janelaBounds ? { bounds: janelaBounds } : {}),
    }
    const alertas = normalizarAlertas(dados.alertas)
    const jogoSelecionado =
      typeof dados.jogoSelecionado === 'string' && jogos.has(dados.jogoSelecionado)
        ? dados.jogoSelecionado
        : (listarJogos()[0]?.id ?? null)
    const canaisTwitch: Record<string, CanalTwitch[]> = {}
    const canaisBrutos =
      dados.twitchCanais && typeof dados.twitchCanais === 'object' ? dados.twitchCanais : {}
    for (const [chave, lista] of Object.entries(canaisBrutos)) {
      if (!Array.isArray(lista)) continue
      const limpos: CanalTwitch[] = []
      for (const item of lista) {
        if (!item || typeof item !== 'object') continue
        const login = normalizarLoginTwitch((item as CanalTwitch).login)
        if (!login || limpos.some((c) => c.login === login)) continue
        limpos.push({
          login,
          nome: textoLimitado((item as CanalTwitch).nome, 80) || login,
          aoVivo: Boolean((item as CanalTwitch).aoVivo),
          pontosAtivos: Boolean((item as CanalTwitch).pontosAtivos),
        })
      }
      if (limpos.length) canaisTwitch[textoLimitado(chave, 40)] = limpos.slice(0, 100)
    }
    estado = {
      contas,
      huds: dados.huds && typeof dados.huds === 'object' ? dados.huds : {},
      layout,
      layoutLives,
      painelPos,
      compacto,
      menuMinimizado,
      ativoId: typeof dados.ativoId === 'string' ? dados.ativoId : null,
      jogoSelecionado,
      alertas,
      manterAtivo: dados.manterAtivo !== false,
      twitchCanais: canaisTwitch,
      autoLives: dados.autoLives === true,
      mainId: null,
      mainWorldId: null,
      janela,
    }
    const mainBruto = dados.mainId
    if (
      typeof mainBruto === 'string' &&
      estado.contas.some((c) => c.id === mainBruto && c.jogoId === 'pokeidle-io')
    ) {
      estado.mainId = mainBruto
    }
    const mainWorldBruto = dados.mainWorldId
    if (
      typeof mainWorldBruto === 'string' &&
      estado.contas.some((c) => c.id === mainWorldBruto && c.jogoId === 'pokeidle-world')
    ) {
      estado.mainWorldId = mainWorldBruto
    }
    if (estado.autoLives) {
      estado.mainId = contaPrincipalAuto(estado.contas, estado.mainId, 'pokeidle-io')
      estado.mainWorldId = contaPrincipalAuto(estado.contas, estado.mainWorldId, 'pokeidle-world')
    }
    if (estado.ativoId && !estado.contas.some((c) => c.id === estado.ativoId)) {
      estado.ativoId = null
    }
  } catch {
    estadoNovo = true
    estado = estadoPadrao()
  }
  if (!estado.contas.length && estadoNovo) contaInicial()
}

function contaInicial(): void {
  const jogoId = estado.jogoSelecionado || listarJogos()[0]?.id
  if (!jogoId) return
  const id = randomUUID().slice(0, 8)
  estado.contas.push({
    id,
    jogoId,
    rotulo: 'Conta 1',
    nomeAuto: true,
    rodando: true,
    mudo: false,
    zoom: 1,
    // Mantem a sessao original do app: o login ja feito continua valendo.
    sessao: 'default',
    twitchOn: false,
    twitchCanal: '',
    twitchLogin: null,
    twitchLives: [],
    worldLives: [],
    worldLivesOn: false,
  })
  estado.ativoId = id
  estado.jogoSelecionado = jogoId
}

function atualizarJanelaNoEstado(): void {
  if (!janelaPronta || !win || win.isDestroyed() || win.isMinimized()) return
  const normal = normalizarBoundsJanela(win.getNormalBounds())
  estado.janela = normal
    ? { maximizada: win.isMaximized(), bounds: normal }
    : { maximizada: win.isMaximized() }
}

function salvarEstado(): void {
  atualizarJanelaNoEstado()
  try {
    fs.writeFileSync(arquivoEstado(), JSON.stringify(estado, null, 2), 'utf8')
    hudSujo = false
  } catch {
    // Sem arquivo de estado o app segue com os dados em memoria.
  }
}

function agendarSalvar(): void {
  if (salvarTimer) return
  salvarTimer = setTimeout(() => {
    salvarTimer = null
    salvarEstado()
  }, 400)
}

// ---------- historico de 24 h ----------

let historico: PontoHistorico[] = []

function arquivoHistorico(): string {
  return path.join(app.getPath('userData'), ARQUIVO_HISTORICO)
}

function carregarHistorico(): void {
  try {
    historico = lerHistorico(JSON.parse(fs.readFileSync(arquivoHistorico(), 'utf8')))
  } catch {
    historico = []
  }
}

function salvarHistorico(): void {
  try {
    fs.writeFileSync(arquivoHistorico(), JSON.stringify(historico), 'utf8')
  } catch {
    // Sem arquivo o historico vale so nesta sessao.
  }
}

function historicoRecente(): PontoHistorico[] {
  return podarHistorico(historico, Date.now())
}

function valorOuNulo(valor: unknown): number | null {
  if (valor === null || valor === undefined) return null
  const n = Number(valor)
  return Number.isFinite(n) ? n : null
}

function tirarAmostra(): void {
  const amostras = estado.contas.map((conta) => {
    const hud = estado.huds[conta.id]
    const emJogo = Boolean(hud && hud.ok && hud.tela === 'jogo')
    return {
      id: conta.id,
      xpPerHour: emJogo ? valorOuNulo(hud.porHora?.xp) : null,
      goldPerHour: emJogo ? valorOuNulo(hud.porHora?.ouro) : null,
    }
  })
  historico = adicionarAmostra(historico, amostras, Date.now())
  salvarHistorico()
  if (win && !win.isDestroyed()) win.webContents.send('historico:atualizado', historicoRecente())
}

// Tira do historico os pontos de contas que ja nao existem.
function limparHistoricoDeContas(): void {
  const ids = new Set(estado.contas.map((c) => c.id))
  const antes = historico.length
  historico = historico.filter((p) => ids.has(p.id))
  if (historico.length !== antes) salvarHistorico()
}

function nomesDasContas(): Record<string, string> {
  const nomes: Record<string, string> = {}
  for (const conta of estado.contas) nomes[conta.id] = conta.rotulo
  return nomes
}

function exportarBackup(): { ok: boolean; file?: string; erro?: string } {
  if (!win || win.isDestroyed()) return { ok: false }
  const resultado = dialog.showSaveDialogSync(win, {
    defaultPath: 'idle-multi-backup.json',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (!resultado) return { ok: false }
  try {
    const dados = {
      app: 'idle-multi',
      versao: 1,
      contas: estado.contas,
      layout: estado.layout,
      layoutLives: estado.layoutLives,
      painelPos: estado.painelPos,
      compacto: estado.compacto,
      menuMinimizado: estado.menuMinimizado,
      ativoId: estado.ativoId,
      jogoSelecionado: estado.jogoSelecionado,
      alertas: estado.alertas,
      manterAtivo: estado.manterAtivo,
      twitchCanais: estado.twitchCanais,
      autoLives: estado.autoLives,
      mainId: estado.mainId,
      mainWorldId: estado.mainWorldId,
    }
    fs.writeFileSync(resultado, JSON.stringify(dados, null, 2), 'utf8')
    return { ok: true, file: resultado }
  } catch (erro) {
    return { ok: false, erro: String(erro) }
  }
}

// Troca o estado pelo backup. Fecha as views e abre as contas do backup.
function importarBackup(): { ok: boolean; erro?: string } {
  if (!win || win.isDestroyed()) return { ok: false }
  const resultado = dialog.showOpenDialogSync(win, {
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (!resultado || !resultado.length) return { ok: false }
  let bruto = ''
  try {
    bruto = fs.readFileSync(resultado[0], 'utf8')
  } catch (erro) {
    return { ok: false, erro: String(erro) }
  }
  const jogos = listarJogos().map((j) => j.id)
  const conferido = validarBackup(bruto, jogos, MAX_CONTAS)
  if (!conferido.ok) return { ok: false, erro: conferido.erro }
  try {
    fs.writeFileSync(arquivoEstado(), JSON.stringify(conferido.dados, null, 2), 'utf8')
  } catch (erro) {
    return { ok: false, erro: String(erro) }
  }
  pararTimerAutoLives()
  for (const id of [...runtimes.keys()]) fecharConta(id)
  fecharTodasTwitch()
  for (const janela of [...twitchLoginWins]) {
    if (!janela.isDestroyed()) janela.destroy()
  }
  twitchLoginWins.clear()
  for (const janela of [...liveLoginWins]) {
    if (!janela.isDestroyed()) janela.destroy()
  }
  liveLoginWins.clear()
  avisosTwitch.clear()
  loginsWorld.clear()
  carregarEstado()
  limparTokensOrfaos()
  if (!estado.jogoSelecionado) estado.jogoSelecionado = listarJogos()[0]?.id ?? null
  if (!estado.contas.some((c) => c.id === estado.ativoId)) {
    estado.ativoId = estado.contas[0]?.id ?? null
  }
  salvarEstado()
  limparHistoricoDeContas()
  for (const conta of estado.contas) {
    if (conta.rodando) anexarConta(conta)
  }
  placeViews()
  if (estado.autoLives) {
    iniciarTimerAutoLives()
    aplicarAutoLives()
  }
  void verificarLoginsWorld()
  publish()
  return { ok: true }
}

function resumoDe(jogo: AdaptadorJogo): JogoResumo {
  return { id: jogo.id, nome: jogo.nome, urlJogo: jogo.urlJogo, host: jogo.host }
}

function contaPorId(id: string): Conta | undefined {
  return estado.contas.find((c) => c.id === id)
}

function contasDoJogo(jogoId: string): Conta[] {
  return estado.contas.filter((c) => c.jogoId === jogoId)
}

function sessaoInfoConta(conta: Conta): {
  estado: 'ativa' | 'expirada' | 'sem-login' | 'desconhecida'
} {
  if (!conta.rodando) return { estado: 'desconhecida' }
  const hud = estado.huds[conta.id]
  if (hud?.tela === 'login') {
    if (conta.jogoId === 'pokeidle-world') {
      const tokens = lerTokens(lerBrutoTokens(conta.id))
      if (accessTokenDe(tokens) || refreshTokenDe(tokens)) return { estado: 'expirada' }
    }
    return { estado: 'sem-login' }
  }
  if (hud?.tela === 'jogo') return { estado: 'ativa' }
  if (conta.jogoId === 'pokeidle-world') {
    const tokens = lerTokens(lerBrutoTokens(conta.id))
    const access = accessTokenDe(tokens)
    if (!access && !refreshTokenDe(tokens)) return { estado: 'sem-login' }
    if (access && tokenExpirado(access)) return { estado: 'expirada' }
  }
  return { estado: 'desconhecida' }
}

function loginsDaConta(contaId: string): { twitch: boolean; kick: boolean } {
  return loginsWorld.get(contaId) || { twitch: false, kick: false }
}

function chaveLiveAtual(): string {
  const chaves = [...twitchViews.keys()]
  if (liveAtiva && chaves.includes(liveAtiva)) return liveAtiva
  return chaves[0] || ''
}

function listaLivesAbertas(): Array<Record<string, unknown>> {
  const ativa = chaveLiveAtual()
  return [...twitchViews.entries()].map(([id, rt]) => {
    const conta = contaPorId(rt.contaId)
    return {
      id,
      plataforma: rt.plataforma,
      canal: rt.canal,
      contaId: rt.contaId,
      conta: conta?.rotulo || 'Conta',
      ativa: id === ativa,
    }
  })
}

function snapshot(): Record<string, unknown> {
  const jogos = listarJogos()
  return {
    jogos: [...jogos],
    jogoSelecionado: estado.jogoSelecionado,
    contas: estado.contas.map((conta) => {
      const rt = runtimes.get(conta.id)
      return {
        ...conta,
        status: rt?.status ?? 'parada',
        hud: estado.huds[conta.id] ?? null,
        sessaoInfo: sessaoInfoConta(conta),
        loginsWorld: loginsDaConta(conta.id),
        boosts: rt?.boosts ?? [],
        boostsVistos: Boolean(rt?.boostsEm),
      }
    }),
    layout: estado.layout,
    layoutLives: estado.layoutLives,
    painelPos: estado.painelPos,
    compacto: estado.compacto,
    menuMinimizado: estado.menuMinimizado,
    ativoId: estado.ativoId,
    alertas: estado.alertas,
    manterAtivo: estado.manterAtivo,
    twitchCanais: estado.twitchCanais,
    twitchConflitos: conflitosTwitch(listaLoginsTwitch()),
    autoLives: estado.autoLives,
    mainId: estado.mainId,
    mainWorldId: estado.mainWorldId,
    livesAbertas: twitchViews.size,
    lives: listaLivesAbertas(),
    vendoLives: verLives && twitchViews.size > 0,
    parceiros: parceirosSite,
    max: MAX_CONTAS,
  }
}

function loginTwitchDa(conta: Conta): string | null {
  return (
    normalizarLoginTwitch(estado.huds[conta.id]?.twitch?.login) ||
    normalizarLoginTwitch(conta.twitchLogin) ||
    null
  )
}

function listaLoginsTwitch(): Array<{ id: string; rotulo: string; login: string | null }> {
  return estado.contas.map((conta) => ({
    id: conta.id,
    rotulo: conta.rotulo,
    login: loginTwitchDa(conta),
  }))
}

function publish(): void {
  if (publishTimer) return
  publishTimer = setTimeout(() => {
    publishTimer = null
    if (win && !win.isDestroyed()) win.webContents.send('estado:atualizado', snapshot())
  }, 120)
}

function notificarSistema(titulo: string, mensagem: string): void {
  try {
    if (Notification.isSupported()) new Notification({ title: titulo, body: mensagem }).show()
  } catch {
    // Sem notificacao do sistema, o aviso do painel ainda aparece.
  }
}

function avisar(mensagem: string): void {
  if (estado.alertas.modo !== 'notificacao' && win && !win.isDestroyed()) {
    win.webContents.send('app:log', mensagem)
  }
  if (estado.alertas.modo !== 'painel') notificarSistema('Idle Multi', mensagem)
}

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

function aplicarSessaoWs(rt: Runtime, hud: HudJogo): void {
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

function registrarWs(rt: Runtime, conta: Conta, wc: Electron.WebContents): void {
  const saida = process.env.PIM_WS_SAIDA
  try {
    if (!wc.debugger.isAttached()) wc.debugger.attach('1.3')
  } catch {
    return
  }
  void wc.debugger.sendCommand('Network.enable').catch(() => undefined)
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
}

// ---------- views das contas ----------

function urlDoJogo(conta: Conta): string | null {
  return jogoDe(conta.jogoId)?.urlJogo || null
}

function setStatus(rt: Runtime, conta: Conta, proximo: Status): void {
  if (rt.status === proximo) return
  const anterior = rt.status
  rt.status = proximo
  const pedeAtencao = proximo === 'offline' || proximo === 'travada' || proximo === 'login'
  if (pedeAtencao && anterior !== 'carregando') {
    const mensagem =
      proximo === 'login'
        ? `${conta.rotulo} precisa de login.`
        : proximo === 'offline'
          ? `${conta.rotulo} perdeu a conexao. Tentando reconectar.`
          : `${conta.rotulo} travou. Reiniciando.`
    notificarSistema('Idle Multi', mensagem)
  }
  publish()
}

function cancelarReconexao(rt: Runtime): void {
  if (rt.timer) clearTimeout(rt.timer)
  rt.timer = null
}

function agendarReconexao(contaId: string, atraso = 6000): void {
  const rt = runtimes.get(contaId)
  const conta = contaPorId(contaId)
  if (!rt || !conta) return
  cancelarReconexao(rt)
  rt.retries += 1
  const espera = Math.min(atraso * rt.retries, 60000)
  rt.timer = setTimeout(() => {
    rt.timer = null
    const atual = contaPorId(contaId)
    if (!atual || !atual.rodando) return
    const alvo = runtimes.get(contaId)
    if (!alvo || alvo.view.webContents.isDestroyed()) return
    const url = urlDoJogo(atual)
    if (url) void alvo.view.webContents.loadURL(url)
  }, espera)
}

function anexarConta(conta: Conta): void {
  if (!win || runtimes.has(conta.id)) return
  const jogo = jogoDe(conta.jogoId)
  if (!jogo) return
  const opcoes: Electron.WebPreferences = {
    contextIsolation: true,
    sandbox: true,
    backgroundThrottling: false,
    spellcheck: false,
  }
  if (conta.sessao && conta.sessao !== 'default') opcoes.partition = conta.sessao
  const view = new WebContentsView({ webPreferences: opcoes })
  const wc = view.webContents
  wc.setAudioMuted(conta.mudo)
  wc.setZoomFactor(conta.zoom)
  const rt: Runtime = {
    view,
    status: 'carregando',
    retries: 0,
    timer: null,
    lendo: false,
    sessaoWs: novaSessaoWs(),
    boosts: [],
    boostsEm: null,
    alertaEstado: estadoAlertasInicial(),
    restaurando: false,
    restauracaoTimer: null,
  }
  runtimes.set(conta.id, rt)
  // Le os quadros do WebSocket dos dois jogos (sessao, bonus de cast/live).
  if (conta.jogoId === 'pokeidle-io' || conta.jogoId === 'pokeidle-world') {
    registrarWs(rt, conta, wc)
  }

  wc.on('did-start-loading', () => {
    rt.boosts = []
    rt.boostsEm = null
    if (!wc.getURL() || wc.getURL().startsWith('about:')) setStatus(rt, conta, 'carregando')
    publish()
  })
  wc.on('did-finish-load', () => {
    rt.retries = 0
    publish()
    if (conta.jogoId === 'pokeidle-world' && conta.rodando) {
      void salvarTokens(conta, wc)
      void restaurarTokens(conta, wc)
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
    agendarReconexao(conta.id)
    publish()
  })
  wc.on('render-process-gone', () => {
    setStatus(rt, conta, 'travada')
    agendarReconexao(conta.id, 4000)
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
      void wc.loadURL(urlDoJogo(conta) || wc.getURL())
    } else if (input.key === 'Escape') {
      event.preventDefault()
      win?.webContents.focus()
    }
  })

  win.contentView.addChildView(view)
  view.setVisible(false)
  if (conta.rodando) {
    const url = urlDoJogo(conta)
    if (url) void wc.loadURL(url)
  }
  placeViews()
}

function fecharConta(contaId: string): void {
  fecharTwitch(contaId)
  const rt = runtimes.get(contaId)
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
    if (win && !win.isDestroyed()) win.contentView.removeChildView(rt.view)
  } catch {
    // A view ja saiu da janela.
  }
  try {
    ;(rt.view.webContents as unknown as { close?: () => void }).close?.()
  } catch {
    // A view ja estava fechada.
  }
  runtimes.delete(contaId)
}

// ---------- sessao do Poke Idle World entre reinicios ----------
// O jogo guarda o login em sessionStorage, so na memoria da pagina. O app
// guarda uma copia do token e devolve na carga, como o app antigo fazia.

const TOKENS_KEY = 'pokeweb:tokens'

function idContaValido(id: string): boolean {
  return /^[A-Za-z0-9_-]{1,40}$/.test(id)
}

function pastaTokens(): string {
  return path.join(app.getPath('userData'), 'sessions')
}

// Cada conta tem o proprio arquivo: sessions/<id>.json. O token nunca e
// compartilhado entre contas, nem entra no estado, no backup ou em logs.
function arquivoTokens(contaId: string): string | null {
  if (!idContaValido(contaId)) return null
  return path.join(pastaTokens(), contaId + '.json')
}

function apagarTokens(contaId: string): void {
  const arquivo = arquivoTokens(contaId)
  if (!arquivo) return
  try {
    fs.unlinkSync(arquivo)
  } catch {
    // O arquivo pode nao existir.
  }
}

// Apaga copias de contas que ja sairam do estado (removidas ou trocadas por backup).
function limparTokensOrfaos(): void {
  const donos = new Set(
    estado.contas.filter((c) => c.jogoId === 'pokeidle-world').map((c) => c.id + '.json'),
  )
  let nomes: string[] = []
  try {
    nomes = fs.readdirSync(pastaTokens())
  } catch {
    return
  }
  for (const nome of nomes) {
    if (!nome.endsWith('.json') || donos.has(nome)) continue
    try {
      fs.unlinkSync(path.join(pastaTokens(), nome))
    } catch {
      // Se nao der para apagar agora, fica para a proxima limpeza.
    }
  }
}

async function salvarTokens(conta: Conta, wc: Electron.WebContents): Promise<void> {
  if (conta.jogoId !== 'pokeidle-world' || !idContaValido(conta.id)) return
  if (wc.isDestroyed()) return
  let bruto = ''
  try {
    bruto = String(await wc.executeJavaScript(`sessionStorage.getItem('${TOKENS_KEY}') || ''`))
  } catch {
    return
  }
  if (bruto.length < 20) return
  // A conta pode ter sido removida durante a leitura do sessionStorage.
  if (!contaPorId(conta.id)) return
  const rt = runtimes.get(conta.id)
  if (rt) pararRestauracao(rt)
  try {
    const arquivo = arquivoTokens(conta.id)
    if (!arquivo) return
    if (fs.existsSync(arquivo) && fs.readFileSync(arquivo, 'utf8') === bruto) return
    fs.mkdirSync(path.dirname(arquivo), { recursive: true })
    fs.writeFileSync(arquivo, bruto, 'utf8')
  } catch {
    // Sem a copia, a conta so precisa de login de novo depois do reinicio.
  }
}

function pararRestauracao(rt: Runtime): void {
  rt.restaurando = false
  if (rt.restauracaoTimer) {
    clearTimeout(rt.restauracaoTimer)
    rt.restauracaoTimer = null
  }
}

async function restaurarTokens(conta: Conta, wc: Electron.WebContents): Promise<void> {
  if (conta.jogoId !== 'pokeidle-world' || !contaPorId(conta.id)) return
  const rt = runtimes.get(conta.id)
  if (!rt || rt.restaurando || wc.isDestroyed()) return
  try {
    const atual = String(await wc.executeJavaScript(`sessionStorage.getItem('${TOKENS_KEY}') || ''`))
    if (atual.length >= 20) return
  } catch {
    return
  }
  if (!contaPorId(conta.id)) return
  let salvo = ''
  const arquivo = arquivoTokens(conta.id)
  if (!arquivo) return
  try {
    salvo = fs.readFileSync(arquivo, 'utf8')
  } catch {
    return
  }
  if (salvo.length < 20) return
  rt.restaurando = true
  // Se a carga nao terminar em 10 s, libera para tentar de novo depois.
  rt.restauracaoTimer = setTimeout(() => {
    rt.restauracaoTimer = null
    rt.restaurando = false
  }, 10000)
  try {
    await wc.executeJavaScript(`sessionStorage.setItem('${TOKENS_KEY}', ${JSON.stringify(salvo)})`)
    const url = urlDoJogo(conta)
    if (url) void wc.loadURL(url)
  } catch {
    pararRestauracao(rt)
  }
}

function salvarTokensDeTodas(): void {
  for (const conta of estado.contas) {
    if (conta.jogoId !== 'pokeidle-world' || !conta.rodando) continue
    const rt = runtimes.get(conta.id)
    if (!rt || rt.view.webContents.isDestroyed()) continue
    void salvarTokens(conta, rt.view.webContents)
  }
}

// ---------- layout do palco ----------

function contasVisiveis(): Conta[] {
  return estado.contas.filter(
    (c) => c.jogoId === estado.jogoSelecionado && c.rodando && runtimes.has(c.id),
  )
}

function layoutRects(visiveis: Conta[]): Map<string, Rect> {
  const rects = new Map<string, Rect>()
  const n = visiveis.length
  if (n === 0 || palco.width < 10 || palco.height < 10) return rects
  const { x, y, width, height } = palco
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
  if (estado.layout === 'unica') {
    const so = visiveis.find((c) => c.id === estado.ativoId) ?? visiveis[0]
    if (so) rects.set(so.id, cell(0, 0, 1, 1))
    return rects
  }
  if (estado.layout === 'destaque' && n > 1) {
    const principal = visiveis.find((c) => c.id === estado.ativoId) ?? visiveis[0]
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

function placeViews(): void {
  if (!win) return
  const visiveis = contasVisiveis()
  const rects = layoutRects(visiveis)
  for (const [id, rt] of runtimes) {
    if (rt.view.webContents.isDestroyed()) continue
    const rect = rects.get(id)
    if (rect) {
      rt.view.setBounds(rect)
      // Ao ver as lives, as telas dos jogos ficam escondidas atras delas.
      rt.view.setVisible(!verLives)
    } else {
      rt.view.setVisible(false)
    }
  }
  posicionarTwitch()
}

// ---------- Twitch: login por conta, canal escondido e mudo ----------
// Regra atual do Pokeidle.io (v1.563.8): o bonus vem dos pontos do canal.
// A Twitch so da pontos a quem assiste com o video rodando na pagina do canal.

// Sem login da Twitch na sessao da conta ou sem permissao, o canal nao carrega.
function twitchPermitido(conta: Conta): boolean {
  return Boolean(win && conta.jogoId === 'pokeidle-io' && podeAssistirTwitch(conta))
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
async function verificarLoginsWorld(contaId?: string): Promise<void> {
  const contas = estado.contas.filter(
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
      loginsWorld.set(conta.id, { twitch, kick })
      mudou = true
    }
  }
  if (mudou) publish()
}

function chromeUserAgent(): string {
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
  if (!win) return []
  if (conta.jogoId === 'pokeidle-io') {
    if (!twitchPermitido(conta)) return []
    if (estado.autoLives && estado.mainId === conta.id) {
      const lista: string[] = []
      for (const item of conta.twitchLives) {
        const login = normalizarLoginTwitch(item)
        if (login && !lista.includes(login)) lista.push(login)
      }
      return lista.slice(0, MAX_LIVES).map((canal) => ({ plataforma: 'twitch' as LivePlatform, canal }))
    }
    const canal = escolherCanalTwitch(estado.twitchCanais[conta.id] || [], conta.twitchCanal)
    return canal ? [{ plataforma: 'twitch', canal }] : []
  }
  if (conta.jogoId === 'pokeidle-world') {
    if (!conta.rodando) return []
    if (!(estado.autoLives && estado.mainWorldId === conta.id && conta.worldLivesOn)) return []
    const vistas: string[] = []
    const lista: LiveDesejada[] = []
    for (const item of conta.worldLives) {
      const ref = normalizarLiveRef(item)
      if (!ref) continue
      const chave = ref.platform + '|' + ref.login
      if (vistas.includes(chave)) continue
      vistas.push(chave)
      lista.push({ plataforma: ref.platform, canal: ref.login })
      if (lista.length >= MAX_LIVES) break
    }
    return lista
  }
  return []
}

function fecharTwitchCanal(chave: string): void {
  const rt = twitchViews.get(chave)
  if (!rt) return
  twitchViews.delete(chave)
  try {
    if (win && !win.isDestroyed()) win.contentView.removeChildView(rt.view)
  } catch {
    // A view ja saiu da janela.
  }
  try {
    ;(rt.view.webContents as unknown as { close?: () => void }).close?.()
  } catch {
    // A view ja estava fechada.
  }
  if (twitchViews.size === 0 && verLives) {
    verLives = false
    placeViews()
  }
}

// Fecha todos os canais escondidos de uma conta.
function fecharTwitch(contaId: string): void {
  for (const [chave, rt] of [...twitchViews]) {
    if (rt.contaId === contaId) fecharTwitchCanal(chave)
  }
}

function fecharTodasTwitch(): void {
  for (const chave of [...twitchViews.keys()]) fecharTwitchCanal(chave)
}

// As views ficam atras das views do jogo, dentro da area do palco. Se a view
// sumisse da tela, a Twitch pausava o video e os pontos nao contavam.
// Com mais de um canal (modo automatico), as views se dividem em grade.
// Com "ver lives" ligado, as telas dos jogos ficam escondidas e as lives
// aparecem. Ao voltar para os jogos, eles cobrem as lives de novo.
function posicionarTwitch(): void {
  const ativas = [...twitchViews.entries()].filter(
    ([, rt]) => !rt.view.webContents.isDestroyed(),
  )
  if (!ativas.length) {
    liveAtiva = ''
    if (verLives) verLives = false
    return
  }
  const chaves = ativas.map(([chave]) => chave)
  const calculo = calcularLives(chaves, liveAtiva, estado.layoutLives, palco, 4)
  liveAtiva = calculo.ativa
  const janelaVisivel = Boolean(win && !win.isDestroyed() && win.isVisible())
  const temJogo = contasVisiveis().length > 0
  const visivel = Boolean(janelaVisivel && (temJogo || verLives))
  for (const [chave, rt] of ativas) {
    const pos = calculo.posicoes.get(chave)
    if (!pos) {
      rt.view.setVisible(false)
      continue
    }
    rt.view.setBounds(pos.rect)
    rt.view.setVisible(visivel && pos.visivel)
  }
}

function anexarTwitchCanal(conta: Conta, desejada: LiveDesejada): void {
  if (!win) return
  if (conta.jogoId === 'pokeidle-io' && !twitchPermitido(conta)) return
  if (conta.jogoId !== 'pokeidle-io' && conta.jogoId !== 'pokeidle-world') return
  const chave = chaveTwitch(conta.id, desejada.plataforma, desejada.canal)
  if (twitchViews.has(chave)) return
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
  const rt: TwitchRuntime = {
    view,
    contaId: conta.id,
    plataforma: desejada.plataforma,
    canal: desejada.canal,
  }
  twitchViews.set(chave, rt)
  const url =
    desejada.plataforma === 'kick'
      ? 'https://kick.com/' + desejada.canal
      : 'https://www.twitch.tv/' + desejada.canal
  const recarregar = (): void => {
    if (!twitchViews.has(chave)) return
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
    if (peIo) void lerLoginTwitch(conta.id, wc)
  })
  wc.on('did-fail-load', (_event, code, _desc, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return
    setTimeout(recarregar, 15000)
  })
  wc.on('render-process-gone', () => {
    setTimeout(recarregar, 10000)
  })
  win.contentView.addChildView(view, 0)
  posicionarTwitch()
  void wc.loadURL(url)
}

function syncTwitch(conta: Conta | undefined): void {
  if (!conta) return
  const desejados = livesDesejadas(conta)
  for (const [chave, rt] of [...twitchViews]) {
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
let autoLivesTimer: NodeJS.Timeout | null = null
let autoLivesBusy = false
let autoLivesAvisou = false
let autoLivesAvisouLogin = false
let autoLivesMotivoWorld = ''
let APP_PARTNERS: string[] = []
let parceirosSite: ParceiroSite[] = [...PARCEIROS_PADRAO]
let parceirosSiteEm = 0
let parceirosRetryTimer: NodeJS.Timeout | null = null
let paisCache = ''

function pararTimerAutoLives(): void {
  if (autoLivesTimer) clearInterval(autoLivesTimer)
  autoLivesTimer = null
}

function iniciarTimerAutoLives(): void {
  if (autoLivesTimer) clearInterval(autoLivesTimer)
  autoLivesTimer = setInterval(() => void aplicarAutoLives(), INTERVALO_AUTO_LIVES_MS)
}

function avisarAutoLives(mensagem: string): void {
  if (autoLivesAvisou) return
  autoLivesAvisou = true
  avisar(mensagem)
}

// Pais do usuario pelo Cloudflare Trace. Se falhar, tenta o api.country.is.
async function detectarPais(): Promise<string> {
  if (paisCache) return paisCache
  const ler = async (url: string): Promise<string> => {
    try {
      const resposta = await net.fetch(url, { signal: AbortSignal.timeout(4000) })
      return resposta.ok ? await resposta.text() : ''
    } catch {
      return ''
    }
  }
  const rastreio = await ler('https://www.cloudflare.com/cdn-cgi/trace')
  const linha = rastreio.split(/\r?\n/).find((item) => item.startsWith('loc='))
  let pais = linha ? linha.slice(4).trim().toUpperCase() : ''
  if (!/^[A-Z]{2}$/.test(pais) || pais === 'XX') {
    try {
      pais = String(JSON.parse(await ler('https://api.country.is/')).country || '').toUpperCase()
    } catch {
      pais = ''
    }
  }
  if (/^[A-Z]{2}$/.test(pais) && pais !== 'XX') paisCache = pais
  return paisCache
}

function agendarParceirosRetry(): void {
  if (parceirosRetryTimer) return
  parceirosRetryTimer = setTimeout(() => {
    parceirosRetryTimer = null
    void carregarParceirosSite()
  }, 60_000)
}

async function carregarParceirosSite(): Promise<void> {
  if (Date.now() - parceirosSiteEm < 6 * 60 * 60_000) return
  try {
    const url = DADOS_URL + (DADOS_URL.includes('?') ? '&' : '?') + 't=' + Date.now()
    const resposta = await net.fetch(url)
    if (!resposta.ok) {
      agendarParceirosRetry()
      return
    }
    const dados = (await resposta.json()) as { streamers?: unknown[]; parceiros?: unknown[] }
    parceirosSiteEm = Date.now()
    const streamers = Array.isArray(dados?.streamers) ? dados.streamers : []
    const lista: string[] = []
    for (const item of streamers) {
      const s = item as { visivel?: unknown; canal?: unknown; plataforma?: unknown }
      if (!s || !s.visivel) continue
      const plataforma = s.plataforma === 'kick' ? 'kick' : s.plataforma === 'twitch' ? 'twitch' : null
      const canal = normalizarLoginTwitch(s.canal)
      if (plataforma && canal) lista.push(plataforma + ':' + canal)
    }
    APP_PARTNERS = lista
    const brutos = Array.isArray(dados?.parceiros) ? dados.parceiros : []
    const temPaises = brutos.some((item) => paisesDoParceiro(item).length > 0)
    const pais = temPaises ? await detectarPais() : ''
    const listaParceiros = normalizarParceiros(brutos, pais)
    if (listaParceiros.length) parceirosSite = listaParceiros
    publish()
  } catch {
    // Sem rede: ficam os parceiros anteriores ou a lista local.
    agendarParceirosRetry()
  }
}

function lerBrutoTokens(contaId: string): string {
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
    const rt = runtimes.get(conta.id)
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
  const escolhido = contaPrincipalAuto(estado.contas, estado.mainId, 'pokeidle-io')
  if (!escolhido) {
    avisarAutoLives('Lives automáticas: adicione uma conta do Pokeidle.io para abrir as lives.')
    return
  }
  if (estado.mainId !== escolhido) {
    const anterior = estado.mainId ? contaPorId(estado.mainId) : undefined
    if (anterior && anterior.id !== escolhido && anterior.jogoId === 'pokeidle-io') {
      anterior.twitchOn = false
      anterior.twitchLives = []
      syncTwitch(anterior)
    }
    estado.mainId = escolhido
    agendarSalvar()
  }
  const main = contaPorId(escolhido)
  if (!main || main.jogoId !== 'pokeidle-io') return
  const canais = estado.twitchCanais[main.id] || []
  if (!canais.length) {
    avisarAutoLives(
      'Lives automáticas: abra o painel "Bônus Twitch" no jogo da conta principal para o app ler os canais oficiais.',
    )
    return
  }
  autoLivesAvisou = false
  if (!loginTwitchDa(main)) {
    if (!autoLivesAvisouLogin) {
      autoLivesAvisouLogin = true
      avisar(`Lives automáticas: entre na Twitch na conta ${main.rotulo} para assistir às lives.`)
    }
    return
  }
  autoLivesAvisouLogin = false
  const melhores = escolherCanaisAuto(main.twitchLives, canais, MAX_LIVES)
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
  if (autoLivesMotivoWorld === motivo) return
  autoLivesMotivoWorld = motivo
  avisar(mensagem)
}

async function aplicarAutoLivesWorld(): Promise<void> {
  const escolhido = contaPrincipalAuto(estado.contas, estado.mainWorldId, 'pokeidle-world')
  if (!escolhido) {
    avisarAutoLivesWorld(
      'sem-conta',
      'Lives automáticas: adicione uma conta do Poke Idle World para abrir as lives.',
    )
    return
  }
  if (estado.mainWorldId !== escolhido) {
    const anterior = estado.mainWorldId ? contaPorId(estado.mainWorldId) : undefined
    if (anterior && anterior.id !== escolhido && anterior.jogoId === 'pokeidle-world') {
      anterior.worldLivesOn = false
      anterior.worldLives = []
      syncTwitch(anterior)
    }
    estado.mainWorldId = escolhido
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
        `Lives automáticas: entre no jogo na conta ${main.rotulo} do Poke Idle World para o app ler as lives oficiais.`,
      )
    } else if (motivo === 'sessao-expirada') {
      avisarAutoLivesWorld(
        'sessao-expirada',
        `Lives automáticas: a sessão do Poke Idle World na conta ${main.rotulo} expirou. Entre no jogo de novo.`,
      )
    } else if (motivo === 'rede') {
      avisarAutoLivesWorld(
        'rede',
        `Lives automáticas: sem conexão para ler as lives do Poke Idle World na conta ${main.rotulo}. Vou tentar de novo.`,
      )
    } else {
      const status = erro instanceof ErroWorld && erro.status ? ` (HTTP ${erro.status})` : ''
      avisarAutoLivesWorld(
        'servidor' + status,
        `Lives automáticas: o servidor do Poke Idle World não respondeu certo na conta ${main.rotulo}${status}. Vou tentar de novo.`,
      )
    }
    return
  }
  // O estado pode mudar enquanto a leitura acontecia.
  if (!estado.autoLives || estado.mainWorldId !== main.id) return
  autoLivesMotivoWorld = ''
  const pool = rankedPlatform(parceiros, APP_PARTNERS)
  if (!pool.length) {
    // Sem nenhuma live valida agora: mantem o que esta aberto.
    syncTwitch(main)
    return
  }
  const melhores = escolherLives(main.worldLives, pool, APP_PARTNERS, MAX_LIVES)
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

async function aplicarAutoLives(): Promise<void> {
  if (!estado.autoLives || autoLivesBusy) return
  autoLivesBusy = true
  try {
    aplicarAutoLivesIo()
    await aplicarAutoLivesWorld()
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
function abrirLoginTwitch(id: string): void {
  const conta = contaPorId(id)
  if (!conta || !win || win.isDestroyed()) return
  const opcoes: Electron.WebPreferences = {
    contextIsolation: true,
    sandbox: true,
    partition: particaoTwitch(conta.id),
  }
  const loginWin = new BrowserWindow({
    width: 1020,
    height: 780,
    title: 'Entrar na Twitch - ' + conta.rotulo,
    backgroundColor: '#0a0d10',
    parent: win,
    webPreferences: opcoes,
  })
  loginWin.removeMenu()
  loginWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  twitchLoginWins.add(loginWin)
  const timer = setInterval(() => {
    if (loginWin.isDestroyed()) return
    void lerLoginTwitch(id, loginWin.webContents)
  }, 3000)
  loginWin.on('closed', () => {
    twitchLoginWins.delete(loginWin)
    clearInterval(timer)
    syncTwitch(contaPorId(id))
    publish()
  })
  void loginWin.loadURL('https://www.twitch.tv/login')
}

// Janela de login da Twitch ou da Kick para as lives do Poke Idle World.
// A sessao fica no computador, separada por conta e por plataforma.
function abrirLoginLiveWorld(id: string, plataforma: string): void {
  const conta = contaPorId(id)
  if (!conta || conta.jogoId !== 'pokeidle-world' || !win || win.isDestroyed()) return
  const plat: LivePlatform = plataforma === 'kick' ? 'kick' : 'twitch'
  const partition = particaoLiveWorld(conta.id, plat)
  session.fromPartition(partition).setUserAgent(chromeUserAgent())
  const loginWin = new BrowserWindow({
    width: 1020,
    height: 780,
    title: (plat === 'kick' ? 'Entrar na Kick - ' : 'Entrar na Twitch - ') + conta.rotulo,
    backgroundColor: '#0a0d10',
    parent: win,
    webPreferences: { partition, contextIsolation: true, sandbox: true },
  })
  loginWin.removeMenu()
  loginWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  liveLoginWins.add(loginWin)
  const timer = setInterval(() => {
    if (!loginWin.isDestroyed()) void verificarLoginsWorld(conta.id)
  }, 2500)
  loginWin.on('closed', () => {
    clearInterval(timer)
    liveLoginWins.delete(loginWin)
    void verificarLoginsWorld(conta.id).finally(() => {
      if (estado.autoLives) void aplicarAutoLives()
    })
  })
  void verificarLoginsWorld(conta.id)
  void loginWin.loadURL(plat === 'kick' ? 'https://kick.com/' : 'https://www.twitch.tv/login')
}

// Avisa quando a mesma Twitch aparece em mais de uma conta do jogo e quando a
// Twitch conectada e diferente da vinculada no jogo.
function checarTwitch(): void {
  const ativos = new Set<string>()
  for (const conflito of conflitosTwitch(listaLoginsTwitch())) {
    const chave = 'conflito:' + conflito.login
    ativos.add(chave)
    if (avisosTwitch.has(chave)) continue
    avisosTwitch.add(chave)
    avisar(
      `Twitch "${conflito.login}" está em ${conflito.rotulos.join(' e ')}. Cada Twitch só pode ficar vinculada a uma conta do jogo.`,
    )
  }
  for (const conta of estado.contas) {
    const noJogo = normalizarLoginTwitch(estado.huds[conta.id]?.twitch?.login)
    const naSessao = normalizarLoginTwitch(conta.twitchLogin)
    if (!noJogo || !naSessao || noJogo === naSessao) continue
    const chave = `diferente:${conta.id}:${naSessao}:${noJogo}`
    ativos.add(chave)
    if (avisosTwitch.has(chave)) continue
    avisosTwitch.add(chave)
    avisar(
      `${conta.rotulo}: a Twitch conectada (${naSessao}) é diferente da vinculada no jogo (${noJogo}).`,
    )
  }
  for (const chave of [...avisosTwitch]) {
    if (!ativos.has(chave)) avisosTwitch.delete(chave)
  }
}

function atualizarTwitch(conta: Conta, hud: HudJogo): void {
  const tw = hud.twitch
  let mudou = false
  if (tw) {
    if (Array.isArray(tw.canais) && tw.canais.length) {
      const antes = JSON.stringify(estado.twitchCanais[conta.id] || [])
      if (JSON.stringify(tw.canais) !== antes) {
        estado.twitchCanais[conta.id] = tw.canais
        agendarSalvar()
        mudou = true
      }
    }
  }
  syncTwitch(conta)
  checarTwitch()
  if (estado.autoLives && (mudou || estado.mainId === conta.id)) aplicarAutoLives()
}

// ---------- leitura do HUD ----------

function gravarHud(payload: unknown): void {
  const arquivo = process.env.PIM_HUD_SAIDA
  if (!arquivo) return
  try {
    fs.writeFileSync(arquivo, JSON.stringify(payload, null, 2), 'utf8')
  } catch {
    // Sem arquivo de saida o app segue igual.
  }
}

function statusDoHud(hud: HudJogo): Status | null {
  if (!hud || !hud.ok) return null
  if (hud.tela === 'jogo') return 'ok'
  if (hud.tela === 'login') return 'login'
  if (hud.tela === 'carregando') return 'carregando'
  return null
}

function tocarAlertaSonoro(): void {
  if (!estado.alertas.som) return
  if (win && !win.isDestroyed()) win.webContents.send('alerta:som')
}

const NOMES_ALERTA: Record<ChaveAlerta, string> = {
  pocoes: 'poções',
  bolas: 'bolas',
  revives: 'revives',
}

function checarAlertas(conta: Conta, rt: Runtime, hud: HudJogo): void {
  if (hud.tela !== 'jogo') return
  const resultado = avaliarAlertas(hud, estado.alertas, rt.alertaEstado)
  rt.alertaEstado = resultado.estado
  if (!resultado.disparados.length) return
  for (const item of resultado.disparados) {
    avisar(
      `${conta.rotulo}: só ${item.valor} ${NOMES_ALERTA[item.chave]} (alerta em ${item.limite}).`,
    )
  }
  tocarAlertaSonoro()
}

async function lerConta(contaId: string): Promise<void> {
  const conta = contaPorId(contaId)
  const rt = runtimes.get(contaId)
  if (!conta || !rt || rt.lendo) return
  if (rt.view.webContents.isDestroyed()) return
  const jogo = jogoDe(conta.jogoId)
  if (!jogo) return
  rt.lendo = true
  try {
    const hud = (await rt.view.webContents.executeJavaScript(
      jogo.scriptLeitura({ debug: Boolean(process.env.PIM_DEBUG_LEITURA) }),
    )) as HudJogo
    if (conta.jogoId === 'pokeidle-io') {
      aplicarSessaoWs(rt, hud)
      atualizarTwitch(conta, hud)
    }
    estado.huds[conta.id] = hud
    hudSujo = true
    const status = statusDoHud(hud)
    if (status) setStatus(rt, conta, status)
    if (conta.nomeAuto && hud.jogador && hud.jogador !== conta.rotulo) {
      conta.rotulo = hud.jogador
      agendarSalvar()
    }
    checarAlertas(conta, rt, hud)
    const payload = { contaId: conta.id, jogoId: conta.jogoId, hud, em: new Date().toISOString() }
    gravarHud(payload)
    publish()
  } catch (erro) {
    const payload = { contaId: conta.id, jogoId: conta.jogoId, erro: String(erro), em: new Date().toISOString() }
    gravarHud(payload)
  } finally {
    rt.lendo = false
  }
}

function iniciarLeitura(): void {
  if (leituraTimer) clearInterval(leituraTimer)
  leituraTimer = setInterval(() => {
    for (const id of [...runtimes.keys()]) void lerConta(id)
  }, INTERVALO_LEITURA_MS)
}

// ---------- operacoes das contas ----------

function adicionarConta(jogoId: string): { ok: boolean; erro?: string } {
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
  estado.contas.push(conta)
  if (!estado.ativoId) estado.ativoId = id
  anexarConta(conta)
  salvarEstado()
  placeViews()
  if (conta.jogoId === 'pokeidle-world') void verificarLoginsWorld(conta.id)
  publish()
  return { ok: true }
}

function removerConta(id: string): void {
  const index = estado.contas.findIndex((c) => c.id === id)
  if (index < 0) return
  fecharConta(id)
  loginsWorld.delete(id)
  delete estado.huds[id]
  delete estado.twitchCanais[id]
  estado.contas.splice(index, 1)
  apagarTokens(id)
  if (estado.mainId === id) {
    estado.mainId = estado.autoLives
      ? contaPrincipalAuto(estado.contas, null, 'pokeidle-io')
      : null
  }
  if (estado.mainWorldId === id) {
    estado.mainWorldId = estado.autoLives
      ? contaPrincipalAuto(estado.contas, null, 'pokeidle-world')
      : null
  }
  if (estado.ativoId === id) {
    const mesma = contasDoJogo(estado.jogoSelecionado || '')
    estado.ativoId = mesma[0]?.id ?? estado.contas[0]?.id ?? null
  }
  limparHistoricoDeContas()
  salvarEstado()
  placeViews()
  publish()
}

function atualizarConta(id: string, patch: Record<string, unknown>): void {
  const conta = contaPorId(id)
  if (!conta || !patch || typeof patch !== 'object') return
  let rodandoMudou = false
  if (typeof patch.rodando === 'boolean' && patch.rodando !== conta.rodando) {
    conta.rodando = patch.rodando
    rodandoMudou = true
  }
  if (typeof patch.mudo === 'boolean') {
    conta.mudo = patch.mudo
    const rt = runtimes.get(id)
    if (rt && !rt.view.webContents.isDestroyed()) rt.view.webContents.setAudioMuted(conta.mudo)
  }
  if (typeof patch.zoom === 'number' && Number.isFinite(patch.zoom)) {
    conta.zoom = Math.max(0.5, Math.min(2, Math.round(patch.zoom * 10) / 10))
    const rt = runtimes.get(id)
    if (rt && !rt.view.webContents.isDestroyed()) rt.view.webContents.setZoomFactor(conta.zoom)
  }
  if (typeof patch.rotulo === 'string') {
    const novo = textoLimitado(patch.rotulo, 40)
    if (novo) {
      conta.rotulo = novo
      conta.nomeAuto = false
    }
  }
  if (rodandoMudou) {
    if (conta.rodando) anexarConta(conta)
    else {
      const rt = runtimes.get(id)
      if (rt) rt.status = 'parada'
      fecharConta(id)
    }
    if (conta.rodando && estado.ativoId === null) estado.ativoId = id
  }
  syncTwitch(conta)
  salvarEstado()
  placeViews()
  if (rodandoMudou && estado.autoLives) void aplicarAutoLives()
  publish()
}

function moverConta(id: string, direcao: number): void {
  const conta = contaPorId(id)
  if (!conta) return
  const passo = direcao < 0 ? -1 : 1
  const mesma = contasDoJogo(conta.jogoId)
  const pos = mesma.findIndex((c) => c.id === id)
  const alvo = mesma[pos + passo]
  if (!alvo) return
  const i = estado.contas.indexOf(conta)
  const j = estado.contas.indexOf(alvo)
  estado.contas[i] = alvo
  estado.contas[j] = conta
  salvarEstado()
  publish()
}

function focarConta(id: string): void {
  const conta = contaPorId(id)
  if (!conta) return
  if (!conta.rodando) {
    conta.rodando = true
    anexarConta(conta)
    salvarEstado()
  }
  estado.ativoId = id
  placeViews()
  const rt = runtimes.get(id)
  if (rt && !rt.view.webContents.isDestroyed()) rt.view.webContents.focus()
  publish()
}

function recarregarConta(id: string): void {
  const conta = contaPorId(id)
  const rt = runtimes.get(id)
  if (!conta || !rt || rt.view.webContents.isDestroyed()) return
  const url = urlDoJogo(conta)
  if (url) void rt.view.webContents.loadURL(url)
}

function recarregarTudo(): void {
  for (const conta of estado.contas) {
    if (conta.rodando) recarregarConta(conta.id)
  }
}

async function encerrarSessao(id: string): Promise<void> {
  const conta = contaPorId(id)
  if (!conta) return
  apagarTokens(id)
  const rt = runtimes.get(id)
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
  delete estado.huds[id]
  salvarEstado()
  publish()
}

async function limparSessao(id: string): Promise<void> {
  const conta = contaPorId(id)
  if (!conta) return
  await encerrarSessao(id)
  if (conta.rodando) recarregarConta(id)
}

async function relogarConta(id: string): Promise<void> {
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

function cicloLayout(): void {
  estado.layout =
    estado.layout === 'grade' ? 'destaque' : estado.layout === 'destaque' ? 'unica' : 'grade'
  salvarEstado()
  placeViews()
  publish()
}

// ---------- janela, bandeja e energia ----------

function aplicarManterAtivo(): void {
  if (estado.manterAtivo) {
    if (keepAwakeId === null) keepAwakeId = powerSaveBlocker.start('prevent-display-sleep')
  } else if (keepAwakeId !== null) {
    try {
      powerSaveBlocker.stop(keepAwakeId)
    } catch {
      // Ja parado.
    }
    keepAwakeId = null
  }
}

function mostrarJanela(): void {
  if (!win || win.isDestroyed()) {
    if (app.isReady()) criarJanela()
    return
  }
  if (win.isMinimized()) win.restore()
  if (!win.isVisible()) win.show()
  win.focus()
}

function criarBandeja(): void {
  const candidatos = [
    path.join(app.getAppPath(), 'src', 'assets', 'tray.png'),
    path.join(__dirname, '..', 'src', 'assets', 'tray.png'),
  ]
  let icon = nativeImage.createEmpty()
  for (const arquivo of candidatos) {
    try {
      if (!fs.existsSync(arquivo)) continue
      const imagem = nativeImage.createFromPath(arquivo)
      if (!imagem.isEmpty()) {
        icon = imagem
        break
      }
    } catch {
      // Tenta o proximo caminho.
    }
  }
  try {
    tray = new Tray(icon)
  } catch {
    return
  }
  tray.setToolTip('Idle Multi')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Mostrar', click: () => mostrarJanela() },
      { label: 'Sair', click: () => void sairApp() },
    ]),
  )
  tray.on('click', () => mostrarJanela())
  tray.on('double-click', () => mostrarJanela())
}

function sairApp(): void {
  if (quitting) return
  quitting = true
  if (leituraTimer) clearInterval(leituraTimer)
  leituraTimer = null
  if (salvarTimer) clearTimeout(salvarTimer)
  if (publishTimer) clearTimeout(publishTimer)
  salvarEstado()
  if (keepAwakeId !== null) {
    try {
      powerSaveBlocker.stop(keepAwakeId)
    } catch {
      // Ja parado.
    }
    keepAwakeId = null
  }
  pararTimerAutoLives()
  for (const id of [...runtimes.keys()]) fecharConta(id)
  fecharTodasTwitch()
  for (const janela of [...twitchLoginWins]) {
    if (!janela.isDestroyed()) janela.destroy()
  }
  twitchLoginWins.clear()
  for (const janela of [...liveLoginWins]) {
    if (!janela.isDestroyed()) janela.destroy()
  }
  liveLoginWins.clear()
  if (loginsWorldTimer) clearInterval(loginsWorldTimer)
  loginsWorldTimer = null
  tray?.destroy()
  tray = null
  win?.destroy()
  win = null
  app.quit()
}

function iconeApp(): string | undefined {
  const candidatos = [
    path.join(app.getAppPath(), 'src', 'assets', 'icon.png'),
    path.join(__dirname, '..', 'src', 'assets', 'icon.png'),
  ]
  for (const arquivo of candidatos) {
    try {
      if (fs.existsSync(arquivo)) return arquivo
    } catch {
      // Tenta o proximo caminho.
    }
  }
  return undefined
}

function criarJanela(): void {
  const iniciarMaximizada = estado.janela?.maximizada !== false
  const bounds = iniciarMaximizada ? undefined : boundsDaJanelaVisiveis(estado.janela?.bounds)
  janelaPronta = false
  win = new BrowserWindow({
    width: bounds ? bounds.width : 1400,
    height: bounds ? bounds.height : 900,
    ...(bounds ? { x: bounds.x, y: bounds.y } : {}),
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor: '#14161c',
    title: 'Idle Multi',
    icon: iconeApp(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  })
  win.removeMenu()
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'))
  win.once('ready-to-show', () => {
    if (!win) return
    if (iniciarMaximizada) win.maximize()
    win.show()
    setImmediate(() => {
      janelaPronta = true
    })
  })
  win.on('resize', () => {
    placeViews()
    if (janelaPronta) agendarSalvar()
  })
  win.on('move', () => {
    if (janelaPronta) agendarSalvar()
  })
  win.on('maximize', () => {
    placeViews()
    if (janelaPronta) agendarSalvar()
  })
  win.on('unmaximize', () => {
    placeViews()
    if (janelaPronta) agendarSalvar()
  })
  win.on('show', placeViews)
  win.on('hide', posicionarTwitch)
  win.on('close', (event) => {
    if (quitting) return
    event.preventDefault()
    win?.hide()
  })
  win.on('closed', () => {
    win = null
  })
}

// ---------- IPC ----------

function registrarIpc(): void {
  ipcMain.handle('estado:get', () => snapshot())
  ipcMain.handle('conta:add', (_event, jogoId: unknown) =>
    adicionarConta(typeof jogoId === 'string' && jogoId ? jogoId : estado.jogoSelecionado || ''),
  )
  ipcMain.handle('conta:remove', (_event, id: unknown) => {
    if (typeof id === 'string') removerConta(id)
    return snapshot()
  })
  ipcMain.handle('conta:update', (_event, payload: { id?: unknown; patch?: unknown }) => {
    if (typeof payload?.id === 'string' && payload.patch && typeof payload.patch === 'object') {
      atualizarConta(payload.id, payload.patch as Record<string, unknown>)
    }
    return snapshot()
  })
  ipcMain.handle('conta:mover', (_event, payload: { id?: unknown; direcao?: unknown }) => {
    if (typeof payload?.id === 'string') moverConta(payload.id, Number(payload.direcao) || 0)
    return snapshot()
  })
  ipcMain.handle('conta:focus', (_event, id: unknown) => {
    if (typeof id === 'string') focarConta(id)
    return snapshot()
  })
  ipcMain.handle('conta:reload', (_event, id: unknown) => {
    if (typeof id === 'string') recarregarConta(id)
    return snapshot()
  })
  ipcMain.handle('conta:reload-all', () => {
    recarregarTudo()
    return snapshot()
  })
  ipcMain.handle('conta:clear-session', async (_event, id: unknown) => {
    if (typeof id === 'string') await limparSessao(id)
    return snapshot()
  })
  ipcMain.handle('conta:relogin', async (_event, id: unknown) => {
    if (typeof id === 'string') await relogarConta(id)
    return snapshot()
  })
  ipcMain.handle('link:abrir', async (_event, url: unknown) => {
    if (typeof url !== 'string' || url.length > 500) return { ok: false }
    if (!/^https?:\/\//i.test(url)) return { ok: false }
    if (!parceirosSite.some((parceiro) => parceiro.link === url)) return { ok: false }
    try {
      await shell.openExternal(url)
      return { ok: true }
    } catch {
      return { ok: false }
    }
  })
  ipcMain.handle('jogo:selecionar', (_event, id: unknown) => {
    if (typeof id === 'string' && jogoDe(id)) {
      estado.jogoSelecionado = id
      verLives = false
      const mesma = contasDoJogo(id)
      if (!mesma.some((c) => c.id === estado.ativoId)) {
        estado.ativoId = mesma[0]?.id ?? null
      }
      salvarEstado()
      placeViews()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('layout:set', (_event, modo: unknown) => {
    if (modo === 'grade' || modo === 'destaque' || modo === 'unica') {
      estado.layout = modo
      salvarEstado()
      placeViews()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('painel:set', (_event, modo: unknown) => {
    if (
      modo === 'esquerda' ||
      modo === 'direita' ||
      modo === 'superior' ||
      modo === 'inferior'
    ) {
      estado.painelPos = modo
      salvarEstado()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('app:compacto', (_event, on: unknown) => {
    estado.compacto = Boolean(on)
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('alertas:set', (_event, patch: unknown) => {
    if (patch && typeof patch === 'object') {
      const p = patch as Partial<AlertasConfig>
      const campos: Array<'pocoes' | 'bolas' | 'revives'> = ['pocoes', 'bolas', 'revives']
      for (const campo of campos) {
        if (p[campo] !== undefined) {
          const n = Number(p[campo])
          estado.alertas[campo] = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
        }
      }
      if (typeof p.pocoesAtivo === 'boolean') estado.alertas.pocoesAtivo = p.pocoesAtivo
      if (typeof p.bolasAtivo === 'boolean') estado.alertas.bolasAtivo = p.bolasAtivo
      if (typeof p.revivesAtivo === 'boolean') estado.alertas.revivesAtivo = p.revivesAtivo
      if (typeof p.som === 'boolean') estado.alertas.som = p.som
      if (p.modo === 'painel' || p.modo === 'notificacao' || p.modo === 'ambos') {
        estado.alertas.modo = p.modo
      }
      salvarEstado()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('app:menu-minimizado', (_event, on: unknown) => {
    estado.menuMinimizado = Boolean(on)
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('lives:layout', (_event, modo: unknown) => {
    if (modo === 'mosaico' || modo === 'destaque' || modo === 'unica') {
      estado.layoutLives = modo
      salvarEstado()
      posicionarTwitch()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('lives:focar', (_event, id: unknown) => {
    if (typeof id === 'string' && twitchViews.has(id)) {
      liveAtiva = id
      posicionarTwitch()
      const rt = twitchViews.get(id)
      if (rt && !rt.view.webContents.isDestroyed()) rt.view.webContents.focus()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('app:manter-ativo', (_event, on: unknown) => {
    estado.manterAtivo = Boolean(on)
    aplicarManterAtivo()
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('app:sair', () => {
    sairApp()
    return { ok: true }
  })
  ipcMain.on('palco:set', (_event, rect: Rect) => {
    if (!rect || typeof rect !== 'object') return
    const x = Number(rect.x)
    const y = Number(rect.y)
    const width = Number(rect.width)
    const height = Number(rect.height)
    if (![x, y, width, height].every(Number.isFinite)) return
    palco = { x, y, width, height }
    placeViews()
  })
  ipcMain.handle(
    'twitch:set',
    (_event, payload: { id?: unknown; on?: unknown; canal?: unknown }) => {
      const conta = contaPorId(typeof payload?.id === 'string' ? payload.id : '')
      if (conta && conta.jogoId === 'pokeidle-io') {
        if (typeof payload?.on === 'boolean') conta.twitchOn = payload.on
        if (typeof payload?.canal === 'string') conta.twitchCanal = normalizarLoginTwitch(payload.canal)
        salvarEstado()
        syncTwitch(conta)
        checarTwitch()
        publish()
      }
      return snapshot()
    },
  )
  ipcMain.handle('twitch:login', (_event, id: unknown) => {
    if (typeof id === 'string') abrirLoginTwitch(id)
    return snapshot()
  })
  ipcMain.handle('auto-lives:set', (_event, on: unknown) => {
    estado.autoLives = Boolean(on)
    if (estado.autoLives) {
      estado.mainId = contaPrincipalAuto(estado.contas, estado.mainId, 'pokeidle-io')
      estado.mainWorldId = contaPrincipalAuto(estado.contas, estado.mainWorldId, 'pokeidle-world')
      iniciarTimerAutoLives()
      autoLivesAvisou = false
      autoLivesAvisouLogin = false
      autoLivesMotivoWorld = ''
      void aplicarAutoLives()
    } else {
      pararTimerAutoLives()
      // Desligar fecha as lives abertas pelo modo automatico.
      for (const conta of estado.contas) {
        let mudou = false
        if (conta.twitchLives.length || conta.twitchOn) {
          if (conta.twitchLives.length) {
            conta.twitchLives = []
            conta.twitchOn = false
            mudou = true
          }
        }
        if (conta.worldLives.length || conta.worldLivesOn) {
          conta.worldLives = []
          conta.worldLivesOn = false
          mudou = true
        }
        if (mudou) syncTwitch(conta)
      }
    }
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('lives:view', (_event, on: unknown) => {
    verLives = Boolean(on) && twitchViews.size > 0
    placeViews()
    publish()
    return snapshot()
  })
  ipcMain.handle('auto-lives:main', (_event, id: unknown) => {
    const escolhida = typeof id === 'string' ? contaPorId(id) : undefined
    if (escolhida && escolhida.jogoId === 'pokeidle-io' && estado.mainId !== escolhida.id) {
      const anterior = estado.mainId ? contaPorId(estado.mainId) : undefined
      if (anterior && anterior.jogoId === 'pokeidle-io') {
        anterior.twitchOn = false
        anterior.twitchLives = []
        syncTwitch(anterior)
      }
      estado.mainId = escolhida.id
      salvarEstado()
      if (estado.autoLives) void aplicarAutoLives()
      publish()
    } else if (
      escolhida &&
      escolhida.jogoId === 'pokeidle-world' &&
      estado.mainWorldId !== escolhida.id
    ) {
      const anterior = estado.mainWorldId ? contaPorId(estado.mainWorldId) : undefined
      if (anterior && anterior.jogoId === 'pokeidle-world') {
        anterior.worldLivesOn = false
        anterior.worldLives = []
        syncTwitch(anterior)
      }
      estado.mainWorldId = escolhida.id
      salvarEstado()
      if (estado.autoLives) void aplicarAutoLives()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle(
    'world-lives:login',
    (_event, payload: { id?: unknown; platform?: unknown }) => {
      if (typeof payload?.id === 'string') {
        abrirLoginLiveWorld(payload.id, typeof payload?.platform === 'string' ? payload.platform : 'twitch')
      }
      return snapshot()
    },
  )
  ipcMain.handle('historico:get', () => historicoRecente())
  ipcMain.handle('historico:exportar', () => {
    if (!win || win.isDestroyed()) return { ok: false }
    const resultado = dialog.showSaveDialogSync(win, {
      defaultPath: 'idle-multi-historico.csv',
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    })
    if (!resultado) return { ok: false }
    try {
      const { csv, linhas } = csvHistorico(historico, nomesDasContas(), Date.now())
      fs.writeFileSync(resultado, csv, 'utf8')
      return { ok: true, file: resultado, linhas }
    } catch (erro) {
      return { ok: false, erro: String(erro) }
    }
  })
  ipcMain.handle('backup:exportar', () => exportarBackup())
  ipcMain.handle('backup:importar', () => importarBackup())
}

if (isSmokeLeitor) {
  app.whenReady().then(async () => {
    const indice = process.argv.indexOf('--smoke-leitor')
    const alvo = process.argv[indice + 1]
    const jogo = obterJogo(process.env.PIM_TESTE_JOGO || 'pokeidle-io')
    if (!alvo || !jogo) {
      console.log('LEITOR FAIL: alvo ou jogo ausente')
      app.exit(1)
      return
    }
    const probe = new BrowserWindow({ show: false, width: 900, height: 700 })
    try {
      if (/^https?:\/\//i.test(alvo)) {
        await probe.loadURL(alvo)
        for (let i = 0; i < 25; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, 1000))
          const parcial = await probe.webContents.executeJavaScript(jogo.scriptLeitura())
          if (parcial && parcial.tela !== 'carregando') break
        }
      } else {
        await probe.loadFile(path.resolve(alvo))
      }
      const resultado = await probe.webContents.executeJavaScript(
        jogo.scriptLeitura({ debug: true }),
      )
      console.log('LEITOR ' + JSON.stringify(resultado))
      console.log(
        'PAGINA ' +
          JSON.stringify({ url: probe.webContents.getURL(), titulo: probe.webContents.getTitle() }),
      )
      app.exit(resultado && resultado.ok ? 0 : 1)
    } catch (erro) {
      console.log('LEITOR FAIL: ' + String(erro))
      app.exit(1)
    }
  })
} else if (temTrava) {
  app.whenReady().then(() => {
    carregarEstado()
    limparTokensOrfaos()
    carregarHistorico()
    const indiceJogo = process.argv.indexOf('--jogo')
    const jogoInicial = indiceJogo > -1 ? process.argv[indiceJogo + 1] : ''
    if (jogoInicial && jogoDe(jogoInicial)) estado.jogoSelecionado = jogoInicial
    if (!estado.contas.length && estadoNovo) contaInicial()
    if (!estado.jogoSelecionado) estado.jogoSelecionado = listarJogos()[0]?.id ?? null
    if (!estado.contas.length) salvarEstado()
    registrarIpc()
    criarJanela()
    criarBandeja()
    aplicarManterAtivo()
    for (const conta of estado.contas) {
      if (conta.rodando) anexarConta(conta)
    }
    iniciarLeitura()
    void verificarLoginsWorld()
    loginsWorldTimer = setInterval(() => void verificarLoginsWorld(), 15000)
    void carregarParceirosSite()
    setInterval(() => void carregarParceirosSite(), 6 * 60 * 60_000)
    if (estado.autoLives) {
      iniciarTimerAutoLives()
      void aplicarAutoLives()
    }
    salvarTimer = null
    setInterval(() => {
      if (hudSujo) salvarEstado()
    }, 30000)
    // Guarda uma amostra a cada 5 min para o grafico e o CSV de 24 h.
    setTimeout(tirarAmostra, 15000)
    setInterval(tirarAmostra, 5 * 60_000)
    setInterval(salvarTokensDeTodas, 10000)
  })

  app.on('before-quit', () => {
    if (!quitting) {
      quitting = true
      salvarEstado()
    }
  })
}

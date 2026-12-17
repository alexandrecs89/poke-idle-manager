import {
  app,
  BrowserWindow,
  WebContents,
  WebContentsView,
  ipcMain,
  Notification,
  net,
  powerSaveBlocker,
  protocol,
  session,
  shell,
  dialog,
  globalShortcut,
  Tray,
  Menu,
  nativeImage,
} from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readerScriptFor } from './reader'
import { rankChannels, rankedPlatform, escolherLives } from './auto-bonus'
import type { PartnerInfo } from './auto-bonus'
import { paisesDoParceiro, filtrarParceirosPorPais } from './paises'
import Mellowtel, { setupMellowtelApp } from 'mellowtel-electron'

// Le o arquivo .env ao lado do app (chaves de API ficam fora do codigo).
// Variaveis ja definidas no sistema tem prioridade.
function loadEnvFile(file: string): void {
  let raw = ''
  try {
    if (!fs.existsSync(file)) return
    raw = fs.readFileSync(file, 'utf8')
  } catch {
    return
  }
  for (const line of raw.split(/\r?\n/)) {
    const text = line.trim()
    if (!text || text.startsWith('#')) continue
    const eq = text.indexOf('=')
    if (eq <= 0) continue
    const name = text.slice(0, eq).trim()
    let value = text.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!name || process.env[name] !== undefined) continue
    process.env[name] = value
  }
}

// No app instalado o .env viaja ao lado do executavel.
// No modo de desenvolvimento ele fica na pasta do projeto.
loadEnvFile(path.join(app.getAppPath(), '.env'))
if (app.isPackaged) {
  loadEnvFile(path.join(process.resourcesPath, '.env'))
}

// Reduz prompts inesperados do SO durante o trabalho em segundo plano do SDK.
// Chame antes de app.whenReady().
try {
  setupMellowtelApp()
} catch {
  // Sem o helper o app segue normalmente.
}

const GAME_URL = 'https://poke.idleworld.online/play'
// Imagens dos pokemon. Ficam salvas no app depois do primeiro uso.
const SPRITE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'

protocol.registerSchemesAsPrivileged([
  { scheme: 'pim', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
])
// Regra do Poke Idle World: no maximo 4 contas por jogador sem autorizacao.
const MAX_ACCOUNTS = 4
// Lives abertas por conta. Cada live e uma pagina inteira do canal.
// O jogo conta ate 5 lives oficiais abertas ao mesmo tempo: a primeira paga o
// valor base e cada extra soma um pouco. Twitch e Kick contam juntas, e as
// lives em destaque (moldura dourada) pagam mais.
const MAX_LIVES = 5

type LayoutMode = 'grid' | 'spotlight' | 'single'
type SidebarPosition = 'left' | 'right' | 'top' | 'bottom'
type LivePlatform = 'twitch' | 'kick'

interface LiveRef {
  platform: LivePlatform
  login: string
}
type Status = 'loading' | 'ok' | 'login' | 'offline' | 'crashed' | 'stopped'

interface Account {
  id: string
  label: string
  // Nome vindo do personagem do jogo. Vira falso quando o usuario renomeia.
  autoName: boolean
  muted: boolean
  zoom: number
  running: boolean
  selectors: { gold: string; xp: string }
  // Canais oficiais que esta conta assiste. A live fica escondida, com o chat carregado.
  lives: LiveRef[]
  livesOn: boolean
  // Proxy opcional por conta (ex.: http://user:pass@host:port).
  proxy: string
}

interface HudSnapshot {
  gold: number | null
  xp: number | null
  goldPerHour: number | null
  xpPerHour: number | null
  balance: number | null
  sessionXp: number | null
  balls: number | null
  potions: number | null
  pokemon: string | null
  pokemonDex: number | null
  pokemonLevel: number | null
  map: string | null
  mapDex: number | null
  // Bonus de XP que o jogo mostra no topo (live, cast, VIP, evento...).
  boosts: { key: string; pct: number }[]
  boostsSeen: boolean
  updatedAt: number
}

type AlertMode = 'painel' | 'notificacao' | 'ambos'

interface AlertSettings {
  potions: number
  balls: number
  mode: AlertMode
}

interface Runtime {
  view: WebContentsView
  status: Status
  title: string
  url: string
  retries: number
  timer: NodeJS.Timeout | null
  nameReading: boolean
  // Nivel do personagem, lido de /api/characters/me.
  characterLevel: number | null
  infoAt: number
  infoTimer: NodeJS.Timeout | null
  // Evita repetir a devolução da sessao salva do jogo.
  restoring: boolean
  restoreTimer: NodeJS.Timeout | null
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

let win: BrowserWindow | null = null
let tray: Tray | null = null
let accounts: Account[] = []
const runtimes = new Map<string, Runtime>()
const stage: Rect = { x: 0, y: 0, width: 0, height: 0 }
let layout: LayoutMode = 'grid'
let sidebarPosition: SidebarPosition = 'left'
let compact = false
let alerts: AlertSettings = { potions: 20, balls: 10, mode: 'ambos' }
const alertFired = new Map<string, { potions: boolean; balls: boolean }>()
// Ultima vez que a conta recebeu quadro do jogo ou atualizou o HUD.
const lastActivity = new Map<string, number>()
// Ultima vez que a leitura do HUD teve ouro ou XP.
const lastGoodRead = new Map<string, number>()
const lastReload = new Map<string, number>()
let activeId: string | null = null
let keepAwakeId: number | null = null
let quitting = false
// Timers de fundo do app. Sao limpos no fechamento.
const appTimers: NodeJS.Timeout[] = []
function trackTimer(timer: NodeJS.Timeout): NodeJS.Timeout {
  appTimers.push(timer)
  return timer
}

// SDK de compartilhamento de banda (Mellowtel), opcional e com consentimento.
// A chave vem da variavel de ambiente MELLOWTEL_KEY (arquivo .env).
let mellowtel: Mellowtel | null = null
// O painel e as lives sao views nativas que ficam por cima do HTML da janela.
// Enquanto um modal do painel esta aberto, as views ficam escondidas, senao
// elas cobrem a caixa do modal e so o fundo escuro aparece.
let overlayOpen = false

const isSmoke = process.argv.includes('--smoke')
const isSmokeGame = process.argv.includes('--smoke-game')
const isSmokeHud = process.argv.includes('--smoke-hud')
const isSmokeReader = process.argv.includes('--smoke-reader')
const isCountryTest = process.argv.includes('--country-test')
// Teste dos fluxos da conta: janela escondida e pasta de dados isolada.
// Nao entra em isTestMode: o teste precisa gravar conta.json e accounts.json.
const isContaTest = process.argv.includes('--conta-test')
if (isContaTest) {
  const indiceDir = process.argv.indexOf('--conta-test')
  const dirTeste = process.argv[indiceDir + 1]
  if (dirTeste && !dirTeste.startsWith('--')) app.setPath('userData', path.resolve(dirTeste))
}
const isTestMode = isSmoke || isSmokeGame || isSmokeHud || isSmokeReader || isCountryTest

// Uma instancia so: abrir o app de novo traz a janela que ja esta aberta.
const hasSingleLock = isTestMode || app.requestSingleInstanceLock()
if (!hasSingleLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showMainWindow()
  })
}

const huds = new Map<string, HudSnapshot>()

function dataFile(name: string): string {
  return path.join(app.getPath('userData'), name)
}

// ---------- registro de erro no computador do usuario ----------

const LOG_FILE = 'app.log'
const LOG_MAX = 512 * 1024

// Guarda uma linha de registro. O arquivo fica na pasta de dados do app.
function logLine(texto: string): void {
  if (isTestMode) return
  try {
    const arquivo = dataFile(LOG_FILE)
    try {
      if (fs.statSync(arquivo).size > LOG_MAX) fs.renameSync(arquivo, arquivo + '.1')
    } catch {
      // primeiro registro
    }
    fs.appendFileSync(arquivo, new Date().toISOString() + ' ' + texto + '\n', 'utf8')
  } catch {
    // sem registro o app segue igual
  }
}

function logTail(linhas = 20): string {
  try {
    const texto = fs.readFileSync(dataFile(LOG_FILE), 'utf8').trimEnd()
    return texto.split(/\r?\n/).slice(-linhas).join('\n')
  } catch {
    return ''
  }
}

process.on('uncaughtException', (error) => {
  logLine('ERRO ' + (error && error.stack ? error.stack : String(error)))
})
process.on('unhandledRejection', (motivo) => {
  logLine('PROMESSA ' + String(motivo))
})

// ---------- funil: instalacao e uso ----------

// Conta a primeira abertura e um dia de uso. Sem IP, sem cookie e sem id.
const FUNIL_FILE = 'funil.json'

async function enviarContagem(tipo: 'instalacao' | 'uso'): Promise<void> {
  const url = process.env.PIM_CONTAR_URL || 'https://pokeidlemanager.com/contar.php'
  try {
    await net.fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ tipo, id: 'app', origem: 'app' }),
    })
  } catch {
    // sem rede, a contagem fica para a proxima abertura
  }
}

function contarFunil(): void {
  if (isTestMode) return
  const hoje = new Date().toISOString().slice(0, 10)
  let estado: { instalado?: boolean; ultimoUso?: string } = {}
  try {
    estado = JSON.parse(fs.readFileSync(dataFile(FUNIL_FILE), 'utf8'))
  } catch {
    estado = {}
  }
  if (!estado.instalado) {
    estado.instalado = true
    estado.ultimoUso = hoje
    void enviarContagem('instalacao')
  } else if (estado.ultimoUso !== hoje) {
    estado.ultimoUso = hoje
    void enviarContagem('uso')
  } else {
    return
  }
  try {
    fs.writeFileSync(dataFile(FUNIL_FILE), JSON.stringify(estado), 'utf8')
  } catch {
    // ignora
  }
}

// ---------- atualizacao: baixar e instalar ----------

const UPDATE_HOSTS = ['pokeidlemanager.com', 'github.com', 'objects.githubusercontent.com']

function urlDeAtualizacaoPermitida(url: string): boolean {
  try {
    const alvo = new URL(url)
    if (alvo.protocol !== 'https:') return false
    return UPDATE_HOSTS.some((host) => alvo.hostname === host || alvo.hostname.endsWith('.' + host))
  } catch {
    return false
  }
}

// ---------- imagens dos pokemon no proprio app ----------

function spriteFile(dex: number): string {
  return path.join(app.getPath('userData'), 'sprites', dex + '.png')
}

// O card pede pim://sprite/<numero>.png. A primeira vez baixa e salva;
// depois a imagem sai do disco do app, sem servidor externo.
function registerSpriteProtocol(): void {
  protocol.handle('pim', async (request) => {
    const dex = Number(path.basename(new URL(request.url).pathname).replace(/\.png$/i, ''))
    if (!Number.isInteger(dex) || dex <= 0) return new Response('', { status: 400 })
    const file = spriteFile(dex)
    if (!fs.existsSync(file)) {
      try {
        const response = await net.fetch(SPRITE_URL + dex + '.png')
        if (!response.ok) return new Response('', { status: 404 })
        fs.mkdirSync(path.dirname(file), { recursive: true })
        fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()))
      } catch {
        return new Response('', { status: 404 })
      }
    }
    return new Response(fs.readFileSync(file), {
      headers: { 'content-type': 'image/png', 'access-control-allow-origin': '*' },
    })
  })
}

// ---------- sessao do jogo entre reinicios ----------
// O jogo guarda os tokens so na memoria da pagina. Sem eles, cada reinicio
// do app pede login de novo. Entao o app guarda uma copia e devolve na carga.

const TOKENS_KEY = 'pokeweb:tokens'

function tokenFile(id: string): string {
  return path.join(app.getPath('userData'), 'sessions', id + '.json')
}

async function readPageTokens(wc: WebContents): Promise<string> {
  try {
    return String(await wc.executeJavaScript(`sessionStorage.getItem('${TOKENS_KEY}') || ''`))
  } catch {
    return ''
  }
}

function stopRestore(rt: Runtime): void {
  rt.restoring = false
  if (rt.restoreTimer) {
    clearTimeout(rt.restoreTimer)
    rt.restoreTimer = null
  }
}

function clearRuntimeTimers(rt: Runtime): void {
  if (rt.timer) clearTimeout(rt.timer)
  if (rt.infoTimer) clearInterval(rt.infoTimer)
  stopRestore(rt)
}

async function saveGameTokens(account: Account, wc: WebContents): Promise<void> {
  const raw = await readPageTokens(wc)
  if (raw.length < 20) return
  const rt = runtimes.get(account.id)
  if (rt) stopRestore(rt)
  try {
    const file = tokenFile(account.id)
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === raw) return
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, raw, 'utf8')
  } catch {
    // Sem a copia a conta so precisa de login de novo depois do reinicio.
  }
}

async function restoreGameTokens(account: Account, wc: WebContents): Promise<void> {
  const rt = runtimes.get(account.id)
  if (!rt || rt.restoring) return
  if ((await readPageTokens(wc)).length >= 20) return
  let saved = ''
  try {
    saved = fs.readFileSync(tokenFile(account.id), 'utf8')
  } catch {
    return
  }
  if (saved.length < 20) return
  rt.restoring = true
  // Se a carga nao terminar em 10 s, libera para tentar de novo depois.
  rt.restoreTimer = setTimeout(() => {
    rt.restoreTimer = null
    rt.restoring = false
  }, 10000)
  try {
    await wc.executeJavaScript(`sessionStorage.setItem('${TOKENS_KEY}', ${JSON.stringify(saved)})`)
    void wc.loadURL(GAME_URL)
  } catch {
    stopRestore(rt)
  }
}

// Guarda os tokens de todas as contas que estao rodando. Usado no fechamento
// e no intervalo de 30 segundos.
async function saveAllGameTokens(): Promise<void> {
  const jobs = accounts
    .filter((account) => account.running && runtimes.has(account.id))
    .map((account) => {
      const wc = runtimes.get(account.id)?.view.webContents
      if (!wc) return Promise.resolve()
      // O fechamento nao pode ficar preso numa pagina travada.
      return Promise.race([
        saveGameTokens(account, wc),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ])
    })
  await Promise.all(jobs)
}

function forgetGameTokens(id: string): void {
  try {
    fs.rmSync(tokenFile(id), { force: true })
  } catch {
    // Nada a apagar.
  }
}

function intOrZero(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : fallback
}

function partitionOf(account: Account): string {
  return 'persist:poke-account-' + account.id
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

// ---------- persistencia ----------

function loadHudCache(): void {
  if (isTestMode) return
  try {
    const raw = JSON.parse(fs.readFileSync(dataFile('hud-cache.json'), 'utf8'))
    if (raw && typeof raw === 'object') {
      for (const [id, snap] of Object.entries(raw)) {
        if (snap && typeof snap === 'object') huds.set(String(id), snap as HudSnapshot)
      }
    }
  } catch {
    // sem cache
  }
}

function saveHudCache(): void {
  if (isTestMode) return
  try {
    const obj: Record<string, HudSnapshot> = {}
    for (const [id, snap] of huds) obj[id] = snap
    fs.writeFileSync(dataFile('hud-cache.json'), JSON.stringify(obj), 'utf8')
  } catch {
    // ignora
  }
}

const STATS_HISTORY_FILE = 'stats-history.json'
const statsHistory: { t: number; id: string; xpPerHour: number | null; goldPerHour: number | null }[] = []

function loadStatsHistory(): void {
  if (isTestMode) return
  try {
    const raw = JSON.parse(fs.readFileSync(dataFile(STATS_HISTORY_FILE), 'utf8'))
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (item && typeof item.t === 'number' && typeof item.id === 'string') {
          statsHistory.push({ t: item.t, id: item.id, xpPerHour: item.xpPerHour ?? null, goldPerHour: item.goldPerHour ?? null })
        }
      }
    }
  } catch {
    // sem historico
  }
}

function saveStatsHistory(): void {
  if (isTestMode) return
  try {
    fs.writeFileSync(dataFile(STATS_HISTORY_FILE), JSON.stringify(statsHistory), 'utf8')
  } catch {
    // ignora
  }
}

function sampleStatsHistory(): void {
  const now = Date.now()
  // Guarda 30 dias. O cartao mostra 7 dias; o CSV leva os 30.
  const cutoff = now - 30 * 24 * 60 * 60_000
  // remove antigos
  const firstKept = statsHistory.findIndex((item) => item.t >= cutoff)
  if (firstKept === -1) statsHistory.length = 0
  else if (firstKept > 0) statsHistory.splice(0, firstKept)
  for (const account of accounts) {
    const hud = huds.get(account.id)
    statsHistory.push({
      t: now,
      id: account.id,
      xpPerHour: hud?.xpPerHour ?? null,
      goldPerHour: hud?.goldPerHour ?? null,
    })
  }
  saveStatsHistory()
}

function loadState(): void {
  if (isTestMode) return
  try {
    const raw = JSON.parse(fs.readFileSync(dataFile('accounts.json'), 'utf8'))
    if (Array.isArray(raw?.accounts)) {
      accounts = raw.accounts
        .filter((a: Account) => typeof a?.id === 'string')
        .slice(0, MAX_ACCOUNTS)
        .map((a: Account) => ({
          id: a.id,
          label: typeof a.label === 'string' && a.label.trim() ? a.label : 'Conta',
          autoName: a.autoName !== false,
          muted: Boolean(a.muted),
          zoom: typeof a.zoom === 'number' && a.zoom >= 0.5 && a.zoom <= 2 ? a.zoom : 1,
          running: a.running !== false,
          selectors: {
            gold: typeof a?.selectors?.gold === 'string' ? a.selectors.gold : '',
            xp: typeof a?.selectors?.xp === 'string' ? a.selectors.xp : '',
          },
          lives: Array.isArray(a.lives)
            ? a.lives
                .map(parseLive)
                .filter((ref): ref is LiveRef => ref !== null)
                .slice(0, MAX_LIVES)
            : [],
          livesOn: Boolean(a.livesOn),
          proxy: typeof a.proxy === 'string' ? a.proxy.trim() : '',
        }))
    }
    if (raw?.layout === 'grid' || raw?.layout === 'spotlight' || raw?.layout === 'single') {
      layout = raw.layout
    }
    if (
      raw?.sidebarPosition === 'left' ||
      raw?.sidebarPosition === 'right' ||
      raw?.sidebarPosition === 'top' ||
      raw?.sidebarPosition === 'bottom'
    ) {
      sidebarPosition = raw.sidebarPosition
    }
    if (typeof raw?.compact === 'boolean') compact = raw.compact
    if (typeof raw?.autoBonus === 'boolean') autoBonus = raw.autoBonus
    if (typeof raw?.mainId === 'string' && raw.mainId.trim()) mainId = raw.mainId
    if (raw?.alerts) {
      alerts = {
        potions: intOrZero(raw.alerts.potions, 20),
        balls: intOrZero(raw.alerts.balls, 10),
        mode:
          raw.alerts.mode === 'painel' || raw.alerts.mode === 'notificacao'
            ? raw.alerts.mode
            : 'ambos',
      }
    }
  } catch {
    // primeiro uso: sem arquivo
  }
}

let saveTimer: NodeJS.Timeout | null = null
function saveState(): void {
  if (isTestMode) return
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    try {
      fs.writeFileSync(
        dataFile('accounts.json'),
        JSON.stringify({ accounts, layout, alerts, sidebarPosition, compact, autoBonus, mainId }, null, 2),
        'utf8',
      )
    } catch (err) {
      console.error('Falha ao salvar estado', err)
    }
  }, 250)
}

// Grava o arquivo agora, sem esperar o atraso de 250 ms.
function flushState(): void {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  if (isTestMode) return
  try {
    fs.writeFileSync(
      dataFile('accounts.json'),
      JSON.stringify({ accounts, layout, alerts, sidebarPosition, compact, autoBonus, mainId }, null, 2),
      'utf8',
    )
  } catch (err) {
    console.error('Falha ao salvar estado', err)
  }
}

// ---------- estado enviado para a interface ----------

function snapshot() {
  return {
    accounts: accounts.map((account) => {
      const rt = runtimes.get(account.id)
      return {
        ...account,
        status: rt?.status ?? 'stopped',
        title: rt?.title || account.label,
        url: rt?.url || '',
        hud: huds.get(account.id) ?? null,
        characterLevel: rt?.characterLevel ?? null,
        live: liveInfo.get(account.id) ?? null,
      }
    }),
    layout,
    mosaicOpen,
    alerts,
    sidebarPosition,
    compact,
    activeId,
    autoBonus,
    mainId,
    max: MAX_ACCOUNTS,
    keepAwake: keepAwakeId !== null,
    livesOpen: liveViews.size,
    parceiros: parceirosDoSite,
  }
}

function publish(): void {
  if (win && !win.isDestroyed()) win.webContents.send('accounts:state', snapshot())
}

// ---------- leitura do WebSocket do jogo (somente leitura) ----------
// O jogo recebe o estoque e o progresso pelo WebSocket. Ler esses quadros evita
// precisar abrir o inventario ou o Hunt Analyzer. Nada e enviado ao servidor.

// Tudo o que o card mostra de uma conta vem daqui.
interface Hunt {
  balls: number | null
  potions: number | null
  gold: number | null
  xp: number | null
  // O que rendeu e o que custou nos ultimos 15 minutos.
  events: { t: number; gold: number; xp: number }[]
  balance: number
  sessionXp: number
  ballValue: number | null
  potionValue: number | null
  pokemon: string | null
  pokemonDex: number | null
  pokemonLevel: number | null
  map: string | null
  mapDex: number | null
  boosts: { key: string; pct: number }[]
  boostsSeen: boolean
}

// Pokemon do time de uma conta, montado a partir dos quadros do WebSocket.
interface PokeInfo {
  id?: string | number
  name?: string
  speciesId?: number
  level?: number
  xp?: number
  leader?: boolean
  team?: boolean
}

const hunts = new Map<string, Hunt>()
const pokesByAccount = new Map<string, PokeInfo[]>()
const pokesChunkByAccount = new Map<
  string,
  { gen: number; total: number; parts: Map<number, PokeInfo[]> }
>()
// Pocos de cura do jogo (Small, Great, Ultra, Hyper e Ultimate Potion).
const POTION_ITEM_IDS = new Set([200, 201, 202, 203, 204])
// Bola infinita nunca acaba, entao nao entra na conta.
const INFINITE_BALL_IDS = new Set([7])
// Precos do catalogo do jogo.
const itemLootPrice = new Map<number, number>()
const potionShopPrice = new Map<number, number>()
const ballShopPrice = new Map<number, number>()
// A captura paga o preco de loja da especie (o mesmo valor do Hunt Analyzer).
const creatureCaptureGold = new Map<string, number>()
// Numero da pokedex de cada criatura. O card usa esse numero para achar a imagem.
const creatureDex = new Map<string, number>()
// O mesmo numero, com o nome sem acento, espaco ou pontuacao.
const creatureDexByKey = new Map<string, number>()
// Especie base de cada criatura. Formas especiais ("Ancient Hypno",
// "Magnetic Electabuzz") usam a imagem do pokemon base.
const creatureBase = new Map<string, { name: string; dex: number }>()
const creatureBaseById = new Map<number, { name: string; dex: number }>()
// Especies base da Pokedex: usadas para achar o sprite de mapas com sufixo.
let baseCreatureByKey = new Map<string, { name: string; dex: number }>()
let livePublishAt = 0

// Nome sem acento, espaco ou pontuacao: "Farfetch'd" e "Farfetchd" ficam iguais.
function nameKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

// Tira as palavras extras ("Ancient", "Magnetic", "Nightmare", "Alolan"...) ate
// achar uma especie base da Pokedex (numero ate 1025).
function findBaseCreature(
  name: string,
  baseByKey: Map<string, { name: string; dex: number }>,
  depth = 0,
): { name: string; dex: number } | null {
  const direct = baseByKey.get(nameKey(name))
  if (direct) return direct
  if (depth >= 3) return null
  const words = name.trim().split(/\s+/)
  if (words.length < 2) return null
  return (
    findBaseCreature(words.slice(1).join(' '), baseByKey, depth + 1) ??
    findBaseCreature(words.slice(0, -1).join(' '), baseByKey, depth + 1)
  )
}

// Nome do mapa vindo de um slug: "ancient_pupitar" vira "Ancient Pupitar".
function mapNameFromSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

// Numero da Pokedex do mapa. Ignora sufixos como Ancient e Brute para usar
// o sprite da especie base ("ancient_pupitar" usa o Pupitar).
async function loadCreatureCatalog(): Promise<void> {
  try {
    const response = await fetch('https://poke.idleworld.online/game/creatures.json')
    const raw = (await response.json()) as {
      creatures?: { name?: string; priceNpc?: number; sellValue?: number; pokeId?: number }[]
    }
    const creatures = raw.creatures || []
    for (const creature of creatures) {
      if (!creature.name) continue
      const key = creature.name.toLowerCase()
      creatureCaptureGold.set(creature.name, Number(creature.priceNpc) || Number(creature.sellValue) || 0)
      if (typeof creature.pokeId === 'number') {
        creatureDex.set(key, creature.pokeId)
        creatureDexByKey.set(nameKey(creature.name), creature.pokeId)
      }
    }
    const baseByKey = new Map<string, { name: string; dex: number }>()
    for (const creature of creatures) {
      if (!creature.name || typeof creature.pokeId !== 'number') continue
      if (creature.pokeId >= 1 && creature.pokeId <= 1025) {
        baseByKey.set(nameKey(creature.name), { name: creature.name, dex: creature.pokeId })
      }
    }
    for (const creature of creatures) {
      if (!creature.name) continue
      const base = findBaseCreature(creature.name, baseByKey)
      if (base) creatureBase.set(nameKey(creature.name), base)
      if (typeof creature.pokeId !== 'number') continue
      const byId =
        base ??
        (creature.pokeId >= 1 && creature.pokeId <= 1025
          ? { name: creature.name, dex: creature.pokeId }
          : null)
      if (byId) creatureBaseById.set(creature.pokeId, byId)
    }
    baseCreatureByKey = baseByKey
    // Mapas que chegaram antes do catalogo ganham o sprite agora.
    for (const [id, hunt] of hunts) {
      if (!hunt.map) continue
      hunt.mapDex = resolveMapDex(hunt.map)
      const hud = huds.get(id)
      if (hud) hud.mapDex = hunt.mapDex
    }
  } catch {
    // Sem catalogo a captura nao entra no ouro/h; o resto continua funcionando.
  }
}

// Nome e numero da Pokedex do pokemon base. Sem catalogo, mantem o que veio.
function resolveBasePokemon(
  name: string | null | undefined,
  dex: number | null | undefined,
): { name: string | null; dex: number | null } {
  if (name) {
    const hit = creatureBase.get(nameKey(name))
    if (hit) return { name: hit.name, dex: hit.dex }
  }
  if (typeof dex === 'number') {
    const hit = creatureBaseById.get(dex)
    if (hit) return { name: hit.name, dex: hit.dex }
    if (dex >= 1 && dex <= 1025) return { name: name || null, dex }
  }
  return { name: name || null, dex: typeof dex === 'number' ? dex : null }
}

// Numero da Pokedex de um mapa. Tira os sufixos ("Ancient", "Brute"...) para
// achar a especie base e o sprite certo no card.
function resolveMapDex(mapName: string): number | null {
  const key = nameKey(mapName)
  if (!key) return null
  const direct = creatureDexByKey.get(key)
  if (direct) return direct
  const base = findBaseCreature(mapName, baseCreatureByKey)
  if (base) return base.dex
  const known = creatureBase.get(key)
  return known ? known.dex : null
}

async function loadItemCatalog(): Promise<void> {
  try {
    const response = await fetch('https://poke.idleworld.online/game/items.json')
    const raw = (await response.json()) as {
      items?: { id?: number; npcPrice?: number; priceGold?: number }[]
    }
    for (const item of raw.items || []) {
      const id = Number(item.id)
      if (id <= 0) continue
      itemLootPrice.set(id, Number(item.npcPrice) || 0)
      if (POTION_ITEM_IDS.has(id) && typeof item.priceGold === 'number') {
        potionShopPrice.set(id, item.priceGold)
      }
    }
  } catch {
    // Sem catalogo o loot nao entra no ouro/h; o resto continua funcionando.
  }
}

function huntOf(account: Account): Hunt {
  let hunt = hunts.get(account.id)
  if (!hunt) {
    hunt = {
      balls: null,
      potions: null,
      gold: null,
      xp: null,
      events: [],
      balance: 0,
      sessionXp: 0,
      ballValue: null,
      potionValue: null,
      pokemon: null,
      pokemonDex: null,
      pokemonLevel: null,
      map: null,
      mapDex: null,
      boosts: [],
      boostsSeen: false,
    }
    hunts.set(account.id, hunt)
  }
  return hunt
}

// Soma o que rendeu (loot, captura) e o que custou (bolas, pocoes).
function addHuntEvent(account: Account, gold: number, xp = 0): void {
  if (!gold && !xp) return
  const hunt = huntOf(account)
  hunt.events.push({ t: Date.now(), gold, xp })
  const cutoff = Date.now() - 15 * 60_000
  hunt.events = hunt.events.filter((event) => event.t >= cutoff)
  hunt.balance += gold
  hunt.sessionXp += xp
}

function handleSocketFrame(account: Account, payload: string): void {
  if (payload.length > 200000 || payload.indexOf('"type"') === -1) return
  let message: {
    type?: string
    items?: { itemId?: number; quantity?: number }[]
    counts?: Record<string, number>
    catalog?: { id?: number; priceGold?: number }[]
    gold?: number
    totalXp?: number
    xpGained?: number
    success?: boolean
    speciesName?: string
    loot?: { itemId?: number; qty?: number }[]
    slug?: string
    name?: string
    label?: string
    boosts?: { key?: string; pct?: number }[]
    list?: PokeInfo[]
    gen?: number
    seq?: number
    total?: number
    poke?: PokeInfo
    id?: string | number
    level?: number
    xp?: number
    heroLooktype?: number
  }
  try {
    message = JSON.parse(payload)
  } catch {
    return
  }
  if (!message || typeof message !== 'object') return
  const hunt = huntOf(account)
  lastActivity.set(account.id, Date.now())

  if (message.type === 'inventory' && Array.isArray(message.items)) {
    let potions = 0
    let value = 0
    for (const item of message.items) {
      const id = Number(item && item.itemId)
      if (!POTION_ITEM_IDS.has(id)) continue
      const qty = Number(item.quantity) || 0
      potions += qty
      value += qty * (potionShopPrice.get(id) ?? 0)
    }
    if (hunt.potionValue !== null && value < hunt.potionValue) {
      addHuntEvent(account, value - hunt.potionValue)
    }
    hunt.potions = potions
    hunt.potionValue = value
  } else if (message.type === 'balls' && message.counts) {
    for (const ball of message.catalog || []) {
      if (ball && typeof ball.priceGold === 'number') ballShopPrice.set(Number(ball.id), ball.priceGold)
    }
    let balls = 0
    let value = 0
    for (const [key, qty] of Object.entries(message.counts)) {
      const id = Number(key)
      if (INFINITE_BALL_IDS.has(id)) continue
      const count = Number(qty) || 0
      balls += count
      value += count * (ballShopPrice.get(id) ?? 0)
    }
    if (hunt.ballValue !== null && value < hunt.ballValue) {
      addHuntEvent(account, value - hunt.ballValue)
    }
    hunt.balls = balls
    hunt.ballValue = value
    if (typeof message.gold === 'number') hunt.gold = message.gold
  } else if (message.type === 'field-kill') {
    let loot = 0
    for (const drop of message.loot || []) {
      loot += (Number(drop && drop.qty) || 0) * (itemLootPrice.get(Number(drop && drop.itemId)) ?? 0)
    }
    if (typeof message.totalXp === 'number') hunt.xp = message.totalXp
    addHuntEvent(account, loot, Number(message.xpGained) || 0)
  } else if (message.type === 'catch-result' && message.success) {
    addHuntEvent(account, creatureCaptureGold.get(String(message.speciesName)) ?? 0)
  } else if (message.type === 'hunt-resume' || message.type === 'field-init') {
    // A hunt e o mapa onde o personagem esta. O nome vem pronto ou do slug.
    const slug = typeof message.slug === 'string' ? message.slug.trim() : ''
    const rawName = typeof message.name === 'string' ? message.name.trim() : ''
    const displayName = rawName && !/[_-]/.test(rawName) ? rawName : mapNameFromSlug(rawName || slug)
    hunt.map = displayName || null
    hunt.mapDex = displayName ? resolveMapDex(displayName) : null
  } else if (message.type === 'boosts' && Array.isArray(message.boosts)) {
    hunt.boosts = message.boosts
      .filter((boost) => boost && typeof boost.key === 'string')
      .map((boost) => ({ key: String(boost.key), pct: Number(boost.pct) || 0 }))
    hunt.boostsSeen = true
    checkStreamBonus(account)
    checkCastBonus(account)
  } else if (message.type === 'city-joined') {
    // Cidade tambem e mapa. O nome vem no rotulo da cidade.
    const city = typeof message.label === 'string' && message.label.trim() ? message.label.trim() : ''
    if (city) hunt.map = city
    hunt.mapDex = city ? resolveMapDex(city) : null
  } else if (message.type === 'pokes-chunk') {
    // O time vem em pedacos. Junta tudo e usa so quando o ultimo chega.
    const gen = Number(message.gen) || 0
    const seq = Number(message.seq) || 0
    const total = Number(message.total) || 0
    if (total <= 0) return
    const part = Array.isArray(message.list) ? message.list : []
    let chunk = pokesChunkByAccount.get(account.id)
    if (!chunk || chunk.gen !== gen) {
      chunk = { gen, total, parts: new Map() }
      pokesChunkByAccount.set(account.id, chunk)
    }
    chunk.parts.set(seq, part)
    if (chunk.parts.size < chunk.total) return
    const list: PokeInfo[] = []
    for (let i = 0; i < chunk.total; i += 1) list.push(...(chunk.parts.get(i) ?? []))
    pokesChunkByAccount.delete(account.id)
    applyPokeList(account, list)
    return
  } else if (message.type === 'pokes' && Array.isArray(message.list)) {
    applyPokeList(account, message.list)
    return
  } else if (message.type === 'poke-delta' && message.poke && typeof message.poke === 'object') {
    const list = (pokesByAccount.get(account.id) ?? []).slice()
    const index = list.findIndex((poke) => poke && poke.id === message.poke!.id)
    if (index >= 0) list[index] = { ...list[index], ...message.poke }
    else {
      const teamCount = list.filter((poke) => poke && poke.team).length
      list.splice(teamCount, 0, message.poke)
    }
    applyPokeList(account, list)
    return
  } else if (message.type === 'poke-xp' && message.id !== undefined && typeof message.level === 'number') {
    const list = (pokesByAccount.get(account.id) ?? []).slice()
    const index = list.findIndex((poke) => poke && poke.id === message.id)
    if (index < 0) return
    const current = list[index]
    list[index] = {
      ...current,
      xp: typeof message.xp === 'number' ? message.xp : current.xp,
      level: Math.max(Number(current.level) || 0, message.level),
    }
    applyPokeList(account, list)
    return
  } else {
    return
  }
  applyHunt(account)
}

// Pokemon ativo = o lider da equipe. O nome e a imagem usam a especie base.
function applyPokeList(account: Account, list: PokeInfo[]): void {
  pokesByAccount.set(account.id, list)
  const lead = list.find((poke) => poke && poke.leader) ?? list.find((poke) => poke && poke.team) ?? list[0]
  const hunt = huntOf(account)
  if (lead) {
    const base = resolveBasePokemon(lead.name, typeof lead.speciesId === 'number' ? lead.speciesId : null)
    if (base.name) hunt.pokemon = base.name
    if (base.dex !== null) hunt.pokemonDex = base.dex
    hunt.pokemonLevel =
      typeof lead.level === 'number' && Number.isFinite(lead.level) ? Math.floor(lead.level) : null
  }
  applyHunt(account)
}

// Escreve o estado da conta no card e avisa quando um item acaba.
function applyHunt(account: Account): void {
  const hunt = huntOf(account)
  const first = hunt.events[0]
  const last = hunt.events[hunt.events.length - 1]
  const hours = first && last ? (last.t - first.t) / 3_600_000 : 0
  const rate = (key: 'gold' | 'xp'): number | null => {
    if (!first || !last || hours < 0.02) return null
    return hunt.events.reduce((sum, event) => sum + event[key], 0) / hours
  }
  if (hunt.gold !== null || hunt.xp !== null || hunt.balls !== null || hunt.potions !== null) {
    lastGoodRead.set(account.id, Date.now())
  }
  huds.set(account.id, {
    gold: hunt.gold,
    xp: hunt.xp,
    goldPerHour: rate('gold'),
    xpPerHour: rate('xp'),
    balance: hunt.balance,
    sessionXp: hunt.sessionXp,
    balls: hunt.balls,
    potions: hunt.potions,
    pokemon: hunt.pokemon,
    pokemonDex: hunt.pokemonDex,
    pokemonLevel: hunt.pokemonLevel,
    map: hunt.map,
    mapDex: hunt.mapDex,
    boosts: hunt.boosts,
    boostsSeen: hunt.boostsSeen,
    updatedAt: Date.now(),
  })
  checkAlerts(account)
  if (Date.now() - livePublishAt > 1000) {
    livePublishAt = Date.now()
    publish()
  }
}

// Escuta os quadros do WebSocket com o depurador do proprio Electron.
function watchSocket(account: Account, wc: WebContents): void {
  const onMessage = (
    _event: unknown,
    method: string,
    params: { response?: { payloadData?: string } },
  ): void => {
    if (method !== 'Network.webSocketFrameReceived') return
    const payload = params && params.response && params.response.payloadData
    if (typeof payload !== 'string' || payload.charAt(0) !== '{') return
    handleSocketFrame(account, payload)
  }
  const attach = (): void => {
    try {
      if (!wc.debugger.isAttached()) wc.debugger.attach('1.3')
      void wc.debugger.sendCommand('Network.enable').catch(() => {})
    } catch {
      // Sem depurador o card fica sem os numeros desta conta.
    }
  }
  // O ouvinte entra uma vez so. Se entrar a cada carga, cada quadro conta duas vezes.
  wc.debugger.on('message', onMessage)
  attach()
  wc.on('did-finish-load', attach)
}

// Le o nome e o nivel do personagem pela sessao do jogo. So leitura.
const NAME_SCRIPT = `(() => {
  try {
    const tokens = JSON.parse(sessionStorage.getItem('pokeweb:tokens') || '{}')
    if (!tokens.accessToken) return Promise.resolve('')
    return fetch('/api/characters/me', { headers: { Authorization: 'Bearer ' + tokens.accessToken } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const c = j && j.character
        if (!c) return ''
        return JSON.stringify({
          name: typeof c.name === 'string' ? c.name : '',
          level: Number(c.level) || null,
        })
      })
      .catch(() => '')
  } catch {
    return Promise.resolve('')
  }
})()`

async function readCharacterName(account: Account, wc: WebContents): Promise<void> {
  const rt = runtimes.get(account.id)
  if (!rt || rt.nameReading) return
  const now = Date.now()
  if (rt.infoAt && now - rt.infoAt < 30000) return
  rt.nameReading = true
  rt.infoAt = now
  let raw = ''
  try {
    raw = String(await wc.executeJavaScript(NAME_SCRIPT))
  } catch {
    raw = ''
  }
  rt.nameReading = false
  let name = ''
  let level: number | null = null
  try {
    const info = JSON.parse(raw) as { name?: unknown; level?: unknown }
    name = typeof info.name === 'string' ? info.name : ''
    level = typeof info.level === 'number' && Number.isFinite(info.level) && info.level > 0 ? Math.floor(info.level) : null
  } catch {
    name = raw
  }
  name = name.trim().slice(0, 40)
  if (level !== null && rt.characterLevel !== level) {
    rt.characterLevel = level
    publish()
  }
  if (!name) return
  if (!account.autoName || account.label === name) return
  account.label = name
  saveState()
  publish()
}

// O bonus de live vale para a familia inteira e muda o XP de cada abate.
// Se ele fica desligado, o aviso entra uma vez por hora.
const streamOff = new Map<string, { since: number; warnedAt: number }>()

function checkStreamBonus(account: Account): void {
  const hunt = hunts.get(account.id)
  if (!hunt || !hunt.boostsSeen) return
  const now = Date.now()
  const on = hunt.boosts.some((boost) => boost.key === 'stream')
  const state = streamOff.get(account.id)
  if (on) {
    streamOff.delete(account.id)
    return
  }
  const next = state ?? { since: now, warnedAt: 0 }
  if (now - next.since >= 10 * 60_000 && now - next.warnedAt >= 60 * 60_000) {
    next.warnedAt = now
    notify(`${account.label}: bônus de live desligado. Assiste uma live oficial para ganhar mais XP.`)
  }
  streamOff.set(account.id, next)
}

// Avisa uma vez quando o item passa do limite e volta a avisar quando sobe de novo.
function checkAlerts(account: Account): void {
  const hud = huds.get(account.id)
  if (!hud) return
  const state = alertFired.get(account.id) ?? { potions: false, balls: false }
  const items = [
    { key: 'potions' as const, value: hud.potions, limit: alerts.potions, name: 'poções' },
    { key: 'balls' as const, value: hud.balls, limit: alerts.balls, name: 'bolas' },
  ]
  for (const item of items) {
    if (item.limit <= 0 || item.value === null) continue
    if (item.value > item.limit) {
      state[item.key] = false
      continue
    }
    if (state[item.key]) continue
    state[item.key] = true
    notify(`${account.label}: só ${item.value} ${item.name} (alerta em ${item.limit}).`)
  }
  alertFired.set(account.id, state)
}

function notify(message: string): void {
  if (alerts.mode !== 'notificacao' && win && !win.isDestroyed()) {
    win.webContents.send('app:log', message)
  }
  if (alerts.mode !== 'painel' && Notification.isSupported()) {
    new Notification({ title: 'Poke Idle Manager', body: message }).show()
  }
}

// ---------- views das contas ----------

function setStatus(account: Account, next: Status): void {
  const rt = runtimes.get(account.id)
  if (!rt || rt.status === next) return
  const previous = rt.status
  rt.status = next
  const needsAttention = next === 'offline' || next === 'crashed' || next === 'login'
  if (needsAttention && previous !== 'loading' && Notification.isSupported()) {
    const message =
      next === 'login'
        ? `${account.label} precisa de login.`
        : next === 'offline'
          ? `${account.label} perdeu a conexao. Tentando reconectar.`
          : `${account.label} travou. Reiniciando.`
    new Notification({ title: 'Poke Idle Manager', body: message }).show()
  }
}

function scheduleReconnect(account: Account, delay = 6000): void {
  const rt = runtimes.get(account.id)
  if (!rt) return
  if (rt.timer) clearTimeout(rt.timer)
  rt.retries += 1
  const wait = Math.min(delay * rt.retries, 60000)
  rt.timer = setTimeout(() => {
    rt.timer = null
    if (!accounts.find((a) => a.id === account.id)?.running) return
    void rt.view.webContents.loadURL(GAME_URL)
  }, wait)
}

function attach(account: Account): void {
  if (!win) return
  const ses = session.fromPartition(partitionOf(account))
  ses.setUserAgent(chromeUserAgent())
  if (account.proxy) {
    void ses.setProxy({ proxyRules: account.proxy }).catch(() => {})
  }

  const view = new WebContentsView({
    webPreferences: {
      partition: partitionOf(account),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  })
  const wc = view.webContents
  wc.setAudioMuted(account.muted)
  wc.setZoomFactor(account.zoom)

  const rt: Runtime = {
    view,
    status: 'loading',
    title: account.label,
    url: '',
    retries: 0,
    timer: null,
    nameReading: false,
    characterLevel: null,
    infoAt: 0,
    infoTimer: null,
    restoring: false,
    restoreTimer: null,
  }
  runtimes.set(account.id, rt)
  watchSocket(account, wc)
  // Atualiza o nivel do personagem de tempos em tempos.
  rt.infoTimer = setInterval(() => {
    if (account.running) void readCharacterName(account, wc)
  }, 120000)

  wc.on('did-start-loading', () => {
    // Subframes do jogo tambem disparam este evento: nao deixa o status preso.
    if (!wc.getURL() || wc.getURL().startsWith('about:')) setStatus(account, 'loading')
    publish()
  })
  wc.on('did-finish-load', () => {
    const url = wc.getURL()
    rt.url = url
    rt.retries = 0
    const isLogin = /\/login/i.test(url)
    const isGamePage = Boolean(url) && !url.startsWith('about:')
    // Carga vazia ou tela de login: libera a devolucao da sessao para depois.
    if (!isGamePage || isLogin) stopRestore(rt)
    setStatus(account, isLogin ? 'login' : 'ok')
    publish()
    // O nome do personagem so existe depois do login no jogo.
    if (!isLogin) {
      setTimeout(() => void readCharacterName(account, wc), 3000)
      void saveGameTokens(account, wc)
    }
    // Depois de reiniciar o app, devolve a sessao salva do jogo.
    // Conta parada (about:blank) nao carrega o jogo de novo.
    if (account.running && isGamePage) void restoreGameTokens(account, wc)
  })
  // O jogo as vezes passa por /login e volta para /play sem recarregar a
  // pagina inteira. Sem isso o card fica preso em "Precisa de login".
  const syncStatusToUrl = (url: string): void => {
    if (!url || url.startsWith('about:')) return
    rt.url = url
    setStatus(account, /\/login/i.test(url) ? 'login' : 'ok')
    publish()
    if (!/\/login/i.test(url)) setTimeout(() => void readCharacterName(account, wc), 3000)
  }
  wc.on('did-navigate', (_event, url) => {
    syncStatusToUrl(url)
  })
  wc.on('did-navigate-in-page', (_event, url, isMainFrame) => {
    if (isMainFrame) syncStatusToUrl(url)
  })
  wc.on('did-fail-load', (_event, code, _desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3) return
    stopRestore(rt)
    rt.url = url
    setStatus(account, 'offline')
    scheduleReconnect(account)
    publish()
  })
  wc.on('render-process-gone', () => {
    setStatus(account, 'crashed')
    scheduleReconnect(account, 4000)
    publish()
  })
  wc.on('page-title-updated', (_event, title) => {
    rt.title = title
    publish()
  })
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    if (input.control && !input.shift && /^[1-9]$/.test(input.key)) {
      const target = accounts[Number(input.key) - 1]
      if (target) {
        event.preventDefault()
        focusAccount(target.id)
      }
    } else if (input.control && input.shift && input.key.toLowerCase() === 'l') {
      event.preventDefault()
      cycleLayout()
    } else if (input.control && !input.shift && input.key.toLowerCase() === 'r') {
      event.preventDefault()
      void wc.loadURL(wc.getURL() || GAME_URL)
    } else if (input.key === 'Escape') {
      event.preventDefault()
      win?.webContents.focus()
    }
  })

  win.contentView.addChildView(view)
  placeViews()
  if (account.running) void wc.loadURL(GAME_URL)
}

function detach(accountId: string): void {
  const rt = runtimes.get(accountId)
  if (!rt) return
  clearRuntimeTimers(rt)
  try {
    if (rt.view.webContents.debugger.isAttached()) rt.view.webContents.debugger.detach()
  } catch {
    // Segue sem o depurador.
  }
  if (win) win.contentView.removeChildView(rt.view)
  ;(rt.view.webContents as unknown as { close?: () => void }).close?.()
  closeAccountLives(accountId)
  runtimes.delete(accountId)
  huds.delete(accountId)
  hunts.delete(accountId)
}

function hideView(view: WebContentsView, rect: Rect): void {
  view.setVisible(false)
  view.setBounds(rect)
}

function showView(view: WebContentsView, rect: Rect): void {
  // Modal aberto: a view fica escondida para nao cobrir o painel.
  view.setVisible(!overlayOpen)
  view.setBounds(rect)
}

// ---------- layout ----------

const GAP = 6

function layoutRects(visible: Account[]): Map<string, Rect> {
  const rects = new Map<string, Rect>()
  const n = visible.length
  if (n === 0 || stage.width < 10 || stage.height < 10) return rects
  const { x, y, width, height } = stage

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

  if (layout === 'single') {
    const only = visible.find((a) => a.id === activeId) ?? visible[0]
    rects.set(only.id, cell(0, 0, 1, 1))
    return rects
  }

  if (layout === 'spotlight' && n > 1) {
    const main = visible.find((a) => a.id === activeId) ?? visible[0]
    const side = visible.filter((a) => a.id !== main.id)
    const sideWidth = Math.round((width - GAP * 3) * 0.32)
    rects.set(main.id, {
      x: Math.round(x + GAP),
      y: Math.round(y + GAP),
      width: Math.round(width - sideWidth - GAP * 3),
      height: Math.round(height - GAP * 2),
    })
    const sideH = (height - GAP * (side.length + 1)) / side.length
    side.forEach((account, index) => {
      rects.set(account.id, {
        x: Math.round(x + width - sideWidth - GAP),
        y: Math.round(y + GAP + index * (sideH + GAP)),
        width: sideWidth,
        height: Math.round(sideH),
      })
    })
    return rects
  }

  const cols = n <= 1 ? 1 : 2
  const rows = Math.ceil(n / cols)
  visible.forEach((account, index) => {
    const row = Math.floor(index / cols)
    const col = index % cols
    const itemsInRow = Math.min(cols, n - row * cols)
    if (itemsInRow === 1 && cols > 1) {
      rects.set(account.id, cell(0, row, 1, rows, cols))
    } else {
      rects.set(account.id, cell(col, row, cols, rows))
    }
  })
  return rects
}

function placeViews(): void {
  if (!win) return
  const visible = accounts.filter((a) => a.running)
  const rects = layoutRects(visible)
  for (const account of accounts) {
    const rt = runtimes.get(account.id)
    if (!rt) continue
    const rect = rects.get(account.id)
    if (rect) showView(rt.view, rect)
    else hideView(rt.view, { x: stage.x, y: stage.y, width: 0, height: 0 })
  }
}

function focusAccount(id: string): void {
  const account = accounts.find((a) => a.id === id)
  if (!account) return
  if (!account.running) {
    account.running = true
    const rt = runtimes.get(account.id)
    if (rt) void rt.view.webContents.loadURL(GAME_URL)
    saveState()
  }
  activeId = id
  placeViews()
  runtimes.get(id)?.view.webContents.focus()
  publish()
}

function cycleLayout(): void {
  layout = layout === 'grid' ? 'spotlight' : layout === 'spotlight' ? 'single' : 'grid'
  saveState()
  placeViews()
  publish()
}

// ---------- IPC ----------

function addAccount(): Account | null {
  if (accounts.length >= MAX_ACCOUNTS) return null
  const account: Account = {
    id: randomUUID().slice(0, 8),
    label: `Conta ${accounts.length + 1}`,
    autoName: true,
    muted: false,
    zoom: 1,
    running: true,
    selectors: { gold: '', xp: '' },
    lives: [],
    livesOn: false,
    proxy: '',
  }
  accounts.push(account)
  attach(account)
  activeId = account.id
  saveState()
  placeViews()
  publish()
  return account
}

function removeAccount(id: string): void {
  forgetGameTokens(id)
  detach(id)
  accounts = accounts.filter((a) => a.id !== id)
  if (activeId === id) activeId = accounts[0]?.id ?? null
  if (mainId === id) mainId = null
  autoSeq += 1
  saveState()
  placeViews()
  publish()
}

function moveAccount(id: string, beforeId: string | null): void {
  const index = accounts.findIndex((a) => a.id === id)
  if (index < 0) return
  const [moved] = accounts.splice(index, 1)
  if (beforeId === null) {
    accounts.push(moved)
  } else {
    const target = accounts.findIndex((a) => a.id === beforeId)
    if (target < 0) accounts.push(moved)
    else accounts.splice(target, 0, moved)
  }
  saveState()
  placeViews()
  publish()
}

function updateAccount(id: string, patch: Partial<Account>): void {
  const account = accounts.find((a) => a.id === id)
  if (!account) return
  if (typeof patch.label === 'string' && patch.label.trim()) {
    account.label = patch.label.trim().slice(0, 40)
    // Nome escolhido a mao nao e trocado pelo nome do personagem.
    account.autoName = false
  }
  if (typeof patch.muted === 'boolean') {
    account.muted = patch.muted
    runtimes.get(id)?.view.webContents.setAudioMuted(patch.muted)
  }
  if (typeof patch.zoom === 'number') {
    account.zoom = Math.min(2, Math.max(0.5, Math.round(patch.zoom * 10) / 10))
    runtimes.get(id)?.view.webContents.setZoomFactor(account.zoom)
  }
  if (typeof patch.proxy === 'string') {
    account.proxy = patch.proxy.trim()
    const ses = session.fromPartition(partitionOf(account))
    void ses.setProxy({ proxyRules: account.proxy || 'direct://' }).catch(() => {})
  }
  if (patch.selectors && typeof patch.selectors === 'object') {
    const next = patch.selectors as { gold?: unknown; xp?: unknown }
    account.selectors = {
      gold: typeof next.gold === 'string' ? next.gold.trim() : account.selectors.gold,
      xp: typeof next.xp === 'string' ? next.xp.trim() : account.selectors.xp,
    }
    huds.delete(account.id)
  }
  if (typeof patch.running === 'boolean' && patch.running !== account.running) {
    account.running = patch.running
    const rt = runtimes.get(id)
    if (rt && !patch.running) {
      setStatus(account, 'stopped')
      if (rt.timer) clearTimeout(rt.timer)
      void rt.view.webContents.loadURL('about:blank')
    }
    if (rt && patch.running) void rt.view.webContents.loadURL(GAME_URL)
  }
  saveState()
  placeViews()
  publish()
}

async function clearSession(id: string): Promise<void> {
  const account = accounts.find((a) => a.id === id)
  if (!account) return
  const ses = session.fromPartition(partitionOf(account))
  await ses.clearStorageData()
  await ses.clearCache()
  forgetGameTokens(id)
  hunts.delete(id)
  huds.delete(id)
  sendToRendererLog(`Sessao da ${account.label} apagada`)
  const rt = runtimes.get(id)
  if (rt) void rt.view.webContents.loadURL(GAME_URL)
  publish()
}

function sendToRendererLog(message: string): void {
  win?.webContents.send('app:log', message)
}

function startKeepAwake(): void {
  if (keepAwakeId === null) keepAwakeId = powerSaveBlocker.start('prevent-app-suspension')
}

function stopKeepAwake(): void {
  if (keepAwakeId !== null && powerSaveBlocker.isStarted(keepAwakeId)) {
    powerSaveBlocker.stop(keepAwakeId)
  }
  keepAwakeId = null
}

// Valida o arquivo de backup antes de trocar o accounts.json.
// O loadState completa os campos que faltam; aqui so olha o que quebra a lista.
function validateImportedConfig(
  raw: string,
): { ok: true; data: Record<string, unknown> } | { ok: false; error: string } {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'Arquivo JSON invalido.' }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: 'Formato de backup invalido.' }
  }
  const obj = data as Record<string, unknown>
  if (!Array.isArray(obj.accounts)) {
    return { ok: false, error: 'Backup sem lista de contas.' }
  }
  if (obj.accounts.length > MAX_ACCOUNTS) {
    return { ok: false, error: `O backup tem mais de ${MAX_ACCOUNTS} contas.` }
  }
  const seen = new Set<string>()
  for (const item of obj.accounts) {
    const acc = item as { id?: unknown }
    if (!acc || typeof acc !== 'object' || typeof acc.id !== 'string' || !acc.id.trim()) {
      return { ok: false, error: 'Conta sem id valido no backup.' }
    }
    if (seen.has(acc.id)) return { ok: false, error: 'Conta repetida no backup.' }
    seen.add(acc.id)
  }
  return { ok: true, data: obj }
}

function registerIpc(): void {
  ipcMain.handle('state:get', () => snapshot())
  ipcMain.handle('account:add', () => {
    const account = addAccount()
    return account ? { ok: true, id: account.id } : { ok: false, error: `Limite de ${MAX_ACCOUNTS} contas.` }
  })
  ipcMain.handle('account:remove', (_event, id: string) => removeAccount(id))
  ipcMain.handle('account:move', (_event, payload: { id: string; beforeId: string | null }) => {
    if (typeof payload?.id !== 'string') return snapshot()
    moveAccount(payload.id, typeof payload.beforeId === 'string' ? payload.beforeId : null)
    return snapshot()
  })
  ipcMain.handle('account:update', (_event, payload: { id: string; patch: Partial<Account> }) => {
    updateAccount(payload.id, payload.patch)
    return snapshot()
  })
  ipcMain.handle('account:reload', (_event, id: string) => {
    const rt = runtimes.get(id)
    if (rt) void rt.view.webContents.loadURL(GAME_URL)
  })
  ipcMain.handle('account:reload-all', () => {
    for (const [id, rt] of runtimes) {
      const account = accounts.find((a) => a.id === id)
      if (account?.running) void rt.view.webContents.loadURL(GAME_URL)
    }
  })
  ipcMain.handle('account:clear-session', (_event, id: string) => clearSession(id))
  ipcMain.handle('account:focus', (_event, id: string) => focusAccount(id))
  ipcMain.handle('layout:set', (_event, mode: LayoutMode) => {
    if (mode === 'grid' || mode === 'spotlight' || mode === 'single') {
      layout = mode
      saveState()
      placeViews()
      publish()
      contaEnviarAjustes()
    }
    return snapshot()
  })
  ipcMain.handle('sidebar:position', (_event, value: SidebarPosition) => {
    if (value === 'left' || value === 'right' || value === 'top' || value === 'bottom') {
      sidebarPosition = value
      saveState()
      publish()
      contaEnviarAjustes()
    }
    return snapshot()
  })
  ipcMain.handle('sidebar:compact', (_event, value: boolean) => {
    compact = Boolean(value)
    saveState()
    publish()
    contaEnviarAjustes()
    return snapshot()
  })
  ipcMain.handle('alerts:set', (_event, patch: Partial<AlertSettings>) => {
    alerts = {
      potions: intOrZero(patch?.potions, alerts.potions),
      balls: intOrZero(patch?.balls, alerts.balls),
      mode:
        patch?.mode === 'painel' || patch?.mode === 'notificacao' || patch?.mode === 'ambos'
          ? patch.mode
          : alerts.mode,
    }
    saveState()
    publish()
    contaEnviarAjustes()
    return snapshot()
  })
  ipcMain.on('stage:set', (_event, rect: Rect) => {
    stage.x = Math.round(rect.x)
    stage.y = Math.round(rect.y)
    stage.width = Math.round(rect.width)
    stage.height = Math.round(rect.height)
    placeViews()
    placeLives()
  })
  ipcMain.handle('app:keepawake', (_event, on: boolean) => {
    if (on) startKeepAwake()
    else stopKeepAwake()
    publish()
    return snapshot()
  })
  ipcMain.handle('account:diagnose', async (_event, id: string) => {
    const account = accounts.find((item) => item.id === id)
    const rt = runtimes.get(id)
    if (!account || !rt) return { ok: false, error: 'Conta nao encontrada' }
    try {
      const result = await rt.view.webContents.executeJavaScript(
        readerScriptFor({ gold: account.selectors.gold, xp: account.selectors.xp, debug: true }),
      )
      const file = path.join(app.getPath('temp'), 'poke-idle-hud-' + id + '.txt')
      fs.writeFileSync(
        file,
        JSON.stringify({ conta: account.label, url: rt.view.webContents.getURL(), ...result }, null, 2),
        'utf8',
      )
      shell.showItemInFolder(file)
      return { ok: true, file }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
  ipcMain.handle(
    'lives:set',
    (_event, payload: { id?: unknown; lives?: unknown; on?: unknown }) => {
      const account = accounts.find((item) => item.id === payload?.id)
      if (!account) return snapshot()
      if (Array.isArray(payload.lives)) {
        const seen = new Set<string>()
        const next: LiveRef[] = []
        for (const raw of payload.lives) {
          const ref = parseLive(raw)
          if (!ref) continue
          const key = ref.platform + '|' + ref.login
          if (seen.has(key)) continue
          seen.add(key)
          next.push(ref)
        }
        account.lives = next.slice(0, MAX_LIVES)
      }
      if (typeof payload.on === 'boolean') account.livesOn = payload.on
      if (account.lives.length === 0) account.livesOn = false
      saveState()
      syncLives(account)
      void refreshLiveInfo(account)
      return snapshot()
    },
  )
  ipcMain.handle('lives:partners', async (_event, id: string) => {
    const account = accounts.find((item) => item.id === id)
    if (!account) return { error: 'Conta nao encontrada' }
    try {
      return await readPartners(account)
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  })
  ipcMain.handle('lives:auto', (_event, on: boolean) => {
    autoBonus = Boolean(on)
    autoSeq += 1
    saveState()
    if (autoBonus) {
      if (!mainId) mainId = pickMain()?.id ?? null
      startAutoBonus()
      void applyAutoBonus()
    } else if (autoTimer) {
      clearInterval(autoTimer)
      autoTimer = null
    }
    publish()
    contaEnviarAjustes()
    return snapshot()
  })
  ipcMain.handle('lives:main', (_event, id: string) => {
    if (!accounts.some((item) => item.id === id)) return snapshot()
    // So uma conta abre lives no auto bonus: a anterior fecha as dela.
    const previous = accounts.find((item) => item.id === mainId)
    if (previous && previous.id !== id && previous.livesOn) {
      previous.livesOn = false
      syncLives(previous)
    }
    mainId = id
    autoSeq += 1
    saveState()
    if (autoBonus) void applyAutoBonus()
    publish()
    return snapshot()
  })
  ipcMain.handle('lives:login', (_event, payload: { id: string; platform: string }) => {
    const account = accounts.find((item) => item.id === payload?.id)
    if (!account) return
    openLiveLogin(account, payload.platform === 'kick' ? 'kick' : 'twitch')
  })
  ipcMain.handle('lives:mosaic', (_event, open: boolean) => {
    setMosaic(Boolean(open))
    return snapshot()
  })
  ipcMain.handle('lives:refresh', async (_event, id: string) => {
    const account = accounts.find((item) => item.id === id)
    if (account) await refreshLiveInfo(account)
    for (const rt of liveViews.values()) {
      if (!account || rt.accountId === account.id) {
        void rt.view.webContents.loadURL(LIVE_URL[rt.platform] + rt.login)
      }
    }
    return snapshot()
  })
  ipcMain.handle('app:metrics', () => collectMetrics())
  // Conta o clique no parceiro. O site soma no contadores.json do painel.
  ipcMain.handle('app:contar', async (_event, payload: { tipo?: string; id?: string }) => {
    const tipo = payload?.tipo === 'download' ? 'download' : 'parceiro'
    const id = String(payload?.id || '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
    if (!id) return { ok: false }
    const url = process.env.PIM_CONTAR_URL || 'https://pokeidlemanager.com/contar.php'
    try {
      const resposta = await net.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ tipo, id, origem: 'app' }),
      })
      return { ok: resposta.ok }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
  ipcMain.handle('app:check-update', async () => {
    // Endereco do aviso de versao nova. O .env pode trocar; sem ele, usa o site.
    const url = process.env.PIM_UPDATE_URL || 'https://pokeidlemanager.com/latest.json'
    if (!url) return { ok: false, error: 'PIM_UPDATE_URL nao definido' }
    try {
      const response = await net.fetch(url)
      if (!response.ok) return { ok: false, error: 'HTTP ' + response.status }
      const data = (await response.json()) as { version?: string; url?: string }
      const current = app.getVersion()
      if (data.version && data.version !== current) {
        return { ok: true, available: true, version: data.version, url: data.url || '' }
      }
      return { ok: true, available: false, version: data.version || current }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
  // Baixa o instalador da versao nova e guarda na pasta temporaria.
  ipcMain.handle('app:download-update', async (_event, payload: { url?: string; version?: string }) => {
    const url = String(payload?.url || '')
    if (!urlDeAtualizacaoPermitida(url)) return { ok: false, error: 'Endereco de atualizacao invalido.' }
    const versao = String(payload?.version || 'nova').replace(/[^0-9.]/g, '') || 'nova'
    const destino = path.join(app.getPath('temp'), 'PokeIdleManager-Setup-' + versao + '.exe')
    try {
      const resposta = await net.fetch(url)
      if (!resposta.ok || !resposta.body) return { ok: false, error: 'HTTP ' + resposta.status }
      const total = Number(resposta.headers.get('content-length') || 0)
      const leitor = resposta.body.getReader()
      const partes: Buffer[] = []
      let recebido = 0
      let ultimoAviso = 0
      for (;;) {
        const { done, value } = await leitor.read()
        if (done) break
        if (!value) continue
        partes.push(Buffer.from(value))
        recebido += value.length
        const agora = Date.now()
        if (agora - ultimoAviso > 250) {
          ultimoAviso = agora
          win?.webContents.send('update:progress', { recebido, total })
        }
      }
      const dados = Buffer.concat(partes)
      // O instalador tem cerca de 84 MB. Um arquivo pequeno e erro de rede.
      if (dados.length < 20_000_000) return { ok: false, error: 'Arquivo incompleto.' }
      fs.writeFileSync(destino, dados)
      win?.webContents.send('update:progress', { recebido: dados.length, total: dados.length })
      logLine('Atualizacao baixada: ' + destino + ' (' + dados.length + ' bytes)')
      return { ok: true, file: destino, bytes: dados.length }
    } catch (error) {
      logLine('Falha ao baixar atualizacao: ' + String(error))
      return { ok: false, error: String(error) }
    }
  })
  // Abre o instalador baixado e fecha o app. O instalador faz o resto.
  ipcMain.handle('app:install-update', (_event, file: string) => {
    if (typeof file !== 'string' || !/\.exe$/i.test(file) || !fs.existsSync(file)) {
      return { ok: false, error: 'Arquivo do instalador nao encontrado.' }
    }
    try {
      const filho = spawn(file, ['/S'], { detached: true, stdio: 'ignore' })
      filho.unref()
      logLine('Instalador aberto: ' + file)
      setTimeout(() => void quitApp(), 2000)
      return { ok: true }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
  ipcMain.handle('stats:history', (_event, id: string) => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60_000
    return statsHistory.filter((s) => s.id === id && s.t >= cutoff)
  })
  // Exporta o historico de 30 dias em CSV. O ponto e virgula abre no Excel em portugues.
  ipcMain.handle('stats:export', async () => {
    const corte = Date.now() - 30 * 24 * 60 * 60_000
    const nomes = new Map(accounts.map((a) => [a.id, a.label]))
    const linhas = ['data_hora;conta;xp_por_hora;ouro_por_hora']
    for (const s of statsHistory) {
      if (s.t < corte) continue
      const data = new Date(s.t).toISOString().replace('T', ' ').slice(0, 16)
      const nome = (nomes.get(s.id) || s.id).replace(/;/g, ',')
      linhas.push([data, nome, s.xpPerHour ?? '', s.goldPerHour ?? ''].join(';'))
    }
    const resultado = await dialog.showSaveDialog(win!, {
      defaultPath: 'poke-idle-manager-historico.csv',
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    })
    if (resultado.canceled || !resultado.filePath) return { ok: false }
    try {
      // O BOM faz o Excel abrir os acentos certos.
      fs.writeFileSync(resultado.filePath, '\ufeff' + linhas.join('\r\n') + '\r\n', 'utf8')
      return { ok: true, file: resultado.filePath, linhas: linhas.length - 1 }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
  ipcMain.handle('app:open-data-folder', () => shell.openPath(app.getPath('userData')))
  ipcMain.handle('app:export-config', async () => {
    const result = await dialog.showSaveDialog(win!, { defaultPath: 'poke-idle-manager-backup.json', filters: [{ name: 'JSON', extensions: ['json'] }] })
    if (result.canceled || !result.filePath) return { ok: false }
    try {
      flushState()
      fs.copyFileSync(dataFile('accounts.json'), result.filePath)
      return { ok: true, file: result.filePath }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
  ipcMain.handle('app:import-config', async () => {
    const result = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] })
    if (result.canceled || !result.filePaths.length) return { ok: false }
    try {
      const raw = fs.readFileSync(result.filePaths[0], 'utf8')
      const checked = validateImportedConfig(raw)
      if (!checked.ok) return { ok: false, error: checked.error }
      fs.writeFileSync(dataFile('accounts.json'), JSON.stringify(checked.data, null, 2), 'utf8')
      return { ok: true }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
  ipcMain.handle('app:quit', () => {
    void quitApp()
  })
  ipcMain.handle('app:open-external', (_event, url: string) => {
    if (typeof url !== 'string' || !/^https?:\/\//.test(url)) return { ok: false }
    if (isContaTest) {
      // No teste nao abre o navegador: so anota o endereco para conferir.
      try {
        if (process.env.PIM_ABRIR_LOG) fs.appendFileSync(process.env.PIM_ABRIR_LOG, url + '\n', 'utf8')
      } catch {}
      return { ok: true }
    }
    void shell.openExternal(url)
    return { ok: true }
  })
  // Abre o e-mail do projeto com o texto do usuario, a versao e o sistema.
  ipcMain.handle('app:relatar', (_event, payload: { texto?: string; detalhes?: string }) => {
    const versao = app.getVersion()
    const sistema = typeof process.getSystemVersion === 'function' ? process.getSystemVersion() : process.platform
    const textoUsuario = String(payload?.texto || '').trim().slice(0, 1500) || 'Descreva o problema aqui. Se puder, diga o que voce fez antes.'
    const corpo = [
      textoUsuario,
      '',
      '--- dados automaticos ---',
      'Versao: ' + versao,
      'Windows: ' + sistema,
      'Detalhes: ' + String(payload?.detalhes || '').slice(0, 300),
      '',
      '--- ultimas linhas do registro ---',
      logTail(15) || 'sem registro',
    ].join('\n')
    const url =
      'mailto:contato@pokeidlemanager.com' +
      '?subject=' + encodeURIComponent('Problema no Poke Idle Manager ' + versao) +
      '&body=' + encodeURIComponent(corpo)
    void shell.openExternal(url)
    return { ok: true }
  })
  // Envia o relato para o site. O painel mostra os relatos sem os dados pessoais.
  ipcMain.handle('app:enviar-relato', async (_event, payload: { texto?: string; detalhes?: string }) => {
    const texto = String(payload?.texto || '').trim().slice(0, 1500)
    if (!texto) return { ok: false, error: 'Escreva o problema antes de enviar.' }
    const versao = app.getVersion()
    const sistema = typeof process.getSystemVersion === 'function' ? process.getSystemVersion() : process.platform
    const url = process.env.PIM_RELATO_URL || 'https://pokeidlemanager.com/relato.php'
    try {
      const resposta = await net.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({
          texto,
          detalhes: String(payload?.detalhes || '').slice(0, 300),
          versao,
          sistema,
          log: logTail(15),
        }),
      })
      return { ok: resposta.ok }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
  // Conta da plataforma (opcional). O token de sessao fica em conta.json na pasta de dados.
  const contaArquivo = (): string => dataFile('conta.json')
  function contaLerLocal(): { token: string; usuario: Record<string, any> } | null {
    try {
      const dados = JSON.parse(fs.readFileSync(contaArquivo(), 'utf8'))
      if (dados && typeof dados.token === 'string' && dados.token) {
        return { token: dados.token, usuario: dados.usuario && typeof dados.usuario === 'object' ? dados.usuario : {} }
      }
    } catch {
      // sem login salvo
    }
    return null
  }
  function contaGravarLocal(dados: { token: string; usuario: Record<string, any> } | null): void {
    if (isTestMode) return
    try {
      if (!dados) {
        if (fs.existsSync(contaArquivo())) fs.unlinkSync(contaArquivo())
        return
      }
      fs.writeFileSync(contaArquivo(), JSON.stringify(dados, null, 2), { encoding: 'utf8', mode: 0o600 })
    } catch {
      // sem permissao para salvar: a sessao vale so agora
    }
  }
  // Ajustes locais que viajam com a conta: layout, barra, alertas e auto bonus.
  function ajustesAtuais(): Record<string, any> {
    return { layout, sidebarPosition, compact, alerts, autoBonus }
  }

  function aplicarAjustesConta(ajustes: any): void {
    if (!ajustes || typeof ajustes !== 'object') return
    let mudou = false
    if (ajustes.layout === 'grid' || ajustes.layout === 'spotlight' || ajustes.layout === 'single') {
      if (layout !== ajustes.layout) mudou = true
      layout = ajustes.layout
    }
    if (
      ajustes.sidebarPosition === 'left' ||
      ajustes.sidebarPosition === 'right' ||
      ajustes.sidebarPosition === 'top' ||
      ajustes.sidebarPosition === 'bottom'
    ) {
      if (sidebarPosition !== ajustes.sidebarPosition) mudou = true
      sidebarPosition = ajustes.sidebarPosition
    }
    if (typeof ajustes.compact === 'boolean') {
      if (compact !== ajustes.compact) mudou = true
      compact = ajustes.compact
    }
    if (ajustes.alerts && typeof ajustes.alerts === 'object') {
      const al = ajustes.alerts
      const proximo = {
        potions: intOrZero(al.potions, alerts.potions),
        balls: intOrZero(al.balls, alerts.balls),
        mode:
          al.mode === 'painel' || al.mode === 'notificacao' || al.mode === 'ambos'
            ? al.mode
            : alerts.mode,
      }
      if (
        proximo.potions !== alerts.potions ||
        proximo.balls !== alerts.balls ||
        proximo.mode !== alerts.mode
      ) {
        mudou = true
      }
      alerts = proximo
    }
    if (typeof ajustes.autoBonus === 'boolean' && ajustes.autoBonus !== autoBonus) {
      autoBonus = ajustes.autoBonus
      autoSeq += 1
      mudou = true
      if (autoBonus) {
        if (!mainId) mainId = pickMain()?.id ?? null
        startAutoBonus()
        void applyAutoBonus()
      } else if (autoTimer) {
        clearInterval(autoTimer)
        autoTimer = null
      }
    }
    if (mudou) {
      saveState()
      placeViews()
      publish()
    }
  }

  let ajustesTimer: NodeJS.Timeout | null = null
  function contaEnviarAjustes(): void {
    if (ajustesTimer) clearTimeout(ajustesTimer)
    ajustesTimer = setTimeout(() => {
      ajustesTimer = null
      const local = contaLerLocal()
      if (!local) return
      void contaChamar({ acao: 'atualizar', token: local.token, ajustes: ajustesAtuais() }).then((r) => {
        if (r.ok && r.usuario) contaGravarLocal({ token: local.token, usuario: r.usuario })
        else if (r.status === 401) contaGravarLocal(null)
      })
    }, 900)
  }

  async function contaChamar(corpo: Record<string, any>): Promise<{ status: number; ok: boolean; erro?: string; token?: string; usuario?: Record<string, any>; email_enviado?: boolean; fechadas?: number }> {
    const url = process.env.PIM_CONTA_URL || 'https://pokeidlemanager.com/conta.php'
    const controle = new AbortController()
    const relogio = setTimeout(() => controle.abort(), 15000)
    try {
      const resposta = await net.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(corpo),
        signal: controle.signal,
      })
      const bruto = await resposta.text()
      let dados: Record<string, any> = {}
      try {
        dados = JSON.parse(bruto)
      } catch {
        dados = {}
      }
      return {
        status: resposta.status,
        ok: Boolean(resposta.ok && dados.ok),
        erro: typeof dados.erro === 'string' ? dados.erro : resposta.ok ? undefined : 'erro no servidor',
        token: typeof dados.token === 'string' ? dados.token : undefined,
        usuario: dados.usuario && typeof dados.usuario === 'object' ? dados.usuario : undefined,
        email_enviado: typeof dados.email_enviado === 'boolean' ? dados.email_enviado : undefined,
        fechadas: typeof dados.fechadas === 'number' ? dados.fechadas : undefined,
      }
    } catch {
      return { status: 0, ok: false, erro: 'sem conexao com o servidor' }
    } finally {
      clearTimeout(relogio)
    }
  }
  ipcMain.handle('conta:registrar', async (_event, payload: { email?: string; senha?: string; nome?: string; skin?: string; tema?: string }) => {
    const r = await contaChamar({
      acao: 'registrar',
      email: String(payload?.email || ''),
      senha: String(payload?.senha || ''),
      nome: String(payload?.nome || ''),
      skin: String(payload?.skin || ''),
      tema: String(payload?.tema || ''),
    })
    if (r.ok && r.token && r.usuario) {
      contaGravarLocal({ token: r.token, usuario: r.usuario })
      return { ok: true, usuario: r.usuario, email_enviado: r.email_enviado }
    }
    return { ok: false, erro: r.erro || 'erro no servidor', status: r.status }
  })
  ipcMain.handle('conta:entrar', async (_event, payload: { email?: string; senha?: string }) => {
    const r = await contaChamar({
      acao: 'entrar',
      email: String(payload?.email || ''),
      senha: String(payload?.senha || ''),
    })
    if (r.ok && r.token && r.usuario) {
      aplicarAjustesConta(r.usuario.ajustes)
      contaGravarLocal({ token: r.token, usuario: r.usuario })
      return { ok: true, usuario: r.usuario }
    }
    return { ok: false, erro: r.erro || 'erro no servidor', status: r.status }
  })
  ipcMain.handle('conta:estado', async () => {
    const local = contaLerLocal()
    if (!local) return { ok: false, usuario: null }
    const r = await contaChamar({ acao: 'estado', token: local.token })
    if (r.ok && r.usuario) {
      aplicarAjustesConta(r.usuario.ajustes)
      contaGravarLocal({ token: local.token, usuario: r.usuario })
      return { ok: true, usuario: r.usuario }
    }
    if (r.status === 401) contaGravarLocal(null)
    return { ok: false, usuario: null, erro: r.erro }
  })
  ipcMain.handle('conta:reenviar-verificacao', async () => {
    const local = contaLerLocal()
    const email = String(local?.usuario?.email || '')
    if (!email) return { ok: false, erro: 'sem conta logada' }
    const r = await contaChamar({ acao: 'reenviar-verificacao', email })
    return { ok: r.ok, erro: r.erro }
  })
  ipcMain.handle('conta:pedir-reset', async (_event, payload: { email?: string }) => {
    const email = String(payload?.email || '').trim()
    if (!email) return { ok: false, erro: 'e-mail invalido' }
    const r = await contaChamar({ acao: 'pedir-reset', email })
    return { ok: r.ok, erro: r.erro, status: r.status }
  })
  ipcMain.handle('conta:redefinir', async (_event, payload: { email?: string; codigo?: string; senha?: string }) => {
    const r = await contaChamar({
      acao: 'redefinir',
      email: String(payload?.email || ''),
      codigo: String(payload?.codigo || ''),
      senha: String(payload?.senha || ''),
    })
    if (r.ok) contaGravarLocal(null)
    return { ok: r.ok, erro: r.erro, status: r.status }
  })
  ipcMain.handle('conta:fechar-outras', async () => {
    const local = contaLerLocal()
    if (!local) return { ok: false, erro: 'sem conta logada' }
    const r = await contaChamar({ acao: 'fechar-outras', token: local.token })
    if (r.status === 401) contaGravarLocal(null)
    return { ok: r.ok, erro: r.erro, status: r.status, fechadas: r.fechadas || 0 }
  })
  ipcMain.handle('conta:atualizar', async (_event, patch: { skin?: string; tema?: string; idioma?: string; cor?: string }) => {
    const local = contaLerLocal()
    if (!local) return { ok: false, usuario: null }
    const sistema = typeof process.getSystemVersion === 'function' ? process.getSystemVersion() : process.platform
    const r = await contaChamar({
      acao: 'atualizar',
      token: local.token,
      skin: typeof patch?.skin === 'string' ? patch.skin : undefined,
      tema: typeof patch?.tema === 'string' ? patch.tema : undefined,
      idioma: typeof patch?.idioma === 'string' ? patch.idioma : undefined,
      cor: typeof patch?.cor === 'string' ? patch.cor : undefined,
      ajustes: ajustesAtuais(),
      versao: app.getVersion(),
      sistema,
      contas: accounts.length,
    })
    if (r.ok && r.usuario) {
      contaGravarLocal({ token: local.token, usuario: r.usuario })
      return { ok: true, usuario: r.usuario }
    }
    if (r.status === 401) contaGravarLocal(null)
    return { ok: false, erro: r.erro, status: r.status }
  })
  ipcMain.handle('conta:sair', async () => {
    const local = contaLerLocal()
    if (local) {
      await contaChamar({ acao: 'sair', token: local.token })
      contaGravarLocal(null)
    }
    return { ok: true }
  })
  ipcMain.handle('conta:apagar', async () => {
    const local = contaLerLocal()
    if (!local) return { ok: false, erro: 'sem conta logada' }
    const r = await contaChamar({ acao: 'apagar', token: local.token })
    if (r.ok || r.status === 401) {
      contaGravarLocal(null)
      return { ok: true }
    }
    return { ok: false, erro: r.erro || 'erro no servidor' }
  })
  ipcMain.handle('stage:overlay', (_event, open: boolean) => {
    setOverlay(Boolean(open))
    return true
  })
  ipcMain.handle(
    'support:popup',
    (_event, payload: { open?: boolean; force?: boolean; pinned?: boolean; rect?: Rect; tema?: string; cor?: string }) => {
      if (!payload || payload.open !== true) {
        // Mouse indo do botao para a caixa: espera a caixa avisar que entrou.
        if (!payload?.force && supportPopHover) {
          supportPopPinned = false
          return true
        }
        closeSupportPopup()
        return true
      }
      supportPopPinned = Boolean(payload.pinned)
      openSupportPopup(payload)
      return true
    },
  )
  ipcMain.on('support:popup-hover', (_event, inside: boolean) => {
    supportPopHover = Boolean(inside)
    if (!supportPopHover && !supportPopPinned) closeSupportPopup()
  })
  ipcMain.handle('mellowtel:status', () => ({
    available: Boolean(mellowtel),
    optIn: Boolean(mellowtel && mellowtel.getOptInStatus()),
  }))
  ipcMain.handle('mellowtel:toggleSupport', async () => {
    if (!mellowtel) return { ok: false, error: 'Sem chave MELLOWTEL_KEY configurada.' }
    try {
      if (mellowtel.getOptInStatus()) {
        await mellowtel.optOut()
        return { ok: true, optIn: false }
      }
      // O guia pede consentimento explicito antes de ligar o compartilhamento.
      // O SDK devolve undefined quando o usuario ja respondeu antes, entao o
      // resultado so bloqueia quando a resposta desta vez foi negativa.
      if (!win || win.isDestroyed()) return { ok: false, error: 'Janela indisponivel.' }
      const decision = await mellowtel.requestConsent(
        win,
        'Apoiar o app e manter os recursos gratuitos',
      )
      if (decision === false) return { ok: true, optIn: false }
      await mellowtel.optIn()
      await mellowtel.init()
      return { ok: true, optIn: Boolean(mellowtel.getOptInStatus()) }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })
}

// Liga o SDK quando existe chave. Sem chave o apoio fica desligado.
function startMellowtel(): void {
  const key = (process.env.MELLOWTEL_KEY || '').trim()
  if (!key) {
    console.warn('MELLOWTEL_KEY ausente: apoio por banda desligado.')
    mellowtel = null
    return
  }
  try {
    mellowtel = new Mellowtel(key, { disableLogs: false })
    if (mellowtel.getOptInStatus()) void mellowtel.init()
  } catch (error) {
    console.error('Falha ao iniciar Mellowtel', error)
    mellowtel = null
  }
}

// Esconde as views do jogo e das lives enquanto um modal do painel esta aberto.
// Views nativas ficam por cima do HTML; sem isso o modal fica coberto.
function setOverlay(open: boolean): void {
  overlayOpen = open
  if (!win) return
  if (open) {
    for (const rt of runtimes.values()) rt.view.setVisible(false)
    for (const rt of liveViews.values()) rt.view.setVisible(false)
    return
  }
  placeViews()
  placeLives()
  // As lives so aparecem de novo quando o mosaico esta aberto.
  for (const rt of liveViews.values()) rt.view.setVisible(mosaicOpen)
  applyLiveOrder()
}

// ---------- caixa do "Saiba mais" (apoio) ----------
// A caixa e uma view nativa pequena por cima das contas. As contas continuam
// visiveis em volta; nada e escondido como nos modais.

let supportPopView: WebContentsView | null = null
let supportPopPinned = false
let supportPopHover = false

function closeSupportPopup(): void {
  supportPopPinned = false
  supportPopHover = false
  if (supportPopView) {
    supportPopView.setVisible(false)
    // O popup tambem fecha sozinho (resize, minimizar, perda de foco, link).
    // Avisa a interface para limpar o estado do botao "Saiba mais".
    if (win && !win.isDestroyed()) win.webContents.send('support:popup-closed')
  }
}

function openSupportPopup(payload: { rect?: Rect; pinned?: boolean; tema?: string; cor?: string }): void {
  if (!win || win.isDestroyed()) return
  const width = 320
  const height = 224
  const bounds = win.getContentBounds()
  const rect = payload?.rect || { x: 0, y: 0, width: 0, height: 0 }
  const right = Number(rect.x) + Number(rect.width)
  const bottom = Number(rect.y) + Number(rect.height)
  let x = Math.round(right - width)
  let y = Math.round(bottom + 6)
  x = Math.max(8, Math.min(bounds.width - width - 8, x))
  if (y + height > bounds.height - 8) y = Math.max(8, Math.round(Number(rect.y) - height - 6))
  if (!supportPopView) {
    supportPopView = new WebContentsView({
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        sandbox: true,
      },
    })
    supportPopView.setVisible(false)
  }
  supportPopView.setBounds({ x, y, width, height })
  const tema = typeof payload?.tema === 'string' ? payload.tema : 'claro'
  const cor = typeof payload?.cor === 'string' ? payload.cor : 'tijolo'
  void supportPopView.webContents.loadFile(path.join(__dirname, '..', 'renderer', 'support-pop.html'), {
    query: { tema, cor },
  })
  try {
    win.contentView.removeChildView(supportPopView)
  } catch {
    // A view ainda nao estava na janela.
  }
  win.contentView.addChildView(supportPopView)
  supportPopView.setVisible(true)
}

// ---------- lives oficiais (Twitch e Kick) ----------
// A conta assiste as lives numa janela separada. O player fica fora da vista
// (a janela so aparece no mosaico), mas o chat fica carregado na pagina do
// canal, que e o que o jogo procura.

interface LiveInfo {
  linked: { twitch: boolean; kick: boolean }
  coins: number
  todaySeconds: number
  capSeconds: number
  seasonSeconds: number
  watching: string[]
  family: string | null
  error: string
  at: number
}

interface LiveRuntime {
  view: WebContentsView
  accountId: string
  platform: LivePlatform
  login: string
  url: string
}


const liveInfo = new Map<string, LiveInfo>()
const liveViews = new Map<string, LiveRuntime>()
let mosaicOpen = false
// Auto bonus: a conta principal abre as lives com maior bonus e o app vigia o
// bonus de cast. Ligado pelo usuario no painel de Lives.
let autoBonus = false
let mainId: string | null = null
let autoTimer: NodeJS.Timeout | null = null

const LIVE_URL: Record<LivePlatform, string> = {
  twitch: 'https://www.twitch.tv/',
  kick: 'https://kick.com/',
}

function parseLive(raw: unknown): LiveRef | null {
  const item = raw as { platform?: unknown; login?: unknown }
  const platform: LivePlatform | null =
    item?.platform === 'kick' ? 'kick' : item?.platform === 'twitch' ? 'twitch' : null
  const login = typeof item?.login === 'string' ? item.login.trim().toLowerCase() : ''
  if (!platform || !/^[a-z0-9_]{2,30}$/.test(login)) return null
  return { platform, login }
}

function liveKey(accountId: string, ref: LiveRef): string {
  return accountId + '|' + ref.platform + '|' + ref.login
}

// Cada conta tem a propria sessao na Twitch e na Kick. O login e feito uma vez.
function livePartition(accountId: string, platform: LivePlatform): string {
  return 'persist:poke-live-' + accountId + '-' + platform
}

// ---------- leitura do bonus e das moedas (somente leitura) ----------

function accountToken(id: string): string {
  try {
    const raw = JSON.parse(fs.readFileSync(tokenFile(id), 'utf8'))
    return typeof raw?.accessToken === 'string' ? raw.accessToken : ''
  } catch {
    return ''
  }
}

async function liveRequest(id: string, route: string): Promise<Record<string, any>> {
  const token = accountToken(id)
  if (!token) throw new Error('sem sessao do jogo salva')
  const response = await net.fetch('https://poke.idleworld.online/api/live-store' + route, {
    headers: { authorization: 'Bearer ' + token },
  })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return (await response.json()) as Record<string, any>
}

async function refreshLiveInfo(account: Account): Promise<void> {
  const previous = liveInfo.get(account.id)
  try {
    const data = await liveRequest(account.id, '')
    liveInfo.set(account.id, {
      linked: { twitch: Boolean(data?.accounts?.twitch), kick: Boolean(data?.accounts?.kick) },
      coins: Number(data?.wallet?.coins) || 0,
      todaySeconds: Number(data?.rules?.todaySeconds) || 0,
      capSeconds: Number(data?.rules?.dailyCapSeconds) || 0,
      seasonSeconds: Number(data?.wallet?.seasonWatchSeconds) || 0,
      watching: Array.isArray(data?.watching?.me) ? data.watching.me.map(String) : [],
      family: typeof data?.family?.name === 'string' ? data.family.name : null,
      error: '',
      at: Date.now(),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    liveInfo.set(account.id, {
      linked: previous?.linked ?? { twitch: false, kick: false },
      coins: previous?.coins ?? 0,
      todaySeconds: previous?.todaySeconds ?? 0,
      capSeconds: previous?.capSeconds ?? 0,
      seasonSeconds: previous?.seasonSeconds ?? 0,
      watching: previous?.watching ?? [],
      family: previous?.family ?? null,
      error: message,
      at: Date.now(),
    })
  }
  publish()
}

// ---------- janela das lives ----------
// A live fica na propria janela do app, embaixo do jogo. Se a view sumisse da
// tela (janela escondida), a Twitch pausava o video e o tempo nao contava.

function placeLives(): void {
  if (!win) return
  const views = [...liveViews.values()]
  if (views.length === 0) return
  const n = views.length
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3
  const rows = Math.ceil(n / cols)
  const gap = 4
  const cellW = Math.round((stage.width - gap * (cols + 1)) / cols)
  const cellH = Math.round((stage.height - gap * (rows + 1)) / rows)
  views.forEach((rt, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    rt.view.setBounds({
      x: Math.round(stage.x + gap + col * (cellW + gap)),
      y: Math.round(stage.y + gap + row * (cellH + gap)),
      width: Math.max(0, cellW),
      height: Math.max(0, cellH),
    })
  })
}

// Quem fica na frente: o jogo ou as lives. O mosaico bota as lives na frente.
function applyLiveOrder(): void {
  if (!win) return
  const target = mosaicOpen
    ? [...liveViews.values()].map((rt) => rt.view)
    : accounts.map((account) => runtimes.get(account.id)?.view).filter(Boolean)
  for (const view of target) {
    if (!view) continue
    try {
      win.contentView.removeChildView(view)
      win.contentView.addChildView(view)
    } catch {
      // A view ja saiu.
    }
  }
  // Reordenar nao pode mostrar as lives por cima de um modal aberto.
  if (overlayOpen) for (const rt of liveViews.values()) rt.view.setVisible(false)
}

function attachLive(account: Account, ref: LiveRef): void {
  const key = liveKey(account.id, ref)
  if (liveViews.has(key) || !win) return
  const partition = livePartition(account.id, ref.platform)
  session.fromPartition(partition).setUserAgent(chromeUserAgent())
  const view = new WebContentsView({
    webPreferences: {
      partition,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: true,
      spellcheck: false,
    },
  })
  const wc = view.webContents
  wc.setAudioMuted(true)
  // Zoom menor: menos pixels para pintar e menos memoria de textura.
  wc.setZoomFactor(0.5)
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  const rt: LiveRuntime = { view, accountId: account.id, platform: ref.platform, login: ref.login, url: '' }
  liveViews.set(key, rt)
  wc.on('did-finish-load', () => {
    rt.url = wc.getURL()
    publish()
  })
  wc.on('did-fail-load', (_event, code, _desc, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return
    setTimeout(() => {
      if (!liveViews.has(key)) return
      void wc.loadURL(LIVE_URL[ref.platform] + ref.login)
    }, 15000)
  })
  wc.on('render-process-gone', () => {
    setTimeout(() => {
      if (!liveViews.has(key)) return
      void wc.loadURL(LIVE_URL[ref.platform] + ref.login)
    }, 10000)
  })
  // Entra embaixo: o jogo fica por cima enquanto o mosaico esta fechado.
  win.contentView.addChildView(view, 0)
  void wc.loadURL(LIVE_URL[ref.platform] + ref.login)
  placeLives()
  applyLiveOrder()
  // Live nova aberta pelo painel de Lives: nao pode cobrir o modal.
  view.setVisible(!overlayOpen)
}

function closeLive(key: string): void {
  const rt = liveViews.get(key)
  if (!rt) return
  liveViews.delete(key)
  try {
    if (win && !win.isDestroyed()) win.contentView.removeChildView(rt.view)
  } catch {
    // A view ja saiu.
  }
  try {
    ;(rt.view.webContents as unknown as { close?: () => void }).close?.()
  } catch {
    // Segue sem a view.
  }
}

function closeAccountLives(accountId: string): void {
  for (const key of [...liveViews.keys()]) {
    if (liveViews.get(key)?.accountId === accountId) closeLive(key)
  }
}

// Deixa as lives abertas iguais ao que a conta escolheu e ao botao liga/desliga.
function syncLives(account: Account): void {
  const want = account.livesOn ? account.lives.slice(0, MAX_LIVES) : []
  for (const [key, rt] of [...liveViews]) {
    if (rt.accountId !== account.id) continue
    if (want.some((ref) => liveKey(account.id, ref) === key)) continue
    closeLive(key)
  }
  for (const ref of want) attachLive(account, ref)
  // Sem nenhuma live aberta o mosaico nao tem o que mostrar.
  if (mosaicOpen && liveViews.size === 0) mosaicOpen = false
  placeLives()
  applyLiveOrder()
  publish()
}

function setMosaic(open: boolean): void {
  if (open) {
    // Abre agora as lives que a conta ja escolheu, sem esperar o proximo ciclo.
    for (const account of accounts) {
      if (account.livesOn && account.lives.length) syncLives(account)
    }
  }
  mosaicOpen = open && liveViews.size > 0
  placeLives()
  applyLiveOrder()
  publish()
}

// ---------- auto bonus (lives + cast) ----------

// Streamers parceiros do app: abrem logo depois das lives em destaque.
// Ex.: ['twitch:alguem', 'kick:outro']. A lista vem do site (dados.json).
let APP_PARTNERS: string[] = []

// Parceiros e streamers do site. O painel em pokeidlemanager.com/painel grava
// dados.json; o app le esse arquivo ao abrir e a cada 6 horas.
// Sem rede, ficam as listas locais do renderer e nenhum streamer parceiro.
const DADOS_URL = process.env.PIM_DADOS_URL || 'https://pokeidlemanager.com/dados.json'
let parceirosDoSite: { nome: string; grupo: string; texto: string; link: string }[] = []
let paisCache = ''

// País do usuário pelo Cloudflare Trace. Se falhar, tenta o api.country.is.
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

async function carregarDadosDoSite(): Promise<void> {
  try {
    const url = DADOS_URL + (DADOS_URL.includes('?') ? '&' : '?') + 't=' + Date.now()
    const resposta = await net.fetch(url)
    if (!resposta.ok) return
    const dados = (await resposta.json()) as any
    const parceiros = Array.isArray(dados?.parceiros) ? dados.parceiros : []
    const visiveis = parceiros.filter(
      (p: any) => p && p.visivel && typeof p.nome === 'string' && typeof p.link === 'string' && /^https?:\/\//i.test(p.link),
    )
    const pais = visiveis.some((p: any) => paisesDoParceiro(p).length > 0) ? await detectarPais() : ''
    parceirosDoSite = filtrarParceirosPorPais(visiveis, pais)
      .map((p: any) => ({
        nome: String(p.nome).trim(),
        grupo: typeof p.grupo === 'string' ? p.grupo.trim() : '',
        texto: typeof p.texto === 'string' ? p.texto.trim() : '',
        link: String(p.link).trim(),
      }))
    const streamers = Array.isArray(dados?.streamers) ? dados.streamers : []
    APP_PARTNERS = streamers
      .filter(
        (s: any) =>
          s &&
          s.visivel &&
          /^[a-z0-9_]{2,30}$/.test(String(s.canal || '')) &&
          (s.plataforma === 'twitch' || s.plataforma === 'kick'),
      )
      .map((s: any) => s.plataforma + ':' + s.canal)
    publish()
  } catch {
    // Sem rede: ficam as listas locais.
  }
}

async function readPartners(account: Account): Promise<PartnerInfo[]> {
  const data = await liveRequest(account.id, '/partners')
  const list = Array.isArray(data?.partners) ? data.partners : []
  // O jogo poe as 2 lives em destaque no topo da lista de cada plataforma.
  let twitchTop = 0
  let kickTop = 0
  const result: PartnerInfo[] = []
  for (const item of list as any[]) {
    const platform: LivePlatform = item?.platform === 'kick' ? 'kick' : 'twitch'
    const login = typeof item?.login === 'string' ? item.login.trim().toLowerCase() : ''
    if (!/^[a-z0-9_]{2,30}$/.test(login)) continue
    const live = Boolean(item?.live)
    result.push({
      platform,
      login,
      name: typeof item?.displayName === 'string' ? item.displayName : login,
      live,
      viewers: Number(item?.viewers) || 0,
      bonus: Boolean(item?.bonusActive),
      featured: live && (platform === 'kick' ? kickTop++ < 2 : twitchTop++ < 2),
    })
  }
  return result
}

// A conta principal e a que esta vinculada a Twitch ou a Kick.
function pickMain(): Account | null {
  const chosen = accounts.find((a) => a.id === mainId)
  if (chosen) return chosen
  const linked = accounts.find((a) => {
    const info = liveInfo.get(a.id)
    return Boolean(info && (info.linked.twitch || info.linked.kick))
  })
  return linked ?? accounts[0] ?? null
}

// Abre as melhores lives na conta principal. Roda de tempos em tempos.
let autoBusy = false
let autoFailed = false
// Muda quando o usuario desliga, troca a principal ou remove uma conta.
let autoSeq = 0

async function applyAutoBonus(): Promise<void> {
  if (!autoBonus || autoBusy) return
  autoBusy = true
  const seq = autoSeq
  const stillValid = (): boolean => autoBonus && seq === autoSeq
  try {
    // Sem nenhuma conta vinculada ainda: le o vinculo de todas antes de escolher.
    const hasLinked = accounts.some((a) => {
      const info = liveInfo.get(a.id)
      return Boolean(info && (info.linked.twitch || info.linked.kick))
    })
    if (!mainId && !hasLinked) {
      for (const account of accounts) {
        await refreshLiveInfo(account)
        if (!stillValid()) return
      }
    }
    const main = pickMain()
    if (!main) return
    if (mainId !== main.id) {
      // Trocar a conta principal fecha as lives da anterior: so uma abre lives.
      const previous = accounts.find((a) => a.id === mainId)
      if (previous && previous.livesOn) {
        previous.livesOn = false
        syncLives(previous)
      }
      mainId = main.id
      saveState()
    }
    const partners = await readPartners(main)
    // O usuario pode desligar o auto bonus, trocar a principal ou remover a
    // conta enquanto a leitura acontecia.
    if (!stillValid()) return
    const pool = rankedPlatform(partners, APP_PARTNERS)
    // Sem nenhuma live valida agora: mantem o que esta aberto.
    if (pool.length === 0) return
    const best: LiveRef[] = escolherLives(main.lives, pool, APP_PARTNERS, MAX_LIVES)
    // Compara sem depender da ordem: trocar a ordem nao muda o bonus.
    const sameSet =
      best.length === main.lives.length &&
      best.every((ref) =>
        main.lives.some((old) => old.platform === ref.platform && old.login === ref.login),
      )
    if (!sameSet || !main.livesOn) {
      main.lives = best
      main.livesOn = true
      saveState()
      syncLives(main)
      void refreshLiveInfo(main)
    }
    autoFailed = false
    publish()
  } catch {
    // Sem sessao do jogo agora: avisa uma vez e tenta de novo no proximo ciclo.
    if (!autoFailed) {
      autoFailed = true
      notify('Auto bônus: não consegui ler as lives do jogo. A conta principal precisa estar logada.')
    }
  } finally {
    autoBusy = false
  }
}

function startAutoBonus(): void {
  if (autoTimer) clearInterval(autoTimer)
  autoTimer = setInterval(() => void applyAutoBonus(), 5 * 60_000)
}

// O cast de 10% e automatico no jogo. O app so avisa se ele cair.
const castOff = new Map<string, number>()

function checkCastBonus(account: Account): void {
  if (!autoBonus) return
  const hunt = hunts.get(account.id)
  if (!hunt || !hunt.boostsSeen) return
  if (hunt.boosts.some((boost) => boost.key === 'cast')) {
    castOff.delete(account.id)
    return
  }
  const at = castOff.get(account.id) ?? 0
  if (Date.now() - at < 60 * 60_000) return
  castOff.set(account.id, Date.now())
  notify(`${account.label}: bônus de cast (10%) desligado. Abra o jogo nesta conta.`)
}

// Login da Twitch ou da Kick uma vez por conta. A sessao fica no computador.
function openLiveLogin(account: Account, platform: LivePlatform): void {
  const partition = livePartition(account.id, platform)
  session.fromPartition(partition).setUserAgent(chromeUserAgent())
  const loginWin = new BrowserWindow({
    width: 1020,
    height: 780,
    title: platform === 'twitch' ? 'Entrar na Twitch' : 'Entrar na Kick',
    backgroundColor: '#0a0d10',
    webPreferences: { partition, contextIsolation: true, sandbox: true },
  })
  loginWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  void loginWin.loadURL(platform === 'twitch' ? 'https://www.twitch.tv/login' : 'https://kick.com/')
}

// ---------- janela ----------

// Traz a janela de volta do segundo plano, da bandeja ou minimizada.
function showMainWindow(): void {
  if (!win || win.isDestroyed()) {
    if (app.isReady()) createWindow()
    return
  }
  if (win.isMinimized()) win.restore()
  if (!win.isVisible()) win.show()
  win.focus()
}

function createTray(): void {
  // No app instalado o icone fica dentro do asar; no desenvolvimento, na pasta.
  const candidatos = [
    path.join(app.getAppPath(), 'src', 'assets', 'tray.png'),
    path.join(__dirname, '..', 'src', 'assets', 'tray.png'),
    path.join(__dirname, '..', 'renderer', 'icon.png'),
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
      // tenta o proximo caminho
    }
  }
  try {
    tray = new Tray(icon)
  } catch {
    tray = new Tray(nativeImage.createEmpty())
  }
  if (tray) {
    tray.setToolTip('Poke Idle Manager')
    const menu = Menu.buildFromTemplate([
      { label: 'Mostrar', click: () => showMainWindow() },
      { label: 'Sair', click: () => void quitApp() },
    ])
    tray.setContextMenu(menu)
    tray.on('click', () => showMainWindow())
    tray.on('double-click', () => showMainWindow())
  }
}

async function quitApp(): Promise<void> {
  if (quitting) return
  quitting = true
  flushState()
  saveHudCache()
  if (autoTimer) {
    clearInterval(autoTimer)
    autoTimer = null
  }
  for (const timer of appTimers) clearInterval(timer)
  appTimers.length = 0
  for (const rt of runtimes.values()) clearRuntimeTimers(rt)
  await saveAllGameTokens()
  globalShortcut.unregisterAll()
  if (mellowtel) {
    try {
      await mellowtel.shutdown()
    } catch {}
  }
  closeSupportPopup()
  supportPopView = null
  tray?.destroy()
  tray = null
  win?.destroy()
  app.quit()
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#0d1014',
    title: 'Poke Idle Manager',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
    },
  })
  // Sem a barra de menu do sistema: as acoes ficam na propria interface.
  win.removeMenu()

  // O app sempre abre maximizado. O usuario ainda pode restaurar a janela.
  if (!isContaTest) win.maximize()

  if (isSmoke || isContaTest) {
    win.webContents.on('console-message', (_event, level, message, line, source) => {
      console.log('CONSOLE ' + level + ': ' + message + ' (' + source + ':' + line + ')')
    })
    win.webContents.on('preload-error', (_event, preloadPath, error) => {
      console.log('PRELOAD ERROR ' + preloadPath + ': ' + String(error))
    })
  }

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'))
  win.once('ready-to-show', () => {
    if (isContaTest && process.env.PIM_SHOW === '1') {
      win?.showInactive()
      return
    }
    if (isSmoke || isContaTest) return
    win?.show()
    // As lives so abrem com a janela na tela: com a pagina escondida a
    // Twitch pausa o video e o tempo nao conta.
    setTimeout(() => {
      for (const account of accounts) {
        if (account.livesOn) syncLives(account)
        void refreshLiveInfo(account)
      }
      if (autoBonus) {
        startAutoBonus()
        void applyAutoBonus()
      }
    }, 150)
  })
  // Antes de fechar, guarda os tokens do jogo e o estado do painel.
  // O botao fechar esconde na bandeja; Sair no menu da bandeja encerra de verdade.
  win.on('close', (event) => {
    if (quitting) return
    event.preventDefault()
    closeSupportPopup()
    win?.hide()
  })
  win.on('hide', () => closeSupportPopup())
  win.on('resize', () => closeSupportPopup())
  win.on('blur', () => {
    // O popup do apoio fecha quando a janela perde o foco.
    if (!supportPopPinned) closeSupportPopup()
  })
  win.on('closed', () => {
    win = null
  })
}

function collectMetrics(): { game: { id: string; label: string; ram: number; cpu: number }[]; lives: { accountId: string; platform: string; login: string; ram: number; cpu: number }[]; total: { ram: number; cpu: number } } {
  const metrics = app.getAppMetrics()
  const game: { id: string; label: string; ram: number; cpu: number }[] = []
  for (const account of accounts) {
    const rt = runtimes.get(account.id)
    if (!rt) continue
    let pid = 0
    try {
      pid = rt.view.webContents.getOSProcessId()
    } catch {
      continue
    }
    const metric = metrics.find((m) => m.pid === pid)
    game.push({
      id: account.id,
      label: account.label,
      ram: metric ? Math.round(metric.memory.workingSetSize / 1024) : 0,
      cpu: metric ? Math.round(metric.cpu.percentCPUUsage) : 0,
    })
  }
  const lives: { accountId: string; platform: string; login: string; ram: number; cpu: number }[] = []
  for (const rt of liveViews.values()) {
    let pid = 0
    try {
      pid = rt.view.webContents.getOSProcessId()
    } catch {
      continue
    }
    const metric = metrics.find((m) => m.pid === pid)
    lives.push({
      accountId: rt.accountId,
      platform: rt.platform,
      login: rt.login,
      ram: metric ? Math.round(metric.memory.workingSetSize / 1024) : 0,
      cpu: metric ? Math.round(metric.cpu.percentCPUUsage) : 0,
    })
  }
  const totalRam = [...game, ...lives].reduce((sum, item) => sum + item.ram, 0)
  const totalCpu = [...game, ...lives].reduce((sum, item) => sum + item.cpu, 0)
  return { game, lives, total: { ram: totalRam, cpu: totalCpu } }
}

function reportMetrics(): void {
  if (!win || win.isDestroyed()) return
  const data = collectMetrics()
  console.log('METRICS ' + JSON.stringify(data))
}

function reportStats(): void {
  if (!win || win.isDestroyed()) return
  const data = collectMetrics()
  const result: Record<string, { ram: number; cpu: number }> = {}
  for (const g of data.game) result[g.id] = { ram: g.ram, cpu: g.cpu }
  win.webContents.send('accounts:stats', result)
}

// A live precisa comecar a tocar sozinha, senao a Twitch nao conta a presenca.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

if (process.env.PIM_DEBUG === '1') {
  // Canal local para inspecionar a pagina durante o desenvolvimento.
  app.commandLine.appendSwitch('remote-debugging-port', process.env.PIM_DEBUG_PORT || '9222')
}

app.whenReady().then(() => {
  if (!hasSingleLock) return
  // Tira a barra de menu File/Edit/View/Window. As acoes importantes ficam
  // nos botoes da interface e na bandeja (Recarregar, zoom, Sair...).
  Menu.setApplicationMenu(null)
  loadState()
  loadHudCache()
  loadStatsHistory()
  registerSpriteProtocol()
  registerIpc()
  createWindow()
  // Teste dos fluxos da conta: sem bandeja, atalhos, bandeira de foco ou rede externa.
  if (isContaTest) return
  void loadItemCatalog()
  void loadCreatureCatalog()
  createTray()
  logLine('App aberto ' + app.getVersion())
  contarFunil()
  void carregarDadosDoSite()
  trackTimer(setInterval(() => void carregarDadosDoSite(), 6 * 60 * 60_000))

  // SDK de compartilhamento de banda (Mellowtel), conforme guia de integração.
  startMellowtel()
  try {
    for (let i = 1; i <= 4; i++) {
      globalShortcut.register('Control+Shift+' + i, () => {
        const target = accounts[i - 1]
        if (target) focusAccount(target.id)
      })
    }
    globalShortcut.register('Control+Shift+M', () => setMosaic(!mosaicOpen))
  } catch {
    // Atalhos globais nao sao essenciais.
  }
  // Guarda os tokens do jogo de tempos em tempos, para nao perder a sessao.
  trackTimer(setInterval(() => void saveAllGameTokens(), 30000))
  trackTimer(setInterval(() => saveHudCache(), 60000))
  trackTimer(setInterval(() => sampleStatsHistory(), 5 * 60_000))
  // O bônus de live pode cair sem o jogo mandar um quadro novo.
  trackTimer(
    setInterval(() => {
      for (const account of accounts) {
        if (account.running) checkStreamBonus(account)
      }
    }, 60_000),
  )
  startKeepAwake()
  // Verifica contas travadas: sem quadro do jogo ha mais de 5 min, recarrega.
  trackTimer(
    setInterval(() => {
      const now = Date.now()
      for (const account of accounts) {
        if (!account.running) continue
        const rt = runtimes.get(account.id)
        // Loading, login, offline, parada e travada tem fluxo proprio.
        if (!rt || rt.status !== 'ok') continue
        const last = lastActivity.get(account.id) || 0
        if (last && now - last < 5 * 60_000) continue
        // Evita recarregar contas que acabaram de abrir.
        const good = lastGoodRead.get(account.id) || 0
        if (good && now - good < 5 * 60_000) continue
        const lr = lastReload.get(account.id) || 0
        if (now - lr < 10 * 60_000) continue
        // Nao recarrega mais de uma vez a cada 10 min.
        lastReload.set(account.id, now)
        notify(account.label + ': leitura parada ha mais de 5 min. Recarregando.')
        void rt.view.webContents.loadURL(GAME_URL)
      }
    }, 60_000),
  )
  // Avisa se o HUD parou de ter ouro/XP por mais de 10 min (possivel atualizacao do jogo).
  trackTimer(
    setInterval(() => {
      const now = Date.now()
      for (const account of accounts) {
        if (!account.running) continue
        const good = lastGoodRead.get(account.id) || 0
        const last = lastActivity.get(account.id) || 0
        if (!last) continue
        if (good && now - good < 10 * 60_000) continue
        if (now - last < 10 * 60_000) continue
        notify(account.label + ': leitura do HUD parou. Talvez o jogo tenha mudado; use Sel. para ajustar.')
      }
    }, 10 * 60_000),
  )
  // Bonus e moedas da live sao lidos do jogo de tempos em tempos.
  trackTimer(
    setTimeout(() => {
      for (const account of accounts) void refreshLiveInfo(account)
    }, 4000),
  )
  trackTimer(
    setInterval(() => {
      for (const account of accounts) {
        if (account.running) void refreshLiveInfo(account)
      }
    }, 60_000),
  )

  if (isSmokeReader) {
    void (async () => {
      const target = process.argv[process.argv.indexOf('--smoke-reader') + 1]
      const probe = new BrowserWindow({ show: false, width: 800, height: 600 })
      try {
        await probe.loadFile(target)
        const result = await probe.webContents.executeJavaScript(
          readerScriptFor({ gold: '', xp: '', debug: true }),
        )
        console.log('READER ' + JSON.stringify(result))
        app.exit(result && result.ok ? 0 : 1)
      } catch (error) {
        console.log('READER FAIL: ' + String(error))
        app.exit(1)
      }
    })()
    return
  }

  if (isSmokeHud) {
    const account = addAccount()
    const rt = account ? runtimes.get(account.id) : null
    if (!rt) {
      console.log('SMOKE HUD FAIL: conta nao criada')
      app.exit(1)
      return
    }
    const timer = setTimeout(() => {
      console.log('SMOKE HUD FAIL: tempo esgotado')
      app.exit(1)
    }, 90000)
    rt.view.webContents.once('did-finish-load', async () => {
      clearTimeout(timer)
      try {
        const result = await rt.view.webContents.executeJavaScript(
          readerScriptFor({ gold: '', xp: '', debug: true }),
        )
        console.log('SMOKE HUD ' + JSON.stringify(result).slice(0, 900))
        app.exit(result && result.ok ? 0 : 1)
      } catch (error) {
        console.log('SMOKE HUD FAIL: ' + String(error))
        app.exit(1)
      }
    })
    return
  }

  if (isSmokeGame) {
    const account = addAccount()
    const rt = account ? runtimes.get(account.id) : null
    if (!rt) {
      console.log('SMOKE GAME FAIL: conta nao criada')
      app.exit(1)
      return
    }
    const timer = setTimeout(() => {
      console.log('SMOKE GAME FAIL: tempo esgotado')
      app.exit(1)
    }, 90000)
    rt.view.webContents.once('did-finish-load', () => {
      clearTimeout(timer)
      console.log('SMOKE GAME OK url=' + rt.view.webContents.getURL())
      console.log('SMOKE GAME title=' + rt.view.webContents.getTitle())
      console.log('SMOKE GAME status=' + rt.status)
      app.exit(0)
    })
    return
  }

  if (isCountryTest) {
    void (async () => {
      const pais = await detectarPais()
      await carregarDadosDoSite()
      console.log('COUNTRY ' + (pais || 'UNKNOWN'))
      console.log('PARTNERS ' + parceirosDoSite.map((p) => p.nome).join(', '))
      app.exit(0)
    })()
    return
  }

  if (isSmoke) {
    win?.webContents.once('did-finish-load', async () => {
      try {
        const ok = await win!.webContents.executeJavaScript(
          'Boolean(document.getElementById("stage")) && Boolean(window.api) && document.body.dataset.app === "ready"',
        )
        console.log(ok ? 'SMOKE OK' : 'SMOKE FAIL: interface ou preload ausente')
        app.exit(ok ? 0 : 1)
      } catch (err) {
        console.log('SMOKE FAIL:', err)
        app.exit(1)
      }
    })
    return
  }

  for (const account of accounts) attach(account)
  if (!accounts.find((a) => a.id === activeId)) activeId = accounts[0]?.id ?? null
  placeViews()
  trackTimer(setInterval(reportStats, 3000))
  if (process.env.PIM_METRICS === '1') {
    trackTimer(setInterval(reportMetrics, 5000))
  }

  app.on('activate', () => {
    showMainWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  quitting = true
  stopKeepAwake()
})

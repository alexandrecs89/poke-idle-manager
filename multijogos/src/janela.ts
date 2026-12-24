import { app, BrowserWindow, Menu, Tray, nativeImage, powerSaveBlocker } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { EDICAO } from './edicao'
import { AUSENCIA_MINIMA_MS, isSmoke } from './config'
import { cicloLayout, fecharConta, focarConta, placeViews } from './contas'
import { agendarSalvar, boundsDaJanelaVisiveis, contasDoJogo, publish, salvarEstado } from './dados'
import { fecharTodasTwitch, pararTimerAutoLives, posicionarTwitch } from './lives'
import { finalizarAusencia, iniciarAusencia } from './resumo'
import { S } from './runtime'

let tray: Tray | null = null
let keepAwakeId: number | null = null

// ---------- janela, bandeja e energia ----------

export function aplicarManterAtivo(): void {
  if (S.estado.manterAtivo) {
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

// Liga ou desliga o app na inicializacao do Windows. So no app instalado:
// em desenvolvimento ou nos testes nao mexe no sistema do usuario.
export function aplicarAbrirComWindows(): void {
  if (!app.isPackaged || isSmoke) return
  try {
    const caminho = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath
    app.setLoginItemSettings({ openAtLogin: S.estado.abrirComWindows, path: caminho, args: [] })
  } catch {
    // Sem permissao ou recurso indisponivel: o app segue igual.
  }
}

export function mostrarJanela(): void {
  if (!S.win || S.win.isDestroyed()) {
    if (app.isReady()) criarJanela()
    return
  }
  if (S.win.isMinimized()) S.win.restore()
  if (!S.win.isVisible()) S.win.show()
  S.win.focus()
}

// Le o PNG pelo fs (que enxerga dentro do app.asar) e monta a imagem pelo
// buffer. nativeImage.createFromPath devolve imagem vazia para caminho dentro
// do asar, e o app ficava com o icone padrao do Electron.
function carregarImagem(candidatos: string[]): Electron.NativeImage {
  for (const arquivo of candidatos) {
    try {
      if (!fs.existsSync(arquivo)) continue
      const imagem = nativeImage.createFromBuffer(fs.readFileSync(arquivo))
      if (!imagem.isEmpty()) return imagem
    } catch {
      // Tenta o proximo caminho.
    }
  }
  return nativeImage.createEmpty()
}

export function criarBandeja(): void {
  const icon = carregarImagem([
    path.join(app.getAppPath(), 'src', 'assets', 'tray.png'),
    path.join(__dirname, '..', 'src', 'assets', 'tray.png'),
  ])
  try {
    tray = new Tray(icon)
  } catch {
    return
  }
  tray.setToolTip(EDICAO.nome)
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Mostrar', click: () => mostrarJanela() },
      { label: 'Sair', click: () => void sairApp() },
    ]),
  )
  tray.on('click', () => mostrarJanela())
  tray.on('double-click', () => mostrarJanela())
}

// Na primeira abertura, e em atualizacoes que trazem o apoio pela primeira
// vez, mostra o dialogo de consentimento do Mellowtel antes de ligar o SDK.
// O SDK guarda a resposta, entao o dialogo aparece so uma vez.
export async function pedirConsentimentoInicial(): Promise<void> {
  const sdk = S.mellowtel
  if (!sdk || isSmoke) return
  // Testes usam perfil temporario e nao podem ficar presos em um dialogo.
  if (process.argv.some((arg) => arg.startsWith('--user-data-dir') || arg.startsWith('--remote-debugging-port'))) {
    return
  }
  if (sdk.getOptInStatus() !== undefined) return
  const janela = S.win
  if (!janela || janela.isDestroyed()) return
  if (!janela.isVisible()) {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 3000)
      janela.once('ready-to-show', () => {
        clearTimeout(timer)
        resolve()
      })
    })
  }
  if (!S.mellowtel || !S.win || S.win.isDestroyed()) return
  try {
    const decisao = await S.mellowtel.requestConsent(
      S.win,
      'Apoiar o app e manter os recursos gratuitos',
    )
    if (decisao === true) await S.mellowtel.init()
  } catch (erro) {
    console.error('Falha no consentimento Mellowtel', erro)
  }
  publish()
}

// Liga o SDK quando existe chave. Sem chave o apoio fica desligado.
export function startMellowtel(): void {
  const key = (process.env.MELLOWTEL_KEY || '').trim()
  if (!key) {
    console.warn('MELLOWTEL_KEY ausente: apoio por banda desligado.')
    S.mellowtel = null
    return
  }
  try {
    // O SDK so e carregado agora, depois de o app fixar a pasta de dados da
    // edicao: no primeiro uso ele grava consentimento e identificador nela.
    // Importar antes disso faria todas as edicoes usarem a pasta antiga.
    const { default: Mellowtel } = require('mellowtel-electron') as {
      default: new (key: string, options?: { disableLogs?: boolean }) => import('mellowtel-electron').default
    }
    S.mellowtel = new Mellowtel(key, { disableLogs: false })
    if (S.mellowtel.getOptInStatus()) void S.mellowtel.init()
  } catch (erro) {
    console.error('Falha ao iniciar Mellowtel', erro)
    S.mellowtel = null
  }
}

// Esconde as views nativas enquanto um popover do HTML esta aberto, para ele
// nao ficar coberto pelo jogo e pelas lives.
export function setOverlay(open: boolean): void {
  S.overlayOpen = Boolean(open)
  if (!S.win || S.win.isDestroyed()) return
  placeViews()
}

export async function sairApp(): Promise<void> {
  if (S.quitting) return
  S.quitting = true
  if (S.leituraTimer) clearInterval(S.leituraTimer)
  S.leituraTimer = null
  if (S.saudeTimer) clearInterval(S.saudeTimer)
  S.saudeTimer = null
  if (S.salvarTimer) clearTimeout(S.salvarTimer)
  if (S.publishTimer) clearTimeout(S.publishTimer)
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
  if (S.mellowtel) {
    try {
      await S.mellowtel.shutdown()
    } catch {
      // O SDK pode ja estar parado.
    }
  }
  for (const id of [...S.runtimes.keys()]) fecharConta(id)
  fecharTodasTwitch()
  for (const janela of [...S.twitchLoginWins]) {
    if (!janela.isDestroyed()) janela.destroy()
  }
  S.twitchLoginWins.clear()
  for (const janela of [...S.liveLoginWins]) {
    if (!janela.isDestroyed()) janela.destroy()
  }
  S.liveLoginWins.clear()
  if (S.loginsWorldTimer) clearInterval(S.loginsWorldTimer)
  S.loginsWorldTimer = null
  tray?.destroy()
  tray = null
  S.win?.destroy()
  S.win = null
  app.quit()
}

function iconeApp(): Electron.NativeImage | undefined {
  const imagem = carregarImagem([
    path.join(app.getAppPath(), 'src', 'assets', 'icon.png'),
    path.join(__dirname, '..', 'src', 'assets', 'icon.png'),
  ])
  return imagem.isEmpty() ? undefined : imagem
}

export function criarJanela(): void {
  const iniciarMaximizada = S.estado.janela?.maximizada !== false
  const bounds = iniciarMaximizada ? undefined : boundsDaJanelaVisiveis(S.estado.janela?.bounds)
  S.janelaPronta = false
  S.win = new BrowserWindow({
    width: bounds ? bounds.width : 1400,
    height: bounds ? bounds.height : 900,
    ...(bounds ? { x: bounds.x, y: bounds.y } : {}),
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor: '#14161c',
    title: `${EDICAO.nome} v${app.getVersion()}`,
    icon: iconeApp(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  })
  S.win.removeMenu()
  // O renderer usa document.title = nome do app; sem isso o Windows trocaria o
  // titulo e a versao sumiria da barra de titulo.
  S.win.on('page-title-updated', (event) => event.preventDefault())
  // Atalhos com o painel em foco: os mesmos das views do jogo.
  S.win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    if (input.control && !input.shift && /^[1-9]$/.test(input.key)) {
      const alvo = contasDoJogo(S.estado.jogoSelecionado || '')[Number(input.key) - 1]
      if (alvo) {
        event.preventDefault()
        focarConta(alvo.id)
      }
    } else if (input.control && input.shift && input.key.toLowerCase() === 'l') {
      event.preventDefault()
      cicloLayout()
    }
  })
  S.win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'))
  S.win.once('ready-to-show', () => {
    if (!S.win) return
    if (iniciarMaximizada) S.win.maximize()
    S.win.show()
    setImmediate(() => {
      S.janelaPronta = true
    })
  })
  S.win.on('resize', () => {
    placeViews()
    if (S.janelaPronta) agendarSalvar()
  })
  S.win.on('move', () => {
    if (S.janelaPronta) agendarSalvar()
  })
  S.win.on('maximize', () => {
    placeViews()
    if (S.janelaPronta) agendarSalvar()
  })
  S.win.on('unmaximize', () => {
    placeViews()
    if (S.janelaPronta) agendarSalvar()
  })
  S.win.on('show', () => {
    placeViews()
    if (finalizarAusencia(S.resumo, Date.now(), AUSENCIA_MINIMA_MS)) publish()
  })
  S.win.on('restore', () => {
    placeViews()
    if (finalizarAusencia(S.resumo, Date.now(), AUSENCIA_MINIMA_MS)) publish()
  })
  S.win.on('minimize', () => {
    iniciarAusencia(S.resumo, Date.now())
    placeViews()
  })
  S.win.on('hide', () => {
    posicionarTwitch()
    iniciarAusencia(S.resumo, Date.now())
    placeViews()
  })
  S.win.on('close', (event) => {
    if (S.quitting) return
    event.preventDefault()
    S.win?.hide()
  })
  S.win.on('closed', () => {
    S.win = null
  })
}



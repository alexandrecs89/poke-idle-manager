import { app, BrowserWindow, dialog } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { listarJogos, obterJogo, type AdaptadorJogo, type HudJogo } from './jogos'
import { EDICAO } from './edicao'
import { loadEnvFile } from './env'
import { migrarDadosPiw } from './migracao'
import { prepararPastaDados } from './pastaDados'
import { bloquearViewDoJogo } from './navegacao'
import { fazerBackupDiario } from './backupAutomatico'
import { atualizacaoArquivo, baixarAtualizacao, estadoPublicoAtualizacao, instalarAtualizacao, verificarAtualizacao } from './atualizador'
import { INTERVALO_MEMORIA_GPU_MS, INTERVALO_RECURSOS_MS, INTERVALO_SAUDE_MS, isSmoke, isSmokeAtualizacao, isSmokeLeitor, isSmokeLogin } from './config'
import { anexarConta, atualizarDesempenho, limparTokensOrfaos, salvarTokensDeTodas, verificarMemoriaContas, verificarMemoriaGpu } from './contas'
import { carregarEstado, carregarHistorico, carregarResumoDiario, contaInicial, jogoDe, salvarEstado, tirarAmostra, verificarResumoDiario } from './dados'
import { registrarIpc } from './ipc'
import { aplicarAbrirComWindows, aplicarManterAtivo, criarBandeja, criarJanela, mostrarJanela, pedirConsentimentoInicial, startMellowtel } from './janela'
import { iniciarLeitura, verificarSaude } from './leitura'
import { aplicarAutoLives, iniciarTimerAutoLives, verificarLoginsWorld } from './lives'
import { carregarParceirosSite } from './parceirosSite'
import { contarFunil } from './perfilApp'
import { S } from './runtime'

// No app instalado o .env viaja dentro do app; no desenvolvimento fica na
// pasta do multijogos ou na raiz do repositorio.
loadEnvFile(path.join(app.getAppPath(), '.env'))
if (app.isPackaged) {
  loadEnvFile(path.join(process.resourcesPath, '.env'))
} else {
  loadEnvFile(path.join(app.getAppPath(), '..', '.env'))
}

// Nome exibido pelo Windows na barra de titulo e nos dialogos nativos, inclusive
// os do Mellowtel (o SDK usa app.getName() quando nao passa um titulo).
app.setName(EDICAO.nome)

// Reduz prompts inesperados do SO durante o trabalho em segundo plano do SDK.
// Carrega so o helper de flags: importar o pacote inteiro aqui criaria o
// armazenamento do SDK antes de o app trocar a pasta de dados.
try {
  const { setupMellowtelApp } = require('mellowtel-electron/dist/utils/app-setup') as {
    setupMellowtelApp: () => void
  }
  setupMellowtelApp()
} catch {
  // Sem o helper o app segue normalmente.
}

// O canal escondido da Twitch so ganha pontos com o video rodando.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
// Os jogos criam muitos canvas 2D e isso enche a memoria do processo GPU.
// Desenhar canvas 2D na CPU corta cerca de 2 GB da memoria privada do GPU.
app.commandLine.appendSwitch('disable-accelerated-2d-canvas')


// Cada edicao tem a sua pasta de dados, separada das pastas das versoes
// 0.1.x. --user-data-dir (testes e perfis temporarios) continua valendo e nao
// e trocado.
const usaUserDataDir = process.argv.some(
  (arg) => arg === '--user-data-dir' || arg.startsWith('--user-data-dir='),
)
let erroPastaDados = ''
if (!isSmoke && !usaUserDataDir) {
  const preparo = prepararPastaDados(
    app.getPath('appData'),
    EDICAO.pastaDados,
    EDICAO.pastasAntigas,
  )
  if (preparo.erro) erroPastaDados = preparo.erro
  else app.setPath('userData', preparo.pasta)
}
if (process.platform === 'win32') app.setAppUserModelId(EDICAO.appId)
let smokeDir = ''
if (isSmoke) {
  // Testes nunca usam a pasta de dados real do usuario nem a pasta das
  // versoes antigas: sempre uma pasta temporaria.
  smokeDir = process.env.PIM_TESTE_DIR
    ? path.resolve(process.env.PIM_TESTE_DIR)
    : path.join(app.getPath('temp'), 'pim-smoke-' + process.pid + '-' + Date.now())
  fs.mkdirSync(smokeDir, { recursive: true })
  app.setPath('userData', smokeDir)
  app.on('will-quit', () => {
    if (!process.env.PIM_TESTE_DIR) {
      try {
        fs.rmSync(smokeDir, { recursive: true, force: true })
      } catch {
        // Arquivo ainda em uso pelo Chromium; o sistema limpa depois.
      }
    }
  })
  if (isSmokeAtualizacao) {
    // Guarda o instalador de teste dentro da pasta temporaria.
    const pastaTemp = path.join(smokeDir, 'temp')
    fs.mkdirSync(pastaTemp, { recursive: true })
    app.setPath('temp', pastaTemp)
  }
}

const temTrava = isSmoke || (!erroPastaDados && app.requestSingleInstanceLock())
if (!temTrava) {
  if (erroPastaDados) {
    // A pasta antiga esta em uso (versao 0.1.x aberta ou outra copia).
    // Avisa e sai, em vez de fechar sem explicacao.
    app.whenReady().then(() => {
      dialog.showMessageBoxSync({
        type: 'error',
        title: EDICAO.nome,
        message: 'Feche a versao antiga do aplicativo e abra este de novo.',
        detail:
          'Os dados desta edicao ficam na pasta "' +
          EDICAO.pastaDados +
          '". A pasta antiga (' +
          (EDICAO.pastasAntigas.join(', ') || 'nenhuma') +
          ') esta em uso por uma versao 0.1.x ou por outra copia aberta. O app nao abriu para nao misturar os dados.\n\nDetalhe: ' +
          erroPastaDados,
        buttons: ['Fechar'],
        noLink: true,
      })
      app.quit()
    })
  } else {
    app.quit()
  }
} else {
  app.on('second-instance', () => mostrarJanela())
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
} else if (isSmokeAtualizacao) {
  // Teste do fluxo de atualizacao contra um servidor local (PIM_UPDATE_URL).
  // Imprime o resultado de cada etapa; nao instala o arquivo.
  app.whenReady().then(async () => {
    try {
      console.log('ATUALIZACAO antes ' + JSON.stringify(instalarAtualizacao()))
      const verificado = await verificarAtualizacao()
      console.log('ATUALIZACAO verificar ' + JSON.stringify(verificado))
      if (verificado.ok && verificado.disponivel) {
        const baixado = await baixarAtualizacao()
        console.log('ATUALIZACAO baixar ' + JSON.stringify(baixado))
      }
      console.log('ATUALIZACAO estado ' + JSON.stringify(estadoPublicoAtualizacao()))
      if (atualizacaoArquivo && fs.existsSync(atualizacaoArquivo)) {
        console.log(
          'ATUALIZACAO arquivo ' + JSON.stringify({ bytes: fs.statSync(atualizacaoArquivo).size }),
        )
        try {
          fs.rmSync(atualizacaoArquivo, { force: true })
        } catch {
          // temporario: o teste apaga a pasta no fim
        }
      }
      app.exit(0)
    } catch (erro) {
      console.log('ATUALIZACAO FAIL: ' + String(erro))
      app.exit(1)
    }
  })
} else if (isSmokeLogin) {
  // Teste das paginas reais de login dos dois jogos com os mesmos bloqueios
  // das views das contas: janela nova negada, permissoes negadas e
  // navegacao fora do dominio do jogo bloqueada.
  // Sem o ouvinte, o Electron fecha o app quando a primeira janela some.
  app.on('window-all-closed', () => undefined)
  app.whenReady().then(async () => {
    const resultados: Array<Record<string, unknown>> = []
    let ok = true
    const jogos = listarJogos()
      .map((resumo) => obterJogo(resumo.id))
      .filter((jogo): jogo is AdaptadorJogo => Boolean(jogo))
    for (const jogo of jogos) {
      const janela = new BrowserWindow({
        show: false,
        width: 900,
        height: 700,
        webPreferences: {
          contextIsolation: true,
          sandbox: true,
          partition: 'temp:login-' + jogo.id,
        },
      })
      const wc = janela.webContents
      bloquearViewDoJogo(wc, wc.session, (url) => jogo.corresponde(url))
      // O Pokeidle.io abre a pagina de divulgacao no urlJogo; o login fica em /app.
      const urlLogin = jogo.id === 'pokeidle-io' ? 'https://pokeidle.io/app' : jogo.urlJogo
      try {
        let carregou = false
        let ultimoErro = ''
        for (let tentativa = 0; tentativa < 3 && !carregou; tentativa += 1) {
          try {
            await wc.loadURL(urlLogin)
            carregou = true
          } catch (erro) {
            ultimoErro = String(erro)
            await new Promise((resolve) => setTimeout(resolve, 2000))
          }
        }
        if (!carregou) throw new Error(ultimoErro || 'falha ao carregar')
        let tela = 'carregando'
        for (let i = 0; i < 25; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, 1000))
          try {
            const hud = (await wc.executeJavaScript(jogo.scriptLeitura())) as HudJogo
            tela = hud && hud.tela ? hud.tela : 'desconhecida'
          } catch {
            // Pagina ainda navegando.
          }
          if (tela === 'login' || tela === 'jogo') break
        }
        // Bloqueios reais na pagina do jogo: janela nova e navegacao externa.
        let popupNegado = false
        try {
          popupNegado =
            (await wc.executeJavaScript(
              "(() => { try { return window.open('https://example.com/') === null } catch { return true } })()",
            )) === true
        } catch {
          popupNegado = true
        }
        let navegacaoExternaBloqueada = false
        try {
          const urlAntes = wc.getURL()
          await wc
            .executeJavaScript("location.href = 'https://example.com/'")
            .catch(() => undefined)
          await new Promise((resolve) => setTimeout(resolve, 800))
          navegacaoExternaBloqueada = wc.getURL() === urlAntes
        } catch {
          navegacaoExternaBloqueada = true
        }
        const bom = (tela === 'login' || tela === 'jogo') && popupNegado && navegacaoExternaBloqueada
        if (!bom) ok = false
        resultados.push({
          jogo: jogo.id,
          url: wc.getURL(),
          tela,
          popupNegado,
          navegacaoExternaBloqueada,
          ok: bom,
        })
      } catch (erro) {
        ok = false
        resultados.push({ jogo: jogo.id, erro: String(erro) })
      }
      janela.destroy()
    }
    const texto = JSON.stringify(resultados)
    if (process.env.PIM_TESTE_SAIDA) {
      try {
        fs.writeFileSync(process.env.PIM_TESTE_SAIDA, texto, 'utf8')
      } catch {
        // Sem arquivo de saida: o console.log abaixo fica como reserva.
      }
    }
    console.log('LOGIN ' + texto)
    // Espera o console e a gravacao terminarem antes de sair.
    setTimeout(() => app.exit(ok ? 0 : 1), 300)
  })
} else if (temTrava) {
  app.whenReady().then(() => {
    if (EDICAO.id === 'piw') {
      try {
        const resultadoMigracao = migrarDadosPiw(app.getPath('userData'))
        if (resultadoMigracao.erro) console.error('Migracao PIW: ' + resultadoMigracao.erro)
      } catch (erro) {
        console.error('Migracao PIW falhou: ' + String(erro))
      }
    }
    carregarEstado()
    limparTokensOrfaos()
    carregarHistorico()
    carregarResumoDiario()
    const indiceJogo = process.argv.indexOf('--jogo')
    const jogoInicial = indiceJogo > -1 ? process.argv[indiceJogo + 1] : ''
    if (jogoInicial && jogoDe(jogoInicial)) S.estado.jogoSelecionado = jogoInicial
    if (!S.estado.contas.length && S.estadoNovo) contaInicial()
    if (!S.estado.jogoSelecionado) S.estado.jogoSelecionado = listarJogos()[0]?.id ?? null
    if (!S.estado.contas.length) salvarEstado()
    fazerBackupDiario(app.getPath('userData'))
    setInterval(() => fazerBackupDiario(app.getPath('userData')), 6 * 60 * 60_000)
    registrarIpc()
    startMellowtel()
    contarFunil()
    criarJanela()
    void pedirConsentimentoInicial()
    criarBandeja()
    aplicarManterAtivo()
    aplicarAbrirComWindows()
    for (const conta of S.estado.contas) {
      if (conta.rodando) anexarConta(conta)
    }
    iniciarLeitura()
    S.saudeTimer = setInterval(verificarSaude, INTERVALO_SAUDE_MS)
    setInterval(atualizarDesempenho, INTERVALO_RECURSOS_MS)
    setInterval(() => {
      atualizarDesempenho()
      verificarMemoriaContas()
      verificarMemoriaGpu()
    }, INTERVALO_MEMORIA_GPU_MS)
    void verificarLoginsWorld()
    S.loginsWorldTimer = setInterval(() => void verificarLoginsWorld(), 15000)
    void carregarParceirosSite()
    setInterval(() => void carregarParceirosSite(), 6 * 60 * 60_000)
    if (S.estado.autoLives) {
      iniciarTimerAutoLives()
      void aplicarAutoLives()
    }
    S.salvarTimer = null
    setInterval(() => {
      if (S.hudSujo) salvarEstado()
    }, 30000)
    // Guarda uma amostra a cada 5 min para o grafico e o CSV de 24 h.
    setTimeout(tirarAmostra, 15000)
    setInterval(tirarAmostra, 5 * 60_000)
    // Copia de seguranca do token: a troca de pagina ja salva na hora; o timer
    // so cobre mudancas feitas pelo proprio jogo sem navegacao.
    setInterval(salvarTokensDeTodas, 60000)
    // Resumo diario: confere a cada minuto se o dia virou e ja passou da hora.
    verificarResumoDiario()
    setInterval(verificarResumoDiario, 60000)
  })

  app.on('before-quit', () => {
    if (!S.quitting) {
      S.quitting = true
      salvarEstado()
      if (S.mellowtel) void S.mellowtel.shutdown().catch(() => undefined)
    }
  })
}


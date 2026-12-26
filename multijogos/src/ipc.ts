import { dialog, ipcMain, shell } from 'electron'
import * as fs from 'node:fs'
import { csvHistorico } from './historico'
import { type AlertasConfig } from './alertas'
import type { Rect } from './tipos'
import { contaPrincipalAuto, normalizarLoginTwitch } from './twitch'
import { baixarAtualizacao, estadoPublicoAtualizacao, instalarAtualizacao, verificarAtualizacao } from './atualizador'
import { MAX_LIVES, MAX_LIVES_PADRAO } from './config'
import { adicionarConta, atualizarConta, contasVisiveis, focarConta, limparSessao, moverConta, placeViews, recarregarConta, recarregarTudo, relogarConta, removerConta } from './contas'
import { normalizarWebhook } from './discord'
import { contaPorId, contasDoJogo, exportarBackup, historicoRecente, importarBackup, jogoDe, livesDoJogo, limparResumoDiario, nomesDasContas, normalizarLimiteMemoriaConta, normalizarLimiteMemoriaGpu, publish, salvarEstado, snapshot } from './dados'
import { aplicarAbrirComWindows, aplicarManterAtivo, sairApp, setOverlay } from './janela'
import { limparUltimo } from './resumo'
import { aplicarCastWorld, desligarCastWorld } from './leitura'
import { abrirLoginLiveWorld, abrirLoginTwitch, aplicarAutoLives, checarTwitch, iniciarTimerAutoLives, pararTimerAutoLives, posicionarTwitch, syncTwitch } from './lives'
import { definirPerfilExtra, enviarContagem, enviarPerfilUso } from './perfilApp'
import { S } from './runtime'

// ---------- IPC ----------

export function registrarIpc(): void {
  ipcMain.handle('estado:get', () => snapshot())
  ipcMain.handle('conta:add', (_event, jogoId: unknown) =>
    adicionarConta(typeof jogoId === 'string' && jogoId ? jogoId : S.estado.jogoSelecionado || ''),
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
  ipcMain.on('conta:clique-reduzida', (evento) => {
    if (S.estado.layout !== 'destaque') return
    const entrada = [...S.runtimes.entries()].find(
      ([, rt]) => !rt.view.webContents.isDestroyed() && rt.view.webContents === evento.sender,
    )
    if (!entrada) return
    const id = entrada[0]
    const visiveis = contasVisiveis()
    const principal = visiveis.find((c) => c.id === S.estado.ativoId) ?? visiveis[0]
    if (!principal || principal.id === id) return
    if (!visiveis.some((c) => c.id === id)) return
    focarConta(id)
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
  ipcMain.handle('app:perfil', (_event, dados: unknown) => {
    definirPerfilExtra(dados)
    void enviarPerfilUso()
    return { ok: true }
  })
  ipcMain.handle('link:abrir', async (_event, url: unknown) => {
    if (typeof url !== 'string' || url.length > 500) return { ok: false }
    if (!/^https?:\/\//i.test(url)) return { ok: false }
    const parceiro = S.parceirosSite.find((item) => item.link === url)
    if (!parceiro) return { ok: false }
    try {
      await shell.openExternal(url)
      const id = String(parceiro.id || '').toLowerCase()
      if (/^[a-z0-9_-]{1,40}$/.test(id)) void enviarContagem('parceiro', id)
      return { ok: true }
    } catch {
      return { ok: false }
    }
  })
  ipcMain.handle('app:abrir-externo', async (_event, url: unknown) => {
    const permitidos = new Set([
      'https://www.mellowtel.com/terms-and-conditions',
      'https://www.mellowtel.com/privacy-policy',
    ])
    if (typeof url !== 'string' || !permitidos.has(url)) return { ok: false }
    try {
      await shell.openExternal(url)
      return { ok: true }
    } catch {
      return { ok: false }
    }
  })
  ipcMain.handle('app:overlay', (_event, open: unknown) => {
    setOverlay(Boolean(open))
    return true
  })
  ipcMain.handle('mellowtel:status', () => ({
    available: Boolean(S.mellowtel),
    optIn: Boolean(S.mellowtel && S.mellowtel.getOptInStatus()),
  }))
  ipcMain.handle('mellowtel:toggleSupport', async () => {
    if (!S.mellowtel) return { ok: false, error: 'Sem chave MELLOWTEL_KEY configurada.' }
    try {
      if (S.mellowtel.getOptInStatus()) {
        await S.mellowtel.optOut()
        return { ok: true, optIn: false }
      }
      // O guia pede consentimento explicito antes de ligar o compartilhamento.
      // O SDK devolve undefined quando o usuario ja respondeu antes, entao o
      // resultado so bloqueia quando a resposta desta vez foi negativa.
      if (!S.win || S.win.isDestroyed()) return { ok: false, error: 'Janela indisponivel.' }
      const decision = await S.mellowtel.requestConsent(
        S.win,
        'Apoiar o app e manter os recursos gratuitos',
      )
      if (decision === false) return { ok: true, optIn: false }
      await S.mellowtel.optIn()
      await S.mellowtel.init()
      return { ok: true, optIn: Boolean(S.mellowtel.getOptInStatus()) }
    } catch (erro) {
      return { ok: false, error: String(erro) }
    }
  })
  ipcMain.handle('mellowtel:gerenciar', async () => {
    if (!S.mellowtel || !S.win || S.win.isDestroyed()) {
      return { ok: false, error: 'Sem chave MELLOWTEL_KEY configurada.' }
    }
    try {
      await S.mellowtel.showConsentSettings(S.win)
      if (S.mellowtel.getOptInStatus()) await S.mellowtel.init()
      return { ok: true, optIn: Boolean(S.mellowtel.getOptInStatus()) }
    } catch (erro) {
      return { ok: false, error: String(erro) }
    }
  })
  ipcMain.handle('jogo:selecionar', (_event, id: unknown) => {
    if (typeof id === 'string' && jogoDe(id)) {
      S.estado.jogoSelecionado = id
      S.verLives = false
      const mesma = contasDoJogo(id)
      if (!mesma.some((c) => c.id === S.estado.ativoId)) {
        S.estado.ativoId = mesma[0]?.id ?? null
      }
      salvarEstado()
      placeViews()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('layout:set', (_event, modo: unknown) => {
    if (modo === 'grade' || modo === 'destaque' || modo === 'unica') {
      S.estado.layout = modo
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
      S.estado.painelPos = modo
      salvarEstado()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('app:compacto', (_event, on: unknown) => {
    S.estado.compacto = Boolean(on)
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('alertas:set', (_event, patch: unknown) => {
    if (patch && typeof patch === 'object') {
      const p = patch as Partial<AlertasConfig> & { modo?: unknown }
      const campos: Array<'pocoes' | 'bolas' | 'revives'> = ['pocoes', 'bolas', 'revives']
      for (const campo of campos) {
        if (p[campo] !== undefined) {
          const n = Number(p[campo])
          S.estado.alertas[campo] = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
        }
      }
      if (typeof p.pocoesAtivo === 'boolean') S.estado.alertas.pocoesAtivo = p.pocoesAtivo
      if (typeof p.bolasAtivo === 'boolean') S.estado.alertas.bolasAtivo = p.bolasAtivo
      if (typeof p.revivesAtivo === 'boolean') S.estado.alertas.revivesAtivo = p.revivesAtivo
      if (typeof p.painel === 'boolean') S.estado.alertas.painel = p.painel
      if (typeof p.avisos === 'boolean') S.estado.alertas.avisos = p.avisos
      if (typeof p.som === 'boolean') S.estado.alertas.som = p.som
      // Compatibilidade com chamadas antigas que mandavam "modo".
      if (p.modo === 'painel' || p.modo === 'notificacao' || p.modo === 'ambos') {
        S.estado.alertas.painel = p.modo !== 'notificacao'
        S.estado.alertas.avisos = p.modo !== 'painel'
      }
      salvarEstado()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('app:menu-minimizado', (_event, on: unknown) => {
    S.estado.menuMinimizado = Boolean(on)
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('lives:layout', (_event, modo: unknown) => {
    if (modo === 'mosaico' || modo === 'destaque' || modo === 'unica') {
      S.estado.layoutLives = modo
      salvarEstado()
      posicionarTwitch()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('lives:focar', (_event, id: unknown) => {
    if (typeof id === 'string' && S.twitchViews.has(id)) {
      S.liveAtiva = id
      posicionarTwitch()
      const rt = S.twitchViews.get(id)
      if (rt && !rt.view.webContents.isDestroyed()) rt.view.webContents.focus()
      publish()
    }
    return snapshot()
  })
  ipcMain.handle('app:manter-ativo', (_event, on: unknown) => {
    S.estado.manterAtivo = Boolean(on)
    aplicarManterAtivo()
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('app:sair', () => {
    void sairApp()
    return { ok: true }
  })
  ipcMain.on('palco:set', (_event, rect: Rect) => {
    if (!rect || typeof rect !== 'object') return
    const x = Number(rect.x)
    const y = Number(rect.y)
    const width = Number(rect.width)
    const height = Number(rect.height)
    if (![x, y, width, height].every(Number.isFinite)) return
    S.palco = { x, y, width, height }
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
    S.estado.autoLives = Boolean(on)
    if (S.estado.autoLives) {
      S.estado.mainId = contaPrincipalAuto(S.estado.contas, S.estado.mainId, 'pokeidle-io')
      S.estado.mainWorldId = contaPrincipalAuto(S.estado.contas, S.estado.mainWorldId, 'pokeidle-world')
      iniciarTimerAutoLives()
      S.autoLivesAvisou = false
      S.autoLivesAvisouLogin = false
      S.autoLivesMotivoWorld = ''
      void aplicarAutoLives()
      void aplicarCastWorld()
    } else {
      pararTimerAutoLives()
      // Desligar fecha as lives e o cast abertos pelo modo automatico.
      void desligarCastWorld()
      for (const conta of S.estado.contas) {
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
  ipcMain.handle('memoria-gpu:set', (_event, valor: unknown) => {
    S.estado.memoriaGpuLimiteMb = normalizarLimiteMemoriaGpu(valor)
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('memoria-conta:set', (_event, valor: unknown) => {
    S.estado.memoriaContaLimiteMb = normalizarLimiteMemoriaConta(valor)
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('app:abrir-com-windows', (_event, on: unknown) => {
    S.estado.abrirComWindows = Boolean(on)
    aplicarAbrirComWindows()
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('app:modo-transmissao', (_event, on: unknown) => {
    S.estado.modoTransmissao = Boolean(on)
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('discord:set', (_event, valor: unknown) => {
    S.estado.discordWebhook = normalizarWebhook(valor)
    salvarEstado()
    publish()
    return snapshot()
  })
  ipcMain.handle('resumo:limpar', () => {
    limparUltimo(S.resumo)
    publish()
    return snapshot()
  })
  ipcMain.handle('resumo-diario:limpar', () => {
    limparResumoDiario()
    return snapshot()
  })
  ipcMain.handle('lives-maximo:set', (_event, valor: unknown) => {
    S.estado.livesMaximo = Number(valor) === MAX_LIVES ? MAX_LIVES : MAX_LIVES_PADRAO
    const principal = S.estado.mainWorldId ? contaPorId(S.estado.mainWorldId) : undefined
    if (principal && principal.jogoId === 'pokeidle-world') {
      if (principal.worldLives.length > S.estado.livesMaximo) {
        principal.worldLives = principal.worldLives.slice(0, S.estado.livesMaximo)
      }
      syncTwitch(principal)
    }
    salvarEstado()
    if (S.estado.autoLives) void aplicarAutoLives()
    publish()
    return snapshot()
  })
  ipcMain.handle('lives:view', (_event, on: unknown) => {
    S.verLives = Boolean(on) && livesDoJogo(S.estado.jogoSelecionado).length > 0
    placeViews()
    publish()
    return snapshot()
  })
  ipcMain.handle('auto-lives:main', (_event, id: unknown) => {
    const escolhida = typeof id === 'string' ? contaPorId(id) : undefined
    if (escolhida && escolhida.jogoId === 'pokeidle-io' && S.estado.mainId !== escolhida.id) {
      const anterior = S.estado.mainId ? contaPorId(S.estado.mainId) : undefined
      if (anterior && anterior.jogoId === 'pokeidle-io') {
        anterior.twitchOn = false
        anterior.twitchLives = []
        syncTwitch(anterior)
      }
      S.estado.mainId = escolhida.id
      salvarEstado()
      if (S.estado.autoLives) void aplicarAutoLives()
      publish()
    } else if (
      escolhida &&
      escolhida.jogoId === 'pokeidle-world' &&
      S.estado.mainWorldId !== escolhida.id
    ) {
      const anterior = S.estado.mainWorldId ? contaPorId(S.estado.mainWorldId) : undefined
      if (anterior && anterior.jogoId === 'pokeidle-world') {
        anterior.worldLivesOn = false
        anterior.worldLives = []
        syncTwitch(anterior)
      }
      S.estado.mainWorldId = escolhida.id
      salvarEstado()
      if (S.estado.autoLives) void aplicarAutoLives()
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
    if (!S.win || S.win.isDestroyed()) return { ok: false }
    const resultado = dialog.showSaveDialogSync(S.win, {
      defaultPath: 'idle-multi-historico.csv',
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    })
    if (!resultado) return { ok: false }
    try {
      const { csv, linhas } = csvHistorico(S.historico, nomesDasContas(), Date.now())
      fs.writeFileSync(resultado, csv, 'utf8')
      return { ok: true, file: resultado, linhas }
    } catch (erro) {
      return { ok: false, erro: String(erro) }
    }
  })
  ipcMain.handle('backup:exportar', () => exportarBackup())
  ipcMain.handle('backup:importar', () => importarBackup())
  ipcMain.handle('atualizacao:estado', () => estadoPublicoAtualizacao())
  ipcMain.handle('atualizacao:verificar', () => verificarAtualizacao())
  ipcMain.handle('atualizacao:baixar', () => baixarAtualizacao())
  ipcMain.handle('atualizacao:instalar', () => instalarAtualizacao())
}



import { app, Notification, dialog, screen } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { randomUUID } from 'node:crypto'
import { listarJogos, obterJogo, type AdaptadorJogo, type CanalTwitch } from './jogos'
import { adicionarAmostra, lerHistorico, podarHistorico, validarBackup, type PontoHistorico } from './historico'
import { accessTokenDe, refreshTokenDe, lerTokens, tokenExpirado } from './jogos/pokeidle-world/sessao'
import { normalizarAlertas } from './alertas'
import { type LayoutLives } from './livesLayout'
import { EDICAO } from './edicao'
import type { Conta, EstadoSalvo, JanelaSalva, LayoutMode, PainelPos, Rect, TwitchRuntime } from './tipos'
import { conflitosTwitch, contaPrincipalAuto, normalizarLiveRef, normalizarLoginTwitch, type LiveRef } from './twitch'
import { ARQUIVO_ESTADO, ARQUIVO_HISTORICO, ARQUIVO_RESUMO_DIARIO, HORA_RESUMO_DIARIO, MEMORIA_CONTA_LIMITE_MAX_MB, MAX_CONTAS, MAX_LIVES, MAX_LIVES_PADRAO, MEMORIA_GPU_LIMITE_MAX_MB, MEMORIA_GPU_LIMITE_PADRAO_MB } from './config'
import { montarMensagemDiscord, normalizarWebhook } from './discord'
import { compararHistorico, concluirDiario, deveGerarDiario, diarioParaSalvar, lerDiario, limparUltimoDiario, registrarEventoDiario as contarEventoDiario, resumosParaPainel, textoResumoDiario, type TipoEventoDiario } from './resumoDiario'
import { anexarConta, fecharConta, limparTokensOrfaos, placeViews } from './contas'
import { aplicarAutoLives, fecharTodasTwitch, iniciarTimerAutoLives, lerBrutoTokens, pararTimerAutoLives, verificarLoginsWorld } from './lives'
import { S, estadoPadrao } from './runtime'

export function jogoDe(id: string | null): AdaptadorJogo | null {
  if (!id) return null
  return obterJogo(id) || null
}

function arquivoEstado(): string {
  return path.join(app.getPath('userData'), ARQUIVO_ESTADO)
}

export function numeroSeguro(valor: unknown): number {
  const n = Number(valor)
  return Number.isFinite(n) ? n : 0
}

export function textoLimitado(valor: unknown, max: number): string {
  return String(valor == null ? '' : valor).trim().slice(0, max)
}

export function normalizarLimiteMemoriaGpu(valor: unknown): number {
  if (valor === undefined || valor === null || valor === '') return MEMORIA_GPU_LIMITE_PADRAO_MB
  const n = Math.round(Number(valor))
  if (!Number.isFinite(n) || n < 0) return MEMORIA_GPU_LIMITE_PADRAO_MB
  return Math.min(MEMORIA_GPU_LIMITE_MAX_MB, n)
}

// Limite de memoria por conta: vazio ou invalido desliga (0).
export function normalizarLimiteMemoriaConta(valor: unknown): number {
  if (valor === undefined || valor === null || valor === '') return 0
  const n = Math.round(Number(valor))
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(MEMORIA_CONTA_LIMITE_MAX_MB, n)
}

// Nome que aparece na tela, nos avisos e no Discord. No modo transmissao os
// nomes viram "Conta 1", "Conta 2" na ordem da lista.
export function rotuloPublico(conta: Conta): string {
  if (!S.estado.modoTransmissao) return conta.rotulo
  const i = S.estado.contas.findIndex((c) => c.id === conta.id)
  return `Conta ${i >= 0 ? i + 1 : 1}`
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

export function boundsDaJanelaVisiveis(bounds: Rect | undefined): Rect | undefined {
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

export function carregarEstado(): void {
  S.estadoNovo = false
  let bruto = ''
  try {
    bruto = fs.readFileSync(arquivoEstado(), 'utf8')
  } catch {
    S.estadoNovo = true
    S.estado = estadoPadrao()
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
    S.estado = {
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
      livesMaximo: dados.livesMaximo === MAX_LIVES ? MAX_LIVES : MAX_LIVES_PADRAO,
      memoriaGpuLimiteMb: normalizarLimiteMemoriaGpu(dados.memoriaGpuLimiteMb),
      memoriaContaLimiteMb: normalizarLimiteMemoriaConta(dados.memoriaContaLimiteMb),
      abrirComWindows: dados.abrirComWindows === true,
      modoTransmissao: dados.modoTransmissao === true,
      discordWebhook: normalizarWebhook(dados.discordWebhook),
      mainId: null,
      mainWorldId: null,
      janela,
    }
    const mainBruto = dados.mainId
    if (
      typeof mainBruto === 'string' &&
      S.estado.contas.some((c) => c.id === mainBruto && c.jogoId === 'pokeidle-io')
    ) {
      S.estado.mainId = mainBruto
    }
    const mainWorldBruto = dados.mainWorldId
    if (
      typeof mainWorldBruto === 'string' &&
      S.estado.contas.some((c) => c.id === mainWorldBruto && c.jogoId === 'pokeidle-world')
    ) {
      S.estado.mainWorldId = mainWorldBruto
    }
    if (S.estado.autoLives) {
      S.estado.mainId = contaPrincipalAuto(S.estado.contas, S.estado.mainId, 'pokeidle-io')
      S.estado.mainWorldId = contaPrincipalAuto(S.estado.contas, S.estado.mainWorldId, 'pokeidle-world')
    }
    if (S.estado.ativoId && !S.estado.contas.some((c) => c.id === S.estado.ativoId)) {
      S.estado.ativoId = null
    }
  } catch {
    S.estadoNovo = true
    S.estado = estadoPadrao()
  }
  if (!S.estado.contas.length && S.estadoNovo) contaInicial()
}

export function contaInicial(): void {
  const jogoId = S.estado.jogoSelecionado || listarJogos()[0]?.id
  if (!jogoId) return
  const id = randomUUID().slice(0, 8)
  S.estado.contas.push({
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
  S.estado.ativoId = id
  S.estado.jogoSelecionado = jogoId
}

function atualizarJanelaNoEstado(): void {
  if (!S.janelaPronta || !S.win || S.win.isDestroyed() || S.win.isMinimized()) return
  const normal = normalizarBoundsJanela(S.win.getNormalBounds())
  S.estado.janela = normal
    ? { maximizada: S.win.isMaximized(), bounds: normal }
    : { maximizada: S.win.isMaximized() }
}

export function salvarEstado(): void {
  atualizarJanelaNoEstado()
  try {
    fs.writeFileSync(arquivoEstado(), JSON.stringify(S.estado, null, 2), 'utf8')
    S.hudSujo = false
  } catch {
    // Sem arquivo de estado o app segue com os dados em memoria.
  }
}

export function agendarSalvar(): void {
  if (S.salvarTimer) return
  S.salvarTimer = setTimeout(() => {
    S.salvarTimer = null
    salvarEstado()
  }, 400)
}

// ---------- historico de 24 h ----------

function arquivoHistorico(): string {
  return path.join(app.getPath('userData'), ARQUIVO_HISTORICO)
}

export function carregarHistorico(): void {
  try {
    S.historico = lerHistorico(JSON.parse(fs.readFileSync(arquivoHistorico(), 'utf8')))
  } catch {
    S.historico = []
  }
}

function salvarHistorico(): void {
  try {
    fs.writeFileSync(arquivoHistorico(), JSON.stringify(S.historico), 'utf8')
  } catch {
    // Sem arquivo o historico vale so nesta sessao.
  }
}

export function historicoRecente(): PontoHistorico[] {
  return podarHistorico(S.historico, Date.now())
}

function valorOuNulo(valor: unknown): number | null {
  if (valor === null || valor === undefined) return null
  const n = Number(valor)
  return Number.isFinite(n) ? n : null
}

export function tirarAmostra(): void {
  const amostras = S.estado.contas.map((conta) => {
    const hud = S.estado.huds[conta.id]
    const emJogo = Boolean(hud && hud.ok && hud.tela === 'jogo')
    return {
      id: conta.id,
      xpPerHour: emJogo ? valorOuNulo(hud.porHora?.xp) : null,
      goldPerHour: emJogo ? valorOuNulo(hud.porHora?.ouro) : null,
    }
  })
  S.historico = adicionarAmostra(S.historico, amostras, Date.now())
  salvarHistorico()
  if (S.win && !S.win.isDestroyed()) S.win.webContents.send('historico:atualizado', historicoRecente())
}

// ---------- resumo diario ----------

function arquivoResumoDiario(): string {
  return path.join(app.getPath('userData'), ARQUIVO_RESUMO_DIARIO)
}

// Carrega os contadores diarios; sem arquivo, comeca a contar agora.
// Grava de novo ja limpo, para o arquivo ficar sempre no formato certo.
export function carregarResumoDiario(): void {
  let bruto: unknown = null
  try {
    bruto = JSON.parse(fs.readFileSync(arquivoResumoDiario(), 'utf8'))
  } catch {
    bruto = null
  }
  S.resumoDiario = lerDiario(bruto, Date.now())
  salvarResumoDiario()
}

function salvarResumoDiario(): void {
  try {
    fs.writeFileSync(arquivoResumoDiario(), JSON.stringify(diarioParaSalvar(S.resumoDiario), null, 2), 'utf8')
  } catch {
    // Sem arquivo, o resumo diario vale so nesta sessao.
  }
}

// Conta o evento no resumo diario (vale com a janela aberta ou escondida).
export function registrarEventoNoDiario(id: string, tipo: TipoEventoDiario): void {
  contarEventoDiario(S.resumoDiario, id, tipo, Date.now())
  salvarResumoDiario()
}

function contaSemLogin(conta: Conta): boolean {
  const estado = sessaoInfoConta(conta).estado
  return estado === 'sem-login' || estado === 'expirada'
}

// Gera o resumo diario quando o dia local virou e ja passou da hora marcada.
export function verificarResumoDiario(): void {
  const agora = Date.now()
  if (!deveGerarDiario(S.resumoDiario, agora, HORA_RESUMO_DIARIO)) return
  const contas = S.estado.contas.map((conta) => ({
    id: conta.id,
    nome: rotuloPublico(conta),
    semLogin: contaSemLogin(conta),
  }))
  const resumo = concluirDiario(S.resumoDiario, agora, contas, S.historico)
  salvarResumoDiario()
  publish()
  // Sem webhook configurado, enviarDiscord nao faz nada.
  enviarDiscord(textoResumoDiario(resumo))
}

// Fechar o resumo no painel so apaga o texto; os contadores seguem.
export function limparResumoDiario(): void {
  limparUltimoDiario(S.resumoDiario)
  publish()
}

// Tira do historico os pontos de contas que ja nao existem.
export function limparHistoricoDeContas(): void {
  const ids = new Set(S.estado.contas.map((c) => c.id))
  const antes = S.historico.length
  S.historico = S.historico.filter((p) => ids.has(p.id))
  if (S.historico.length !== antes) salvarHistorico()
}

export function nomesDasContas(): Record<string, string> {
  const nomes: Record<string, string> = {}
  for (const conta of S.estado.contas) nomes[conta.id] = conta.rotulo
  return nomes
}

export function exportarBackup(): { ok: boolean; file?: string; erro?: string } {
  if (!S.win || S.win.isDestroyed()) return { ok: false }
  const resultado = dialog.showSaveDialogSync(S.win, {
    defaultPath: 'idle-multi-backup.json',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (!resultado) return { ok: false }
  try {
    const dados = {
      app: 'idle-multi',
      versao: 1,
      contas: S.estado.contas,
      layout: S.estado.layout,
      layoutLives: S.estado.layoutLives,
      painelPos: S.estado.painelPos,
      compacto: S.estado.compacto,
      menuMinimizado: S.estado.menuMinimizado,
      ativoId: S.estado.ativoId,
      jogoSelecionado: S.estado.jogoSelecionado,
      alertas: S.estado.alertas,
      manterAtivo: S.estado.manterAtivo,
      twitchCanais: S.estado.twitchCanais,
      autoLives: S.estado.autoLives,
      livesMaximo: S.estado.livesMaximo,
      memoriaGpuLimiteMb: S.estado.memoriaGpuLimiteMb,
      memoriaContaLimiteMb: S.estado.memoriaContaLimiteMb,
      abrirComWindows: S.estado.abrirComWindows,
      modoTransmissao: S.estado.modoTransmissao,
      mainId: S.estado.mainId,
      mainWorldId: S.estado.mainWorldId,
    }
    fs.writeFileSync(resultado, JSON.stringify(dados, null, 2), 'utf8')
    return { ok: true, file: resultado }
  } catch (erro) {
    return { ok: false, erro: String(erro) }
  }
}

// Troca o estado pelo backup. Fecha as views e abre as contas do backup.
export function importarBackup(): { ok: boolean; erro?: string } {
  if (!S.win || S.win.isDestroyed()) return { ok: false }
  const resultado = dialog.showOpenDialogSync(S.win, {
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
    // O webhook do Discord fica so no computador: o backup nao o leva.
    const dadosBackup = { ...conferido.dados, discordWebhook: S.estado.discordWebhook }
    fs.writeFileSync(arquivoEstado(), JSON.stringify(dadosBackup, null, 2), 'utf8')
  } catch (erro) {
    return { ok: false, erro: String(erro) }
  }
  pararTimerAutoLives()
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
  S.avisosTwitch.clear()
  S.loginsWorld.clear()
  carregarEstado()
  limparTokensOrfaos()
  if (!S.estado.jogoSelecionado) S.estado.jogoSelecionado = listarJogos()[0]?.id ?? null
  if (!S.estado.contas.some((c) => c.id === S.estado.ativoId)) {
    S.estado.ativoId = S.estado.contas[0]?.id ?? null
  }
  salvarEstado()
  limparHistoricoDeContas()
  for (const conta of S.estado.contas) {
    if (conta.rodando) anexarConta(conta)
  }
  placeViews()
  if (S.estado.autoLives) {
    iniciarTimerAutoLives()
    aplicarAutoLives()
  }
  void verificarLoginsWorld()
  publish()
  return { ok: true }
}

export function contaPorId(id: string): Conta | undefined {
  return S.estado.contas.find((c) => c.id === id)
}

export function contasDoJogo(jogoId: string): Conta[] {
  return S.estado.contas.filter((c) => c.jogoId === jogoId)
}

function sessaoInfoConta(conta: Conta): {
  estado: 'ativa' | 'expirada' | 'sem-login' | 'desconhecida'
} {
  if (!conta.rodando) return { estado: 'desconhecida' }
  const hud = S.estado.huds[conta.id]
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

export function loginsDaConta(contaId: string): { twitch: boolean; kick: boolean } {
  return S.loginsWorld.get(contaId) || { twitch: false, kick: false }
}

export function livesDoJogo(jogoId: string | null): Array<[string, TwitchRuntime]> {
  if (!jogoId) return []
  return [...S.twitchViews.entries()].filter(
    ([, rt]) => rt.jogoId === jogoId && !rt.view.webContents.isDestroyed(),
  )
}

function chaveLiveAtual(): string {
  const chaves = livesDoJogo(S.estado.jogoSelecionado).map(([chave]) => chave)
  if (S.liveAtiva && chaves.includes(S.liveAtiva)) return S.liveAtiva
  return chaves[0] || ''
}

function listaLivesAbertas(): Array<Record<string, unknown>> {
  const ativa = chaveLiveAtual()
  return livesDoJogo(S.estado.jogoSelecionado).map(([id, rt]) => {
    const conta = contaPorId(rt.contaId)
    return {
      id,
      jogoId: rt.jogoId,
      plataforma: rt.plataforma,
      canal: rt.canal,
      contaId: rt.contaId,
      conta: conta ? rotuloPublico(conta) : 'Conta',
      ativa: id === ativa,
    }
  })
}

export function snapshot(): Record<string, unknown> {
  const jogos = listarJogos()
  return {
    nomeApp: EDICAO.nome,
    jogos: [...jogos],
    jogoSelecionado: S.estado.jogoSelecionado,
    contas: S.estado.contas.map((conta) => {
      const rt = S.runtimes.get(conta.id)
      return {
        ...conta,
        rotulo: rotuloPublico(conta),
        status: rt?.status ?? 'parada',
        hud: S.estado.huds[conta.id] ?? null,
        sessaoInfo: sessaoInfoConta(conta),
        loginsWorld: loginsDaConta(conta.id),
        boosts: rt?.boosts ?? [],
        boostsVistos: Boolean(rt?.boostsEm),
        leituraSuspeita: Boolean(rt?.leituraSuspeita),
        producaoParada: Boolean(rt?.producaoParada),
      }
    }),
    layout: S.estado.layout,
    layoutLives: S.estado.layoutLives,
    painelPos: S.estado.painelPos,
    compacto: S.estado.compacto,
    menuMinimizado: S.estado.menuMinimizado,
    ativoId: S.estado.ativoId,
    alertas: S.estado.alertas,
    manterAtivo: S.estado.manterAtivo,
    twitchCanais: S.estado.twitchCanais,
    twitchConflitos: conflitosTwitch(listaLoginsTwitch()),
    autoLives: S.estado.autoLives,
    livesMaximo: S.estado.livesMaximo,
    memoriaGpuLimiteMb: S.estado.memoriaGpuLimiteMb,
    memoriaContaLimiteMb: S.estado.memoriaContaLimiteMb,
    abrirComWindows: S.estado.abrirComWindows,
    modoTransmissao: S.estado.modoTransmissao,
    discordWebhook: S.estado.discordWebhook,
    desempenho: S.desempenho,
    resumo: S.resumo.ultimo,
    resumoDiario: S.resumoDiario.ultimo,
    resumoHistorico: resumosParaPainel(S.resumoDiario.historico),
    resumoComparacao: compararHistorico(S.resumoDiario.historico),
    mainId: S.estado.mainId,
    mainWorldId: S.estado.mainWorldId,
    livesAbertas: livesDoJogo(S.estado.jogoSelecionado).length,
    lives: listaLivesAbertas(),
    vendoLives: S.verLives && livesDoJogo(S.estado.jogoSelecionado).length > 0,
    parceiros: S.parceirosSite,
    max: MAX_CONTAS,
  }
}

export function loginTwitchDa(conta: Conta): string | null {
  return (
    normalizarLoginTwitch(S.estado.huds[conta.id]?.twitch?.login) ||
    normalizarLoginTwitch(conta.twitchLogin) ||
    null
  )
}

export function listaLoginsTwitch(): Array<{ id: string; rotulo: string; login: string | null }> {
  return S.estado.contas.map((conta) => ({
    id: conta.id,
    rotulo: rotuloPublico(conta),
    login: loginTwitchDa(conta),
  }))
}

function enviarEstado(): void {
  if (S.win && !S.win.isDestroyed()) S.win.webContents.send('estado:atualizado', snapshot())
}

// Agrupa mudancas seguidas das leituras do HUD.
export function publish(): void {
  if (S.publishTimer) return
  S.publishTimer = setTimeout(() => {
    S.publishTimer = null
    enviarEstado()
  }, 120)
}

// Acao do usuario (clique no cartao ou na conta reduzida): envia na hora,
// sem o agrupamento de 120 ms do publish().
export function publicarAgora(): void {
  if (S.publishTimer) {
    clearTimeout(S.publishTimer)
    S.publishTimer = null
  }
  enviarEstado()
}

export function notificarSistema(titulo: string, mensagem: string): void {
  try {
    if (Notification.isSupported()) new Notification({ title: titulo, body: mensagem }).show()
  } catch {
    // Sem notificacao do sistema, o aviso do painel ainda aparece.
  }
}

// Manda a mensagem para o webhook do Discord, se o usuario configurou um.
// Sem espera e sem nova tentativa: um aviso perdido nao trava o app.
export function enviarDiscord(mensagem: string): void {
  const url = normalizarWebhook(S.estado.discordWebhook)
  if (!url) return
  const content = montarMensagemDiscord(mensagem)
  if (!content || typeof fetch !== 'function') return
  try {
    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(8000),
    })
      .then((resposta) => (resposta.body ? resposta.body.cancel().catch(() => undefined) : undefined))
      .catch(() => undefined)
  } catch {
    // Sem rede ou endereco recusado: o aviso local continua.
  }
}

export function avisar(mensagem: string): void {
  if (S.win && !S.win.isDestroyed()) S.win.webContents.send('app:log', mensagem)
}

// Evento raro do jogo (shiny, item raro, chefe): avisa no painel, no sistema
// e no Discord. A leitura nunca clica nem age no jogo.
export function avisarEventoRaro(mensagem: string): void {
  avisar(mensagem)
  notificarSistema(EDICAO.nome, mensagem)
  enviarDiscord(mensagem)
}

// Alerta de suprimento: o tipo "Avisos" controla a lista inferior e a
// notificacao do sistema; o tipo "Painel" e aplicado no cartao da conta.
export function avisarAlerta(mensagem: string): void {
  if (!S.estado.alertas.avisos) return
  avisar(mensagem)
  notificarSistema(EDICAO.nome, mensagem)
  enviarDiscord(mensagem)
}



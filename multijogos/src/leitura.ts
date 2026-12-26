import * as fs from 'node:fs'
import { type HudJogo } from './jogos'
import { avaliarAlertas, type ChaveAlerta } from './alertas'
import type { Conta, Runtime, Status } from './tipos'
import { ESPERA_RECUPERACAO_LOGIN_MS, ESPERA_SAUDE_BASE_MS, INTERVALO_LEITURA_MS, JANELA_RESET_RECARGAS_MS, LIMITE_FALHAS_LEITURA, LIMITE_LEITURA_PRESA_MS, LIMITE_LEITURA_SUSPEITA_MS, LIMITE_PARADO_MS, LIMITE_PRODUCAO_PARADA_MS, MAX_RECARGAS_SAUDE } from './config'
import { agendarReconexao, aplicarSessaoWs, limparSessaoInvalidaWorld, recuperarConta, setStatus } from './contas'
import { agendarSalvar, avisar, avisarAlerta, avisarEventoRaro, contaPorId, enviarDiscord, jogoDe, publish, rotuloPublico } from './dados'
import { detectarEventosRaros, type TipoEventoRaro } from './eventosRaros'
import { atualizarTwitch } from './lives'
import { S } from './runtime'
import { avaliarProducao, textoProducaoParada } from './producaoParada'
import { ganhosMedios } from './resumoDiario'
import { leituraParada } from './saudeLeitura'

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
  if (!S.estado.alertas.som) return
  if (S.win && !S.win.isDestroyed()) S.win.webContents.send('alerta:som')
}

const NOMES_ALERTA: Record<ChaveAlerta, string> = {
  pocoes: 'poções',
  bolas: 'bolas',
  revives: 'revives',
}

function checarAlertas(conta: Conta, rt: Runtime, hud: HudJogo): void {
  if (hud.tela !== 'jogo') return
  const resultado = avaliarAlertas(hud, S.estado.alertas, rt.alertaEstado, {
    revives: conta.jogoId !== 'pokeidle-world',
  })
  rt.alertaEstado = resultado.estado
  if (!resultado.disparados.length) return
  for (const item of resultado.disparados) {
    avisarAlerta(
      `${rotuloPublico(conta)}: só ${item.valor} ${NOMES_ALERTA[item.chave]} (alerta em ${item.limite}).`,
    )
  }
  tocarAlertaSonoro()
}

const NOMES_EVENTO_RARO: Record<TipoEventoRaro, string> = {
  shiny: 'shiny',
  item: 'item raro',
  chefe: 'chefe',
}

// Avisa eventos raros visiveis no HUD (shiny, item raro, chefe) sem clicar
// nem agir no jogo. A primeira leitura so guarda a base do que ja estava
// na tela; depois disso, cada linha ou shiny novo dispara um aviso.
function checarEventosRaros(conta: Conta, rt: Runtime, hud: HudJogo): void {
  if (hud.tela !== 'jogo') return
  const linhas = Array.isArray(hud.eventos) ? hud.eventos : []
  const shinies = (hud.equipe || [])
    .filter((p) => p && p.shiny && p.nome)
    .map((p) => String(p.nome))
  const resultado = detectarEventosRaros(rt.eventosRaros, { linhas, shinies })
  rt.eventosRaros = resultado.estado
  for (const evento of resultado.novos) {
    avisarEventoRaro(
      `${rotuloPublico(conta)}: evento raro (${NOMES_EVENTO_RARO[evento.tipo]}): ${evento.texto}`,
    )
  }
}

// ---------- cast automatico do Poke Idle World ----------
// Com "Abrir lives automaticamente" ligado, o app manda cast-set (sem senha)
// pela conexao WebSocket do jogo em todas as contas do Poke Idle World.
const INTERVALO_TENTATIVA_CAST_MS = 20_000

async function comandoCastWorld(conta: Conta, ligar: boolean): Promise<string> {
  const rt = S.runtimes.get(conta.id)
  if (!rt || rt.view.webContents.isDestroyed()) return 'sem-socket'
  const script = `(async () => {
    try {
      const sockets = Array.isArray(window.__idleMultiSockets) ? window.__idleMultiSockets : [];
      const abertos = sockets.filter((s) => s && s.readyState === 1);
      const ws = abertos.slice().reverse().find((s) => s.__idleMultiJogo) || abertos[abertos.length - 1];
      if (!ws) return 'sem-socket';
      const enviar = (obj) => ws.send(JSON.stringify(obj));
      window.__idleMultiCastState = null;
      enviar({ type: 'cast-get' });
      for (let i = 0; i < 12; i++) {
        await new Promise((r) => setTimeout(r, 100));
        if (window.__idleMultiCastState) break;
      }
      const estado = window.__idleMultiCastState;
      if (${ligar ? 'true' : 'false'}) {
        if (estado && estado.on) return 'ja-ligado';
        enviar({ type: 'cast-set', on: true, password: '', title: '' });
        return 'ligado';
      }
      if (estado && !estado.on) return 'ja-desligado';
      enviar({ type: 'cast-set', on: false });
      return 'desligado';
    } catch (e) {
      return 'erro';
    }
  })()`
  try {
    return String(await rt.view.webContents.executeJavaScript(script))
  } catch {
    return 'erro'
  }
}

export async function aplicarCastWorld(): Promise<void> {
  if (!S.estado.autoLives) return
  const agora = Date.now()
  const alvos: Conta[] = []
  for (const conta of S.estado.contas) {
    if (conta.jogoId !== 'pokeidle-world' || !conta.rodando) continue
    const rt = S.runtimes.get(conta.id)
    if (!rt || rt.view.webContents.isDestroyed()) continue
    // Ja ligado (pelo app ou pelo usuario): nao mexe.
    if (rt.castOn === true) continue
    if (agora - rt.castTentativaEm < INTERVALO_TENTATIVA_CAST_MS) continue
    rt.castTentativaEm = agora
    alvos.push(conta)
  }
  if (!alvos.length) return
  await Promise.all(
    alvos.map(async (conta) => {
      const rt = S.runtimes.get(conta.id)
      if (!rt) return
      const resultado = await comandoCastWorld(conta, true)
      if (resultado === 'ligado') rt.castAuto = true
      else if (resultado === 'ja-ligado') rt.castOn = true
    }),
  )
}

export async function desligarCastWorld(): Promise<void> {
  const contas = S.estado.contas.filter((c) => c.jogoId === 'pokeidle-world' && c.rodando)
  await Promise.all(
    contas.map(async (conta) => {
      const rt = S.runtimes.get(conta.id)
      if (!rt || !rt.castAuto) return
      rt.castTentativaEm = 0
      await comandoCastWorld(conta, false)
      rt.castAuto = false
      rt.castOn = false
    }),
  )
}

async function lerConta(contaId: string): Promise<void> {
  const conta = contaPorId(contaId)
  const rt = S.runtimes.get(contaId)
  if (!conta || !rt || rt.lendo) return
  if (rt.view.webContents.isDestroyed()) return
  const jogo = jogoDe(conta.jogoId)
  if (!jogo) return
  rt.lendo = true
  rt.lendoDesde = Date.now()
  const seq = ++rt.leituraSeq
  try {
    const hud = (await rt.view.webContents.executeJavaScript(
      jogo.scriptLeitura({ debug: Boolean(process.env.PIM_DEBUG_LEITURA) }),
    )) as HudJogo
    // A conta pode ter sido recarregada pela verificacao de saude durante a leitura.
    if (seq !== rt.leituraSeq || !S.runtimes.has(contaId)) return
    rt.falhasLeitura = 0
    const textoHud = JSON.stringify(hud)
    if (textoHud !== rt.ultimoHudTexto) {
      // A primeira leitura depois de carregar a pagina nao conta como sinal
      // de que o leitor voltou: so uma mudanca real apaga a suspeita.
      const primeiraAposCarga = rt.ultimoHudTexto === ''
      rt.ultimoHudTexto = textoHud
      rt.ultimaMudancaHud = Date.now()
      if (rt.leituraSuspeita && !primeiraAposCarga) rt.leituraSuspeita = false
      // Atividade real depois do periodo de espera zera o limite de recargas.
      // So age quando ha recargas gastas: com o contador zerado, uma tela que
      // oscila nao reinicia o estado a cada mudanca de HUD.
      if (
        rt.recargasSaude > 0 &&
        Date.now() - rt.ultimaRecargaSaude > JANELA_RESET_RECARGAS_MS
      ) {
        rt.recargasSaude = 0
        rt.ultimaRecargaSaude = 0
      }
    }
    if (conta.jogoId === 'pokeidle-io') {
      aplicarSessaoWs(rt, hud)
      atualizarTwitch(conta, hud)
    }
    S.estado.huds[conta.id] = hud
    S.hudSujo = true
    const status = statusDoHud(hud)
    if (status) {
      setStatus(rt, conta, status)
      if (status === 'login') recuperarConta(conta.id, 'precisa de login', ESPERA_RECUPERACAO_LOGIN_MS)
    }
    // O jogo recusou a sessao salva e ficou preso no erro: limpa a copia e
    // volta para o login, em vez de restaurar os mesmos tokens de novo.
    if (conta.jogoId === 'pokeidle-world' && hud.extras && hud.extras.sessaoErro === 1) {
      void limparSessaoInvalidaWorld(conta.id)
    }
    if (conta.nomeAuto && hud.jogador && hud.jogador !== conta.rotulo) {
      conta.rotulo = hud.jogador
      agendarSalvar()
    }
    checarAlertas(conta, rt, hud)
    checarEventosRaros(conta, rt, hud)
    if (conta.jogoId === 'pokeidle-world' && S.estado.autoLives && hud.tela === 'jogo') {
      void aplicarCastWorld()
    }
    const payload = { contaId: conta.id, jogoId: conta.jogoId, hud, em: new Date().toISOString() }
    gravarHud(payload)
    publish()
  } catch (erro) {
    if (seq === rt.leituraSeq) rt.falhasLeitura += 1
    const payload = { contaId: conta.id, jogoId: conta.jogoId, erro: String(erro), em: new Date().toISOString() }
    gravarHud(payload)
  } finally {
    if (seq === rt.leituraSeq) {
      rt.lendo = false
      rt.lendoDesde = 0
    }
  }
}

// Recarrega a tela de uma conta travada, sem mexer nas outras contas.
// Respeita o limite por conta e, para tela parada, a espera crescente.
function recarregarPorSaude(
  conta: Conta,
  rt: Runtime,
  motivo: string,
  tipo: 'parada' | 'falha',
): void {
  if (rt.timer || rt.view.webContents.isDestroyed()) return
  if (rt.recargasSaude >= MAX_RECARGAS_SAUDE) return
  const agora = Date.now()
  // Espera crescente so para tela parada, onde o sinal pode ser falso.
  const espera = ESPERA_SAUDE_BASE_MS * 2 ** rt.recargasSaude
  if (tipo === 'parada' && agora - rt.ultimaRecargaSaude < espera) return
  rt.recargasSaude += 1
  rt.ultimaRecargaSaude = agora
  rt.falhasLeitura = 0
  rt.ultimaMudancaHud = agora
  rt.ultimoQuadroEm = agora
  const mensagem = `${rotuloPublico(conta)}: ${motivo}. Recarregando a tela.`
  avisar(mensagem)
  enviarDiscord(mensagem)
  setStatus(rt, conta, 'travada')
  agendarReconexao(conta.id, 3000)
}

// Avisa uma vez quando o HUD para de mudar com a conta rodando. O WebSocket
// pode continuar ativo: se o jogo atualizar e o leitor quebrar, o HUD lido
// fica igual e a conta aparece como Rodando sem dados novos.
function verificarSuspeita(conta: Conta, rt: Runtime, agora: number): void {
  if (rt.leituraSuspeita) return
  if (!leituraParada(agora, rt.ultimaMudancaHud, LIMITE_LEITURA_SUSPEITA_MS)) return
  rt.leituraSuspeita = true
  const minutos = Math.max(1, Math.round((agora - rt.ultimaMudancaHud) / 60_000))
  const mensagem = `${rotuloPublico(conta)}: a leitura do HUD está parada há ${minutos} min. O jogo pode ter atualizado e quebrado o leitor.`
  avisar(mensagem)
  enviarDiscord(mensagem)
  publish()
}

function valorProducao(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

function resetarProducao(rt: Runtime): void {
  if (rt.producaoBaixaDesde === 0 && !rt.producaoParada) return
  rt.producaoBaixaDesde = 0
  rt.producaoParada = false
  publish()
}

// Avisa uma vez quando a conta esta rodando, mas o ouro/h e o XP/h ficam
// zerados ou muito abaixo da media recente por alguns minutos. O aviso some
// quando a producao volta ao normal.
function verificarProducao(conta: Conta, rt: Runtime, hud: HudJogo, agora: number): void {
  const ouroHora = valorProducao(hud.porHora?.ouro)
  const xpHora = valorProducao(hud.porHora?.xp)
  const media = ganhosMedios(S.historico, [conta.id], agora)[conta.id] || {
    ouroHora: null,
    xpHora: null,
  }
  const decisao = avaliarProducao({
    agora,
    desde: rt.producaoBaixaDesde,
    ouroHora,
    xpHora,
    mediaOuroHora: media.ouroHora,
    mediaXpHora: media.xpHora,
    limiteMs: LIMITE_PRODUCAO_PARADA_MS,
  })
  if (!decisao.baixa) {
    resetarProducao(rt)
    return
  }
  rt.producaoBaixaDesde = decisao.desde
  const antes = rt.producaoParada
  rt.producaoParada = antes || decisao.avisar
  if (!antes && rt.producaoParada) {
    const mensagem = textoProducaoParada(
      rotuloPublico(conta),
      { ouroHora, xpHora, mediaOuroHora: media.ouroHora, mediaXpHora: media.xpHora },
      (agora - decisao.desde) / 60_000,
    )
    avisar(mensagem)
    enviarDiscord(mensagem)
    publish()
  }
}

// Confere de tempos em tempos se alguma tela parou de responder ou de andar.
// So recarrega quando os sinais sao claros, para nao interromper o jogo normal.
export function verificarSaude(): void {
  const agora = Date.now()
  for (const [id, rt] of S.runtimes) {
    const conta = contaPorId(id)
    if (!conta || !conta.rodando || rt.view.webContents.isDestroyed()) {
      if (conta && !conta.rodando) resetarProducao(rt)
      continue
    }
    if (rt.timer) continue
    if (rt.lendo && rt.lendoDesde > 0 && agora - rt.lendoDesde > LIMITE_LEITURA_PRESA_MS) {
      rt.leituraSeq += 1
      rt.lendo = false
      rt.lendoDesde = 0
      recarregarPorSaude(conta, rt, 'a leitura parou de responder', 'falha')
      continue
    }
    if (rt.status !== 'ok') {
      resetarProducao(rt)
      if (rt.status === 'carregando') verificarSuspeita(conta, rt, agora)
      continue
    }
    if (rt.falhasLeitura >= LIMITE_FALHAS_LEITURA) {
      recarregarPorSaude(conta, rt, 'a leitura falhou varias vezes', 'falha')
      continue
    }
    verificarSuspeita(conta, rt, agora)
    const hud = S.estado.huds[id]
    if (!hud || !hud.ok || hud.tela !== 'jogo') {
      resetarProducao(rt)
      continue
    }
    verificarProducao(conta, rt, hud, agora)
    if (
      agora - rt.ultimaMudancaHud > LIMITE_PARADO_MS &&
      agora - rt.ultimoQuadroEm > LIMITE_PARADO_MS
    ) {
      recarregarPorSaude(conta, rt, 'a tela ficou parada', 'parada')
    }
  }
}

export function iniciarLeitura(): void {
  if (S.leituraTimer) clearInterval(S.leituraTimer)
  S.leituraTimer = setInterval(() => {
    for (const id of [...S.runtimes.keys()]) void lerConta(id)
  }, INTERVALO_LEITURA_MS)
}



// Resumo diario: uma vez por dia o app resume o que aconteceu nas contas
// (quedas, voltas, recargas, logins e contas sem login) e os ganhos por hora
// das ultimas 24 h. Sem Electron: o processo principal guarda o estado.

import type { PontoHistorico } from './historico'

export type TipoEventoDiario = 'queda' | 'volta' | 'recarga' | 'login'

export interface ContaDiaria {
  id: string
  queda: number
  volta: number
  recarga: number
  login: number
}

export interface ContaAtualDiaria {
  id: string
  nome: string
  semLogin: boolean
}

export interface ContaResumoDiario extends ContaDiaria {
  nome: string
  ouroHora: number | null
  xpHora: number | null
  semLogin: boolean
}

export interface TotaisDiarios {
  queda: number
  volta: number
  recarga: number
  login: number
  semLogin: number
}

export interface ResumoDiario {
  desde: number
  ate: number
  ms: number
  contas: ContaResumoDiario[]
  totais: TotaisDiarios
}

export interface DiarioEstado {
  // Inicio da janela atual (ultimo resumo gerado ou primeira execucao).
  desde: number
  // Dia local (AAAA-MM-DD) do ultimo resumo gerado; evita gerar duas vezes.
  ultimoDia: string
  contas: Map<string, ContaDiaria>
  // Ultimo resumo gerado: fica so na memoria e some quando o app fecha.
  ultimo: ResumoDiario | null
  // Ultimos resumos diarios guardados no arquivo, sem nomes de conta.
  historico: ResumoDiarioSalvo[]
}

export interface ContaResumoSalva {
  id: string
  queda: number
  volta: number
  recarga: number
  login: number
  ouroHora: number | null
  xpHora: number | null
  semLogin: boolean
}

// Resumo guardado no arquivo: so IDs internos, contadores e medias.
export interface ResumoDiarioSalvo {
  dia: string
  ate: number
  ms: number
  totais: TotaisDiarios
  contas: ContaResumoSalva[]
}

// Linha do historico enviada ao painel: totais e medias, sem nomes nem IDs.
export interface ResumoDiaPainel {
  dia: string
  ate: number
  ms: number
  totais: TotaisDiarios
  ouroHora: number | null
  xpHora: number | null
}

export interface ResumoBase {
  totais: TotaisDiarios
  ouroHora: number | null
  xpHora: number | null
}

export interface Diferenca {
  valor: number
  referencia: number
  delta: number
  pct: number | null
}

export interface ComparacaoResumo {
  queda: Diferenca
  volta: Diferenca
  recarga: Diferenca
  login: Diferenca
  semLogin: Diferenca
  ouroHora: Diferenca | null
  xpHora: Diferenca | null
}

export interface ComparacaoHistorico {
  anteriorAte: number | null
  vsDia: ComparacaoResumo | null
  vsSemana: ComparacaoResumo | null
}

export interface DiarioSalvo {
  desde: number
  ultimoDia: string
  contas: ContaDiaria[]
  historico: ResumoDiarioSalvo[]
}

export interface GanhoMedio {
  ouroHora: number | null
  xpHora: number | null
}

const DIA_MS = 24 * 60 * 60 * 1000
// Quantidade de resumos diarios guardados no arquivo e no painel.
export const DIAS_HISTORICO_RESUMO = 7
// Hora local padrao do resumo diario; config.ts usa este mesmo valor.
export const HORA_RESUMO_PADRAO = 9

function doisDigitos(n: number): string {
  return String(n).padStart(2, '0')
}

// Dia local (AAAA-MM-DD) usado para gerar o resumo uma vez por dia.
export function diaLocal(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`
}

function inicioDoDiaLocal(ms: number): number {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function horaValida(hora: unknown): number {
  const n = Math.floor(Number(hora))
  if (!Number.isFinite(n) || n < 0) return HORA_RESUMO_PADRAO
  return Math.min(23, n)
}

export function criarDiario(agora: number = Date.now()): DiarioEstado {
  return { desde: agora, ultimoDia: diaLocal(agora), contas: new Map(), ultimo: null, historico: [] }
}

// Conta eventos de qualquer momento (nao so com a janela escondida).
export function registrarEventoDiario(
  d: DiarioEstado,
  id: string,
  tipo: TipoEventoDiario,
  agora: number = Date.now(),
): void {
  if (!id) return
  let item = d.contas.get(id)
  if (!item) {
    item = { id, queda: 0, volta: 0, recarga: 0, login: 0 }
    d.contas.set(id, item)
  }
  item[tipo] += 1
}

// true quando o dia local virou e ja passou da hora do resumo.
export function deveGerarDiario(
  d: DiarioEstado,
  agora: number = Date.now(),
  hora: number = HORA_RESUMO_PADRAO,
): boolean {
  // Se o relogio voltar, o dia fica antes do ultimo gerado e nada e repetido.
  if (diaLocal(agora) <= d.ultimoDia) return false
  return agora >= inicioDoDiaLocal(agora) + horaValida(hora) * 60 * 60 * 1000
}

function mediaHora(lista: number[] | undefined): number | null {
  if (!lista || !lista.length) return null
  let soma = 0
  for (const v of lista) soma += v
  return Math.round(soma / lista.length)
}

// Media de ouro/h e XP/h das amostras das ultimas 24 h, por conta.
export function ganhosMedios(
  historico: PontoHistorico[],
  ids: string[],
  agora: number = Date.now(),
): Record<string, GanhoMedio> {
  const corte = agora - DIA_MS
  const ouros = new Map<string, number[]>()
  const xps = new Map<string, number[]>()
  const alvos = new Set(ids)
  for (const p of historico) {
    if (!p || !alvos.has(p.id) || !(p.t >= corte) || p.t > agora) continue
    if (typeof p.goldPerHour === 'number' && Number.isFinite(p.goldPerHour)) {
      const lista = ouros.get(p.id) || []
      lista.push(p.goldPerHour)
      ouros.set(p.id, lista)
    }
    if (typeof p.xpPerHour === 'number' && Number.isFinite(p.xpPerHour)) {
      const lista = xps.get(p.id) || []
      lista.push(p.xpPerHour)
      xps.set(p.id, lista)
    }
  }
  const saida: Record<string, GanhoMedio> = {}
  for (const id of alvos) {
    saida[id] = { ouroHora: mediaHora(ouros.get(id)), xpHora: mediaHora(xps.get(id)) }
  }
  return saida
}

// Monta o resumo do periodo, guarda como ultimo e comeca uma janela nova.
export function concluirDiario(
  d: DiarioEstado,
  agora: number,
  contas: ContaAtualDiaria[],
  historico: PontoHistorico[] = [],
): ResumoDiario {
  const desde = d.desde
  const ganhos = ganhosMedios(
    historico,
    contas.map((c) => c.id),
    agora,
  )
  const linhas: ContaResumoDiario[] = []
  const totais: TotaisDiarios = { queda: 0, volta: 0, recarga: 0, login: 0, semLogin: 0 }
  for (const conta of contas) {
    const ev = d.contas.get(conta.id)
    if (!ev && !conta.semLogin) continue
    const g = ganhos[conta.id] || { ouroHora: null, xpHora: null }
    const linha: ContaResumoDiario = {
      id: conta.id,
      nome: conta.nome || 'Conta',
      queda: ev ? ev.queda : 0,
      volta: ev ? ev.volta : 0,
      recarga: ev ? ev.recarga : 0,
      login: ev ? ev.login : 0,
      ouroHora: g.ouroHora,
      xpHora: g.xpHora,
      semLogin: Boolean(conta.semLogin),
    }
    linhas.push(linha)
    totais.queda += linha.queda
    totais.volta += linha.volta
    totais.recarga += linha.recarga
    totais.login += linha.login
    if (linha.semLogin) totais.semLogin += 1
  }
  const resumo: ResumoDiario = {
    desde,
    ate: agora,
    ms: Math.max(0, agora - desde),
    contas: linhas,
    totais,
  }
  d.contas.clear()
  d.desde = agora
  d.ultimoDia = diaLocal(agora)
  d.ultimo = resumo
  // O texto com nomes fica so na memoria; no historico vao so os numeros.
  d.historico = adicionarResumoHistorico(d.historico, resumoParaSalvar(resumo, d.ultimoDia))
  return resumo
}

export function limparUltimoDiario(d: DiarioEstado): void {
  d.ultimo = null
}

// Le o arquivo salvo e descarta o que nao tem o formato certo.
export function lerDiario(bruto: unknown, agora: number = Date.now()): DiarioEstado {
  const d = criarDiario(agora)
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return d
  const obj = bruto as Record<string, unknown>
  const desde = Number(obj.desde)
  if (Number.isFinite(desde) && desde > 0) d.desde = desde
  const dia = String(obj.ultimoDia == null ? '' : obj.ultimoDia)
  if (/^\d{4}-\d{2}-\d{2}$/.test(dia)) d.ultimoDia = dia
  for (const item of Array.isArray(obj.contas) ? obj.contas : []) {
    if (!item || typeof item !== 'object') continue
    const c = item as Record<string, unknown>
    const id = String(c.id == null ? '' : c.id).trim().slice(0, 40)
    if (!id) continue
    const n = (valor: unknown): number => {
      const x = Math.floor(Number(valor))
      return Number.isFinite(x) && x > 0 ? x : 0
    }
    d.contas.set(id, {
      id,
      queda: n(c.queda),
      volta: n(c.volta),
      recarga: n(c.recarga),
      login: n(c.login),
    })
  }
  const historico: ResumoDiarioSalvo[] = []
  for (const item of Array.isArray(obj.historico) ? obj.historico : []) {
    const resumo = lerResumoSalvo(item)
    if (resumo) historico.push(resumo)
  }
  d.historico = limitarHistorico(historico)
  return d
}

function numeroSalvo(valor: unknown): number {
  const x = Math.floor(Number(valor))
  return Number.isFinite(x) && x > 0 ? x : 0
}

function mediaSalva(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null
  const x = Number(valor)
  return Number.isFinite(x) ? Math.max(0, Math.round(x)) : null
}

// Le um resumo do historico salvado; ignora nomes e campos desconhecidos.
function lerResumoSalvo(bruto: unknown): ResumoDiarioSalvo | null {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return null
  const obj = bruto as Record<string, unknown>
  const dia = String(obj.dia == null ? '' : obj.dia)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null
  const ate = Number(obj.ate)
  if (!Number.isFinite(ate) || ate <= 0) return null
  const ms = Math.max(0, Math.floor(Number(obj.ms) || 0))
  const t = obj.totais && typeof obj.totais === 'object' ? (obj.totais as Record<string, unknown>) : {}
  const totais: TotaisDiarios = {
    queda: numeroSalvo(t.queda),
    volta: numeroSalvo(t.volta),
    recarga: numeroSalvo(t.recarga),
    login: numeroSalvo(t.login),
    semLogin: numeroSalvo(t.semLogin),
  }
  const contas: ContaResumoSalva[] = []
  for (const item of Array.isArray(obj.contas) ? obj.contas : []) {
    if (!item || typeof item !== 'object') continue
    const c = item as Record<string, unknown>
    const id = String(c.id == null ? '' : c.id).trim().slice(0, 40)
    if (!id) continue
    contas.push({
      id,
      queda: numeroSalvo(c.queda),
      volta: numeroSalvo(c.volta),
      recarga: numeroSalvo(c.recarga),
      login: numeroSalvo(c.login),
      ouroHora: mediaSalva(c.ouroHora),
      xpHora: mediaSalva(c.xpHora),
      semLogin: Boolean(c.semLogin),
    })
  }
  return { dia, ate, ms, totais, contas }
}

// Ordena pelo horario, descarta dias repetidos e mantem os 7 mais recentes.
function limitarHistorico(lista: ResumoDiarioSalvo[]): ResumoDiarioSalvo[] {
  const porDia = new Map<string, ResumoDiarioSalvo>()
  for (const r of [...lista].sort((a, b) => a.ate - b.ate)) porDia.set(r.dia, r)
  return [...porDia.values()]
    .sort((a, b) => a.ate - b.ate)
    .slice(-DIAS_HISTORICO_RESUMO)
}

function mediaValores(valores: Array<number | null>): number | null {
  let soma = 0
  let qtd = 0
  for (const v of valores) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue
    soma += v
    qtd += 1
  }
  return qtd ? Math.round(soma / qtd) : null
}

// Media por conta de ouro/h e XP/h de um resumo.
export function mediasDoResumo(r: {
  contas: Array<{ ouroHora: number | null; xpHora: number | null }>
}): { ouroHora: number | null; xpHora: number | null } {
  return {
    ouroHora: mediaValores(r.contas.map((c) => c.ouroHora)),
    xpHora: mediaValores(r.contas.map((c) => c.xpHora)),
  }
}

// Copia o resumo gerado sem os nomes das contas, para gravar no arquivo.
export function resumoParaSalvar(r: ResumoDiario, dia: string): ResumoDiarioSalvo {
  return {
    dia,
    ate: r.ate,
    ms: r.ms,
    totais: { ...r.totais },
    contas: r.contas.map((c) => ({
      id: c.id,
      queda: c.queda,
      volta: c.volta,
      recarga: c.recarga,
      login: c.login,
      ouroHora: c.ouroHora,
      xpHora: c.xpHora,
      semLogin: c.semLogin,
    })),
  }
}

// Junta um resumo ao historico, substituindo o mesmo dia e mantendo 7.
export function adicionarResumoHistorico(
  historico: ResumoDiarioSalvo[],
  novo: ResumoDiarioSalvo,
): ResumoDiarioSalvo[] {
  return limitarHistorico([...historico.filter((r) => r.dia !== novo.dia), novo])
}

// Historico para o painel: do dia mais novo para o mais antigo, sem IDs.
export function resumosParaPainel(historico: ResumoDiarioSalvo[]): ResumoDiaPainel[] {
  return [...historico]
    .sort((a, b) => b.ate - a.ate)
    .slice(0, DIAS_HISTORICO_RESUMO)
    .map((r) => {
      const medias = mediasDoResumo(r)
      return {
        dia: r.dia,
        ate: r.ate,
        ms: r.ms,
        totais: { ...r.totais },
        ouroHora: medias.ouroHora,
        xpHora: medias.xpHora,
      }
    })
}

function baseDoResumo(r: ResumoDiarioSalvo): ResumoBase {
  const medias = mediasDoResumo(r)
  return { totais: { ...r.totais }, ouroHora: medias.ouroHora, xpHora: medias.xpHora }
}

function diferenca(valor: number, referencia: number): Diferenca {
  const delta = valor - referencia
  return { valor, referencia, delta, pct: referencia > 0 ? Math.round((delta / referencia) * 100) : null }
}

function diferencaOuNula(valor: number | null, referencia: number | null): Diferenca | null {
  if (valor === null || referencia === null) return null
  return diferenca(valor, referencia)
}

function compararBases(atual: ResumoBase, ref: ResumoBase): ComparacaoResumo {
  return {
    queda: diferenca(atual.totais.queda, ref.totais.queda),
    volta: diferenca(atual.totais.volta, ref.totais.volta),
    recarga: diferenca(atual.totais.recarga, ref.totais.recarga),
    login: diferenca(atual.totais.login, ref.totais.login),
    semLogin: diferenca(atual.totais.semLogin, ref.totais.semLogin),
    ouroHora: diferencaOuNula(atual.ouroHora, ref.ouroHora),
    xpHora: diferencaOuNula(atual.xpHora, ref.xpHora),
  }
}

// Media dos dias anteriores guardados (ate 6) para a comparacao semanal.
export function mediaDosAnteriores(historico: ResumoDiarioSalvo[]): ResumoBase | null {
  const ordenado = [...historico].sort((a, b) => a.ate - b.ate)
  if (ordenado.length < 2) return null
  const anteriores = ordenado.slice(0, -1).slice(-(DIAS_HISTORICO_RESUMO - 1))
  const n = anteriores.length
  if (!n) return null
  const media = (fn: (r: ResumoDiarioSalvo) => number): number =>
    Math.round(anteriores.reduce((soma, r) => soma + fn(r), 0) / n)
  return {
    totais: {
      queda: media((r) => r.totais.queda),
      volta: media((r) => r.totais.volta),
      recarga: media((r) => r.totais.recarga),
      login: media((r) => r.totais.login),
      semLogin: media((r) => r.totais.semLogin),
    },
    ouroHora: mediaValores(anteriores.map((r) => mediasDoResumo(r).ouroHora)),
    xpHora: mediaValores(anteriores.map((r) => mediasDoResumo(r).xpHora)),
  }
}

// Compara o dia mais novo com o resumo anterior e com a media dos anteriores.
export function compararHistorico(historico: ResumoDiarioSalvo[]): ComparacaoHistorico {
  const ordenado = [...historico].sort((a, b) => a.ate - b.ate)
  if (!ordenado.length) return { anteriorAte: null, vsDia: null, vsSemana: null }
  const atual = baseDoResumo(ordenado[ordenado.length - 1])
  const anterior = ordenado.length > 1 ? ordenado[ordenado.length - 2] : null
  const media = mediaDosAnteriores(ordenado)
  return {
    anteriorAte: anterior ? anterior.ate : null,
    vsDia: anterior ? compararBases(atual, baseDoResumo(anterior)) : null,
    vsSemana: media ? compararBases(atual, media) : null,
  }
}

export function diarioParaSalvar(d: DiarioEstado): DiarioSalvo {
  return {
    desde: d.desde,
    ultimoDia: d.ultimoDia,
    contas: [...d.contas.values()],
    historico: limitarHistorico(d.historico),
  }
}

function dataCurta(ms: number): string {
  const d = new Date(ms)
  return `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}/${d.getFullYear()}`
}

export function periodoResumo(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 min'
  if (ms >= 20 * 60 * 60 * 1000) return '24 h'
  if (ms >= 60 * 60 * 1000) return Math.round(ms / (60 * 60 * 1000)) + ' h'
  return Math.max(1, Math.round(ms / 60_000)) + ' min'
}

// Numero inteiro com ponto de milhar, como o Discord e o painel mostram.
export function numeroPt(valor: number): string {
  const n = Math.round(Number(valor))
  if (!Number.isFinite(n)) return '0'
  const texto = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return n < 0 ? '-' + texto : texto
}

function contar(qtd: number, singular: string, plural: string): string {
  return qtd + ' ' + (qtd === 1 ? singular : plural)
}

// Texto corrido do resumo diario para o webhook do Discord.
export function textoResumoDiario(r: ResumoDiario): string {
  const t = r.totais
  const totais: string[] = []
  if (t.queda) totais.push(contar(t.queda, 'queda', 'quedas'))
  if (t.volta) totais.push(contar(t.volta, 'volta', 'voltas'))
  if (t.recarga) totais.push(contar(t.recarga, 'recarga', 'recargas'))
  if (t.login) totais.push(contar(t.login, 'login', 'logins'))
  if (t.semLogin) totais.push(contar(t.semLogin, 'conta sem login', 'contas sem login'))
  const cabecalho =
    `Resumo diário — ${dataCurta(r.ate)} (${periodoResumo(r.ms)}): ` +
    (totais.length ? totais.join(', ') : 'nada a registrar')
  const linhas: string[] = []
  for (const c of r.contas) {
    const partes: string[] = []
    if (c.queda) partes.push(contar(c.queda, 'queda', 'quedas'))
    if (c.volta) partes.push(contar(c.volta, 'volta', 'voltas'))
    if (c.recarga) partes.push(contar(c.recarga, 'recarga', 'recargas'))
    if (c.login) partes.push(contar(c.login, 'login', 'logins'))
    if (c.semLogin) partes.push('sem login')
    if (typeof c.ouroHora === 'number') partes.push(`${numeroPt(c.ouroHora)} ouro/h`)
    if (typeof c.xpHora === 'number') partes.push(`${numeroPt(c.xpHora)} XP/h`)
    if (partes.length) linhas.push(`${c.nome}: ${partes.join(', ')}`)
  }
  if (!linhas.length) {
    linhas.push('Nenhuma conta caiu, recarregou ou ficou sem login')
  }
  return [cabecalho, ...linhas].join('. ') + '.'
}

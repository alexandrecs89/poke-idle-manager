// Resumo do que aconteceu enquanto a janela ficou escondida ou minimizada.
// Sem Electron: o processo principal chama estas funcoes nos eventos.

export type TipoEventoResumo = 'queda' | 'volta' | 'recarga' | 'login'

export interface ResumoConta {
  id: string
  queda: number
  volta: number
  recarga: number
  login: number
}

export interface ResumoAusencia {
  desde: number
  ate: number
  ms: number
  contas: ResumoConta[]
}

export interface ResumoEstado {
  ausenteDesde: number | null
  contas: Map<string, ResumoConta>
  ultimo: ResumoAusencia | null
}

export function criarResumo(): ResumoEstado {
  return { ausenteDesde: null, contas: new Map(), ultimo: null }
}

export function iniciarAusencia(r: ResumoEstado, agora: number = Date.now()): void {
  if (r.ausenteDesde !== null) return
  r.ausenteDesde = agora
  r.contas.clear()
}

// Eventos fora do periodo de ausencia sao ignorados.
export function registrarEvento(
  r: ResumoEstado,
  id: string,
  tipo: TipoEventoResumo,
): void {
  if (r.ausenteDesde === null || !id) return
  let item = r.contas.get(id)
  if (!item) {
    item = { id, queda: 0, volta: 0, recarga: 0, login: 0 }
    r.contas.set(id, item)
  }
  item[tipo] += 1
}

// Fecha a ausencia. Devolve null quando o tempo foi menor que o minimo.
export function finalizarAusencia(
  r: ResumoEstado,
  agora: number = Date.now(),
  minimoMs: number = 60_000,
): ResumoAusencia | null {
  if (r.ausenteDesde === null) return null
  const desde = r.ausenteDesde
  const ms = agora - desde
  const contas = [...r.contas.values()]
  r.ausenteDesde = null
  r.contas.clear()
  if (ms < minimoMs) return null
  const resumo: ResumoAusencia = { desde, ate: agora, ms, contas }
  r.ultimo = resumo
  return resumo
}

export function limparUltimo(r: ResumoEstado): void {
  r.ultimo = null
}

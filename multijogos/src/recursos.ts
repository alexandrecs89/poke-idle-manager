// Conversao das metricas de processo do Electron. Sem Electron e sem rede.

export interface MemoriaProcesso {
  privateBytes?: number
  workingSetSize?: number
}

// O Electron informa privateBytes e workingSetSize em KB. Usa privateBytes
// quando existe; devolve MB arredondado.
export function memoriaMbDe(memoria: MemoriaProcesso | null | undefined): number {
  if (!memoria) return 0
  const kb = Number(memoria.privateBytes || memoria.workingSetSize || 0)
  if (!Number.isFinite(kb) || kb <= 0) return 0
  return Math.round(kb / 1024)
}

export function cpuPercentualDe(valor: unknown): number {
  const n = Number(valor)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.round(n * 10) / 10
}

// O Electron soma % de um nucleo por processo. Divide pelos nucleos para dar
// a porcentagem da maquina inteira.
export function cpuMaquinaDe(cpuUmNucleoUm: number, nucleos: number): number {
  const n = Math.floor(Number(nucleos) || 0)
  const cpu = Number(cpuUmNucleoUm)
  if (n <= 0 || !Number.isFinite(cpu) || cpu <= 0) return 0
  return Math.round((cpu / n) * 10) / 10
}

export type EstadoLimiteMemoria = 'desligado' | 'ok' | 'perto' | 'acima'

// Compara a memoria com o limite da recarga automatica. "perto" comeca em 85%.
export function estadoLimiteMemoria(memoriaMb: number, limiteMb: number): EstadoLimiteMemoria {
  const limite = Number(limiteMb)
  if (!Number.isFinite(limite) || limite <= 0) return 'desligado'
  const memoria = Number(memoriaMb)
  if (!Number.isFinite(memoria) || memoria < 0) return 'ok'
  if (memoria >= limite) return 'acima'
  if (memoria >= limite * 0.85) return 'perto'
  return 'ok'
}

// Regra da recarga por conta: limite ligado, memoria no limite ou acima e
// espera minima cumprida desde a recarga anterior da mesma conta.
export function deveRecarregarPorMemoria(
  memoriaMb: number,
  limiteMb: number,
  agora: number,
  ultimaRecargaEm: number,
  esperaMs: number,
): boolean {
  if (!Number.isFinite(limiteMb) || limiteMb <= 0) return false
  if (!Number.isFinite(memoriaMb) || memoriaMb < limiteMb) return false
  if (ultimaRecargaEm > 0 && agora - ultimaRecargaEm < esperaMs) return false
  return true
}

// Espera crescente da recuperacao automatica: dobra a cada tentativa ate o
// teto. Tentativa comeca em 1.
export function esperaRecuperacaoMs(
  tentativa: number,
  baseMs: number,
  tetoMs: number = 60_000,
): number {
  const n = Math.max(1, Math.floor(Number(tentativa) || 1))
  const base = Number.isFinite(baseMs) && baseMs > 0 ? baseMs : 0
  const teto = Number.isFinite(tetoMs) && tetoMs > 0 ? tetoMs : 0
  return Math.min(base * 2 ** (n - 1), teto)
}

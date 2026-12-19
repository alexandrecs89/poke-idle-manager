// Bonus do jogo (live, cast, VIP...) lidos do WebSocket. Sem Electron e sem
// rede: so dados.

export interface BoostInfo {
  key: string
  pct: number
}

export function normalizarBoosts(valor: unknown): BoostInfo[] {
  if (!Array.isArray(valor)) return []
  const lista: BoostInfo[] = []
  for (const item of valor) {
    const b = item as { key?: unknown; pct?: unknown } | null
    if (!b || typeof b.key !== 'string') continue
    const key = b.key.trim().slice(0, 40)
    if (!key) continue
    const pct = Number(b.pct)
    if (!Number.isFinite(pct)) continue
    if (!lista.some((existente) => existente.key === key)) lista.push({ key, pct })
  }
  return lista
}

// O cast fica ativo quando o jogo manda o boost "cast" com porcentagem > 0.
export function castAtivo(boosts: BoostInfo[]): boolean {
  return boosts.some((boost) => boost.key === 'cast' && boost.pct > 0)
}

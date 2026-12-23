// Regra da suspeita de leitura parada do HUD. Sem Electron e sem rede.
// A leitura e considerada parada quando o HUD nao muda ha o limite inteiro.

export function leituraParada(
  agora: number,
  ultimaMudancaEm: number,
  limiteMs: number,
): boolean {
  if (!Number.isFinite(agora) || !Number.isFinite(ultimaMudancaEm) || !Number.isFinite(limiteMs)) {
    return false
  }
  if (limiteMs <= 0 || ultimaMudancaEm <= 0) return false
  return agora - ultimaMudancaEm >= limiteMs
}

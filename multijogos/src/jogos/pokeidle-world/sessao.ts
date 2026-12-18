// Sessao do Poke Idle World (pokeweb:tokens) e renovacao do accessToken.
// O jogo guarda { accessToken, refreshToken } no sessionStorage e, quando a
// API responde 401, renova em POST /api/auth/refresh. Sem Electron e sem rede.

export interface TokensWorld {
  accessToken?: unknown
  refreshToken?: unknown
  [chave: string]: unknown
}

export const BASE_WORLD = 'https://poke.idleworld.online'

export function lerTokens(bruto: unknown): TokensWorld | null {
  if (typeof bruto !== 'string' || !bruto.trim()) return null
  try {
    const dados = JSON.parse(bruto) as unknown
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return null
    return dados as TokensWorld
  } catch {
    return null
  }
}

export function accessTokenDe(tokens: TokensWorld | null): string {
  return tokens && typeof tokens.accessToken === 'string' ? tokens.accessToken : ''
}

export function refreshTokenDe(tokens: TokensWorld | null): string {
  return tokens && typeof tokens.refreshToken === 'string' ? tokens.refreshToken : ''
}

export interface RespostaSimples {
  ok: boolean
  status: number
  json(): Promise<unknown>
}

export type Buscador = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string },
) => Promise<RespostaSimples>

// Renova o accessToken com o refreshToken salvo. Devolve o novo objeto de
// tokens (como o jogo guarda) ou null quando nao da para renovar.
export async function renovarTokens(
  buscar: Buscador,
  refreshToken: string,
  base: string = BASE_WORLD,
): Promise<TokensWorld | null> {
  if (!refreshToken) return null
  try {
    const resposta = await buscar(base + '/api/auth/refresh', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
    if (!resposta.ok) return null
    const dados = (await resposta.json()) as unknown
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return null
    const tokens = dados as TokensWorld
    if (typeof tokens.accessToken !== 'string' || !tokens.accessToken) return null
    if (typeof tokens.refreshToken !== 'string' || !tokens.refreshToken) {
      return { ...tokens, refreshToken }
    }
    return tokens
  } catch {
    return null
  }
}

// Sessao do Poke Idle World (pokeweb:tokens), renovacao do accessToken e
// leitura das lives oficiais. Sem Electron e sem rede direta: recebe a funcao
// de busca, para os testes usarem um servidor local.

export interface TokensWorld {
  accessToken?: unknown
  refreshToken?: unknown
  [chave: string]: unknown
}

export const BASE_WORLD = 'https://poke.idleworld.online'

export type MotivoFalhaWorld = 'sem-login' | 'sessao-expirada' | 'rede' | 'servidor'

export class ErroWorld extends Error {
  motivo: MotivoFalhaWorld
  status: number | null

  constructor(motivo: MotivoFalhaWorld, mensagem: string, status: number | null = null) {
    super(mensagem)
    this.name = 'ErroWorld'
    this.motivo = motivo
    this.status = status
  }
}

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

// Diz se a copia salva da sessao ainda pode ser usada. O refreshToken vale 7
// dias; depois disso o jogo nao consegue renovar e fica preso na mensagem de
// sessao invalida. Sem exp legivel, o token e aceito.
export function tokensUtilizaveis(bruto: string): boolean {
  const tokens = lerTokens(bruto)
  if (!tokens) return false
  const refresh = refreshTokenDe(tokens)
  const access = accessTokenDe(tokens)
  if (!refresh && !access) return false
  if (refresh) return !tokenExpirado(refresh)
  return !tokenExpirado(access)
}

// Le o campo exp de um JWT. Token opaco ou sem exp devolve false.
export function tokenExpirado(token: string, agora: number = Date.now()): boolean {
  const partes = String(token || '').split('.')
  if (partes.length !== 3 || !partes[1]) return false
  try {
    const dados = JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8')) as {
      exp?: unknown
    }
    if (typeof dados?.exp !== 'number' || !Number.isFinite(dados.exp)) return false
    return dados.exp * 1000 <= agora
  } catch {
    return false
  }
}

export interface RespostaSimples {
  ok: boolean
  status: number
  json(): Promise<unknown>
}

export interface InitBusca {
  method?: string
  headers?: Record<string, string>
  body?: string
}

export type Buscador = (url: string, init?: InitBusca) => Promise<RespostaSimples>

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

export interface ParceirosWorld {
  partners: unknown[]
  tokensNovos: TokensWorld | null
}

// Le /api/live-store/partners. Se o accessToken expirou (401), renova com o
// refreshToken e tenta de novo, igual ao jogo. Cada falha tem um motivo.
export async function buscarParceirosWorld(
  tokens: TokensWorld | null,
  buscar: Buscador,
  base: string = BASE_WORLD,
): Promise<ParceirosWorld> {
  let atuais = tokens
  let token = accessTokenDe(atuais)
  if (!token) throw new ErroWorld('sem-login', 'sem sessao do jogo salva')

  const pedir = async (acesso: string): Promise<RespostaSimples> => {
    try {
      return await buscar(base + '/api/live-store/partners', {
        headers: { authorization: 'Bearer ' + acesso },
      })
    } catch (erro) {
      throw new ErroWorld('rede', String(erro))
    }
  }

  let resposta = await pedir(token)
  let tokensNovos: TokensWorld | null = null
  if (resposta.status === 401) {
    const novos = await renovarTokens(buscar, refreshTokenDe(atuais), base)
    const novoToken = accessTokenDe(novos)
    if (!novos || !novoToken) {
      throw new ErroWorld('sessao-expirada', 'sessao expirada', 401)
    }
    atuais = novos
    tokensNovos = novos
    token = novoToken
    resposta = await pedir(token)
    if (resposta.status === 401) {
      throw new ErroWorld('sessao-expirada', 'sessao expirada', 401)
    }
  }
  if (!resposta.ok) {
    throw new ErroWorld('servidor', 'HTTP ' + resposta.status, resposta.status)
  }
  try {
    const dados = (await resposta.json()) as { partners?: unknown }
    const partners = Array.isArray(dados?.partners) ? dados.partners : []
    return { partners, tokensNovos }
  } catch (erro) {
    throw new ErroWorld('servidor', String(erro), resposta.status)
  }
}

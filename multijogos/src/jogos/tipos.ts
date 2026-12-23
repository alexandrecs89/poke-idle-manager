// Contrato comum a todos os jogos suportados pelo programa.
// Cada jogo tem um adaptador proprio e devolve o mesmo formato de HUD.

export type TelaJogo = 'jogo' | 'login' | 'carregando' | 'desconhecida'

export interface PokemonHud {
  nome: string | null
  nivel: number | null
  hpPct: number | null
  xpPct: number | null
}

export interface PokemonEquipe {
  nome: string | null
  nivel: number | null
  hpPct: number | null
  ativo: boolean
  shiny: boolean
}

export type SituacaoTwitch = 'desconhecido' | 'desligado' | 'sem-vinculo' | 'vinculado' | 'ao-vivo' | 'ativo'

export interface CanalTwitch {
  login: string
  nome: string
  aoVivo: boolean
  pontosAtivos: boolean
}

export interface TwitchHud {
  situacao: SituacaoTwitch
  vinculado: boolean | null
  login: string | null
  pct: number | null
  // Fim de cada bonus ativo, em ms (epoch). Nulo quando o tipo nao esta ativo.
  bonus: {
    xp: number | null
    captura: number | null
    shiny: number | null
  }
  // Menor fim entre os bonus ativos lido no botao lateral do jogo.
  bonusFim: number | null
  canais: CanalTwitch[]
}

export interface HudJogo {
  ok: boolean
  jogo: string
  url: string
  tela: TelaJogo
  jogador: string | null
  nivel: number | null
  xpPct: number | null
  ouro: number | null
  porHora: {
    ouro: number | null
    xp: number | null
  }
  bolas: number | null
  pocoes: number | null
  revives: number | null
  pokemon: PokemonHud | null
  equipe: PokemonEquipe[]
  mapa: string | null
  extras: Record<string, number | string | null>
  // Linhas visiveis de log/evento do jogo (usadas para eventos raros).
  eventos?: string[]
  twitch?: TwitchHud | null
  debug?: unknown
}

export interface OpcoesLeitura {
  debug?: boolean
}

export interface AdaptadorJogo {
  id: string
  nome: string
  urlJogo: string
  host: string
  // Diz se a URL pertence a este jogo.
  corresponde(url: string): boolean
  // Devolve o script que le o HUD visivel dentro da pagina do jogo.
  scriptLeitura(opcoes?: OpcoesLeitura): string
}

export interface JogoResumo {
  id: string
  nome: string
  urlJogo: string
  host: string
}

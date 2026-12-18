import type { AdaptadorJogo, JogoResumo } from './tipos'

const jogos = new Map<string, AdaptadorJogo>()

export function registrarJogo(jogo: AdaptadorJogo): void {
  jogos.set(jogo.id, jogo)
}

export function listarJogos(): JogoResumo[] {
  return [...jogos.values()].map((jogo) => ({
    id: jogo.id,
    nome: jogo.nome,
    urlJogo: jogo.urlJogo,
    host: jogo.host,
  }))
}

export function obterJogo(id: string): AdaptadorJogo | null {
  return jogos.get(id) ?? null
}

export function jogoPorUrl(url: string): AdaptadorJogo | null {
  try {
    for (const jogo of jogos.values()) {
      if (jogo.corresponde(url)) return jogo
    }
  } catch {
    // URL invalida: nenhum jogo responde.
  }
  return null
}

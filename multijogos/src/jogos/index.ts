import { registrarJogo } from './registro'
import { EDICAO } from '../edicao'
import { jogoPokeidleIo } from './pokeidle-io/adaptador'
import { jogoPokeidleWorld } from './pokeidle-world/adaptador'

// Cada jogo novo entra aqui, com o seu adaptador proprio.
// A edicao define quais jogos ficam disponiveis no app.
for (const jogo of [jogoPokeidleIo, jogoPokeidleWorld]) {
  if (EDICAO.jogos.includes(jogo.id)) registrarJogo(jogo)
}

export * from './tipos'
export * from './registro'

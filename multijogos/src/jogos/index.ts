import { registrarJogo } from './registro'
import { jogoPokeidleIo } from './pokeidle-io/adaptador'
import { jogoPokeidleWorld } from './pokeidle-world/adaptador'

// Cada jogo novo entra aqui, com o seu adaptador proprio.
registrarJogo(jogoPokeidleIo)
registrarJogo(jogoPokeidleWorld)

export * from './tipos'
export * from './registro'

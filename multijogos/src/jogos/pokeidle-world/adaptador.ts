import type { AdaptadorJogo } from '../tipos'
import { leitorPokeidleWorld } from './leitor'

export const jogoPokeidleWorld: AdaptadorJogo = {
  id: 'pokeidle-world',
  nome: 'Poke Idle World',
  urlJogo: 'https://poke.idleworld.online/play',
  host: 'poke.idleworld.online',
  corresponde(url: string): boolean {
    try {
      const alvo = new URL(url)
      if (alvo.protocol !== 'https:' && alvo.protocol !== 'http:') return false
      const host = alvo.hostname.toLowerCase()
      return host === 'pokeidle.world' || host === 'idleworld.online' || host.endsWith('.idleworld.online')
    } catch {
      return false
    }
  },
  scriptLeitura(): string {
    return leitorPokeidleWorld()
  },
}

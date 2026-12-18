import type { AdaptadorJogo } from '../tipos'
import { leitorPokeidleIo } from './leitor'

export const jogoPokeidleIo: AdaptadorJogo = {
  id: 'pokeidle-io',
  nome: 'Pokeidle.io',
  urlJogo: 'https://pokeidle.io/app',
  host: 'pokeidle.io',
  corresponde(url: string): boolean {
    try {
      const alvo = new URL(url)
      if (alvo.protocol !== 'https:' && alvo.protocol !== 'http:') return false
      return alvo.hostname === 'pokeidle.io' || alvo.hostname.endsWith('.pokeidle.io')
    } catch {
      return false
    }
  },
  scriptLeitura(opcoes): string {
    return leitorPokeidleIo(opcoes)
  },
}

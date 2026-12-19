import type { AdaptadorJogo } from '../tipos'
import { leitorPokeidleIo } from './leitor'

export const jogoPokeidleIo: AdaptadorJogo = {
  id: 'pokeidle-io',
  nome: 'Pokeidle.io',
  // Pagina inicial com o link de indicacao do app.
  urlJogo: 'https://pokeidle.io/?ref=BKD6XEU',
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

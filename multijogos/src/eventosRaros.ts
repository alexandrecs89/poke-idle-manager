// Regras dos alertas de eventos raros do jogo (shiny, item raro, chefe).
// Sem Electron e sem rede: o leitor do HUD entrega as linhas visiveis e a
// equipe; estas funcoes decidem o que e novo e merece aviso.

export type TipoEventoRaro = 'shiny' | 'item' | 'chefe'

export interface EventoRaro {
  tipo: TipoEventoRaro
  texto: string
}

export interface EntradaEventosRaros {
  // Linhas visiveis do log/HUD do jogo.
  linhas: string[]
  // Nomes dos pokemon shiny visiveis na equipe.
  shinies: string[]
}

export interface EstadoEventosRaros {
  // false ate a primeira leitura em jogo: o que ja estava na tela nao avisa.
  pronto: boolean
  linhas: string[]
  shinies: string[]
}

export interface ResultadoEventosRaros {
  estado: EstadoEventosRaros
  novos: EventoRaro[]
}

export function estadoEventosInicial(): EstadoEventosRaros {
  return { pronto: false, linhas: [], shinies: [] }
}

const PADROES: Array<[TipoEventoRaro, RegExp]> = [
  ['shiny', /\bshiny\b|✨/i],
  [
    'chefe',
    /\b(chefe|boss|raid|world\s*boss|lend[aá]rio|legendary)\b/i,
  ],
  [
    'item',
    /\b(master\s*ball|rare\s*candy|rare\s*item|item\s*raro|objeto\s*raro|rare\s*bone|big\s*nugget|comet\s*shard|evolution\s*stone|pedra\s*(de\s+)?(evolu[çc][aã]o|rara|evolutiva)|piedra\s*(de\s+)?evoluci[oó]n)\b/i,
  ],
]

export function classificarEvento(texto: string): TipoEventoRaro | null {
  const t = String(texto == null ? '' : texto).trim()
  if (!t) return null
  for (const [tipo, padrao] of PADROES) {
    if (padrao.test(t)) return tipo
  }
  return null
}

function limparLista(valores: unknown, max: number): string[] {
  if (!Array.isArray(valores)) return []
  const vistos = new Set<string>()
  const saida: string[] = []
  for (const valor of valores) {
    if (typeof valor !== 'string') continue
    const t = valor.trim()
    if (!t || vistos.has(t)) continue
    vistos.add(t)
    saida.push(t)
  }
  return saida.slice(-max)
}

// Compara a leitura atual com a anterior. A primeira leitura so guarda a base:
// linhas e shinies que ja estavam na tela quando a conta abriu nao avisam.
export function detectarEventosRaros(
  estado: EstadoEventosRaros | null | undefined,
  entrada: EntradaEventosRaros | null | undefined,
): ResultadoEventosRaros {
  const base = estado || estadoEventosInicial()
  const linhas = limparLista(entrada && entrada.linhas, 12)
  const shinies = limparLista(entrada && entrada.shinies, 24)
  const proximo: EstadoEventosRaros = { pronto: true, linhas, shinies }
  if (!base.pronto) return { estado: proximo, novos: [] }

  const novos: EventoRaro[] = []
  const linhasAntes = new Set(base.linhas || [])
  for (const linha of linhas) {
    if (linhasAntes.has(linha)) continue
    const tipo = classificarEvento(linha)
    if (tipo) novos.push({ tipo, texto: linha.slice(0, 180) })
  }
  const shiniesAntes = new Set(base.shinies || [])
  for (const nome of shinies) {
    if (shiniesAntes.has(nome)) continue
    novos.push({ tipo: 'shiny', texto: `${nome} (na equipe)` })
  }
  return { estado: proximo, novos }
}

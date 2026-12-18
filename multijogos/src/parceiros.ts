// Parceiros do site (dados.json) e filtro por pais. Sem Electron e sem rede:
// so dados. O app le a lista do site e mostra o espaco de parceiros no painel.

export interface ParceiroSite {
  id: string
  nome: string
  grupo: string
  texto: string
  link: string
  visivel?: boolean
  paises?: string[]
}

export interface ParceiroComPaises {
  nome: string
  visivel?: boolean
  link?: string
  paises?: string[]
  [chave: string]: unknown
}

// Lista local usada se o site nao responder. O site e a fonte principal.
export const PARCEIROS_PADRAO: ParceiroSite[] = [
  {
    id: 'hostinger',
    nome: 'Hostinger',
    grupo: 'Hospedagem de sites',
    texto: 'Hospedagem, domínio e e-mail para publicar seu site.',
    link: 'https://www.hostinger.com/br?REFERRALCODE=BS8ALEXANWSI',
  },
  {
    id: 'freebuff',
    nome: 'FreeBuff',
    grupo: 'Ferramentas de IA',
    texto: 'Agente de código que trabalha no seu projeto, direto no computador, de graça!',
    link: 'https://freebuff.com/?ref=ref-26d6608c-1e68-453f-9140-69efc555cded&via=rewards_link',
  },
  {
    id: 'nordvpn',
    nome: 'NordVPN',
    grupo: 'Privacidade',
    texto: 'Link de afiliado para o site oficial da NordVPN.',
    link: 'https://go.nordvpn.net/aff_c?offer_id=15&aff_id=163631&url_id=902',
  },
]

// Codigos de pais (ISO de 2 letras) em que um parceiro pode aparecer.
// Lista vazia quer dizer todos os paises.
export function paisesDoParceiro(parceiro: unknown): string[] {
  const p = parceiro as { paises?: unknown } | null
  return (Array.isArray(p?.paises) ? p.paises : [])
    .map((codigo: unknown) => String(codigo).toUpperCase())
    .filter((codigo: string) => /^[A-Z]{2}$/.test(codigo) && codigo !== 'XX')
}

// Devolve so os parceiros visiveis que podem aparecer no pais do usuario.
// Pais vazio (nao detectado) esconde todo parceiro com lista de paises.
export function filtrarParceirosPorPais<T extends ParceiroComPaises>(
  parceiros: T[],
  pais: string,
): T[] {
  const atual = String(pais || '').toUpperCase()
  return parceiros.filter((parceiro) => {
    if (!parceiro || !parceiro.visivel) return false
    if (typeof parceiro.nome !== 'string' || typeof parceiro.link !== 'string') return false
    if (!parceiro.nome.trim() || !/^https?:\/\//i.test(parceiro.link.trim())) return false
    const paises = paisesDoParceiro(parceiro)
    return !paises.length || (atual !== '' && paises.includes(atual))
  })
}

// Limpa e ordena os parceiros vindos do dados.json. Mantem a ordem do site.
export function normalizarParceiros(valor: unknown, pais: string): ParceiroSite[] {
  if (!Array.isArray(valor)) return []
  const visiveis = valor.filter(
    (item): item is ParceiroComPaises =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as ParceiroComPaises).nome === 'string' &&
      typeof (item as ParceiroComPaises).link === 'string',
  )
  const filtrados = filtrarParceirosPorPais(visiveis, pais)
  const vistos = new Set<string>()
  const lista: ParceiroSite[] = []
  for (const item of filtrados) {
    const link = String(item.link || '').trim()
    if (!link || vistos.has(link)) continue
    vistos.add(link)
    const nome = String(item.nome || '').trim().slice(0, 60)
    if (!nome) continue
    lista.push({
      id: typeof item.id === 'string' ? item.id.slice(0, 60) : '',
      nome,
      grupo: typeof item.grupo === 'string' ? item.grupo.trim().slice(0, 60) : '',
      texto: typeof item.texto === 'string' ? item.texto.trim().slice(0, 240) : '',
      link: link.slice(0, 500),
    })
  }
  return lista
}

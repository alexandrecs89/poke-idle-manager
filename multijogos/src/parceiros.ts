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

// Descricoes mais claras para os parceiros conhecidos. Explicam o servico
// e substituem textos genericos como "Link de afiliado para o site oficial".
const DESCRICOES_PARCEIROS: Record<string, string> = {
  hostinger:
    'Hospedagem rápida, domínio próprio e e-mail profissional para colocar seu site no ar com facilidade e pagar menos.',
  freebuff:
    'Programe mais rápido: um agente de IA escreve e corrige código direto no seu projeto, no computador, de graça.',
  nordvpn:
    'Proteja sua conexão em qualquer Wi-Fi com uma VPN rápida, IP privado e bloqueio de rastreamento.',
  nordpass:
    'Guarde todas as suas senhas em um cofre criptografado e entre nos sites com um clique, em qualquer aparelho.',
  coveron:
    'Proteção completa contra roubo de identidade e golpes: monitora a dark web e suas contas 24 h e alerta você na hora.',
}

function chaveParceiro(id: string, nome: string): string {
  const limpar = (valor: string) =>
    String(valor || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '')
  const porId = limpar(id)
  if (porId && DESCRICOES_PARCEIROS[porId]) return porId
  const porNome = limpar(nome)
  return Object.keys(DESCRICOES_PARCEIROS).find((chave) => porNome.includes(chave)) || ''
}

function descricaoParceiro(id: string, nome: string, textoOriginal: string): string {
  const chave = chaveParceiro(id, nome)
  return chave ? DESCRICOES_PARCEIROS[chave] : textoOriginal
}

// Lista local usada se o site nao responder. O site e a fonte principal.
export const PARCEIROS_PADRAO: ParceiroSite[] = [
  {
    id: 'hostinger',
    nome: 'Hostinger',
    grupo: 'Hospedagem de sites',
    texto: DESCRICOES_PARCEIROS.hostinger,
    link: 'https://www.hostinger.com/br?REFERRALCODE=BS8ALEXANWSI',
  },
  {
    id: 'freebuff',
    nome: 'FreeBuff',
    grupo: 'Ferramentas de IA',
    texto: DESCRICOES_PARCEIROS.freebuff,
    link: 'https://freebuff.com/?ref=ref-26d6608c-1e68-453f-9140-69efc555cded&via=rewards_link',
  },
  {
    id: 'nordvpn',
    nome: 'NordVPN',
    grupo: 'Privacidade',
    texto: DESCRICOES_PARCEIROS.nordvpn,
    link: 'https://go.nordvpn.net/aff_c?offer_id=15&aff_id=163631&url_id=902',
  },
  {
    id: 'nordpass',
    nome: 'NordPass',
    grupo: 'Privacidade',
    texto: DESCRICOES_PARCEIROS.nordpass,
    link: 'https://go.nordpass.io/aff_c?offer_id=488&aff_id=163631&url_id=9356',
  },
  {
    id: 'coveron',
    nome: 'Coveron',
    grupo: 'Privacidade',
    texto: DESCRICOES_PARCEIROS.coveron,
    link: 'https://go.coveron.net/aff_c?offer_id=1025&aff_id=163631',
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
    const id = typeof item.id === 'string' ? item.id.slice(0, 60) : ''
    const textoOriginal = typeof item.texto === 'string' ? item.texto.trim().slice(0, 240) : ''
    lista.push({
      id,
      nome,
      grupo: typeof item.grupo === 'string' ? item.grupo.trim().slice(0, 60) : '',
      texto: descricaoParceiro(id, nome, textoOriginal).slice(0, 240),
      link: link.slice(0, 500),
    })
  }
  return lista
}

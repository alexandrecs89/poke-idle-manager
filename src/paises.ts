// Filtro de anuncios por pais. Sem Electron e sem rede: so dados.
// O teste em scripts/test-country.js usa este arquivo depois do build.

export interface ParceiroComPaises {
  nome: string
  visivel?: boolean
  link?: string
  paises?: string[]
  [chave: string]: unknown
}

// Codigos de pais (ISO de 2 letras) em que um parceiro pode aparecer.
// Lista vazia quer dizer todos os paises.
export function paisesDoParceiro(parceiro: any): string[] {
  return (Array.isArray(parceiro?.paises) ? parceiro.paises : [])
    .map((codigo: any) => String(codigo).toUpperCase())
    .filter((codigo: string) => /^[A-Z]{2}$/.test(codigo))
}

// Devolve só os parceiros visiveis que podem aparecer no pais do usuario.
// Pais vazio (nao detectado) esconde todo parceiro com lista de paises.
export function filtrarParceirosPorPais<T extends ParceiroComPaises>(
  parceiros: T[],
  pais: string,
): T[] {
  const atual = String(pais || '').toUpperCase()
  return parceiros.filter((parceiro) => {
    if (!parceiro || !parceiro.visivel) return false
    if (typeof parceiro.nome !== 'string' || typeof parceiro.link !== 'string') return false
    if (!/^https?:\/\//i.test(parceiro.link)) return false
    const paises = paisesDoParceiro(parceiro)
    return !paises.length || (atual !== '' && paises.includes(atual))
  })
}

// Busca de empresa na API da Forager, somente no processo principal.
// O renderer e o preload nunca recebem a chave: quem le o ambiente e este modulo.
//
// Configuracao (arquivo .env ao lado do app ou variaveis do sistema):
//   FORAGER_API_KEY    chave da API, criada em https://app.forager.ai/keys
//   FORAGER_ACCOUNT_ID ID da conta, copiado em https://app.forager.ai/profile
//
// Endpoint usado: POST /api/{account_id}/datastorage/organization_search/
// A busca de empresas custa 1 credito quando encontra resultado; busca vazia e gratis.
// O cliente HTTP e passado por quem chama (no app, net.fetch do Electron).
// Sem Electron e sem rede: o teste em scripts/test-forager.js usa um servidor falso local.

export const FORAGER_API_URL = 'https://api-v2.forager.ai'

const TEMPO_LIMITE_MS = 10000

export type ForagerErro =
  | 'configuracao'
  | 'dominio_invalido'
  | 'tempo_esgotado'
  | 'sem_conexao'
  | 'requisicao_invalida'
  | 'chave_invalida'
  | 'sem_creditos'
  | 'acesso_negado'
  | 'limite_tentativas'
  | 'resposta_invalida'
  | 'http'

export interface ForagerEmpresa {
  id: number | null
  nome: string
  dominio: string
  site: string
  descricao: string
  funcionarios: string
  cidade: string
}

export type ForagerResultado =
  | { ok: true; empresa: ForagerEmpresa | null }
  | { ok: false; erro: ForagerErro; status: number | null }

// Tipo minimo compativel com o net.fetch do Electron e com o fetch do Node.
export type ForagerFetch = (
  url: string,
  init: {
    method: string
    headers: Record<string, string>
    body: string
    signal: AbortSignal
  },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

export interface ForagerOpcoes {
  fetch: ForagerFetch
  // Sem informar, le process.env (o .env e carregado pelo processo principal).
  env?: Record<string, string | undefined>
  // So para teste local. Em producao fica o endereco oficial da Forager.
  urlBase?: string
  timeoutMs?: number
}

function lerTexto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : ''
}

// Reduz "https://exemplo.com/contato" para "exemplo.com".
export function limparDominio(valor: string): string {
  let dominio = valor.trim().toLowerCase()
  dominio = dominio.replace(/^[a-z]+:\/\//, '')
  dominio = dominio.split(/[/?#]/)[0] || ''
  dominio = dominio.replace(/:\d+$/, '')
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/.test(dominio)) return ''
  return dominio
}

function lerEmpresa(item: unknown): ForagerEmpresa | null {
  if (!item || typeof item !== 'object') return null
  const dados = item as Record<string, unknown>
  const nome = lerTexto(dados.name)
  if (!nome) return null
  const local = dados.location && typeof dados.location === 'object'
    ? (dados.location as Record<string, unknown>)
    : {}
  // Copia so campos publicos da empresa; contatos e outros campos ficam de fora.
  return {
    id: typeof dados.id === 'number' && Number.isInteger(dados.id) ? dados.id : null,
    nome,
    dominio: lerTexto(dados.domain),
    site: lerTexto(dados.website),
    descricao: lerTexto(dados.description),
    funcionarios: lerTexto(dados.employees_range),
    cidade: lerTexto(local.name),
  }
}

export async function buscarEmpresaPorDominio(
  dominioEntrada: string,
  opcoes: ForagerOpcoes,
): Promise<ForagerResultado> {
  const env = opcoes.env || process.env
  const chave = lerTexto(env.FORAGER_API_KEY)
  const conta = lerTexto(env.FORAGER_ACCOUNT_ID)
  // O account_id vai no caminho: so aceita digitos.
  if (!chave || !/^\d+$/.test(conta)) {
    return { ok: false, erro: 'configuracao', status: null }
  }

  const dominio = limparDominio(dominioEntrada)
  if (!dominio) {
    return { ok: false, erro: 'dominio_invalido', status: null }
  }

  const urlBase = (opcoes.urlBase || FORAGER_API_URL).replace(/\/+$/, '')
  const url = urlBase + '/api/' + conta + '/datastorage/organization_search/'
  const tempo = opcoes.timeoutMs && opcoes.timeoutMs > 0 ? opcoes.timeoutMs : TEMPO_LIMITE_MS

  let resposta: { ok: boolean; status: number; json(): Promise<unknown> }
  try {
    resposta = await opcoes.fetch(url, {
      method: 'POST',
      headers: {
        'X-API-KEY': chave,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ domains: [dominio], page: 0 }),
      signal: AbortSignal.timeout(tempo),
    })
  } catch (erro) {
    const nome = erro && typeof erro === 'object' ? (erro as { name?: string }).name : ''
    if (nome === 'TimeoutError' || nome === 'AbortError') {
      return { ok: false, erro: 'tempo_esgotado', status: null }
    }
    return { ok: false, erro: 'sem_conexao', status: null }
  }

  if (!resposta.ok) {
    const status = resposta.status
    if (status === 400) return { ok: false, erro: 'requisicao_invalida', status }
    if (status === 401) return { ok: false, erro: 'chave_invalida', status }
    if (status === 402) return { ok: false, erro: 'sem_creditos', status }
    if (status === 403) return { ok: false, erro: 'acesso_negado', status }
    if (status === 429) return { ok: false, erro: 'limite_tentativas', status }
    return { ok: false, erro: 'http', status }
  }

  let corpo: unknown
  try {
    corpo = await resposta.json()
  } catch {
    return { ok: false, erro: 'resposta_invalida', status: resposta.status }
  }
  const dados = corpo && typeof corpo === 'object' ? (corpo as Record<string, unknown>) : null
  const resultados = dados && Array.isArray(dados.search_results) ? dados.search_results : null
  if (!resultados) {
    return { ok: false, erro: 'resposta_invalida', status: resposta.status }
  }
  if (resultados.length === 0) {
    return { ok: true, empresa: null }
  }
  for (const item of resultados) {
    const empresa = lerEmpresa(item)
    if (empresa) return { ok: true, empresa }
  }
  return { ok: false, erro: 'resposta_invalida', status: resposta.status }
}

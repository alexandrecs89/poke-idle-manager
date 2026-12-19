// Perfil anonimo de uso do app. So valores de listas fixas: nada de texto
// livre, nome de conta, token, link ou qualquer dado pessoal.

export const CONTAR_URL_PADRAO = 'https://pokeidlemanager.com/contar.php'

export interface PerfilBruto {
  versao?: unknown
  so?: unknown
  arquitetura?: unknown
  idioma?: unknown
  tema?: unknown
  contasIo?: unknown
  contasWorld?: unknown
  layout?: unknown
  layoutLives?: unknown
  painel?: unknown
  compacto?: unknown
  autoLives?: unknown
  alertas?: unknown
  apoio?: unknown
  minimizados?: unknown
}

const TEMAS = [
  'escuro',
  'claro',
  'papel-claro',
  'papel-escuro',
  'win95',
  'xp',
  'pokemon',
  'prompt',
  'gbc',
  'gbclassic',
]
const LAYOUTS = ['grade', 'destaque', 'unica']
const LAYOUTS_LIVES = ['mosaico', 'destaque', 'unica']
const PAINEIS = ['esquerda', 'direita', 'superior', 'inferior']
const SISTEMAS: Record<string, string> = { win32: 'windows', darwin: 'macos', linux: 'linux' }
const IDIOMAS = ['pt', 'en', 'es']
const ARQUITETURAS = ['x64', 'arm64', 'ia32']

function escolha(valor: unknown, permitidos: string[], padrao = 'outro'): string {
  const texto = String(valor ?? '').toLowerCase()
  return permitidos.includes(texto) ? texto : padrao
}

function simNao(valor: unknown): string {
  return valor ? 'sim' : 'nao'
}

// Contas por jogo: 0 a 4 (o maximo do app).
function contagem(valor: unknown): string {
  const n = Number(valor)
  if (!Number.isFinite(n) || n <= 0) return '0'
  return String(Math.min(4, Math.floor(n)))
}

// Cards minimizados: 0, 1, 2 ou 3+.
function caixa(valor: unknown, max: number): string {
  const n = Number(valor)
  if (!Number.isFinite(n) || n <= 0) return '0'
  const v = Math.floor(n)
  return v >= max ? max + '+' : String(v)
}

function versao(valor: unknown): string {
  const texto = String(valor ?? '').trim()
  return /^[0-9A-Za-z._-]{1,20}$/.test(texto) ? texto : 'outra'
}

function idioma(valor: unknown): string {
  const texto = String(valor ?? '').trim().toLowerCase().slice(0, 2)
  return IDIOMAS.includes(texto) ? texto : 'outro'
}

export function montarPerfil(bruto: PerfilBruto): Record<string, string> {
  const alertas =
    bruto.alertas && typeof bruto.alertas === 'object'
      ? (bruto.alertas as Record<string, unknown>)
      : {}
  const tiposAtivos = ['painel', 'avisos', 'som'].filter((chave) => alertas[chave] === true).length
  return {
    versao: versao(bruto.versao),
    so: SISTEMAS[String(bruto.so ?? '')] || 'outro',
    arquitetura: escolha(bruto.arquitetura, ARQUITETURAS, 'outra'),
    idioma: idioma(bruto.idioma),
    tema: escolha(bruto.tema, TEMAS),
    contas_io: contagem(bruto.contasIo),
    contas_world: contagem(bruto.contasWorld),
    layout: escolha(bruto.layout, LAYOUTS),
    layout_lives: escolha(bruto.layoutLives, LAYOUTS_LIVES),
    painel: escolha(bruto.painel, PAINEIS),
    compacto: simNao(bruto.compacto),
    auto_lives: simNao(bruto.autoLives),
    alerta_pocoes: simNao(alertas.pocoesAtivo),
    alerta_bolas: simNao(alertas.bolasAtivo),
    alerta_revives: simNao(alertas.revivesAtivo),
    alerta_tipos: String(tiposAtivos),
    apoio: simNao(bruto.apoio),
    minimizados: caixa(bruto.minimizados, 3),
  }
}

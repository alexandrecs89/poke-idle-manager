// Configuracao das edicoes do app. Cada build usa uma edicao.
// Em desenvolvimento, PIM_EDICAO escolhe a edicao (principal por padrao).
// No pacote, o build grava idleEdicao no package.json.
import * as fs from 'node:fs'
import * as path from 'node:path'
import EDICOES from './edicoes.json'

export type EdicaoId = 'principal' | 'piw' | 'pio'

export interface Edicao {
  id: EdicaoId
  nome: string
  appId: string
  // Nome da pasta em %APPDATA% usada para os dados desta edicao.
  pastaDados: string
  // Pastas de versoes antigas (0.1.x e 0.2.x) que sao movidas para pastaDados
  // no primeiro uso. A ordem e a prioridade.
  pastasAntigas: string[]
  // GUID do instalador NSIS. Mantem o mesmo GUID das versoes 0.2.x para a
  // atualizacao substituir o app instalado mesmo com o appId novo.
  nsisGuid: string
  // Prefixo dos arquivos do instalador e do portatil.
  artefato: string
  // Nome do executavel e da pasta padrao de instalacao (sem parenteses).
  executavel: string
  // Arquivo JSON com a versao mais nova desta edicao.
  atualizacaoUrl: string
  // Jogos registrados nesta edicao. A ordem tambem e a ordem dos botoes.
  jogos: string[]
}

const CONFIG = EDICOES as unknown as Record<EdicaoId, Omit<Edicao, 'id'>>

function lerPacote(): string {
  try {
    const bruto = fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')
    const dados = JSON.parse(bruto) as { idleEdicao?: unknown }
    return typeof dados.idleEdicao === 'string' ? dados.idleEdicao : ''
  } catch {
    return ''
  }
}

function resolverEdicao(valor: string): EdicaoId {
  const id = valor.trim().toLowerCase()
  if (!Object.prototype.hasOwnProperty.call(CONFIG, id)) {
    throw new Error(`Edicao invalida: "${valor}". Use principal, piw ou pio.`)
  }
  return id as EdicaoId
}

const escolhida = process.env.PIM_EDICAO || lerPacote()
const id: EdicaoId = escolhida.trim() ? resolverEdicao(escolhida) : 'principal'

export const EDICAO: Edicao = { id, ...CONFIG[id] }

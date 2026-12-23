// Backup diario das configuracoes (estado.json e historico.json) na pasta
// backups/ dentro de userData. Nao copia sessions/, tokens nem Partitions.
// Mantem os ultimos DIAS_BACKUP dias e permite restaurar um backup.
import * as fs from 'node:fs'
import * as path from 'node:path'

export const DIAS_BACKUP = 7
const PREFIXO = 'backup-'
const NOME_BACKUP = /^backup-\d{4}-\d{2}-\d{2}\.json$/

export interface ResultadoBackupDiario {
  feito: boolean
  arquivo: string
  motivo?: 'ja-existe' | 'sem-dados' | 'erro'
  erro?: string
}

export interface ResultadoRestauracao {
  ok: boolean
  arquivo?: string
  erro?: string
}

function diaLocal(agora: number): string {
  const d = new Date(agora)
  const p = (n: number): string => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
}

function pastaBackups(pastaDados: string): string {
  return path.join(pastaDados, 'backups')
}

function lerJson(caminho: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(caminho, 'utf8'))
  } catch {
    return null
  }
}

export function listarBackups(pastaDados: string): string[] {
  try {
    return fs
      .readdirSync(pastaBackups(pastaDados))
      .filter((nome) => NOME_BACKUP.test(nome))
      .sort()
  } catch {
    return []
  }
}

export function fazerBackupDiario(
  pastaDados: string,
  agora: number = Date.now(),
): ResultadoBackupDiario {
  const arquivoEstado = path.join(pastaDados, 'estado.json')
  if (!fs.existsSync(arquivoEstado)) return { feito: false, arquivo: '', motivo: 'sem-dados' }
  const destino = path.join(pastaBackups(pastaDados), PREFIXO + diaLocal(agora) + '.json')
  if (fs.existsSync(destino)) return { feito: false, arquivo: destino, motivo: 'ja-existe' }
  try {
    const estado = lerJson(arquivoEstado)
    if (!estado || typeof estado !== 'object' || Array.isArray(estado)) {
      return { feito: false, arquivo: '', motivo: 'erro', erro: 'estado.json invalido' }
    }
    const historico = lerJson(path.join(pastaDados, 'historico.json'))
    const dados = {
      app: 'idle-multi',
      versao: 1,
      criadoEm: new Date(agora).toISOString(),
      estado,
      historico: Array.isArray(historico) ? historico : [],
    }
    fs.mkdirSync(pastaBackups(pastaDados), { recursive: true })
    fs.writeFileSync(destino, JSON.stringify(dados, null, 2), 'utf8')
    // Mantem so os ultimos DIAS_BACKUP arquivos.
    const backups = listarBackups(pastaDados)
    for (const antigo of backups.slice(0, Math.max(0, backups.length - DIAS_BACKUP))) {
      try {
        fs.rmSync(path.join(pastaBackups(pastaDados), antigo), { force: true })
      } catch {
        // Sem permissao para apagar o antigo: fica para a proxima vez.
      }
    }
    return { feito: true, arquivo: destino }
  } catch (erro) {
    return { feito: false, arquivo: '', motivo: 'erro', erro: String((erro as Error)?.message || erro) }
  }
}

// Restaura estado.json e historico.json a partir de um backup diario.
// O estado atual e guardado em estado.json.antes antes de trocar.
export function restaurarBackupDiario(
  pastaDados: string,
  nomeArquivo: string,
): ResultadoRestauracao {
  if (!NOME_BACKUP.test(String(nomeArquivo || ''))) {
    return { ok: false, erro: 'nome de backup invalido' }
  }
  const origem = path.join(pastaBackups(pastaDados), nomeArquivo)
  const dados = lerJson(origem) as { estado?: unknown; historico?: unknown } | null
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    return { ok: false, erro: 'backup invalido' }
  }
  const estado = dados.estado as { contas?: unknown } | null
  if (!estado || typeof estado !== 'object' || !Array.isArray(estado.contas)) {
    return { ok: false, erro: 'backup sem contas' }
  }
  try {
    const atual = path.join(pastaDados, 'estado.json')
    if (fs.existsSync(atual)) fs.copyFileSync(atual, atual + '.antes')
    fs.writeFileSync(atual, JSON.stringify(estado, null, 2), 'utf8')
    if (Array.isArray(dados.historico)) {
      fs.writeFileSync(path.join(pastaDados, 'historico.json'), JSON.stringify(dados.historico), 'utf8')
    }
    return { ok: true, arquivo: origem }
  } catch (erro) {
    return { ok: false, erro: String((erro as Error)?.message || erro) }
  }
}

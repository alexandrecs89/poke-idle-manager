import * as fs from 'node:fs'

// Le o arquivo .env ao lado do app (chaves de API ficam fora do codigo).
// Variaveis ja definidas no sistema tem prioridade.
export function loadEnvFile(file: string): void {
  let raw = ''
  try {
    if (!fs.existsSync(file)) return
    raw = fs.readFileSync(file, 'utf8')
  } catch {
    return
  }
  // So aceita chaves conhecidas do app. Outras variaveis do .env nao entram.
  const permitidas = new Set([
    'MELLOWTEL_KEY',
    'PIM_UPDATE_URL',
    'PIM_DADOS_URL',
    'PIM_CONTAR_URL',
    'PIM_TELEMETRIA',
    'PIM_DEBUG_LEITURA',
  ])
  for (const line of raw.split(/\r?\n/)) {
    const text = line.trim()
    if (!text || text.startsWith('#')) continue
    const eq = text.indexOf('=')
    if (eq <= 0) continue
    const name = text.slice(0, eq).trim()
    if (!permitidas.has(name)) continue
    let value = text.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!name || process.env[name] !== undefined) continue
    process.env[name] = value
  }
}

// Regras do auto-update sem Electron e sem rede: validar endereco, comparar
// versoes, ler o JSON de atualizacao e conferir o instalador baixado.
import * as crypto from 'node:crypto'
import * as fs from 'node:fs'

export const UPDATE_HOSTS = ['pokeidlemanager.com', 'github.com', 'objects.githubusercontent.com']

export interface InfoAtualizacao {
  disponivel: boolean
  versao: string
  url: string
  sha256: string
  erro?: string
}

// Em producao so HTTPS nos hosts conhecidos. Em testes locais, PIM_UPDATE_URL
// libera HTTP apenas em 127.0.0.1/localhost.
export function urlDeAtualizacaoPermitida(url: string, permitirLocal = false): boolean {
  try {
    const alvo = new URL(String(url || '').trim())
    if (alvo.username || alvo.password) return false
    if (alvo.protocol === 'https:') {
      return UPDATE_HOSTS.some(
        (host) => alvo.hostname === host || alvo.hostname.endsWith('.' + host),
      )
    }
    if (
      permitirLocal &&
      alvo.protocol === 'http:' &&
      (alvo.hostname === '127.0.0.1' || alvo.hostname === 'localhost')
    ) {
      return true
    }
    return false
  } catch {
    return false
  }
}

function partesVersao(valor: unknown): number[] {
  const limpo = String(valor == null ? '' : valor)
    .trim()
    .replace(/^v/i, '')
  const base = limpo.split(/[-+]/)[0] || ''
  return base
    .split('.')
    .slice(0, 4)
    .map((parte) => {
      const n = Number.parseInt(parte, 10)
      return Number.isFinite(n) && n >= 0 ? n : 0
    })
}

function versaoValida(valor: unknown): valor is string {
  if (typeof valor !== 'string') return false
  return /^v?\d+(?:\.\d+){0,3}(?:[-+][0-9A-Za-z.-]+)?$/.test(valor.trim())
}

export function compararVersoes(a: string, b: string): number {
  const pa = partesVersao(a)
  const pb = partesVersao(b)
  const total = Math.max(pa.length, pb.length)
  for (let i = 0; i < total; i += 1) {
    const x = pa[i] || 0
    const y = pb[i] || 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

export function versaoMaisNova(disponivel: unknown, atual: string): boolean {
  if (!versaoValida(disponivel)) return false
  return compararVersoes(disponivel, atual) > 0
}

export function sha256Valido(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[0-9a-f]{64}$/i.test(valor.trim())
}

// Le {version, url, sha256} do site. O endereco do instalador e validado
// separadamente no main.ts, com a mesma regra de hosts.
export function normalizarInfoAtualizacao(bruto: unknown, versaoAtual: string): InfoAtualizacao {
  const base: InfoAtualizacao = { disponivel: false, versao: '', url: '', sha256: '' }
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) {
    return { ...base, erro: 'Resposta de atualizacao invalida.' }
  }
  const dados = bruto as { version?: unknown; url?: unknown; sha256?: unknown }
  if (!versaoValida(dados.version)) {
    return { ...base, erro: 'Versao de atualizacao invalida.' }
  }
  const versao = dados.version.trim()
  const url = typeof dados.url === 'string' ? dados.url.trim() : ''
  const info: InfoAtualizacao = { ...base, versao, url }
  if (!versaoMaisNova(versao, versaoAtual)) return info
  if (!url) return { ...info, erro: 'Atualizacao sem endereco de download.' }
  if (!sha256Valido(dados.sha256)) {
    return { ...info, erro: 'Atualizacao sem codigo de verificacao.' }
  }
  return { ...info, disponivel: true, sha256: dados.sha256.trim().toLowerCase() }
}

// SHA-256 de um arquivo em partes, sem carregar o instalador inteiro na memoria.
export function sha256DeArquivo(arquivo: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256')
    fs.createReadStream(arquivo)
      .on('data', (pedaco) => hash.update(pedaco))
      .on('end', () => resolve(hash.digest('hex')))
      .on('error', reject)
  })
}

// Confere o instalador baixado antes de instalar: tamanho minimo e SHA-256.
export async function conferirInstaladorBaixado(
  arquivo: string,
  sha256: string,
  tamanhoMinimo: number,
): Promise<{ ok: boolean; erro?: string }> {
  try {
    const stat = await fs.promises.stat(arquivo)
    if (stat.size < tamanhoMinimo) {
      return { ok: false, erro: 'Arquivo de atualizacao incompleto.' }
    }
    if (!sha256Valido(sha256)) {
      return { ok: false, erro: 'Atualizacao sem codigo de verificacao.' }
    }
    const hash = await sha256DeArquivo(arquivo)
    if (hash !== sha256.trim().toLowerCase()) {
      return { ok: false, erro: 'Arquivo de atualizacao com codigo de verificacao diferente.' }
    }
    return { ok: true }
  } catch (erro) {
    return { ok: false, erro: String((erro as Error)?.message || erro) }
  }
}

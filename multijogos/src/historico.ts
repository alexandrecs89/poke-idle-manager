// Historico de 24 h e backup do Idle Multi. Sem Electron e sem rede.

export interface PontoHistorico {
  t: number
  id: string
  xpPerHour: number | null
  goldPerHour: number | null
}

export interface AmostraConta {
  id: string
  xpPerHour: number | null
  goldPerHour: number | null
}

const HISTORICO_MS = 24 * 60 * 60 * 1000

function numeroOuNulo(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null
  const n = Number(valor)
  return Number.isFinite(n) ? n : null
}

// Le o arquivo salvo e descarta o que nao tem o formato certo.
export function lerHistorico(bruto: unknown): PontoHistorico[] {
  const lista: PontoHistorico[] = []
  if (!Array.isArray(bruto)) return lista
  for (const item of bruto) {
    if (!item || typeof item !== 'object') continue
    const p = item as Record<string, unknown>
    const t = Number(p.t)
    const id = String(p.id == null ? '' : p.id).trim().slice(0, 40)
    if (!id || !Number.isFinite(t) || t <= 0) continue
    lista.push({
      t,
      id,
      xpPerHour: numeroOuNulo(p.xpPerHour),
      goldPerHour: numeroOuNulo(p.goldPerHour),
    })
  }
  lista.sort((a, b) => a.t - b.t)
  return lista
}

// Remove os pontos com mais de 24 h.
export function podarHistorico(lista: PontoHistorico[], agora: number = Date.now()): PontoHistorico[] {
  const corte = agora - HISTORICO_MS
  return (Array.isArray(lista) ? lista : []).filter((p) => p && p.t >= corte)
}

// Junta uma amostra nova de cada conta e mantem so as ultimas 24 h.
export function adicionarAmostra(
  atual: PontoHistorico[],
  amostras: AmostraConta[],
  agora: number = Date.now(),
): PontoHistorico[] {
  const lista = podarHistorico(atual, agora)
  for (const a of Array.isArray(amostras) ? amostras : []) {
    if (!a || !a.id) continue
    lista.push({
      t: agora,
      id: String(a.id).slice(0, 40),
      xpPerHour: numeroOuNulo(a.xpPerHour),
      goldPerHour: numeroOuNulo(a.goldPerHour),
    })
  }
  lista.sort((x, y) => x.t - y.t)
  return lista
}

function textoSeguro(valor: unknown, max: number): string {
  return String(valor == null ? '' : valor)
    .replace(/[\r\n]+/g, ' ')
    .replace(/;/g, ',')
    .trim()
    .slice(0, max)
}

// CSV das ultimas 24 h. O ponto e virgula abre no Excel em portugues.
// O BOM faz o Excel abrir os acentos certos.
export function csvHistorico(
  lista: PontoHistorico[],
  nomes: Record<string, string>,
  agora: number = Date.now(),
): { csv: string; linhas: number } {
  const linhas = ['data_hora;conta;xp_por_hora;ouro_por_hora']
  for (const p of podarHistorico(lista, agora)) {
    const data = new Date(p.t).toISOString().replace('T', ' ').slice(0, 16)
    const nome = textoSeguro(nomes[p.id] || p.id, 80)
    linhas.push([data, nome, p.xpPerHour ?? '', p.goldPerHour ?? ''].join(';'))
  }
  return { csv: '\ufeff' + linhas.join('\r\n') + '\r\n', linhas: linhas.length - 1 }
}

export interface BackupInvalido {
  ok: false
  erro: 'json' | 'formato' | 'sem-contas' | 'limite' | 'id' | 'repetida' | 'jogo'
}

export type ResultadoBackup = { ok: true; dados: Record<string, unknown> } | BackupInvalido

// Valida o arquivo de backup antes de trocar o estado.
// O carregarEstado completa os campos que faltam; aqui so olha o que quebra a lista.
export function validarBackup(
  texto: string,
  jogos: string[],
  maxContasPorJogo: number = 4,
): ResultadoBackup {
  let dados: unknown
  try {
    dados = JSON.parse(texto)
  } catch {
    return { ok: false, erro: 'json' }
  }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    return { ok: false, erro: 'formato' }
  }
  const obj = dados as Record<string, unknown>
  if (!Array.isArray(obj.contas)) return { ok: false, erro: 'sem-contas' }
  const validos = new Set(Array.isArray(jogos) ? jogos : [])
  const limiteTotal = Math.max(1, validos.size) * Math.max(1, maxContasPorJogo)
  if (obj.contas.length > limiteTotal) return { ok: false, erro: 'limite' }
  const vistos = new Set<string>()
  const porJogo = new Map<string, number>()
  for (const item of obj.contas) {
    const conta = item as { id?: unknown; jogoId?: unknown }
    if (!conta || typeof conta !== 'object') return { ok: false, erro: 'formato' }
    // O id vira nome de arquivo do token; so aceita letras, numeros, - e _.
    if (typeof conta.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(conta.id)) {
      return { ok: false, erro: 'id' }
    }
    if (vistos.has(conta.id)) return { ok: false, erro: 'repetida' }
    vistos.add(conta.id)
    if (typeof conta.jogoId !== 'string' || !validos.has(conta.jogoId)) {
      return { ok: false, erro: 'jogo' }
    }
    const n = (porJogo.get(conta.jogoId) || 0) + 1
    if (n > maxContasPorJogo) return { ok: false, erro: 'limite' }
    porJogo.set(conta.jogoId, n)
  }
  return { ok: true, dados: obj }
}

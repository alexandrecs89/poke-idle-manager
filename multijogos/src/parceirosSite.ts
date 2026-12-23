import { net } from 'electron'
import { DADOS_URL } from './config'
import { publish } from './dados'
import { normalizarParceiros, paisesDoParceiro } from './parceiros'
import { S } from './runtime'
import { normalizarLoginTwitch } from './twitch'

let paisCache = ''
let parceirosSiteEm = 0
let parceirosRetryTimer: NodeJS.Timeout | null = null

// Pais do usuario pelo Cloudflare Trace. Se falhar, tenta o api.country.is.
async function detectarPais(): Promise<string> {
  if (paisCache) return paisCache
  const ler = async (url: string): Promise<string> => {
    try {
      const resposta = await net.fetch(url, { signal: AbortSignal.timeout(4000) })
      return resposta.ok ? await resposta.text() : ''
    } catch {
      return ''
    }
  }
  const rastreio = await ler('https://www.cloudflare.com/cdn-cgi/trace')
  const linha = rastreio.split(/\r?\n/).find((item) => item.startsWith('loc='))
  let pais = linha ? linha.slice(4).trim().toUpperCase() : ''
  if (!/^[A-Z]{2}$/.test(pais) || pais === 'XX') {
    try {
      pais = String(JSON.parse(await ler('https://api.country.is/')).country || '').toUpperCase()
    } catch {
      pais = ''
    }
  }
  if (/^[A-Z]{2}$/.test(pais) && pais !== 'XX') paisCache = pais
  return paisCache
}

function agendarParceirosRetry(): void {
  if (parceirosRetryTimer) return
  parceirosRetryTimer = setTimeout(() => {
    parceirosRetryTimer = null
    void carregarParceirosSite()
  }, 60_000)
}

export async function carregarParceirosSite(): Promise<void> {
  if (Date.now() - parceirosSiteEm < 6 * 60 * 60_000) return
  try {
    const url = DADOS_URL + (DADOS_URL.includes('?') ? '&' : '?') + 't=' + Date.now()
    const resposta = await net.fetch(url)
    if (!resposta.ok) {
      agendarParceirosRetry()
      return
    }
    const dados = (await resposta.json()) as { streamers?: unknown[]; parceiros?: unknown[] }
    parceirosSiteEm = Date.now()
    const streamers = Array.isArray(dados?.streamers) ? dados.streamers : []
    const lista: string[] = []
    for (const item of streamers) {
      const s = item as { visivel?: unknown; canal?: unknown; plataforma?: unknown }
      if (!s || !s.visivel) continue
      const plataforma = s.plataforma === 'kick' ? 'kick' : s.plataforma === 'twitch' ? 'twitch' : null
      const canal = normalizarLoginTwitch(s.canal)
      if (plataforma && canal) lista.push(plataforma + ':' + canal)
    }
    S.APP_PARTNERS = lista
    const brutos = Array.isArray(dados?.parceiros) ? dados.parceiros : []
    const temPaises = brutos.some((item) => paisesDoParceiro(item).length > 0)
    const pais = temPaises ? await detectarPais() : ''
    const listaParceiros = normalizarParceiros(brutos, pais)
    if (listaParceiros.length) S.parceirosSite = listaParceiros
    publish()
  } catch {
    // Sem rede: ficam os parceiros anteriores ou a lista local.
    agendarParceirosRetry()
  }
}

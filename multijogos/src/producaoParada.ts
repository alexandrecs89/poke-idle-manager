// Regra do aviso de producao parada. Sem Electron e sem rede.
// Com a conta rodando, o ouro/h e o XP/h zerados ou muito abaixo da media
// recente (amostras do historico) por um tempo minimo indicam producao parada.

import { numeroPt } from './resumoDiario'

// Abaixo de 20% da media recente ja conta como muito abaixo.
export const LIMIAR_PRODUCAO_BAIXA = 0.2

export interface EntradaProducao {
  agora: number
  // Inicio da condicao baixa; 0 quando nao estava baixa.
  desde: number
  ouroHora: number | null
  xpHora: number | null
  mediaOuroHora: number | null
  mediaXpHora: number | null
  limiteMs: number
  limiar?: number
}

export interface DecisaoProducao {
  baixa: boolean
  desde: number
  avisar: boolean
}

export interface ValoresProducao {
  ouroHora: number | null
  xpHora: number | null
  mediaOuroHora: number | null
  mediaXpHora: number | null
}

function numeroOuNulo(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

function canaisBaixos(e: ValoresProducao, limiar: number): { medidos: number; baixos: number } {
  const atual = [numeroOuNulo(e.ouroHora), numeroOuNulo(e.xpHora)]
  const media = [numeroOuNulo(e.mediaOuroHora), numeroOuNulo(e.mediaXpHora)]
  let medidos = 0
  let baixos = 0
  for (let i = 0; i < 2; i += 1) {
    const m = media[i]
    const a = atual[i]
    if (m === null || m <= 0 || a === null) continue
    medidos += 1
    if (a <= 0 || a < m * limiar) baixos += 1
  }
  return { medidos, baixos }
}

// Decide se a producao esta baixa (todos os canais medidos zerados ou abaixo
// do limiar) e se ja passou do tempo minimo para avisar. Sem media positiva
// em nenhum canal (conta nova), nao mede.
export function avaliarProducao(e: EntradaProducao): DecisaoProducao {
  const semAviso: DecisaoProducao = { baixa: false, desde: 0, avisar: false }
  if (!Number.isFinite(e.agora)) return semAviso
  const limiar =
    typeof e.limiar === 'number' && Number.isFinite(e.limiar) && e.limiar > 0
      ? e.limiar
      : LIMIAR_PRODUCAO_BAIXA
  const { medidos, baixos } = canaisBaixos(e, limiar)
  if (!medidos || baixos !== medidos) return semAviso
  const limiteMs = Number.isFinite(e.limiteMs) && e.limiteMs > 0 ? e.limiteMs : 0
  const desde = e.desde > 0 && e.desde <= e.agora ? e.desde : e.agora
  return { baixa: true, desde, avisar: limiteMs > 0 && e.agora - desde >= limiteMs }
}

// Texto do aviso para o painel e o Discord.
export function textoProducaoParada(
  nome: string,
  valores: ValoresProducao,
  minutos: number,
): string {
  const partes: string[] = []
  const medias: string[] = []
  const canais: Array<[number | null, number | null, string]> = [
    [valores.ouroHora, valores.mediaOuroHora, 'ouro/h'],
    [valores.xpHora, valores.mediaXpHora, 'XP/h'],
  ]
  for (const [valor, media, rotulo] of canais) {
    const v = numeroOuNulo(valor)
    const m = numeroOuNulo(media)
    if (v === null || m === null || m <= 0) continue
    partes.push(`${numeroPt(v)} ${rotulo}`)
    medias.push(`${numeroPt(m)} ${rotulo}`)
  }
  const min = Math.max(1, Math.round(Number(minutos) || 0))
  return `${nome || 'Conta'}: produção parada há ${min} min: ${partes.join(' e ')} (média recente: ${medias.join(' e ')}).`
}

// Escolha das lives do auto bonus. Sem Electron e sem rede: so dados.
// O teste em scripts/test-auto-bonus.js usa este arquivo depois do build.

export type LivePlatform = 'twitch' | 'kick'

export interface PartnerInfo {
  platform: LivePlatform
  login: string
  name: string
  live: boolean
  viewers: number
  // Selo de bonus do jogo (BONUS ATIVADO): so essas lives contam.
  bonus: boolean
  // As 2 lives no topo da lista do jogo (moldura dourada): pagam bonus extra.
  featured: boolean
}

export interface LiveRef {
  platform: LivePlatform
  login: string
}

// Prioridade dentro da plataforma: destaque, parceiro do app, menos viewers.
export function rankChannels(list: PartnerInfo[], partners: string[]): PartnerInfo[] {
  const weight = (item: PartnerInfo): number => {
    if (item.featured) return 0
    if (partners.includes(item.platform + ':' + item.login)) return 1
    return 2
  }
  return list.slice().sort((a, b) => weight(a) - weight(b) || a.viewers - b.viewers)
}

// O jogo soma as lives abertas de UMA plataforma por vez. Teste feito em
// 14/12/2026: 5 lives da Twitch com as 2 em destaque deram 35%; sem elas, 25%;
// 4 lives em Twitch e Kick deram 17,5%. Por isso so entra a plataforma que tem
// mais lives valendo, e so a live ao vivo com o selo de bonus (BONUS ATIVADO).
export function rankedPlatform(list: PartnerInfo[], partners: string[]): PartnerInfo[] {
  const live = list.filter((item) => item.live && item.bonus)
  const twitch = rankChannels(
    live.filter((item) => item.platform === 'twitch'),
    partners,
  )
  const kick = rankChannels(
    live.filter((item) => item.platform === 'kick'),
    partners,
  )
  return twitch.length >= kick.length ? twitch : kick
}

// Escolhe as lives que ficam abertas na conta principal.
// Toda troca de canal reinicia o bonus no jogo, que leva minutos para ligar.
// Entao o que ja esta aberto e ainda vale fica como esta, mesmo que outro canal
// tenha menos viewers. So entram destaques e parceiros que faltam.
export function escolherLives(
  atuais: LiveRef[],
  pool: PartnerInfo[],
  partners: string[],
  max: number,
): LiveRef[] {
  if (pool.length === 0) return []
  const platform = pool[0].platform
  const byLogin = new Map(pool.map((item) => [item.login, item]))
  const isPriority = (login: string): boolean => {
    const item = byLogin.get(login)
    return Boolean(item && (item.featured || partners.includes(platform + ':' + login)))
  }
  const best: LiveRef[] = atuais
    .filter((ref) => ref.platform === platform && byLogin.has(ref.login))
    .slice(0, max)
  for (const item of pool) {
    if (best.length >= max) break
    if (best.some((ref) => ref.login === item.login)) continue
    best.push({ platform, login: item.login })
  }
  for (const item of pool) {
    if (!isPriority(item.login)) continue
    if (best.some((ref) => ref.login === item.login)) continue
    const weak = best.findIndex((ref) => !isPriority(ref.login))
    if (weak === -1) break
    best[weak] = { platform, login: item.login }
  }
  return best
}

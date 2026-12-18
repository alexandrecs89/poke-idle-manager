// Regras de dados do bonus Twitch do Pokeidle.io. Sem Electron e sem rede.
import type { CanalTwitch } from './jogos/tipos'

export function normalizarLoginTwitch(valor: unknown): string {
  const login = String(valor == null ? '' : valor)
    .trim()
    .toLowerCase()
  return /^[a-z0-9_]{2,30}$/.test(login) ? login : ''
}

// Cada conta do jogo tem a propria sessao da Twitch. Nunca usa a sessao padrao.
export function particaoTwitch(contaId: unknown): string {
  const id = String(contaId == null ? '' : contaId).replace(/[^a-zA-Z0-9_-]/g, '')
  return 'persist:idle-multi-twitch-' + (id || 'conta')
}

export interface PermissaoTwitch {
  rodando: boolean
  twitchOn: boolean
  twitchLogin: string | null
}

// O canal escondido so carrega com a permissao do usuario e com login da Twitch.
export function podeAssistirTwitch(conta: PermissaoTwitch): boolean {
  return Boolean(
    conta &&
      conta.rodando &&
      conta.twitchOn &&
      normalizarLoginTwitch(conta.twitchLogin),
  )
}

// O jogo so da pontos em canal oficial ao vivo com as recompensas no ar.
// Entre os que valem, fica o primeiro da lista do jogo.
export function canalAutomatico(canais: CanalTwitch[]): string | null {
  const lista = Array.isArray(canais) ? canais : []
  const vale = (c: CanalTwitch): boolean => c.aoVivo && c.pontosAtivos && !!normalizarLoginTwitch(c.login)
  const escolhido = lista.find(vale) || lista.find((c) => c.pontosAtivos && !!normalizarLoginTwitch(c.login))
  return escolhido ? normalizarLoginTwitch(escolhido.login) : null
}

// Usa o canal escolhido pelo usuario enquanto ele estiver na lista oficial.
// Sem escolha, cai no canal automatico.
export function escolherCanalTwitch(canais: CanalTwitch[], preferido: unknown): string | null {
  const login = normalizarLoginTwitch(preferido)
  const lista = Array.isArray(canais) ? canais : []
  if (login && lista.some((c) => normalizarLoginTwitch(c.login) === login)) return login
  return canalAutomatico(lista)
}

// Lives automaticas: abre ate 5 lives oficiais ao vivo com pontos de uma vez.
// A lista vem do painel do jogo, na ordem do proprio jogo. As que ja estao
// abertas e ainda valem ficam como estao: trocar de canal reinicia o bonus.
export function escolherCanaisAuto(
  atuais: string[],
  canais: CanalTwitch[],
  max: number = 5,
): string[] {
  const n = Math.floor(Number(max))
  const limite = Number.isFinite(n) && n > 0 ? Math.min(5, n) : 1
  const validos: string[] = []
  for (const c of Array.isArray(canais) ? canais : []) {
    const login = normalizarLoginTwitch(c && c.login)
    if (!login || !c.aoVivo || !c.pontosAtivos) continue
    if (!validos.includes(login)) validos.push(login)
  }
  const escolhidos: string[] = []
  for (const item of Array.isArray(atuais) ? atuais : []) {
    const login = normalizarLoginTwitch(item)
    if (!login || escolhidos.includes(login) || !validos.includes(login)) continue
    escolhidos.push(login)
    if (escolhidos.length >= limite) break
  }
  for (const login of validos) {
    if (escolhidos.length >= limite) break
    if (!escolhidos.includes(login)) escolhidos.push(login)
  }
  return escolhidos
}

// Conta que abre as lives automaticas: a escolhida, senao a primeira do
// jogo pedido. No Pokeidle.io, prefere a que ja tem Twitch conectada.
export function contaPrincipalAuto(
  contas: Array<{ id: string; jogoId: string; twitchLogin?: string | null }>,
  mainId: unknown,
  jogoId: string = 'pokeidle-io',
): string | null {
  const lista = (Array.isArray(contas) ? contas : []).filter(
    (c) => c && c.jogoId === jogoId,
  )
  const id = String(mainId == null ? '' : mainId)
  if (id && lista.some((c) => c.id === id)) return id
  if (jogoId === 'pokeidle-io') {
    const vinculada = lista.find((c) => !!normalizarLoginTwitch(c.twitchLogin))
    if (vinculada) return vinculada.id
  }
  return lista[0]?.id ?? null
}

// ---------- lives do Poke Idle World (Twitch e Kick) ----------
// Regras portadas do Poke Idle Manager: o jogo soma as lives abertas de UMA
// plataforma por vez. Entre as plataformas, entra a que tem mais lives ao vivo
// com o selo de bonus. Ordem: as 2 em destaque, os parceiros do app, menos
// espectadores. As lives que ja estao abertas e ainda valem ficam como estao.

export type LivePlatform = 'twitch' | 'kick'

export interface ParceiroLive {
  platform: LivePlatform
  login: string
  name: string
  live: boolean
  viewers: number
  bonus: boolean
  featured: boolean
}

export interface LiveRef {
  platform: LivePlatform
  login: string
}

export function normalizarLiveRef(raw: unknown): LiveRef | null {
  const item = raw as { platform?: unknown; login?: unknown }
  const platform: LivePlatform | null =
    item?.platform === 'kick' ? 'kick' : item?.platform === 'twitch' ? 'twitch' : null
  const login = normalizarLoginTwitch(item?.login)
  if (!platform || !login) return null
  return { platform, login }
}

export function rankChannels(list: ParceiroLive[], partners: string[]): ParceiroLive[] {
  const aliados = Array.isArray(partners) ? partners : []
  const peso = (item: ParceiroLive): number => {
    if (item.featured) return 0
    if (aliados.includes(item.platform + ':' + item.login)) return 1
    return 2
  }
  return (Array.isArray(list) ? list : [])
    .slice()
    .sort((a, b) => peso(a) - peso(b) || a.viewers - b.viewers)
}

export function rankedPlatform(list: ParceiroLive[], partners: string[]): ParceiroLive[] {
  const todos = Array.isArray(list) ? list : []
  const aoVivo = todos.filter((item) => item.live && item.bonus)
  const twitch = rankChannels(
    aoVivo.filter((item) => item.platform === 'twitch'),
    partners,
  )
  const kick = rankChannels(
    aoVivo.filter((item) => item.platform === 'kick'),
    partners,
  )
  return twitch.length >= kick.length ? twitch : kick
}

export function escolherLives(
  atuais: LiveRef[],
  pool: ParceiroLive[],
  partners: string[],
  max: number,
): LiveRef[] {
  const n = Math.floor(Number(max))
  const limite = Number.isFinite(n) && n > 0 ? Math.min(5, n) : 1
  if (!Array.isArray(pool) || pool.length === 0) return []
  const aliados = Array.isArray(partners) ? partners : []
  const plataforma = pool[0].platform
  const byLogin = new Map(pool.map((item) => [item.login, item]))
  const prioridade = (login: string): boolean => {
    const item = byLogin.get(login)
    return Boolean(item && (item.featured || aliados.includes(plataforma + ':' + login)))
  }
  const melhores: LiveRef[] = (Array.isArray(atuais) ? atuais : [])
    .filter((ref) => ref && ref.platform === plataforma && byLogin.has(ref.login))
    .slice(0, limite)
  for (const item of pool) {
    if (melhores.length >= limite) break
    if (melhores.some((ref) => ref.login === item.login)) continue
    melhores.push({ platform: plataforma, login: item.login })
  }
  for (const item of pool) {
    if (!prioridade(item.login)) continue
    if (melhores.some((ref) => ref.login === item.login)) continue
    const fraco = melhores.findIndex((ref) => !prioridade(ref.login))
    if (fraco === -1) break
    melhores[fraco] = { platform: plataforma, login: item.login }
  }
  return melhores
}

export interface ContaComTwitch {
  id: string
  rotulo: string
  login: string | null
}

export interface ConflitoTwitch {
  login: string
  ids: string[]
  rotulos: string[]
}

// Cada conta da Twitch so pode ficar vinculada a uma conta do jogo, para sempre.
// O aviso aparece quando o mesmo login esta em mais de uma conta.
export function conflitosTwitch(contas: ContaComTwitch[]): ConflitoTwitch[] {
  const porLogin = new Map<string, ContaComTwitch[]>()
  for (const conta of Array.isArray(contas) ? contas : []) {
    const login = normalizarLoginTwitch(conta && conta.login)
    if (!login) continue
    const lista = porLogin.get(login) || []
    lista.push(conta)
    porLogin.set(login, lista)
  }
  const conflitos: ConflitoTwitch[] = []
  for (const [login, lista] of porLogin) {
    if (lista.length < 2) continue
    conflitos.push({
      login,
      ids: lista.map((c) => c.id),
      rotulos: lista.map((c) => c.rotulo),
    })
  }
  return conflitos
}

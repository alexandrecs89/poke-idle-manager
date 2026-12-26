import type { WebContentsView } from 'electron'
import type { AlertasConfig, EstadoAlertas } from './alertas'
import type { BoostInfo } from './boosts'
import type { EstadoEventosRaros } from './eventosRaros'
import type { CanalTwitch, HudJogo } from './jogos'
import type { LayoutLives } from './livesLayout'
import type { LivePlatform, LiveRef } from './twitch'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export type LayoutMode = 'grade' | 'destaque' | 'unica'
export type PainelPos = 'esquerda' | 'direita' | 'superior' | 'inferior'
export type Status = 'carregando' | 'ok' | 'login' | 'offline' | 'travada' | 'parada'

export interface Conta {
  id: string
  jogoId: string
  rotulo: string
  nomeAuto: boolean
  rodando: boolean
  mudo: boolean
  zoom: number
  // Nome da sessao do Electron. 'default' usa a sessao original do app.
  sessao: string
  // Twitch: assistir escondido ao canal oficial e detectar conflito de login.
  twitchOn: boolean
  twitchCanal: string
  twitchLogin: string | null
  // Canais abertos pelo modo automatico (so na conta principal).
  twitchLives: string[]
  // Poke Idle World: lives oficiais (Twitch/Kick) abertas pelo modo automatico.
  worldLives: LiveRef[]
  worldLivesOn: boolean
}

export interface JanelaSalva {
  maximizada: boolean
  bounds?: Rect
}

export interface EstadoSalvo {
  contas: Conta[]
  huds: Record<string, HudJogo>
  layout: LayoutMode
  layoutLives: LayoutLives
  painelPos: PainelPos
  compacto: boolean
  menuMinimizado: boolean
  ativoId: string | null
  jogoSelecionado: string | null
  alertas: AlertasConfig
  manterAtivo: boolean
  twitchCanais: Record<string, CanalTwitch[]>
  autoLives: boolean
  // Limite de lives oficiais abertas pelo modo automatico (3 ou 5).
  livesMaximo: number
  // Memoria privada do processo GPU (MB) que dispara a recarga dos jogos.
  // 0 desliga a recarga automatica.
  memoriaGpuLimiteMb: number
  // Memoria privada de uma conta (MB) que recarrega so aquela conta. 0 desliga.
  memoriaContaLimiteMb: number
  // Abre o app quando o Windows inicia.
  abrirComWindows: boolean
  // Esconde os nomes das contas na tela, nos avisos e no Discord.
  modoTransmissao: boolean
  // Endereco do webhook do Discord para avisos; vazio desliga.
  discordWebhook: string
  mainId: string | null
  mainWorldId: string | null
  janela: JanelaSalva
}

export interface SessaoWs {
  inicio: number | null
  ouro: number
  xpTreinador: number
  abates: number
  capturas: number
}

export interface Runtime {
  view: WebContentsView
  status: Status
  retries: number
  timer: NodeJS.Timeout | null
  lendo: boolean
  // Saude da tela: leitura presa, falhas seguidas e tempo sem novidade no HUD.
  leituraSeq: number
  lendoDesde: number
  falhasLeitura: number
  ultimoHudTexto: string
  ultimaMudancaHud: number
  ultimoQuadroEm: number
  recargasSaude: number
  ultimaRecargaSaude: number
  // HUD sem mudar tempo demais: o leitor pode ter quebrado numa atualizacao.
  leituraSuspeita: boolean
  // Producao (ouro/h e XP/h) zerada ou muito abaixo da media recente.
  producaoBaixaDesde: number
  producaoParada: boolean
  // Recuperacao automatica dos estados ruins (travada, sem conexao, login).
  recuperacoesEstado: number
  recuperacaoPausada: boolean
  // Eventos raros ja vistos na tela (shiny, item raro, chefe).
  eventosRaros: EstadoEventosRaros
  sessaoWs: SessaoWs
  boosts: BoostInfo[]
  boostsEm: number | null
  alertaEstado: EstadoAlertas
  restaurando: boolean
  restauracaoTimer: NodeJS.Timeout | null
  // Cast do Poke Idle World: estado confirmado pelo jogo e controle do modo automatico.
  castOn: boolean | null
  castAuto: boolean
  castTentativaEm: number
  // Layout Destaque: a conta esta reduzida na lateral e troca ao clicar.
  reduzida: boolean
  // View fora da tela com backgroundThrottling ligado (outro jogo, lives,
  // popover ou janela escondida/minimizada).
  throttled: boolean
}

export interface TwitchRuntime {
  view: WebContentsView
  contaId: string
  jogoId: string
  plataforma: LivePlatform
  canal: string
  // true quando o CSS economico esta aplicado na pagina da live.
  eco?: boolean | null
}

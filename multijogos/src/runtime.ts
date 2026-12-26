import type { BrowserWindow } from 'electron'
import type Mellowtel from 'mellowtel-electron'
import { ALERTAS_PADRAO } from './alertas'
import { MAX_LIVES, MAX_LIVES_PADRAO, MEMORIA_GPU_LIMITE_PADRAO_MB } from './config'
import type { PontoHistorico } from './historico'
import { PARCEIROS_PADRAO, type ParceiroSite } from './parceiros'
import { criarResumo, type ResumoEstado } from './resumo'
import { criarDiario, type DiarioEstado } from './resumoDiario'
import type { EstadoSalvo, Rect, Runtime, TwitchRuntime } from './tipos'

export interface UsoProcesso {
  cpu: number
  memoriaMb: number
}

export interface Desempenho {
  total: UsoProcesso
  gpu: UsoProcesso
  grupos: { jogos: UsoProcesso; lives: UsoProcesso; app: UsoProcesso }
  contas: Record<string, UsoProcesso>
  // Quantidade de processos de lives encontrados nas metricas.
  lives: number
  // Nucleos logicos da maquina, para mostrar a CPU em % da maquina.
  nucleos: number
}

export function estadoPadrao(): EstadoSalvo {
  return {
    contas: [],
    huds: {},
    layout: 'grade',
    layoutLives: 'mosaico',
    painelPos: 'esquerda',
    compacto: false,
    menuMinimizado: false,
    ativoId: null,
    jogoSelecionado: null,
    alertas: { ...ALERTAS_PADRAO },
    manterAtivo: true,
    twitchCanais: {},
    autoLives: false,
    livesMaximo: MAX_LIVES_PADRAO,
    memoriaGpuLimiteMb: MEMORIA_GPU_LIMITE_PADRAO_MB,
    memoriaContaLimiteMb: 0,
    abrirComWindows: false,
    modoTransmissao: false,
    discordWebhook: '',
    mainId: null,
    mainWorldId: null,
    janela: { maximizada: true },
  }
}

// Estado compartilhado entre os modulos do processo principal.
export const S = {
  estadoNovo: false,
  estado: estadoPadrao(),
  win: null as BrowserWindow | null,
  janelaPronta: false,
  palco: { x: 380, y: 0, width: 1020, height: 700 } as Rect,
  runtimes: new Map<string, Runtime>(),
  twitchViews: new Map<string, TwitchRuntime>(),
  loginsWorld: new Map<string, { twitch: boolean; kick: boolean }>(),
  twitchLoginWins: new Set<BrowserWindow>(),
  liveLoginWins: new Set<BrowserWindow>(),
  avisosTwitch: new Set<string>(),
  leituraTimer: null as NodeJS.Timeout | null,
  saudeTimer: null as NodeJS.Timeout | null,
  loginsWorldTimer: null as NodeJS.Timeout | null,
  salvarTimer: null as NodeJS.Timeout | null,
  publishTimer: null as NodeJS.Timeout | null,
  mellowtel: null as Mellowtel | null,
  overlayOpen: false,
  quitting: false,
  hudSujo: false,
  // Mostra as lives abertas no palco, escondendo as telas dos jogos.
  // As views das lives ficam sempre no fundo: quando os jogos aparecem,
  // eles cobrem as lives e os pontos continuam contando.
  verLives: false,
  // Chave da live escolhida no menu lateral para destaque ou tela unica.
  liveAtiva: '',
  historico: [] as PontoHistorico[],
  autoLivesAvisou: false,
  autoLivesAvisouLogin: false,
  autoLivesMotivoWorld: '',
  APP_PARTNERS: [] as string[],
  parceirosSite: [...PARCEIROS_PADRAO] as ParceiroSite[],
  resumo: criarResumo() as ResumoEstado,
  resumoDiario: criarDiario() as DiarioEstado,
  desempenho: {
    total: { cpu: 0, memoriaMb: 0 },
    gpu: { cpu: 0, memoriaMb: 0 },
    grupos: {
      jogos: { cpu: 0, memoriaMb: 0 },
      lives: { cpu: 0, memoriaMb: 0 },
      app: { cpu: 0, memoriaMb: 0 },
    },
    contas: {},
    lives: 0,
    nucleos: 1,
  } as Desempenho,
}

// Limite de lives abertas pelo modo automatico, conforme a opcao salva.
export function limiteLivesAtivo(): number {
  return S.estado.livesMaximo === MAX_LIVES ? MAX_LIVES : MAX_LIVES_PADRAO
}

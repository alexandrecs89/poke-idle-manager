// Regras dos alertas de suprimentos (pocoes, bolas e revives). Sem Electron e
// sem rede: o app le o HUD e chama estas funcoes para saber o que avisar.
import type { HudJogo } from './jogos'

export type ChaveAlerta = 'pocoes' | 'bolas' | 'revives'
export type ModoAlerta = 'painel' | 'notificacao' | 'ambos'

export interface AlertasConfig {
  pocoes: number
  bolas: number
  revives: number
  pocoesAtivo: boolean
  bolasAtivo: boolean
  revivesAtivo: boolean
  // Tipos de aviso escolhidos no menu: cartao do painel, lista de avisos
  // (e notificacao do sistema) e som.
  painel: boolean
  avisos: boolean
  som: boolean
}

export interface EstadoAlertas {
  pocoes: boolean
  bolas: boolean
  revives: boolean
}

export interface AlertaDisparado {
  chave: ChaveAlerta
  valor: number
  limite: number
}

export interface ResultadoAlertas {
  estado: EstadoAlertas
  disparados: AlertaDisparado[]
}

export interface OpcoesAlertas {
  // Poke Idle World nao tem sistema de revives.
  revives?: boolean
}

export const ALERTAS_PADRAO: AlertasConfig = {
  pocoes: 20,
  bolas: 10,
  revives: 5,
  pocoesAtivo: true,
  bolasAtivo: true,
  revivesAtivo: true,
  painel: true,
  avisos: true,
  som: true,
}

export function estadoAlertasInicial(): EstadoAlertas {
  return { pocoes: false, bolas: false, revives: false }
}

function limite(valor: unknown, padrao: number): number {
  const n = Number(valor)
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : padrao
}

// Le o estado salvo e completa os campos novos sem perder os antigos.
// Nos dados antigos, sem o campo "Ativo", o alerta vale quando o limite > 0.
// O antigo "modo" (painel/notificacao/ambos) vira os campos painel/avisos.
export function normalizarAlertas(valor: unknown): AlertasConfig {
  const a = valor && typeof valor === 'object' ? (valor as Record<string, unknown>) : {}
  const pocoes = limite(a.pocoes, ALERTAS_PADRAO.pocoes)
  const bolas = limite(a.bolas, ALERTAS_PADRAO.bolas)
  const revives = limite(a.revives, ALERTAS_PADRAO.revives)
  const ativo = (campo: string, n: number, temValorAntigo: boolean, padrao: boolean): boolean => {
    if (typeof a[campo] === 'boolean') return a[campo] as boolean
    if (temValorAntigo) return n > 0
    return padrao
  }
  const modoAntigo =
    a.modo === 'painel' || a.modo === 'notificacao' || a.modo === 'ambos' ? a.modo : null
  const painelPadrao = modoAntigo ? modoAntigo !== 'notificacao' : ALERTAS_PADRAO.painel
  const avisosPadrao = modoAntigo ? modoAntigo !== 'painel' : ALERTAS_PADRAO.avisos
  return {
    pocoes,
    bolas,
    revives,
    pocoesAtivo: ativo('pocoesAtivo', pocoes, a.pocoes !== undefined, ALERTAS_PADRAO.pocoesAtivo),
    bolasAtivo: ativo('bolasAtivo', bolas, a.bolas !== undefined, ALERTAS_PADRAO.bolasAtivo),
    revivesAtivo: ativo('revivesAtivo', revives, a.revives !== undefined, ALERTAS_PADRAO.revivesAtivo),
    painel: typeof a.painel === 'boolean' ? a.painel : painelPadrao,
    avisos: typeof a.avisos === 'boolean' ? a.avisos : avisosPadrao,
    som: a.som !== false,
  }
}

function valorDoHud(hud: Partial<HudJogo> | null | undefined, chave: ChaveAlerta): number | null {
  const v = hud ? hud[chave] : null
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

// Confere os limites de cada suprimento. Um alerta dispara so na descida para
// o limite ou menos; quando o valor sobe acima do limite, fica pronto de novo.
// Valor ausente no HUD (inventario fechado) mantem o estado anterior.
export function avaliarAlertas(
  hud: Partial<HudJogo> | null | undefined,
  config: AlertasConfig,
  anterior?: EstadoAlertas | null,
  opcoes?: OpcoesAlertas,
): ResultadoAlertas {
  const base = anterior || estadoAlertasInicial()
  const estado: EstadoAlertas = { ...base }
  const disparados: AlertaDisparado[] = []
  const chaves: ChaveAlerta[] =
    opcoes && opcoes.revives === false ? ['pocoes', 'bolas'] : ['pocoes', 'bolas', 'revives']
  if (opcoes && opcoes.revives === false) estado.revives = false
  for (const chave of chaves) {
    const ativo =
      chave === 'pocoes'
        ? config.pocoesAtivo
        : chave === 'bolas'
          ? config.bolasAtivo
          : config.revivesAtivo
    const maximo = config[chave]
    if (!ativo || !Number.isFinite(maximo) || maximo <= 0) {
      estado[chave] = false
      continue
    }
    const valor = valorDoHud(hud, chave)
    if (valor === null) continue
    if (valor > maximo) {
      estado[chave] = false
      continue
    }
    if (!base[chave]) disparados.push({ chave, valor, limite: maximo })
    estado[chave] = true
  }
  return { estado, disparados }
}

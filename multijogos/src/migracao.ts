// Migra os dados do Poke Idle Manager antigo para o formato do PIW.
// Roda so na edicao PIW, antes de carregar o estado. Mantem os ids das contas,
// os arquivos sessions/<id>.json e renomeia as particoes do Chromium para que
// cookies e logins continuem valendo. E idempotente: se estado.json existir,
// nao faz nada. O accounts.json antigo nunca e apagado.
import * as fs from 'node:fs'
import * as path from 'node:path'
import { normalizarAlertas } from './alertas'
import { normalizarLiveRef } from './twitch'

export interface ResultadoMigracaoPiw {
  migrado: boolean
  motivo?: string
  contas: number
  particoes: number
  falhas: string[]
  backup: string
  erro?: string
}

interface ContaAntiga {
  id?: unknown
  label?: unknown
  autoName?: unknown
  muted?: unknown
  zoom?: unknown
  running?: unknown
  lives?: unknown
  livesOn?: unknown
}

interface ContaMigrada {
  id: string
  jogoId: 'pokeidle-world'
  rotulo: string
  nomeAuto: boolean
  rodando: boolean
  mudo: boolean
  zoom: number
  sessao: string
  twitchOn: boolean
  twitchCanal: string
  twitchLogin: null
  twitchLives: string[]
  worldLives: Array<{ platform: 'twitch' | 'kick'; login: string }>
  worldLivesOn: boolean
}

function texto(valor: unknown, padrao: string, max: number): string {
  const s = typeof valor === 'string' ? valor.trim() : ''
  return (s || padrao).slice(0, max)
}

function idValido(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(valor)
}

function layoutNovo(valor: unknown): 'grade' | 'destaque' | 'unica' {
  if (valor === 'spotlight') return 'destaque'
  if (valor === 'single') return 'unica'
  return 'grade'
}

function painelNovo(valor: unknown): 'esquerda' | 'direita' | 'superior' | 'inferior' {
  if (valor === 'right') return 'direita'
  if (valor === 'top') return 'superior'
  if (valor === 'bottom') return 'inferior'
  return 'esquerda'
}

function alertasNovos(valor: unknown): ReturnType<typeof normalizarAlertas> {
  const a = valor && typeof valor === 'object' ? (valor as Record<string, unknown>) : {}
  const modo = a.mode === 'painel' || a.mode === 'notificacao' ? a.mode : 'ambos'
  return normalizarAlertas({
    pocoes: a.potions,
    bolas: a.balls,
    painel: modo !== 'notificacao',
    avisos: modo !== 'painel',
    // O app antigo nao tocava som; mantem o comportamento ate o usuario mudar.
    som: false,
  })
}

function migrarParticao(
  pastaParticoes: string,
  de: string,
  para: string,
  movidas: Array<{ de: string; para: string }>,
  falhas: string[],
): void {
  const origem = path.join(pastaParticoes, de)
  const destino = path.join(pastaParticoes, para)
  if (!fs.existsSync(origem) || fs.existsSync(destino)) return
  try {
    fs.renameSync(origem, destino)
    movidas.push({ de, para })
  } catch (erro) {
    falhas.push('Particao ' + de + ': ' + String(erro))
  }
}

export function migrarDadosPiw(pastaDados: string): ResultadoMigracaoPiw {
  const resultado: ResultadoMigracaoPiw = {
    migrado: false,
    contas: 0,
    particoes: 0,
    falhas: [],
    backup: '',
  }
  if (!pastaDados) return { ...resultado, motivo: 'sem-pasta' }
  if (!fs.existsSync(pastaDados)) return { ...resultado, motivo: 'sem-pasta' }

  const arquivoEstado = path.join(pastaDados, 'estado.json')
  if (fs.existsSync(arquivoEstado)) return { ...resultado, motivo: 'ja-migrado' }

  const arquivoContas = path.join(pastaDados, 'accounts.json')
  if (!fs.existsSync(arquivoContas)) return { ...resultado, motivo: 'sem-contas-antigas' }

  let antigo: Record<string, unknown>
  try {
    const bruto = JSON.parse(fs.readFileSync(arquivoContas, 'utf8')) as unknown
    if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) {
      return { ...resultado, erro: 'accounts.json antigo invalido.' }
    }
    antigo = bruto as Record<string, unknown>
  } catch (erro) {
    return { ...resultado, erro: 'Nao consegui ler accounts.json: ' + String(erro) }
  }

  const listaAntiga = Array.isArray(antigo.accounts) ? antigo.accounts : []
  const contas: ContaMigrada[] = []
  for (const item of listaAntiga) {
    if (!item || typeof item !== 'object') continue
    const a = item as ContaAntiga
    if (!idValido(a.id)) continue
    if (contas.some((c) => c.id === a.id)) continue
    const zoom = Number(a.zoom)
    const lives: Array<{ platform: 'twitch' | 'kick'; login: string }> = []
    if (Array.isArray(a.lives)) {
      for (const bruta of a.lives) {
        const ref = normalizarLiveRef(bruta)
        if (!ref) continue
        if (lives.some((l) => l.platform === ref.platform && l.login === ref.login)) continue
        lives.push(ref)
        if (lives.length >= 5) break
      }
    }
    contas.push({
      id: a.id,
      jogoId: 'pokeidle-world',
      rotulo: texto(a.label, 'Conta', 40),
      nomeAuto: a.autoName !== false,
      rodando: a.running !== false,
      mudo: Boolean(a.muted),
      zoom: Number.isFinite(zoom) ? Math.max(0.5, Math.min(2, zoom)) : 1,
      sessao: 'persist:idle-multi-' + a.id,
      twitchOn: false,
      twitchCanal: '',
      twitchLogin: null,
      twitchLives: [],
      worldLives: lives,
      worldLivesOn: Boolean(a.livesOn),
    })
    if (contas.length >= 4) break
  }
  if (!contas.length) return { ...resultado, motivo: 'sem-contas-validas' }

  // Backup do arquivo antigo antes de gravar o estado novo.
  const pastaMigracao = path.join(pastaDados, 'migracao-piw')
  const backup = path.join(pastaMigracao, 'accounts.json')
  try {
    fs.mkdirSync(pastaMigracao, { recursive: true })
    if (!fs.existsSync(backup)) fs.copyFileSync(arquivoContas, backup)
    resultado.backup = backup
  } catch (erro) {
    return { ...resultado, erro: 'Nao consegui salvar o backup: ' + String(erro) }
  }

  const pastaParticoes = path.join(pastaDados, 'Partitions')
  const movidas: Array<{ de: string; para: string }> = []
  if (fs.existsSync(pastaParticoes)) {
    let nomes: string[] = []
    try {
      nomes = fs.readdirSync(pastaParticoes)
    } catch (erro) {
      resultado.falhas.push('Partitions: ' + String(erro))
    }
    for (const conta of contas) {
      migrarParticao(
        pastaParticoes,
        'poke-account-' + conta.id,
        'idle-multi-' + conta.id,
        movidas,
        resultado.falhas,
      )
      // old: Parts/poke-live-<id>-<plataforma> -> new: idle-multi-live-<id>-<plataforma>
      const prefixo = 'poke-live-' + conta.id + '-'
      for (const nome of nomes) {
        if (!nome.startsWith(prefixo)) continue
        const plataforma = nome.slice(prefixo.length)
        if (plataforma !== 'twitch' && plataforma !== 'kick') continue
        migrarParticao(
          pastaParticoes,
          nome,
          'idle-multi-live-' + conta.id + '-' + plataforma,
          movidas,
          resultado.falhas,
        )
      }
    }
  }
  resultado.particoes = movidas.length

  const ids = new Set(contas.map((c) => c.id))
  const mainAntigo = typeof antigo.mainId === 'string' ? antigo.mainId : ''

  const novoEstado = {
    contas,
    huds: {},
    layout: layoutNovo(antigo.layout),
    layoutLives: 'mosaico',
    painelPos: painelNovo(antigo.sidebarPosition),
    compacto: antigo.compact === true,
    menuMinimizado: false,
    ativoId: contas[0].id,
    jogoSelecionado: 'pokeidle-world',
    alertas: alertasNovos(antigo.alerts),
    manterAtivo: true,
    twitchCanais: {},
    autoLives: antigo.autoBonus === true,
    mainId: null,
    mainWorldId: ids.has(mainAntigo) ? mainAntigo : null,
    janela: { maximizada: true },
  }

  try {
    const temporario = arquivoEstado + '.tmp'
    fs.writeFileSync(temporario, JSON.stringify(novoEstado, null, 2), 'utf8')
    fs.renameSync(temporario, arquivoEstado)
  } catch (erro) {
    return { ...resultado, erro: 'Nao consegui gravar estado.json: ' + String(erro) }
  }

  resultado.migrado = true
  resultado.contas = contas.length
  try {
    const manifesto = {
      versao: 1,
      criadoEm: new Date().toISOString(),
      origem: 'accounts.json',
      backup: resultado.backup,
      contas: contas.length,
      particoesRenomeadas: movidas,
      falhas: resultado.falhas,
    }
    fs.writeFileSync(
      path.join(pastaDados, 'migracao-piw.json'),
      JSON.stringify(manifesto, null, 2),
      'utf8',
    )
  } catch {
    // O estado e as particoes ja estao migrados; o manifesto e so registro.
  }
  return resultado
}

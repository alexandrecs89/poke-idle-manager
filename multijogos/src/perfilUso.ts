import { app, net } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { CONTAR_URL_PADRAO, montarPerfil } from './telemetria'
import type { EstadoSalvo } from './tipos'

// Funil e perfil de uso (anonimo).
// So envia quando o app esta empacotado. PIM_TELEMETRIA=0 desliga e =1 liga
// em testes locais. Sem IP, sem id de usuario, sem nome de conta.
interface UsoLocal {
  instalado?: boolean
  ultimoUso?: string
  ultimoPerfil?: string
}

interface PerfilExtra {
  tema?: string
  idioma?: string
  minimizados?: number
}

export interface DepsPerfilUso {
  estadoAtual: () => EstadoSalvo
  apoioAtivo: () => boolean
}

export interface PerfilUso {
  telemetriaPermitida: () => boolean
  enviarContagem: (
    tipo: 'instalacao' | 'uso' | 'parceiro' | 'metrica',
    id: string,
    dados?: Record<string, string>,
  ) => Promise<boolean>
  contarFunil: () => void
  enviarPerfilUso: () => Promise<void>
  definirExtra: (dados: unknown) => void
}

const ARQUIVO_USO = 'uso.json'

export function criarPerfilUso(deps: DepsPerfilUso): PerfilUso {
  let perfilExtra: PerfilExtra = {}
  let perfilEnviando = false

  function telemetriaPermitida(): boolean {
    if (process.env.PIM_TELEMETRIA === '0') return false
    if (process.env.PIM_TELEMETRIA === '1') return true
    return app.isPackaged
  }

  function arquivoUso(): string {
    return path.join(app.getPath('userData'), ARQUIVO_USO)
  }

  function lerUsoLocal(): UsoLocal {
    try {
      const lido = JSON.parse(fs.readFileSync(arquivoUso(), 'utf8')) as UsoLocal
      return lido && typeof lido === 'object' ? lido : {}
    } catch {
      return {}
    }
  }

  function salvarUsoLocal(dados: UsoLocal): void {
    try {
      fs.writeFileSync(arquivoUso(), JSON.stringify(dados), 'utf8')
    } catch {
      // sem gravacao: tenta de novo na proxima abertura
    }
  }

  async function enviarContagem(
    tipo: 'instalacao' | 'uso' | 'parceiro' | 'metrica',
    id: string,
    dados?: Record<string, string>,
  ): Promise<boolean> {
    if (!telemetriaPermitida()) return false
    const url = process.env.PIM_CONTAR_URL || CONTAR_URL_PADRAO
    const corpo: Record<string, unknown> = { tipo, id, origem: 'app' }
    if (dados) corpo.dados = dados
    try {
      const resposta = await net.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(6000),
      })
      return resposta.ok
    } catch {
      return false
    }
  }

  // Conta a primeira abertura e um dia de uso, uma vez por dia local.
  function contarFunil(): void {
    if (!telemetriaPermitida()) return
    const hoje = new Date().toISOString().slice(0, 10)
    const uso = lerUsoLocal()
    if (!uso.instalado) {
      uso.instalado = true
      uso.ultimoUso = hoje
      salvarUsoLocal(uso)
      void enviarContagem('instalacao', 'app')
    } else if (uso.ultimoUso !== hoje) {
      uso.ultimoUso = hoje
      salvarUsoLocal(uso)
      void enviarContagem('uso', 'app')
    }
  }

  // Envia um retrato anonimo por dia: versao, sistema, idioma, tema e ajustes.
  async function enviarPerfilUso(): Promise<void> {
    if (!telemetriaPermitida() || perfilEnviando) return
    const hoje = new Date().toISOString().slice(0, 10)
    const uso = lerUsoLocal()
    if (uso.ultimoPerfil === hoje) return
    perfilEnviando = true
    const estado = deps.estadoAtual()
    const perfil = montarPerfil({
      versao: app.getVersion(),
      so: process.platform,
      arquitetura: process.arch,
      idioma: perfilExtra.idioma || app.getLocale(),
      tema: perfilExtra.tema,
      contasIo: estado.contas.filter((conta) => conta.jogoId === 'pokeidle-io').length,
      contasWorld: estado.contas.filter((conta) => conta.jogoId === 'pokeidle-world').length,
      layout: estado.layout,
      layoutLives: estado.layoutLives,
      painel: estado.painelPos,
      compacto: estado.compacto,
      autoLives: estado.autoLives,
      alertas: estado.alertas,
      apoio: deps.apoioAtivo(),
      minimizados: perfilExtra.minimizados,
    })
    const ok = await enviarContagem('metrica', 'app', perfil)
    perfilEnviando = false
    if (ok) {
      uso.ultimoPerfil = hoje
      salvarUsoLocal(uso)
    }
  }

  function definirExtra(dados: unknown): void {
    if (!dados || typeof dados !== 'object') return
    const d = dados as Record<string, unknown>
    if (typeof d.tema === 'string') perfilExtra.tema = d.tema.slice(0, 30)
    if (typeof d.idioma === 'string') perfilExtra.idioma = d.idioma.slice(0, 10)
    if (typeof d.minimizados === 'number' && Number.isFinite(d.minimizados)) {
      perfilExtra.minimizados = d.minimizados
    }
  }

  return { telemetriaPermitida, enviarContagem, contarFunil, enviarPerfilUso, definirExtra }
}

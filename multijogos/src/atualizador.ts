import { app, net } from 'electron'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { spawn } from 'node:child_process'
import { EDICAO } from './edicao'
import { conferirInstaladorBaixado, normalizarInfoAtualizacao, urlDeAtualizacaoPermitida } from './atualizacao'
import { sairApp } from './janela'
import { S } from './runtime'

// ---------- auto-update: verificar, baixar em background e reiniciar ----------

const TAMANHO_MINIMO_INSTALADOR = 20_000_000

type FaseAtualizacao = 'ociosa' | 'disponivel' | 'baixando' | 'pronto' | 'erro' | 'instalando'

interface EstadoAtualizacaoApp {
  fase: FaseAtualizacao
  versao: string
  percentual: number
  erro: string
}

let atualizacaoApp: EstadoAtualizacaoApp = {
  fase: 'ociosa',
  versao: '',
  percentual: 0,
  erro: '',
}
let atualizacaoUrlInstalador = ''
let atualizacaoSha256 = ''
export let atualizacaoArquivo = ''
let atualizacaoDownload: Promise<{ ok: boolean; erro?: string }> | null = null

export function estadoPublicoAtualizacao(): EstadoAtualizacaoApp {
  return { ...atualizacaoApp }
}

function publicarAtualizacao(): void {
  if (S.win && !S.win.isDestroyed()) {
    S.win.webContents.send('atualizacao:estado', estadoPublicoAtualizacao())
  }
}

function urlAtualizacaoPermitida(url: string): boolean {
  return urlDeAtualizacaoPermitida(url, Boolean(process.env.PIM_UPDATE_URL))
}

export async function verificarAtualizacao(): Promise<Record<string, unknown>> {
  if (
    atualizacaoApp.fase === 'baixando' ||
    atualizacaoApp.fase === 'instalando' ||
    atualizacaoApp.fase === 'pronto'
  ) {
    return { ok: true, disponivel: true, versao: atualizacaoApp.versao }
  }
  const url = process.env.PIM_UPDATE_URL || EDICAO.atualizacaoUrl
  if (!urlAtualizacaoPermitida(url)) {
    return { ok: false, erro: 'Endereco de atualizacao invalido.' }
  }
  try {
    const resposta = await net.fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: { 'cache-control': 'no-cache' },
    })
    if (!resposta.ok) return { ok: false, erro: 'HTTP ' + resposta.status }
    const bruto = (await resposta.json()) as unknown
    const info = normalizarInfoAtualizacao(bruto, app.getVersion())
    if (info.erro) return { ok: false, erro: info.erro }
    if (!info.disponivel) {
      atualizacaoApp = { fase: 'ociosa', versao: '', percentual: 0, erro: '' }
      atualizacaoUrlInstalador = ''
      atualizacaoSha256 = ''
      atualizacaoArquivo = ''
      publicarAtualizacao()
      return { ok: true, disponivel: false, versao: info.versao }
    }
    if (!urlAtualizacaoPermitida(info.url)) {
      return { ok: false, erro: 'Endereco de download da atualizacao invalido.' }
    }
    atualizacaoUrlInstalador = info.url
    atualizacaoSha256 = info.sha256
    atualizacaoArquivo = ''
    atualizacaoApp = { fase: 'disponivel', versao: info.versao, percentual: 0, erro: '' }
    publicarAtualizacao()
    return { ok: true, disponivel: true, versao: info.versao }
  } catch (erro) {
    return { ok: false, erro: String((erro as Error)?.message || erro) }
  }
}

// Baixa em background e guarda o instalador em %TEMP%. Eventos de progresso
// mantem o botao atualizado sem travar a janela.
export function baixarAtualizacao(): Promise<{ ok: boolean; erro?: string }> {
  if (atualizacaoDownload) return atualizacaoDownload
  if (atualizacaoApp.fase === 'pronto' && atualizacaoArquivo && fs.existsSync(atualizacaoArquivo)) {
    return Promise.resolve({ ok: true })
  }
  if (
    (atualizacaoApp.fase !== 'disponivel' && atualizacaoApp.fase !== 'erro') ||
    !atualizacaoUrlInstalador
  ) {
    return Promise.resolve({ ok: false, erro: 'Nenhuma atualizacao disponivel.' })
  }
  const url = atualizacaoUrlInstalador
  if (!urlAtualizacaoPermitida(url)) {
    return Promise.resolve({ ok: false, erro: 'Endereco de download da atualizacao invalido.' })
  }
  const versao = atualizacaoApp.versao || 'nova'
  const versaoSegura = versao.replace(/[^0-9A-Za-z.-]/g, '') || 'nova'
  const destino = path.join(
    app.getPath('temp'),
    EDICAO.artefato + '-Setup-' + versaoSegura + '.exe',
  )
  const parcial = destino + '.parcial'
  atualizacaoApp = { ...atualizacaoApp, fase: 'baixando', percentual: 0, erro: '' }
  publicarAtualizacao()
  atualizacaoDownload = (async () => {
    try {
      const resposta = await net.fetch(url, { signal: AbortSignal.timeout(30 * 60_000) })
      if (!resposta.ok || !resposta.body) throw new Error('HTTP ' + resposta.status)
      const total = Number(resposta.headers.get('content-length') || 0)
      const leitor = resposta.body.getReader()
      const arquivo = await fs.promises.open(parcial, 'w')
      let recebido = 0
      let ultimoAviso = 0
      try {
        for (;;) {
          const { done, value } = await leitor.read()
          if (done) break
          if (!value || !value.length) continue
          await arquivo.write(value)
          recebido += value.length
          const agora = Date.now()
          if (agora - ultimoAviso >= 250) {
            ultimoAviso = agora
            const percentual = total > 0 ? Math.min(99, Math.round((recebido / total) * 100)) : 0
            atualizacaoApp = { ...atualizacaoApp, percentual }
            publicarAtualizacao()
          }
        }
      } finally {
        await arquivo.close()
      }
      // Confere tamanho e SHA-256 antes de aceitar o instalador.
      const conferencia = await conferirInstaladorBaixado(
        parcial,
        atualizacaoSha256,
        TAMANHO_MINIMO_INSTALADOR,
      )
      if (!conferencia.ok) throw new Error(conferencia.erro || 'Falha ao conferir a atualizacao.')
      try {
        fs.rmSync(destino, { force: true })
      } catch {
        // Se nao der para apagar o antigo, o rename abaixo informa o erro.
      }
      fs.renameSync(parcial, destino)
      atualizacaoArquivo = destino
      atualizacaoApp = { ...atualizacaoApp, fase: 'pronto', percentual: 100, erro: '' }
      publicarAtualizacao()
      return { ok: true }
    } catch (erro) {
      try {
        fs.rmSync(parcial, { force: true })
      } catch {
        // Sem arquivo parcial para limpar.
      }
      const mensagem = String((erro as Error)?.message || erro)
      atualizacaoApp = { ...atualizacaoApp, fase: 'erro', erro: mensagem }
      publicarAtualizacao()
      return { ok: false, erro: mensagem }
    } finally {
      atualizacaoDownload = null
    }
  })()
  return atualizacaoDownload
}

export function instalarAtualizacao(): { ok: boolean; erro?: string } {
  if (atualizacaoApp.fase === 'instalando') return { ok: true }
  if (
    atualizacaoApp.fase !== 'pronto' ||
    !atualizacaoArquivo ||
    !fs.existsSync(atualizacaoArquivo)
  ) {
    return { ok: false, erro: 'A atualizacao ainda nao foi baixada.' }
  }
  try {
    // --force-run faz o instalador silencioso abrir o app novo no fim.
    const filho = spawn(atualizacaoArquivo, ['/S', '--force-run'], {
      detached: true,
      stdio: 'ignore',
    })
    filho.unref()
    atualizacaoApp = { ...atualizacaoApp, fase: 'instalando' }
    publicarAtualizacao()
    setTimeout(() => {
      void sairApp()
    }, 2000)
    return { ok: true }
  } catch (erro) {
    return { ok: false, erro: String((erro as Error)?.message || erro) }
  }
}



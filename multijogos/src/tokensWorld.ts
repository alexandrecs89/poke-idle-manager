import * as fs from 'node:fs'
import * as path from 'node:path'
import { tokensUtilizaveis } from './jogos/pokeidle-world/sessao'
import type { Conta, Runtime } from './tipos'

// Copia da sessao do Poke Idle World entre reinicios.
// O jogo guarda o login em sessionStorage, so na memoria da pagina. O app
// guarda uma copia do token e devolve na carga, como o app antigo fazia.
export const TOKENS_KEY = 'pokeweb:tokens'

export interface DepsTokensWorld {
  userDataDir: () => string
  contas: () => Conta[]
  contaPorId: (id: string) => Conta | undefined
  runtimeDe: (id: string) => Runtime | undefined
  urlDoJogo: (conta: Conta) => string | null
}

export interface TokensWorld {
  arquivoTokens: (contaId: string) => string | null
  apagarTokens: (contaId: string) => void
  limparTokensOrfaos: () => void
  salvarTokens: (conta: Conta, wc: Electron.WebContents) => Promise<void>
  pararRestauracao: (rt: Runtime) => void
  restaurarTokens: (conta: Conta, wc: Electron.WebContents) => Promise<void>
  salvarTokensDeTodas: () => void
}

export function criarTokensWorld(deps: DepsTokensWorld): TokensWorld {
  function idContaValido(id: string): boolean {
    return /^[A-Za-z0-9_-]{1,40}$/.test(id)
  }

  function pastaTokens(): string {
    return path.join(deps.userDataDir(), 'sessions')
  }

  // Cada conta tem o proprio arquivo: sessions/<id>.json. O token nunca e
  // compartilhado entre contas, nem entra no estado, no backup ou em logs.
  function arquivoTokens(contaId: string): string | null {
    if (!idContaValido(contaId)) return null
    return path.join(pastaTokens(), contaId + '.json')
  }

  function apagarTokens(contaId: string): void {
    const arquivo = arquivoTokens(contaId)
    if (!arquivo) return
    try {
      fs.unlinkSync(arquivo)
    } catch {
      // O arquivo pode nao existir.
    }
  }

  // Apaga copias de contas que ja sairam do estado (removidas ou trocadas por backup).
  function limparTokensOrfaos(): void {
    const donos = new Set(
      deps
        .contas()
        .filter((c) => c.jogoId === 'pokeidle-world')
        .map((c) => c.id + '.json'),
    )
    let nomes: string[] = []
    try {
      nomes = fs.readdirSync(pastaTokens())
    } catch {
      return
    }
    for (const nome of nomes) {
      if (!nome.endsWith('.json') || donos.has(nome)) continue
      try {
        fs.unlinkSync(path.join(pastaTokens(), nome))
      } catch {
        // Se nao der para apagar agora, fica para a proxima limpeza.
      }
    }
  }

  async function salvarTokens(conta: Conta, wc: Electron.WebContents): Promise<void> {
    if (conta.jogoId !== 'pokeidle-world' || !idContaValido(conta.id)) return
    if (wc.isDestroyed()) return
    let bruto = ''
    try {
      bruto = String(await wc.executeJavaScript(`sessionStorage.getItem('${TOKENS_KEY}') || ''`))
    } catch {
      return
    }
    if (bruto.length < 20) return
    // A conta pode ter sido removida durante a leitura do sessionStorage.
    if (!deps.contaPorId(conta.id)) return
    // Sessao vencida nao e guardada: so faria o jogo preso no erro de sessao.
    if (!tokensUtilizaveis(bruto)) {
      apagarTokens(conta.id)
      return
    }
    const rt = deps.runtimeDe(conta.id)
    if (rt) pararRestauracao(rt)
    try {
      const arquivo = arquivoTokens(conta.id)
      if (!arquivo) return
      if (fs.existsSync(arquivo) && fs.readFileSync(arquivo, 'utf8') === bruto) return
      fs.mkdirSync(path.dirname(arquivo), { recursive: true })
      fs.writeFileSync(arquivo, bruto, 'utf8')
    } catch {
      // Sem a copia, a conta so precisa de login de novo depois do reinicio.
    }
  }

  function pararRestauracao(rt: Runtime): void {
    rt.restaurando = false
    if (rt.restauracaoTimer) {
      clearTimeout(rt.restauracaoTimer)
      rt.restauracaoTimer = null
    }
  }

  async function restaurarTokens(conta: Conta, wc: Electron.WebContents): Promise<void> {
    if (conta.jogoId !== 'pokeidle-world' || !deps.contaPorId(conta.id)) return
    const rt = deps.runtimeDe(conta.id)
    if (!rt || wc.isDestroyed()) return
    let atual = ''
    try {
      atual = String(await wc.executeJavaScript(`sessionStorage.getItem('${TOKENS_KEY}') || ''`))
    } catch {
      return
    }
    // Esta carga veio de uma restauracao. Se o jogo apagou os tokens, a
    // sessao nao valeu: descarta a copia para nao restaurar de novo.
    if (rt.restaurando) {
      if (atual.length < 20) apagarTokens(conta.id)
      pararRestauracao(rt)
      return
    }
    if (atual.length >= 20) return
    if (!deps.contaPorId(conta.id)) return
    let salvo = ''
    const arquivo = arquivoTokens(conta.id)
    if (!arquivo) return
    try {
      salvo = fs.readFileSync(arquivo, 'utf8')
    } catch {
      return
    }
    if (salvo.length < 20) return
    // Tokens vencidos nao voltam para o jogo: apaga e deixa a tela de login.
    if (!tokensUtilizaveis(salvo)) {
      apagarTokens(conta.id)
      return
    }
    rt.restaurando = true
    // Se a carga nao terminar em 10 s, libera para tentar de novo depois.
    rt.restauracaoTimer = setTimeout(() => {
      rt.restauracaoTimer = null
      rt.restaurando = false
    }, 10000)
    try {
      await wc.executeJavaScript(`sessionStorage.setItem('${TOKENS_KEY}', ${JSON.stringify(salvo)})`)
      const url = deps.urlDoJogo(conta)
      if (url) void wc.loadURL(url)
    } catch {
      pararRestauracao(rt)
    }
  }

  function salvarTokensDeTodas(): void {
    for (const conta of deps.contas()) {
      if (conta.jogoId !== 'pokeidle-world' || !conta.rodando) continue
      const rt = deps.runtimeDe(conta.id)
      if (!rt || rt.view.webContents.isDestroyed()) continue
      void salvarTokens(conta, rt.view.webContents)
    }
  }

  return {
    arquivoTokens,
    apagarTokens,
    limparTokensOrfaos,
    salvarTokens,
    pararRestauracao,
    restaurarTokens,
    salvarTokensDeTodas,
  }
}

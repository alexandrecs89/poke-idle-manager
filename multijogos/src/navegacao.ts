// Regras de seguranca das views dos jogos: bloqueia janelas novas, permissoes
// e navegacao para fora dos dominios do jogo. Sem Electron no teste: recebe os
// objetos pelo tipo.
import type { Event, Session, WebContents } from 'electron'

// about:blank e about:srcdoc sao usados na criacao da view; o resto precisa
// pertencer ao jogo.
export function navegacaoPermitida(url: string, corresponde: (url: string) => boolean): boolean {
  const alvo = String(url || '')
  if (!alvo) return false
  if (/^about:(blank|srcdoc)$/i.test(alvo)) return true
  return corresponde(alvo)
}

// Endereco do popup do botao "Entrar com Google" (Google Identity Services).
export function ehLoginGoogle(url: string): boolean {
  try {
    const alvo = new URL(String(url || ''))
    if (alvo.protocol !== 'https:') return false
    return alvo.hostname.toLowerCase() === 'accounts.google.com'
  } catch {
    return false
  }
}

export interface OpcoesBloqueio {
  // Permite o popup do login com Google nas contas do Poke Idle World.
  loginGoogle?: boolean
}

export function bloquearViewDoJogo(
  wc: Pick<WebContents, 'setWindowOpenHandler' | 'on'>,
  ses: Pick<Session, 'setPermissionRequestHandler' | 'setPermissionCheckHandler'>,
  corresponde: (url: string) => boolean,
  opcoes: OpcoesBloqueio = {},
): void {
  wc.setWindowOpenHandler((detalhes) => {
    if (opcoes.loginGoogle && ehLoginGoogle(detalhes?.url || '')) {
      return { action: 'allow' }
    }
    return { action: 'deny' }
  })
  const bloquear = (evento: Event, url: string): void => {
    if (navegacaoPermitida(url, corresponde)) return
    evento.preventDefault()
  }
  wc.on('will-navigate', bloquear)
  wc.on('will-redirect', bloquear)
  ses.setPermissionRequestHandler((_wc, _permissao, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
}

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

export function bloquearViewDoJogo(
  wc: Pick<WebContents, 'setWindowOpenHandler' | 'on'>,
  ses: Pick<Session, 'setPermissionRequestHandler' | 'setPermissionCheckHandler'>,
  corresponde: (url: string) => boolean,
): void {
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  const bloquear = (evento: Event, url: string): void => {
    if (navegacaoPermitida(url, corresponde)) return
    evento.preventDefault()
  }
  wc.on('will-navigate', bloquear)
  wc.on('will-redirect', bloquear)
  ses.setPermissionRequestHandler((_wc, _permissao, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
}

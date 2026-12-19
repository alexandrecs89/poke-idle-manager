// Preload dos views das contas. No layout Destaque, as contas reduzidas na
// lateral trocam para o destaque ao receber um clique. O jogo nao recebe o
// clique enquanto a conta esta reduzida.
import { ipcRenderer } from 'electron'

{
  let reduzida = false
  let engolir = false

  const bloquear = (evento: Event): void => {
    evento.preventDefault()
    evento.stopImmediatePropagation()
  }

  ipcRenderer.on('conta:reduzida', (_evento, valor) => {
    reduzida = valor === true
  })

  window.addEventListener(
    'pointerdown',
    (evento) => {
      if (!reduzida) {
        engolir = false
        return
      }
      bloquear(evento)
      engolir = true
      ipcRenderer.send('conta:clique-reduzida')
    },
    true,
  )

  for (const tipo of ['mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu']) {
    window.addEventListener(
      tipo,
      (evento) => {
        if (!reduzida && !engolir) return
        bloquear(evento)
        if (tipo === 'click' || tipo === 'auxclick' || tipo === 'contextmenu') engolir = false
      },
      true,
    )
  }
}

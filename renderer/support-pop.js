/* Caixa do "Saiba mais" do apoio: recebe o tema do app e avisa o mouse. */
(() => {
  const params = new URLSearchParams(location.search)
  const tema = params.get('tema') || 'claro'
  const cor = params.get('cor') || 'tijolo'
  document.documentElement.dataset.tema = tema
  document.documentElement.dataset.cor = cor

  const CORES = {
    azul: { claro: '#1f5f99', escuro: '#6cb6ff' },
    verde: { claro: '#1d7a52', escuro: '#63d19b' },
    roxo: { claro: '#6b3fa0', escuro: '#b58cff' },
    laranja: { claro: '#c25e00', escuro: '#f0a04b' },
  }
  if (CORES[cor]) {
    const hex = CORES[cor][tema === 'escuro' ? 'escuro' : 'claro']
    document.documentElement.style.setProperty('--tijolo', hex)
    document.documentElement.style.setProperty('--accent', hex)
  }

  const api = window.api
  const avisar = (inside) => {
    if (api && typeof api.supportPopHover === 'function') api.supportPopHover(inside)
  }
  document.documentElement.addEventListener('mouseenter', () => avisar(true))
  document.documentElement.addEventListener('mouseleave', () => avisar(false))

  const fechar = () => {
    if (api && typeof api.supportPopup === 'function') {
      api.supportPopup({ open: false, force: true })
    }
    avisar(false)
  }

  for (const link of document.querySelectorAll('a[data-external]')) {
    link.addEventListener('click', (event) => {
      event.preventDefault()
      if (api && typeof api.openExternal === 'function') api.openExternal(link.dataset.external)
      fechar()
    })
  }

  // Esc com o foco dentro do popup fecha como o Esc na janela principal.
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') fechar()
  })
})()

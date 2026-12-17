import { contextBridge, ipcRenderer } from 'electron'

const api = {
  getState: () => ipcRenderer.invoke('state:get'),
  addAccount: () => ipcRenderer.invoke('account:add'),
  removeAccount: (id: string) => ipcRenderer.invoke('account:remove', id),
  moveAccount: (id: string, beforeId: string | null) => ipcRenderer.invoke('account:move', { id, beforeId }),
  updateAccount: (id: string, patch: Record<string, unknown>) =>
    ipcRenderer.invoke('account:update', { id, patch }),
  reload: (id: string) => ipcRenderer.invoke('account:reload', id),
  reloadAll: () => ipcRenderer.invoke('account:reload-all'),
  clearSession: (id: string) => ipcRenderer.invoke('account:clear-session', id),
  focus: (id: string) => ipcRenderer.invoke('account:focus', id),
  setLayout: (mode: string) => ipcRenderer.invoke('layout:set', mode),
  setSidebarPosition: (value: string) => ipcRenderer.invoke('sidebar:position', value),
  setCompact: (on: boolean) => ipcRenderer.invoke('sidebar:compact', on),
  setAlerts: (patch: Record<string, unknown>) => ipcRenderer.invoke('alerts:set', patch),
  setStage: (rect: { x: number; y: number; width: number; height: number }) =>
    ipcRenderer.send('stage:set', rect),
  setOverlay: (open: boolean) => ipcRenderer.invoke('stage:overlay', open),
  supportPopup: (payload: {
    open?: boolean
    force?: boolean
    pinned?: boolean
    rect?: { x: number; y: number; width: number; height: number }
    tema?: string
    cor?: string
  }) => ipcRenderer.invoke('support:popup', payload),
  supportPopHover: (inside: boolean) => ipcRenderer.send('support:popup-hover', inside),
  onSupportPopupClosed: (callback: () => void) =>
    ipcRenderer.on('support:popup-closed', () => callback()),
  setKeepAwake: (on: boolean) => ipcRenderer.invoke('app:keepawake', on),
  setLives: (id: string, lives: unknown[], on: boolean) =>
    ipcRenderer.invoke('lives:set', { id, lives, on }),
  livePartners: (id: string) => ipcRenderer.invoke('lives:partners', id),
  liveLogin: (id: string, platform: string) => ipcRenderer.invoke('lives:login', { id, platform }),
  setMosaic: (open: boolean) => ipcRenderer.invoke('lives:mosaic', open),
  refreshLive: (id: string) => ipcRenderer.invoke('lives:refresh', id),
  diagnose: (id: string) => ipcRenderer.invoke('account:diagnose', id),
  openDataFolder: () => ipcRenderer.invoke('app:open-data-folder'),
  openExternal: (url: string) => ipcRenderer.invoke('app:open-external', url),
  reportar: (texto: string, detalhes: string) => ipcRenderer.invoke('app:relatar', { texto, detalhes }),
  enviarRelato: (payload: { texto: string; detalhes: string }) =>
    ipcRenderer.invoke('app:enviar-relato', payload),
  setAutoBonus: (on: boolean) => ipcRenderer.invoke('lives:auto', on),
  setMainAccount: (id: string) => ipcRenderer.invoke('lives:main', id),
  mellowtelStatus: () => ipcRenderer.invoke('mellowtel:status'),
  toggleSupport: () => ipcRenderer.invoke('mellowtel:toggleSupport'),
  exportConfig: () => ipcRenderer.invoke('app:export-config'),
  importConfig: () => ipcRenderer.invoke('app:import-config'),
  checkUpdate: () => ipcRenderer.invoke('app:check-update'),
  downloadUpdate: (url: string, version: string) =>
    ipcRenderer.invoke('app:download-update', { url, version }),
  installUpdate: (file: string) => ipcRenderer.invoke('app:install-update', file),
  exportHistory: () => ipcRenderer.invoke('stats:export'),
  contaRegistrar: (payload: { email: string; senha: string; nome?: string; skin?: string; tema?: string }) =>
    ipcRenderer.invoke('conta:registrar', payload),
  contaEntrar: (payload: { email: string; senha: string }) => ipcRenderer.invoke('conta:entrar', payload),
  contaEstado: () => ipcRenderer.invoke('conta:estado'),
  contaAtualizar: (patch: { skin?: string; tema?: string; idioma?: string; cor?: string }) =>
    ipcRenderer.invoke('conta:atualizar', patch),
  contaReenviarVerificacao: () => ipcRenderer.invoke('conta:reenviar-verificacao'),
  contaPedirReset: (email: string) => ipcRenderer.invoke('conta:pedir-reset', { email }),
  contaRedefinir: (payload: { email: string; codigo: string; senha: string }) =>
    ipcRenderer.invoke('conta:redefinir', payload),
  contaFecharOutras: () => ipcRenderer.invoke('conta:fechar-outras'),
  contaSair: () => ipcRenderer.invoke('conta:sair'),
  contaApagar: () => ipcRenderer.invoke('conta:apagar'),
  contar: (tipo: string, id: string) => ipcRenderer.invoke('app:contar', { tipo, id }),
  statsHistory: (id: string) => ipcRenderer.invoke('stats:history', id),
  getMetrics: () => ipcRenderer.invoke('app:metrics'),
  quit: () => ipcRenderer.invoke('app:quit'),
  onState: (callback: (state: unknown) => void) =>
    ipcRenderer.on('accounts:state', (_event, state) => callback(state)),
  onStats: (callback: (stats: unknown) => void) =>
    ipcRenderer.on('accounts:stats', (_event, stats) => callback(stats)),
  onLog: (callback: (message: string) => void) =>
    ipcRenderer.on('app:log', (_event, message) => callback(message)),
  onUpdateProgress: (callback: (info: unknown) => void) =>
    ipcRenderer.on('update:progress', (_event, info) => callback(info)),
}

contextBridge.exposeInMainWorld('api', api)

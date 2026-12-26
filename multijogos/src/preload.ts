import { contextBridge, ipcRenderer } from 'electron'

const api = {
  getEstado: () => ipcRenderer.invoke('estado:get'),
  addConta: (jogoId: string) => ipcRenderer.invoke('conta:add', jogoId),
  removeConta: (id: string) => ipcRenderer.invoke('conta:remove', id),
  updateConta: (id: string, patch: Record<string, unknown>) =>
    ipcRenderer.invoke('conta:update', { id, patch }),
  moverConta: (id: string, direcao: number) =>
    ipcRenderer.invoke('conta:mover', { id, direcao }),
  focarConta: (id: string) => ipcRenderer.invoke('conta:focus', id),
  recarregarConta: (id: string) => ipcRenderer.invoke('conta:reload', id),
  recarregarTudo: () => ipcRenderer.invoke('conta:reload-all'),
  limparSessao: (id: string) => ipcRenderer.invoke('conta:clear-session', id),
  relogarConta: (id: string) => ipcRenderer.invoke('conta:relogin', id),
  selecionarJogo: (id: string) => ipcRenderer.invoke('jogo:selecionar', id),
  setLayout: (modo: string) => ipcRenderer.invoke('layout:set', modo),
  setPainelPos: (modo: string) => ipcRenderer.invoke('painel:set', modo),
  setCompacto: (on: boolean) => ipcRenderer.invoke('app:compacto', on),
  setAlertas: (patch: Record<string, unknown>) => ipcRenderer.invoke('alertas:set', patch),
  setMenuMinimizado: (on: boolean) => ipcRenderer.invoke('app:menu-minimizado', on),
  setManterAtivo: (on: boolean) => ipcRenderer.invoke('app:manter-ativo', on),
  setTwitch: (id: string, patch: { on?: boolean; canal?: string }) =>
    ipcRenderer.invoke('twitch:set', { id, ...patch }),
  loginTwitch: (id: string) => ipcRenderer.invoke('twitch:login', id),
  setAutoLives: (on: boolean) => ipcRenderer.invoke('auto-lives:set', on),
  setLivesMaximo: (valor: number) => ipcRenderer.invoke('lives-maximo:set', valor),
  setMemoriaGpuLimite: (valor: number) => ipcRenderer.invoke('memoria-gpu:set', valor),
  setMemoriaContaLimite: (valor: number) => ipcRenderer.invoke('memoria-conta:set', valor),
  setAbrirComWindows: (on: boolean) => ipcRenderer.invoke('app:abrir-com-windows', on),
  setModoTransmissao: (on: boolean) => ipcRenderer.invoke('app:modo-transmissao', on),
  setDiscordWebhook: (url: string) => ipcRenderer.invoke('discord:set', url),
  limparResumo: () => ipcRenderer.invoke('resumo:limpar'),
  limparResumoDiario: () => ipcRenderer.invoke('resumo-diario:limpar'),
  setVerLives: (on: boolean) => ipcRenderer.invoke('lives:view', on),
  setLayoutLives: (modo: string) => ipcRenderer.invoke('lives:layout', modo),
  focarLive: (id: string) => ipcRenderer.invoke('lives:focar', id),
  setMainAccount: (id: string) => ipcRenderer.invoke('auto-lives:main', id),
  loginLiveWorld: (id: string, platform: string) =>
    ipcRenderer.invoke('world-lives:login', { id, platform }),
  setPalco: (rect: { x: number; y: number; width: number; height: number }) =>
    ipcRenderer.send('palco:set', rect),
  getHistorico: () => ipcRenderer.invoke('historico:get'),
  exportarHistorico: () => ipcRenderer.invoke('historico:exportar'),
  exportarBackup: () => ipcRenderer.invoke('backup:exportar'),
  importarBackup: () => ipcRenderer.invoke('backup:importar'),
  abrirLink: (url: string) => ipcRenderer.invoke('link:abrir', url),
  enviarPerfil: (dados: { tema?: string; idioma?: string; minimizados?: number }) =>
    ipcRenderer.invoke('app:perfil', dados),
  abrirExterno: (url: string) => ipcRenderer.invoke('app:abrir-externo', url),
  setOverlay: (open: boolean) => ipcRenderer.invoke('app:overlay', open),
  mellowtelStatus: () => ipcRenderer.invoke('mellowtel:status'),
  toggleSupport: () => ipcRenderer.invoke('mellowtel:toggleSupport'),
  gerenciarApoio: () => ipcRenderer.invoke('mellowtel:gerenciar'),
  estadoAtualizacao: () => ipcRenderer.invoke('atualizacao:estado'),
  verificarAtualizacao: () => ipcRenderer.invoke('atualizacao:verificar'),
  baixarAtualizacao: () => ipcRenderer.invoke('atualizacao:baixar'),
  instalarAtualizacao: () => ipcRenderer.invoke('atualizacao:instalar'),
  onAtualizacao: (callback: (estado: unknown) => void) =>
    ipcRenderer.on('atualizacao:estado', (_event, estado) => callback(estado)),
  onHistorico: (callback: (pontos: unknown) => void) =>
    ipcRenderer.on('historico:atualizado', (_event, pontos) => callback(pontos)),
  sair: () => ipcRenderer.invoke('app:sair'),
  onEstado: (callback: (estado: unknown) => void) =>
    ipcRenderer.on('estado:atualizado', (_event, estado) => callback(estado)),
  onAviso: (callback: (mensagem: string) => void) =>
    ipcRenderer.on('app:log', (_event, mensagem) => callback(mensagem)),
  onAlertaSom: (callback: () => void) =>
    ipcRenderer.on('alerta:som', () => callback()),
}

contextBridge.exposeInMainWorld('idle', api)

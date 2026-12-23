import { criarPerfilUso } from './perfilUso'
import { S } from './runtime'

export const {
  contarFunil,
  enviarContagem,
  enviarPerfilUso,
  definirExtra: definirPerfilExtra,
} = criarPerfilUso({
  estadoAtual: () => S.estado,
  apoioAtivo: () => Boolean(S.mellowtel && S.mellowtel.getOptInStatus()),
})

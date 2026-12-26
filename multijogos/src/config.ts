// Constantes de configuracao do processo principal.

import { HORA_RESUMO_PADRAO } from './resumoDiario'

// 4 s: metade das leituras do HUD em relacao a 2 s. Alertas e status podem
// demorar ate 2 s a mais para aparecer, o que nao muda o funcionamento.
export const INTERVALO_LEITURA_MS = 4000
export const INTERVALO_SAUDE_MS = 30_000
// Leitura que nao volta em 20 s indica renderer sem resposta.
export const LIMITE_LEITURA_PRESA_MS = 20_000
// 5 falhas seguidas tambem indicam tela travada.
export const LIMITE_FALHAS_LEITURA = 5
// 15 min sem o HUD mudar: recarrega a pagina do jogo.
export const LIMITE_PARADO_MS = 15 * 60_000
// 5 min sem o HUD mudar com a conta rodando: avisa que o leitor pode ter
// quebrado (o jogo pode ter atualizado).
export const LIMITE_LEITURA_SUSPEITA_MS = 5 * 60_000
// 5 min com ouro/h e XP/h zerados ou muito abaixo da media recente: avisa
// producao parada. PIM_PRODUCAO_PARADA_MS permite encurtar nos testes.
export const LIMITE_PRODUCAO_PARADA_MS =
  Number(process.env.PIM_PRODUCAO_PARADA_MS) > 0
    ? Number(process.env.PIM_PRODUCAO_PARADA_MS)
    : 5 * 60_000
export const MAX_RECARGAS_SAUDE = 3
export const ESPERA_SAUDE_BASE_MS = 15 * 60_000
// Recuperacao automatica de conta parada (travada, sem conexao ou login):
// limite de tentativas seguidas e espera base, que dobra a cada tentativa.
export const MAX_RECUPERACOES_ESTADO = 3
export const ESPERA_RECUPERACAO_MS = 6_000
export const ESPERA_RECUPERACAO_TRAVADA_MS = 4_000
export const ESPERA_RECUPERACAO_LOGIN_MS = 15_000
export const ESPERA_RECUPERACAO_MAX_MS = 60_000
// Depois desse tempo sem recarga por saude, a conta pode recarregar de novo.
export const JANELA_RESET_RECARGAS_MS = 5 * 60_000
export const INTERVALO_AUTO_LIVES_MS = 5 * 60_000
export const MAX_CONTAS = 4
// Pokeidle.io: pontos Twitch so contam para 2 canais ao mesmo tempo.
export const MAX_LIVES_IO = 2
export const MAX_LIVES = 5
export const MAX_LIVES_PADRAO = 3
// Memoria privada do processo GPU (MB) que dispara a recarga dos jogos.
export const MEMORIA_GPU_LIMITE_PADRAO_MB = 3072
export const MEMORIA_GPU_LIMITE_MAX_MB = 16384
export const INTERVALO_MEMORIA_GPU_MS = 60_000
// Memoria privada de cada conta (MB) que dispara a recarga so daquela conta.
// 0 desliga. O padrao fica desligado para nao recarregar sem o usuario pedir.
export const MEMORIA_CONTA_LIMITE_MAX_MB = 8192
export const INTERVALO_RECURSOS_MS = 5_000
// Espera minima entre duas recargas automaticas da mesma conta por memoria.
export const ESPERA_RECARGA_CONTA_MS = 10 * 60_000
// Tempo minimo com a janela escondida para mostrar o resumo ao voltar.
// PIM_AUSENCIA_MINIMA_MS permite encurtar o tempo nos testes do app real.
export const AUSENCIA_MINIMA_MS =
  Number(process.env.PIM_AUSENCIA_MINIMA_MS) > 0
    ? Number(process.env.PIM_AUSENCIA_MINIMA_MS)
    : 60_000
// Hora local do resumo diario. PIM_HORA_RESUMO_DIARIO permite encurtar nos
// testes do app real; fora disso vale a hora padrao.
export const HORA_RESUMO_DIARIO =
  process.env.PIM_HORA_RESUMO_DIARIO !== undefined &&
  /^\d{1,2}$/.test(process.env.PIM_HORA_RESUMO_DIARIO) &&
  Number(process.env.PIM_HORA_RESUMO_DIARIO) <= 23
    ? Number(process.env.PIM_HORA_RESUMO_DIARIO)
    : HORA_RESUMO_PADRAO
// Espera minima entre duas recargas automaticas por memoria do GPU.
export const ESPERA_RECARGA_MEMORIA_MS = 10 * 60_000
export const GAP = 6
export const ARQUIVO_ESTADO = 'estado.json'
export const ARQUIVO_HISTORICO = 'historico.json'
export const ARQUIVO_RESUMO_DIARIO = 'resumo-diario.json'
export const DADOS_URL = process.env.PIM_DADOS_URL || 'https://pokeidlemanager.com/dados.json'

export const isSmokeLeitor = process.argv.includes('--smoke-leitor')
export const isSmokeAtualizacao = process.argv.includes('--smoke-atualizacao')
export const isSmokeLogin = process.argv.includes('--smoke-login')
export const isSmoke = isSmokeLeitor || isSmokeAtualizacao || isSmokeLogin

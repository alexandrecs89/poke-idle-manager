// Avisos opcionais no Discord por webhook. Sem Electron e sem rede: aqui so
// ficam a validacao do endereco e o preparo da mensagem.

const WEBHOOK =
  /^https:\/\/(?:[a-z0-9-]+\.)?discord(?:app)?\.com\/api\/webhooks\/\d{5,30}\/[A-Za-z0-9_-]{20,120}$/

// Aceita so enderecos de webhook do Discord; qualquer outro vira ''.
export function normalizarWebhook(valor: unknown): string {
  const texto = String(valor == null ? '' : valor).trim()
  if (texto.length > 300) return ''
  return WEBHOOK.test(texto) ? texto : ''
}

// O Discord limita a mensagem a 2000 caracteres. Mantem uma linha so.
export function montarMensagemDiscord(texto: unknown): string {
  return String(texto == null ? '' : texto)
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 1900)
}

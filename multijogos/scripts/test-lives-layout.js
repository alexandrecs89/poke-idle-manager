// Prova das posicoes das lives no palco: mosaico, destaque e tela unica.
const path = require('node:path')
const { calcularLives } = require(path.resolve(__dirname, '..', 'dist', 'livesLayout.js'))

let falhas = 0
function conferir(nome, condicao) {
  console.log((condicao ? 'ok   ' : 'FALHA ') + nome)
  if (!condicao) falhas += 1
}

const palco = { x: 100, y: 50, width: 1000, height: 600 }
const chaves = ['a|twitch|um', 'b|kick|dois', 'c|twitch|tres']

const vazio = calcularLives([], '', 'mosaico', palco)
conferir('sem lives nao cria posicoes', vazio.ativa === '' && vazio.posicoes.size === 0)

const mosaico = calcularLives(chaves, chaves[1], 'mosaico', palco)
conferir('mosaico posiciona todas', mosaico.posicoes.size === 3 && [...mosaico.posicoes.values()].every((p) => p.visivel))
conferir('mosaico mantem a ativa escolhida', mosaico.ativa === chaves[1])
const m0 = mosaico.posicoes.get(chaves[0]).rect
const m1 = mosaico.posicoes.get(chaves[1]).rect
conferir('mosaico usa duas colunas', m0.x === 104 && m1.x > m0.x && m0.width === m1.width)
conferir('mosaico cabe no palco', m1.x + m1.width <= palco.x + palco.width)

const unica = calcularLives(chaves, chaves[2], 'unica', palco)
conferir('tela unica mostra so a ativa', unica.ativa === chaves[2] && unica.posicoes.get(chaves[2]).visivel && !unica.posicoes.get(chaves[0]).visivel)
const u = unica.posicoes.get(chaves[2]).rect
conferir('tela unica ocupa o palco', u.x === 104 && u.y === 54 && u.width === 992 && u.height === 592)

const destaque = calcularLives(chaves, chaves[1], 'destaque', palco)
conferir('destaque mantem todas visiveis', destaque.posicoes.size === 3 && [...destaque.posicoes.values()].every((p) => p.visivel))
const principal = destaque.posicoes.get(chaves[1]).rect
const lado = destaque.posicoes.get(chaves[0]).rect
conferir('destaque deixa a ativa maior', principal.width > lado.width && principal.x === 104)
conferir('destaque coloca as outras a direita', lado.x > principal.x && lado.x + lado.width <= palco.x + palco.width)
conferir('destaque empilha as laterais', destaque.posicoes.get(chaves[2]).rect.y > lado.y)

const umaSo = calcularLives([chaves[0]], chaves[0], 'destaque', palco)
conferir('destaque com uma live ocupa o palco', umaSo.posicoes.get(chaves[0]).rect.width === 992)

const ativaInvalida = calcularLives(chaves, 'nao-existe', 'unica', palco)
conferir('ativa invalida cai na primeira', ativaInvalida.ativa === chaves[0] && ativaInvalida.posicoes.get(chaves[0]).visivel)

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.')
process.exitCode = falhas ? 1 : 0

// Prova da leitura dos bonus do jogo (cast, live...) vindos do WebSocket.
const path = require('node:path')
const { normalizarBoosts, castAtivo } = require(
  path.resolve(__dirname, '..', 'dist', 'boosts.js'),
)

let falhas = 0
function conferir(nome, condicao) {
  console.log((condicao ? 'ok   ' : 'FALHA ') + nome)
  if (!condicao) falhas += 1
}

conferir('lista valida', JSON.stringify(normalizarBoosts([{ key: 'cast', pct: 10 }, { key: 'xp', pct: 50 }])) === JSON.stringify([{ key: 'cast', pct: 10 }, { key: 'xp', pct: 50 }]))
conferir('ignora valores ruins', normalizarBoosts([null, {}, { key: 'cast', pct: 'x' }, { key: 1, pct: 2 }]).length === 0)
conferir('ignora repetidos', normalizarBoosts([{ key: 'cast', pct: 10 }, { key: 'cast', pct: 20 }]).length === 1)
conferir('lista invalida vira vazia', normalizarBoosts('x').length === 0)
conferir('cast ativo', castAtivo([{ key: 'cast', pct: 10 }]) === true)
conferir('cast com 0 fica desligado', castAtivo([{ key: 'cast', pct: 0 }]) === false)
conferir('sem cast fica desligado', castAtivo([{ key: 'stream', pct: 15 }]) === false)
console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.')
process.exitCode = falhas ? 1 : 0

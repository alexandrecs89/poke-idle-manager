// Prova da ordem do auto bonus: destaque, depois parceiro, depois menos viewers.
//
// Uso: npm run build && node scripts/test-auto-bonus.js
// Sem jogo e sem rede: usa as funcoes de dist/auto-bonus.js.
const path = require('node:path')
const { rankChannels, rankedPlatform, escolherLives } = require(
  path.resolve(__dirname, '..', 'dist', 'auto-bonus.js'),
)

let falhas = 0
function conferir(nome, condicao) {
  if (condicao) {
    console.log('ok   ' + nome)
    return
  }
  falhas += 1
  console.log('FALHA ' + nome)
}

function canal(login, extra) {
  return {
    platform: 'twitch',
    login,
    name: login,
    live: true,
    viewers: 100,
    bonus: true,
    featured: false,
    ...(extra || {}),
  }
}

// 1. Ordem: destaque, parceiro, depois menos viewers.
const lista = [
  canal('grande', { viewers: 9000 }),
  canal('parceiro', { viewers: 8000 }),
  canal('destaque', { viewers: 7000, featured: true }),
  canal('pequeno', { viewers: 3 }),
]
const ordenada = rankChannels(lista, ['twitch:parceiro']).map((c) => c.login)
conferir('destaque vem primeiro', ordenada[0] === 'destaque')
conferir('parceiro vem depois do destaque', ordenada[1] === 'parceiro')
conferir('sem destaque nem parceria, menos viewers primeiro', ordenada[2] === 'pequeno')
conferir('maior audiencia fica por ultimo', ordenada[3] === 'grande')

// 2. Só entra live ao vivo com selo de bonus.
const filtrada = rankedPlatform(
  [
    canal('valida'),
    canal('offline', { live: false }),
    canal('sem-selo', { bonus: false }),
  ],
  [],
)
conferir('sai live offline', !filtrada.some((c) => c.login === 'offline'))
conferir('sai live sem selo de bonus', !filtrada.some((c) => c.login === 'sem-selo'))
conferir('fica a live valida', filtrada.length === 1 && filtrada[0].login === 'valida')

// 3. Uma plataforma por vez: entra a que tem mais lives valendo.
const duasPlataformas = rankedPlatform(
  [
    canal('t1'),
    canal('t2'),
    canal('k1', { platform: 'kick' }),
  ],
  [],
)
conferir('plataforma com mais lives vence', duasPlataformas.every((c) => c.platform === 'twitch'))
const empate = rankedPlatform(
  [canal('t1'), canal('t2'), canal('k1', { platform: 'kick' }), canal('k2', { platform: 'kick' })],
  [],
)
conferir('no empate fica a Twitch', empate.every((c) => c.platform === 'twitch'))

// 4. Parceiro entra no lugar de uma live fraca, sem perder destaque.
const pool = rankChannels(
  [
    canal('destaque', { featured: true, viewers: 5000 }),
    canal('parceiro', { viewers: 4000 }),
    canal('fraco-a', { viewers: 40 }),
    canal('fraco-b', { viewers: 20 }),
    canal('fraco-c', { viewers: 10 }),
  ],
  ['twitch:parceiro'],
)
const escolhidas = escolherLives(
  [{ platform: 'twitch', login: 'fraco-a' }],
  pool,
  ['twitch:parceiro'],
  3,
)
const nomes = escolhidas.map((l) => l.login)
conferir('mantem a live ja aberta que vale', nomes.includes('fraco-a'))
conferir('coloca o destaque', nomes.includes('destaque'))
conferir('coloca o parceiro', nomes.includes('parceiro'))
conferir('nao passa do maximo', escolhidas.length === 3)

// 5. Sem live valida, nada muda (a lista volta vazia e o app mantem o que esta aberto).
conferir('sem pool, escolha vazia', escolherLives([], [], [], 5).length === 0)

// 6. Live aberta que saiu da lista e descartada.
const trocadas = escolherLives(
  [{ platform: 'twitch', login: 'sumiu' }],
  [canal('nova')],
  [],
  5,
)
conferir('live fora da lista sai', !trocadas.some((l) => l.login === 'sumiu'))

if (falhas) {
  console.log('\n' + falhas + ' teste(s) falharam.')
  process.exit(1)
}
console.log('\nTodos os testes passaram.')

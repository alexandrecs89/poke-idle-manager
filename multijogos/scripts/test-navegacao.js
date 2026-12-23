// Testa o filtro de navegacao das views dos jogos: so os dominios do jogo
// passam; sites externos e dominios parecidos ficam de fora.
const assert = require('node:assert/strict')
const { listarJogos, obterJogo } = require('../dist/jogos/index.js')

const jogos = listarJogos()
assert.equal(jogos.length, 2)

const io = obterJogo('pokeidle-io')
const world = obterJogo('pokeidle-world')
assert.ok(io && world)

// Pokeidle.io
assert.equal(io.corresponde('https://pokeidle.io/'), true)
assert.equal(io.corresponde('https://pokeidle.io/app'), true)
assert.equal(io.corresponde('https://cdn.pokeidle.io/x'), true)
assert.equal(io.corresponde('http://pokeidle.io/'), true)
assert.equal(io.corresponde('https://pokeidle.io.evil.com/'), false)
assert.equal(io.corresponde('https://evil.com/?u=https://pokeidle.io/'), false)
assert.equal(io.corresponde('file:///C:/Windows/System32/calc.exe'), false)
assert.equal(io.corresponde('javascript:alert(1)'), false)
assert.equal(io.corresponde(''), false)

// Poke Idle World
assert.equal(world.corresponde('https://poke.idleworld.online/play'), true)
assert.equal(world.corresponde('https://poke.idleworld.online/play?ref=QS84C9H'), true)
assert.equal(world.corresponde('https://idleworld.online/'), true)
assert.equal(world.corresponde('https://pokeidle.world/'), true)
assert.equal(world.corresponde('https://poke.idleworld.online.evil.com/'), false)
assert.equal(world.corresponde('https://evil.com/play?u=https://poke.idleworld.online/'), false)
assert.equal(world.corresponde('file:///etc/passwd'), false)
assert.equal(world.corresponde('data:text/html,<h1>x</h1>'), false)

// Regra pura de navegacao.
const { navegacaoPermitida, bloquearViewDoJogo } = require('../dist/navegacao.js')
assert.equal(navegacaoPermitida('about:blank', () => false), true)
assert.equal(navegacaoPermitida('about:srcdoc', () => false), true)
assert.equal(navegacaoPermitida('', () => true), false)
assert.equal(navegacaoPermitida(null, () => true), false)
assert.equal(navegacaoPermitida('https://evil.com/', () => false), false)
assert.equal(navegacaoPermitida('https://pokeidle.io/', (u) => io.corresponde(u)), true)

// Bloqueios da view com objetos falsos: janela nova, navegacao e permissoes.
const respostasJanela = []
const eventos = {}
const wcFalso = {
  setWindowOpenHandler(fn) {
    respostasJanela.push(fn({ url: 'https://evil.com/' }))
  },
  on(nome, fn) {
    eventos[nome] = fn
  },
}
let pedirPermissao = null
let checarPermissao = null
const sesFalsa = {
  setPermissionRequestHandler(fn) {
    pedirPermissao = fn
  },
  setPermissionCheckHandler(fn) {
    checarPermissao = fn
  },
}
bloquearViewDoJogo(wcFalso, sesFalsa, (u) => world.corresponde(u))
assert.deepEqual(respostasJanela, [{ action: 'deny' }])
for (const nome of ['will-navigate', 'will-redirect']) {
  assert.equal(typeof eventos[nome], 'function', nome)
  let bloqueios = 0
  const evento = {
    preventDefault() {
      bloqueios += 1
    },
  }
  eventos[nome](evento, 'https://poke.idleworld.online/login')
  assert.equal(bloqueios, 0, nome + ' libera o jogo')
  eventos[nome](evento, 'https://evil.com/')
  assert.equal(bloqueios, 1, nome + ' bloqueia site externo')
  eventos[nome](evento, 'about:blank')
  assert.equal(bloqueios, 1, nome + ' libera about:blank')
}
assert.equal(typeof pedirPermissao, 'function')
assert.equal(typeof checarPermissao, 'function')
const respostasPermissao = []
pedirPermissao(null, 'media', (permitido) => respostasPermissao.push(permitido))
assert.deepEqual(respostasPermissao, [false])
assert.equal(checarPermissao(null, 'media'), false)

console.log('NAVEGACAO OK')

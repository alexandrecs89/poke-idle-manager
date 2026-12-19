// Testa as regras puras do auto-update: comparacao de versao, hosts e JSON.
const assert = require('node:assert/strict')
const {
  compararVersoes,
  versaoMaisNova,
  urlDeAtualizacaoPermitida,
  normalizarInfoAtualizacao,
} = require('../dist/atualizacao.js')

assert.equal(compararVersoes('0.1.10', '0.1.9'), 1)
assert.equal(compararVersoes('0.2.0', '0.1.13'), 1)
assert.equal(compararVersoes('0.1.0', '0.1.0'), 0)
assert.equal(compararVersoes('0.1.0', '0.2.0'), -1)
assert.equal(versaoMaisNova('0.1.10', '0.1.9'), true)
assert.equal(versaoMaisNova('0.1.9', '0.1.10'), false)
assert.equal(versaoMaisNova('0.1.0', '0.1.0'), false)
assert.equal(versaoMaisNova('abc', '0.1.0'), false)
assert.equal(versaoMaisNova(null, '0.1.0'), false)

assert.equal(urlDeAtualizacaoPermitida('https://pokeidlemanager.com/latest.json'), true)
assert.equal(urlDeAtualizacaoPermitida('https://cdn.pokeidlemanager.com/latest.json'), true)
assert.equal(urlDeAtualizacaoPermitida('https://github.com/app/releases/a.exe'), true)
assert.equal(urlDeAtualizacaoPermitida('https://objects.githubusercontent.com/a.exe'), true)
assert.equal(urlDeAtualizacaoPermitida('http://pokeidlemanager.com/latest.json'), false)
assert.equal(urlDeAtualizacaoPermitida('https://pokeidlemanager.com.evil.com/a'), false)
assert.equal(urlDeAtualizacaoPermitida('https://evil.com/a'), false)
assert.equal(urlDeAtualizacaoPermitida('https://pokeidlemanager.com@evil.com/a'), false)
assert.equal(urlDeAtualizacaoPermitida('file:///C:/a.exe'), false)
assert.equal(urlDeAtualizacaoPermitida('http://127.0.0.1:9000/latest.json'), false)
assert.equal(urlDeAtualizacaoPermitida('http://127.0.0.1:9000/latest.json', true), true)
assert.equal(urlDeAtualizacaoPermitida('http://localhost:9000/latest.json', true), true)
assert.equal(urlDeAtualizacaoPermitida('http://evil.com/latest.json', true), false)

const nova = normalizarInfoAtualizacao(
  { version: '0.2.0', url: 'https://pokeidlemanager.com/PIW-Setup.exe' },
  '0.1.0',
)
assert.equal(nova.disponivel, true)
assert.equal(nova.versao, '0.2.0')
assert.equal(nova.url, 'https://pokeidlemanager.com/PIW-Setup.exe')

const igual = normalizarInfoAtualizacao({ version: '0.1.0', url: 'https://x' }, '0.1.0')
assert.equal(igual.disponivel, false)
assert.equal(igual.erro, undefined)

const antiga = normalizarInfoAtualizacao({ version: '0.1.0', url: 'https://x' }, '0.2.0')
assert.equal(antiga.disponivel, false)
assert.equal(antiga.erro, undefined)

const semUrl = normalizarInfoAtualizacao({ version: '0.2.0' }, '0.1.0')
assert.equal(semUrl.disponivel, false)
assert.ok(semUrl.erro)

const invalida = normalizarInfoAtualizacao({ version: 'x.y', url: 'https://x' }, '0.1.0')
assert.equal(invalida.disponivel, false)
assert.ok(invalida.erro)

const lista = normalizarInfoAtualizacao([], '0.1.0')
assert.equal(lista.disponivel, false)
assert.ok(lista.erro)

console.log('ATUALIZACAO OK')

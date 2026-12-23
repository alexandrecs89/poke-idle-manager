// Testa as regras do auto-update: comparacao de versao, hosts, JSON e a
// conferencia do instalador baixado (tamanho e SHA-256).
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {
  compararVersoes,
  versaoMaisNova,
  urlDeAtualizacaoPermitida,
  normalizarInfoAtualizacao,
  sha256Valido,
  sha256DeArquivo,
  conferirInstaladorBaixado,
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

const HASH = 'a'.repeat(64)
const HASH_MAIUSCULO = 'A'.repeat(64)

assert.equal(sha256Valido(HASH), true)
assert.equal(sha256Valido(HASH_MAIUSCULO), true)
assert.equal(sha256Valido('abc'), false)
assert.equal(sha256Valido(''), false)
assert.equal(sha256Valido(null), false)
assert.equal(sha256Valido('g'.repeat(64)), false)

const nova = normalizarInfoAtualizacao(
  { version: '0.2.0', url: 'https://pokeidlemanager.com/PIW-Setup.exe', sha256: HASH_MAIUSCULO },
  '0.1.0',
)
assert.equal(nova.disponivel, true)
assert.equal(nova.versao, '0.2.0')
assert.equal(nova.url, 'https://pokeidlemanager.com/PIW-Setup.exe')
assert.equal(nova.sha256, HASH)

const igual = normalizarInfoAtualizacao({ version: '0.1.0', url: 'https://x' }, '0.1.0')
assert.equal(igual.disponivel, false)
assert.equal(igual.erro, undefined)

const antiga = normalizarInfoAtualizacao({ version: '0.1.0', url: 'https://x' }, '0.2.0')
assert.equal(antiga.disponivel, false)
assert.equal(antiga.erro, undefined)

const semUrl = normalizarInfoAtualizacao({ version: '0.2.0', sha256: HASH }, '0.1.0')
assert.equal(semUrl.disponivel, false)
assert.ok(semUrl.erro)

// Atualizacao sem sha256 ou com sha256 invalido nao pode ser aceita.
const semHash = normalizarInfoAtualizacao(
  { version: '0.2.0', url: 'https://pokeidlemanager.com/a.exe' },
  '0.1.0',
)
assert.equal(semHash.disponivel, false)
assert.match(String(semHash.erro), /codigo de verificacao/)

const hashRuim = normalizarInfoAtualizacao(
  { version: '0.2.0', url: 'https://pokeidlemanager.com/a.exe', sha256: '1234' },
  '0.1.0',
)
assert.equal(hashRuim.disponivel, false)
assert.match(String(hashRuim.erro), /codigo de verificacao/)

const invalida = normalizarInfoAtualizacao({ version: 'x.y', url: 'https://x' }, '0.1.0')
assert.equal(invalida.disponivel, false)
assert.ok(invalida.erro)

const lista = normalizarInfoAtualizacao([], '0.1.0')
assert.equal(lista.disponivel, false)
assert.ok(lista.erro)

// Instalador baixado: confere tamanho minimo e hash do arquivo.
async function testarArquivo() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-atualizacao-'))
  try {
    const bom = path.join(pasta, 'bom.exe')
    fs.writeFileSync(bom, 'conteudo do instalador')
    const hashBom = crypto.createHash('sha256').update('conteudo do instalador').digest('hex')
    assert.equal(await sha256DeArquivo(bom), hashBom)

    const ok = await conferirInstaladorBaixado(bom, hashBom, 10)
    assert.equal(ok.ok, true)

    const okMaiusculo = await conferirInstaladorBaixado(bom, hashBom.toUpperCase(), 10)
    assert.equal(okMaiusculo.ok, true)

    const curto = await conferirInstaladorBaixado(bom, hashBom, 1000)
    assert.equal(curto.ok, false)
    assert.match(String(curto.erro), /incompleto/)

    const outroHash = 'b'.repeat(64)
    const adulterado = await conferirInstaladorBaixado(bom, outroHash, 10)
    assert.equal(adulterado.ok, false)
    assert.match(String(adulterado.erro), /codigo de verificacao diferente/)

    const semCodigo = await conferirInstaladorBaixado(bom, '', 10)
    assert.equal(semCodigo.ok, false)
    assert.match(String(semCodigo.erro), /sem codigo de verificacao/)

    const semArquivo = await conferirInstaladorBaixado(path.join(pasta, 'nao-existe.exe'), hashBom, 10)
    assert.equal(semArquivo.ok, false)
    assert.ok(semArquivo.erro)

    console.log('ATUALIZACAO OK')
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true })
  }
}

testarArquivo().catch((erro) => {
  console.error(erro)
  process.exit(1)
})

// Testa a conferencia de versoes: o script deve falhar quando a versao do
// pacote e os arquivos do site nao batem. Roda o script de verdade em uma
// pasta temporaria com copias alteradas.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const raizMulti = path.resolve(__dirname, '..')
const raiz = path.resolve(raizMulti, '..')

function copiar(origem, destino) {
  fs.mkdirSync(path.dirname(destino), { recursive: true })
  fs.copyFileSync(origem, destino)
}

function cenario(alterar) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-versoes-'))
  try {
    const multiTmp = path.join(tmp, 'multijogos')
    const webTmp = path.join(tmp, 'web')
    copiar(path.join(raizMulti, 'package.json'), path.join(multiTmp, 'package.json'))
    copiar(path.join(raizMulti, 'src', 'edicoes.json'), path.join(multiTmp, 'src', 'edicoes.json'))
    copiar(path.join(raizMulti, 'scripts', 'check-versoes.js'), path.join(multiTmp, 'scripts', 'check-versoes.js'))
    for (const arquivo of [
      'downloads.json',
      'latest.json',
      'latest-principal.json',
      'latest-pio.json',
      'changelog.html',
      'en/changelog.html',
      'es/changelog.html',
      'server-card.json',
      '.well-known/mcp/server-card.json',
      'index.md',
    ]) {
      copiar(path.join(raiz, 'web', arquivo), path.join(webTmp, arquivo))
    }
    if (alterar) alterar({ multiTmp, webTmp })
    const r = spawnSync(process.execPath, [path.join(multiTmp, 'scripts', 'check-versoes.js')], {
      encoding: 'utf8',
    })
    return { status: r.status, saida: (r.stdout || '') + (r.stderr || '') }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

// O projeto atual precisa passar.
const atual = cenario()
assert.equal(atual.status, 0, 'check-versoes falhou no projeto atual:\n' + atual.saida)
assert.match(atual.saida, /VERSAO OK/)

// downloads.json com outra versao precisa falhar.
const versaoErrada = cenario(({ webTmp }) => {
  const arquivo = path.join(webTmp, 'downloads.json')
  const dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'))
  dados.versao = '9.9.9'
  fs.writeFileSync(arquivo, JSON.stringify(dados))
})
assert.equal(versaoErrada.status, 1, 'aceitou downloads.json com versao errada')
assert.match(versaoErrada.saida, /FALHA downloads\.json versao/)

// latest principal com versao antiga precisa falhar.
const latestErrado = cenario(({ webTmp }) => {
  const arquivo = path.join(webTmp, 'latest-principal.json')
  const dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'))
  dados.version = '0.2.1'
  fs.writeFileSync(arquivo, JSON.stringify(dados))
})
assert.equal(latestErrado.status, 1, 'aceitou latest-principal com versao antiga')
assert.match(latestErrado.saida, /FALHA latest-principal\.json version/)

// Changelog sem a versao precisa falhar.
const changelogErrado = cenario(({ webTmp }) => {
  const arquivo = path.join(webTmp, 'es/changelog.html')
  fs.writeFileSync(arquivo, '<html>sem versao</html>')
})
assert.equal(changelogErrado.status, 1, 'aceitou changelog sem a versao')
assert.match(changelogErrado.saida, /FALHA web\/es\/changelog\.html/)

console.log('VERSOES OK')

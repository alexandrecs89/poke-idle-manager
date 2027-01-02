#!/usr/bin/env node
// Confere se a documentacao cita a versao atual do produto e se os comandos
// citados apontam para scripts que existem.
//
// Uso: node scripts/check-docs.js
//
// Le a versao de web/downloads.json. Confere README.md, multijogos/README.md e,
// quando existirem no computador, docs/melhorias.md e docs/branches.md.
// Na CI do GitHub so os READMEs existem (docs/ fica fora do repositorio).

const fs = require('node:fs')
const path = require('node:path')

const raiz = path.join(__dirname, '..')
const downloads = JSON.parse(fs.readFileSync(path.join(raiz, 'web', 'downloads.json'), 'utf8'))
const versao = String(downloads.versao || '').trim()
const falhas = []

function ok(cond, texto) {
  console.log((cond ? 'OK   ' : 'FALHA ') + texto)
  if (!cond) falhas.push(texto)
}

if (!/^\d+\.\d+\.\d+$/.test(versao)) {
  console.error('FALHA web/downloads.json sem versao X.Y.Z')
  process.exit(1)
}

let scriptsMulti = {}
try {
  scriptsMulti = JSON.parse(fs.readFileSync(path.join(raiz, 'multijogos', 'package.json'), 'utf8')).scripts || {}
} catch {
  ok(false, 'multijogos/package.json valido')
}

const documentos = ['README.md', 'multijogos/README.md', 'docs/melhorias.md', 'docs/branches.md'].filter((rel) =>
  fs.existsSync(path.join(raiz, rel)),
)
ok(documentos.includes('README.md'), 'README.md existe')
ok(documentos.includes('multijogos/README.md'), 'multijogos/README.md existe')

// Documentos principais precisam citar a versao atual do site.
for (const rel of ['README.md', 'multijogos/README.md', 'docs/melhorias.md']) {
  if (!documentos.includes(rel)) continue
  const texto = fs.readFileSync(path.join(raiz, rel), 'utf8')
  ok(texto.includes(versao), rel + ' cita a versao atual ' + versao)
}

// Comandos citados nos documentos precisam existir.
const comandos = new Set()
const scriptsNpm = new Set()
for (const rel of documentos) {
  const texto = fs.readFileSync(path.join(raiz, rel), 'utf8')
  for (const m of texto.matchAll(/node\s+((?:multijogos\/)?scripts\/[A-Za-z0-9_./-]+\.js)/g)) {
    comandos.add(m[1].replace(/\\/g, '/'))
  }
  for (const m of texto.matchAll(/npm\s+(?:--prefix\s+multijogos\s+)?run\s+([A-Za-z0-9:_-]+)/g)) {
    scriptsNpm.add(m[1])
  }
}
ok(comandos.size > 0 || scriptsNpm.size > 0, 'documentos citam comandos')
for (const rel of [...comandos].sort()) {
  ok(fs.existsSync(path.join(raiz, rel)), 'script citado existe: ' + rel)
}
for (const nome of [...scriptsNpm].sort()) {
  ok(Object.prototype.hasOwnProperty.call(scriptsMulti, nome), 'script npm citado existe em multijogos/package.json: ' + nome)
}

console.log(falhas.length ? `\n${falhas.length} item(ns) de documentacao com problema.` : '\nDocumentacao conferida com a versao ' + versao + '.')
process.exit(falhas.length ? 1 : 0)

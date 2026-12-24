// Script unico de release local para as tres edicoes.
//
// Uso:
//   node scripts/release-local.js             build + copia + JSONs + conferencia
//   node scripts/release-local.js --conferir  so confere os arquivos atuais
//
// Passos:
//   1. le a versao de multijogos/package.json;
//   2. monta cada edicao com dist-edicao.js (Multi, PIW e PI.IO);
//   3. copia Setup e Portable de multijogos/release/<edicao>/ para
//      publicacao-site/downloads/;
//   4. atualiza publicacao-site/latest*.json com versao, URL, SHA-256 e bytes;
//   5. roda scripts/build-downloads.js (web/downloads.json e latest*.json);
//   6. confere hashes, JSONs e os tres changelogs (check-versoes.js).
//
// FTP, deploy e gh release continuam sendo comandos separados, com confirmacao.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawnSync } = require('node:child_process')

const raiz = path.resolve(__dirname, '..')
const multiDir = path.join(raiz, 'multijogos')
const webDir = path.join(raiz, 'web')
const publicacaoDir = path.join(raiz, 'publicacao-site')
const downloadsDir = path.join(publicacaoDir, 'downloads')
const conferir = process.argv.includes('--conferir')
const SITE = 'https://pokeidlemanager.com/downloads/'

let falhas = 0
function ok(cond, texto) {
  console.log((cond ? 'OK   ' : 'FALHA ') + texto)
  if (!cond) falhas += 1
}

function sha256(arquivo) {
  return crypto.createHash('sha256').update(fs.readFileSync(arquivo)).digest('hex')
}

function rodar(comando, args) {
  console.log('>> ' + comando + ' ' + args.join(' '))
  const r = spawnSync(comando, args, { cwd: raiz, stdio: 'inherit', shell: comando.endsWith('.cmd') })
  if (r.status !== 0) {
    console.error('FALHA comando saiu com codigo ' + r.status)
    process.exit(r.status || 1)
  }
}

const pacote = JSON.parse(fs.readFileSync(path.join(multiDir, 'package.json'), 'utf8'))
const edicoes = JSON.parse(fs.readFileSync(path.join(multiDir, 'src', 'edicoes.json'), 'utf8'))
const versao = String(pacote.version || '').trim()
ok(/^\d+\.\d+\.\d+$/.test(versao), 'versao do app = ' + versao)

if (!conferir) {
  ok(fs.existsSync(downloadsDir), 'publicacao-site/downloads/ existe')
  for (const [id, edicao] of Object.entries(edicoes)) {
    rodar(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['--prefix', 'multijogos', 'run', 'dist:' + id])
    const origemDir = path.join(multiDir, 'release', id)
    for (const tipo of ['Setup', 'Portable']) {
      const nome = edicao.artefato + '-' + tipo + '-' + versao + '.exe'
      const origem = path.join(origemDir, nome)
      if (!fs.existsSync(origem)) {
        ok(false, 'build gerou ' + nome + ' em release/' + id + '/')
        continue
      }
      fs.copyFileSync(origem, path.join(downloadsDir, nome))
      ok(true, 'copiado ' + nome)
    }
  }

  for (const edicao of Object.values(edicoes)) {
    const nomeLatest = String(edicao.atualizacaoUrl || '').split('/').pop()
    const nomeSetup = edicao.artefato + '-Setup-' + versao + '.exe'
    const arquivoSetup = path.join(downloadsDir, nomeSetup)
    if (!nomeLatest || !fs.existsSync(arquivoSetup)) {
      ok(false, 'instalador para ' + nomeLatest)
      continue
    }
    const latest = {
      version: versao,
      url: SITE + nomeSetup,
      sha256: sha256(arquivoSetup),
      bytes: fs.statSync(arquivoSetup).size,
    }
    fs.writeFileSync(path.join(publicacaoDir, nomeLatest), JSON.stringify(latest, null, 2) + '\n')
    ok(true, 'atualizado publicacao-site/' + nomeLatest)
  }

  if (!falhas) rodar(process.execPath, [path.join('scripts', 'build-downloads.js')])
}

if (!falhas) {
  const icone = spawnSync(process.execPath, [path.join('scripts', 'check-icone.js')], {
    cwd: raiz,
    stdio: 'inherit',
  })
  ok(icone.status === 0, 'scripts/check-icone.js')
}

if (!falhas) {
  const downloads = JSON.parse(fs.readFileSync(path.join(webDir, 'downloads.json'), 'utf8'))
  const arquivos = Array.isArray(downloads.arquivos) ? downloads.arquivos : []
  ok(downloads.versao === versao, 'web/downloads.json na versao ' + versao)
  ok(arquivos.length === Object.keys(edicoes).length * 2, 'web/downloads.json com 6 arquivos')

  for (const edicao of Object.values(edicoes)) {
    for (const tipo of ['Setup', 'Portable']) {
      const nome = edicao.artefato + '-' + tipo + '-' + versao + '.exe'
      const disco = path.join(downloadsDir, nome)
      const item = arquivos.find((a) => a && a.nome === nome)
      ok(fs.existsSync(disco), 'publicacao-site/downloads/' + nome)
      ok(Boolean(item), 'web/downloads.json lista ' + nome)
      if (!fs.existsSync(disco) || !item) continue
      const hash = sha256(disco)
      const bytes = fs.statSync(disco).size
      ok(item.sha256 === hash, 'sha256 de ' + nome)
      ok(item.bytes === bytes, 'bytes de ' + nome)
      if (tipo === 'Setup') {
        const nomeLatest = String(edicao.atualizacaoUrl || '').split('/').pop()
        const arquivoLatest = path.join(publicacaoDir, nomeLatest)
        if (!fs.existsSync(arquivoLatest)) {
          ok(false, 'publicacao-site/' + nomeLatest)
        } else {
          const latest = JSON.parse(fs.readFileSync(arquivoLatest, 'utf8'))
          ok(latest.version === versao, nomeLatest + ' version')
          ok(latest.url === SITE + nome, nomeLatest + ' url')
          ok(latest.sha256 === hash, nomeLatest + ' sha256')
          ok(latest.bytes === bytes, nomeLatest + ' bytes')
        }
      }
    }
  }

  const changelogs = ['web/changelog.html', 'web/en/changelog.html', 'web/es/changelog.html']
  for (const rel of changelogs) {
    const arquivo = path.join(raiz, rel)
    const texto = fs.existsSync(arquivo) ? fs.readFileSync(arquivo, 'utf8') : ''
    ok(texto.includes(versao), rel + ' cita a versao ' + versao)
  }
}

if (!falhas) {
  const r = spawnSync(process.execPath, [path.join('multijogos', 'scripts', 'check-versoes.js')], {
    cwd: raiz,
    stdio: 'inherit',
  })
  ok(r.status === 0, 'check-versoes.js')
}

if (falhas) {
  console.error('\n' + falhas + ' verificacao(oes) falharam.')
  process.exit(1)
}

console.log('\nRelease local OK: versao ' + versao + ' nas tres edicoes.')
if (!conferir) {
  console.log('Proximos passos (com confirmacao):')
  console.log('  node scripts/build-pages.js  (atualizar hashes do site)')
  console.log('  node scripts/preparar-release.js')
  console.log('  gh release create v' + versao + ' release-publico/* --title "' + versao + '" --notes-file release-publico/NOTAS-DA-VERSAO.md')
}

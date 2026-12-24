// Confere se o icone proprio esta no lugar em todas as edicoes.
//
// Uso: node scripts/check-icone.js
//
// Verifica:
//   1. multijogos/build/icon.ico e um .ico valido com 16, 24, 32, 48, 64, 128 e 256 px;
//   2. cada Setup, Portable e executavel em win-unpacked tem os quadros do icone;
//   3. o app.asar tem src/assets/icon.png e src/assets/tray.png iguais aos do projeto;
//   4. o codigo empacotado le os PNGs por buffer (funciona dentro do asar), nao por caminho.
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const raiz = path.resolve(__dirname, '..')
const multiDir = path.join(raiz, 'multijogos')
const downloadsDir = path.join(raiz, 'publicacao-site', 'downloads')
const asar = require(path.join(multiDir, 'node_modules', '@electron', 'asar'))

let falhas = 0
function ok(cond, texto) {
  console.log((cond ? 'OK   ' : 'FALHA ') + texto)
  if (!cond) falhas += 1
}

const pacote = JSON.parse(fs.readFileSync(path.join(multiDir, 'package.json'), 'utf8'))
const edicoes = JSON.parse(fs.readFileSync(path.join(multiDir, 'src', 'edicoes.json'), 'utf8'))
const versao = String(pacote.version || '').trim()

// 1. Icone base.
const icoPath = path.join(multiDir, 'build', 'icon.ico')
ok(fs.existsSync(icoPath), 'multijogos/build/icon.ico existe')
let quadros = []
if (fs.existsSync(icoPath)) {
  const ico = fs.readFileSync(icoPath)
  const tipo = ico.length >= 6 ? ico.readUInt16LE(2) : 0
  const total = ico.length >= 6 ? ico.readUInt16LE(4) : 0
  const tamanhos = []
  for (let i = 0; i < total; i++) {
    const o = 6 + i * 16
    const off = ico.readUInt32LE(o + 12)
    const len = ico.readUInt32LE(o + 8)
    tamanhos.push(ico[o] || 256)
    quadros.push(ico.slice(off, off + len))
  }
  const esperado = [16, 24, 32, 48, 64, 128, 256]
  ok(tipo === 1 && total >= 7, 'build/icon.ico e um .ico valido (' + total + ' quadros)')
  ok(esperado.every((t) => tamanhos.includes(t)), 'build/icon.ico tem os tamanhos ' + esperado.join(', '))
  ok(
    quadros.every((q) => q.slice(0, 8).toString('hex') === '89504e470d0a1a0a'),
    'build/icon.ico usa PNG em todos os quadros',
  )
}
const pngProjeto = fs.readFileSync(path.join(multiDir, 'build', 'icon.png'))
const ehIconePadrao = (() => {
  // O icone padrao do Electron nao tem os quadros gerados por make-icon.js.
  const electronExe = path.join(multiDir, 'node_modules', 'electron', 'dist', 'electron.exe')
  if (!fs.existsSync(electronExe) || !quadros.length) return false
  const exe = fs.readFileSync(electronExe)
  return quadros.some((q) => exe.indexOf(q) >= 0)
})()
ok(!ehIconePadrao, 'o icone proprio e diferente do icone padrao do Electron')

if (!quadros.length) {
  console.error('\nSem build/icon.ico valido. Rode: npm --prefix multijogos run icon')
  process.exit(1)
}

// 2 e 3. Icone nos executaveis e dentro do app.asar.
const iconPng = fs.readFileSync(path.join(multiDir, 'src', 'assets', 'icon.png'))
const trayPng = fs.readFileSync(path.join(multiDir, 'src', 'assets', 'tray.png'))
ok(pngProjeto.length > 0 && iconPng.length > 0, 'src/assets/icon.png existe')
ok(trayPng.length > 0, 'src/assets/tray.png existe')

function conferirExe(arquivo, rotulo) {
  if (!fs.existsSync(arquivo)) {
    ok(false, rotulo + ' existe')
    return
  }
  const exe = fs.readFileSync(arquivo)
  const faltam = quadros.filter((q) => exe.indexOf(q) < 0).length
  ok(faltam === 0, rotulo + ' tem o icone proprio em todos os quadros')
}

for (const [id, edicao] of Object.entries(edicoes)) {
  for (const tipo of ['Setup', 'Portable']) {
    const nome = edicao.artefato + '-' + tipo + '-' + versao + '.exe'
    conferirExe(path.join(downloadsDir, nome), 'publicacao-site/downloads/' + nome)
  }
  const winUnpacked = path.join(multiDir, 'release', id, 'win-unpacked')
  conferirExe(path.join(winUnpacked, edicao.executavel + '.exe'), 'release/' + id + '/win-unpacked/' + edicao.executavel + '.exe')
  const asarPath = path.join(winUnpacked, 'resources', 'app.asar')
  if (!fs.existsSync(asarPath)) {
    ok(false, 'release/' + id + '/win-unpacked/resources/app.asar existe')
    continue
  }
  for (const [rotulo, nome, esperado] of [
    ['icon.png', 'icon.png', iconPng],
    ['tray.png', 'tray.png', trayPng],
  ]) {
    try {
      const dentro = asar.extractFile(asarPath, path.join('src', 'assets', nome))
      ok(Buffer.compare(Buffer.from(dentro), esperado) === 0, 'release/' + id + '/app.asar tem src/assets/' + rotulo + ' igual ao projeto')
    } catch {
      ok(false, 'release/' + id + '/app.asar tem src/assets/' + rotulo)
    }
  }
  try {
    const codigo = asar.extractFile(asarPath, path.join('dist', 'janela.js')).toString('utf8')
    ok(codigo.includes('createFromBuffer'), 'release/' + id + '/janela.js carrega o icone por buffer')
    ok(!codigo.includes('nativeImage.createFromPath('), 'release/' + id + '/janela.js nao chama createFromPath')
  } catch {
    ok(false, 'release/' + id + '/app.asar tem dist/janela.js')
  }
}

if (falhas) {
  console.error('\n' + falhas + ' verificacao(oes) de icone falharam.')
  process.exit(1)
}
console.log('\nIcone OK nas tres edicoes (versao ' + versao + ').')

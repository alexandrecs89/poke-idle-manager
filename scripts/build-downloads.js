#!/usr/bin/env node
// Gera web/downloads.json com versão, tamanho e SHA-256 dos arquivos em web/downloads/.
//
//   node scripts/build-downloads.js
//
// Um agente não abre um .exe: ele lê este JSON.
// Falha se não houver .exe da mesma versão do package.json em web/downloads/.

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const raiz = path.join(__dirname, '..')
const webDir = path.join(raiz, 'web')
const pastaExe = path.join(webDir, 'downloads')

const versao = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8')).version
const site = 'https://pokeidlemanager.com'

function sha256(arquivo) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256')
    fs.createReadStream(arquivo)
      .on('data', (pedaco) => hash.update(pedaco))
      .on('end', () => resolve(hash.digest('hex')))
      .on('error', reject)
  })
}

function tipoDoNome(nome) {
  if (/Setup/i.test(nome)) return 'instalador'
  if (/Portable|Port[aá]til/i.test(nome)) return 'portatil'
  return 'outro'
}

async function main() {
  const arquivos = fs.readdirSync(pastaExe).filter((nome) => nome.toLowerCase().endsWith('.exe')).sort()
  const sufijo = '-' + versao + '.exe'

  const foraDaVersao = arquivos.filter((nome) => !nome.toLowerCase().endsWith(sufijo.toLowerCase()))
  if (arquivos.length === 0) {
    console.error('FALHA nenhum .exe em web/downloads/ (esperado versão ' + versao + ')')
    process.exit(1)
  }
  if (foraDaVersao.length > 0) {
    console.error('FALHA web/downloads/ tem .exe de outra versão (esperado ' + versao + '):')
    for (const nome of foraDaVersao) console.error('     ' + nome)
    console.error('     downloads.json não foi alterado. Rode npm run dist ou copie os .exe ' + versao + '.')
    process.exit(1)
  }

  const lista = []
  for (const nome of arquivos) {
    const caminho = path.join(pastaExe, nome)
    const stat = fs.statSync(caminho)
    lista.push({
      nome,
      tipo: tipoDoNome(nome),
      url: `${site}/downloads/${encodeURIComponent(nome)}`,
      bytes: stat.size,
      megabytes: Math.round((stat.size / 1024 / 1024) * 10) / 10,
      sha256: await sha256(caminho),
      modificado: stat.mtime.toISOString().slice(0, 10),
    })
  }

  const dados = {
    projeto: 'Poke Idle Manager',
    site: site + '/',
    versao,
    sistema: 'Windows 10, Windows 11',
    preco: 'grátis',
    atualizadoEm: new Date().toISOString().slice(0, 10),
    arquivos: lista,
  }

  fs.writeFileSync(path.join(webDir, 'downloads.json'), JSON.stringify(dados, null, 2) + '\n')
  console.log('OK   downloads.json (' + lista.length + ' arquivo(s), versão ' + versao + ')')
  for (const item of lista) console.log('     ' + item.nome + ' — ' + item.megabytes + ' MB')
}

main().catch((erro) => {
  console.error('FALHA', erro.message)
  process.exit(1)
})

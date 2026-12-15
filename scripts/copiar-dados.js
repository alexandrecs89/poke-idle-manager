#!/usr/bin/env node
// Guarda uma copia dos dados do site no seu computador.
//
// Uso: node scripts/copiar-dados.js
//
// Ele baixa dados.json, downloads.json e latest.json do site e grava em
// copia-local/AAAA-MM-DD/. Ficam as ultimas 14 pastas.
//
// Para que serve: os backups do painel moram na mesma pasta do site. Se a conta
// ou o disco do servidor falhar, eles somem junto. Esta copia fica no seu PC e
// permite devolver a lista de parceiros e streamers.

const fs = require('node:fs')
const path = require('node:path')

const raiz = path.join(__dirname, '..')
const destinoBase = path.join(raiz, 'copia-local')
const site = 'https://pokeidlemanager.com'
const arquivos = ['dados.json', 'downloads.json', 'latest.json']
const MANTER = 14

async function baixar(nome, pasta) {
  const url = site + '/' + nome
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(nome + ': HTTP ' + res.status)
  const texto = await res.text()
  JSON.parse(texto) // confere que veio JSON valido antes de gravar
  fs.writeFileSync(path.join(pasta, nome), texto)
  console.log('OK   ' + nome + ' (' + texto.length + ' bytes)')
}

function limpar(pastaBase) {
  const pastas = fs
    .readdirSync(pastaBase, { withFileTypes: true })
    .filter((item) => item.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(item.name))
    .map((item) => item.name)
    .sort()
  while (pastas.length > MANTER) {
    const velha = pastas.shift()
    fs.rmSync(path.join(pastaBase, velha), { recursive: true, force: true })
    console.log('     apaguei ' + velha)
  }
}

async function main() {
  const dia = new Date().toISOString().slice(0, 10)
  const pasta = path.join(destinoBase, dia)
  fs.mkdirSync(pasta, { recursive: true })
  let falhas = 0
  for (const nome of arquivos) {
    try {
      await baixar(nome, pasta)
    } catch (erro) {
      falhas += 1
      console.log('FALHA ' + erro.message)
    }
  }
  limpar(destinoBase)
  console.log('\nCopia em ' + path.relative(raiz, pasta))
  process.exitCode = falhas ? 1 : 0
}

main().catch((erro) => {
  console.error('FALHA ' + erro.message)
  process.exit(1)
})

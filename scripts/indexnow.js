#!/usr/bin/env node
// Avisa o IndexNow (Bing, Yandex e outros) que as páginas mudaram.
//
//   node scripts/indexnow.js            -> envia as páginas do sitemap
//   node scripts/indexnow.js --dry      -> só mostra a lista
//
// O arquivo web/<chave>.txt precisa estar publicado: ele prova que você é o dono.

const fs = require('fs')
const path = require('path')

const raiz = path.join(__dirname, '..')
const webDir = path.join(raiz, 'web')
const site = 'https://pokeidlemanager.com'

function lerChave() {
  const nome = fs.readdirSync(webDir).find((arquivo) => /^[a-f0-9]{32}\.txt$/.test(arquivo))
  if (!nome) throw new Error('nenhum arquivo de chave (32 caracteres hex + .txt) em web/')
  return { arquivo: nome, chave: fs.readFileSync(path.join(webDir, nome), 'utf8').trim() }
}

function lerUrls() {
  const sitemap = fs.readFileSync(path.join(webDir, 'sitemap.xml'), 'utf8')
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim())
  for (const extra of ['/downloads.json', '/llms.txt', '/index.md', '/sobre.md', '/contato.md']) urls.push(site + extra)
  return [...new Set(urls)]
}

async function main() {
  const { arquivo, chave } = lerChave()
  const urlLista = lerUrls()
  const corpo = {
    host: 'pokeidlemanager.com',
    key: chave,
    keyLocation: `${site}/${arquivo}`,
    urlList: urlLista,
  }

  console.log('Chave: ' + arquivo)
  console.log('URLs: ' + urlLista.length)
  if (process.argv.includes('--dry')) {
    for (const url of urlLista) console.log('     ' + url)
    return
  }

  const resposta = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(corpo),
  })
  console.log('IndexNow: HTTP ' + resposta.status + ' (200 ou 202 = aceito)')
  if (resposta.status >= 400) console.log(await resposta.text())
}

main().catch((erro) => {
  console.error('FALHA', erro.message)
  process.exit(1)
})

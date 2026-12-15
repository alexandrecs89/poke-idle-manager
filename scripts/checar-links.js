#!/usr/bin/env node
// Confere os links dos parceiros e dos streamers que o app usa.
//
// Uso:
//   node scripts/checar-links.js            -> le web/dados.json (o arquivo local)
//   node scripts/checar-links.js --site     -> le https://pokeidlemanager.com/dados.json
//
// Ele pede cada link e mostra o status. Um link com erro 400 ou mais alto precisa
// de conserto no painel. Saida 1 se algum link falhar, para dar para usar num agendador.

const fs = require('node:fs')
const path = require('node:path')

const raiz = path.join(__dirname, '..')
const usarSite = process.argv.includes('--site')
// Sem --site, le o arquivo do projeto. Com --site, le a versao publicada.
async function lerDados() {
  if (usarSite) {
    const res = await fetch('https://pokeidlemanager.com/dados.json', { signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error('nao consegui ler dados.json: HTTP ' + res.status)
    return JSON.parse(await res.text())
  }
  const arquivo = path.join(raiz, 'web', 'dados.json')
  return JSON.parse(fs.readFileSync(arquivo, 'utf8'))
}

async function pegar(url) {
  const inicio = Date.now()
  const res = await fetch(url, {
    redirect: 'follow',
    headers: { 'User-Agent': 'PokeIdleManager/0.1.5 (+https://pokeidlemanager.com/)' },
    signal: AbortSignal.timeout(15000),
  })
  // O corpo nao interessa: basta ler e descartar para liberar a conexao.
  await res.text()
  return { status: res.status, ms: Date.now() - inicio, final: res.url }
}

async function main() {
  const dados = await lerDados()

  const alvos = []
  for (const parceiro of dados.parceiros || []) {
    if (parceiro.visivel === false) continue
    if (parceiro.link) alvos.push({ tipo: 'parceiro', nome: parceiro.nome || parceiro.id, url: parceiro.link })
  }
  for (const streamer of dados.streamers || []) {
    if (streamer.visivel === false) continue
    const canal = String(streamer.canal || '')
    if (!canal) continue
    const base = streamer.plataforma === 'kick' ? 'https://kick.com/' : 'https://www.twitch.tv/'
    alvos.push({ tipo: 'streamer', nome: streamer.nome || canal, url: base + canal })
  }

  if (!alvos.length) {
    console.log('Nenhum link visivel para conferir.')
    return
  }

  let falhas = 0
  for (const alvo of alvos) {
    try {
      const r = await pegar(alvo.url)
      const ok = r.status < 400
      if (!ok) falhas += 1
      console.log((ok ? 'OK    ' : 'FALHA ') + alvo.tipo + ' ' + alvo.nome + ' -> ' + r.status + ' (' + r.ms + ' ms) ' + alvo.url)
    } catch (erro) {
      falhas += 1
      console.log('FALHA ' + alvo.tipo + ' ' + alvo.nome + ' -> ' + erro.message + ' ' + alvo.url)
    }
  }

  console.log(falhas ? '\n' + falhas + ' link(s) com problema.' : '\nTodos os links responderam.')
  process.exitCode = falhas ? 1 : 0
}

main().catch((erro) => {
  console.error('FALHA ' + erro.message)
  process.exit(1)
})

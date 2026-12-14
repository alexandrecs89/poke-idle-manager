// Ferramenta de desenvolvimento: roda o leitor do HUD na pagina do jogo
// pela conexao de depuracao local e imprime o resultado.
const http = require('node:http')
const { readerScriptFor } = require('../dist/reader')

const filter = process.argv[2] || 'idleworld.online'
const debug = process.argv.includes('--debug')

function getJson(path) {
  return new Promise((resolve, reject) => {
    http
      .get('http://127.0.0.1:9222' + path, (res) => {
        let body = ''
        res.on('data', (chunk) => (body += chunk))
        res.on('end', () => resolve(JSON.parse(body)))
      })
      .on('error', reject)
  })
}

async function main() {
  const targets = await getJson('/json/list')
  const target = targets.find((item) => item.type === 'page' && item.url.includes(filter))
  if (!target) {
    console.log('NO TARGET: ' + JSON.stringify(targets.map((item) => item.url)))
    process.exit(1)
  }
  const script = readerScriptFor({ gold: '', xp: '', debug })
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  const timer = setTimeout(() => {
    console.log('TIMEOUT')
    process.exit(1)
  }, 25000)
  socket.onopen = () => {
    socket.send(
      JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: { expression: script, awaitPromise: true, returnByValue: true },
      }),
    )
  }
  socket.onmessage = (message) => {
    const data = JSON.parse(message.data)
    if (data.id !== 1) return
    clearTimeout(timer)
    console.log(JSON.stringify(data.result, null, 2))
    process.exit(0)
  }
}

main()

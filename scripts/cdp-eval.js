// Ferramenta de desenvolvimento: avalia uma expressao na pagina do app
// usando o canal de depuracao local (PIM_DEBUG=1).
const http = require('node:http')

const expression = process.argv[2]
const filter = process.argv[3] || 'renderer/index.html'

function getJson(path) {
  return new Promise((resolve, reject) => {
    http
      .get('http://127.0.0.1:9222' + path, (res) => {
        let body = ''
        res.on('data', (chunk) => (body += chunk))
        res.on('end', () => {
          try {
            resolve(JSON.parse(body))
          } catch (error) {
            reject(error)
          }
        })
      })
      .on('error', reject)
  })
}

async function main() {
  const targets = await getJson('/json/list')
  const target = targets.find(
    (item) => item.type === 'page' && (item.url.includes(filter) || item.id === filter),
  )
  if (!target) {
    console.log('NO TARGET: ' + JSON.stringify(targets.map((item) => item.url)))
    process.exit(1)
  }
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  const timer = setTimeout(() => {
    console.log('TIMEOUT')
    process.exit(1)
  }, 20000)
  socket.onopen = () => {
    socket.send(
      JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: { expression, awaitPromise: true, returnByValue: true, userGesture: true },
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
  socket.onerror = (error) => {
    console.log('WS ERROR ' + String(error && error.message))
    process.exit(1)
  }
}

main()

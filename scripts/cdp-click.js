// Ferramenta de desenvolvimento: envia um clique de mouse real (CDP) na pagina do app.
const http = require('node:http')

const x = Number(process.argv[2])
const y = Number(process.argv[3])
const filter = process.argv[4] || 'renderer/index.html'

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
    console.log('NO TARGET')
    process.exit(1)
  }
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  let id = 0
  const send = (method, params) => socket.send(JSON.stringify({ id: ++id, method, params }))
  const timer = setTimeout(() => {
    console.log('TIMEOUT')
    process.exit(1)
  }, 15000)
  socket.onopen = () => {
    send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 })
    send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 })
    send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 })
    setTimeout(() => {
      clearTimeout(timer)
      console.log('CLICK SENT ' + x + ',' + y)
      process.exit(0)
    }, 800)
  }
}

main()

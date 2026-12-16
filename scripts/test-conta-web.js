// Testa a pagina recuperar-senha.html contra o servidor falso local.
// Roda dentro do Electron com PIM_WEB_BASE, PIM_WEB_EMAIL e PIM_WEB_SENHA.
// O teste copia este arquivo para uma pasta temporaria: dentro do projeto,
// require('electron') resolveria para o pacote npm local.
// Faz o pedido do link, le o e-mail falso, abre o link com token e troca a senha.
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

// Pasta de dados propria para nao disputar com o app aberto.
const pastaTemporaria = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-conta-web-'))
app.setPath('userData', pastaTemporaria)
process.on('exit', () => {
  try {
    fs.rmSync(pastaTemporaria, { recursive: true, force: true })
  } catch {}
})

// Os dados vem por ambiente: o Electron falha ao receber URL e mais argumentos.
const base = process.env.PIM_WEB_BASE || ''
const email = process.env.PIM_WEB_EMAIL || ''
const novaSenha = process.env.PIM_WEB_SENHA || ''
const logFile = process.env.PIM_WEB_LOG || ''
function dbg(texto) {
  if (!logFile) return
  try {
    fs.appendFileSync(logFile, texto + '\n', 'utf8')
  } catch {}
}
dbg('inicio base=' + base + ' email=' + email)

app.whenReady().then(async () => {
  dbg('ready')
  const win = new BrowserWindow({
    show: false,
    width: 900,
    height: 700,
    webPreferences: { sandbox: true, contextIsolation: true },
  })
  try {
    await win.loadURL(base + '/recuperar-senha.html')
    dbg('pagina carregada')

    // 1. Pede o link de senha pelo formulario da pagina.
    await win.webContents.executeJavaScript(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const input = document.getElementById('email');
      input.value = ${JSON.stringify(email)};
      document.getElementById('botao-pedir').click();
      const inicio = Date.now();
      while (Date.now() - inicio < 8000) {
        const aviso = document.getElementById('aviso');
        if (!aviso.hidden && aviso.classList.contains('ok')) return true;
        await wait(80);
      }
      return false;
    })()`).then((ok) => {
      if (!ok) throw new Error('pedido de senha nao mostrou aviso de sucesso')
    })
    dbg('pedido ok')

    // 2. Le o e-mail falso (mesma origem do servidor falso) e pega o token do link.
    const token = await win.webContents.executeJavaScript(`(async () => {
      const estado = await (await fetch('/__debug/state')).json();
      const envio = [...estado.emails].reverse().find((e) => e.tipo === 'reset');
      if (!envio) return '';
      const achado = /token=([a-f0-9]+)/.exec(envio.texto || envio.link || '');
      return achado ? achado[1] : '';
    })()`)
    if (!token) throw new Error('sem token no e-mail falso de senha')
    dbg('token lido ' + token.slice(0, 8))

    // 3. Abre o link com token e troca a senha.
    await win.loadURL(base + '/recuperar-senha.html?token=' + token)
    dbg('link aberto')
    const trocado = await win.webContents.executeJavaScript(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const caixa = document.getElementById('caixa-trocar');
      if (caixa.hidden) return false;
      document.getElementById('senha').value = ${JSON.stringify(novaSenha)};
      document.getElementById('senha2').value = ${JSON.stringify(novaSenha)};
      document.getElementById('botao-trocar').click();
      const inicio = Date.now();
      while (Date.now() - inicio < 8000) {
        const aviso = document.getElementById('aviso');
        if (!aviso.hidden && aviso.classList.contains('ok')) return aviso.textContent;
        await wait(80);
      }
      const aviso = document.getElementById('aviso');
      return 'ERRO: ' + (aviso ? aviso.textContent : 'sem aviso');
    })()`)
    if (!trocado || String(trocado).startsWith('ERRO')) {
      throw new Error('troca de senha falhou: ' + String(trocado))
    }
    console.log('WEB OK ' + trocado)
    dbg('WEB OK ' + trocado)
    app.exit(0)
  } catch (error) {
    console.log('WEB FAIL ' + String(error && error.message ? error.message : error))
    dbg('WEB FAIL ' + String(error && error.stack ? error.stack : error))
    app.exit(1)
  }
})

// Testa as funcoes novas com o app de verdade (Electron) e o painel:
//   - estado antigo recebe os campos novos com os padroes;
//   - CPU/memoria do app sao medidas;
//   - os controles do painel gravam e mostram o estado (memoria por conta,
//     webhook do Discord valido/invalido, modo transmissao, abrir com Windows);
//   - o modo transmissao troca os nomes, bloqueia renomear e nao deixa o
//     rotulo publico sobrescrever o nome real;
//   - o resumo aparece ao esconder e reabrir a janela (segunda instancia);
//   - o estado final fica salvo em estado.json e nao ha erro no painel.
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const net = require('node:net')
const os = require('node:os')
const path = require('node:path')

const raiz = path.resolve(__dirname, '..')
const electron = require('electron')
const WEBHOOK = 'https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyzABCDEFGH'
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

function portaFree() {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.on('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port
      s.close(() => resolve(p))
    })
  })
}

async function esperar(cond, prazoMs, texto) {
  const fim = Date.now() + prazoMs
  let ultimo
  while (Date.now() < fim) {
    try {
      ultimo = await cond()
      if (ultimo) return ultimo
    } catch (erro) {
      ultimo = erro
    }
    await dormir(200)
  }
  throw new Error('tempo esgotado: ' + texto + (ultimo && ultimo.message ? ' (' + ultimo.message + ')' : ''))
}

class Cdp {
  constructor(ws) {
    this.ws = ws
    this.seq = 0
    this.pendentes = new Map()
    this.excecoes = []
    ws.addEventListener('close', () => {
      for (const { reject } of this.pendentes.values()) reject(new Error('conexao CDP fechada'))
      this.pendentes.clear()
    })
    ws.addEventListener('message', (evento) => {
      let msg
      try {
        msg = JSON.parse(String(evento.data))
      } catch {
        return
      }
      if (msg.id && this.pendentes.has(msg.id)) {
        const { resolve, reject } = this.pendentes.get(msg.id)
        this.pendentes.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message || 'erro CDP'))
        else resolve(msg.result)
        return
      }
      if (msg.method === 'Runtime.exceptionThrown') this.excecoes.push(msg.params)
    })
  }
  send(method, params) {
    const id = ++this.seq
    return new Promise((resolve, reject) => {
      const prazo = setTimeout(() => {
        if (!this.pendentes.has(id)) return
        this.pendentes.delete(id)
        reject(new Error('sem resposta do painel em ' + method))
      }, 10_000)
      this.pendentes.set(id, {
        resolve: (v) => {
          clearTimeout(prazo)
          resolve(v)
        },
        reject: (e) => {
          clearTimeout(prazo)
          reject(e)
        },
      })
      this.ws.send(JSON.stringify({ id, method, params: params || {} }))
    })
  }
  async eval(expressao) {
    const r = await this.send('Runtime.evaluate', {
      expression: expressao,
      awaitPromise: true,
      returnByValue: true,
    })
    if (r && r.exceptionDetails) {
      throw new Error('erro no painel: ' + JSON.stringify(r.exceptionDetails).slice(0, 400))
    }
    return r && r.result ? r.result.value : undefined
  }
  async estado() {
    return this.eval('window.idle.getEstado()')
  }
}

function criarEstadoInicial() {
  return {
    contas: [
      {
        id: 'aaa11111',
        jogoId: 'pokeidle-world',
        rotulo: 'Alpha',
        nomeAuto: false,
        rodando: false,
        mudo: false,
        zoom: 1,
        sessao: 'persist:teste-a',
      },
      {
        id: 'bbb22222',
        jogoId: 'pokeidle-world',
        rotulo: 'Beta',
        nomeAuto: false,
        rodando: false,
        mudo: false,
        zoom: 1,
        sessao: 'persist:teste-b',
      },
    ],
    huds: {},
    layout: 'grade',
    ativoId: 'aaa11111',
    jogoSelecionado: 'pokeidle-world',
  }
}

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pim-novidades-'))
  fs.writeFileSync(path.join(dir, 'estado.json'), JSON.stringify(criarEstadoInicial(), null, 2), 'utf8')
  const porta = await portaFree()
  const portaInsp = await portaFree()
  const env = { ...process.env, PIM_TELEMETRIA: '0', PIM_AUSENCIA_MINIMA_MS: '1500' }
  const args = [
    '.',
    '--user-data-dir=' + dir,
    '--remote-debugging-port=' + porta,
    '--inspect=127.0.0.1:' + portaInsp,
  ]
  const filho = spawn(electron, args, { cwd: raiz, env })
  let saida = ''
  filho.stdout.on('data', (d) => (saida += d))
  filho.stderr.on('data', (d) => (saida += d))
  let segundo = null
  let ws = null
  const encerrar = () => {
    try {
      if (ws) ws.close()
    } catch {}
    try {
      filho.kill()
    } catch {}
    try {
      if (segundo) segundo.kill()
    } catch {}
    try {
      fs.rmSync(dir, { recursive: true, force: true })
    } catch {}
  }

  try {
    const alvo = await esperar(
      async () => {
        const r = await fetch('http://127.0.0.1:' + porta + '/json')
        const lista = await r.json()
        return lista.find((t) => t.type === 'page' && String(t.url).includes('renderer/index.html'))
      },
      30_000,
      'painel abrir',
    )
    ws = new WebSocket(alvo.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve)
      ws.addEventListener('error', () => reject(new Error('falha no WebSocket do painel')))
    })
    const cdp = new Cdp(ws)
    await cdp.send('Runtime.enable')
    await esperar(
      () =>
        cdp.eval(
          "typeof window.idle === 'object' && document.querySelectorAll('#contas .card').length === 2 && document.getElementById('contas').textContent.includes('Alpha')",
        ),
      15_000,
      'painel carregar',
    )

    // 1. Estado antigo (sem campos novos) recebe os padroes.
    const inicial = await cdp.estado()
    assert.equal(inicial.contas.length, 2)
    assert.equal(inicial.memoriaContaLimiteMb, 0)
    assert.equal(inicial.abrirComWindows, false)
    assert.equal(inicial.modoTransmissao, false)
    assert.equal(inicial.discordWebhook, '')
    assert.equal(inicial.resumo, null)
    assert.equal(inicial.contas[0].rotulo, 'Alpha')
    const domInicial = await cdp.eval(`JSON.stringify({
      memoria: document.getElementById('memoria-conta-limite').value,
      webhook: document.getElementById('discord-webhook').value,
      transmissao: document.getElementById('modo-transmissao').checked,
      windows: document.getElementById('abrir-com-windows').checked,
      resumoOculto: document.getElementById('resumo-bloco').hidden,
      renomear: document.querySelectorAll('#contas button[aria-label="Renomear conta"]').length
    })`)
    const d = JSON.parse(domInicial)
    assert.equal(d.memoria, '0')
    assert.equal(d.webhook, '')
    assert.equal(d.transmissao, false)
    assert.equal(d.windows, false)
    assert.equal(d.resumoOculto, true)
    assert.equal(d.renomear, 2)

    // 2. Medicao de CPU/memoria do app (timer de 5 s).
    const comUso = await esperar(async () => {
      const e = await cdp.estado()
      return e.desempenho && e.desempenho.total && e.desempenho.total.memoriaMb > 0 ? e : null
    }, 15_000, 'medir memoria do app')
    assert.ok(comUso.desempenho.total.memoriaMb > 0)
    assert.ok(comUso.desempenho.gpu && comUso.desempenho.gpu.memoriaMb >= 0)
    assert.ok(comUso.desempenho.grupos && comUso.desempenho.grupos.app && comUso.desempenho.grupos.jogos)
    assert.ok(comUso.desempenho.nucleos >= 1)
    await esperar(
      () =>
        cdp.eval(
          "document.getElementById('desempenho-memoria').textContent !== '—' && document.getElementById('desempenho-gpu').textContent !== '—' && document.querySelectorAll('#desempenho-grupos .desempenho-grupo').length === 3",
        ),
      5_000,
      'monitor de desempenho no painel',
    )

    // 3. Memoria por conta pelo controle do painel.
    await cdp.eval(`(() => { const i = document.getElementById('memoria-conta-limite'); i.value = '1024'; i.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).memoriaContaLimiteMb === 1024, 5_000, 'salvar memoria por conta')
    await cdp.eval(`(() => { const i = document.getElementById('memoria-conta-limite'); i.value = '99999'; i.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).memoriaContaLimiteMb === 8192, 5_000, 'limitar memoria por conta ao maximo')
    await cdp.eval(`(() => { const i = document.getElementById('memoria-conta-limite'); i.value = '1024'; i.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).memoriaContaLimiteMb === 1024, 5_000, 'voltar memoria para 1024')

    // 4. Webhook do Discord: valido grava, invalido limpa e o campo fica vazio.
    await cdp.eval(`(() => { const i = document.getElementById('discord-webhook'); i.value = '${WEBHOOK}'; i.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).discordWebhook === WEBHOOK, 5_000, 'salvar webhook valido')
    await cdp.eval(`(() => { const i = document.getElementById('discord-webhook'); i.value = 'https://example.com/api/webhooks/1/abc'; i.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).discordWebhook === '', 5_000, 'recusar webhook invalido')
    await esperar(() => cdp.eval("document.getElementById('discord-webhook').value === ''"), 5_000, 'limpar campo do webhook')
    await cdp.eval(`(() => { const i = document.getElementById('discord-webhook'); i.value = '${WEBHOOK}'; i.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).discordWebhook === WEBHOOK, 5_000, 'salvar webhook de novo')

    // 5. Modo transmissao: troca nomes, bloqueia renomear e protege o nome real.
    await cdp.eval(`(() => { const c = document.getElementById('modo-transmissao'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).modoTransmissao === true, 5_000, 'ligar modo transmissao')
    await cdp.eval("window.idle.updateConta('aaa11111', { rotulo: 'Hack' })")
    const mascarado = await cdp.estado()
    assert.deepEqual(mascarado.contas.map((c) => c.rotulo), ['Conta 1', 'Conta 2'])
    await esperar(
      () =>
        cdp.eval(`(() => {
          const nomes = [...document.querySelectorAll('#contas .card-nome')].map((n) => n.textContent)
          return nomes.length === 2 && nomes[0] === 'Conta 1' && nomes[1] === 'Conta 2' &&
            !document.getElementById('contas').textContent.includes('Alpha') &&
            document.querySelectorAll('#contas button[aria-label="Renomear conta"]').length === 0
        })()`),
      5_000,
      'cartoes mascarados sem botao de renomear',
    )
    await cdp.eval(`(() => { const c = document.getElementById('modo-transmissao'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).modoTransmissao === false, 5_000, 'desligar modo transmissao')
    await esperar(
      () => cdp.eval("Boolean(appState && appState.contas && appState.contas[0] && appState.contas[0].rotulo === 'Alpha')"),
      5_000,
      'painel voltar aos nomes reais',
    )
    const voltou = await cdp.estado()
    assert.deepEqual(voltou.contas.map((c) => c.rotulo), ['Alpha', 'Beta'], 'nome real mudou no modo transmissao')

    // 6. Abrir com Windows: salva a opcao (no app de teste nao mexe no sistema).
    await cdp.eval(`(() => { const c = document.getElementById('abrir-com-windows'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).abrirComWindows === true, 5_000, 'ligar abrir com Windows')
    await cdp.eval(`(() => { const c = document.getElementById('abrir-com-windows'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await esperar(async () => (await cdp.estado()).abrirComWindows === false, 5_000, 'desligar abrir com Windows')

    // 7. Bloco do resumo: desenha totais e linhas, e Fechar esconde.
    await cdp.eval(`(() => {
      const base = appState
      appState = Object.assign({}, base, { resumo: { desde: Date.now() - 125000, ate: Date.now(), ms: 125000, contas: [
        { id: 'aaa11111', queda: 2, volta: 2, recarga: 1, login: 1 }
      ] } })
      render()
    })()`)
    const resumoHtml = await cdp.eval(`JSON.stringify({
      oculto: document.getElementById('resumo-bloco').hidden,
      texto: document.getElementById('resumo-conteudo').textContent
    })`)
    const rh = JSON.parse(resumoHtml)
    assert.equal(rh.oculto, false)
    assert.match(rh.texto, /Você ficou fora por 02:05\./)
    assert.match(rh.texto, /Quedas: 2 · Recargas: 1/)
    assert.match(rh.texto, /Alpha/)
    assert.match(rh.texto, /2 queda\(s\) · 2 volta\(s\) · 1 recarga\(s\) · 1 login/)
    await cdp.eval("document.getElementById('resumo-fechar').click()")
    await esperar(() => cdp.eval("document.getElementById('resumo-bloco').hidden === true"), 5_000, 'fechar resumo')

    // 8. Resumo de verdade: esconde a janela (como ir para a bandeja), espera e
    // reabre pela segunda instancia. O inspetor do processo principal chama
    // hide() na janela; funciona no Windows e no Linux.
    const alvoInsp = await esperar(
      async () => {
        const r = await fetch('http://127.0.0.1:' + portaInsp + '/json/list')
        const lista = await r.json()
        return lista[0]
      },
      10_000,
      'inspetor do processo principal',
    )
    const wsInsp = new WebSocket(alvoInsp.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      wsInsp.addEventListener('open', resolve)
      wsInsp.addEventListener('error', () => reject(new Error('falha no WebSocket do inspetor')))
    })
    const insp = new Cdp(wsInsp)
    await insp.send('Runtime.enable')
    const escondeu = await insp.eval(
      "process.mainModule.require('electron').BrowserWindow.getAllWindows()[0].hide()",
    )
    void escondeu
    wsInsp.close()
    await dormir(2200)
    segundo = spawn(
      electron,
      args.filter((a) => !a.startsWith('--remote-debugging-port') && !a.startsWith('--inspect=')),
      { cwd: raiz, env },
    )
    segundo.on('error', () => undefined)
    const comResumo = await esperar(async () => {
      const e = await cdp.estado()
      return e.resumo && e.resumo.ms >= 1500 ? e : null
    }, 20_000, 'resumo ao reabrir a janela')
    assert.equal(comResumo.resumo.contas.length, 0)
    const domResumo = await esperar(
      () => cdp.eval(`document.getElementById('resumo-bloco').hidden === false ? document.getElementById('resumo-conteudo').textContent : ''`),
      5_000,
      'bloco do resumo aparecer',
    )
    assert.match(domResumo, /Nenhuma conta caiu ou recarregou/)
    await cdp.eval("document.getElementById('resumo-fechar').click()")
    await esperar(async () => (await cdp.estado()).resumo === null, 5_000, 'limpar resumo no app')

    // 9. Estado final salvo no disco ao sair.
    assert.equal(cdp.excecoes.length, 0, 'erros no painel: ' + JSON.stringify(cdp.excecoes).slice(0, 500))
    await cdp.eval('window.idle.sair()').catch(() => undefined)
    await esperar(
      () => filho.exitCode !== null || filho.signalCode !== null,
      15_000,
      'app fechar',
    )
    const salvo = JSON.parse(fs.readFileSync(path.join(dir, 'estado.json'), 'utf8'))
    assert.equal(salvo.memoriaContaLimiteMb, 1024)
    assert.equal(salvo.discordWebhook, WEBHOOK)
    assert.equal(salvo.modoTransmissao, false)
    assert.equal(salvo.abrirComWindows, false)
    assert.equal(salvo.contas[0].rotulo, 'Alpha')
    console.log('FLUXO DE NOVIDADES OK (9 etapas)')
  } finally {
    encerrar()
  }
}

main().catch((erro) => {
  console.error('FLUXO DE NOVIDADES FALHOU:', erro.stack || erro.message || erro)
  process.exit(1)
})

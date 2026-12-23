const http = require('http')
const fs = require('fs')
const path = require('path')
const root = path.resolve(process.argv[2])
const types = {
  '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.exe': 'application/vnd.microsoft.portable-executable', '.css': 'text/css',
  '.md': 'text/markdown; charset=utf-8', '.json': 'application/json; charset=utf-8',
}
// Existe llms.txt e versão em Markdown.
const LINK = '</llms.txt>; rel="llms-txt"; type="text/plain", </index.md>; rel="alternate"; type="text/markdown"'

// Servidor MCP local: imita web/mcp/index.php para testar sem PHP.
// Os textos saem do mesmo dados.json que o servidor real usa.
const mcpDados = JSON.parse(fs.readFileSync(path.join(root, 'mcp-dados.json'), 'utf8'))
const VERSOES = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26']
const INFO = mcpDados.servidor
const META = { 'io.modelcontextprotocol/serverInfo': INFO }

function ferramentas() {
  return mcpDados.ferramentas.map((f) => ({
    name: f.name,
    title: f.title,
    description: f.description,
    inputSchema: f.inputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }))
}

function textoDaFerramenta(ferramenta, entrada) {
  if (!ferramenta.respostas) return ferramenta.texto || ''
  const perguntas = ferramenta.respostas.map((p) => p.pergunta)
  const alvo = String((entrada && entrada.pergunta) || '').trim().toLowerCase()
  if (alvo) {
    const achou = ferramenta.respostas.find((p) => p.pergunta.toLowerCase().includes(alvo))
    if (achou) return achou.pergunta + ' ' + achou.resposta
  }
  return perguntas.join('\n')
}

function trata(pedido) {
  const id = pedido.id === undefined ? null : pedido.id
  const params = pedido.params || {}
  const versao = (params._meta || {})['io.modelcontextprotocol/protocolVersion']
  const responde = (result) => ({ jsonrpc: '2.0', id, result })
  const falha = (code, message, data) => ({ jsonrpc: '2.0', id, error: data ? { code, message, data } : { code, message } })
  if (versao && !VERSOES.includes(versao)) {
    return falha(-32022, 'Unsupported protocol version', { supported: VERSOES, requested: versao })
  }
  switch (pedido.method) {
    case 'initialize':
      return responde({
        protocolVersion: VERSOES.includes(versao) ? versao : VERSOES[0],
        capabilities: { tools: {} },
        serverInfo: INFO,
        instructions: mcpDados.instrucoes,
      })
    case 'server/discover':
      return responde({
        resultType: 'complete', supportedVersions: VERSOES, capabilities: { tools: {} },
        _meta: META, instructions: mcpDados.instrucoes, ttlMs: 3600000, cacheScope: 'public',
      })
    case 'tools/list':
      return responde({ resultType: 'complete', tools: ferramentas(), _meta: META, ttlMs: 3600000, cacheScope: 'public' })
    case 'tools/call': {
      const ferramenta = mcpDados.ferramentas.find((f) => f.name === params.name)
      if (!ferramenta) return falha(-32602, 'Ferramenta desconhecida: ' + params.name)
      return responde({
        resultType: 'complete',
        content: [{ type: 'text', text: textoDaFerramenta(ferramenta, params.arguments || {}) }],
        isError: false, _meta: META,
      })
    }
    case 'ping':
      return responde({ resultType: 'complete', _meta: META })
    default:
      return falha(-32601, 'Método desconhecido: ' + pedido.method)
  }
}

function mcpHttp(req, res) {
  const cabecalhos = { 'Content-Type': 'application/json; charset=utf-8', Link: LINK }
  if (req.method !== 'POST') {
    res.writeHead(405, { ...cabecalhos, Allow: 'POST, OPTIONS' })
    return res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Use POST.' } }))
  }
  const partes = []
  req.on('data', (c) => partes.push(c))
  req.on('end', () => {
    let entrada
    try {
      entrada = JSON.parse(Buffer.concat(partes).toString('utf8'))
    } catch {
      res.writeHead(400, cabecalhos)
      return res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido.' } }))
    }
    const pedidos = Array.isArray(entrada) ? entrada : [entrada]
    const saida = pedidos.filter((p) => p && p.method && p.id !== undefined).map(trata)
    if (!saida.length) {
      res.writeHead(202, cabecalhos)
      return res.end()
    }
    res.writeHead(200, cabecalhos)
    res.end(JSON.stringify(Array.isArray(entrada) ? saida : saida[0]))
  })
}

http.createServer((req, res) => {
  let file = decodeURIComponent(req.url.split('?')[0])
  const aceita = req.headers.accept || ''
  // Só Markdown se o cliente não aceitar HTML.
  if (file === '/' && aceita.includes('text/markdown') && !aceita.includes('text/html')) file = '/index.md'

  // As páginas de Sobre e Contato têm versão em Markdown.
  if (aceita.includes('text/markdown') && !aceita.includes('text/html')) {
    if (/^\/(about|sobre(\.html)?)\/?$/.test(file)) file = '/sobre.md'
    if (/^\/(contact|contato(\.html)?)\/?$/.test(file)) file = '/contato.md'
  }

  const atalhos = {
    '/about': '/sobre.html',
    '/contact': '/contato.html',
    '/terms': '/termos.html',
    '/privacy': '/privacidade.html',
    '/guides': '/guias.html',
    '/requirements': '/requisitos.html',
    '/comparison': '/comparacao.html',
    '/changelog': '/changelog.html',
    '/author': '/autor.html',
    '/guide/four-accounts': '/guia-4-contas.html',
    '/guide/xp-per-hour': '/guia-xp.html',
    '/guide/live-bonus': '/guia-bonus-live.html',
    '/guide/install': '/guia-instalacao.html',
    '/guide/read-only': '/guia-seguranca.html',
    '/en': '/en/index.html',
    '/en/guides': '/en/guias.html',
    '/en/requirements': '/en/requisitos.html',
    '/en/comparison': '/en/comparacao.html',
    '/en/changelog': '/en/changelog.html',
    '/en/guide/install': '/en/guia-instalacao.html',
    '/en/guide/read-only': '/en/guia-seguranca.html',
    '/en/guide/four-accounts': '/en/guia-4-contas.html',
    '/en/guide/xp-per-hour': '/en/guia-xp.html',
    '/en/guide/live-bonus': '/en/guia-bonus-live.html',
    '/es': '/es/index.html',
    '/es/guias': '/es/guias.html',
    '/es/requisitos': '/es/requisitos.html',
    '/es/comparacion': '/es/comparacion.html',
    '/es/changelog': '/es/changelog.html',
    '/es/guia/instalacion': '/es/guia-instalacion.html',
    '/es/guia/solo-lectura': '/es/guia-seguridad.html',
    '/es/guia/cuatro-cuentas': '/es/guia-cuatro-cuentas.html',
    '/es/guia/xp-por-hora': '/es/guia-xp.html',
    '/es/guia/bono-directo': '/es/guia-bono-directo.html',
    '/streamers': '/programa-streamers.html',
  }
  // O endereço curto funciona com ou sem barra no fim.
  const curto = file.length > 1 ? file.replace(/\/$/, '') : file
  if (atalhos[curto]) file = atalhos[curto]
  if (file === '/mcp' || file === '/mcp/') return mcpHttp(req, res)
  if (file === '/mcp/server-card' || file === '/mcp/server-card/') file = '/server-card.json'

  if (file.endsWith('/')) file += 'index.html'
  // Instaladores e portateis ficam em publicacao-site/downloads/ (pasta enviada pelo deploy).
  const downloads = path.resolve(root, '..', 'publicacao-site', 'downloads')
  const full = file.startsWith('/downloads/') && fs.existsSync(path.join(downloads, path.basename(file)))
    ? path.join(downloads, path.basename(file))
    : path.join(root, file)
  if ((!full.startsWith(root) && !full.startsWith(downloads)) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
    return res.end(fs.readFileSync(path.join(root, '404.html')))
  }
  const stat = fs.statSync(full)
  res.writeHead(200, {
    'Content-Type': types[path.extname(full)] || 'application/octet-stream',
    'Content-Length': stat.size,
    Link: LINK,
  })
  if (req.method === 'HEAD') return res.end()
  fs.createReadStream(full).pipe(res)
}).listen(4791, '127.0.0.1', () => console.log('serving', root, 'on 4791'))

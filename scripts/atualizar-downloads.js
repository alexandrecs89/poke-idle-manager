// Gera, a partir de web/downloads.json, o trecho de download de:
//   web/index.html      (botao do topo, card, secao "Baixar", JSON-LD e MCP)
//   web/index.md
//   web/llms.txt
//   web/mcp-dados.json  (versao do servidor e ferramenta de download)
//
// Uso: node scripts/atualizar-downloads.js
//
// O texto gerado fica entre marcas. O resto de cada arquivo nao muda.
// Rode sempre que web/downloads.json mudar (o build-downloads.js chama sozinho).
const fs = require('node:fs')
const path = require('node:path')
const { blocoNovidades } = require('./novidades')

const raiz = path.resolve(__dirname, '..')
const SITE = 'https://pokeidlemanager.com'
const EDICOES = ['Multi', 'PIW', 'PI.IO']
const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]
const MARCA_HTML_INICIO = '<!-- downloads:inicio -->'
const MARCA_HTML_FIM = '<!-- downloads:fim -->'
const MARCA_JS_INICIO = '/* downloads:inicio */'
const MARCA_JS_FIM = '/* downloads:fim */'

function mb(item) {
  return String(item.megabytes).replace('.', ',')
}

function dataLonga(iso) {
  const [ano, mes, dia] = String(iso || '').split('-').map(Number)
  if (!ano || !mes || !dia) return ''
  return `${dia} de ${MESES[mes - 1]} de ${ano}`
}

function dadosDownloads(downloads) {
  const versao = String(downloads.versao || '')
  if (!/^\d+\.\d+\.\d+$/.test(versao)) throw new Error('downloads.json sem versão X.Y.Z')
  const porEdicao = {}
  for (const item of downloads.arquivos || []) {
    if (!EDICOES.includes(item.edicao)) continue
    porEdicao[item.edicao] = porEdicao[item.edicao] || {}
    porEdicao[item.edicao][item.tipo] = item
  }
  for (const edicao of EDICOES) {
    const par = porEdicao[edicao] || {}
    if (!par.instalador) throw new Error('downloads.json sem instalador de ' + edicao)
    if (!par.portatil) throw new Error('downloads.json sem portátil de ' + edicao)
  }
  return {
    versao,
    atualizadoEm: String(downloads.atualizadoEm || ''),
    Multi: porEdicao.Multi,
    PIW: porEdicao.PIW,
    'PI.IO': porEdicao['PI.IO'],
  }
}

function trocarBlocos(texto, inicio, fim, novos, arquivo) {
  const partes = texto.split(inicio)
  const achados = partes.length - 1
  if (achados !== novos.length) {
    throw new Error(
      arquivo + ': esperava ' + novos.length + ' marca "' + inicio + '", achei ' + achados,
    )
  }
  let saida = partes[0]
  for (let i = 0; i < novos.length; i += 1) {
    const parte = partes[i + 1]
    const pos = parte.indexOf(fim)
    if (pos === -1) throw new Error(arquivo + ': marca "' + inicio + '" sem "' + fim + '"')
    // Mantem a indentacao da linha da marca de fim.
    const antes = parte.slice(0, pos)
    const recuo = (antes.match(/\n([ \t]*)$/) || ['', ''])[1]
    saida += inicio + '\n' + novos[i].replace(/\n+$/, '') + '\n' + recuo + parte.slice(pos)
  }
  return saida
}

// Troca o valor de um campo JSON de texto ("campo": "valor") sem reformatar o arquivo.
function trocarCampoJsonTexto(texto, campo, valor, arquivo, desde = 0) {
  const alvo = '"' + campo + '": "'
  const inicio = texto.indexOf(alvo, desde)
  if (inicio === -1) throw new Error(arquivo + ': campo "' + campo + '" nao encontrado')
  let i = inicio + alvo.length
  while (i < texto.length) {
    if (texto[i] === '\\') { i += 2; continue }
    if (texto[i] === '"') break
    i += 1
  }
  const literal = JSON.stringify(valor)
  return texto.slice(0, inicio + ('"' + campo + '": ').length) + literal + texto.slice(i + 1)
}

function blocoIndexMd(d) {
  const linhas = []
  linhas.push(`Versão ${d.versao} para Windows 10 e 11, 64 bits. As três edições têm instalador de ${mb(d.Multi.instalador)} MB e versão portátil.`)
  linhas.push('')
  linhas.push(`- Poke Idle Manager (Multi, principal — PokeIdle.io e Poke Idle World): ${d.Multi.instalador.url}`)
  linhas.push('  SHA-256: `' + d.Multi.instalador.sha256 + '`')
  linhas.push(`- PIW (só Poke Idle World; mantém os dados da versão antiga): ${d.PIW.instalador.url}`)
  linhas.push('  SHA-256: `' + d.PIW.instalador.sha256 + '`')
  linhas.push(`- PI.IO (só PokeIdle.io): ${d['PI.IO'].instalador.url}`)
  linhas.push('  SHA-256: `' + d['PI.IO'].instalador.sha256 + '`')
  linhas.push('- Versões portáteis (não instalam; é só abrir o .exe):')
  linhas.push('  - Multi: ' + d.Multi.portatil.url)
  linhas.push('  - PIW: ' + d.PIW.portatil.url)
  linhas.push('  - PI.IO: ' + d['PI.IO'].portatil.url)
  linhas.push(`- Dados dos arquivos em JSON (versão, tamanho, data e SHA-256): ${SITE}/downloads.json`)
  linhas.push('- O instalador instala no Windows e cria um atalho no menu Iniciar.')
  linhas.push('- Para conferir o arquivo, use `Get-FileHash .\\' + d.Multi.instalador.nome + ' -Algorithm SHA256`.')
  return linhas.join('\n')
}

function blocoLlms(d) {
  const portateis = [d.Multi.portatil.url, d.PIW.portatil.url, d['PI.IO'].portatil.url].join(' , ')
  const linhas = []
  linhas.push(`Versão ${d.versao} para Windows 10 e 11, 64 bits.`)
  linhas.push('')
  linhas.push(`- Poke Idle Manager (Multi, principal — PokeIdle.io e Poke Idle World): ${d.Multi.instalador.url}`)
  linhas.push('- SHA-256 do Multi: ' + d.Multi.instalador.sha256)
  linhas.push(`- PIW (só Poke Idle World): ${d.PIW.instalador.url}`)
  linhas.push('- SHA-256 do PIW: ' + d.PIW.instalador.sha256)
  linhas.push(`- PI.IO (só PokeIdle.io): ${d['PI.IO'].instalador.url}`)
  linhas.push('- SHA-256 do PI.IO: ' + d['PI.IO'].instalador.sha256)
  linhas.push('- Versiones portatiles (no instalan; solo abren el .exe): ' + portateis)
  linhas.push('- Versões portáteis (não instalam; é só abrir o .exe): ' + portateis)
  linhas.push(`- Dados dos arquivos em JSON (versão, tamanho, data e SHA-256): ${SITE}/downloads.json`)
  return linhas.join('\n')
}

function blocoSecaoHtml(d) {
  const M = d.Multi.instalador
  const W = d.PIW.instalador
  const P = d['PI.IO'].instalador
  const rel = (item) => '/downloads/' + item.nome
  return `      <section id="download">
        <h2>Baixar</h2>
        <p class="lead">
          Versão ${d.versao} para Windows 10 e 11, 64 bits. O Poke Idle Manager é a versão principal e atende PokeIdle.io e Poke Idle World.
          As edições PIW e PI.IO são alternativas para quem joga só um dos jogos.
        </p>
        <div class="download">
          <div class="dl strong principal">
            <span class="tag">Principal · recomendado</span>
            <b>Poke Idle Manager (Multi) — PokeIdle.io e Poke Idle World</b>
            <span>O programa principal atende os dois jogos, com até 4 contas por jogo. Use esta versão se você joga PokeIdle.io, Poke Idle World ou os dois.</span>
            <a class="btn primary" href="${rel(M)}" download>Baixar Poke Idle Manager (.exe)</a>
            <small>Poke Idle Manager Multi Setup ${d.versao} · ${mb(M)} MB</small>
          </div>
          <div class="dl">
            <b>PIW — só Poke Idle World</b>
            <span>Versão separada para quem joga apenas o Poke Idle World. Usa a mesma pasta de dados da versão antiga e mantém suas contas.</span>
            <a class="btn" href="${rel(W)}" download>Baixar PIW (.exe)</a>
            <small>Poke Idle Manager PIW Setup ${d.versao} · ${mb(W)} MB</small>
          </div>
          <div class="dl">
            <b>PI.IO — só PokeIdle.io</b>
            <span>Versão separada para quem joga apenas o PokeIdle.io.</span>
            <a class="btn" href="${rel(P)}" download>Baixar PI.IO (.exe)</a>
            <small>Poke Idle Manager PI.IO Setup ${d.versao} · ${mb(P)} MB</small>
          </div>
        </div>
        <form
          id="escolha-download"
          class="box"
          style="margin-top: 12px"
          method="get"
          action="${rel(M)}"
          toolname="baixar_poke_idle_manager"
          tooldescription="Escolhe e baixa uma das três edições ${d.versao} do Poke Idle Manager para Windows 10 ou 11: Multi (PokeIdle.io e Poke Idle World), PIW (Poke Idle World) ou PI.IO (PokeIdle.io). Grátis."
        >
          <h3>Escolher e baixar</h3>
          <p>Três edições, mesma versão ${d.versao}. Multi é a principal e atende os dois jogos. Todos os botões baixam o instalador na hora.</p>
          <p style="display: flex; gap: 8px; flex-wrap: wrap; margin: 0">
            <button class="btn primary" type="submit" name="versao" value="multi">Baixar Multi (.exe)</button>
            <button
              class="btn"
              type="submit"
              name="versao"
              value="piw"
              formaction="${rel(W)}"
            >Baixar PIW (.exe)</button>
            <button
              class="btn"
              type="submit"
              name="versao"
              value="pio"
              formaction="${rel(P)}"
            >Baixar PI.IO (.exe)</button>
          </p>
        </form>

        <div class="box" style="margin-top: 12px">
          <h3>Versão portátil (.exe sem instalação)</h3>
          <p>Não instala nem cria atalho: é só abrir o arquivo. Tem as mesmas funções do instalador.</p>
          <p style="display: flex; gap: 8px; flex-wrap: wrap; margin: 0">
            <a class="btn" href="${rel(d.Multi.portatil)}" download>Multi portátil (.exe)</a>
            <a class="btn" href="${rel(d.PIW.portatil)}" download>PIW portátil (.exe)</a>
            <a class="btn" href="${rel(d['PI.IO'].portatil)}" download>PI.IO portátil (.exe)</a>
          </p>
        </div>

        <div class="box" style="margin-top: 12px">
          <h3>O Windows mostrou um aviso azul?</h3>
          <p>
            O app ainda não tem assinatura digital paga, então o Windows SmartScreen avisa na primeira vez.
            Clique em <strong>Mais informações</strong> e depois em <strong>Executar assim mesmo</strong>.
            O arquivo é o mesmo que está nesta página.
          </p>
          <p class="note">Confira o arquivo baixado (SHA-256):</p>
          <p class="note" style="overflow-wrap: anywhere">
            Multi: <code>${M.sha256}</code><br />
            PIW: <code>${W.sha256}</code><br />
            PI.IO: <code>${P.sha256}</code>
          </p>
          <p class="note">
            No Windows, abra o PowerShell na pasta do arquivo e rode
            <code>Get-FileHash .\\${M.nome} -Algorithm SHA256</code>.
          </p>
          <p class="note">
            Dá para conferir o arquivo no próprio navegador, sem instalar nada:
            abra <a href="/verify">conferir SHA-256</a>.
          </p>
          <p class="note">
            O app tem um apoio opcional por compartilhamento de banda, desligado por padrão.
            Veja a <a href="/privacy">página de privacidade</a>.
          </p>
        </div>
      </section>`
}

function blocoMcpHtml(d) {
  const M = d.Multi.instalador
  const W = d.PIW.instalador
  const P = d['PI.IO'].instalador
  return `            name: 'pim_links_de_download',
            description: 'Retorna os links dos três instaladores ${d.versao} do app (Multi, PIW e PI.IO) e os códigos SHA-256 para conferir os arquivos.',
            inputSchema: { type: 'object', properties: {}, additionalProperties: false },
            execute: async () => ({
              content: [{
                type: 'text',
                text: [
                  'Multi (PokeIdle.io + Poke Idle World): ${M.url}',
                  'SHA-256: ${M.sha256}',
                  'PIW (Poke Idle World): ${W.url}',
                  'SHA-256: ${W.sha256}',
                  'PI.IO (PokeIdle.io): ${P.url}',
                  'SHA-256: ${P.sha256}',
                ].join('\\n'),
              }],
            }),`
}

function atualizar({ webDir = path.join(raiz, 'web') } = {}) {
  const json = path.join(webDir, 'downloads.json')
  const downloads = JSON.parse(fs.readFileSync(json, 'utf8'))
  const d = dadosDownloads(downloads)
  const rel = (item) => '/downloads/' + item.nome
  const saida = []

  // ------------------------------------------------------------ index.md
  const mdPath = path.join(webDir, 'index.md')
  let md = fs.readFileSync(mdPath, 'utf8')
  md = trocarBlocos(md, MARCA_HTML_INICIO, MARCA_HTML_FIM, [blocoIndexMd(d)], 'index.md')
  const data = dataLonga(d.atualizadoEm)
  if (data) {
    md = md.replace(/^Última atualização: .*$/m, 'Última atualização: ' + data + '.')
  }
  fs.writeFileSync(mdPath, md)
  saida.push('OK   index.md — download da versão ' + d.versao + (data ? ' e data ' + d.atualizadoEm : ''))

  // ------------------------------------------------------------ llms.txt
  const llmsPath = path.join(webDir, 'llms.txt')
  const llms = trocarBlocos(
    fs.readFileSync(llmsPath, 'utf8'),
    MARCA_HTML_INICIO,
    MARCA_HTML_FIM,
    [blocoLlms(d)],
    'llms.txt',
  )
  fs.writeFileSync(llmsPath, llms)
  saida.push('OK   llms.txt — download da versão ' + d.versao)

  // ------------------------------------------------------- mcp-dados.json
  const mcpPath = path.join(webDir, 'mcp-dados.json')
  let mcp = fs.readFileSync(mcpPath, 'utf8')
  mcp = mcp.replace(
    /("servidor":\s*\{[\s\S]*?"version":\s*")[^"]*(")/,
    (_, antes, depois) => antes + d.versao + depois,
  )
  const M = d.Multi.instalador
  const W = d.PIW.instalador
  const P = d['PI.IO'].instalador
  const portateis = [d.Multi.portatil.url, d.PIW.portatil.url, d['PI.IO'].portatil.url].join(' , ')
  const textoMcp = [
    'Multi (PokeIdle.io + Poke Idle World, principal): ' + M.url,
    'SHA-256: ' + M.sha256,
    'PIW (Poke Idle World): ' + W.url,
    'SHA-256: ' + W.sha256,
    'PI.IO (PokeIdle.io): ' + P.url,
    'SHA-256: ' + P.sha256,
    'Portáteis: ' + portateis,
  ].join('\n')
  mcp = trocarCampoJsonTexto(
    mcp,
    'description',
    `Retorna os links dos três instaladores ${d.versao} do app (Multi, PIW e PI.IO), das versões portáteis e os códigos SHA-256 para conferir os arquivos.`,
    'mcp-dados.json',
    mcp.indexOf('"pim_links_de_download"'),
  )
  mcp = trocarCampoJsonTexto(
    mcp,
    'texto',
    textoMcp,
    'mcp-dados.json',
    mcp.indexOf('"pim_links_de_download"'),
  )
  JSON.parse(mcp)
  fs.writeFileSync(mcpPath, mcp)
  saida.push('OK   mcp-dados.json — versão ' + d.versao + ' e ferramenta de download')

  // --------------------------------------------------------- index.html
  const htmlPath = path.join(webDir, 'index.html')
  let html = fs.readFileSync(htmlPath, 'utf8')
  html = html.replace(
    /("softwareVersion":\s*")[^"]*(")/,
    (_, a, b) => a + d.versao + b,
  )
  html = html.replace(
    /("fileSize":\s*")[^"]*(")/,
    (_, a, b) => a + String(M.bytes) + b,
  )
  html = html.replace(
    /("downloadUrl":\s*")[^"]*(")/,
    (_, a, b) => a + M.url + b,
  )
  html = trocarBlocos(
    html,
    MARCA_HTML_INICIO,
    MARCA_HTML_FIM,
    [
      `            <a class="btn primary" href="${rel(M)}" download>Baixar Poke Idle Manager</a>`,
      `            <span>Instalador ${d.versao}, aviso do Windows SmartScreen e SHA-256.</span>`,
      blocoSecaoHtml(d),
    ],
    'index.html',
  )
  html = trocarBlocos(
    html,
    MARCA_JS_INICIO,
    MARCA_JS_FIM,
    [blocoMcpHtml(d)],
    'index.html',
  )
  if (html.includes('<!-- novidades:inicio -->')) {
    html = trocarBlocos(
      html,
      '<!-- novidades:inicio -->',
      '<!-- novidades:fim -->',
      [blocoNovidades('pt', webDir)],
      'index.html',
    )
  }
  fs.writeFileSync(htmlPath, html)
  saida.push('OK   index.html — topo, card, seção Baixar, JSON-LD, MCP e novidades na versão ' + d.versao)

  // ------------------------------------ server-card e .well-known (mesma versao)
  const cardPath = path.join(webDir, 'server-card.json')
  if (fs.existsSync(cardPath)) {
    const card = JSON.parse(fs.readFileSync(cardPath, 'utf8'))
    card.version = d.versao
    if (card.serverInfo && typeof card.serverInfo === 'object') card.serverInfo.version = d.versao
    const textoCard = JSON.stringify(card, null, 2) + '\n'
    fs.writeFileSync(cardPath, textoCard)
    const wellKnown = path.join(webDir, '.well-known', 'mcp', 'server-card.json')
    if (fs.existsSync(wellKnown)) fs.writeFileSync(wellKnown, textoCard)
    saida.push('OK   server-card.json e .well-known/mcp/server-card.json na versão ' + d.versao)
  }

  // ------------------------------------------ LEIA-ANTES-DE-PUBLICAR.txt
  const leiaPath = path.join(webDir, 'LEIA-ANTES-DE-PUBLICAR.txt')
  if (fs.existsSync(leiaPath)) {
    const exes = (downloads.arquivos || []).map((a) => '    ' + a.nome).join('\n')
    const leia = `PUBLICAR NA HOSTINGER — passo a passo
=====================================

Versao atual: ${d.versao} (tres edicoes: Multi, PIW e PI.IO), instalador e portatil.

Envio por FTP
-------------
O deploy usa o arquivo local deploy.env (fora do Git), com os dados da Hostinger:
  HOSTINGER_FTP_HOST=ftp.pokeidlemanager.com
  HOSTINGER_FTP_USER=usuario
  HOSTINGER_FTP_PASS=senha
  HOSTINGER_FTP_DIR=domains/pokeidlemanager.com/public_html
  HOSTINGER_FTP_SECURE=ftp

Comandos:
  node scripts/build-pages.js       -> gera as paginas PT/EN/ES e o sitemap.xml
  node scripts/publicar.js          -> confere, envia so o que mudou, verifica no ar e registra
  node scripts/publicar.js --all    -> envia tambem os 6 executaveis e os 3 latest*.json
  node scripts/publicar.js --dry    -> mostra o plano sem enviar
  node scripts/publicar.js --rollback <id> -> reenvia o backup de uma publicacao

O que o envio faz:
  1. Roda check-dados.js, check-versoes.js e check-publicacao.js antes de enviar.
  2. Pede confirmacao (digite SIM). Use --sim so quando tiver certeza.
  3. Envia so os arquivos que mudaram (manifesto .deploy-manifest.json, fora do Git).
  4. Guarda backup dos arquivos pequenos sobrescritos em backups/publicacao/<id>/.
  5. Confere no ar a pagina inicial, downloads.json, latest*.json e sitemap.xml.
  6. Anota cada publicacao em backups/publicacao/registro.jsonl.

Ordem do --all:
  1. Instaladores de publicacao-site/downloads/ (PokeIdleManager-*-Setup-${d.versao}.exe)
  2. Portateis de publicacao-site/downloads/ (PokeIdleManager-*-Portable-${d.versao}.exe)
  3. JSONs latest-principal.json, latest.json e latest-pio.json (sempre por ultimo)
As pastas downloads/, downloads-teste/ etc. na raiz de web/ nunca sao enviadas.

Arquivos desta versao:
${exes}

Alterar a lista de parceiros: use o painel do site (/painel), nao edite dados.json a mao.
`
    fs.writeFileSync(leiaPath, leia)
    saida.push('OK   LEIA-ANTES-DE-PUBLICAR.txt na versão ' + d.versao)
  }

  return saida
}

if (require.main === module) {
  try {
    for (const linha of atualizar()) console.log(linha)
  } catch (erro) {
    console.error('FALHA', erro.message)
    process.exit(1)
  }
}

module.exports = { atualizar }

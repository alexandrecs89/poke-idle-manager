// Confere se a versao do app e a mesma no pacote, no site e nos arquivos
// de atualizacao das tres edicoes.
//
// Uso: node scripts/check-versoes.js
//
// Ele falha quando:
//   - a versao do multijogos/package.json nao e X.Y.Z;
//   - web/downloads.json tem outra versao ou nao lista os 6 arquivos;
//   - um arquivo do downloads.json nao tem nome, link, tamanho ou sha256 certo;
//   - latest.json, latest-principal.json ou latest-pio.json diverge da versao
//     ou nao aponta para o instalador da sua edicao;
//   - o changelog em PT, EN ou ES nao cita a versao;
//   - qualquer pagina do site (HTML e Markdown, em PT, EN e ES, e o llms.txt)
//     cita versao de outra versao, link de download antigo ou sha256 antigo;
//   - uma pagina que mostra os instaladores (inicio em PT, EN e ES, guia de
//     instalacao em PT, EN e ES, index.md, llms.txt e mcp-dados.json) nao cita
//     a versao atual ou algum dos tres sha256 atuais;
//   - a data de "Ultima atualizacao" do web/index.md nao e a do downloads.json.
//
// O changelog fica fora da regra de versao unica: ele lista o historico.
const fs = require('node:fs')
const path = require('node:path')

const raizMulti = path.resolve(__dirname, '..')
const web = path.resolve(raizMulti, '..', 'web')
const BASE_DOWNLOAD = 'https://pokeidlemanager.com/downloads/'
const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]
const CHANGELOGS = ['changelog.html', 'en/changelog.html', 'es/changelog.html']
// Paginas que mostram os instaladores. Elas precisam citar a versao atual e
// os tres sha256 atuais. As demais paginas so nao podem citar dado antigo.
const COM_DOWNLOAD = [
  'index.html',
  'en/index.html',
  'es/index.html',
  'guia-instalacao.html',
  'en/guia-instalacao.html',
  'es/guia-instalacion.html',
  'index.md',
  'llms.txt',
  'mcp-dados.json',
]

let falhas = 0
function ok(cond, texto) {
  console.log((cond ? 'OK   ' : 'FALHA ') + texto)
  if (!cond) falhas += 1
}

function lerJson(arquivo, rotulo) {
  try {
    return JSON.parse(fs.readFileSync(arquivo, 'utf8'))
  } catch (erro) {
    ok(false, rotulo + ' nao e um JSON valido: ' + erro.message)
    return null
  }
}

// Todas as paginas publicadas: HTML e Markdown (inclusive en/ e es/).
function listarPaginas(webDir) {
  const paginas = []
  function andar(dir, base) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = base ? base + '/' + item.name : item.name
      const cheio = path.join(dir, item.name)
      if (item.isDirectory()) andar(cheio, rel)
      else if (/\.(html|md)$/i.test(item.name)) paginas.push(rel)
    }
  }
  if (fs.existsSync(webDir)) andar(webDir, '')
  return paginas.sort()
}

function main() {
  const pacote = lerJson(path.join(raizMulti, 'package.json'), 'multijogos/package.json') || {}
  const versao = String(pacote.version || '')
  ok(/^\d+\.\d+\.\d+$/.test(versao), 'package.json version = ' + versao)

  const edicoes =
    lerJson(path.join(raizMulti, 'src', 'edicoes.json'), 'src/edicoes.json') || {}
  const ids = Object.keys(edicoes)
  ok(ids.length === 3, 'edicoes.json tem 3 edicoes')

  const downloads = lerJson(path.join(web, 'downloads.json'), 'web/downloads.json') || {}
  ok(downloads.versao === versao, 'downloads.json versao = ' + (downloads.versao || 'ausente'))

  const arquivos = Array.isArray(downloads.arquivos) ? downloads.arquivos : []
  ok(
    arquivos.length === ids.length * 2,
    'downloads.json lista ' + arquivos.length + ' arquivos (esperado ' + ids.length * 2 + ')',
  )

  for (const id of ids) {
    const edicao = edicoes[id]
    for (const tipo of ['Setup', 'Portable']) {
      const nome = edicao.artefato + '-' + tipo + '-' + versao + '.exe'
      const item = arquivos.find((a) => a && a.nome === nome)
      ok(Boolean(item), 'downloads.json lista ' + nome)
      if (!item) continue
      ok(item.url === BASE_DOWNLOAD + nome, 'link de ' + nome)
      ok(/^[0-9a-f]{64}$/.test(String(item.sha256 || '')), 'sha256 de ' + nome)
      ok(Number(item.bytes) > 0, 'tamanho de ' + nome)
    }

    const nomeLatest = String(edicao.atualizacaoUrl || '').split('/').pop()
    ok(Boolean(nomeLatest), 'edicao ' + id + ' tem arquivo de atualizacao')
    if (!nomeLatest) continue
    const latest = lerJson(path.join(web, nomeLatest), 'web/' + nomeLatest)
    if (!latest) continue
    ok(latest.version === versao, nomeLatest + ' version = ' + (latest.version || 'ausente'))
    const setup = arquivos.find(
      (a) => a && a.nome === edicao.artefato + '-Setup-' + versao + '.exe',
    )
    if (setup) {
      ok(latest.url === setup.url, nomeLatest + ' aponta para ' + setup.nome)
      ok(
        latest.sha256 === setup.sha256 && /^[0-9a-f]{64}$/.test(String(latest.sha256 || '')),
        nomeLatest + ' sha256 igual ao de ' + setup.nome,
      )
      ok(Number(latest.bytes) === Number(setup.bytes), nomeLatest + ' tamanho igual ao de ' + setup.nome)
    } else {
      ok(false, nomeLatest + ' sem instalador correspondente em downloads.json')
    }
  }

  for (const arquivo of CHANGELOGS) {
    const caminho = path.join(web, arquivo)
    if (!fs.existsSync(caminho)) {
      ok(false, 'web/' + arquivo + ' nao existe')
      continue
    }
    const texto = fs.readFileSync(caminho, 'utf8')
    ok(texto.includes(versao), 'web/' + arquivo + ' cita a versao ' + versao)
  }

  // Novidades da versao, cartoes MCP e o LEIA-ANTES seguem a mesma versao.
  const novPath = path.join(web, 'novidades.json')
  if (fs.existsSync(novPath)) {
    const nov = lerJson(novPath, 'web/novidades.json') || {}
    ok(nov.versao === versao, 'web/novidades.json versao = ' + (nov.versao || 'ausente'))
  }
  for (const rel of ['server-card.json', '.well-known/mcp/server-card.json']) {
    const arquivo = path.join(web, rel)
    if (!fs.existsSync(arquivo)) {
      ok(false, 'web/' + rel + ' nao existe')
      continue
    }
    const card = lerJson(arquivo, 'web/' + rel) || {}
    ok(
      card.version === versao && Boolean(card.serverInfo) && card.serverInfo.version === versao,
      'web/' + rel + ' versao = ' + (card.version || 'ausente'),
    )
  }
  const leiaPath = path.join(web, 'LEIA-ANTES-DE-PUBLICAR.txt')
  if (fs.existsSync(leiaPath)) {
    const leia = fs.readFileSync(leiaPath, 'utf8')
    ok(leia.includes('Versao atual: ' + versao), 'web/LEIA-ANTES-DE-PUBLICAR.txt cita a versao ' + versao)
  }

  // ------------------------------------------------------------- paginas
  const instaladores = {}
  for (const id of ids) {
    const nome = edicoes[id].artefato + '-Setup-' + versao + '.exe'
    const item = arquivos.find((a) => a && a.nome === nome)
    if (item) instaladores[id] = item
  }
  const hashesAtuais = new Set(arquivos.map((a) => String((a && a.sha256) || '')))
  const nomesAtuais = new Set(arquivos.map((a) => String((a && a.nome) || '')))

  const paginas = listarPaginas(web)
  if (fs.existsSync(path.join(web, 'llms.txt'))) paginas.push('llms.txt')
  if (fs.existsSync(path.join(web, 'mcp-dados.json'))) paginas.push('mcp-dados.json')

  for (const arquivo of paginas) {
    const caminho = path.join(web, arquivo)
    if (!fs.existsSync(caminho)) {
      ok(false, 'web/' + arquivo + ' nao existe')
      continue
    }
    const texto = fs.readFileSync(caminho, 'utf8')
    const ehHtml = arquivo.endsWith('.html')
    const ehChangelog = CHANGELOGS.includes(arquivo)
    const precisaDownload = COM_DOWNLOAD.includes(arquivo)

    // Versao: todo X.Y.Z da pagina tem que ser a atual. No HTML, sai antes o
    // desenho SVG e os separadores de milhar (1.284.500), que nao sao versao.
    let versoes = []
    let versoesFora = []
    let temVersaoAtual = false
    if (!ehChangelog) {
      let limpo = texto
      if (ehHtml) limpo = limpo.replace(/<svg[\s\S]*?<\/svg>/g, ' ')
      limpo = limpo.replace(/\b\d{1,3}(?:\.\d{3})+\b/g, ' ')
      versoes = [...new Set(limpo.match(/\b\d+\.\d+\.\d+\b/g) || [])]
      versoesFora = versoes.filter((v) => v !== versao)
      temVersaoAtual = versoes.includes(versao)
    }

    // Links de download: o arquivo citado tem que ser da versao atual.
    const links = [...new Set(texto.match(/\/downloads\/[^"'\s)]+\.exe/g) || [])]
    const linksFora = links.filter((link) => {
      const nome = link.split('/').pop()
      return !(nomesAtuais.has(nome) && nome.endsWith('-' + versao + '.exe'))
    })

    // SHA-256: nenhum hash de outra versao.
    const hashes = [...new Set(texto.match(/\b[0-9a-f]{64}\b/g) || [])]
    const hashesFora = hashes.filter((h) => !hashesAtuais.has(h))

    // Pagina sem download e sem versao nao tem o que conferir.
    if (
      !precisaDownload &&
      versoes.length === 0 &&
      links.length === 0 &&
      hashes.length === 0
    ) {
      continue
    }

    if (!ehChangelog) {
      ok(
        (!precisaDownload || temVersaoAtual) && versoesFora.length === 0,
        'web/' + arquivo + ' cita so a versao ' + versao +
          (versoesFora.length
            ? ' (achei ' + versoesFora.join(', ') + ')'
            : !temVersaoAtual
              ? ' (nao cita a versao)'
              : ''),
      )
    }

    if (precisaDownload || links.length > 0) {
      ok(
        links.length > 0 && linksFora.length === 0,
        'web/' + arquivo + ' so usa links da versao ' + versao +
          (linksFora.length ? ' (achei ' + linksFora.join(', ') + ')' : ''),
      )
    }

    if (precisaDownload || hashes.length > 0) {
      ok(
        hashesFora.length === 0,
        'web/' + arquivo + ' nao cita sha256 antigo' +
          (hashesFora.length ? ' (achei ' + hashesFora.join(', ') + ')' : ''),
      )
    }

    if (precisaDownload) {
      for (const id of Object.keys(instaladores)) {
        ok(
          hashes.includes(instaladores[id].sha256),
          'web/' + arquivo + ' cita o sha256 do instalador ' + id,
        )
      }
    }
  }

  // A data de "Ultima atualizacao" do index.md sai do downloads.json.
  const dataIso = String(downloads.atualizadoEm || '')
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataIso) && fs.existsSync(path.join(web, 'index.md'))) {
    const [ano, mes, dia] = dataIso.split('-').map(Number)
    const esperada = dia + ' de ' + MESES[mes - 1] + ' de ' + ano + '.'
    const texto = fs.readFileSync(path.join(web, 'index.md'), 'utf8')
    const linha = (texto.match(/^Última atualização: (.+)$/m) || [])[1] || ''
    ok(linha === esperada, 'web/index.md Ultima atualizacao = ' + (linha || 'ausente'))
  } else {
    ok(false, 'downloads.json sem atualizadoEm XXXX-XX-XX')
  }

  if (falhas) {
    console.log('VERSAO: ' + falhas + ' falha(s)')
    process.exit(1)
  }
  console.log('VERSAO OK (' + versao + ')')
}

main()

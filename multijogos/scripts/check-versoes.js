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
//   - web/index.html, web/index.md, web/llms.txt ou web/mcp-dados.json cita
//     versao, link de download ou sha256 de outra versao, ou nao cita os tres
//     instaladores atuais;
//   - a data de "Ultima atualizacao" do web/index.md nao e a do downloads.json.
const fs = require('node:fs')
const path = require('node:path')

const raizMulti = path.resolve(__dirname, '..')
const web = path.resolve(raizMulti, '..', 'web')
const BASE_DOWNLOAD = 'https://pokeidlemanager.com/downloads/'
const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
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

  for (const arquivo of ['changelog.html', 'en/changelog.html', 'es/changelog.html']) {
    const caminho = path.join(web, arquivo)
    if (!fs.existsSync(caminho)) {
      ok(false, 'web/' + arquivo + ' nao existe')
      continue
    }
    const texto = fs.readFileSync(caminho, 'utf8')
    ok(texto.includes(versao), 'web/' + arquivo + ' cita a versao ' + versao)
  }

  // Pagina inicial em PT, index.md, llms.txt e mcp-dados.json: nao podem ficar
  // para tras na versao, nos links de download nem nos sha256.
  const instaladores = {}
  for (const id of ids) {
    const nome = edicoes[id].artefato + '-Setup-' + versao + '.exe'
    const item = arquivos.find((a) => a && a.nome === nome)
    if (item) instaladores[id] = item
  }
  const hashesAtuais = new Set(arquivos.map((a) => String((a && a.sha256) || '')))
  const nomesAtuais = new Set(arquivos.map((a) => String((a && a.nome) || '')))

  for (const [arquivo, ehHtml] of [
    ['index.html', true],
    ['index.md', false],
    ['llms.txt', false],
    ['mcp-dados.json', false],
  ]) {
    const caminho = path.join(web, arquivo)
    if (!fs.existsSync(caminho)) {
      ok(false, 'web/' + arquivo + ' nao existe')
      continue
    }
    const texto = fs.readFileSync(caminho, 'utf8')

    // Versao: todo X.Y.Z do arquivo tem que ser a atual. No HTML, sai antes o
    // desenho SVG e os separadores de milhar (1.284.500), que nao sao versao.
    let limpo = texto
    if (ehHtml) limpo = limpo.replace(/<svg[\s\S]*?<\/svg>/g, ' ')
    limpo = limpo.replace(/\b\d{1,3}(?:\.\d{3})+\b/g, ' ')
    const versoes = [...new Set(limpo.match(/\b\d+\.\d+\.\d+\b/g) || [])]
    const versoesFora = versoes.filter((v) => v !== versao)
    ok(
      versoes.includes(versao) && versoesFora.length === 0,
      'web/' + arquivo + ' cita so a versao ' + versao +
        (versoesFora.length ? ' (achei ' + versoesFora.join(', ') + ')' : ''),
    )

    // Links de download: o arquivo citado tem que ser da versao atual.
    const links = [...new Set(texto.match(/\/downloads\/[^"'\s)]+\.exe/g) || [])]
    const linksFora = links.filter((link) => {
      const nome = link.split('/').pop()
      return !(nomesAtuais.has(nome) && nome.endsWith('-' + versao + '.exe'))
    })
    ok(
      links.length > 0 && linksFora.length === 0,
      'web/' + arquivo + ' so usa links da versao ' + versao +
        (linksFora.length ? ' (achei ' + linksFora.join(', ') + ')' : ''),
    )

    // SHA-256: nenhum hash de outra versao; os tres instaladores tem que aparecer.
    const hashes = [...new Set(texto.match(/\b[0-9a-f]{64}\b/g) || [])]
    const hashesFora = hashes.filter((h) => !hashesAtuais.has(h))
    ok(
      hashesFora.length === 0,
      'web/' + arquivo + ' nao cita sha256 antigo' +
        (hashesFora.length ? ' (achei ' + hashesFora.join(', ') + ')' : ''),
    )
    for (const id of Object.keys(instaladores)) {
      ok(
        hashes.includes(instaladores[id].sha256),
        'web/' + arquivo + ' cita o sha256 do instalador ' + id,
      )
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

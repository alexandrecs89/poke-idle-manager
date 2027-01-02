// Bloco "Novidades da versao" para a pagina inicial, lido de web/novidades.json.
//
// Uso:
//   const { blocoNovidades, lerNovidades } = require('./novidades')
//   blocoNovidades('pt')  -> HTML pronto (string)
//
// A fonte e um arquivo so (web/novidades.json) com os itens em PT, EN e ES.
// O check-versoes.js confere que a versao do arquivo e a versao do site.
const fs = require('node:fs')
const path = require('node:path')

const webDir = path.resolve(__dirname, '..', 'web')

function escapar(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function lerNovidades(dir = webDir) {
  const arquivo = path.join(dir, 'novidades.json')
  if (!fs.existsSync(arquivo)) return null
  const dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'))
  if (!/^\d+\.\d+\.\d+$/.test(String(dados.versao || ''))) {
    throw new Error('web/novidades.json sem versao X.Y.Z')
  }
  return dados
}

const TEXTOS = {
  pt: {
    titulo: (v) => `Novidades da versão ${v}`,
    mais: 'Ver o histórico de versões',
    link: '/changelog',
    classe: '',
  },
  en: {
    titulo: (v) => `What is new in version ${v}`,
    mais: 'See the full changelog',
    link: '/en/changelog',
    classe: ' en',
  },
  es: {
    titulo: (v) => `Novedades de la versión ${v}`,
    mais: 'Ver el historial de versiones',
    link: '/es/changelog',
    classe: ' es',
  },
}

function blocoNovidades(idioma = 'pt', dir = webDir) {
  const dados = lerNovidades(dir)
  if (!dados) return ''
  const itens = Array.isArray(dados[idioma]) ? dados[idioma] : []
  if (!itens.length) return ''
  const t = TEXTOS[idioma] || TEXTOS.pt
  return `      <section id="novidades" class="novidades">
        <h2>${escapar(t.titulo(dados.versao))}</h2>
        <ul>
${itens.map((item) => `          <li>${escapar(item)}</li>`).join('\n')}
        </ul>
        <p><a href="${t.link}">${escapar(t.mais)}</a></p>
      </section>`
}

module.exports = { lerNovidades, blocoNovidades }

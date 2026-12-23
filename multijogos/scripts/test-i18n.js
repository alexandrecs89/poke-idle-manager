// Confere os textos do painel em portugues, ingles e espanhol:
//   - cada chave do dicionario tem traducao em EN e ES;
//   - os marcadores {0}, {1}... batem entre os tres idiomas;
//   - todo texto T('...') usado nos arquivos app*.js existe no dicionario;
//   - trocar o idioma devolve o texto certo e chama os ouvintes.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const raiz = path.resolve(__dirname, '..')
const fonte = fs.readFileSync(path.join(raiz, 'renderer', 'i18n.js'), 'utf8')
const app = fs
  .readdirSync(path.join(raiz, 'renderer'))
  .filter((nome) => /^app.*\.js$/.test(nome))
  .map((nome) => fs.readFileSync(path.join(raiz, 'renderer', nome), 'utf8'))
  .join('\n')

// Avalia o i18n.js com um DOM falso e guarda o dicionario para inspecao.
const fonteTeste = fonte.replace('window.IDLE_I18N = {', 'window.__DIC = DIC;\n  window.IDLE_I18N = {')
const ouvintes = []
const falsoLocalStorage = {
  dados: {},
  getItem(k) {
    return this.dados[k] || null
  },
  setItem(k, v) {
    this.dados[k] = String(v)
  },
}
const janela = {}
const corpoFalso = {
  nodeType: 1,
  attributes: [],
  getAttribute() {
    return null
  },
  setAttribute() {},
}
const documento = {
  documentElement: { lang: '' },
  addEventListener() {},
  getElementById() {
    return null
  },
  body: corpoFalso,
  createElement() {
    return { attributes: [], getAttribute: () => null, setAttribute() {} }
  },
  createTreeWalker() {
    return { nextNode: () => null }
  },
}
vm.runInNewContext(fonteTeste, {
  window: janela,
  document: documento,
  localStorage: falsoLocalStorage,
  NodeFilter: { SHOW_TEXT: 4, SHOW_ELEMENT: 1 },
  console,
})
const i18n = janela.IDLE_I18N
const dic = janela.__DIC
assert.ok(i18n && dic, 'i18n.js nao carregou')

const chaves = Object.keys(dic)
assert.ok(chaves.length > 100, 'dicionario pequeno: ' + chaves.length)

let problemas = 0
function conferir(cond, texto) {
  if (!cond) {
    problemas += 1
    console.log('FALHA ' + texto)
  }
}

for (const chave of chaves) {
  const par = dic[chave]
  conferir(Array.isArray(par) && par.length === 2, 'par de traducoes em ' + JSON.stringify(chave))
  if (!Array.isArray(par) || par.length !== 2) continue
  conferir(typeof par[0] === 'string' && par[0].trim().length > 0, 'ingles vazio em ' + JSON.stringify(chave))
  conferir(typeof par[1] === 'string' && par[1].trim().length > 0, 'espanhol vazio em ' + JSON.stringify(chave))
  const marcadores = (chave.match(/\{\d+\}/g) || []).sort().join(',')
  for (const [indice, traducao] of par.entries()) {
    const outros = (String(traducao).match(/\{\d+\}/g) || []).sort().join(',')
    conferir(
      marcadores === outros,
      'marcadores diferentes em ' + JSON.stringify(chave) + ' (' + (indice ? 'es' : 'en') + ')',
    )
  }
}

// Todo T('texto') dos arquivos app*.js precisa estar no dicionario.
const usados = new Set()
const re = /\bT\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g
let m
while ((m = re.exec(app))) {
  let texto = m[2]
  try {
    texto = JSON.parse('"' + texto.replace(/"/g, '\\"') + '"')
  } catch {
    // mantem o texto como esta
  }
  usados.add(texto)
}
for (const texto of usados) {
  conferir(Object.prototype.hasOwnProperty.call(dic, texto), 'sem traducao para T(' + JSON.stringify(texto) + ')')
}

// Troca de idioma e textos com marcadores.
i18n.definir('en')
assert.equal(i18n.tr('Recarregar'), 'Reload')
assert.equal(i18n.tr('Versão {0} disponível.', '0.3.0'), 'Version 0.3.0 available.')
i18n.definir('es')
assert.equal(i18n.tr('Recarregar'), 'Recargar')
assert.equal(i18n.tr('Versão {0} disponível.', '0.3.0'), 'Versión 0.3.0 disponible.')
i18n.definir('pt')
assert.equal(i18n.tr('Recarregar'), 'Recarregar')
assert.equal(i18n.tr('Texto que nao existe'), 'Texto que nao existe')
i18n.onChange(() => ouvintes.push('mudou'))
i18n.definir('en')
assert.equal(ouvintes.length, 1, 'onChange nao avisou')
i18n.definir('xx')
assert.equal(i18n.idioma(), 'en', 'idioma invalido nao pode trocar')

if (problemas) {
  console.log('IDIOMAS: ' + problemas + ' falha(s)')
  process.exit(1)
}
console.log('IDIOMAS OK (' + chaves.length + ' chaves, ' + usados.size + ' textos no app)')

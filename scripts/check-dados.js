// Confere web/dados.json antes de publicar.
//
// Uso: node scripts/check-dados.js
//
// Ele falha quando:
//   - o arquivo nao e um JSON valido;
//   - um parceiro nao tem id, nome, grupo, texto ou link https;
//   - dois parceiros usam o mesmo id ou o mesmo link;
//   - um campo de pais tem codigo fora da lista de web/paises.php.
//
// A lista vai para o site e para o app. Um erro aqui aparece nos dois.
const fs = require('node:fs')
const path = require('node:path')

const raiz = path.resolve(__dirname, '..')
const arquivo = path.join(raiz, 'web', 'dados.json')
const paisesPhp = path.join(raiz, 'web', 'paises.php')

let falhas = 0
function ok(cond, texto) {
  console.log((cond ? 'OK   ' : 'FALHA ') + texto)
  if (!cond) falhas += 1
}

// Le os codigos ISO2 direto da lista do painel.
function codigosDePais() {
  const texto = fs.readFileSync(paisesPhp, 'utf8')
  const codigos = new Set()
  for (const achado of texto.matchAll(/'([A-Z]{2})'\s*=>/g)) codigos.add(achado[1])
  return codigos
}

function main() {
  let dados
  try {
    dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'))
  } catch (erro) {
    console.log('FALHA dados.json nao e um JSON valido: ' + erro.message)
    process.exit(1)
  }

  const parceiros = Array.isArray(dados.parceiros) ? dados.parceiros : []
  ok(Array.isArray(dados.parceiros), 'dados.json tem a lista de parceiros')
  ok(parceiros.length > 0, 'a lista de parceiros nao esta vazia')

  const codigos = codigosDePais()
  ok(codigos.size > 200, 'a lista de paises tem os codigos ISO2 (' + codigos.size + ')')

  const ids = new Set()
  const links = new Set()
  let visiveis = 0

  for (const [indice, parceiro] of parceiros.entries()) {
    const nome = String(parceiro.nome || '').trim()
    const rotulo = nome || 'parceiro ' + (indice + 1)
    const id = String(parceiro.id || '').trim()
    const link = String(parceiro.link || '').trim()

    ok(Boolean(id), rotulo + ': tem id')
    ok(!id || !ids.has(id), rotulo + ': id unico')
    if (id) ids.add(id)

    ok(Boolean(nome), rotulo + ': tem nome')
    ok(Boolean(String(parceiro.grupo || '').trim()), rotulo + ': tem grupo')
    ok(Boolean(String(parceiro.texto || '').trim()), rotulo + ': tem texto')
    ok(/^https:\/\/[^\s]+$/i.test(link), rotulo + ': link https')
    ok(!link || !links.has(link), rotulo + ': link unico')
    if (link) links.add(link)

    ok(typeof parceiro.visivel === 'boolean', rotulo + ': visivel e verdadeiro ou falso')
    ok(typeof parceiro.etiqueta === 'boolean', rotulo + ': etiqueta e verdadeiro ou falso')
    if (parceiro.visivel === true) visiveis += 1

    if (parceiro.paises !== undefined) {
      const lista = Array.isArray(parceiro.paises) ? parceiro.paises : null
      ok(lista !== null, rotulo + ': paises e uma lista')
      if (lista) {
        const invalidos = lista.filter((codigo) => !codigos.has(String(codigo)))
        ok(invalidos.length === 0, rotulo + ': paises validos' + (invalidos.length ? ' (' + invalidos.join(', ') + ')' : ''))
      }
    }
  }

  ok(visiveis > 0, 'pelo menos um parceiro aparece no site')

  console.log(falhas ? '\n' + falhas + ' problema(s) na lista de parceiros.' : '\nLista de parceiros pronta para publicar.')
  process.exit(falhas ? 1 : 0)
}

main()

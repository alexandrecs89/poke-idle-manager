// Prova do filtro de anuncios por pais.
//
// Uso: npm run build && node scripts/test-country.js
// Sem Electron e sem rede: usa as funcoes de dist/paises.js.
const path = require('node:path')
const { paisesDoParceiro, filtrarParceirosPorPais } = require(
  path.resolve(__dirname, '..', 'dist', 'paises.js'),
)

let falhas = 0
function conferir(nome, condicao) {
  if (condicao) {
    console.log('ok   ' + nome)
    return
  }
  falhas += 1
  console.log('FALHA ' + nome)
}

function parceiro(nome, paises, extra) {
  return {
    nome,
    visivel: true,
    link: 'https://exemplo.test/' + nome.toLowerCase(),
    ...(paises === undefined ? {} : { paises }),
    ...(extra || {}),
  }
}

const lista = [
  parceiro('Hostinger'),
  parceiro('Coveron', ['US']),
  parceiro('NordVPN', ['us', 'CA']),
  parceiro('Invalido', ['USA', '1', '']),
  parceiro('Oculto', ['US'], { visivel: false }),
  parceiro('LinkRuim', ['US'], { link: 'javascript:alert(1)' }),
]
const nomes = (pais) => filtrarParceirosPorPais(lista, pais).map((p) => p.nome)

// 1. Sem lista de paises, aparece em qualquer pais.
conferir('sem lista aparece no Brasil', nomes('BR').includes('Hostinger'))
conferir('sem lista aparece nos EUA', nomes('US').includes('Hostinger'))

// 2. Lista de paises vale só para os paises marcados.
conferir('Coveron aparece nos EUA', nomes('US').includes('Coveron'))
conferir('Coveron some no Brasil', !nomes('BR').includes('Coveron'))
conferir('Coveron some no Canada', !nomes('CA').includes('Coveron'))
conferir('lista em minuscula conta', nomes('US').includes('NordVPN'))
conferir('NordVPN aparece no Canada', nomes('CA').includes('NordVPN'))

// 3. Pais vazio (nao detectado) esconde parceiro restrito.
conferir('Coveron some sem pais', !nomes('').includes('Coveron'))
conferir('sem lista continua sem pais', nomes('').includes('Hostinger'))

// 4. Pais em minuscula e aceito.
conferir('pais em minuscula funciona', nomes('us').includes('Coveron'))

// 5. Codigos invalidos sao ignorados: lista vazia vale para todos.
conferir('codigos invalidos viram lista vazia', paisesDoParceiro({ paises: ['USA', '1', ''] }).length === 0)
conferir('codigos validos ficam em maiuscula', paisesDoParceiro({ paises: ['us'] })[0] === 'US')
conferir('sem campo paises vira lista vazia', paisesDoParceiro({}).length === 0)

// 6. Parceiro oculto ou com link invalido nao entra.
conferir('parceiro oculto nao entra', !nomes('US').includes('Oculto'))
conferir('link invalido nao entra', !nomes('US').includes('LinkRuim'))

if (falhas) {
  console.log('\n' + falhas + ' teste(s) falharam.')
  process.exit(1)
}
console.log('\nTodos os testes passaram.')

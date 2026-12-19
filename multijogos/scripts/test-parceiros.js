// Prova da lista de parceiros do site e do filtro por pais.
const path = require('node:path')
const {
  normalizarParceiros,
  paisesDoParceiro,
  filtrarParceirosPorPais,
  PARCEIROS_PADRAO,
} = require(path.resolve(__dirname, '..', 'dist', 'parceiros.js'))

let falhas = 0
function conferir(nome, condicao) {
  console.log((condicao ? 'ok   ' : 'FALHA ') + nome)
  if (!condicao) falhas += 1
}

const dados = [
  { id: 'a', nome: 'Parceiro A', grupo: 'Grupo', texto: 'Texto A', link: 'https://a.test/', visivel: true },
  { id: 'b', nome: 'Parceiro B', link: 'https://b.test/', visivel: false },
  { id: 'c', nome: 'Parceiro C', link: 'https://c.test/', visivel: true, paises: ['br', 'pt'] },
  { id: 'd', nome: 'Parceiro D', link: 'javascript:alert(1)', visivel: true },
  { id: 'e', nome: '', link: 'https://e.test/', visivel: true },
  { id: 'f', nome: 'Parceiro A repetido', link: 'https://a.test/', visivel: true },
]

conferir('paises normalizados', JSON.stringify(paisesDoParceiro({ paises: ['br', 'xx', 1] })) === JSON.stringify(['BR']))
conferir(
  'filtra invisiveis e links ruins',
  filtrarParceirosPorPais(dados, 'BR').map((p) => p.link).join(',') ===
    'https://a.test/,https://c.test/,https://a.test/',
)
conferir('pais vazio esconde parceiro com paises', normalizarParceiros(dados, '').map((p) => p.nome).join(',') === 'Parceiro A')
conferir('pais fora da lista esconde parceiro', normalizarParceiros(dados, 'US').map((p) => p.nome).join(',') === 'Parceiro A')
conferir('remove repetidos e vazios', normalizarParceiros(dados, 'BR').map((p) => p.nome).join(',') === 'Parceiro A,Parceiro C')
conferir('lista invalida vira vazia', normalizarParceiros('x', 'BR').length === 0)
conferir('lista local tem parceiros', PARCEIROS_PADRAO.length >= 3 && PARCEIROS_PADRAO.every((p) => /^https?:\/\//.test(p.link)))
const conhecidos = normalizarParceiros(
  [
    { id: 'nordvpn', nome: 'NordVPN', grupo: 'Privacidade', texto: 'Link de afiliado para o site oficial da NordVPN.', link: 'https://vpn.test/', visivel: true },
    { id: 'p-5ac82ede', nome: 'NordPass', grupo: 'Privacidade', texto: 'Link de afiliado para o site oficial da NordPass.', link: 'https://pass.test/', visivel: true },
    { id: 'outro', nome: 'Outro', grupo: 'Teste', texto: 'Texto do site.', link: 'https://outro.test/', visivel: true },
  ],
  'BR',
)
conferir(
  'descricao conhecida explica o servico',
  conhecidos[0].texto.includes('VPN') &&
    !conhecidos[0].texto.includes('Link de afiliado') &&
    conhecidos[1].texto.includes('senhas') &&
    !conhecidos[1].texto.includes('Link de afiliado'),
)
conferir('descricao desconhecida mantem texto do site', conhecidos[2].texto === 'Texto do site.')
console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.')
process.exitCode = falhas ? 1 : 0

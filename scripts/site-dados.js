// Fonte unica dos atalhos do site e da lista de executaveis.
//
// Uso nos outros scripts:
//   const { ATALHOS, executaveis, lerDownloads } = require('./site-dados')
//
// ATALHOS: endereco curto -> arquivo do disco (serve-web.js e check-web.js usam
// o mesmo mapa; o .htaccess repete as mesmas rotas no servidor Hostinger).
// executaveis(): le web/downloads.json e devolve os 6 arquivos da versao atual.
// Os nomes dos .exe e a versao vem sempre do downloads.json, nunca fixos no codigo.
const fs = require('node:fs')
const path = require('node:path')

const webDir = path.resolve(__dirname, '..', 'web')

const ATALHOS = {
  '/about': '/sobre.html',
  '/contact': '/contato.html',
  '/terms': '/termos.html',
  '/privacy': '/privacidade.html',
  '/guides': '/guias.html',
  '/requirements': '/requisitos.html',
  '/comparison': '/comparacao.html',
  '/changelog': '/changelog.html',
  '/author': '/autor.html',
  '/what-it-reads': '/o-que-o-app-le.html',
  '/verify': '/conferir.html',
  '/faq': '/perguntas.html',
  '/first-access': '/primeiro-acesso.html',
  '/streamers': '/programa-streamers.html',
  '/guide/four-accounts': '/guia-4-contas.html',
  '/guide/xp-per-hour': '/guia-xp.html',
  '/guide/live-bonus': '/guia-bonus-live.html',
  '/guide/install': '/guia-instalacao.html',
  '/guide/read-only': '/guia-seguranca.html',
  '/en': '/en/index.html',
  '/en/': '/en/index.html',
  '/en/guides': '/en/guias.html',
  '/en/requirements': '/en/requisitos.html',
  '/en/comparison': '/en/comparacao.html',
  '/en/changelog': '/en/changelog.html',
  '/en/guide/install': '/en/guia-instalacao.html',
  '/en/guide/read-only': '/en/guia-seguranca.html',
  '/en/guide/four-accounts': '/en/guia-4-contas.html',
  '/en/guide/xp-per-hour': '/en/guia-xp.html',
  '/en/guide/live-bonus': '/en/guia-bonus-live.html',
  '/en/first-access': '/en/primeiro-acesso.html',
  '/en/faq': '/en/perguntas.html',
  '/en/verify': '/en/conferir.html',
  '/es': '/es/index.html',
  '/es/': '/es/index.html',
  '/es/guias': '/es/guias.html',
  '/es/requisitos': '/es/requisitos.html',
  '/es/comparacion': '/es/comparacion.html',
  '/es/changelog': '/es/changelog.html',
  '/es/guia/instalacion': '/es/guia-instalacion.html',
  '/es/guia/solo-lectura': '/es/guia-seguridad.html',
  '/es/guia/cuatro-cuentas': '/es/guia-cuatro-cuentas.html',
  '/es/guia/xp-por-hora': '/es/guia-xp.html',
  '/es/guia/bono-directo': '/es/guia-bono-directo.html',
  '/es/primer-acceso': '/es/primer-acceso.html',
  '/es/preguntas': '/es/preguntas.html',
  '/es/verificar': '/es/verificar.html',
}

function lerDownloads(dir = webDir) {
  const arquivo = path.join(dir, 'downloads.json')
  const dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'))
  if (!/^\d+\.\d+\.\d+$/.test(String(dados.versao || ''))) {
    throw new Error('downloads.json sem versao X.Y.Z')
  }
  return dados
}

function executaveis(dir = webDir) {
  const dados = lerDownloads(dir)
  const lista = Array.isArray(dados.arquivos) ? dados.arquivos : []
  return lista.map((item) => ({
    nome: item.nome,
    tipo: item.tipo,
    edicao: item.edicao,
    bytes: Number(item.bytes) || 0,
    sha256: item.sha256,
    url: item.url,
  }))
}

module.exports = { ATALHOS, lerDownloads, executaveis, webDir }

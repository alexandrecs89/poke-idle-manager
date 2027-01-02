// Conta cliques nos botoes de download sem cookie, sem IP e sem identificar ninguem.
// Envia um POST curto para /contar.php com o tipo (instalador ou portatil).
// O contador do site ja separa origem "site" e guarda so numeros.
(function () {
  if (window.__pimCliques) return
  window.__pimCliques = true

  document.addEventListener('click', function (evento) {
    var alvo = evento.target
    var link = alvo && alvo.closest ? alvo.closest('a[href*="/downloads/"]') : null
    if (!link) return
    var href = link.getAttribute('href') || ''
    if (!/\.exe(\?|$)/i.test(href)) return
    var id = /-Portable-/i.test(href) ? 'portatil' : 'setup'
    var corpo = JSON.stringify({ tipo: 'download', id: id, origem: 'site' })
    try {
      // credentials: 'omit' garante que nenhum cookie vai junto.
      fetch('/contar.php', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: corpo,
        keepalive: true,
        credentials: 'omit',
      }).catch(function () {})
    } catch (erro) {
      // Sem contador: o download continua normal.
    }
  })
})()

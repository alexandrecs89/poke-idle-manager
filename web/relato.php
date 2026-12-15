<?php
declare(strict_types=1);

// Recebe um relato de problema enviado pelo app.
// Endereco: https://pokeidlemanager.com/relato.php (POST, JSON).
// Nao guarda IP, navegador nem qualquer dado de quem enviou.
// Tira e-mails, IPs, tokens, numeros longos e caminhos de usuario antes de gravar.

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');

require __DIR__ . '/relato-lib.php';

const RELATOS_ARQ = __DIR__ . '/relatos.json';
const RELATOS_MAX = 100;
const LIMITE_ARQ = __DIR__ . '/relatos-limite.json';
const LIMITE_JANELA = 3600; // 1 hora
const LIMITE_HORA = 5; // relatos aceitos por hora
const LIMITE_INTERVALO = 10; // segundos entre dois envios

function responder(int $codigo, array $corpo): void
{
    http_response_code($codigo);
    echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    responder(405, ['ok' => false, 'erro' => 'use POST']);
}

$bruto = (string) file_get_contents('php://input', false, null, 0, 8192);
$dados = json_decode($bruto, true);
if (!is_array($dados)) {
    responder(400, ['ok' => false, 'erro' => 'corpo invalido']);
}

$texto = limparRelato($dados['texto'] ?? '', 1500);
if (strlen($texto) < 5) {
    responder(400, ['ok' => false, 'erro' => 'relato curto']);
}
$detalhes = limparRelato($dados['detalhes'] ?? '', 300);
$versao = (string) preg_replace('/[^0-9A-Za-z._-]/', '', (string) ($dados['versao'] ?? ''));
$versao = substr($versao, 0, 20);
$sistema = limparRelato($dados['sistema'] ?? '', 40);
$log = limparRelato($dados['log'] ?? '', 2500);

$relato = [
    'quando' => gmdate('c'),
    'texto' => $texto,
    'detalhes' => $detalhes,
    'versao' => $versao,
    'sistema' => $sistema,
    'log' => $log,
];

$arquivo = @fopen(RELATOS_ARQ, 'c+');
if (!$arquivo) {
    responder(500, ['ok' => false, 'erro' => 'sem permissao para gravar']);
}

flock($arquivo, LOCK_EX);
$existente = stream_get_contents($arquivo);
$lista = json_decode((string) $existente, true);
if (!is_array($lista)) {
    $lista = [];
}
// Lista cheia: recusa o relato novo. Assim um envio em massa não apaga os reais.
if (count($lista) >= RELATOS_MAX) {
    flock($arquivo, LOCK_UN);
    fclose($arquivo);
    responder(429, ['ok' => false, 'erro' => 'lista cheia']);
}

// Limite por tempo: guarda so horarios de envio aceitos, sem IP nem outro dado.
$agora = time();
$limite = @fopen(LIMITE_ARQ, 'c+');
if (!$limite) {
    flock($arquivo, LOCK_UN);
    fclose($arquivo);
    responder(500, ['ok' => false, 'erro' => 'sem permissao para gravar']);
}
flock($limite, LOCK_EX);
$enviados = json_decode((string) stream_get_contents($limite), true);
$enviados = is_array($enviados) ? array_values(array_filter($enviados, 'is_int')) : [];
$enviados = array_values(array_filter($enviados, static fn (int $t): bool => $t > $agora - LIMITE_JANELA));
$ultimo = $enviados ? (int) max($enviados) : 0;
$espera = 0;
if ($ultimo > 0 && $agora - $ultimo < LIMITE_INTERVALO) {
    $espera = LIMITE_INTERVALO - ($agora - $ultimo);
} elseif (count($enviados) >= LIMITE_HORA) {
    $espera = max(1, (int) min($enviados) + LIMITE_JANELA - $agora);
}
if ($espera > 0) {
    flock($limite, LOCK_UN);
    fclose($limite);
    flock($arquivo, LOCK_UN);
    fclose($arquivo);
    header('Retry-After: ' . $espera);
    responder(429, ['ok' => false, 'erro' => 'muitos relatos; tente de novo em ' . $espera . ' s']);
}

$lista[] = $relato;
$json = json_encode($lista, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
ftruncate($arquivo, 0);
rewind($arquivo);
fwrite($arquivo, $json);
fflush($arquivo);
flock($arquivo, LOCK_UN);
fclose($arquivo);

$enviados[] = $agora;
$jsonLimite = json_encode($enviados) . "\n";
ftruncate($limite, 0);
rewind($limite);
fwrite($limite, $jsonLimite);
fflush($limite);
flock($limite, LOCK_UN);
fclose($limite);

responder(200, ['ok' => true]);

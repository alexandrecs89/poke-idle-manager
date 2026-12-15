<?php
declare(strict_types=1);

// Conta cliques em parceiros e downloads do site e do app.
// Endereco: https://pokeidlemanager.com/contar.php
// Nao guarda IP, navegador nem qualquer dado de quem clicou: so numeros por id.

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');

const CONTADORES_ARQ = __DIR__ . '/contadores.json';
const TIPOS = ['parceiro', 'download', 'instalacao', 'uso'];
const DOWNLOADS = ['setup', 'portatil'];

function responder(int $codigo, array $corpo): void
{
    http_response_code($codigo);
    echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    responder(405, ['ok' => false, 'erro' => 'use POST']);
}

$bruto = (string) file_get_contents('php://input', false, null, 0, 2048);
$dados = json_decode($bruto, true);
if (!is_array($dados)) {
    responder(400, ['ok' => false, 'erro' => 'corpo invalido']);
}

$tipo = (string) ($dados['tipo'] ?? '');
$id = strtolower((string) ($dados['id'] ?? ''));
$origem = (($dados['origem'] ?? '') === 'app') ? 'app' : 'site';

if (!in_array($tipo, TIPOS, true)) {
    responder(400, ['ok' => false, 'erro' => 'tipo invalido']);
}

$id = (string) preg_replace('/[^a-z0-9_-]/', '', $id);
if ($id === '' || strlen($id) > 40) {
    responder(400, ['ok' => false, 'erro' => 'id invalido']);
}
if ($tipo === 'download' && !in_array($id, DOWNLOADS, true)) {
    responder(400, ['ok' => false, 'erro' => 'download invalido']);
}
if (($tipo === 'instalacao' || $tipo === 'uso') && $id !== 'app') {
    responder(400, ['ok' => false, 'erro' => 'id invalido']);
}

$vazio = [
    'desde' => gmdate('c'),
    'atualizado' => gmdate('c'),
    'parceiros' => [],
    'downloads' => [
        'site' => ['setup' => 0, 'portatil' => 0],
        'app' => ['setup' => 0, 'portatil' => 0],
    ],
    'funil' => ['instalacao' => 0, 'uso' => 0],
];

$arquivo = @fopen(CONTADORES_ARQ, 'c+');
if (!$arquivo) {
    responder(500, ['ok' => false, 'erro' => 'sem permissao para gravar']);
}

flock($arquivo, LOCK_EX);
$atual = null;
$existente = stream_get_contents($arquivo);
if (is_string($existente) && trim($existente) !== '') {
    $atual = json_decode($existente, true);
}
$contadores = is_array($atual) ? $atual : $vazio;

if (!isset($contadores['parceiros']) || !is_array($contadores['parceiros'])) {
    $contadores['parceiros'] = [];
}
if (!isset($contadores['downloads']) || !is_array($contadores['downloads'])) {
    $contadores['downloads'] = $vazio['downloads'];
}
foreach (['site', 'app'] as $canal) {
    if (!isset($contadores['downloads'][$canal]) || !is_array($contadores['downloads'][$canal])) {
        $contadores['downloads'][$canal] = ['setup' => 0, 'portatil' => 0];
    }
}
if (!isset($contadores['funil']) || !is_array($contadores['funil'])) {
    $contadores['funil'] = ['instalacao' => 0, 'uso' => 0];
}

if ($tipo === 'instalacao' || $tipo === 'uso') {
    $contadores['funil'][$tipo] = (int) ($contadores['funil'][$tipo] ?? 0) + 1;
} elseif ($tipo === 'parceiro') {
    if (!isset($contadores['parceiros'][$id]) || !is_array($contadores['parceiros'][$id])) {
        $contadores['parceiros'][$id] = ['site' => 0, 'app' => 0];
    }
    $contadores['parceiros'][$id][$origem] = (int) $contadores['parceiros'][$id][$origem] + 1;
    // A lista de ids nao cresce sem limite se alguem inventar nomes.
    if (count($contadores['parceiros']) > 200) {
        $contadores['parceiros'] = array_slice($contadores['parceiros'], -200, null, true);
    }
} else {
    $contadores['downloads'][$origem][$id] = (int) $contadores['downloads'][$origem][$id] + 1;
}

$contadores['atualizado'] = gmdate('c');
$json = json_encode($contadores, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
ftruncate($arquivo, 0);
rewind($arquivo);
fwrite($arquivo, $json);
fflush($arquivo);
flock($arquivo, LOCK_UN);
fclose($arquivo);

responder(200, ['ok' => true]);

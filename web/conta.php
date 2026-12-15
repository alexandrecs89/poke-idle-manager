<?php
declare(strict_types=1);

// Conta da plataforma Poke Idle Manager (opcional).
// Endereco: https://pokeidlemanager.com/conta.php (POST, JSON).
// Guarda e-mail, nome (opcional), hash da senha e dados simples de uso do app.
// Nao guarda IP, navegador, senha em texto nem dados do jogo.
// A senha nunca sai daqui. O app recebe so um token de sessao.

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');

// Guarda os dados fora da pasta publica quando o servidor permite.
// Exemplo: public_html/conta.php -> domains/pokeidlemanager.com/pim-dados
function pastaDados(): string
{
    $externo = dirname(__DIR__) . '/pim-dados';
    if (is_dir($externo)) {
        if (is_writable($externo)) {
            return $externo;
        }
    } elseif (@mkdir($externo, 0700, true) && is_writable($externo)) {
        return $externo;
    }
    // Sem permissao fora da pasta publica: usa a pasta do site, bloqueada no .htaccess.
    return __DIR__;
}

define('PASTA_DADOS', pastaDados());
define('CONTAS_ARQ', PASTA_DADOS . '/contas.json');
define('LIMITE_ARQ', PASTA_DADOS . '/contas-limite.json');
const SESSAO_DIAS = 30;
const SKINS = ['claro', 'escuro', 'win95', 'xp', 'pokemon', 'gbc'];
const TEMAS = ['claro', 'escuro'];

function responder(int $codigo, array $corpo): void
{
    http_response_code($codigo);
    echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function limparTexto($valor, int $maximo): string
{
    $texto = trim((string) preg_replace('/[\x00-\x1F\x7F]/u', ' ', (string) $valor));
    if (function_exists('mb_substr')) {
        return mb_substr($texto, 0, $maximo);
    }
    return substr($texto, 0, $maximo);
}

function emailValido(string $email): bool
{
    return strlen($email) <= 254 && filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
}

function usuarioPublico(array $conta): array
{
    return [
        'id' => $conta['id'],
        'email' => $conta['email'],
        'nome' => $conta['nome'] ?? '',
        'skin' => $conta['skin'] ?? 'claro',
        'tema' => $conta['tema'] ?? 'claro',
        'criado' => $conta['criado'] ?? '',
    ];
}

// Limite por tentativa: conta por IP (com hash) e por e-mail (com hash).
// Assim um atacante nao bloqueia todos os usuarios. Guarda so horarios e hashes,
// sem IP e sem e-mail em texto. O sal aleatorio fica no proprio arquivo.
function limitarTentativas(string $acao, string $email, array $regras): void
{
    $agora = time();
    $arq = @fopen(LIMITE_ARQ, 'c+');
    if (!$arq || !flock($arq, LOCK_EX)) {
        if ($arq) {
            fclose($arq);
        }
        return;
    }
    $dados = json_decode((string) stream_get_contents($arq), true);
    if (!is_array($dados)) {
        $dados = [];
    }
    if (empty($dados['salt']) || !is_string($dados['salt'])) {
        $dados['salt'] = bin2hex(random_bytes(16));
    }
    $eventos = isset($dados['eventos']) && is_array($dados['eventos']) ? $dados['eventos'] : [];
    foreach ($eventos as $chave => $lista) {
        $lista = is_array($lista) ? array_values(array_filter($lista, 'is_int')) : [];
        $lista = array_values(array_filter($lista, static fn (int $t): bool => $t > $agora - 86400));
        if ($lista) {
            $eventos[$chave] = $lista;
        } else {
            unset($eventos[$chave]);
        }
    }
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    $chaves = [];
    $espera = 0;
    foreach ($regras as $regra) {
        $escopo = (string) $regra[0];
        $janela = (int) $regra[1];
        $maximo = (int) $regra[2];
        if ($escopo === 'ip') {
            if ($ip === '') {
                continue;
            }
            $chave = $acao . ':ip:' . hash_hmac('sha256', $ip, (string) $dados['salt']);
        } else {
            if ($email === '') {
                continue;
            }
            $chave = $acao . ':email:' . hash('sha256', $email);
        }
        $lista = isset($eventos[$chave]) && is_array($eventos[$chave]) ? $eventos[$chave] : [];
        $lista = array_values(array_filter($lista, static fn (int $t): bool => $t > $agora - $janela));
        if (count($lista) >= $maximo) {
            $espera = max($espera, max(1, (int) min($lista) + $janela - $agora));
        }
        $eventos[$chave] = $lista;
        $chaves[] = $chave;
    }
    if ($espera > 0) {
        $dados['eventos'] = $eventos;
        ftruncate($arq, 0);
        rewind($arq);
        fwrite($arq, json_encode($dados) . "\n");
        fflush($arq);
        flock($arq, LOCK_UN);
        fclose($arq);
        header('Retry-After: ' . $espera);
        responder(429, ['ok' => false, 'erro' => 'muitas tentativas agora; tente de novo em ' . $espera . ' s']);
    }
    foreach ($chaves as $chave) {
        $eventos[$chave][] = $agora;
    }
    $dados['eventos'] = $eventos;
    ftruncate($arq, 0);
    rewind($arq);
    fwrite($arq, json_encode($dados) . "\n");
    fflush($arq);
    flock($arq, LOCK_UN);
    fclose($arq);
}

function abrirBanco()
{
    $arq = @fopen(CONTAS_ARQ, 'c+');
    if (!$arq) {
        responder(500, ['ok' => false, 'erro' => 'sem permissao para gravar']);
    }
    if (!flock($arq, LOCK_EX)) {
        fclose($arq);
        responder(500, ['ok' => false, 'erro' => 'falha ao travar o arquivo']);
    }
    return $arq;
}

function lerBanco($arq): array
{
    rewind($arq);
    $banco = json_decode((string) stream_get_contents($arq), true);
    if (!is_array($banco)) {
        $banco = [];
    }
    if (!isset($banco['contas']) || !is_array($banco['contas'])) {
        $banco['contas'] = [];
    }
    if (!isset($banco['sessoes']) || !is_array($banco['sessoes'])) {
        $banco['sessoes'] = [];
    }
    $agora = time();
    foreach ($banco['sessoes'] as $hash => $sessao) {
        if (!is_array($sessao) || (int) ($sessao['expira'] ?? 0) < $agora) {
            unset($banco['sessoes'][$hash]);
        }
    }
    return $banco;
}

function gravarBanco($arq, array $banco): void
{
    $json = json_encode($banco, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
    ftruncate($arq, 0);
    rewind($arq);
    fwrite($arq, $json);
    fflush($arq);
    flock($arq, LOCK_UN);
    fclose($arq);
}

function indiceConta(array $banco, string $id): int
{
    foreach ($banco['contas'] as $i => $conta) {
        if (($conta['id'] ?? '') === $id) {
            return (int) $i;
        }
    }
    return -1;
}

function acharSessao(array $banco, string $token): int
{
    if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
        return -1;
    }
    $hash = hash('sha256', $token);
    $sessao = $banco['sessoes'][$hash] ?? null;
    if (!is_array($sessao)) {
        return -1;
    }
    if ((int) ($sessao['expira'] ?? 0) < time()) {
        return -1;
    }
    return indiceConta($banco, (string) ($sessao['conta'] ?? ''));
}

function novaSessao(array &$banco, string $id): string
{
    $token = bin2hex(random_bytes(32));
    $banco['sessoes'][hash('sha256', $token)] = [
        'conta' => $id,
        'criado' => gmdate('c'),
        'expira' => time() + SESSAO_DIAS * 86400,
    ];
    return $token;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    responder(405, ['ok' => false, 'erro' => 'use POST']);
}

$bruto = (string) file_get_contents('php://input', false, null, 0, 16384);
$dados = json_decode($bruto, true);
if (!is_array($dados)) {
    responder(400, ['ok' => false, 'erro' => 'corpo invalido']);
}

$acao = (string) ($dados['acao'] ?? '');
$token = trim((string) ($dados['token'] ?? ''));

if ($acao === 'registrar') {
    $email = strtolower(trim((string) ($dados['email'] ?? '')));
    $senha = (string) ($dados['senha'] ?? '');
    $nome = limparTexto($dados['nome'] ?? '', 40);
    if (!emailValido($email)) {
        responder(400, ['ok' => false, 'erro' => 'e-mail invalido']);
    }
    if (strlen($senha) < 8 || strlen($senha) > 72) {
        responder(400, ['ok' => false, 'erro' => 'a senha precisa ter de 8 a 72 caracteres']);
    }
    // 5 cadastros por hora por IP e 3 por hora pelo mesmo e-mail.
    limitarTentativas('registrar', $email, [['ip', 3600, 5], ['email', 3600, 3]]);
    if (preg_match('/[<>]/', $nome)) {
        $nome = str_replace(['<', '>'], '', $nome);
    }
    $arq = abrirBanco();
    $banco = lerBanco($arq);
    foreach ($banco['contas'] as $conta) {
        if (($conta['email'] ?? '') === $email) {
            flock($arq, LOCK_UN);
            fclose($arq);
            responder(409, ['ok' => false, 'erro' => 'ja existe uma conta com este e-mail']);
        }
    }
    $id = bin2hex(random_bytes(12));
    $conta = [
        'id' => $id,
        'email' => $email,
        'nome' => $nome,
        'senha' => password_hash($senha, PASSWORD_DEFAULT),
        'skin' => in_array($dados['skin'] ?? '', SKINS, true) ? $dados['skin'] : 'claro',
        'tema' => in_array($dados['tema'] ?? '', TEMAS, true) ? $dados['tema'] : 'claro',
        'criado' => gmdate('c'),
        'visto' => gmdate('c'),
        'uso' => new stdClass(),
    ];
    $banco['contas'][] = $conta;
    $novoToken = novaSessao($banco, $id);
    gravarBanco($arq, $banco);
    responder(200, ['ok' => true, 'token' => $novoToken, 'usuario' => usuarioPublico($conta)]);
}

if ($acao === 'entrar') {
    $email = strtolower(trim((string) ($dados['email'] ?? '')));
    $senha = (string) ($dados['senha'] ?? '');
    // 30 tentativas por hora por IP e 10 a cada 15 min pelo mesmo e-mail.
    limitarTentativas('entrar', $email, [['ip', 3600, 30], ['email', 900, 10]]);
    $arq = abrirBanco();
    $banco = lerBanco($arq);
    $achou = -1;
    foreach ($banco['contas'] as $i => $conta) {
        if (($conta['email'] ?? '') === $email) {
            $achou = (int) $i;
            break;
        }
    }
    if ($achou < 0 || !password_verify($senha, (string) ($banco['contas'][$achou]['senha'] ?? ''))) {
        gravarBanco($arq, $banco);
        responder(401, ['ok' => false, 'erro' => 'e-mail ou senha incorretos']);
    }
    $banco['contas'][$achou]['visto'] = gmdate('c');
    $novoToken = novaSessao($banco, (string) $banco['contas'][$achou]['id']);
    gravarBanco($arq, $banco);
    responder(200, ['ok' => true, 'token' => $novoToken, 'usuario' => usuarioPublico($banco['contas'][$achou])]);
}

// Daqui para baixo todas as acoes precisam de uma sessao valida.
if (!in_array($acao, ['estado', 'atualizar', 'sair', 'apagar'], true)) {
    responder(400, ['ok' => false, 'erro' => 'acao invalida']);
}

$arq = abrirBanco();
$banco = lerBanco($arq);
$indice = acharSessao($banco, $token);
if ($indice < 0) {
    gravarBanco($arq, $banco);
    responder(401, ['ok' => false, 'erro' => 'sessao expirada; entre de novo']);
}
$conta = $banco['contas'][$indice];

if ($acao === 'estado') {
    gravarBanco($arq, $banco);
    responder(200, ['ok' => true, 'usuario' => usuarioPublico($conta)]);
}

if ($acao === 'atualizar') {
    $uso = isset($conta['uso']) && is_array($conta['uso']) ? $conta['uso'] : [];
    if (isset($dados['skin']) && in_array($dados['skin'], SKINS, true)) {
        $conta['skin'] = $dados['skin'];
        $uso['skin'] = $dados['skin'];
    }
    if (isset($dados['tema']) && in_array($dados['tema'], TEMAS, true)) {
        $conta['tema'] = $dados['tema'];
    }
    if (isset($dados['versao'])) {
        $uso['versao'] = substr((string) preg_replace('/[^0-9A-Za-z._-]/', '', (string) $dados['versao']), 0, 20);
    }
    if (isset($dados['sistema'])) {
        $uso['sistema'] = limparTexto($dados['sistema'], 40);
    }
    if (isset($dados['idioma']) && in_array($dados['idioma'], ['pt', 'en', 'es'], true)) {
        $uso['idioma'] = $dados['idioma'];
    }
    if (isset($dados['contas']) && is_numeric($dados['contas'])) {
        $uso['contas'] = max(0, min(4, (int) $dados['contas']));
    }
    $uso['em'] = gmdate('c');
    $conta['uso'] = $uso;
    $conta['visto'] = gmdate('c');
    $banco['contas'][$indice] = $conta;
    gravarBanco($arq, $banco);
    responder(200, ['ok' => true, 'usuario' => usuarioPublico($conta)]);
}

if ($acao === 'sair') {
    unset($banco['sessoes'][hash('sha256', $token)]);
    gravarBanco($arq, $banco);
    responder(200, ['ok' => true]);
}

// Apagar a conta: remove a conta e todas as sessoes dela.
$id = (string) $conta['id'];
foreach ($banco['sessoes'] as $hash => $sessao) {
    if (is_array($sessao) && ($sessao['conta'] ?? '') === $id) {
        unset($banco['sessoes'][$hash]);
    }
}
unset($banco['contas'][$indice]);
$banco['contas'] = array_values($banco['contas']);
gravarBanco($arq, $banco);
responder(200, ['ok' => true]);

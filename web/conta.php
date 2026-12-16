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
const CORES = ['tijolo', 'azul', 'verde', 'roxo', 'laranja'];
const IDIOMAS = ['pt', 'en', 'es'];
const SITE_URL = 'https://pokeidlemanager.com';
const EMAIL_REMETENTE = 'noreply@pokeidlemanager.com';
const VERIFICACAO_HORAS = 24;
const RESET_MINUTOS = 60;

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

function emailConfirmado(array $conta): bool
{
    // Contas antigas, sem o campo, ja valem como confirmadas.
    return !array_key_exists('email_verificado', $conta) || !empty($conta['email_verificado']);
}

function limparAjustes($entrada): array
{
    $out = [];
    if (!is_array($entrada)) {
        return $out;
    }
    if (in_array($entrada['layout'] ?? '', ['grid', 'spotlight', 'single'], true)) {
        $out['layout'] = $entrada['layout'];
    }
    if (in_array($entrada['sidebarPosition'] ?? '', ['left', 'right', 'top', 'bottom'], true)) {
        $out['sidebarPosition'] = $entrada['sidebarPosition'];
    }
    if (isset($entrada['compact']) && is_bool($entrada['compact'])) {
        $out['compact'] = $entrada['compact'];
    }
    if (isset($entrada['autoBonus']) && is_bool($entrada['autoBonus'])) {
        $out['autoBonus'] = $entrada['autoBonus'];
    }
    if (isset($entrada['alerts']) && is_array($entrada['alerts'])) {
        $al = $entrada['alerts'];
        $alerts = [];
        if (isset($al['potions']) && is_numeric($al['potions'])) {
            $alerts['potions'] = max(0, min(9999, (int) $al['potions']));
        }
        if (isset($al['balls']) && is_numeric($al['balls'])) {
            $alerts['balls'] = max(0, min(9999, (int) $al['balls']));
        }
        if (in_array($al['mode'] ?? '', ['painel', 'notificacao', 'ambos'], true)) {
            $alerts['mode'] = $al['mode'];
        }
        if ($alerts) {
            $out['alerts'] = $alerts;
        }
    }
    return $out;
}

function skinPermitida(array $conta, string $skin): bool
{
    return in_array($skin, SKINS, true)
        && (in_array($skin, TEMAS, true) || emailConfirmado($conta));
}

function usuarioPublico(array $conta): array
{
    $confirmado = emailConfirmado($conta);
    $skin = in_array($conta['skin'] ?? '', SKINS, true) ? (string) $conta['skin'] : 'claro';
    if (!$confirmado && !in_array($skin, TEMAS, true)) {
        $skin = 'claro';
    }
    $ajustes = isset($conta['ajustes']) && is_array($conta['ajustes']) ? limparAjustes($conta['ajustes']) : [];
    if (isset($conta['idioma']) && in_array($conta['idioma'], IDIOMAS, true)) {
        $ajustes['idioma'] = $conta['idioma'];
    }
    return [
        'id' => $conta['id'],
        'email' => $conta['email'],
        'nome' => $conta['nome'] ?? '',
        'skin' => $skin,
        'tema' => in_array($conta['tema'] ?? '', TEMAS, true) ? $conta['tema'] : 'claro',
        'cor' => $confirmado && in_array($conta['cor'] ?? '', CORES, true) ? $conta['cor'] : 'tijolo',
        'idioma' => in_array($conta['idioma'] ?? '', IDIOMAS, true) ? $conta['idioma'] : 'pt',
        'email_verificado' => $confirmado,
        'ajustes' => $ajustes ? $ajustes : new stdClass(),
        'criado' => $conta['criado'] ?? '',
    ];
}

// Envia por SMTP autenticado (ex.: smtp.hostinger.com, porta 465 com SSL).
// Usa so funcoes padrao do PHP, sem biblioteca externa.
function enviarEmailSmtp(array $config, string $para, string $assunto, string $texto, string $de): bool
{
    $host = trim((string) ($config['smtp_host'] ?? ''));
    $porta = (int) ($config['smtp_port'] ?? 465);
    $usuario = trim((string) ($config['smtp_user'] ?? ''));
    $senha = (string) ($config['smtp_pass'] ?? '');
    if ($host === '' || $porta < 1 || $usuario === '' || $senha === '') {
        return false;
    }
    // Porta 587 (ou smtp_secure=tls) usa STARTTLS. As outras usam SSL direto.
    $tls = strtolower(trim((string) ($config['smtp_secure'] ?? ''))) === 'tls' || $porta === 587;
    $ctx = stream_context_create(['ssl' => [
        'verify_peer' => true,
        'verify_peer_name' => true,
        'peer_name' => $host,
    ]]);
    $fp = @stream_socket_client(
        ($tls ? 'tcp://' : 'ssl://') . $host . ':' . $porta,
        $errno,
        $errstr,
        15,
        STREAM_CLIENT_CONNECT,
        $ctx
    );
    if (!$fp) {
        return false;
    }
    stream_set_timeout($fp, 15);
    // Le uma resposta do servidor, inclusive respostas de varias linhas.
    $ler = static function () use ($fp): int {
        $resp = '';
        while (($linha = fgets($fp, 1024)) !== false) {
            $resp .= $linha;
            if (strlen($linha) < 4 || $linha[3] === ' ') {
                break;
            }
        }
        return (int) substr(ltrim($resp), 0, 3);
    };
    $cmd = static function (string $linha) use ($fp, $ler): int {
        if (@fwrite($fp, $linha . "\r\n") === false) {
            return 0;
        }
        return $ler();
    };

    $ok = $ler() === 220;
    if ($ok) {
        $ok = $cmd('EHLO pokeidlemanager.com') === 250;
    }
    if ($ok && $tls) {
        $ok = $cmd('STARTTLS') === 220
            && @stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) === true
            && $cmd('EHLO pokeidlemanager.com') === 250;
    }
    if ($ok) {
        $ok = $cmd('AUTH LOGIN') === 334
            && $cmd(base64_encode($usuario)) === 334
            && $cmd(base64_encode($senha)) === 235;
    }
    if ($ok) {
        $ok = $cmd('MAIL FROM:<' . $de . '>') === 250;
    }
    if ($ok) {
        $rcpt = $cmd('RCPT TO:<' . $para . '>');
        $ok = $rcpt === 250 || $rcpt === 251;
    }
    if ($ok) {
        $ok = $cmd('DATA') === 354;
    }
    if ($ok) {
        $mensagem = implode("\r\n", [
            'Date: ' . date('D, d M Y H:i:s O'),
            'From: Poke Idle Manager <' . $de . '>',
            'To: <' . $para . '>',
            'Subject: =?UTF-8?B?' . base64_encode($assunto) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@pokeidlemanager.com>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
        ]) . "\r\n\r\n" . rtrim(chunk_split(base64_encode($texto), 76, "\r\n"));
        $ok = @fwrite($fp, $mensagem . "\r\n.\r\n") !== false
            && $ler() === 250;
    }
    // So espera a resposta do QUIT quando o envio deu certo. Em falha, fecha direto.
    if ($ok) {
        @fwrite($fp, "QUIT\r\n");
        $ler();
    }
    @fclose($fp);
    return $ok;
}

// Envia e-mail em texto. Le pim-dados/email-config.json.
// Ordem: chave Resend, depois SMTP autenticado, depois mail() da hospedagem.
function enviarEmail(string $para, string $assunto, string $texto): bool
{
    $config = [];
    $arqConfig = PASTA_DADOS . '/email-config.json';
    if (is_file($arqConfig)) {
        $lido = json_decode((string) @file_get_contents($arqConfig), true);
        if (is_array($lido)) {
            $config = $lido;
        }
    }
    $chave = isset($config['resend_key']) ? trim((string) $config['resend_key']) : '';
    $de = isset($config['from']) && filter_var((string) $config['from'], FILTER_VALIDATE_EMAIL)
        ? (string) $config['from'] : EMAIL_REMETENTE;
    if ($chave !== '') {
        $corpo = json_encode([
            'from' => 'Poke Idle Manager <' . $de . '>',
            'to' => [$para],
            'subject' => $assunto,
            'text' => $texto,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if (function_exists('curl_init')) {
            $curl = curl_init('https://api.resend.com/emails');
            curl_setopt_array($curl, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => $corpo,
                CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $chave, 'Content-Type: application/json'],
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 15,
            ]);
            $resposta = curl_exec($curl);
            $codigo = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
            curl_close($curl);
            return $resposta !== false && $codigo >= 200 && $codigo < 300;
        }
        $ctx = stream_context_create(['http' => [
            'method' => 'POST',
            'header' => "Authorization: Bearer " . $chave . "\r\nContent-Type: application/json\r\n",
            'content' => $corpo,
            'timeout' => 15,
            'ignore_errors' => true,
        ]]);
        return @file_get_contents('https://api.resend.com/emails', false, $ctx) !== false;
    }
    // Com senha SMTP, envia so por SMTP: o servidor assina DKIM no e-mail.
    if (isset($config['smtp_pass']) && trim((string) $config['smtp_pass']) !== '') {
        return enviarEmailSmtp($config, $para, $assunto, $texto, $de);
    }
    $cabecalhos = implode("\r\n", [
        'From: Poke Idle Manager <' . $de . '>',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
    ]);
    return @mail($para, '=?UTF-8?B?' . base64_encode($assunto) . '?=', $texto, $cabecalhos, '-f ' . escapeshellarg($de));
}

function criarToken(array &$banco, string $tipo, string $contaId, int $segundos): string
{
    $token = bin2hex(random_bytes(32));
    $hash = hash('sha256', $token);
    $chave = $tipo === 'reset' ? 'redefinicoes' : 'verificacoes';
    $banco[$chave][$hash] = ['conta' => $contaId, 'expira' => time() + $segundos];
    return $token;
}

function acharToken(array $banco, string $tipo, string $token): ?array
{
    if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
        return null;
    }
    $chave = $tipo === 'reset' ? 'redefinicoes' : 'verificacoes';
    $item = $banco[$chave][hash('sha256', $token)] ?? null;
    if (!is_array($item) || (int) ($item['expira'] ?? 0) < time()) {
        return null;
    }
    return $item;
}

// Codigo de 8 digitos para trocar a senha dentro do app.
function acharCodigo(array $banco, string $email, string $codigo): ?array
{
    if ($email === '' || !preg_match('/^[0-9]{8}$/', $codigo)) {
        return null;
    }
    foreach ($banco['contas'] as $conta) {
        if (($conta['email'] ?? '') !== $email) {
            continue;
        }
        $idConta = (string) ($conta['id'] ?? '');
        foreach ($banco['redefinicoes'] as $item) {
            $hash = (string) ($item['codigo'] ?? '');
            if (($item['conta'] ?? '') === $idConta && $hash !== '' && hash_equals($hash, hash('sha256', $codigo))) {
                return $item;
            }
        }
    }
    return null;
}

function enviarConfirmacao(array $conta, string $token): bool
{
    $link = SITE_URL . '/verificar-email.html?token=' . $token;
    $texto = "Ola,\n\nConfirme o seu e-mail na conta do Poke Idle Manager:\n" . $link . "\n\nO link vale por " . VERIFICACAO_HORAS . " horas. Se voce nao criou a conta, ignore esta mensagem.\n";
    return enviarEmail((string) $conta['email'], 'Confirme o seu e-mail no Poke Idle Manager', $texto);
}

function enviarRedefinicao(array $conta, string $token, string $codigo): bool
{
    $link = SITE_URL . '/recuperar-senha.html?token=' . $token;
    $texto = "Ola,\n\nRecebemos um pedido para trocar a senha da sua conta do Poke Idle Manager:\n\n"
        . "No navegador: " . $link . "\n\n"
        . "No app, use o codigo: " . $codigo . "\n\n"
        . "O link e o codigo valem por " . RESET_MINUTOS . " minutos. Se voce nao pediu, ignore esta mensagem.\n";
    return enviarEmail((string) $conta['email'], 'Trocar a senha da conta do Poke Idle Manager', $texto);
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
    foreach (['verificacoes', 'redefinicoes'] as $chave) {
        if (!isset($banco[$chave]) || !is_array($banco[$chave])) {
            $banco[$chave] = [];
        }
    }
    $agora = time();
    foreach ($banco['sessoes'] as $hash => $sessao) {
        if (!is_array($sessao) || (int) ($sessao['expira'] ?? 0) < $agora) {
            unset($banco['sessoes'][$hash]);
        }
    }
    foreach (['verificacoes', 'redefinicoes'] as $chave) {
        foreach ($banco[$chave] as $hash => $item) {
            if (!is_array($item) || (int) ($item['expira'] ?? 0) < $agora) {
                unset($banco[$chave][$hash]);
            }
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

// Remove tokens ou sessoes de uma conta. Se $manter for informado, guarda esse hash.
function removerItensDaConta(array &$banco, string $chave, string $idConta, string $manter = ''): int
{
    $removidos = 0;
    foreach ($banco[$chave] as $hash => $item) {
        if (!is_array($item) || ($item['conta'] ?? '') !== $idConta || ($manter !== '' && $hash === $manter)) {
            continue;
        }
        unset($banco[$chave][$hash]);
        $removidos += 1;
    }
    return $removidos;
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

// Confirmar o e-mail pelo link enviado.
if ($acao === 'verificar') {
    limitarTentativas('verificar', '', [['ip', 3600, 30]]);
    $arq = abrirBanco();
    $banco = lerBanco($arq);
    $item = acharToken($banco, 'verificar', $token);
    $indiceToken = $item ? indiceConta($banco, (string) $item['conta']) : -1;
    if ($indiceToken < 0) {
        gravarBanco($arq, $banco);
        responder(400, ['ok' => false, 'erro' => 'link invalido ou vencido']);
    }
    $banco['contas'][$indiceToken]['email_verificado'] = true;
    removerItensDaConta($banco, 'verificacoes', (string) $banco['contas'][$indiceToken]['id']);
    gravarBanco($arq, $banco);
    responder(200, ['ok' => true]);
}

// Reenviar o link de confirmacao. Responde igual exista ou nao a conta.
if ($acao === 'reenviar-verificacao') {
    $email = strtolower(trim((string) ($dados['email'] ?? '')));
    if (emailValido($email)) {
        limitarTentativas('reenviar', $email, [['ip', 3600, 10], ['email', 3600, 3]]);
        $arq = abrirBanco();
        $banco = lerBanco($arq);
        foreach ($banco['contas'] as $conta) {
            if (($conta['email'] ?? '') !== $email || emailConfirmado($conta)) {
                continue;
            }
            $novoToken = criarToken($banco, 'verificar', (string) $conta['id'], VERIFICACAO_HORAS * 3600);
            gravarBanco($arq, $banco);
            enviarConfirmacao($conta, $novoToken);
            responder(200, ['ok' => true]);
        }
        gravarBanco($arq, $banco);
    }
    responder(200, ['ok' => true]);
}

// Pedir link para trocar a senha. Responde igual exista ou nao a conta.
if ($acao === 'pedir-reset') {
    $email = strtolower(trim((string) ($dados['email'] ?? '')));
    if (emailValido($email)) {
        limitarTentativas('reset', $email, [['ip', 3600, 10], ['email', 3600, 3]]);
        $arq = abrirBanco();
        $banco = lerBanco($arq);
        foreach ($banco['contas'] as $conta) {
            if (($conta['email'] ?? '') !== $email) {
                continue;
            }
            $idConta = (string) $conta['id'];
            removerItensDaConta($banco, 'redefinicoes', $idConta);
            $novoToken = criarToken($banco, 'reset', $idConta, RESET_MINUTOS * 60);
            $codigo = str_pad((string) random_int(0, 99999999), 8, '0', STR_PAD_LEFT);
            $banco['redefinicoes'][hash('sha256', $novoToken)]['codigo'] = hash('sha256', $codigo);
            gravarBanco($arq, $banco);
            enviarRedefinicao($conta, $novoToken, $codigo);
            responder(200, ['ok' => true]);
        }
        gravarBanco($arq, $banco);
    }
    responder(200, ['ok' => true]);
}

// Trocar a senha com o token ou o codigo do e-mail. Fecha todas as sessoes da conta.
if ($acao === 'redefinir') {
    $email = strtolower(trim((string) ($dados['email'] ?? '')));
    $codigo = trim((string) ($dados['codigo'] ?? ''));
    limitarTentativas('redefinir', $email, [['ip', 900, 10], ['email', 900, 5]]);
    $senha = (string) ($dados['senha'] ?? '');
    if (strlen($senha) < 8 || strlen($senha) > 72) {
        responder(400, ['ok' => false, 'erro' => 'a senha precisa ter de 8 a 72 caracteres']);
    }
    $arq = abrirBanco();
    $banco = lerBanco($arq);
    $item = $token !== '' ? acharToken($banco, 'reset', $token) : acharCodigo($banco, $email, $codigo);
    $indiceToken = $item ? indiceConta($banco, (string) $item['conta']) : -1;
    if ($indiceToken < 0) {
        gravarBanco($arq, $banco);
        responder(400, ['ok' => false, 'erro' => 'link ou codigo invalido ou vencido']);
    }
    $idConta = (string) $banco['contas'][$indiceToken]['id'];
    $banco['contas'][$indiceToken]['senha'] = password_hash($senha, PASSWORD_DEFAULT);
    $banco['contas'][$indiceToken]['email_verificado'] = true;
    removerItensDaConta($banco, 'redefinicoes', $idConta);
    removerItensDaConta($banco, 'sessoes', $idConta);
    gravarBanco($arq, $banco);
    responder(200, ['ok' => true]);
}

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
        'skin' => in_array($dados['skin'] ?? '', TEMAS, true) ? $dados['skin'] : 'claro',
        'tema' => in_array($dados['tema'] ?? '', TEMAS, true) ? $dados['tema'] : 'claro',
        'cor' => 'tijolo',
        'idioma' => 'pt',
        'email_verificado' => false,
        'criado' => gmdate('c'),
        'visto' => gmdate('c'),
        'uso' => new stdClass(),
    ];
    $banco['contas'][] = $conta;
    $novoToken = novaSessao($banco, $id);
    $tokenVerificacao = criarToken($banco, 'verificar', $id, VERIFICACAO_HORAS * 3600);
    gravarBanco($arq, $banco);
    $enviado = enviarConfirmacao($conta, $tokenVerificacao);
    responder(200, ['ok' => true, 'token' => $novoToken, 'usuario' => usuarioPublico($conta), 'email_enviado' => $enviado]);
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
if (!in_array($acao, ['estado', 'atualizar', 'fechar-outras', 'sair', 'apagar'], true)) {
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
    $confirmado = emailConfirmado($conta);
    // Skin extra e cor de destaque so valem com o e-mail confirmado.
    if (!$confirmado) {
        if (!in_array($conta['skin'] ?? '', TEMAS, true)) {
            $conta['skin'] = 'claro';
        }
        $conta['cor'] = 'tijolo';
    }
    if (isset($dados['skin']) && skinPermitida($conta, (string) $dados['skin'])) {
        $conta['skin'] = $dados['skin'];
        $uso['skin'] = $dados['skin'];
    }
    if (isset($dados['tema']) && in_array($dados['tema'], TEMAS, true)) {
        $conta['tema'] = $dados['tema'];
    }
    if (isset($dados['cor']) && $confirmado && in_array($dados['cor'], CORES, true)) {
        $conta['cor'] = $dados['cor'];
    }
    if (isset($dados['versao'])) {
        $uso['versao'] = substr((string) preg_replace('/[^0-9A-Za-z._-]/', '', (string) $dados['versao']), 0, 20);
    }
    if (isset($dados['sistema'])) {
        $uso['sistema'] = limparTexto($dados['sistema'], 40);
    }
    if (isset($dados['idioma']) && in_array($dados['idioma'], IDIOMAS, true)) {
        $conta['idioma'] = $dados['idioma'];
        $uso['idioma'] = $dados['idioma'];
    }
    if (isset($dados['ajustes'])) {
        $novos = limparAjustes($dados['ajustes']);
        $atuais = isset($conta['ajustes']) && is_array($conta['ajustes']) ? $conta['ajustes'] : [];
        $conta['ajustes'] = array_merge($atuais, $novos);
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

if ($acao === 'fechar-outras') {
    $fechadas = removerItensDaConta($banco, 'sessoes', (string) $conta['id'], hash('sha256', $token));
    gravarBanco($arq, $banco);
    responder(200, ['ok' => true, 'fechadas' => $fechadas]);
}

if ($acao === 'sair') {
    unset($banco['sessoes'][hash('sha256', $token)]);
    gravarBanco($arq, $banco);
    responder(200, ['ok' => true]);
}

// Apagar a conta: remove a conta, as sessoes e os tokens dela.
$id = (string) $conta['id'];
foreach (['sessoes', 'verificacoes', 'redefinicoes'] as $chave) {
    removerItensDaConta($banco, $chave, $id);
}
unset($banco['contas'][$indice]);
$banco['contas'] = array_values($banco['contas']);
gravarBanco($arq, $banco);
responder(200, ['ok' => true]);

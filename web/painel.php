<?php
declare(strict_types=1);

// Painel do dono do site: parceiros e streamers parceiros.
// Endereço público: https://pokeidlemanager.com/painel (regra no .htaccess).
// A senha fica em painel-config.php, fora do Git. Crie com: node scripts/painel-senha.js
// Os dados ficam em dados.json, o mesmo arquivo que o site e o app leem.

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'httponly' => true,
    'samesite' => 'Lax',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
]);
session_name('pim_painel');
session_start();

const DADOS_ARQ = __DIR__ . '/dados.json';
const CONFIG_ARQ = __DIR__ . '/painel-config.php';
const CONTADORES_ARQ = __DIR__ . '/contadores.json';
const BACKUP_DIR = __DIR__ . '/backups';
const BACKUPS_MAX = 20;
const RELATOS_ARQ = __DIR__ . '/relatos.json';
const RELATOS_LIMITE_ARQ = __DIR__ . '/relatos-limite.json';

require __DIR__ . '/relato-lib.php';

// Lista de países (código ISO de 2 letras => nome em português).
$LISTA_PAISES = is_file(__DIR__ . '/paises.php') ? require __DIR__ . '/paises.php' : [];
if (!is_array($LISTA_PAISES)) {
    $LISTA_PAISES = [];
}

function e($valor): string
{
    return htmlspecialchars((string) $valor, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function texto($valor, int $maximo): string
{
    $limpo = trim((string) preg_replace('/\s+/u', ' ', (string) $valor));
    return function_exists('mb_substr') ? mb_substr($limpo, 0, $maximo, 'UTF-8') : substr($limpo, 0, $maximo);
}

function lerDados(): array
{
    $bruto = is_file(DADOS_ARQ) ? (string) file_get_contents(DADOS_ARQ) : '';
    $dados = json_decode($bruto, true);
    if (!is_array($dados)) {
        $dados = [];
    }
    if (!isset($dados['parceiros']) || !is_array($dados['parceiros'])) {
        $dados['parceiros'] = [];
    }
    if (!isset($dados['streamers']) || !is_array($dados['streamers'])) {
        $dados['streamers'] = [];
    }
    return $dados;
}

function salvarDados(array $dados): bool
{
    $saida = [
        'versao' => 1,
        'atualizado' => gmdate('c'),
        'parceiros' => array_values($dados['parceiros']),
        'streamers' => array_values($dados['streamers']),
    ];
    $json = json_encode($saida, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
    $arquivo = @fopen(DADOS_ARQ, 'c+');
    if (!$arquivo) {
        return false;
    }
    $ok = flock($arquivo, LOCK_EX);
    if ($ok) {
        ftruncate($arquivo, 0);
        rewind($arquivo);
        $ok = fwrite($arquivo, $json) !== false;
        fflush($arquivo);
        flock($arquivo, LOCK_UN);
    }
    fclose($arquivo);
    return $ok;
}

// ------------------------------------------------------- backups e contadores

// Copia o dados.json atual antes de cada gravacao. Se a lista quebrar, da para voltar.
// Retorna true quando a copia foi feita (ou quando ainda nao ha dados) e false em erro.
function fazerBackup(): bool
{
    if (!is_file(DADOS_ARQ)) {
        return true;
    }
    if (!is_dir(BACKUP_DIR) && !@mkdir(BACKUP_DIR, 0755, true)) {
        return false;
    }
    $destino = BACKUP_DIR . '/dados-' . gmdate('Ymd-His') . '.json';
    if (!@copy(DADOS_ARQ, $destino)) {
        return false;
    }
    $arquivos = glob(BACKUP_DIR . '/dados-*.json') ?: [];
    sort($arquivos);
    while (count($arquivos) > BACKUPS_MAX) {
        $velho = array_shift($arquivos);
        if (is_string($velho)) {
            @unlink($velho);
        }
    }
    return true;
}

function listarBackups(): array
{
    $lista = [];
    foreach (glob(BACKUP_DIR . '/dados-*.json') ?: [] as $caminho) {
        $arquivo = basename($caminho);
        if (!preg_match('/^dados-\d{8}-\d{6}\.json$/', $arquivo)) {
            continue;
        }
        $lista[] = [
            'arquivo' => $arquivo,
            'quando' => gmdate('d/m/Y H:i', (int) @filemtime($caminho)) . ' UTC',
            'bytes' => (int) @filesize($caminho),
        ];
    }
    usort($lista, static fn (array $a, array $b): int => strcmp($b['arquivo'], $a['arquivo']));
    return array_slice($lista, 0, 10);
}

function contadoresVazios(): array
{
    return [
        'desde' => gmdate('c'),
        'atualizado' => gmdate('c'),
        'parceiros' => [],
        'downloads' => [
            'site' => ['setup' => 0, 'portatil' => 0],
            'app' => ['setup' => 0, 'portatil' => 0],
        ],
        'funil' => ['instalacao' => 0, 'uso' => 0],
    ];
}

function lerContadores(): array
{
    $bruto = is_file(CONTADORES_ARQ) ? (string) file_get_contents(CONTADORES_ARQ) : '';
    $lido = json_decode($bruto, true);
    if (!is_array($lido)) {
        return contadoresVazios();
    }
    $base = contadoresVazios();
    $base['desde'] = $lido['desde'] ?? $base['desde'];
    $base['atualizado'] = $lido['atualizado'] ?? '';
    $base['parceiros'] = is_array($lido['parceiros'] ?? null) ? $lido['parceiros'] : [];
    foreach (['site', 'app'] as $canal) {
        foreach (['setup', 'portatil'] as $tipo) {
            $base['downloads'][$canal][$tipo] = (int) ($lido['downloads'][$canal][$tipo] ?? 0);
        }
    }
    foreach (['instalacao', 'uso'] as $etapa) {
        $base['funil'][$etapa] = (int) ($lido['funil'][$etapa] ?? 0);
    }
    return $base;
}

function lerRelatos(): array
{
    $bruto = is_file(RELATOS_ARQ) ? (string) file_get_contents(RELATOS_ARQ) : '';
    $lido = json_decode($bruto, true);
    if (!is_array($lido)) {
        return [];
    }
    $lista = [];
    foreach ($lido as $item) {
        if (!is_array($item)) {
            continue;
        }
        $texto = limparRelato($item['texto'] ?? '', 1500);
        if ($texto === '') {
            continue;
        }
        $lista[] = [
            'quando' => (string) ($item['quando'] ?? ''),
            'texto' => $texto,
            'detalhes' => limparRelato($item['detalhes'] ?? '', 300),
            'versao' => (string) preg_replace('/[^0-9A-Za-z._-]/', '', (string) ($item['versao'] ?? '')),
            'sistema' => limparRelato($item['sistema'] ?? '', 40),
            'log' => limparRelato($item['log'] ?? '', 2500),
        ];
    }
    return array_reverse($lista);
}

// ---------------------------------------------------- contas da plataforma

function pastaDadosContas(): string
{
    $externo = dirname(__DIR__) . '/pim-dados';
    if (is_dir($externo)) {
        return $externo;
    }
    return __DIR__;
}

function contasArquivo(): string
{
    return pastaDadosContas() . '/contas.json';
}

function lerContasPlataforma(): array
{
    $bruto = is_file(contasArquivo()) ? (string) @file_get_contents(contasArquivo()) : '';
    $lido = json_decode($bruto, true);
    if (!is_array($lido) || !is_array($lido['contas'] ?? null)) {
        return [];
    }
    $lista = [];
    foreach ($lido['contas'] as $conta) {
        if (is_array($conta) && !empty($conta['id'])) {
            $lista[] = $conta;
        }
    }
    return $lista;
}

// Apaga uma conta da plataforma e tudo o que pertence a ela (sessoes e tokens).
function apagarContaPlataforma(string $id): bool
{
    if (!preg_match('/^[a-f0-9]{24}$/', $id)) {
        return false;
    }
    $arq = @fopen(contasArquivo(), 'c+');
    if (!$arq || !flock($arq, LOCK_EX)) {
        if ($arq) {
            fclose($arq);
        }
        return false;
    }
    rewind($arq);
    $banco = json_decode((string) stream_get_contents($arq), true);
    if (!is_array($banco) || !is_array($banco['contas'] ?? null)) {
        flock($arq, LOCK_UN);
        fclose($arq);
        return false;
    }
    $achou = false;
    $contas = [];
    foreach ($banco['contas'] as $conta) {
        if (is_array($conta) && ($conta['id'] ?? '') === $id) {
            $achou = true;
            continue;
        }
        $contas[] = $conta;
    }
    if (!$achou) {
        flock($arq, LOCK_UN);
        fclose($arq);
        return false;
    }
    $banco['contas'] = $contas;
    foreach (['sessoes', 'verificacoes', 'redefinicoes'] as $chave) {
        if (!isset($banco[$chave]) || !is_array($banco[$chave])) {
            continue;
        }
        foreach ($banco[$chave] as $hash => $item) {
            if (is_array($item) && ($item['conta'] ?? '') === $id) {
                unset($banco[$chave][$hash]);
            }
        }
    }
    $json = json_encode($banco, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
    ftruncate($arq, 0);
    rewind($arq);
    $ok = fwrite($arq, $json) !== false;
    fflush($arq);
    flock($arq, LOCK_UN);
    fclose($arq);
    return $ok;
}

// ------------------------------------------------------------------ login

$config = is_file(CONFIG_ARQ) ? include CONFIG_ARQ : null;
$hash = is_array($config) && isset($config['hash']) ? (string) $config['hash'] : '';
$sal = is_array($config) && isset($config['sal']) ? (string) $config['sal'] : '';
$iteracoes = is_array($config) && isset($config['iteracoes']) ? (int) $config['iteracoes'] : 210000;

if ($hash === '' || $sal === '') {
    http_response_code(503);
    echo '<!doctype html><meta charset="utf-8"><title>Painel desligado</title>';
    echo '<p>Painel desligado: falta a senha. Rode <code>node scripts/painel-senha.js</code> no computador e envie o site por FTP.</p>';
    exit;
}

if (empty($_SESSION['csrf'])) {
    $_SESSION['csrf'] = bin2hex(random_bytes(16));
}

$erro = '';
$aviso = '';
$logado = !empty($_SESSION['logado']);

// Sair.
if (isset($_GET['sair'])) {
    $_SESSION = [];
    session_destroy();
    header('Location: /painel');
    exit;
}

// Entrar.
if (!$logado && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && ($_POST['acao'] ?? '') === 'entrar') {
    $token = (string) ($_POST['csrf'] ?? '');
    $senha = (string) ($_POST['senha'] ?? '');
    $travaAte = (int) ($_SESSION['trava_ate'] ?? 0);
    if ($travaAte > time()) {
        $erro = 'Muitas tentativas. Espere alguns minutos.';
    } elseif (!hash_equals((string) $_SESSION['csrf'], $token)) {
        $erro = 'Página vencida. Tente de novo.';
    } elseif (hash_equals($hash, hash_pbkdf2('sha256', $senha, (string) hex2bin($sal), $iteracoes, 64, false))) {
        session_regenerate_id(true);
        $_SESSION['logado'] = true;
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
        $_SESSION['tentativas'] = 0;
        header('Location: /painel');
        exit;
    } else {
        $tentativas = (int) ($_SESSION['tentativas'] ?? 0) + 1;
        $_SESSION['tentativas'] = $tentativas;
        if ($tentativas >= 5) {
            $_SESSION['trava_ate'] = time() + 600;
            $_SESSION['tentativas'] = 0;
            $erro = 'Muitas tentativas. Espere 10 minutos.';
        } else {
            sleep(1);
            $erro = 'Senha errada.';
        }
    }
}

// Salvar.
if ($logado && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && ($_POST['acao'] ?? '') === 'salvar') {
    $token = (string) ($_POST['csrf'] ?? '');
    if (!hash_equals((string) $_SESSION['csrf'], $token)) {
        $erro = 'Página vencida. Recarregue e tente de novo.';
    } else {
        $erros = [];
        $parceiros = [];
        $usados = [];
        $pnomes = is_array($_POST['pnome'] ?? null) ? $_POST['pnome'] : [];
        foreach ($pnomes as $chave => $nomeBruto) {
            $i = (string) $chave;
            $nome = texto($nomeBruto, 60);
            $grupo = texto($_POST['pgrupo'][$i] ?? '', 60);
            $descricao = texto($_POST['ptexto'][$i] ?? '', 200);
            $link = trim((string) ($_POST['plink'][$i] ?? ''));
            if ($nome === '' && $link === '' && $grupo === '' && $descricao === '') {
                continue;
            }
            if ($nome === '') {
                $erros[] = 'Um parceiro está sem nome.';
                continue;
            }
            if (!preg_match('~^https?://~i', $link) || !filter_var($link, FILTER_VALIDATE_URL)) {
                $erros[] = 'O link de ' . $nome . ' não é um endereço http(s) válido.';
                continue;
            }
            $paises = [];
            $paisesBrutos = $_POST['ppaises'][$i] ?? [];
            if (is_array($paisesBrutos)) {
                foreach ($paisesBrutos as $paisCodigo) {
                    $paisCodigo = strtoupper(trim((string) $paisCodigo));
                    if ($paisCodigo !== '' && isset($LISTA_PAISES[$paisCodigo]) && !in_array($paisCodigo, $paises, true)) {
                        $paises[] = $paisCodigo;
                    }
                }
            }
            sort($paises);
            $id = strtolower((string) ($_POST['pid'][$i] ?? ''));
            $id = (string) preg_replace('/[^a-z0-9-]/', '', $id);
            if ($id === '' || isset($usados[$id])) {
                $id = 'p-' . bin2hex(random_bytes(4));
            }
            $usados[$id] = true;
            $parceiros[] = [
                'id' => $id,
                'nome' => $nome,
                'grupo' => $grupo,
                'texto' => $descricao,
                'link' => $link,
                'etiqueta' => !empty($_POST['petiqueta'][$i]),
                'visivel' => !empty($_POST['pvisivel'][$i]),
                'paises' => $paises,
            ];
        }

        $streamers = [];
        $usados = [];
        $scanais = is_array($_POST['scanal'] ?? null) ? $_POST['scanal'] : [];
        foreach ($scanais as $chave => $canalBruto) {
            $i = (string) $chave;
            $canal = strtolower(trim((string) $canalBruto));
            $nome = texto($_POST['snome'][$i] ?? '', 60);
            if ($canal === '' && $nome === '') {
                continue;
            }
            if (!preg_match('/^[a-z0-9_]{2,30}$/', $canal)) {
                $erros[] = 'O canal "' . $canal . '" não é um login válido. Use letras, números e _ (2 a 30).';
                continue;
            }
            $plataforma = (($_POST['splataforma'][$i] ?? '') === 'kick') ? 'kick' : 'twitch';
            $id = strtolower((string) ($_POST['sid'][$i] ?? ''));
            $id = (string) preg_replace('/[^a-z0-9-]/', '', $id);
            if ($id === '' || isset($usados[$id])) {
                $id = 's-' . bin2hex(random_bytes(4));
            }
            $usados[$id] = true;
            $streamers[] = [
                'id' => $id,
                'plataforma' => $plataforma,
                'canal' => $canal,
                'nome' => $nome !== '' ? $nome : $canal,
                'visivel' => !empty($_POST['svisivel'][$i]),
            ];
        }

        if ($erros) {
            $erro = implode(' ', $erros);
        } elseif (fazerBackup() && salvarDados(['parceiros' => $parceiros, 'streamers' => $streamers])) {
            $aviso = 'Dados salvos. O site já mostra a mudança. O app pega a lista ao abrir.';
        } else {
            $erro = 'Não consegui gravar dados.json. Confira a permissão do arquivo no servidor.';
        }
    }
}

// Restaurar um backup antigo.
if ($logado && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && ($_POST['acao'] ?? '') === 'restaurar') {
    if (!hash_equals((string) $_SESSION['csrf'], (string) ($_POST['csrf'] ?? ''))) {
        $erro = 'Página vencida. Recarregue e tente de novo.';
    } else {
        $arquivo = (string) ($_POST['arquivo'] ?? '');
        if (!preg_match('/^dados-\d{8}-\d{6}\.json$/', $arquivo)) {
            $erro = 'Backup inválido.';
        } else {
            $bruto = (string) @file_get_contents(BACKUP_DIR . '/' . $arquivo);
            $lido = json_decode($bruto, true);
            if (!is_array($lido) || !is_array($lido['parceiros'] ?? null) || !is_array($lido['streamers'] ?? null)) {
                $erro = 'Este backup não tem uma lista válida.';
            } elseif (fazerBackup() && salvarDados(['parceiros' => $lido['parceiros'], 'streamers' => $lido['streamers']])) {
                $aviso = 'Backup ' . $arquivo . ' restaurado. A lista anterior ficou salva em backups.';
            } else {
                $erro = 'Não consegui restaurar o backup.';
            }
        }
    }
}

// Zerar os contadores de cliques.
if ($logado && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && ($_POST['acao'] ?? '') === 'zerar') {
    if (!hash_equals((string) $_SESSION['csrf'], (string) ($_POST['csrf'] ?? ''))) {
        $erro = 'Página vencida. Recarregue e tente de novo.';
    } elseif (@file_put_contents(CONTADORES_ARQ, json_encode(contadoresVazios(), JSON_PRETTY_PRINT) . "\n") !== false) {
        $aviso = 'Contadores zerados.';
    } else {
        $erro = 'Não consegui zerar os contadores.';
    }
}

// Apagar uma conta da plataforma (pedido de exclusao).
if ($logado && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && ($_POST['acao'] ?? '') === 'apagar-conta-plataforma') {
    if (!hash_equals((string) $_SESSION['csrf'], (string) ($_POST['csrf'] ?? ''))) {
        $erro = 'Página vencida. Recarregue e tente de novo.';
    } elseif (apagarContaPlataforma((string) ($_POST['conta_id'] ?? ''))) {
        $aviso = 'Conta da plataforma apagada.';
    } else {
        $erro = 'Não consegui apagar essa conta.';
    }
}

// Apagar os relatos recebidos.
if ($logado && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && ($_POST['acao'] ?? '') === 'apagar-relatos') {
    if (!hash_equals((string) $_SESSION['csrf'], (string) ($_POST['csrf'] ?? ''))) {
        $erro = 'Página vencida. Recarregue e tente de novo.';
    } elseif ((!is_file(RELATOS_ARQ) || @unlink(RELATOS_ARQ)) && (!is_file(RELATOS_LIMITE_ARQ) || @unlink(RELATOS_LIMITE_ARQ))) {
        $aviso = 'Relatos apagados.';
    } else {
        $erro = 'Não consegui apagar os relatos.';
    }
}

$dados = lerDados();
$parceiros = $dados['parceiros'];
$streamers = $dados['streamers'];
$csrf = (string) $_SESSION['csrf'];
?>
<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Painel — Poke Idle Manager</title>
    <style>
      :root { --paper:#f3ecdf; --paper-2:#fbf7ed; --paper-3:#eee4d2; --ink:#17140f; --ink-soft:#574f3f; --brick:#b2352a; --forest:#1d5a44; --amber:#b9800f; --line:#d5c9b2; }
      * { box-sizing: border-box; }
      body { margin:0; background:var(--paper); color:var(--ink); font:15px/1.5 Georgia, serif; border-top:7px solid var(--brick); }
      .wrap { width:min(980px, 94vw); margin:0 auto; padding:24px 0 60px; }
      h1, h2, h3, label, button, .aviso, .erro, .info { font-family:"Arial Narrow","Segoe UI",Arial,sans-serif; }
      h1 { font-size:26px; text-transform:uppercase; letter-spacing:.04em; margin:0 0 4px; font-weight:800; }
      h2 { font-size:17px; text-transform:uppercase; letter-spacing:.05em; margin:34px 0 10px; border-bottom:3px solid var(--ink); padding-bottom:6px; }
      a { color:var(--brick); }
      .topo { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; flex-wrap:wrap; }
      .info { color:var(--ink-soft); font-size:12px; }
      .aviso, .erro { border:2px solid var(--ink); padding:9px 12px; margin:14px 0; font-weight:700; }
      .aviso { background:var(--forest); color:var(--paper-2); }
      .erro { background:var(--brick); color:var(--paper-2); }
      .linha { background:var(--paper-2); border:1.5px solid var(--ink); box-shadow:4px 4px 0 rgba(23,20,15,.12); padding:12px 14px; margin:0 0 12px; }
      .grade { display:grid; grid-template-columns:1fr 1fr; gap:8px 12px; }
      .grade .largo { grid-column:1 / -1; }
      label { display:block; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:.06em; color:var(--ink-soft); }
      input[type="text"], input[type="url"], input[type="password"], select {
        display:block; width:100%; margin-top:3px; padding:6px 8px; font:14px Georgia, serif;
        color:var(--ink); background:var(--paper); border:1.5px solid var(--ink); border-radius:0;
      }
      .opcoes { display:flex; gap:18px; align-items:center; margin-top:9px; flex-wrap:wrap; }
      .opcoes label { display:flex; align-items:center; gap:6px; font-size:11.5px; color:var(--ink); }
      input[type="checkbox"] { accent-color:var(--brick); width:16px; height:16px; }
      .rodape-linha { display:flex; justify-content:flex-end; margin-top:8px; }
      button { font-weight:800; text-transform:uppercase; letter-spacing:.04em; font-size:12px; padding:7px 12px; cursor:pointer; border:2px solid var(--ink); border-radius:0; background:var(--paper-2); color:var(--ink); box-shadow:3px 3px 0 rgba(23,20,15,.18); }
      button:hover { background:var(--paper-3); }
      button.principal { background:var(--brick); color:var(--paper-2); }
      button.apagar { background:var(--paper-2); color:var(--brick); border-color:var(--brick); box-shadow:none; }
      button.apagar:hover { background:var(--brick); color:var(--paper-2); }
      .acoes { display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-top:16px; }
      .vazio { color:var(--ink-soft); font-style:italic; margin:6px 0 12px; }
      form.login { max-width:420px; margin:60px auto; background:var(--paper-2); border:2px solid var(--ink); box-shadow:6px 6px 0 rgba(23,20,15,.14); padding:22px; }
      form.login input { margin:6px 0 14px; }
      table.numeros { width:100%; border-collapse:collapse; margin:8px 0 4px; font-family:"Arial Narrow","Segoe UI",Arial,sans-serif; font-size:13px; }
      table.numeros th, table.numeros td { border:1.5px solid var(--ink); padding:5px 8px; text-align:left; }
      table.numeros th { background:var(--paper-2); font-size:11px; text-transform:uppercase; letter-spacing:.05em; }
      table.numeros td b { font-size:14px; }
      table.numeros td.num { text-align:right; font-variant-numeric:tabular-nums; }
      .inline-form { display:flex; gap:8px; align-items:flex-end; flex-wrap:wrap; margin-top:10px; }
      .inline-form label { min-width:260px; flex:1; }
      .campo .rotulo { display:block; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:.06em; color:var(--ink-soft); }
      details.paises-menu { margin-top:3px; }
      details.paises-menu summary { cursor:pointer; padding:6px 8px; font:14px Georgia, serif; border:1.5px solid var(--ink); background:var(--paper); list-style:none; }
      details.paises-menu summary::-webkit-details-marker { display:none; }
      details.paises-menu summary::after { content:"▾"; float:right; font-family:"Arial Narrow","Segoe UI",Arial,sans-serif; }
      details.paises-menu[open] summary::after { content:"▴"; }
      .paises-lista { border:1.5px solid var(--ink); border-top:0; background:var(--paper-2); max-height:230px; overflow:auto; padding:6px 8px; }
      .paises-busca { display:block; width:100%; margin:0 0 6px; padding:5px 7px; font:13px Georgia, serif; color:var(--ink); background:var(--paper); border:1.5px solid var(--ink); border-radius:0; }
      .pais-item { display:flex; align-items:center; gap:6px; padding:2px 0; font:13px Georgia, serif; font-weight:400; text-transform:none; letter-spacing:0; color:var(--ink); }
      @media (max-width:640px) { .grade { grid-template-columns:1fr; } }
    </style>
  </head>
  <body>
    <div class="wrap">
<?php if (!$logado): ?>
      <h1>Painel</h1>
      <p class="info">Parceiros e streamers do Poke Idle Manager.</p>
      <?php if ($erro !== ''): ?><p class="erro"><?= e($erro) ?></p><?php endif; ?>
      <form class="login" method="post" action="/painel">
        <input type="hidden" name="acao" value="entrar" />
        <input type="hidden" name="csrf" value="<?= e($csrf) ?>" />
        <label for="senha">Senha do painel</label>
        <input type="password" id="senha" name="senha" autocomplete="current-password" required autofocus />
        <button class="principal" type="submit">Entrar</button>
      </form>
<?php else: ?>
      <div class="topo">
        <div>
          <h1>Painel</h1>
          <p class="info">Parceiros e streamers do Poke Idle Manager. Última gravação: <?= e($dados['atualizado'] ?? '') ?>.</p>
        </div>
        <p><a href="/painel?sair=1">Sair</a></p>
      </div>
      <?php if ($aviso !== ''): ?><p class="aviso"><?= e($aviso) ?></p><?php endif; ?>
      <?php if ($erro !== ''): ?><p class="erro"><?= e($erro) ?></p><?php endif; ?>

      <?php
      $contadores = lerContadores();
      $nomesPorId = [];
      foreach ($parceiros as $p) {
          if (!empty($p['id'])) {
              $nomesPorId[(string) $p['id']] = (string) ($p['nome'] ?? $p['id']);
          }
      }
      $totais = [];
      foreach ($contadores['parceiros'] as $cid => $vals) {
          $site = (int) ($vals['site'] ?? 0);
          $app = (int) ($vals['app'] ?? 0);
          $totais[(string) $cid] = ['site' => $site, 'app' => $app, 'total' => $site + $app];
      }
      arsort($totais);
      $baixados = $contadores['downloads'];
      $backups = listarBackups();
      $relatos = lerRelatos();
      $contasPlataforma = lerContasPlataforma();
      $totalContas = count($contasPlataforma);
      $confirmadas = 0;
      $porSkin = [];
      $porIdioma = [];
      $porVersao = [];
      foreach ($contasPlataforma as $conta) {
          if (!array_key_exists('email_verificado', $conta) || !empty($conta['email_verificado'])) {
              $confirmadas += 1;
          }
          $skin = (string) ($conta['skin'] ?? 'claro');
          $porSkin[$skin] = (int) ($porSkin[$skin] ?? 0) + 1;
          $idioma = (string) ($conta['idioma'] ?? 'pt');
          $porIdioma[$idioma] = (int) ($porIdioma[$idioma] ?? 0) + 1;
          $versao = (string) ($conta['uso']['versao'] ?? '');
          if ($versao !== '') {
              $porVersao[$versao] = (int) ($porVersao[$versao] ?? 0) + 1;
          }
      }
      arsort($porSkin);
      arsort($porIdioma);
      arsort($porVersao);
      $contasOrdenadas = $contasPlataforma;
      usort($contasOrdenadas, static fn (array $a, array $b): int => strcmp((string) ($b['visto'] ?? ''), (string) ($a['visto'] ?? '')));

      // Resumo: cliques, downloads e a taxa entre os dois.
      $cliquesSite = 0;
      $cliquesApp = 0;
      foreach ($totais as $t) {
          $cliquesSite += (int) $t['site'];
          $cliquesApp += (int) $t['app'];
      }
      $cliquesTotal = $cliquesSite + $cliquesApp;
      $baixadosSite = (int) $baixados['site']['setup'] + (int) $baixados['site']['portatil'];
      $baixadosApp = (int) $baixados['app']['setup'] + (int) $baixados['app']['portatil'];
      $baixadosTotal = $baixadosSite + $baixadosApp;
      $taxa = $cliquesTotal > 0 ? round($baixadosTotal / $cliquesTotal * 100, 1) : null;
      $instalacoes = (int) ($contadores['funil']['instalacao'] ?? 0);
      $usos = (int) ($contadores['funil']['uso'] ?? 0);
      $taxaInstalacao = $baixadosTotal > 0 ? round($instalacoes / $baixadosTotal * 100, 1) : null;
      ?>

      <h2>Cliques e downloads</h2>
      <p class="info">Contagem desde <?= e(date('d/m/Y', strtotime((string) ($contadores['desde'] ?? 'now')))) ?>. Sem IP e sem dado de quem clicou: só números.</p>
      <table class="numeros">
        <thead><tr><th>Parceiro</th><th class="num">Site</th><th class="num">App</th><th class="num">Total</th></tr></thead>
        <tbody>
<?php if (!$totais): ?>
          <tr><td colspan="4">Nenhum clique ainda.</td></tr>
<?php endif; ?>
<?php foreach ($totais as $cid => $t): ?>
          <tr>
            <td><?= e($nomesPorId[$cid] ?? $cid) ?></td>
            <td class="num"><?= (int) $t['site'] ?></td>
            <td class="num"><?= (int) $t['app'] ?></td>
            <td class="num"><b><?= (int) $t['total'] ?></b></td>
          </tr>
<?php endforeach; ?>
        </tbody>
      </table>
      <table class="numeros">
        <thead><tr><th>Download</th><th class="num">Site</th><th class="num">App</th><th class="num">Total</th></tr></thead>
        <tbody>
<?php foreach (['setup' => 'Instalador', 'portatil' => 'Portátil'] as $chave => $rotulo): ?>
          <tr>
            <td><?= e($rotulo) ?></td>
            <td class="num"><?= (int) ($baixados['site'][$chave] ?? 0) ?></td>
            <td class="num"><?= (int) ($baixados['app'][$chave] ?? 0) ?></td>
            <td class="num"><b><?= (int) ($baixados['site'][$chave] ?? 0) + (int) ($baixados['app'][$chave] ?? 0) ?></b></td>
          </tr>
<?php endforeach; ?>
        </tbody>
      </table>
      <h2>Funil</h2>
      <table class="numeros">
        <thead><tr><th>Etapa</th><th class="num">Total</th></tr></thead>
        <tbody>
          <tr><td>Cliques em parceiro</td><td class="num"><?= (int) $cliquesTotal ?></td></tr>
          <tr><td>Downloads (site + app)</td><td class="num"><?= (int) $baixadosTotal ?></td></tr>
          <tr><td>Instalações (primeira abertura)</td><td class="num"><b><?= (int) $instalacoes ?></b></td></tr>
          <tr><td>Dias com o app aberto</td><td class="num"><b><?= (int) $usos ?></b></td></tr>
        </tbody>
      </table>
      <p class="info">
<?php if ($taxaInstalacao === null): ?>
        A taxa de instalação aparece quando houver o primeiro download.
<?php else: ?>
        Instalações por 100 downloads: <?= e((string) $taxaInstalacao) ?>.
<?php endif; ?>
        O app conta a primeira abertura e um dia de uso. Sem IP, sem cookie e sem id de usuário.
      </p>
      <p class="info">
        <b>Resumo:</b> <?= (int) $cliquesTotal ?> clique(s) e <?= (int) $baixadosTotal ?> download(s).
<?php if ($taxa === null): ?>
        A taxa aparece quando houver o primeiro clique.
<?php else: ?>
        Taxa: <?= e((string) $taxa) ?> download(s) por 100 cliques.
<?php endif; ?>
      </p>
      <form class="inline-form" method="post" action="/painel" onsubmit="return confirm('Zerar todos os contadores?')">
        <input type="hidden" name="acao" value="zerar" />
        <input type="hidden" name="csrf" value="<?= e($csrf) ?>" />
        <button type="submit">Zerar contadores</button>
      </form>

      <h2>Contas da plataforma</h2>
      <p class="info">Só leitura e exclusão. O painel nunca mostra o hash da senha, sessões, tokens de confirmação ou de troca de senha. A conta é opcional e não é a conta do jogo.</p>
      <table class="numeros">
        <thead><tr><th>Total</th><th class="num">E-mail confirmado</th><th class="num">Pendente</th></tr></thead>
        <tbody>
          <tr><td>Contas criadas</td><td class="num"><b><?= (int) $confirmadas ?></b></td><td class="num"><b><?= (int) ($totalContas - $confirmadas) ?></b></td></tr>
        </tbody>
      </table>
      <p class="info"><b><?= (int) $totalContas ?></b> conta(s) no total.</p>
      <table class="numeros">
        <thead><tr><th>Skin</th><th class="num">Contas</th></tr></thead>
        <tbody>
<?php if (!$porSkin): ?>
          <tr><td colspan="2">Nenhuma ainda.</td></tr>
<?php endif; ?>
<?php foreach ($porSkin as $nome => $qtd): ?>
          <tr><td><?= e($nome) ?></td><td class="num"><b><?= (int) $qtd ?></b></td></tr>
<?php endforeach; ?>
        </tbody>
      </table>
      <table class="numeros">
        <thead><tr><th>Idioma</th><th class="num">Contas</th></tr></thead>
        <tbody>
<?php if (!$porIdioma): ?>
          <tr><td colspan="2">Nenhuma ainda.</td></tr>
<?php endif; ?>
<?php foreach ($porIdioma as $nome => $qtd): ?>
          <tr><td><?= e($nome) ?></td><td class="num"><b><?= (int) $qtd ?></b></td></tr>
<?php endforeach; ?>
        </tbody>
      </table>
<?php if ($porVersao): ?>
      <p class="info">Versões do app: 
<?php foreach (array_slice($porVersao, 0, 8, true) as $versao => $qtd): ?>        <?= e($versao) ?> (<?= (int) $qtd ?>) 
<?php endforeach; ?>      </p>
<?php endif; ?>
<?php if (!$contasOrdenadas): ?>
      <p class="vazio">Nenhuma conta criada ainda.</p>
<?php else: ?>
      <table class="numeros">
        <thead><tr><th>E-mail</th><th>E-mail confirmado</th><th>Skin</th><th>Idioma</th><th>Versão</th><th>Contas abertas</th><th>Última atividade</th><th></th></tr></thead>
        <tbody>
<?php foreach (array_slice($contasOrdenadas, 0, 40) as $conta): ?>
          <tr>
            <td><?= e((string) ($conta['email'] ?? '')) ?></td>
            <td><?= (!array_key_exists('email_verificado', $conta) || !empty($conta['email_verificado'])) ? 'Sim' : 'Pendente' ?></td>
            <td><?= e((string) ($conta['skin'] ?? 'claro')) ?></td>
            <td><?= e((string) ($conta['idioma'] ?? 'pt')) ?></td>
            <td><?= e((string) ($conta['uso']['versao'] ?? '—')) ?></td>
            <td><?= isset($conta['uso']['contas']) ? (int) $conta['uso']['contas'] : '—' ?></td>
            <td><?= e((string) ($conta['visto'] ?? '')) ?></td>
            <td>
              <form method="post" action="/painel" onsubmit="return confirm('Apagar esta conta da plataforma e todas as sessoes dela?')">
                <input type="hidden" name="acao" value="apagar-conta-plataforma" />
                <input type="hidden" name="csrf" value="<?= e($csrf) ?>" />
                <input type="hidden" name="conta_id" value="<?= e((string) ($conta['id'] ?? '')) ?>" />
                <button type="submit" class="apagar">Apagar</button>
              </form>
            </td>
          </tr>
<?php endforeach; ?>
        </tbody>
      </table>
      <p class="info">Mostrando até 40 contas, mais recentes primeiro.</p>
<?php endif; ?>

      <h2>Relatos</h2>
      <p class="info">Relatos enviados pelo app. O painel tira e-mails, IPs, tokens, números longos e nomes de usuário do Windows antes de guardar e de mostrar. O painel não guarda o IP de quem enviou.</p>
<?php if (!$relatos): ?>
      <p class="vazio">Nenhum relato recebido ainda.</p>
<?php else: ?>
      <p class="info"><?= count($relatos) ?> relato(s). Mais novo primeiro.</p>
<?php foreach ($relatos as $r): ?>
      <div class="linha">
        <p class="info">
          <b><?= e(date('d/m/Y H:i', strtotime($r['quando'] ?: 'now'))) ?> UTC</b>
          · Versão <?= e($r['versao'] !== '' ? $r['versao'] : '?') ?>
          · Windows <?= e($r['sistema'] !== '' ? $r['sistema'] : '?') ?>
<?php if ($r['detalhes'] !== ''): ?>          · <?= e($r['detalhes']) ?>
<?php endif; ?>        </p>
        <div style="white-space:pre-wrap"><?= e($r['texto']) ?></div>
<?php if ($r['log'] !== ''): ?>
        <details style="margin-top:6px">
          <summary>Últimas linhas do registro</summary>
          <pre style="white-space:pre-wrap;margin:6px 0 0;font-size:12px"><?= e($r['log']) ?></pre>
        </details>
<?php endif; ?>
      </div>
<?php endforeach; ?>
      <form class="inline-form" method="post" action="/painel" onsubmit="return confirm('Apagar todos os relatos?')">
        <input type="hidden" name="acao" value="apagar-relatos" />
        <input type="hidden" name="csrf" value="<?= e($csrf) ?>" />
        <button type="submit" class="apagar">Apagar relatos</button>
      </form>
<?php endif; ?>

      <h2>Backups</h2>
      <p class="info">Antes de cada gravação, o painel guarda uma cópia. Ficam as últimas <?= (int) BACKUPS_MAX ?>.</p>
<?php if (!$backups): ?>
      <p class="vazio">Nenhum backup ainda. O primeiro aparece na próxima gravação.</p>
<?php else: ?>
      <form class="inline-form" method="post" action="/painel" onsubmit="return confirm('Restaurar este backup? A lista atual vai para os backups.')">
        <input type="hidden" name="acao" value="restaurar" />
        <input type="hidden" name="csrf" value="<?= e($csrf) ?>" />
        <label>Backup
          <select name="arquivo">
<?php foreach ($backups as $b): ?>
            <option value="<?= e($b['arquivo']) ?>"><?= e($b['quando']) ?> — <?= e($b['arquivo']) ?> (<?= (int) $b['bytes'] ?> bytes)</option>
<?php endforeach; ?>
          </select>
        </label>
        <button type="submit">Restaurar</button>
      </form>
<?php endif; ?>

      <form method="post" action="/painel" id="form-painel">
        <input type="hidden" name="acao" value="salvar" />
        <input type="hidden" name="csrf" value="<?= e($csrf) ?>" />

        <h2>Parceiros</h2>
        <p class="info">O site mostra só os parceiros visíveis. O app usa a mesma lista, com o grupo de cada um. Ordem de cima para baixo. Sem país marcado, o parceiro aparece para todos os países.</p>
        <div id="lista-parceiros">
<?php foreach ($parceiros as $i => $p): ?>
          <div class="linha">
            <input type="hidden" name="pid[<?= e($i) ?>]" value="<?= e($p['id'] ?? '') ?>" />
            <div class="grade">
              <label>Nome <input type="text" name="pnome[<?= e($i) ?>]" value="<?= e($p['nome'] ?? '') ?>" maxlength="60" /></label>
              <label>Grupo <input type="text" name="pgrupo[<?= e($i) ?>]" value="<?= e($p['grupo'] ?? '') ?>" maxlength="60" /></label>
              <label class="largo">Texto <input type="text" name="ptexto[<?= e($i) ?>]" value="<?= e($p['texto'] ?? '') ?>" maxlength="200" /></label>
              <label class="largo">Link de afiliado <input type="url" name="plink[<?= e($i) ?>]" value="<?= e($p['link'] ?? '') ?>" maxlength="500" /></label>
            </div>
            <div class="opcoes">
              <label><input type="hidden" name="pvisivel[<?= e($i) ?>]" value="0" /><input type="checkbox" name="pvisivel[<?= e($i) ?>]" value="1"<?= !empty($p['visivel']) ? ' checked' : '' ?> /> Visível no site e no app</label>
              <label><input type="hidden" name="petiqueta[<?= e($i) ?>]" value="0" /><input type="checkbox" name="petiqueta[<?= e($i) ?>]" value="1"<?= !empty($p['etiqueta']) ? ' checked' : '' ?> /> Mostrar o grupo como etiqueta no site</label>
            </div>
            <div class="campo" style="margin-top:9px">
              <span class="rotulo">Países onde aparece</span>
              <details class="paises-menu" data-paises data-i="<?= e($i) ?>" data-sel="<?= e(implode(',', array_values(array_filter(is_array($p['paises'] ?? null) ? $p['paises'] : [], 'is_string')))) ?>">
                <summary>Todos os países</summary>
              </details>
            </div>
            <div class="rodape-linha"><button type="button" class="apagar" data-remover="1">Remover</button></div>
          </div>
<?php endforeach; ?>
        </div>
        <p class="acoes"><button type="button" id="add-parceiro">+ Adicionar parceiro</button></p>

        <h2>Streamers parceiros</h2>
        <p class="info">Aparecem no site e nas lives que o app abre no auto bônus (depois das 2 em destaque).</p>
        <div id="lista-streamers">
<?php foreach ($streamers as $i => $s): ?>
          <div class="linha">
            <input type="hidden" name="sid[<?= e($i) ?>]" value="<?= e($s['id'] ?? '') ?>" />
            <div class="grade">
              <label>Plataforma
                <select name="splataforma[<?= e($i) ?>]">
                  <option value="twitch"<?= (($s['plataforma'] ?? 'twitch') === 'twitch') ? ' selected' : '' ?>>Twitch</option>
                  <option value="kick"<?= (($s['plataforma'] ?? '') === 'kick') ? ' selected' : '' ?>>Kick</option>
                </select>
              </label>
              <label>Canal (login) <input type="text" name="scanal[<?= e($i) ?>]" value="<?= e($s['canal'] ?? '') ?>" maxlength="30" /></label>
              <label>Nome <input type="text" name="snome[<?= e($i) ?>]" value="<?= e($s['nome'] ?? '') ?>" maxlength="60" /></label>
            </div>
            <div class="opcoes">
              <label><input type="hidden" name="svisivel[<?= e($i) ?>]" value="0" /><input type="checkbox" name="svisivel[<?= e($i) ?>]" value="1"<?= !empty($s['visivel']) ? ' checked' : '' ?> /> Visível</label>
            </div>
            <div class="rodape-linha"><button type="button" class="apagar" data-remover="1">Remover</button></div>
          </div>
<?php endforeach; ?>
        </div>
        <p class="acoes"><button type="button" id="add-streamer">+ Adicionar streamer</button></p>

        <div class="acoes">
          <button class="principal" type="submit">Salvar tudo</button>
          <span class="info">A remoção vale quando você salvar.</span>
        </div>
      </form>

      <template id="tpl-parceiro">
        <div class="linha">
          <input type="hidden" name="pid[__i__]" value="" />
          <div class="grade">
            <label>Nome <input type="text" name="pnome[__i__]" value="" maxlength="60" /></label>
            <label>Grupo <input type="text" name="pgrupo[__i__]" value="" maxlength="60" /></label>
            <label class="largo">Texto <input type="text" name="ptexto[__i__]" value="" maxlength="200" /></label>
            <label class="largo">Link de afiliado <input type="url" name="plink[__i__]" value="" maxlength="500" placeholder="https://" /></label>
          </div>
          <div class="opcoes">
            <label><input type="hidden" name="pvisivel[__i__]" value="0" /><input type="checkbox" name="pvisivel[__i__]" value="1" checked /> Visível no site e no app</label>
            <label><input type="hidden" name="petiqueta[__i__]" value="0" /><input type="checkbox" name="petiqueta[__i__]" value="1" /> Mostrar o grupo como etiqueta no site</label>
          </div>
          <div class="campo" style="margin-top:9px">
            <span class="rotulo">Países onde aparece</span>
            <details class="paises-menu" data-paises data-i="__i__" data-sel="">
              <summary>Todos os países</summary>
            </details>
          </div>
          <div class="rodape-linha"><button type="button" class="apagar" data-remover="1">Remover</button></div>
        </div>
      </template>
      <template id="tpl-streamer">
        <div class="linha">
          <input type="hidden" name="sid[__i__]" value="" />
          <div class="grade">
            <label>Plataforma
              <select name="splataforma[__i__]">
                <option value="twitch" selected>Twitch</option>
                <option value="kick">Kick</option>
              </select>
            </label>
            <label>Canal (login) <input type="text" name="scanal[__i__]" value="" maxlength="30" /></label>
            <label>Nome <input type="text" name="snome[__i__]" value="" maxlength="60" /></label>
          </div>
          <div class="opcoes">
            <label><input type="hidden" name="svisivel[__i__]" value="0" /><input type="checkbox" name="svisivel[__i__]" value="1" checked /> Visível</label>
          </div>
          <div class="rodape-linha"><button type="button" class="apagar" data-remover="1">Remover</button></div>
        </div>
      </template>

      <template id="tpl-paises">
        <div class="paises-lista">
          <input type="search" class="paises-busca" placeholder="Buscar país" aria-label="Buscar país" />
<?php foreach ($LISTA_PAISES as $codigoPais => $nomePais): ?>
          <label class="pais-item"><input type="checkbox" value="<?= e($codigoPais) ?>" /> <?= e($nomePais) ?></label>
<?php endforeach; ?>
        </div>
      </template>

      <script>
        let proximo = 1000
        function normalizar(texto) {
          return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
        }
        function resumirPaises(menu) {
          const resumo = menu.querySelector('summary')
          if (!resumo) return
          const marcados = Array.from(menu.querySelectorAll('.paises-lista input[type="checkbox"]:checked'))
          const nomes = marcados.map((caixa) => (caixa.parentElement.textContent || '').trim())
          if (!nomes.length) {
            resumo.textContent = 'Todos os países'
            resumo.title = ''
            return
          }
          resumo.textContent = nomes.length === 1 ? nomes[0] : nomes.length + ' países selecionados'
          resumo.title = nomes.join(', ')
        }
        function montarPaises(menu) {
          const modelo = document.getElementById('tpl-paises')
          if (!modelo || menu.dataset.montado) return
          const indice = menu.dataset.i || ''
          const selecionados = (menu.dataset.sel || '').split(',').filter(Boolean)
          const lista = modelo.content.cloneNode(true)
          lista.querySelectorAll('input[type="checkbox"]').forEach((caixa) => {
            caixa.name = 'ppaises[' + indice + '][]'
            if (selecionados.includes(caixa.value)) caixa.checked = true
          })
          menu.append(lista)
          menu.dataset.montado = '1'
          resumirPaises(menu)
        }
        document.querySelectorAll('details[data-paises]').forEach(montarPaises)
        function adicionar(idModelo, idLista) {
          const modelo = document.getElementById(idModelo)
          const lista = document.getElementById(idLista)
          lista.insertAdjacentHTML('beforeend', modelo.innerHTML.split('__i__').join(String(proximo++)))
          const novo = lista.lastElementChild
          if (novo) novo.querySelectorAll('details[data-paises]').forEach(montarPaises)
        }
        document.getElementById('add-parceiro').addEventListener('click', () => adicionar('tpl-parceiro', 'lista-parceiros'))
        document.getElementById('add-streamer').addEventListener('click', () => adicionar('tpl-streamer', 'lista-streamers'))
        const formPainel = document.getElementById('form-painel')
        formPainel.addEventListener('click', (evento) => {
          const botao = evento.target.closest('[data-remover]')
          if (!botao) return
          botao.closest('.linha').remove()
        })
        formPainel.addEventListener('change', (evento) => {
          const menu = evento.target.closest('details[data-paises]')
          if (menu && evento.target.type === 'checkbox') resumirPaises(menu)
        })
        formPainel.addEventListener('keydown', (evento) => {
          if (evento.key === 'Enter' && evento.target.closest('.paises-busca')) evento.preventDefault()
        })
        formPainel.addEventListener('input', (evento) => {
          const busca = evento.target.closest('.paises-busca')
          if (!busca) return
          const termo = normalizar(busca.value)
          busca.closest('.paises-lista').querySelectorAll('.pais-item').forEach((item) => {
            item.hidden = termo !== '' && !normalizar(item.textContent).includes(termo)
          })
        })
      </script>
<?php endif; ?>
    </div>
  </body>
</html>

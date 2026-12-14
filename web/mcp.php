<?php
declare(strict_types=1);

// Servidor MCP do Poke Idle Manager.
// Transporte: Streamable HTTP (JSON-RPC por POST, sem sessão e sem login).
// É um servidor só de leitura: devolve fatos do site e não guarda nada.
// Os textos das ferramentas ficam em mcp-dados.json, ao lado deste arquivo.
// Endereço público: https://pokeidlemanager.com/mcp (regra no .htaccess).

const VERSOES = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26'];
const FLAGS = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;

$dados = json_decode((string) file_get_contents(__DIR__ . '/mcp-dados.json'), true);
if (!is_array($dados) || !isset($dados['ferramentas'])) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo '{"jsonrpc":"2.0","id":null,"error":{"code":-32603,"message":"Configuracao do servidor ausente."}}';
    exit;
}

function cabecalhos(string $versao = ''): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Expose-Headers: Mcp-Protocol-Version');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    if ($versao !== '') {
        header('Mcp-Protocol-Version: ' . $versao);
    }
}

function resposta($id, array $resultado): array
{
    return ['jsonrpc' => '2.0', 'id' => $id, 'result' => $resultado];
}

function erro($id, int $codigo, string $mensagem, array $extra = []): array
{
    $corpo = ['code' => $codigo, 'message' => $mensagem];
    if ($extra) {
        $corpo['data'] = $extra;
    }
    return ['jsonrpc' => '2.0', 'id' => $id, 'error' => $corpo];
}

// Versão pedida pelo cliente, no cabeçalho ou no _meta (norma 2026-07-28).
function versaoPedida(array $pedido): string
{
    $meta = $pedido['params']['_meta']['io.modelcontextprotocol/protocolVersion'] ?? '';
    if (is_string($meta) && $meta !== '') {
        return $meta;
    }
    $cabecalho = $_SERVER['HTTP_MCP_PROTOCOL_VERSION'] ?? '';
    return is_string($cabecalho) ? $cabecalho : '';
}

function listaFerramentas(array $dados): array
{
    $lista = [];
    foreach ($dados['ferramentas'] as $ferramenta) {
        $lista[] = [
            'name' => $ferramenta['name'],
            'title' => $ferramenta['title'],
            'description' => $ferramenta['description'],
            'inputSchema' => $ferramenta['inputSchema'],
            'annotations' => [
                'readOnlyHint' => true,
                'destructiveHint' => false,
                'idempotentHint' => true,
                'openWorldHint' => false,
            ],
        ];
    }
    return $lista;
}

function textoDaFerramenta(array $ferramenta, array $argumentos): string
{
    if (!isset($ferramenta['respostas'])) {
        return (string) ($ferramenta['texto'] ?? '');
    }
    $pergunta = isset($argumentos['pergunta']) ? trim((string) $argumentos['pergunta']) : '';
    $perguntas = [];
    foreach ($ferramenta['respostas'] as $par) {
        $perguntas[] = $par['pergunta'];
        if ($pergunta === '') {
            continue;
        }
        $alvo = mb_strtolower($pergunta);
        if (mb_strpos(mb_strtolower($par['pergunta']), $alvo) !== false) {
            return $par['pergunta'] . ' ' . $par['resposta'];
        }
    }
    return $pergunta === '' ? implode("\n", $perguntas) : implode("\n", $perguntas);
}

// Devolve a resposta do pedido, ou null quando é só uma notificação.
function trata(array $pedido, array $dados): ?array
{
    $temId = array_key_exists('id', $pedido);
    $id = $temId ? $pedido['id'] : null;
    $metodo = isset($pedido['method']) && is_string($pedido['method']) ? $pedido['method'] : '';
    $params = isset($pedido['params']) && is_array($pedido['params']) ? $pedido['params'] : [];

    if ($metodo === '' && $temId) {
        return erro($id, -32600, 'Pedido sem method.');
    }
    if ($metodo !== '' && !$temId) {
        // notifications/* e mensagens sem id não recebem resposta.
        return null;
    }

    // Identidade do servidor: tudo o que está em dados.json (nome, versão, site, ícone).
    $info = is_array($dados['servidor'] ?? null) ? $dados['servidor'] : [];
    $info['name'] = (string) ($info['name'] ?? 'poke-idle-manager');
    $info['version'] = (string) ($info['version'] ?? '0.1.0');
    $meta = ['io.modelcontextprotocol/serverInfo' => $info];

    switch ($metodo) {
        case 'initialize':
            $pedida = versaoPedida($pedido);
            return resposta($id, [
                'protocolVersion' => in_array($pedida, VERSOES, true) ? $pedida : VERSOES[0],
                'capabilities' => ['tools' => new stdClass()],
                'serverInfo' => $info,
                'instructions' => (string) ($dados['instrucoes'] ?? ''),
            ]);

        case 'ping':
            return resposta($id, ['resultType' => 'complete', '_meta' => $meta]);

        case 'server/discover':
            return resposta($id, [
                'resultType' => 'complete',
                'supportedVersions' => VERSOES,
                'capabilities' => ['tools' => new stdClass()],
                '_meta' => $meta,
                'instructions' => (string) ($dados['instrucoes'] ?? ''),
                'ttlMs' => 3600000,
                'cacheScope' => 'public',
            ]);

        case 'tools/list':
            return resposta($id, [
                'resultType' => 'complete',
                'tools' => listaFerramentas($dados),
                '_meta' => $meta,
                'ttlMs' => 3600000,
                'cacheScope' => 'public',
            ]);

        case 'tools/call':
            $nome = isset($params['name']) ? (string) $params['name'] : '';
            $argumentos = isset($params['arguments']) && is_array($params['arguments']) ? $params['arguments'] : [];
            foreach ($dados['ferramentas'] as $ferramenta) {
                if ($ferramenta['name'] !== $nome) {
                    continue;
                }
                return resposta($id, [
                    'resultType' => 'complete',
                    'content' => [['type' => 'text', 'text' => textoDaFerramenta($ferramenta, $argumentos)]],
                    'isError' => false,
                    '_meta' => $meta,
                ]);
            }
            return erro($id, -32602, 'Ferramenta desconhecida: ' . $nome);

        case 'resources/list':
            return resposta($id, ['resultType' => 'complete', 'resources' => []]);

        case 'prompts/list':
            return resposta($id, ['resultType' => 'complete', 'prompts' => []]);

        default:
            return erro($id, -32601, 'Método desconhecido: ' . $metodo);
    }
}

$metodoHttp = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($metodoHttp === 'OPTIONS') {
    http_response_code(204);
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id, Mcp-Method, Mcp-Name, Last-Event-ID');
    header('Access-Control-Max-Age: 86400');
    exit;
}

if ($metodoHttp !== 'POST') {
    http_response_code(405);
    header('Allow: POST, OPTIONS');
    cabecalhos();
    echo json_encode(
        ['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32000, 'message' => 'Use POST. Este servidor não abre fluxo de eventos.']],
        FLAGS
    );
    exit;
}

$corpo = (string) file_get_contents('php://input');
$entrada = json_decode($corpo, true);
if (!is_array($entrada)) {
    http_response_code(400);
    cabecalhos();
    echo json_encode(['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32700, 'message' => 'JSON inválido.']], FLAGS);
    exit;
}

// Lote de pedidos (versões antigas do protocolo) ou um pedido só.
$pedidos = isset($entrada['method']) ? [$entrada] : array_values(array_filter($entrada, 'is_array'));
if (!$pedidos) {
    http_response_code(400);
    cabecalhos();
    echo json_encode(['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32600, 'message' => 'Pedido vazio.']], FLAGS);
    exit;
}

// Versão do protocolo: recusa com -32022 quando o cliente usa uma versão desconhecida.
$versaoUsada = '';
foreach ($pedidos as $pedido) {
    $pedida = versaoPedida($pedido);
    if ($pedida === '') {
        continue;
    }
    if (!in_array($pedida, VERSOES, true)) {
        http_response_code(400);
        cabecalhos();
        echo json_encode(
            erro($pedido['id'] ?? null, -32022, 'Unsupported protocol version', ['supported' => VERSOES, 'requested' => $pedida]),
            FLAGS
        );
        exit;
    }
    $versaoUsada = $pedida;
}

$saida = [];
foreach ($pedidos as $pedido) {
    $resposta = trata($pedido, $dados);
    if ($resposta !== null) {
        $saida[] = $resposta;
    }
}

cabecalhos($versaoUsada !== '' ? $versaoUsada : VERSOES[0]);

if (!$saida) {
    // Só notificações: 202 sem corpo, como pede o protocolo.
    http_response_code(202);
    exit;
}

http_response_code(200);
echo json_encode(count($saida) === 1 && isset($entrada['method']) ? $saida[0] : $saida, FLAGS);

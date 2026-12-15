<?php
declare(strict_types=1);

// Limpeza de relatos: tira dados pessoais antes de guardar e antes de mostrar.
// Vale para o texto do usuario e para as linhas do registro do app.
function limparRelato($valor, int $maximo): string
{
    $texto = str_replace(["\r\n", "\r"], "\n", (string) $valor);
    // Caracteres de controle, menos quebra de linha e tabulacao.
    $texto = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $texto) ?? '';
    // E-mails.
    $texto = preg_replace('/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i', '[e-mail]', $texto) ?? '';
    // Caminhos com o nome de usuario do Windows.
    $texto = preg_replace('~([A-Z]:[\x5c/]Users[\x5c/])[^\x5c/\s\r\n]+~i', '$1...', $texto) ?? '';
    // Enderecos IP (v4 e v6).
    $texto = preg_replace('/\b(?:\d{1,3}\.){3}\d{1,3}\b/', '[ip]', $texto) ?? '';
    $texto = preg_replace('/\b(?:[0-9a-f]{4}:){2,7}[0-9a-f]{1,4}\b/i', '[ip]', $texto) ?? '';
    // Tokens parecidos com JWT.
    $texto = preg_replace('/\b[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/', '[token]', $texto) ?? '';
    // Numeros longos: telefone, CPF, cartao.
    $texto = preg_replace('/(?<!\d)(?:\d[\s().-]*){10,}\d(?!\d)/', '[numero]', $texto) ?? '';
    $texto = trim($texto);
    return function_exists('mb_substr') ? mb_substr($texto, 0, $maximo, 'UTF-8') : substr($texto, 0, $maximo);
}

// Prepara a pasta release-publico/ para uma release no GitHub.
//
// Uso: node scripts/preparar-release.js
//
// Ele:
//   1. confere se os .exe de web/downloads/ batem com o SHA-256 de web/downloads.json;
//   2. copia os .exe para release-publico/;
//   3. grava SHA256SUMS.txt e NOTAS-DA-VERSAO.md.
//
// Depois, com o GitHub CLI ligado na conta:
//   gh release create v0.1.0 release-publico/* --title "0.1.0" --notes-file release-publico/NOTAS-DA-VERSAO.md
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const raiz = path.resolve(__dirname, '..');
const webDir = path.join(raiz, 'web');
const pastaDownloads = path.join(webDir, 'downloads');
const saida = path.join(raiz, 'release-publico');
let falhas = 0;

function ok(cond, texto) {
  console.log((cond ? 'OK   ' : 'FALHA ') + texto);
  if (!cond) falhas += 1;
}

function sha256(arquivo) {
  return crypto.createHash('sha256').update(fs.readFileSync(arquivo)).digest('hex');
}

const pacote = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8'));
const versao = pacote.version;
const meta = JSON.parse(fs.readFileSync(path.join(webDir, 'downloads.json'), 'utf8'));

ok(Boolean(meta.versao), 'web/downloads.json tem versão');
ok(meta.versao === versao, 'a versão do site (' + meta.versao + ') é a do package.json (' + versao + ')');

fs.mkdirSync(saida, { recursive: true });
const linhas = [];

for (const item of meta.arquivos) {
  const nome = path.basename(new URL(item.url).pathname);
  const arquivo = path.join(pastaDownloads, nome);
  if (!fs.existsSync(arquivo)) {
    ok(false, 'achei ' + nome + ' em web/downloads/');
    continue;
  }
  const hash = sha256(arquivo);
  ok(hash === item.sha256, 'SHA-256 de ' + nome + ' bate com o site');
  const tamanho = fs.statSync(arquivo).size;
  ok(tamanho === item.bytes, 'tamanho de ' + nome + ' bate com o site');
  fs.copyFileSync(arquivo, path.join(saida, nome));
  linhas.push(hash + '  ' + nome);
}

if (falhas) {
  console.log('\n' + falhas + ' item(ns) errados. A release não foi preparada.');
  process.exit(1);
}

fs.writeFileSync(path.join(saida, 'SHA256SUMS.txt'), linhas.join('\n') + '\n');

const notas = `# Poke Idle Manager ${versao}

Programa grátis para Windows 10 e 11 (64 bits). Mostra até 4 contas do
Poke Idle World em uma janela: XP por hora, ouro, itens e bônus de live.

O app só lê o jogo. Ele não clica, não automatiza e não joga por ninguém.

## Arquivos

${meta.arquivos.map((item) => '- ' + path.basename(new URL(item.url).pathname) + ' — ' + (item.bytes / 1048576).toFixed(0) + ' MB').join('\n')}

## Como conferir o download

\`\`\`
Get-FileHash .\\PokeIdleManager-Setup-${versao}.exe -Algorithm SHA256
\`\`\`

${meta.arquivos.map((item) => '- ' + path.basename(new URL(item.url).pathname) + ': \`' + item.sha256 + '\`').join('\n')}

Os mesmos valores estão em https://pokeidlemanager.com/downloads.json.

## Aviso do Windows

O app ainda não tem assinatura digital paga. O SmartScreen pode avisar na
primeira execução. Clique em "Mais informações" e depois em "Executar assim
mesmo". O arquivo é o mesmo que está em https://pokeidlemanager.com/.

## Apoio opcional

O app tem um apoio opcional, desligado por padrão, que compartilha banda não
usada com o serviço Mellowtel. Você liga e desliga no próprio programa. Veja
https://pokeidlemanager.com/privacy.

## Licença

GPL-3.0. O nome e o ícone do projeto não entram na licença: veja TRADEMARCA.md.
`;
fs.writeFileSync(path.join(saida, 'NOTAS-DA-VERSAO.md'), notas);

console.log('\nPronto: ' + path.relative(raiz, saida));
console.log('  ' + path.join('release-publico', 'SHA256SUMS.txt'));
console.log('  ' + path.join('release-publico', 'NOTAS-DA-VERSAO.md'));
console.log('\nPara publicar a release:');
console.log('  gh release create v' + versao + ' release-publico/* --title "' + versao + '" --notes-file release-publico/NOTAS-DA-VERSAO.md');

#!/usr/bin/env node
// Prepara a pasta release-publico/ com os arquivos ja publicados no site.
//
// Uso:
//   node scripts/release-online.js                         -> le https://pokeidlemanager.com/downloads.json
//   node scripts/release-online.js --versao 0.3.1          -> exige que o site esteja nessa versao
//   node scripts/release-online.js --site http://127.0.0.1:4791 --saida <pasta>
//   node scripts/release-online.js --dry                   -> so lista os arquivos
//
// Ele baixa os 6 executaveis do site, confere tamanho e SHA-256 contra o
// downloads.json do proprio site, grava SHA256SUMS.txt, NOTAS-DA-VERSAO.md e
// VERSAO.txt. Quem cria a release no GitHub e o workflow release.yml (ou o gh
// release create indicado no fim).
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
function valor(nome) {
  const i = argv.indexOf(nome);
  return i !== -1 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : '';
}
const site = (valor('--site') || 'https://pokeidlemanager.com').replace(/\/$/, '');
const saida = path.resolve(raiz, valor('--saida') || 'release-publico');
const esperada = valor('--versao');
const dry = argv.includes('--dry');

function sha256(arquivo) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    fs.createReadStream(arquivo)
      .on('data', (pedaco) => hash.update(pedaco))
      .on('end', () => resolve(hash.digest('hex')))
      .on('error', reject);
  });
}

async function baixar(url, destino) {
  const res = await fetch(url, { signal: AbortSignal.timeout(600000) });
  if (!res.ok || !res.body) throw new Error('HTTP ' + res.status + ' em ' + url);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const saidaStream = fs.createWriteStream(destino);
  const { Readable } = require('node:stream');
  await new Promise((resolve, reject) => {
    Readable.fromWeb(res.body).pipe(saidaStream).on('finish', resolve).on('error', reject);
  });
}

async function main() {
  const res = await fetch(site + '/downloads.json', { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error('nao consegui ler ' + site + '/downloads.json: HTTP ' + res.status);
  const download = await res.json();
  const versao = String(download.versao || '').trim();
  if (!/^\d+\.\d+\.\d+$/.test(versao)) throw new Error('downloads.json remoto sem versao X.Y.Z');
  if (esperada && esperada !== versao) {
    throw new Error('o site esta na versao ' + versao + ', nao em ' + esperada);
  }
  const arquivos = Array.isArray(download.arquivos) ? download.arquivos : [];
  if (arquivos.length !== 6) throw new Error('downloads.json remoto lista ' + arquivos.length + ' arquivos (esperado 6)');

  console.log('Site: ' + site);
  console.log('Versao: ' + versao);
  console.log('Arquivos: ' + arquivos.length);
  for (const item of arquivos) {
    console.log('  ' + item.nome + ' — ' + (item.bytes / 1048576).toFixed(1) + ' MB');
    console.log('    ' + item.url);
  }
  if (dry) {
    console.log('\nSimulacao. Nada foi baixado nem gravado.');
    return;
  }

  fs.mkdirSync(saida, { recursive: true });
  const linhas = [];
  let falhas = 0;
  for (const item of arquivos) {
    const nome = path.basename(new URL(item.url).pathname);
    const destino = path.join(saida, nome);
    console.log('\nBaixando ' + nome + '...');
    await baixar(item.url, destino);
    const bytes = fs.statSync(destino).size;
    const hash = await sha256(destino);
    const okBytes = bytes === Number(item.bytes);
    const okHash = hash === item.sha256;
    if (!okBytes || !okHash) {
      falhas += 1;
      console.error('FALHA ' + nome + ': bytes ' + bytes + '/' + item.bytes + ', sha256 ' + hash);
      fs.rmSync(destino, { force: true });
      continue;
    }
    console.log('OK   ' + nome + ' (tamanho e SHA-256 conferem com o site)');
    linhas.push(hash + '  ' + nome);
  }
  if (falhas) {
    console.error('\n' + falhas + ' arquivo(s) com erro. A release nao foi preparada.');
    process.exit(1);
  }

  fs.writeFileSync(path.join(saida, 'SHA256SUMS.txt'), linhas.join('\n') + '\n');
  fs.writeFileSync(path.join(saida, 'VERSAO.txt'), versao + '\n');
  const notas = `# Poke Idle Manager ${versao}

Programa grátis para Windows 10 e 11 (64 bits). Mostra até 4 contas do
Poke Idle World e do PokeIdle.io em uma janela: XP por hora, ouro, itens e bônus de live.

O app só lê o jogo. Ele não clica, não automatiza e não joga por ninguém.

## Arquivos

${arquivos.map((item) => '- ' + path.basename(new URL(item.url).pathname) + ' — ' + (item.bytes / 1048576).toFixed(0) + ' MB').join('\n')}

## Como conferir o download

\`\`\`
Get-FileHash .\\PokeIdleManager-Multi-Setup-${versao}.exe -Algorithm SHA256
\`\`\`

${arquivos.map((item) => '- ' + path.basename(new URL(item.url).pathname) + ': `' + item.sha256 + '`').join('\n')}

Os mesmos valores estão em ${site}/downloads.json.

## Aviso do Windows

O app ainda não tem assinatura digital paga. O SmartScreen pode avisar na
primeira execução. Clique em "Mais informações" e depois em "Executar assim
mesmo". O arquivo é o mesmo que está em ${site}/.

## Apoio opcional

O app tem um apoio opcional, desligado por padrão, que compartilha banda não
usada com o serviço Mellowtel. Você liga e desliga no próprio programa. Veja
https://pokeidlemanager.com/privacy.

## Licença

GPL-3.0. O nome e o ícone do projeto não entram na licença: veja TRADEMARCA.md.
`;
  fs.writeFileSync(path.join(saida, 'NOTAS-DA-VERSAO.md'), notas);
  console.log('\nPronto: ' + path.relative(raiz, saida));
  console.log('  SHA256SUMS.txt, NOTAS-DA-VERSAO.md e VERSAO.txt gerados.');
  console.log('\nPara publicar a release:');
  console.log(
    '  gh release create v' +
      versao +
      ' release-publico/*.exe release-publico/SHA256SUMS.txt release-publico/NOTAS-DA-VERSAO.md --title "' +
      versao +
      '" --notes-file release-publico/NOTAS-DA-VERSAO.md',
  );
}

main().catch((erro) => {
  console.error('FALHA', erro.message);
  process.exit(1);
});

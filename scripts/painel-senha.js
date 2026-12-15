// Cria ou troca a senha do painel do site (https://pokeidlemanager.com/painel).
//
// Uso: node scripts/painel-senha.js
//
// Ele pede a senha duas vezes (sem mostrar o que você digita), grava o hash
// em web/painel-config.php (fora do Git) e lembra o próximo passo:
//   node scripts/deploy-web.js
//
// Também aceita a senha por variável de ambiente, para teste:
//   PAINEL_SENHA=minha-senha node scripts/painel-senha.js
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const crypto = require('node:crypto');

const raiz = path.resolve(__dirname, '..');
const web = path.join(raiz, 'web');
const config = path.join(web, 'painel-config.php');

// Mesmo algoritmo que o painel.php confere: PBKDF2-SHA256 com sal aleatório.
const ITERACOES = 210000;
const MINIMO = 10;

function perguntar(pergunta, oculto) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (oculto) {
      rl._writeToOutput = function (texto) {
        if (texto.includes('\n') || texto.includes('\r')) process.stdout.write('\n');
        else process.stdout.write('*');
      };
    }
    rl.question(pergunta, (resposta) => {
      rl.close();
      if (oculto) process.stdout.write('\n');
      resolve(resposta);
    });
  });
}

function gerarHash(senha, sal) {
  return crypto.pbkdf2Sync(senha, sal, ITERACOES, 32, 'sha256').toString('hex');
}

async function main() {
  let senha = process.env.PAINEL_SENHA;
  if (typeof senha !== 'string') {
    senha = await perguntar('Senha nova do painel: ', true);
    if (senha.length < MINIMO) {
      console.error('A senha precisa de pelo menos ' + MINIMO + ' caracteres.');
      process.exit(1);
    }
    const repetida = await perguntar('Repita a senha: ', true);
    if (repetida !== senha) {
      console.error('As senhas não são iguais. Nada foi gravado.');
      process.exit(1);
    }
  } else if (senha.length < MINIMO) {
    console.error('A senha precisa de pelo menos ' + MINIMO + ' caracteres.');
    process.exit(1);
  }

  const sal = crypto.randomBytes(16);
  const hash = gerarHash(senha, sal);
  const conteudo = [
    '<?php',
    '// Gerado por scripts/painel-senha.js. Fica fora do Git.',
    'return [',
    "  'algo' => 'pbkdf2-sha256',",
    '  ' + "'iteracoes' => " + ITERACOES + ',',
    "  'sal' => '" + sal.toString('hex') + "',",
    "  'hash' => '" + hash + "',",
    '];',
    '',
  ].join('\n');
  fs.writeFileSync(config, conteudo, 'utf8');
  console.log('OK   web/painel-config.php gravado.');
  console.log('Agora envie o site: node scripts/deploy-web.js');
  console.log('Depois abra https://pokeidlemanager.com/painel e entre com a senha.');
}

main().catch((erro) => {
  console.error('FALHA', erro.message);
  process.exit(1);
});

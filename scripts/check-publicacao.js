// Confere se o projeto pode ir para um repositório público.
//
// Uso: node scripts/check-publicacao.js
//
// Ele falha quando:
//   - o .gitignore não protege os arquivos com segredo;
//   - um arquivo com segredo aparece na lista do Git;
//   - um segredo real (senha do FTP ou chave da Mellowtel) aparece no texto de
//     algum arquivo que iria para o repositório;
//   - o .env tem alguma chave que não é do app (o instalador copia o .env).
//
// Os valores dos segredos nunca são mostrados na saída.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const raiz = path.resolve(__dirname, '..');
let falhas = 0;

function ok(cond, texto) {
  console.log((cond ? 'OK   ' : 'FALHA ') + texto);
  if (!cond) falhas += 1;
}

function readEnv(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const linha of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const limpa = linha.trim();
    if (!limpa || limpa.startsWith('#') || limpa.startsWith('[')) continue;
    const igual = limpa.indexOf('=');
    if (igual < 1) continue;
    out[limpa.slice(0, igual).trim()] = limpa.slice(igual + 1).trim();
  }
  return out;
}

// ---------------------------------------------------------------- .gitignore
const gitignore = fs.existsSync(path.join(raiz, '.gitignore'))
  ? fs.readFileSync(path.join(raiz, '.gitignore'), 'utf8')
  : '';

for (const item of ['.env', 'deploy.env', 'node_modules/', 'dist/', 'release/']) {
  ok(gitignore.includes(item), '.gitignore protege ' + item);
}
ok(gitignore.includes('release-publico/'), '.gitignore protege release-publico/');

// ------------------------------------------------------- segredos de verdade
const SEGREDOS = [];
const env = readEnv(path.join(raiz, '.env'));
const deploy = readEnv(path.join(raiz, 'deploy.env'));

// O instalador copia o .env para dentro do app. Por isso o .env só pode ter
// chaves do app. Senha do painel, FTP e outras chaves ficam no deploy.env.
const CHAVES_ENV_APP = ['MELLOWTEL_KEY', 'PIM_UPDATE_URL'];
const chavesEnv = Object.keys(env);
const chavesFora = chavesEnv.filter((nome) => !CHAVES_ENV_APP.includes(nome));
ok(
  chavesFora.length === 0,
  '.env tem só chaves do app (' + CHAVES_ENV_APP.join(', ') + ')' +
    (chavesFora.length ? ' — tire do .env: ' + chavesFora.join(', ') : '')
);
for (const [nome, valor] of Object.entries({ ...env, ...deploy })) {
  // Só valores com tamanho de segredo. Ignora host, usuário e diretório.
  if (!valor || valor.length < 8) continue;
  if (/^(ftp|ftps|sftp)$/i.test(valor)) continue;
  // Endereco e nome de usuario nao sao segredo: so a senha e a chave sao.
  if (/URL|HOST|USER|DIR|SECURE|PORT/i.test(nome)) continue;
  if (/^https?:\/\//i.test(valor)) continue;
  if (/^(ftp\.|localhost|127\.)/i.test(valor)) continue;
  if (/^domains\//i.test(valor)) continue;
  if (/^u\d+$/i.test(valor)) continue;
  SEGREDOS.push({ nome, valor });
}
ok(SEGREDOS.length > 0, 'achei os segredos locais para comparar (' + SEGREDOS.map((s) => s.nome).join(', ') + ')');

// ------------------------------------------------------- arquivos candidatos
const IGNORAR = new Set(['node_modules', 'dist', 'dist-web', 'release', 'release-publico', '.git', '.cloud-attachments', 'screenshots', 'copia-local']);
const EXTENSOES = new Set(['.ts', '.js', '.json', '.md', '.txt', '.html', '.yml', '.yaml', '.env', '.example', '.xml', '.php']);

function listar(dir, base = '') {
  const saida = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORAR.has(item.name)) continue;
    const rel = base ? base + '/' + item.name : item.name;
    const cheio = path.join(dir, item.name);
    if (item.isDirectory()) saida.push(...listar(cheio, rel));
    else if (EXTENSOES.has(path.extname(item.name)) || item.name.startsWith('.env')) saida.push({ rel, cheio });
  }
  return saida;
}

const arquivos = listar(raiz);

// Os arquivos com segredo existem no computador, mas ficam no .gitignore.
// Quem confere a lista do Git é o bloco abaixo.

// O texto dos arquivos não pode conter um segredo real.
for (const segredo of SEGREDOS) {
  const achados = arquivos
    .filter((a) => !/\.env(\.example)?$/.test(a.rel))
    .filter((a) => {
      const texto = fs.readFileSync(a.cheio, 'utf8');
      return texto.includes(segredo.valor);
    })
    .map((a) => a.rel);
  ok(achados.length === 0, 'nenhum arquivo do repositório tem o valor de ' + segredo.nome + (achados.length ? ' (' + achados.join(', ') + ')' : ''));
}

// ------------------------------------------------------------- lista do Git
let temGit = fs.existsSync(path.join(raiz, '.git'));
if (!temGit) {
  console.log('NOTA o projeto ainda não tem .git. Rode git init antes de publicar.');
  console.log('     O .gitignore e o conteúdo dos arquivos já foram conferidos acima.');
}
if (temGit) {
  ok(true, 'o projeto tem .git');
  const lista = execFileSync('git', ['ls-files'], { cwd: raiz, encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);
  ok(!lista.includes('.env'), 'o Git não segue o .env');
  ok(!lista.includes('deploy.env'), 'o Git não segue o deploy.env');
  ok(!lista.some((f) => f.startsWith('node_modules/')), 'o Git não segue node_modules/');
  ok(!lista.some((f) => f.startsWith('web/downloads/')), 'o Git não segue os .exe do site (eles vão na release)');
}

console.log(falhas ? '\n' + falhas + ' item(ns) para corrigir antes de publicar.' : '\nPronto para publicar: nenhum segredo no repositório.');
process.exit(falhas ? 1 : 0);

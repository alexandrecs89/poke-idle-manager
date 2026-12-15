// Envia o site (pasta web) para a Hostinger por FTP.
//
// Uso:
//   node scripts/deploy-web.js              -> envia HTML, textos e .htaccess (sem os .exe)
//   node scripts/deploy-web.js --all        -> envia tudo, inclusive downloads/*.exe
//   node scripts/deploy-web.js --dry        -> mostra o que seria enviado
//
// Dados de acesso: crie o arquivo "deploy.env" na raiz do projeto, com:
//   HOSTINGER_FTP_HOST=ftp.pokeidlemanager.com
//   HOSTINGER_FTP_USER=usuario
//   HOSTINGER_FTP_PASS=senha
//   HOSTINGER_FTP_DIR=domains/pokeidlemanager.com/public_html
//   HOSTINGER_FTP_SECURE=ftp         (ftps = FTP com TLS, ftp = sem TLS, sftp = SSH)
//
// No plano atual, a pasta do site é "domains/pokeidlemanager.com/public_html"
// e o certificado do servidor FTP é de outro domínio, então o TLS falha: use ftp.
//
// Não coloque o deploy.env em nenhum commit. Ele já está no .gitignore.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const webDir = path.join(root, 'web');
const envFile = path.join(root, 'deploy.env');

function readEnv(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean || clean.startsWith('#')) continue;
    const eq = clean.indexOf('=');
    if (eq < 1) continue;
    out[clean.slice(0, eq).trim()] = clean.slice(eq + 1).trim();
  }
  return out;
}

// Lista os arquivos do site, com caminho relativo e caminho no servidor.
function collect(dir, base = '') {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collect(full, rel));
    else files.push({ rel, full, size: fs.statSync(full).size });
  }
  return files;
}

// Aceita host com ou sem esquema ("ftp://host" vira "host").
function cleanHost(host) {
  return (host || '').replace(/^[a-z]+:\/\//i, '').replace(/\/+$/, '');
}

function buildUrl(cfg, rel) {
  const secure = (cfg.HOSTINGER_FTP_SECURE || 'ftps').toLowerCase();
  const scheme = secure === 'sftp' ? 'sftp' : 'ftp';
  const host = cleanHost(cfg.HOSTINGER_FTP_HOST);
  const dir = (cfg.HOSTINGER_FTP_DIR || 'public_html').replace(/^\/+|\/+$/g, '');
  // Cada arquivo vai para a pasta dele; --ftp-create-dirs cria o que faltar.
  const target = rel.split('/').slice(0, -1).join('/');
  return `${scheme}://${host}/${dir}/${target ? target + '/' : ''}`;
}

function main() {
  const args = new Set(process.argv.slice(2));
  const cfg = { ...readEnv(envFile), ...process.env };
  const missing = ['HOSTINGER_FTP_HOST', 'HOSTINGER_FTP_USER', 'HOSTINGER_FTP_PASS'].filter(
    (key) => !cfg[key],
  );
  if (missing.length) {
    console.error('Faltam dados de acesso: ' + missing.join(', '));
    console.error('Crie o arquivo deploy.env na raiz do projeto (veja o topo deste script).');
    process.exit(1);
  }

  // Lista quebrada nao vai para o servidor: o site e o app leem o mesmo arquivo.
  try {
    execFileSync(process.execPath, [path.join(__dirname, 'check-dados.js')], { stdio: 'inherit' });
  } catch {
    console.error('A lista de parceiros tem erro. Corrija antes de enviar.');
    process.exit(1);
  }

  const all = args.has('--all');
  const dry = args.has('--dry');
  const files = collect(webDir).filter((file) => all || !file.rel.startsWith('downloads/'));
  const total = files.reduce((sum, file) => sum + file.size, 0);
  console.log(`${files.length} arquivos, ${(total / 1048576).toFixed(1)} MB`);
  for (const file of files) console.log('  ' + file.rel);
  if (dry) {
    console.log('\nSimulação. Nada foi enviado.');
    return;
  }

  for (const file of files) {
    const url = buildUrl(cfg, file.rel);
    const curlArgs = [
      '--silent',
      '--show-error',
      '--fail',
      '--ftp-create-dirs',
      '--user',
      `${cfg.HOSTINGER_FTP_USER}:${cfg.HOSTINGER_FTP_PASS}`,
      '-T',
      file.full,
      url,
    ];
    if ((cfg.HOSTINGER_FTP_SECURE || 'ftps').toLowerCase() === 'ftps') curlArgs.push('--ssl-reqd');
    if ((cfg.HOSTINGER_FTP_SECURE || 'ftps').toLowerCase() === 'sftp') {
      // No sftp, o curl usa a senha do --user e cria as pastas sozinho.
      curlArgs.push('--insecure');
    }
    execFileSync('curl', curlArgs, { stdio: 'inherit' });
    console.log('OK   ' + file.rel);
  }
  console.log('\nEnvio terminado. Abra https://pokeidlemanager.com/ para conferir.');
}

main();

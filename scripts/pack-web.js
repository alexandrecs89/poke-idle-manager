// Gera os ZIPs de publicacao do site (pasta web -> dist-web).
// Uso: node scripts/pack-web.js
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const web = path.join(root, 'web');
const out = path.join(root, 'dist-web');

function findTar() {
  const win = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  if (process.platform === 'win32' && fs.existsSync(win)) return win;
  return 'tar';
}

const tar = findTar();
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) {
  if (f.endsWith('.zip')) fs.rmSync(path.join(out, f));
}

const jobs = [
  { name: 'pokeidlemanager.com.zip', args: ['-C', web, '.'] },
  { name: 'pokeidlemanager.com-sem-downloads.zip', args: ['--exclude', './downloads', '-C', web, '.'] },
  { name: 'downloads.zip', args: ['-C', web, 'downloads'] },
];

for (const job of jobs) {
  const file = path.join(out, job.name);
  execFileSync(tar, ['-a', '-c', '-f', file, ...job.args], { stdio: 'inherit' });
  const mb = (fs.statSync(file).size / 1048576).toFixed(1);
  console.log(`${job.name}  ${mb} MB`);
}

// Confere se o .htaccess entrou no ZIP principal.
const list = execFileSync(tar, ['-tf', path.join(out, 'pokeidlemanager.com.zip')]).toString();
if (!list.includes('.htaccess')) {
  console.error('ERRO: .htaccess nao esta no ZIP.');
  process.exit(1);
}
console.log('\nZIPs prontos em dist-web/. O .htaccess esta incluido.');

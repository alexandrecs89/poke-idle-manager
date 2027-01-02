#!/usr/bin/env node
// Comando unico de publicacao do site.
//
// Uso:
//   node scripts/publicar.js               conferencia + envio incremental + verificacao + registro
//   node scripts/publicar.js --all         inclui instaladores e JSONs de publicacao-site/
//   node scripts/publicar.js --dry         mostra o plano sem enviar
//   node scripts/publicar.js --sim         nao pergunta confirmacao (use so quando tiver certeza)
//   node scripts/publicar.js --forcar      reenvia tudo, mesmo igual ao manifesto
//   node scripts/publicar.js --rollback <id>  desfaz uma publicacao a partir do backup
//   node scripts/publicar.js --sem-indexnow   nao avisa o IndexNow no fim
//   node scripts/publicar.js --listar-sobras  lista arquivos do servidor fora do site atual (nao apaga)
//   node scripts/publicar.js --apagar <rel>   apaga do servidor uma sobra, com confirmacao
//   node scripts/publicar.js --limpar-backups apaga backups locais antigos (10 mais novos e 90 dias)
//
// O trabalho pesado fica em deploy-web.js. Este script so existe para ter um
// unico ponto de entrada documentado e mostrar a ajuda.
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const args = process.argv.slice(2)
if (args.includes('--help') || args.includes('-h')) {
  console.log(
    [
      'Uso: node scripts/publicar.js [--all] [--dry] [--sim] [--forcar] [--rollback <id>]',
      '',
      '  sem opcoes   confere, envia so o que mudou, verifica no ar e registra',
      '  --all        envia tambem os 6 executaveis e os 3 latest*.json',
      '  --dry        simula, sem enviar',
      '  --sim        pula a confirmacao (so use quando tiver certeza)',
      '  --forcar     ignora o manifesto e reenvia tudo',
      '  --rollback   reenvia os arquivos guardados em backups/publicacao/<id>/',
      '  --sem-indexnow   nao avisa o IndexNow no fim',
      '  --listar-sobras  lista arquivos do servidor fora do site atual (nao apaga)',
      '  --apagar <rel>   apaga do servidor uma sobra, com confirmacao',
      '  --limpar-backups apaga backups locais antigos (10 mais novos e 90 dias)',
    ].join('\n'),
  )
  process.exit(0)
}

const deploy = path.join(__dirname, 'deploy-web.js')
const r = spawnSync(process.execPath, [deploy, ...args], { stdio: 'inherit' })
process.exit(r.status === null ? 1 : r.status)

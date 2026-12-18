# Branches por setor

O projeto fica dividido em setores. Cada setor tem o seu branch e a `main`
tem tudo junto.

| Branch | Setor | Arquivos principais |
| --- | --- | --- |
| `main` | Integração | todo o projeto |
| `website` | Site pokeidlemanager.com | `web/` e os scripts do site |
| `discord` | Comunidade no Discord | `docs/discord.md` |
| `poke-idle-manager` | App Poke Idle Manager | `src/`, `renderer/`, `build/`, `tsconfig.json`, scripts do app, `docs/loja-microsoft.md`, `docs/melhorias.md` |
| `multi-idle` | App Multi Idle | `multijogos/` |

Arquivos comuns a todos os branches: `LICENSE`, `README.md`, `SECURITY.md`,
`TRADEMARCA.md`, `.gitattributes`, `.gitignore`, `.github/`, `package.json`,
`package-lock.json` e este arquivo.

## Scripts do site (`website`)

`build-downloads.js`, `build-images.js`, `build-pages.js`, `checar-links.js`,
`check-agent-ready.js`, `check-dados.js`, `check-web.js`, `indexnow.js`,
`make-gif.js`, `serve-web.js`, `test-conta-web.js`.

## Scripts do app (`poke-idle-manager`)

`cdp-click.js`, `cdp-eval.js`, `cdp-read.js`, `make-icon.js`,
`test-auto-bonus.js`, `test-conta-app.js`, `test-country.js`.

## Como trabalhar

1. Entre no branch do setor: `git switch website` (ou outro branch).
2. Faça as mudanças e o commit nesse branch.
3. Para juntar na `main`: `git switch main` e siga o passo a passo abaixo.

Use sempre `--no-ff --no-commit` no merge. Sem `--no-ff`, o Git faz avanço
rápido e a `main` perde os outros setores.

Na primeira vez que um branch de setor entra na `main`, o merge traz a remoção
dos outros setores. Antes de concluir o commit, restaure os outros setores.

Exemplo com o branch `website`:

```bash
git merge --no-ff --no-commit website
git checkout HEAD -- src renderer build multijogos tsconfig.json .env.example \
  docs/discord.md docs/loja-microsoft.md docs/melhorias.md \
  scripts/cdp-click.js scripts/cdp-eval.js scripts/cdp-read.js \
  scripts/make-icon.js scripts/test-auto-bonus.js scripts/test-conta-app.js \
  scripts/test-country.js
git commit -m "Junta o setor website na main."
```

Use a mesma ideia para os outros branches: depois do
`git merge --no-ff --no-commit`, restaure com
`git checkout HEAD -- <pastas e arquivos dos outros setores>`.
Depois disso, os próximos merges do mesmo branch entram sem remover nada.

Também dá para levar só um setor sem merge:

```bash
git checkout website -- web scripts/build-pages.js
```

## Observação sobre arquivos locais

O `.git/info/exclude` deste computador deixa de fora do Git alguns arquivos
internos (PHP do site, scripts de deploy, `backups/`, `deploy.env`). Eles não
entram em nenhum branch.

## Branch `multi-idle`

O app Multi Idle é um projeto à parte (`multijogos/package.json`). Ele não usa
as dependências da raiz.

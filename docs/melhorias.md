# Melhorias por prazo

Revisão do projeto em 16 de dezembro de 2026. Versão atual: 0.1.11.
Este plano não muda código. Cada item diz o problema e o resultado esperado.

## Curto prazo (até 2 dias e a semana atual)

### 1. Microsoft Store (espera a conta de desenvolvedor) — feito o preparo

Feito em 16/12/2026: script `dist:appx` com `scripts/build-appx.js` (lê
`APPX_PUBLISHER` e `APPX_IDENTITY_NAME` do `deploy.env`), configuração
`build.appx` no `package.json`, `deploy.env.example` e doc atualizado. Falta
rodar com os valores reais do Partner Center.

A verificação da conta leva até 2 dias. A loja pode pedir o pacote e a listagem.

- **O script `dist:msix` está errado.** O electron-builder 26.18.1 não tem o alvo
  `msix`; ele tem `appx` (Windows Store). Trocar o script para
  `electron-builder --win appx` e criar a configuração `win.appx`
  (`identityName`, `publisher`, `displayName`, `publisherDisplayName`).
  Os valores de `identityName` e `publisher` vêm do Partner Center.
- **Falta o Windows SDK.** O `makeappx` não está no computador. Instalar o
  Windows SDK antes de gerar o pacote.
- **Testar o pacote instalado.** Conferir se o app funciona empacotado: pastas
  de dados permitidas, login do jogo em janela separada e aviso da Mellowtel.
- **Montar a listagem.** Descrição, capturas, e-mail de contato e política de
  privacidade (`https://pokeidlemanager.com/privacy`). Explicar que o app só
  lê o jogo e que a Mellowtel é opcional e desligada por padrão.
- **Registrar no doc.** Atualizar `docs/loja-microsoft.md` com o status da
  verificação, o comando certo e o resultado da revisão.

### 2. Corrigir textos desatualizados — feito em 16/12/2026

README, LEIA e doc da loja corrigidos. ZIPs de `dist-web/` refeitos (236 MB).

- `README.md`: diz "Electron 33", mas o `package.json` usa Electron 45.
  O exemplo de release usa 0.1.4; trocar por 0.1.11. Citar o site em espanhol.
- `web/LEIA-ANTES-DE-PUBLICAR.txt`: ainda diz "O projeto ainda nao tem .git".
  A lista de arquivos não cita `es/`, os 6 guias EN/ES nem `.well-known`.
  Os tamanhos dos ZIPs (169 MB) não batem com `dist-web` (177 MB).
- Falta citar o comando de conferência local (`serve-web` + `check-web`).

### 3. Vulnerabilidades de desenvolvimento — feito em 16/12/2026

`overrides` aplicados. `npm audit` mostra 0 vulnerabilidades. Build, testes,
smoke e empacotamento conferidos. `check-publicacao` ignora as chaves `APPX_`.

O `npm audit` mostra 13 pacotes (1 alto, 12 moderados). Todos ficam em
devDependencies do `electron-builder`. O app publicado não usa esses pacotes.

- Opção A: aplicar `overrides` (`tar` 8.1.9, `semver` 7.8.6, `minimatch`
  11.0.13, `@electron/asar` 4.3.4, `@electron/universal` 3.0.6, `glob` 15.0.5)
  e depois rodar `npm run dist` e `npm run smoke`.
- Opção B: esperar uma versão nova do `electron-builder`.
- Não usar `npm audit fix --force` (faz downgrade do `electron-builder`).

### 4. Limpeza local — feito em 16/12/2026

`release/` ficou com 235 MB (só a 0.1.11). `release-publico/` e `web/downloads/`
não mudaram; os SHA-256 continuam iguais.

- `release/` tem 2,8 GB e 40 itens, com versões antigas e `win-unpacked`.
  Guardar só a 0.1.11 (ou apagar tudo depois de conferir `release-publico/`).
- `release-publico/` tem só a 0.1.11. Manter assim.

## Médio prazo (2 a 6 semanas)

### 5. Um comando só para conferir

Criar `npm run check` que roda: `build`, `test`, `check:dados`,
`check:publicacao`, `check-web` (com o servidor local) e `links`.

### 6. Integração contínua no GitHub

Hoje não há workflow em `.github/workflows/`. Criar um que rode em push e pull
request: `npm ci`, `npm run build`, `npm test` e `node scripts/check-dados.js`.
O build do instalador pode ficar para depois, por causa do custo e do Windows.

### 7. Estender o `check-web`

O `check-web.js` hoje só varre 3 páginas e testa o status de 6 URLs.
Fazer ele varre todas as páginas PT/EN/ES, os atalhos do `.htaccess`, o
`sitemap.xml` e os links `hreflang`.

### 8. Conferir a versão em todos os arquivos

Criar um script que falha se a versão de `package.json` não for igual à de
`web/downloads.json`, `web/latest.json`, `changelog` e dos links de download.
Hoje essa conferência é manual.

### 9. Release em menos passos

Hoje a publicação tem 7 passos no `LEIA` (build, copiar `.exe`, atualizar
página, `build-downloads`, `indexnow`, `pack-web`, `preparar-release`).
Criar `npm run release` que faz os passos locais em ordem e para no primeiro
erro. O envio por FTP e o `gh release create` continuam com confirmação.

### 10. Revisar o aviso de versão nova

O app lê `latest.json` com `PIM_UPDATE_URL`. Testar o fluxo inteiro: aviso na
janela, link de download e versão portátil. Decidir se o app só avisa (como
hoje) ou baixa e instala. Instalar sozinho pede assinatura digital.

### 11. Testar o app em inglês e espanhol

O `renderer/i18n.js` tem 563 linhas. Abrir o app em EN e ES e conferir os
textos, os botões e as mensagens de erro. Corrigir o que ficar cortado.

### 12. Assinatura digital

Decidir entre certificado OV, EV ou serviço de assinatura (por exemplo, Azure
Trusted Signing). Só faz sentido se o `.exe` do site continuar sendo o caminho
principal depois da loja. O custo está em `docs/loja-microsoft.md`.

## Longo prazo (3 a 6 meses)

### 13. Atualização automática

Com assinatura digital, avaliar `electron-updater` no lugar do aviso simples.
A release precisa de `latest.yml` e arquivos `.blockmap` (o build já gera).

### 14. Publicar a cada versão nos dois canais

Depois da loja aprovada, cada versão nova deve gerar o instalador NSIS, a
versão portátil e o pacote `appx`. Criar o passo no script de release e
registrar o envio no `docs/loja-microsoft.md`.

### 15. Separar os arquivos grandes

`src/main.ts` tem 3.188 linhas, `renderer/app.js` tem 2.182 e
`scripts/build-pages.js` tem 2.414. Separar por área (janelas, contas, leitura,
atualização, bandeja) antes de somar funções novas. Não é urgente; fazer aos
poucos quando mexer em cada área.

### 16. Documentação para agentes sempre igual ao site

O `llms.txt`, o `web/mcp-dados.json`, o `ai-catalog.json` e o `sitemap.xml`
citam páginas. Incluir a conferência deles no `npm run check` para não sair de
sincronia quando uma página mudar.

### 17. Revisar privacidade e apoio

Manter a Mellowtel desligada por padrão e visível no app e na página de
privacidade. Revisar a cada versão o que o app guarda (`conta.json`, sessão do
jogo) e o que os formulários do site guardam.

### 18. Dependências

O Dependabot já abre pull request toda segunda. Manter o Electron e a Mellowtel
atualizados em grupo e rodar o app antes de cada atualização de versão maior.

## Ordem recomendada

1. Corrigir textos (item 2) e conferir os `overrides` (item 3).
2. Quando a conta confirmar: pacote `appx` e envio para a loja (item 1).
3. `npm run check` e workflow (itens 5 e 6).
4. Script de versão e de release (itens 8 e 9).
5. Demais itens na ordem acima.

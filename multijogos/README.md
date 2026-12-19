# Idle Multi

Aplicativo Electron para acompanhar varias contas de jogos idle em uma janela so.

## Jogos

- Pokeidle.io (`https://pokeidle.io/app`)
- Poke Idle World (`https://poke.idleworld.online/play`)

O Multi Idle le o HUD visivel de cada jogo. Ele nao clica nem envia acoes no jogo. Cada conta tem sua propria sessao do Electron.

## Recursos

- Ate 4 contas por jogo, com layout em grade, destaque ou conta unica.
- Painel lateral com posicao, modo compacto e 6 temas.
- Alertas de pocoes e bolas, historico de 24 h com exportacao CSV e backup das configuracoes.
- Lives automaticas (Pokeidle.io e Poke Idle World), Twitch e Kick.
- Estado da sessao de cada conta, com botoes para relogar e limpar a sessao.
- Bonus do jogo (cast, live e outros), dados do Hunt Analyzer e sessoes de farm.
- Espaco de parceiros com os links do site. Os links abrem no navegador padrao, fora do app.

## Requisitos

- Node.js 22 ou mais novo
- Windows para empacotar o instalador (NSIS e portatil)

## Rodar

```bash
cd multijogos
npm install
npm start
```

O comando `start` compila o TypeScript e abre o Electron.

## Testar

```bash
npm --prefix multijogos test
```

Os testes rodam sem servidor externo:

- `test-sessao.js`: tokens do Poke Idle World, renovacao do acesso e leitura das lives com um servidor local simulado.
- `test-boosts.js`: bonus do jogo (cast, live e outros).
- `test-parceiros.js`: lista de parceiros, filtro por pais e links.
- `test-leitor.js`: leitura do HUD com as paginas de teste em `test-fixtures/`.

## Empacotar

```bash
npm --prefix multijogos run dist
```

O `electron-builder` gera um instalador NSIS e uma versao portatil em `multijogos/release/`. O icone do app vem de `build/icon.ico` e `src/assets/`. Para gerar os icones de novo, use `npm --prefix multijogos run icon`.

## Dados e privacidade

- O estado das contas e o historico ficam na pasta `userData` do Electron (`estado.json` e `historico.json`).
- O backup das configuracoes nao guarda tokens de sessao.
- Os tokens do Poke Idle World ficam em `sessions/<id>.json`, separados por conta. O app renova o acesso com o `refreshToken` como o jogo faz.
- Os parceiros e os streamers parceiros vem de `https://pokeidlemanager.com/dados.json`. Se o site nao responder, o app usa uma lista local de parceiros. O filtro por pais esconde parceiros fora da regiao.

## Estrutura

- `src/main.ts`: processo principal do Electron, contas, janelas, IPC e lives.
- `src/preload.ts`: ponte segura entre o painel e o processo principal.
- `src/jogos/`: leitores do HUD de cada jogo.
- `src/jogos/pokeidle-world/sessao.ts`: tokens, renovacao e leitura das lives do World.
- `src/parceiros.ts`: lista de parceiros e filtro por pais.
- `src/boosts.ts`: bonus do jogo.
- `renderer/`: painel HTML, CSS e JavaScript.
- `scripts/`: testes.
- `test-fixtures/`: paginas HTML usadas nos testes do leitor.

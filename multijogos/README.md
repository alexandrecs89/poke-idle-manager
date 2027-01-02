# Idle Multi

Versao atual: 0.3.1.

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
- Recuperacao automatica: conta Travada, sem conexao ou na tela de login e recarregada sozinha (ate 3 tentativas, espera crescente); ao esgotar, para e avisa no painel e no Discord.
- Leitura parada: se o HUD da conta nao muda por 5 min com a conta rodando, o cartao mostra "Leitura parada" e o painel e o Discord avisam que o jogo pode ter atualizado e quebrado o leitor. O aviso some quando o HUD volta a mudar.
- Producao parada: com a conta rodando, se o ouro/h e o XP/h ficarem zerados ou abaixo de 20% da media recente por 5 min, o cartao mostra "Producao parada" e o painel e o Discord avisam uma vez, com os valores e a media. O aviso some quando a producao volta ao normal.
- Eventos raros: quando o HUD visivel mostra um shiny (no log ou novo na equipe), item raro ou chefe, o app avisa no painel, no sistema e no Discord, sem clicar nem agir no jogo. A primeira leitura so guarda o que ja estava na tela.
- Resumo diario: uma vez por dia, apos a hora marcada (9 h), o painel mostra um resumo das ultimas 24 h com quedas, voltas, recargas, logins, contas sem login e a media de ouro/h e XP/h de cada conta. Com webhook configurado, o mesmo resumo vai para o Discord. O bloco "Historico de resumos (7 dias)" mostra os ultimos 7 dias so com totais e medias (sem nomes) e compara o dia mais novo com o dia anterior e com a media dos dias anteriores.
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
- `test-pasta-dados.js`: troca da pasta de dados antiga para a pasta da edicao.
- `test-migracao.js`: migracao dos dados do app antigo para o PIW.
- `test-navegacao.js`: bloqueio de janelas, permissoes e navegacao externa.
- `test-resumo-diario.js`: contadores do dia, gatilho uma vez por dia, ganhos medios das 24 h, arquivo salvo, historico de 7 dias sem nomes, comparacao com o dia e a media anterior e texto do Discord.
- `test-producao-parada.js`: regra do aviso de producao parada (zerado, limiar da media, tempo minimo) e texto do aviso.
- `test-atualizacao.js`: regras de versao, hosts e hash do instalador.
- `test-atualizacao-fluxo.js`: fluxo real de atualizacao contra servidor local (4 casos).
- `test-backup-automatico.js`: backup diario das configuracoes e restauracao.
- `test-versoes.js`: conferencia de versao entre pacote e site.
- `test-i18n.js`: traducoes em portugues, ingles e espanhol (chaves e marcadores).

A conferencia completa e `npm --prefix multijogos run check` (build, testes, versoes e dados do site).

O teste de login (`npm --prefix multijogos run test:login`) abre as paginas reais dos dois jogos, sem login salvo, e confere a tela de login, o bloqueio de popup e o bloqueio de navegacao externa. Precisa de internet e fica fora do `npm test`.

## Empacotar

```bash
npm --prefix multijogos run dist:principal
npm --prefix multijogos run dist:piw
npm --prefix multijogos run dist:pio
```

O `electron-builder` gera um instalador NSIS e uma versao portatil em `multijogos/release/<edicao>/`. O icone do app vem de `build/icon.ico` e `src/assets/`. Para gerar os icones de novo, use `npm --prefix multijogos run icon`.

## Dados e privacidade

- O estado das contas e o historico ficam na pasta `userData` do Electron (`estado.json` e `historico.json`).
- O resumo diario guarda em `resumo-diario.json` so o ID interno de cada conta e a contagem de quedas, voltas, recargas e logins desde o ultimo resumo, mais o historico dos ultimos 7 resumos diarios (contadores e medias de ouro/h e XP/h por conta, sem nomes). O texto do resumo (painel e Discord) fica so na memoria e some quando o app fecha.
- O modo automatico de lives abre 3 lives por padrao (opcao "5 (maximo)" no painel). Com "Ver lives" desligado, as lives ficam numa view oculta de 160x90 com CSS economico (so o video, sem animacoes), para o video continuar tocando e os pontos contarem com menos memoria.
- Para gastar menos memoria do processo GPU, os canvas 2D sao desenhados na CPU (`disable-accelerated-2d-canvas`) e as paginas dos jogos sao recarregadas sozinhas quando a memoria privada do processo GPU passa do limite configurado no bloco "Desempenho" (padrao 3072 MB; 0 desliga; espera de 10 min entre recargas).
- O bloco "Desempenho" do painel mostra o uso agora: CPU em % da maquina (nucleos no subtitulo), memoria do app, processo GPU contra o limite de recarga (com aviso perto ou acima do limite) e a divisao de CPU e memoria entre jogos, lives e app/GPU.
- As views fora da tela (contas do jogo nao selecionado, contas fora do layout, com as lives abertas ou com um popover aberto, e com a janela minimizada ou escondida na bandeja) ficam com `backgroundThrottling` ligado: o Chromium limita timers e animacoes dessas paginas e o jogo continua andando pelo WebSocket. As contas do jogo selecionado na tela rodam sem throttle.
- A cada dia o app guarda uma copia de `estado.json` e `historico.json` em `backups/backup-AAAA-MM-DD.json` (7 dias). O backup nao guarda tokens nem sessoes.
- Cada edicao tem a sua pasta em `%APPDATA%`: `poke-idle-manager-multi` (Multi), `poke-idle-manager-piw` (PIW) e `poke-idle-manager-pio` (PI.IO). No primeiro uso, a pasta das versoes antigas (`poke-idle-multijogos` ou `poke-idle-manager`) e renomeada para a pasta nova. Se a versao 0.1.x estiver aberta, o app avisa e pede para fechar antes de abrir.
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

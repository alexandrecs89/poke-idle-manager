# Poke Idle Manager

Painel grátis para Windows 10 e 11 que mostra até 4 contas do **Poke Idle World**
em uma janela: XP por hora, ouro, itens, bônus de live e aviso de queda.

O app **só lê o jogo**. Ele não clica, não captura, não automatiza e não joga por
ninguém. Toda ação dentro do jogo é do jogador.

- Site: https://pokeidlemanager.com/
- Download: https://pokeidlemanager.com/#download
- Versão em inglês do site: https://pokeidlemanager.com/en/
- Guia para agentes de IA: https://pokeidlemanager.com/llms.txt

## O que o app lê

- XP por hora, ouro, poções e bolas de cada conta.
- Bônus de live e de cast que o jogo mostra no topo.
- Quais lives o jogo está contando naquele momento.
- Pokémon e mapa ativos.

## O que o app não faz

- Não guarda e-mail nem senha do jogo. Guarda só a sessão que o jogo cria, no
  computador do usuário.
- Não cria conta, não vende item e não passa do limite de 4 contas.
- Não tem aposta, jogo de azar ou anúncio de aposta.

## Apoio opcional

O app tem um apoio opcional, **desligado por padrão**, que compartilha banda não
usada com o serviço [Mellowtel](https://www.mellowtel.com/). O usuário liga e
desliga no próprio programa. Isso aparece na página de privacidade:
https://pokeidlemanager.com/privacy

## Como compilar

```bash
npm install
npm run build        # TypeScript para dist/
npm run dist         # instalador NSIS e versão portátil em release/
npm run smoke        # abre o app e testa a janela principal
```

Electron 33, TypeScript 5. O build do Windows precisa de uma máquina Windows.

### Chave da Mellowtel

A chave fica fora do código, no arquivo `.env`:

```
MELLOWTEL_KEY=sua_chave
```

Copie `.env.example` para `.env` e cole a chave. **Nunca envie o `.env` para o
repositório.** O `package.json` copia esse arquivo para dentro do app instalado
(`extraResources`), então ele também aparece no `.exe` publicado.

### Chave da Forager

A busca de empresas na API da Forager fica no processo principal do app
(`src/forager.ts`). O renderer e o preload não leem a chave e não têm acesso ao
`.env`. A janela chama `window.api.foragerBuscarEmpresa(dominio)` e recebe só o
resultado. Na interface, o botão 🔍 no topo abre a busca de empresa pelo
domínio. As duas variáveis ficam no `.env`:

```
FORAGER_ACCOUNT_ID=seu_account_id
FORAGER_API_KEY=sua_chave
```

- `FORAGER_ACCOUNT_ID`: copie na página My account, em
  https://app.forager.ai/profile.
- `FORAGER_API_KEY`: crie em https://app.forager.ai/keys.

A busca de empresas (`organization_search`) custa 1 crédito quando encontra
resultado; busca vazia é grátis. Para testar a resposta local, sem rede e sem
crédito, rode `npm run test:forager`.

## Antes de publicar o repositório

```bash
node scripts/check-publicacao.js
```

O script confere o `.gitignore`, a lista do Git e procura a senha do FTP e a
chave da Mellowtel no texto dos arquivos. Ele não mostra os valores.

## Como publicar uma release

```bash
node scripts/build-downloads.js    # refaz web/downloads.json com versão, tamanho e SHA-256
node scripts/preparar-release.js   # confere o SHA-256 e monta release-publico/
gh release create v0.1.4 release-publico/* --title "0.1.4" --notes-file release-publico/NOTAS-DA-VERSAO.md
```

A release leva os mesmos `.exe` do site, com o mesmo SHA-256. O script falha se
os valores não baterem.

## Licença

GPL-3.0. Veja `LICENSE`. O nome e o ícone do projeto não entram na licença:
veja `TRADEMARCA.md`.

## Segurança

Como relatar um problema: veja `SECURITY.md`. Não abra issue pública com detalhe
de falha de segurança.

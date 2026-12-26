# Poke Idle Manager

Programa grátis para Windows 10 e 11 que mostra contas de **PokeIdle.io** e
**Poke Idle World** em uma janela só: XP por hora, ouro, itens, bônus de live
e aviso de queda.

Versão atual: **0.3.0**, em três edições:

- **Poke Idle Manager (Multi)** — edição principal, com PokeIdle.io e Poke
  Idle World no mesmo app.
- **PIW** — só Poke Idle World; usa os dados da versão antiga.
- **PI.IO** — só PokeIdle.io.

Cada edição tem instalador e versão portátil. Até 4 contas por jogo, em grade,
destaque ou conta única. Cada conta usa a sua própria sessão do jogo.

O app **só lê o jogo**. Ele não clica, não captura, não automatiza e não joga
por ninguém. Toda ação dentro do jogo é do jogador.

- Site: https://pokeidlemanager.com/
- Download: https://pokeidlemanager.com/#download
- Versão em inglês do site: https://pokeidlemanager.com/en/
- Versión en español del sitio: https://pokeidlemanager.com/es/
- Guia para agentes de IA: https://pokeidlemanager.com/llms.txt

## O que o app faz

- Lê XP por hora, ouro, poções, bolas e revives de cada conta.
- Mostra bônus de live, de cast e da Twitch.
- Alerta quando poções, bolas ou revives ficam abaixo do limite.
- Avisa quando uma conta está rodando, mas o ouro/h e o XP/h ficam zerados
  ou muito abaixo da média recente.
- Guarda histórico de 24 h, com exportação CSV e backup das configurações.
- Mostra CPU e memória do app e de cada conta, e recarrega uma conta
  sozinha quando ela passa do limite escolhido.
- Mostra um resumo do que aconteceu enquanto a janela ficou escondida ou
  minimizada (quedas, voltas e recargas).
- Mostra uma vez por dia um resumo das contas no painel e no Discord: quedas,
  voltas, recargas, contas sem login e ganhos por hora. Guarda os últimos 7
  resumos no painel, com comparação com o dia anterior e com a média dos dias
  anteriores.
- Pode mandar os avisos para um webhook do Discord, esconder os nomes das
  contas no modo transmissão e abrir junto com o Windows.
- Abre os links de parceiros no navegador padrão, fora do app.
- Avisa quando há versão nova e instala o arquivo baixado do site.

## O que o app não faz

- Não guarda e-mail nem senha do jogo. Guarda só a sessão que o jogo cria, no
  computador do usuário.
- Não cria conta, não vende item e não passa do limite de 4 contas por jogo.
- Não tem aposta, jogo de azar ou anúncio de aposta.

## Apoio opcional

O app tem um apoio opcional, **desligado por padrão**, que compartilha banda não
usada com o serviço [Mellowtel](https://www.mellowtel.com/). O usuário liga e
desliga no próprio programa. Isso aparece na página de privacidade:
https://pokeidlemanager.com/privacy

## Onde fica o código

- `multijogos/` — app atual (0.3.0), com as três edições.
- `web/` e `scripts/` — site, páginas, guias e scripts de publicação.
- `backups/app-antigo-0.1.13/` — cópia local do app antigo 0.1.x e dos
  binários 0.1.0. Não faz parte do repositório.

## Como compilar

O build do Windows precisa de uma máquina Windows. Node.js 22 ou mais novo.

```bash
cd multijogos
npm install
npm test                 # compila e roda os testes
npm run check            # testes + conferência de versões + dados do site
npm start                # compila e abre o app
npm run dist:principal   # instalador e portátil da edição Multi
npm run dist:piw         # instalador e portátil da edição PIW
npm run dist:pio         # instalador e portátil da edição PI.IO
```

Os arquivos saem em `multijogos/release/<edicao>/`. Electron 45,
TypeScript 5.

Os testes do Multi rodam sem servidor externo e cobrem sessão, bônus,
parceiros, alertas, layout das lives, leitores do HUD, migração, atualização
e conferência de versões. A CI fica em `.github/workflows/ci.yml`.

### Chave da Mellowtel

Copie `.env.example` para `.env` (na raiz ou em `multijogos/`) e preencha
`MELLOWTEL_KEY`:

```
MELLOWTEL_KEY=sua_chave
```

O `.env` é ignorado pelo Git. Nunca envie esse arquivo para o repositório nem
para uma issue.

## Licença

GPL-3.0. Veja `LICENSE`. O nome e o ícone do projeto não entram na licença:
veja `TRADEMARCA.md`.

## Segurança

Para relatar um problema de segurança, veja `SECURITY.md`. Não abra issue
pública com detalhe de falha de segurança.

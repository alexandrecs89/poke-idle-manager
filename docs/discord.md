# Servidor Discord do Multi Idle

Guia pronto para montar o servidor de comunidade da plataforma Multi Idle.
Este documento descreve a estrutura e guarda os textos. O servidor em si é
criado na sua conta do Discord.

O plano usa só recursos nativos do Discord: regras, triagem de membros,
onboarding, AutoMod, anúncios e canais de fórum. Não precisa de bot pago.

## 1. Identidade e ideia

- **Nome:** Multi Idle
- **Descrição:** Comunidade dos apps Multi Idle e Poke Idle Manager. Até 4 contas em uma janela. O app só lê o jogo. Nunca pedimos sua senha.
- **Ícone:** o ícone do app, em 512×512. Não use arte oficial de Pokémon nem marca dos jogos.
- **Banner:** 960×540, com o nome, a frase "O app só lê o jogo" e "Nunca pedimos sua senha".
- **Idioma:** português. O canal `#internacional` recebe inglês e espanhol.
- **Ideia:** um servidor só com o que ajuda o jogador: início claro, ajuda rápida, relato de erro, sugestão com resposta e um lugar para lives da comunidade.
- **Limite de canais:** menos de 20. Canal vazio passa ideia de servidor abandonado.

### Estrutura em uma olhada

```
📌 COMECE AQUI
  #boas-vindas   #regras   #anuncios   #status
💬 COMUNIDADE
  #bate-papo   #dicas-e-guias   #mostre-seu-setup
  #lives-e-streamers   #off-topic   #internacional
🛠️ AJUDA E FEEDBACK
  #ajuda   #relatar-bugs   #sugestoes   #seguranca
🔊 VOZ (opcional)
  Geral   Jogatina
```

## 2. Ordem para montar

1. Crie o servidor com o modelo "Comunidade" ou em branco. Ajuste nome, ícone e descrição.
2. Ative a Comunidade: **Configurações do Servidor → Ativar Comunidade**. Escolha `#regras` e `#anuncios` como canais de regras e de atualizações.
3. Crie os cargos da seção 3.
4. Crie as categorias e os canais da seção 4. Cole os tópicos prontos.
5. Ajuste as permissões e o modo lento.
6. Ligue a triagem de membros e o onboarding (seção 6).
7. Crie as regras do AutoMod (seção 7).
8. Publique e fixe os textos da seção 5, nesta ordem: boas-vindas, regras, segurança, primeiro anúncio.
9. Gere um convite permanente: sem limite de usos e sem data para expirar.
10. Teste com uma conta sem cargo da equipe: entre pelo convite, aceite as regras e tente escrever em cada canal.
11. Só adicione bot se aparecer uma necessidade clara (tickets, estatísticas, feed de versões). Dê ao bot só as permissões necessárias.

## 3. Cargos e permissões

| Cargo | Cor sugerida | Quem recebe | Permissões principais |
| --- | --- | --- | --- |
| Fundador | vermelho `#e63946` | dono | Administrador |
| Moderação | azul `#3b82f6` | moderadores | Gerenciar canais, mensagens e tópicos; gerenciar cargos abaixo do seu; expulsar, suspender e banir; ver o histórico de mensagens |
| Suporte | verde `#22c55e` | quem responde ajuda e bugs | Gerenciar tópicos, mensagens e tags em `#ajuda`, `#relatar-bugs` e `#sugestoes` |
| Streamer | roxo `#a855f7` | canais aprovados no Programa de Streamers | Enviar mensagens, links e anexos em `#lives-e-streamers` |
| Bot | cinza `#64748b` | bots | Só as permissões que cada bot pedir |

- Não crie cargo "Membro". Depois de aceitar as regras, a pessoa fala como `@everyone`.
- Membro novo não fala enquanto não aceitar as regras (triagem de membros).
- Dê cargo de equipe só a quem precisa. Revise a lista a cada 3 meses.
- Cargo Streamer: peça o link do canal em `#ajuda`. Confira se o canal segue o Programa de Streamers antes de dar o cargo.

## 4. Estrutura de canais

O tópico de cada canal vai em **Editar canal → Tópico**.

### 📌 COMECE AQUI

| Canal | Tipo | Quem escreve | Tópico |
| --- | --- | --- | --- |
| `#boas-vindas` | Texto | Equipe | O que é o Multi Idle, por onde começar e os links oficiais. |
| `#regras` | Texto | Equipe | Regras do servidor. Leia e aceite para liberar os canais. |
| `#anuncios` | Anúncios | Fundador e Moderação | Versões novas, avisos e novidades. Só a equipe escreve. |
| `#status` | Anúncios | Fundador e Moderação | Problemas conhecidos e correções. Confira aqui antes de relatar. |

### 💬 COMUNIDADE

| Canal | Tipo | Quem escreve | Tópico |
| --- | --- | --- | --- |
| `#bate-papo` | Texto | Todos | Converse com outros jogadores. Dúvida? Use `#ajuda`. |
| `#dicas-e-guias` | Fórum | Todos | Compartilhe guias e dicas. Tags: Guia, Dica, Poke Idle World, Pokeidle.io. |
| `#mostre-seu-setup` | Texto | Todos | Mostre sua janela com até 4 contas. Apague nome, e-mail e código de login. |
| `#lives-e-streamers` | Texto | Cargo Streamer (leitura para todos) | Lives e canais da comunidade. Só o cargo Streamer publica. Responda nos tópicos. |
| `#off-topic` | Texto | Todos | Assunto livre, dentro das regras. |
| `#internacional` | Texto | Todos | English and Español welcome. As regras do servidor valem aqui. |

### 🛠️ AJUDA E FEEDBACK

| Canal | Tipo | Quem escreve | Tópico |
| --- | --- | --- | --- |
| `#ajuda` | Fórum | Todos | Dúvida sobre instalação, login ou leitura do jogo. Marque a tag Resolvido quando acabar. |
| `#relatar-bugs` | Fórum | Todos | Relate um erro com versão, Windows e passos. Não escreva senha nem e-mail. |
| `#sugestoes` | Fórum | Todos | Ideia para o app, o site ou os jogos. Vote com 👍 nas ideias que quiser. |
| `#seguranca` | Texto | Equipe | Falha de segurança? Escreva para contato@pokeidlemanager.com com o assunto Segurança. |

### 🔊 VOZ (opcional)

| Canal | Tipo | Quem entra | Tópico |
| --- | --- | --- | --- |
| `Geral` | Voz | Todos | Conversa por voz. |
| `Jogatina` | Voz | Todos | Jogar junto e ver lives. |

### Permissões fora do padrão

- **Canais só de leitura** (`#boas-vindas`, `#regras`, `#anuncios`, `#status`, `#seguranca`): `@everyone` com Ver canal **sim**; Enviar mensagens **não**; Criar tópicos **não**; Reagir **sim**.
- **`#anuncios` e `#status`**: só Fundador e Moderação enviam. Anúncio do Discord não cria tópico público para respostas por padrão. Use "Criar tópico" no anúncio quando quiser discussão.
- **`#lives-e-streamers`**: `@everyone` com Ver canal **sim**, Enviar mensagens **não**, Criar tópicos públicos **sim**. Cargo Streamer com Enviar mensagens, links e anexos **sim**. Assim, todos respondem nos tópicos e só o Streamer abre post.
- **Fóruns** (`#ajuda`, `#relatar-bugs`, `#sugestoes`, `#dicas-e-guias`): ative **Exigir tag** em `#ajuda`, `#relatar-bugs` e `#sugestoes`. Fixe o modelo de cada fórum como primeira mensagem.
- **Modo lento:** 5 segundos em `#bate-papo`, 10 segundos em `#off-topic` e 30 segundos dentro dos tópicos de `#ajuda` e `#relatar-bugs` (opcional).
- **Menções:** negue "Mencionar @everyone" para `@everyone`.

## 5. Textos prontos

Copie e cole. Fixe cada texto no canal.

### 5.1 `#boas-vindas`

```markdown
👋 Bem-vindo ao **Multi Idle**!

Aqui você tira dúvidas, relata erros, sugere melhorias e acompanha as versões
dos apps da plataforma:

- **Poke Idle Manager** — até 4 contas do Poke Idle World em uma janela.
- **Idle Multi** — Poke Idle World e Pokeidle.io no mesmo painel, até 4 contas por jogo.

O app **só lê o jogo**. Ele não clica, não automatiza e não joga por você.
Toda ação no jogo é sua.

**Por onde começar**
1. Leia #regras e aceite. Isso libera os canais.
2. Veja #status antes de relatar um erro.
3. Dúvida? Abra um tópico em #ajuda.
4. Achou um erro? Use #relatar-bugs.
5. Tem uma ideia? Escreva em #sugestoes.
6. Quer divulgar sua live? Peça o cargo Streamer em #ajuda.

**Links oficiais**
- Site e download: https://pokeidlemanager.com/
- Guias: https://pokeidlemanager.com/guias.html
- Versões: https://pokeidlemanager.com/changelog.html
- Privacidade: https://pokeidlemanager.com/privacidade.html
- Termos: https://pokeidlemanager.com/termos.html
- Segurança: https://pokeidlemanager.com/guia-seguranca.html
- Contato: contato@pokeidlemanager.com

⚠️ **A equipe nunca pede sua senha, código de login ou token.**
Não envie esses dados para ninguém, nem para a equipe.

O Multi Idle é um projeto independente. Não é afiliado aos criadores dos jogos.
```

### 5.2 `#regras`

```markdown
**Regras do Multi Idle**

1. **Respeite as pessoas.** Sem ofensa, assédio, ameaça ou preconceito.
2. **Sem spam ou divulgação.** Lives e canais só em #lives-e-streamers. Convite de outro servidor só com permissão da equipe.
3. **O app só lê o jogo.** Não peça, ofereça ou ensine automação, macro, script ou bot de jogo.
4. **Nunca peça senha.** Não publique nem peça senha, código de login, token ou cookie. A equipe nunca pede esses dados.
5. **Até 4 contas por jogo.** Não venda, compre, alugue ou troque contas.
6. **Sem golpe ou conteúdo proibido.** Sem aposta, jogo de azar, conteúdo adulto, droga ou link suspeito.
7. **Use o canal certo.** Dúvida em #ajuda. Erro em #relatar-bugs. Ideia em #sugestoes.
8. **Proteja seus dados.** Apague nome, e-mail, personagem e código de login das capturas de tela.
9. **Falha de segurança não vai em canal público.** Escreva para contato@pokeidlemanager.com com o assunto Segurança.
10. **A moderação decide.** Pode apagar mensagem, trancar tópico, dar advertência, suspender ou banir.

Ao aceitar, você concorda com estas regras.
O servidor é independente e não é afiliado aos criadores dos jogos.
```

### 5.3 `#seguranca`

```markdown
🔒 **Segurança**

- A equipe nunca pede sua senha, código de login, token ou cookie.
- Ninguém da equipe inicia conversa privada pedindo login. Desconfie de quem pedir.
- O app não guarda a senha do jogo. A sessão do jogo fica no seu computador.
- Achou uma falha? Escreva para **contato@pokeidlemanager.com** com o assunto `Segurança`. Não abra tópico público com detalhes.
- Guia de segurança: https://pokeidlemanager.com/guia-seguranca.html
- Viu golpe ou conta falsa no servidor? Marque a Moderação em #ajuda.
```

### 5.4 Primeiro anúncio em `#anuncios`

```markdown
📣 **O Discord do Multi Idle está aberto!**

Este é o lugar para tirar dúvidas, relatar erros, sugerir melhorias e acompanhar
as versões dos apps.

- 🆘 Dúvidas: #ajuda
- 🐞 Erros: #relatar-bugs
- 💡 Ideias: #sugestoes
- 📺 Lives da comunidade: #lives-e-streamers
- 📜 Versões: https://pokeidlemanager.com/changelog.html

Leia #regras e aceite para participar.

Lembrete: o app só lê o jogo e a equipe nunca pede sua senha.
```

### 5.5 Modelo de atualização (para `#anuncios`)

```markdown
🚀 **Versão {x.y.z}**

**Novo**
- ...

**Corrigido**
- ...

**Importante**
- ...

Baixe: https://pokeidlemanager.com/
Dúvidas? Use #ajuda.
```

### 5.6 Modelo de `#status`

```markdown
⚠️ **Problema conhecido: {título}**

- **O que acontece:** ...
- **Desde:** versão {x.y.z}, em {data}
- **Afeta:** ...
- **Solução:** ...
- **Previsão:** ...
- **Status:** em análise / em correção / corrigido na versão {x.y.z}

Atualizações neste post.
```

Quando resolver:

```markdown
✅ **Resolvido na versão {x.y.z}**
{duas linhas sobre a causa e a correção}
```

### 5.7 Modelo de `#ajuda`

```markdown
**Antes de postar**
- Confira se usa a última versão: https://pokeidlemanager.com/changelog.html
- Dê uma olhada em #status.
- **Não escreva senha, código de login, e-mail ou token.**

**Conte no tópico**
- App e jogo: Poke Idle Manager / Idle Multi, Poke Idle World / Pokeidle.io
- Versão do app e do Windows
- O que você tentou
- O que aconteceu (print ajuda; apague dados pessoais)

Quem ajudou e resolveu? Marque o tópico com a tag **Resolvido**.
```

### 5.8 Modelo de `#relatar-bugs`

```markdown
**Antes de postar**
- Use a última versão: https://pokeidlemanager.com/changelog.html
- Veja #status.
- **Não escreva e-mail, senha, código de login ou token.**

**Modelo**
- Versão do app:
- Arquivo: instalador / portátil / loja / Idle Multi
- Windows: (ex.: Windows 11 24H2)
- Jogo: Poke Idle World / Pokeidle.io
- Passos para repetir:
  1. ...
- O que esperava:
- O que aconteceu:
- Captura de tela: (apague nome, e-mail e código de login)
```

### 5.9 Modelo de `#sugestoes`

```markdown
**Sua ideia**
- Qual é a ideia?
- Qual problema ela resolve?
- Como seria na prática?
- É para o app, o site ou os jogos?

Vote nas ideias com 👍. A equipe marca cada uma:
- **Nova** — acabou de chegar.
- **Em análise** — a equipe está lendo.
- **Planejada** — entrou na fila.
- **Feita** — está no app. Aviso em #anuncios.
- **Não agora** — explicamos o motivo no tópico.
```

### 5.10 Modelo de `#dicas-e-guias`

```markdown
**Assunto**
- Qual é a dica ou o guia?
- Jogo e app:
- Passo a passo:
  1. ...
- Print ou vídeo (opcional)

Use conteúdo próprio ou cite a fonte.
Divulgação de canal ou servidor só em #lives-e-streamers.
```

### 5.11 Fixado em `#lives-e-streamers`

```markdown
📺 **Lives e canais da comunidade**

- Só o cargo **Streamer** publica aqui. Os outros membros leem e respondem nos tópicos.
- Para pedir o cargo: abra um tópico em #ajuda com o link do seu canal e diga qual jogo você mostra.
- O cargo é para quem mostra Poke Idle World ou Pokeidle.io e os apps do Multi Idle.
- Sem conteúdo adulto, aposta ou divulgação enganosa.
- O app não é afiliado aos jogos. Não use arte oficial como sua marca.

Programa oficial de streamers: https://pokeidlemanager.com/programa-streamers.html
```

## 6. Triagem de membros e onboarding

Em **Configurações do Servidor → Triagem de Membros**:

- Ligue a triagem e use `#regras` como regra do servidor.
- A pessoa só fala depois de aceitar. É o primeiro filtro contra golpe e spam.
- Texto de boas-vindas do sistema: "Bem-vindo ao Multi Idle! Leia #regras e aceite para liberar os canais."

Em **Onboarding**, sugira os canais e faça até 3 perguntas:

| Pergunta | Respostas |
| --- | --- |
| Qual jogo você usa? | Poke Idle World · Pokeidle.io · Os dois |
| Qual app você usa? | Poke Idle Manager · Idle Multi · Os dois · Ainda não uso |
| Como você conheceu? | Site · Twitch · Amigo · Outro |

- Canais sugeridos no onboarding: `#boas-vindas`, `#regras`, `#status`, `#ajuda`, `#relatar-bugs`, `#sugestoes`.
- As respostas não são obrigatórias para entrar. Servem para a equipe entender quem chegou.

## 7. AutoMod e segurança

Em **Configurações do Servidor → AutoMod**, crie estas regras:

1. **Bloquear menções em massa:** ligado. Bloqueia `@everyone`, `@here` e excesso de menções.
2. **Bloquear links:** ligado. Domínios permitidos: `pokeidlemanager.com`, `poke.idleworld.online`, `pokeidle.io`, `twitch.tv`, `kick.com`, `youtube.com`, `youtu.be`, `gyazo.com`, `prnt.sc`, `imgur.com`. Canais isentos: `#ajuda`, `#relatar-bugs`, `#sugestoes`. Assim, convites do Discord caem.
3. **Palavras personalizadas — bloquear:** `vendo conta`, `compro conta`, `vendo contas`, `compro contas`, `alugo conta`, `conta grátis`, `nitro grátis`.
4. **Palavras personalizadas (regex) — bloquear e avisar a equipe:** `(?i)(minha\s+senha\s+[ée]|senha\s*[:=]|password\s*[:=]|token\s*[:=]|cookie\s*[:=])`. Aviso num canal interno da equipe.
5. **Palavras personalizadas — só avisar a equipe:** `macro`, `auto click`, `autoclick`, `script`, `bot de farm`. A equipe lê e responde; não bloqueia conversa honesta.
6. **Aviso de tempo de espera:** ligue "Enviar aviso ao membro" nas regras que bloqueiam. A pessoa entende o motivo.

Teste cada regra com uma conta sem cargo antes de abrir o convite.

## 8. Rotina da equipe

| Quando | Ação |
| --- | --- |
| Todo dia | Ler `#ajuda`, `#relatar-bugs`, `#sugestoes` e os avisos do AutoMod. Responder ou encaminhar em até 1 dia útil. |
| Em até 48 h | Dar tag no relato: `Novo` → `Confirmado`, `Em correção` ou `Não é erro`. |
| Ao corrigir | Trocar a tag para `Corrigido`, postar em `#status` e citar a versão em `#anuncios`. |
| Em até 7 dias | Responder toda sugestão, mesmo que seja "não agora", com o motivo. |
| Todo mês | Postar "O que mudou": sugestões feitas, erros corrigidos e números da seção 9. |
| Sempre | Não apague crítica. Responda em público. Se virar discussão, leve para um tópico. |
| Sempre | Nunca peça senha, e-mail ou dado da conta em canal público. Assunto privado vai para o e-mail oficial. |
| Falha de segurança | Confirme o recebimento em até 2 dias úteis. Não peça detalhe público. Combine prazo de correção com quem relatou. |

Escala de moderação:

1. Advertência em privado ou no tópico.
2. Suspensão temporária (timeout).
3. Expulsão.
4. Banimento.

Golpe, phishing, venda de conta, ameaça ou divulgação de ferramenta de automação: banimento direto.

## 9. O que medir todo mês

- Membros ativos (não só o total).
- Tópicos em `#ajuda` e tempo até a primeira resposta.
- Relatos abertos x corrigidos.
- Sugestões recebidas x marcadas como `Feita`.
- Streamers ativos.
- Ações de moderação e denúncias.

Publique os números no resumo mensal. Isso mostra trabalho e gera confiança.

## 10. Convite e divulgação

- Gere o convite em **Configurações do Servidor → Convites**: sem limite de usos, sem data para expirar.
- Use o mesmo convite no site, nos guias, na Twitch do criador e no README.
- Nunca poste o convite em canais de outros servidores sem permissão.
- Reveja as regras e os textos a cada versão nova dos apps. Texto que cita função antiga quebra a confiança.

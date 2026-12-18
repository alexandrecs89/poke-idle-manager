# Microsoft Store e assinatura do `.exe`

Este documento guarda os passos da loja e da assinatura. O app funciona sem os
dois. A loja e a assinatura mudam como o Windows trata o arquivo.

**Status em 16 de dezembro de 2026:** conta de desenvolvedor criada. A
verificação da Microsoft está em andamento e deve terminar em até 2 dias.

## Por que a loja ajuda

- A loja assina o pacote. O aviso azul do SmartScreen desaparece para quem
  instala pela loja.
- A loja dá busca e confiança a quem não conhece o projeto.
- O pacote é grátis de publicar para conta individual: a taxa de US$ 19 está
  isenta desde setembro de 2025.

## Risco de revisão

O app mostra um jogo de terceiros e tem o apoio opcional da Mellowtel. A revisão
pode pedir explicação sobre os dois pontos. Diga na descrição:

- o app só lê o jogo, não clica e não automatiza;
- a Mellowtel é opcional, desligada por padrão, e o usuário liga e desliga no app;
- o limite de 4 contas é o mesmo das regras do jogo.

## Passos da loja

1. Abra <https://partner.microsoft.com/dashboard> e crie uma conta individual.
2. Confirme o documento e a selfie. A verificação leva de 1 a 3 dias.
3. Reserve o nome "Poke Idle Manager".
4. Copie dois valores da página de identidade do app:
   - **Publisher** (começa com `CN=`);
   - **Package/Identity/Name** (o nome do pacote).
5. Coloque os dois no `deploy.env` (já está no `.gitignore`):

   ```
   APPX_PUBLISHER=CN=...
   APPX_IDENTITY_NAME=PokeIdleManager
   ```

   O `APPX_IDENTITY_NAME` só precisa ser diferente do padrão se o Partner Center
   mostrar outro valor.
6. Gere o pacote com `npm run dist:appx` (veja abaixo).
7. Teste o pacote com `Add-AppxPackage` no seu Windows antes de enviar.
8. Envie o `.appx` na aba **Pacotes** do Partner Center.
9. Preencha a listagem: descrição, capturas, e-mail de contato e política de
   privacidade (`https://pokeidlemanager.com/privacy`).
10. Envie para revisão. A primeira revisão costuma levar de 1 a 7 dias.

## Pacote para a loja (appx)

O electron-builder 26 não tem o alvo `msix`. Ele tem o alvo `appx`, que serve
para a Microsoft Store. O comando certo é:

```
npm run dist:appx
```

O script confere o `APPX_PUBLISHER` antes de rodar. O electron-builder baixa
sozinho as ferramentas do Windows SDK (`makeappx` e outras). Não precisa
instalar o SDK à mão.

O resultado sai em `release/` com o nome `Poke Idle Manager <versao>.appx`.
A loja re-assina o pacote. Não é preciso certificado pago para publicar.

Para testar o pacote instalado no próprio computador (PowerShell):

```
Add-AppxPackage .\release\"Poke Idle Manager 0.1.11.appx"
```

Confira no app instalado: login do jogo em janela separada, pasta de dados e
aviso da Mellowtel.

## Assinatura própria do `.exe`

O `.exe` do site não é assinado. Por isso o SmartScreen avisa na primeira
execução. Duas opções:

| Opção | Vantagem | Custo |
| --- | --- | --- |
| Certificado OV | Remove o aviso depois de algum tempo e de vários downloads | Cerca de US$ 200 a 400 por ano |
| Certificado EV | Remove o aviso desde o primeiro download | Cerca de US$ 300 a 600 por ano, com token físico |

O certificado OV ainda passa por um período de reputação. O EV não.

## Ordem que faz sentido

1. Publicar pela loja. Se passar, o aviso azul deixa de ser problema para quem
   instala por ela.
2. Só comprar certificado se o `.exe` do site continuar sendo o caminho
   principal.

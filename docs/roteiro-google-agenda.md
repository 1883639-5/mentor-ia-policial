# Roteiro do Google Agenda: preparar o console

Este é o passo a passo para o DelogoCon poder criar a agenda dele no Google Agenda das pessoas. Faça na ordem. Leva uns 10 minutos, e só precisa ser feito uma vez. O desenho está em `docs/superpowers/specs/2026-12-23-google-agenda-design.md`.

**Antes de começar**

- Use a conta Google que é dona do projeto do Firebase.
- Senhas, chaves, e-mails e identificadores **quem digita é você**. Não cole nenhum deles na conversa com o assistente, nem em arquivo do repositório (o repositório é público).
- Aqui o site é o **Google Cloud**, e não o do Firebase. O projeto é o mesmo nos dois.
- Os nomes dos menus estão em inglês, como na documentação; se o seu aparecer em português, o lugar é o mesmo. O Google muda esses menus de vez em quando. Se algo não bater, pare e mostre a tela, sem dados pessoais.
- **Nada aqui pede cartão nem plano pago.** Se aparecer um pedido de faturamento (*billing*), pare.

---

## 1. Ligar a Google Calendar API

1. Abra [a página de ligar a API](https://console.cloud.google.com/apis/enableflow;apiid=calendar-json.googleapis.com).
2. **Confira o nome do projeto**, no alto da página. Tem de ser o do DelogoCon. Se for outro, troque ali mesmo.
3. Confirme em **Enable** (Ativar).

**O que deve aparecer:** a Google Calendar API como ativada.

Se depois o app disser `accessNotConfigured`, a API foi ligada em outro projeto, ou o Google ainda não terminou de ligar: confira o projeto e espere alguns minutos.

Se o endereço não abrir: menu › **APIs & Services** › **Library** › procure *Google Calendar API* › **Enable**.

## 2. Acrescentar a permissão

1. Abra [Data Access](https://console.developers.google.com/auth/scopes) (menu › **Google Auth platform** › **Data Access**). Confira de novo o projeto.
2. Clique em **Add or remove scopes** (Adicionar ou remover escopos).
3. Procure na lista a permissão que termina em `calendar.app.created` e marque **só ela**. A descrição fala em criar agendas secundárias e mexer nos eventos delas.
4. Se ela não estiver na lista, cole este texto em **Manually add scopes** (Adicionar escopos manualmente):

```text
https://www.googleapis.com/auth/calendar.app.created
```

5. Confirme em **Update** (Atualizar) e, se aparecer na página, clique também em **Save** (Salvar).

**O que deve aparecer:** a permissão numa das listas da página. **Não marque** nenhuma outra do Calendar: as outras deixariam o app ver ou mudar os compromissos das pessoas.

6. **Anote em qual lista ela ficou:** permissões **não sensíveis** (*non-sensitive*), **sensíveis** (*sensitive*) ou **restritas** (*restricted*). É a resposta que a documentação do Google não dá.

Se a página pedir justificativa, vídeo ou envio para **verificação**, não envie nada. Para até 10 pessoas não é preciso.

## 3. Conferir se o app está em produção

1. Abra [Audience](https://console.developers.google.com/auth/audience) (menu › **Google Auth platform** › **Audience**).
2. Veja a situação de publicação (*Publishing status*) e **anote**: **Testing** (Em teste) ou **In production** (Em produção).

- **In production:** está certo, não mexa.
- **Testing:** só entram pessoas da lista de teste, e a permissão da agenda venceria a cada 7 dias. Para mudar, clique em **Publish app** (Publicar app) e confirme.

**Publicar aqui não põe o site no ar nem libera ninguém no DelogoCon.** Só permite que qualquer conta Google chegue à tela de login. Quem usa o app continua sendo quem você libera em **Administração**.

**O que deve aparecer:** **In production**.

## 4. Conferir que o login continua normal

1. Abra o site do DelogoCon numa **janela anônima** (Ctrl Shift N) e entre com a sua conta.

**O que deve aparecer:** a mesma entrada de antes, sem pedido de agenda e sem aviso novo do Google. O app só vai pedir a agenda a quem ligar o recurso, quando ele existir.

## 5. O que me contar

Só estas quatro respostas, sem print com e-mail ou identificador:

1. A API ficou ativada? (sim ou não)
2. A permissão ficou em qual lista? (não sensível, sensível ou restrita)
3. A situação de publicação era qual, e ficou qual?
4. O login continuou normal? (sim ou não)

---

## O que muda com a resposta 2

| Lista | O que acontece |
|---|---|
| Não sensível | Pelo que o Google descreve, o aviso de app não verificado e o limite de 100 pessoas não se aplicam |
| Sensível | Ao ligar a agenda, a pessoa vê "O Google não verificou este app" e precisa continuar por conta própria. O limite é de 100 pessoas em toda a vida do projeto. Funciona para o uso de hoje; vender ou abrir ao público pediria a verificação do Google |
| Restrita | Pare: não é o esperado, e o desenho precisa ser revisto |

## Para desfazer

- **Permissão:** em **Data Access**, clique na lixeira ao lado dela e salve.
- **API:** menu › **APIs & Services** › **Google Calendar API** › **Disable** (Desativar).

Fontes, conferidas em 2026-12-23: [ligar APIs](https://developers.google.com/workspace/guides/enable-apis), [tela de consentimento](https://developers.google.com/workspace/guides/configure-oauth-consent), [permissões do app](https://support.google.com/cloud/answer/15549135) e [situação de publicação](https://support.google.com/cloud/answer/15549945).

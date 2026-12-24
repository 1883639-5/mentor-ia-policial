# Google Agenda: desenho

**Situação:** aprovado em 2026-12-23. Fase 5 das seis pedidas em 2026-12-22. **Prévia:** `docs/design/previas/agenda/index.html`.

**O código começa depois de a fase 4 (horários fixos) entrar na `main`:** sem hora, um bloco não tem lugar na agenda.

Os itens com ◆ foram propostos no desenho e aprovados junto com ele.

## 1. O pedido e o porquê

> "Opção de vincular o cronograma, caso o usuário escolha a opção de horários fixos para o cronograma (implementar esse recurso também) no Google Agenda."

Quem já organiza o dia pelo Google Agenda vê os blocos de estudo ao lado dos outros compromissos e recebe o lembrete no celular, sem abrir o DelogoCon.

**Objetivos**

- Mandar os blocos com hora para o Google Agenda da própria pessoa.
- Refazer, mover ou trocar um bloco no app e deixar a agenda certa com um clique, sem blocos repetidos.
- Não ler nem alterar nenhum outro compromisso da pessoa.

**Fora desta fase**

- Trazer compromissos do Google para o cronograma, ou desviar os blocos deles.
- Mudar o cronograma ao arrastar um evento no Google. O caminho é só de ida.
- Atualizar com o app fechado.
- Outras agendas (Outlook, Apple) e o app do Windows, que está congelado.

## 2. Caminhos avaliados

| Caminho | A favor | Contra |
|---|---|---|
| **A. O navegador fala com o Google (proposto)** | Grátis, sem servidor. Nenhuma chave da pessoa fica guardada | O acesso dura cerca de 1 hora. Depois, atualizar pede um clique |
| B. Um servidor nosso atualiza sozinho | A agenda muda mesmo com o app fechado | Exige o plano pago do Firebase e guardar no servidor uma chave permanente da agenda de cada pessoa |
| C. Baixar um arquivo de agenda (.ics) | O mais simples, sem permissão nenhuma | Não se atualiza. Cada mudança pede importar de novo e deixa blocos repetidos |

**Proposta: A.** B custa dinheiro e aumenta muito o que se perde num vazamento. C não cumpre o segundo objetivo.

## 3. A agenda no Google

- O app cria uma agenda separada, **DelogoCon · PF** (a sigla do concurso), na conta Google com que a pessoa entrou no app. ◆ Assim ela pode esconder, colorir ou excluir tudo de uma vez.
- Cada concurso tem a própria agenda, porque cada concurso tem o próprio cronograma. ◆
- A permissão pedida é a mais estreita que serve: `calendar.app.created`, que só alcança agendas criadas pelo app. Os compromissos pessoais ficam fora do alcance.
- Um evento que a própria pessoa criar nessa agenda não é tocado: o app só mexe nos que têm a marca dele.

## 4. O que vira evento

| No app | No Google |
|---|---|
| Bloco com hora, feito ou por fazer | Evento de 19:00 a 20:00. Teoria e questões do mesmo bloco formam **um** evento |
| Arena do dia | Evento no horário da Arena, se **Incluir a Arena** estiver marcado (vem marcado) ◆ |
| Revisão marcada | Evento de dia inteiro, se **Incluir as revisões marcadas** estiver marcado (vem marcado). Sem lembrete ◆ |
| Bloco sem horário | Não vai. O app diz quantos ficaram de fora |

- **Título:** matéria e assunto: "Português · Crase". Reforço: "Reforço · Crase".
- **Descrição:** as partes e o tempo ("Teoria 40 min · Questões 20 min") e o endereço do app.
- **Período:** de hoje até 28 dias à frente, sem passar do fim do cronograma. Cada atualização estende o prazo. ◆ Mandar meses de uma vez criaria centenas de eventos que o próximo Refazer mudaria.
- **Dias passados** ficam na agenda como estavam. O app só mexe de hoje em diante. ◆
- **Cor:** a da agenda (padrão) ou uma das 11 cores de evento do Google. ◆
- **Lembrete:** nenhum, 5, 10 (padrão), 15 ou 30 min antes. ◆

## 5. Ligar

Em **Configurações**, quadro **Google Agenda**. Só aparece na web e com horários fixos ligados num planejamento Por dia. Fora disso, o quadro diz o que falta e leva até lá.

1. **Ligar ao Google Agenda** abre uma janela do app: o que será enviado, o que o app não vê, cor, lembrete e o que incluir.
2. **Continuar com o Google** abre a janela do Google, já na conta da pessoa.
3. Com a permissão, o app cria a agenda e manda os blocos, mostrando o andamento: "Enviando 34 de 96".

Se a pessoa fechar a janela do Google ou não der a permissão, nada muda, e o app diz isso.

## 6. Atualizar

- **Com o acesso ainda válido** (cerca de 1 hora depois de ligar ou atualizar), mudanças no cronograma seguem sozinhas para a agenda, alguns segundos depois. ◆
- **Sem acesso válido**, o app compara o cronograma com o que enviou por último. Se mudou, avisa no Cronograma e em Configurações: "O cronograma mudou. A agenda do Google está com os horários antigos." O botão é **Atualizar agenda**. A janela do Google costuma abrir e fechar sozinha, porque a permissão já foi dada.
- Quando restarem menos de 7 dias enviados pela frente, o aviso é: "A agenda vai só até 3/1. Atualize para continuar." ◆ Perto do fim do cronograma, não aparece.
- A janela do Google nunca abre sem um clique da pessoa.

**Como o app evita repetição:** antes de mudar qualquer coisa, ele lê da agenda dele os eventos de hoje em diante que têm a sua marca e compara com o cronograma. Cria o que falta, corrige o que difere e retira o que sobra. Se a internet cair no meio, a próxima atualização parte do que está lá e completa.

**Consequência:** um evento do app arrastado ou apagado no Google volta ao lugar na próxima atualização. O texto de ajuda diz isso. ◆

## 7. Desligar

**Desligar** pergunta o que fazer com a agenda do Google:

- **Excluir a agenda DelogoCon** do Google (some com o passado também), ou
- **Deixar como está**: os eventos ficam, e o app para de atualizar.

Desligar os horários fixos, ou trocar para o Ciclo, não desliga a agenda: o app avisa que os blocos não têm mais hora e oferece **Retirar da agenda** os de hoje em diante. ◆

A permissão em si continua dada na conta Google, e a janela diz onde retirá-la: "Conta Google › Segurança › Conexões com apps de terceiros". O app não a revoga, porque isso poderia derrubar também o login. ◆

## 8. Quando algo dá errado

| Situação | O que a pessoa vê |
|---|---|
| Janela do Google fechada | "Nada foi enviado. A janela do Google foi fechada." e **Tentar de novo** |
| Janela bloqueada pelo navegador | "O navegador bloqueou a janela do Google. Libere as janelas deste site e tente de novo." |
| Entrou com outra conta | "Use a mesma conta com que você entrou no DelogoCon." |
| Permissão não marcada | "Falta a permissão da agenda. Na janela do Google, marque a opção da agenda." |
| Sem internet no meio | "Faltaram 62 de 96. O que já foi está certo." e **Continuar** |
| Google pede para ir devagar | O app espera e tenta de novo sozinho, até 5 vezes; depois, a mensagem de cima |
| Agenda excluída no Google | "A agenda DelogoCon não está mais no seu Google." e **Criar de novo** ou **Desligar** |

## 9. Privacidade e segurança

- O que sai do app: matéria, assunto, horário e duração dos blocos, e das revisões, se incluídas. Notas, erros e desempenho não vão.
- A chave de acesso fica só na memória da aba. Não é gravada no aparelho, na cópia da nuvem nem em registro de erro.
- Ficam nas configurações do concurso, e portanto na cópia da nuvem: ligado ou não, o identificador da agenda, cor, lembrete, o que incluir e um resumo do último envio por dia.
- O texto **O que o app guarda** ganha um trecho sobre a agenda.
- **Apagar meus dados** não alcança o Google Agenda. Com a agenda ligada, a janela avisa: "A agenda DelogoCon continua no seu Google. Para excluí-la, use Desligar antes." ◆
- A política da página passa a permitir um endereço a mais: `https://www.googleapis.com`.

## 10. O que depende de você, no Google Cloud

Feito uma vez, no projeto do site, com um roteiro passo a passo:

1. Ligar a **Google Calendar API**. É grátis para este uso.
2. Na tela de consentimento, acrescentar a permissão `calendar.app.created` e ver a classificação dela. **A documentação do Google não diz se ela é "sensível"; só o console mostra.**
3. Conferir se o app está **Em produção**, e não **Em teste**. Em teste, a autorização vence em 7 dias e só entram pessoas listadas.

Se a permissão for "sensível" e o app não passar pela verificação do Google, as pessoas veem a tela "O Google não verificou este app" ao ligar a agenda, e há um teto de 100 pessoas em toda a vida do projeto. Para até 10 pessoas funciona. A verificação só vira necessária se o app for vendido ou aberto ao público.

## 11. Exemplos

Hoje é segunda, 04/01, com os horários de EX-131 (06:00–07:30 e 19:00–21:00, Arena às 20:45). Ficam reservados EX-148 a EX-160.

- **EX-148** Bloco com teoria de 40 e questões de 20 às 06:00 → um evento, 06:00–07:00, com as duas partes na descrição.
- **EX-149** A segunda inteira, com a Arena → cinco eventos; sem a Arena, quatro.
- **EX-150** Revisão marcada para 06/01 → evento de dia inteiro nesse dia; com a opção desmarcada, nenhum.
- **EX-151** Bloco sem horário → nenhum evento, e "1 bloco ficou sem horário e não foi enviado".
- **EX-152** Cronograma até 30/04 → enviado de 04/01 a 31/01 (28 dias). Cronograma até 15/01 → até 15/01.
- **EX-153** Atualizar duas vezes sem mudar nada → a segunda não cria, corrige nem retira nenhum evento.
- **EX-154** Trocar os blocos das 06:00 e das 19:00 de lugar → dois eventos corrigidos, nenhum criado.
- **EX-155** Refazer que tira 3 blocos e cria 2 → 3 retirados e 2 criados. Um evento da própria pessoa na mesma agenda não muda.
- **EX-156** Atualizar na quarta → os eventos de segunda e terça não mudam.
- **EX-157** Queda depois de 34 de 96 → a próxima atualização cria os 62 que faltam, sem repetir.
- **EX-158** Bloco das 23:00 às 24:00 → termina às 00:00 do dia seguinte.
- **EX-159** Mudança só depois do período enviado → sem aviso de desatualizada.
- **EX-160** Enviado até 31/01 e hoje é 26/01 → "A agenda vai só até 31/1"; se o cronograma também acaba em 31/01, sem aviso.

## 12. Como se encaixa no código

- `core-engine`: funções puras que montam a lista de eventos, comparam com o que está na agenda e dizem se está desatualizada. O "agora" chega por parâmetro.
- `servicos`/`database`: um canal que devolve os blocos do período com hora, e as configurações em `settings`. Sem migração.
- `apps/web`: a janela do Google (o mesmo login do Firebase, com a permissão a mais) e as chamadas ao Google, fora do Worker.
- `window.pf.recursos` diz se a agenda existe; no Windows, não.
- Testes sem o Google de verdade: um Google Agenda de mentira nas fumaças.

**Ensaio feito em 2026-12-23 com a conta do usuário:** a permissão é **não sensível**, basta para tudo o que o app faz e não alcança a agenda pessoal; o login não é afetado; nenhum aviso de app não verificado. Uma agenda excluída no Google ainda responde como se existisse por alguns minutos: o app só percebe numa atualização depois disso. O iPhone fica para a conferência final.

**O que o ensaio tinha de confirmar:** se a janela do Firebase entrega a chave da agenda sem mexer no login; se ela fecha sozinha nas vezes seguintes; se funciona no iPhone com o app instalado; e se a permissão estreita basta para criar, listar, corrigir, retirar eventos e excluir a agenda. Se o ensaio falhar em algum ponto, eu paro e mostro antes de seguir.

## 13. Fontes

Conferidas em 2026-12-23: [permissões do Google Agenda](https://developers.google.com/workspace/calendar/api/auth), [eventos](https://developers.google.com/workspace/calendar/api/v3/reference/events), [criar agenda](https://developers.google.com/workspace/calendar/api/v3/reference/calendars/insert), [limites de uso](https://developers.google.com/workspace/calendar/api/guides/quota) (600 pedidos por minuto por pessoa), [acesso pelo navegador](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [login do Firebase com permissões](https://firebase.google.com/docs/auth/web/google-signin), [apps em teste e teto de pessoas](https://support.google.com/cloud/answer/15549945) e [apps não verificados](https://support.google.com/cloud/answer/7454865).

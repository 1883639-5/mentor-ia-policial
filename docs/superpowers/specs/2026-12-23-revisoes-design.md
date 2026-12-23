# Revisões marcadas ao registrar o estudo

Data: 2026-12-23. Situação: **aprovado em 2026-12-23**, com a prévia das telas (`docs/design/previas/revisoes/index.html`). Os itens com ◆ foram propostos no desenho e aprovados junto com ele.

Segunda das seis fases pedidas em 2026-12-22. Mexe nas seções 4.2, 4.3, 4.4, 6.4, 6.6, 6.11, 6.15 e 7 do SPEC. Só na versão web. **O código começa depois de a fase 1 entrar na `main`:** as duas criam uma migração e mexem no motor.

## 1. Para que serve

Quem estuda um assunto esquece se não voltar a ele. Hoje o app marca no máximo uma revisão por matéria a cada 7 dias, num bloco comum de estudo, e a pessoa não escolhe quando. Ela quer sair do registro com as próximas revisões já no calendário.

**Objetivos**

- Marcar revisões de 24h, 7, 21 e 60 dias, ou num dia escolhido, no momento em que o estudo é registrado.
- Vê-las no calendário e em Hoje, sem que ocupem o tempo do estudo novo.
- Nenhuma revisão marcada some sem a pessoa fazer ou excluir.

**Fora desta fase:** notificação no celular; mudar os intervalos em Configurações; intervalo calculado pelo acerto (a Arena já faz isso com os flashcards); Google Agenda (fase 5).

**Seria fracasso:** o cronograma ser refeito e levar as revisões junto; elas ligarem o Modo Atraso; registrar um estudo ficar mais demorado para quem não quer revisar.

## 2. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Card de Revisão com data própria, fora do cronograma (escolhido)** | Usa o calendário, a cor, o painel e o registro que já existem; vale além do fim do cronograma | As regras que tratam de cards precisam saber separá-lo |
| Lista separada de revisões | Não toca nas regras dos cards | Repete calendário, painel e registro |
| Card comum do cronograma | Nenhuma peça nova | Some ao refazer, pesa no Modo Atraso e não passa do fim do cronograma |

Quanto ao tempo, o usuário escolheu que as revisões **somam por cima** da disponibilidade, em vez de ocupar parte dela.

## 3. Marcar

- **Onde:** bateria, estudo manual, registro no painel do bloco e cronômetro. O cronômetro grava sem formulário: depois de gravar, abre uma janela pequena, com **Agora não**. ◆
- **Opções:** 24h, 7 dias, 21 dias, 60 dias e Outro dia. Dá para marcar várias; nada vem marcado. Cada uma mostra a data.
- **A conta parte do dia em que o estudo aconteceu**, não do dia do registro. 24h é o dia seguinte. Opção cuja data já passou fica desligada, com "já passou". ◆
- **Outro dia:** de hoje até um ano à frente. ◆
- **Duração:** 20 min, com opções de 5, 10, 15 e 20. Vale para todas as datas marcadas naquele registro.
- **Assunto:** o tópico do registro; sem tópico, a revisão é da matéria. Na janela do cronômetro, que não pergunta o tópico, dá para escolhê-lo. ◆
- O mesmo assunto não ganha duas revisões no mesmo dia: a opção aparece como "já marcada". ◆
- O estudo e as revisões são gravados juntos. Se falhar, nada é gravado.
- Ao registrar uma revisão, a mesma opção aparece, para marcar a seguinte.

## 4. Fazer, mover e excluir

- Clicar na revisão abre o painel do bloco, com **Registrar estudo**. O tempo registrado é o real, mesmo acima de 20 min. Qualquer registro a conclui: não há "Parei no meio".
- Concluída, conta como Revisão do tópico no progresso do edital (6.10).
- **Atrasada:** a revisão não feita passa para hoje, com "atrasada, era 24/12". Fica assim até ser feita, movida ou excluída. Não vira "não cumprido".
- Fazer uma revisão dá baixa também nas atrasadas do mesmo assunto, para não acumular. O tempo conta uma vez. ◆
- **Mover para** aceita de hoje até um ano, mesmo depois do fim do cronograma. Não passa pela trava didática nem pelo limite de matérias por dia. No calendário do computador, também dá para arrastar.
- **Excluir** a revisão não apaga o estudo. Excluir ou desfazer o registro que a criou tira as revisões ainda não feitas, e a confirmação avisa quantas são. ◆

## 5. O tempo

- O dia mostra os dois números: **"4h15 + 40 min de revisões"**. As revisões não gastam a disponibilidade, não tiram bloco e não reduzem a capacidade do dia.
- O que foi estudado nelas entra no tempo do dia, nos Painéis, na sequência e nas conquistas, como qualquer estudo.
- **Modo Atraso (6.6):** revisão pendente não conta como pendência, e o tempo gasto nela não gasta a capacidade.
- **Avaliação (6.19):** não entram nas atividades previstas nem no plano de horas; o tempo estudado entra nas horas.
- **Hoje:** quadro próprio, **Revisões de hoje**, com as atrasadas primeiro. Não ocupam os três blocos obrigatórios. Sem revisão, o quadro não aparece.

## 6. Convivência com as regras atuais

- Refazer ou encerrar o cronograma, criar outro planejamento e trocar de modo não mexem nas revisões marcadas. No Ciclo elas têm data do mesmo jeito.
- **Revisão automática (6.4):** tópico com revisão marcada pendente não recebe a automática. Matéria sem nenhuma marcada continua recebendo como hoje.
- Matéria fora do planejamento mantém as revisões marcadas.

## 7. Exemplos que viram teste

A numeração começa em EX-108, depois dos da fase 1.

- **EX-108** Estudo em 23/12/2026 com 24h, 7, 21 e 60 dias → 24/12, 30/12, 13/01 e 21/02.
- **EX-109** Estudo de 20/12 registrado em 23/12 → 24h (21/12) desligada; 7 dias → 27/12.
- **EX-110** Dia com 4h15 programadas e duas revisões de 20 → "4h15 + 40 min de revisões", com os mesmos blocos de antes.
- **EX-111** Capacidade 300 min, 300 pendentes e três revisões de 20 → Modo Atraso desligado.
- **EX-112** Revisão de 24/12 não feita, em 26/12 → aparece em hoje, "atrasada, era 24/12"; em 24/12 não aparece.
- **EX-113** Atrasada de 24/12 e outra do mesmo tópico em 30/12: registrar 15 min em 30/12 conclui as duas e soma 15 min ao dia.
- **EX-114** Cronograma até 10/01 encerrado e refeito → a revisão de 21/02 continua lá.
- **EX-115** Tópico visto há 8 dias, com revisão marcada pendente → o cronograma não cria a automática dele.
- **EX-116** Excluir o registro que marcou quatro revisões, uma já feita → saem três, e a feita fica.

## 8. O que muda por dentro

- `core-engine`: datas das revisões, situação (atrasada, hoje, futura) e a regra 6.4, com teste primeiro.
- `database`: coluna nova em `meta_items` que distingue a revisão marcada, por migração gerada. O card não pertence a cronograma nenhum (`meta_id` nulo) e guarda o registro que o criou (`origem_session_id`). As leituras e limpezas que hoje pegam cards pela data precisam excluí-lo ou incluí-lo de propósito.
- `servicos`: os três canais de registro aceitam a lista de datas, a duração e, no cronômetro, um canal para marcar depois de gravar.
- Telas: uma peça só, usada nos quatro lugares.
- Nada muda na nuvem nem nas regras do Firestore.

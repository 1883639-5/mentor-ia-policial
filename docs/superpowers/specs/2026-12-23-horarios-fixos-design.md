# Horários fixos no cronograma

Data: 2026-12-23. Situação: **aprovado em 2026-12-23**, com a prévia das telas (`docs/design/previas/horarios/index.html`). Os itens com ◆ foram propostos no desenho e aprovados junto com ele. Os itens com ▲ e os exemplos EX-144 a EX-147 entraram depois da aprovação, ao ler o código para o plano, e foram aprovados com ele, em 2026-12-23. A Semana fica em lista; a grade de horas da prévia não será feita.

Quarta das seis fases pedidas em 2026-12-22. Mexe nas seções 4.2, 4.4, 6.4, 6.16, 6.20 e 7 do SPEC. Só na versão web. **O código começa depois de a fase 3 entrar na `main`** (a fase 2 já entrou, em 2026-12-23).

## 1. Para que serve

O pedido: "caso o usuário escolha a opção de horários fixos para o cronograma (implementar esse recurso também)", para depois vincular ao Google Agenda. Hoje a pessoa informa só **quantos minutos** tem em cada dia. O app diz o que estudar, mas não a que horas, e sem hora não há o que pôr numa agenda.

**Objetivos**

- A pessoa informa **em que horas** estuda em cada dia da semana, e cada bloco ganha começo e fim.
- Abrir o app e saber qual é o bloco de agora e a que horas começa o próximo.
- Deixar pronto o que a fase 5 (Google Agenda) precisa: dia, começo, fim e matéria.

**Fora desta fase:** Google Agenda; aviso ou som na hora do bloco; prender uma matéria a um horário ("Português toda terça às 19h"); horário diferente numa data só; intervalo entre blocos (o Pomodoro da fase 3 cuida do descanso).

**Seria fracasso:** quem não quer horário ter de preencher algo a mais; um bloco atrasado empurrar o dia inteiro; as contas de tempo do app passarem a dar números diferentes em telas diferentes.

## 2. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **A pessoa dá as faixas de hora, e o app encaixa os blocos (escolhido)** | Informa uma vez; a escolha da matéria continua sendo do cronograma; arrastar e refazer seguem funcionando | Os blocos precisam caber em cada faixa |
| Grade escolar: a pessoa escolhe a matéria de cada horário | Controle total | Desfaz o cálculo por peso e nível, que é o que o app oferece |
| Digitar a hora de cada bloco | Simples de fazer | Trabalho manual todo dia; refazer o cronograma apaga tudo |

**A hora é calculada, não gravada.** Ela sai das faixas do dia e da ordem dos blocos. Assim, mover um bloco ou mudar uma faixa acerta as horas sozinho, e nunca há duas versões da mesma hora. ◆

## 3. Escolher os horários

- **É opcional.** O tempo disponível passa a ter duas formas: **Quantidade por dia** (a de hoje, padrão) e **Horários fixos**.
- **Onde:** num passo novo do assistente, **Horários**, entre Período e Blocos, só no modo Por dia; e em Configurações, no quadro do tempo disponível. As duas mostram a mesma escolha. O primeiro acesso não muda.
- **Faixas:** cada dia da semana tem de 0 a 4 faixas, com começo e fim de 5 em 5 minutos e pelo menos 30 min cada. Dia sem faixa é dia sem estudo. ◆
- Faixas do mesmo dia não se cruzam. Duas encostadas (19h–20h e 20h–21h) valem como uma só. ◆
- Uma faixa termina até 24:00. Quem estuda de 23h à 1h põe 23:00–24:00 num dia e 00:00–01:00 no outro, porque o dia de estudo vira à meia-noite. ◆
- **Copiar para os outros dias:** um botão em cada dia repete as faixas dele em segunda a sexta ou em todos.
- **O tempo do dia vira a soma das faixas.** Avaliação, Modo Atraso, Painéis, desafios e o tamanho da volta do Ciclo continuam usando esse número, sem regra nova.
- Voltar a **Quantidade por dia** mantém os minutos que as faixas somavam e guarda as faixas, para religar sem redigitar.

## 4. Como os blocos entram nas faixas

- **Bloco não atravessa faixa.** Cada faixa recebe blocos inteiros do tamanho escolhido e, se sobrarem 30 min ou mais, um bloco menor (a regra de 6.20, por faixa em vez de por dia). Sobra menor que 30 min fica livre.
- **Arena:** ocupa o fim da última faixa em que couber. ◆
- **Reforços:** entram primeiro, no começo da primeira faixa em que couberem. No dia em que o reforço vence, só serve faixa que termine antes do prazo. ◆
- **Ordem:** a ordem do dia manda. Cada bloco vai para a primeira faixa com espaço. Só se algum ficasse de fora o app tenta de novo, encaixando os maiores primeiro. ◆
- Teoria e questões do mesmo bloco ficam juntas. Se o par não couber em nenhuma faixa, as partes se separam.
- **Sem horário:** o bloco que não couber (por ter sido arrastado para um dia cheio, por exemplo) continua no dia, no fim da lista, com "sem horário: não cabe nas faixas deste dia". Os outros não mudam de hora.
- **Teoria antes das questões:** as questões de um assunto não ganham hora antes da teoria dele no mesmo dia. Só se isso deixasse um bloco de fora a ordem cede. ▲
- **Tempo do mentor:** os blocos que o mentor soma por fora do limite entram por último e nunca tiram a hora de outro. ▲
- **Hoje:** o que é montado ou refeito hoje só usa o tempo que ainda resta das faixas. Criar o cronograma às 15h não põe nada às 06:00. ▲
- O Resumo do assistente conta os blocos com essa regra. Faixas curtas podem dar menos tempo de bloco que a mesma soma em minutos, e a tela diz quanto fica livre.

## 5. No dia a dia

- **Hoje:** com horários fixos, lista todos os blocos do dia em ordem de hora, em vez dos três mais importantes. ▲ Cada bloco mostra o horário. Acima da lista, uma linha diz o que importa agora: **"Agora: Português, até 20:00"** ou **"Próximo: Informática às 19:00, em 25 min"**.
- **Bloco que passou da hora** continua pendente, com "era às 06:00", e pode ser feito a qualquer momento do dia. Nenhum outro muda de lugar. Só vira "não cumprido" quando o dia acaba, como hoje. ◆
- **Terminar antes ou depois** não mexe nas horas dos seguintes.
- **Feito:** mostra a hora em que a pessoa estudou de verdade, e não a planejada. ◆
- **Semana:** os blocos ficam em lista, com a hora de cada um. A grade de horas foi comparada na prévia e descartada, porque gasta a tela com as horas vazias do meio do dia.
- **Dia:** linha do tempo, com as horas à esquerda, os intervalos livres e a marca de agora.
- **Mês:** não mostra hora, por falta de espaço; ela aparece na dica do bloco.
- **Trocar de horário:** o painel do bloco mostra a hora e lista os outros blocos pendentes do dia cuja hora ainda não passou; escolher um troca os dois de lugar. A trava didática vale. A escolha da pessoa pode separar blocos da mesma matéria. ◆ Teoria e questões do mesmo bloco trocam juntas. ▲
- **Mover para** outro dia continua igual, e a hora se acerta sozinha.
- **Dias passados** não mudam quando as faixas mudam. O que não foi cumprido num dia passado aparece sem hora, porque a hora não é gravada. ▲

## 6. Mudar as faixas com o cronograma em andamento

- Salvar vale na hora: de hoje em diante, os blocos passam às horas novas, sem trocar de dia nem de tamanho.
- Se algum não couber mais, a tela diz quantos ficaram sem horário e oferece **Refazer cronograma**, que já existe. Nada é refeito sem a pessoa pedir.

## 7. Convivência com o resto

- **Ciclo:** não tem hora marcada, porque nele vale a sequência. Com Horários fixos ligado, só a soma das faixas é usada, e a tela de Configurações diz isso. ◆
- **Revisões marcadas (fase 2):** somam por cima da disponibilidade e não têm hora. No cronograma, aparecem no fim do dia, em "Sem hora marcada"; em Hoje, continuam no quadro Revisões de hoje. ◆
- **Modo Atraso:** a conta não muda; bloco que passou da hora hoje ainda conta como possível hoje.
- **Aprofundamento:** com horários fixos, só aparece se uma faixa tiver 30 min ou mais sem bloco. Isso acontece quando o limite de matérias por dia ou a falta de matéria deixa espaço.
- **Cronômetro (fase 3):** começar um bloco fora da hora é permitido, sem aviso.

## 8. Exemplos que viram teste

A numeração começa em EX-130, depois dos da fase 3. Salvo indicação, a segunda tem 06:00–07:30 e 19:00–21:00, a Arena tem 15 min e os blocos têm 1h.

- **EX-130** Segunda → 3h30 disponíveis.
- **EX-131** Segunda sem reforços → 06:00–07:00, 07:00–07:30, 19:00–20:00, 20:00–20:45 e Arena 20:45–21:00.
- **EX-132** Com blocos de 2h → 06:00–07:30 e 19:00–20:45.
- **EX-133** Com um reforço de 30 min → reforço 06:00–06:30, bloco 06:30–07:30; a noite não muda.
- **EX-134** Faixas 18:00–18:45 e 20:00–21:30, sem Arena; blocos de 60, 45 e 30, nesta ordem → 20:00–21:00, 18:00–18:45 e 21:00–21:30.
- **EX-135** Faixas 06:00–07:30 e 19:00–20:00, sem Arena; blocos de 60 e 90, nesta ordem → o de 90 às 06:00 e o de 60 às 19:00, porque na ordem o de 90 ficaria de fora.
- **EX-136** Mais um bloco de 60 na segunda de EX-131 → ele fica sem horário, e os outros quatro mantêm a hora.
- **EX-137** Às 10:00, com o bloco das 06:00 por fazer → "era às 06:00", pendente; o próximo é o das 19:00, em 9h.
- **EX-138** O bloco das 06:00 terminado às 06:40 → o seguinte continua às 07:00.
- **EX-139** Trocar 06:00–07:30 por 07:00–08:30 → os blocos da manhã passam a 07:00 e 08:00; a segunda passada não muda.
- **EX-140** 19:00–21:00 com 20:30–22:00 → recusado; com 21:00–22:00 → aceito, como uma faixa de 3h; 22:00–01:00 → recusado, com a explicação de dividir em dois dias.
- **EX-141** Voltar a Quantidade por dia → a segunda fica com 210 min.
- **EX-142** Duas revisões marcadas na segunda → as horas dos blocos não mudam; elas aparecem em "Sem hora marcada".
- **EX-143** Trocar o bloco das 19:00 (1h) com o das 20:00 (45 min) → o de 45 às 19:00 e o de 1h às 19:45.
- **EX-144** Cronograma criado na segunda às 15:00 → blocos 19:00–20:00 e 20:00–20:45; nada de manhã.
- **EX-145** Bloco de 60 do tempo do mentor, primeiro na ordem da segunda de EX-131 → ele fica sem horário, e os outros quatro mantêm a hora.
- **EX-146** Reforço de 30 min que vence na segunda às 08:00 → 06:00–06:30; se vence às 06:20, fica sem horário.
- **EX-147** Faixas 06:00–06:45 e 19:00–20:30, sem Arena; teoria de 60 e questões de 30 do mesmo assunto → 19:00–20:00 e 20:00–20:30, e não questões às 06:00.

## 9. O que muda por dentro

- `core-engine`: um arquivo novo, puro, com a validação das faixas, os tamanhos dos blocos por faixa, as horas dos blocos de um dia e o "agora / próximo". O gerador (6.4 e 6.20) recebe as faixas, quando houver, e usa os tamanhos por faixa. O "agora" chega por parâmetro.
- `database`: as faixas e a escolha ligada ou desligada ficam em `settings`, **sem migração**. Salvar grava também a soma em `availability`, na mesma operação; é por isso que as outras contas não mudam.
- `servicos`: canal para ler e salvar as faixas; o cronograma, o calendário e Hoje passam a devolver começo e fim de cada bloco, vazios quando não há horário; canal para trocar dois blocos do dia.
- Telas: um editor de faixas só, usado no assistente e em Configurações.
- As faixas seguem com o banco de cada concurso, como a disponibilidade de hoje. Nada muda na nuvem nem nas regras do Firestore.

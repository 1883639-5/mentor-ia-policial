# Estudo misto: teoria e questões no mesmo estudo

Data: 2026-12-28. Situação: **desenho aprovado pelo usuário em 2026-12-28**, com os itens ◆. Prévia em `docs/design/previas/estudo-misto/index.html`, **aprovada em 2026-12-28**. Falta o plano. Sem código. Os itens com ◆ são propostas deste desenho, não pedidos do usuário.

**Só começa depois que a sessão do cronograma livre terminar** (ramo `cronograma-livre`, web 1.15.0). Decisão do usuário, para não haver conflito. Este desenho usa a baixa automática que nasce lá (`2026-12-28-cronograma-livre-design.md`, seção 4).

Mudança **média**: regra e telas, sem banco. Só na versão web. Mexe nas seções 4.3 e 4.4 do SPEC e acrescenta uma na 6.

## 1. Para que serve

Há PDF e videoaula que passam um pouco de teoria e uma bateria de questões, e repetem isso várias vezes no mesmo estudo. Hoje a pessoa precisa lançar a teoria e a bateria separadas. A ideia é ela lançar **uma vez**, e o app separar o que é tempo de teoria, tempo de questões e placar.

**Seria fracasso:** o tempo contar duas vezes; a pessoa ter de somar baterias de cabeça; as horas por tipo ou a nota ficarem erradas; dar mais trabalho que lançar separado.

**Fora desta entrega:** medir o tempo exato de cada bateria; guardar cada bateria separada no Histórico; misturar outros tipos (Lei Seca com questões, por exemplo); estudo misto dentro de um reforço.

## 2. Como é hoje

- **Cronômetro:** cada bloco tem um tipo. Com Teoria e a caixa "Ao concluir, abrir o registro de bateria" marcada, sai um registro só, com o placar, mas todo o tempo conta como Teoria. Com Questões, todo o tempo conta como Questões.
- **Lançamento manual:** não aceita placar. A saída é lançar a teoria e depois uma bateria com duração 0.
- Nos dois, a pessoa soma as baterias de cabeça.
- Bateria com menos de **10 questões** (`nMinBateria`) não entra na regra de falso domínio (6.3). As baterias curtas de um PDF, lançadas uma a uma, ficariam de fora.

## 3. O que a pessoa vê

### 3.1 A escolha
**Teoria + questões** entra na lista "Tipo de estudo" do cronômetro e do lançamento manual. É uma forma de lançar, e não um tipo novo: nos relatórios e no calendário continuam aparecendo Teoria e Questões.

### 3.2 No cronômetro
```
        01:12:40
   Direito Administrativo
   Tipo: Teoria + questões

   3 baterias · 24 certas · 5 erradas · 1 em branco   [Ver]

   [ Pausar ]  [ + Bateria ]  [ Concluir bloco ]
```
- **+ Bateria** abre uma janela pequena com Certas, Erradas e Em branco. O relógio **não para**. Salvar volta para o estudo.
- ◆ Na mesma janela, "Por que errei" fica recolhido e é opcional. Quem preencher na hora não precisa lembrar no fim.
- **Ver** lista as baterias, com editar e remover.
- ◆ O botão aparece também na Tela cheia, só neste tipo.
- As baterias ficam guardadas neste aparelho junto com o cronômetro. Fechar o app não perde nada.
- Dá para mudar de Teoria ou de Questões para Teoria + questões no meio do estudo, sem perder o tempo. ◆ Com alguma bateria anotada, o tipo fica travado: para trocar, é preciso remover as baterias antes.
- **Zerar** avisa que as baterias anotadas também saem.

### 3.3 Ao concluir, ou no lançamento manual
Os dois caminhos chegam à tela de bateria que já existe, agora com o tempo dividido:
```
Registrar teoria + questões
Disciplina ....... Direito Administrativo
Tópico ........... Atos administrativos
Tempo total ...... 90 min
  em questões .... 30 min      Teoria: 60 min
Certas 24 · Erradas 5 · Em branco 1
Revisei antes? · Gabarito · Por que você errou? · Revisar este assunto?
```
- Vindo do cronômetro, tempo, placar e motivos dos erros já estão preenchidos com a soma. Falta só classificar os erros que ficaram sem motivo.
- No lançamento manual, escolher Teoria + questões leva para esta tela com a matéria, o tópico, a data e o tempo já informados.
- ◆ Na tela de bateria comum, a caixa **Teve teoria junto** faz a mesma divisão, para quem entrou direto por ela.
- ◆ No painel do bloco, os blocos de Teoria e de Questões ganham **Fiz teoria e questões**, que abre esta tela.
- **Em questões** vem com um terço do total, a mesma proporção que o app já usa nos blocos (6.20), arredondado de 5 em 5. A pessoa pode mudar.
- ◆ "Revisei o conteúdo antes?" vem em **Sim**, porque a teoria foi vista no mesmo estudo. Com isso, uma nota baixa não conta como falso domínio. O reforço por nota baixa continua valendo.
- ◆ Quem não fez questões usa **Lançar só a teoria**, e o tempo todo vai para Teoria.

### 3.4 Aparência (pedido do usuário em 2026-12-28, ao ver a prévia)
- **Tipos de estudo em grade:** blocos de tamanho igual, cada um com um ícone (lucide). Vale para todos os tipos, no cronômetro e no lançamento manual. No computador, ícone ao lado do nome, com 38 px de altura; três colunas no cronômetro e quatro no manual. No celular, ícone em cima do nome, em três colunas.
- **Placar no celular** (anotar bateria e registro misto): uma linha por contador, com o nome à esquerda e −, número e + à direita.
- **Anotar bateria no celular:** a janela ocupa a tela, com o tempo correndo no alto e as baterias já anotadas.
- Os motivos dos erros ficam dentro da margem da janela: duas colunas iguais no computador, uma no celular.
- ◆ No tipo Teoria + questões, a caixa "Ao concluir, abrir o registro de bateria" some, porque o registro abre sempre.

## 4. O que o app grava

1. Dois registros: um de **Teoria**, com o tempo total menos o das questões, e um de **Questões**, com o tempo delas e o placar somado. Mesma matéria, mesmo tópico, mesmo início e mesmo dia de estudo.
2. Ou os dois são gravados, ou nenhum.
3. O tempo em questões vai de 1 minuto até o total menos 1.
4. As baterias do estudo viram **uma só** (decidido pelo usuário em 2026-12-28). Assim ela passa de 10 questões com mais facilidade e entra nas regras de desempenho. O total de questões e a nota não mudam, mas o estudo conta como **uma** bateria no Histórico e nas conquistas.
5. As revisões marcadas ficam ligadas ao registro de Questões e são criadas uma vez.
6. No Histórico são duas linhas, e cada uma se edita ou exclui sozinha, com as regras de hoje.

### 4.1 Baixa no cronograma
Usa a baixa automática do cronograma livre, uma vez para cada registro:
1. **Primeiro as questões**, que preferem o bloco de Questões. O placar não se divide, então elas abatem um bloco só.
2. **Depois a teoria**, que prefere o bloco de Teoria e passa a sobra para o próximo bloco aberto da matéria.
3. Aberto a partir de um bloco, aquele bloco recebe a parte do mesmo tipo. A outra parte segue a regra comum.
4. Sai **um aviso só**, com os blocos concluídos. **Não era esse** desliga as duas partes.

A ordem importa: se a teoria fosse primeiro, a sobra dela poderia ocupar o bloco de Questões e deixar a bateria sem bloco.

### 4.2 Edital
Nada muda em 6.10. O tópico conta como visto quando um bloco de Teoria é concluído, e a bateria conta como hoje. Estudo misto sem bloco nenhum conta só a bateria.

## 5. Exemplos (viram testes)

Numeração do plano: os exemplos abaixo passam a **EX-338 a EX-350**, na mesma ordem (o `main` em 1.19.0 vai até EX-337).

- **EX-272** 90 min, 30 em questões, placar 24/5/1 → Teoria 60 e Questões 30 com 24/5/1. O total do dia é 90.
- **EX-273** Baterias 8/2/0, 9/1/0 e 7/2/1 → uma bateria de 24/5/1, com 30 questões.
- **EX-274** Sugestão do tempo em questões: 90 → 30 · 50 → 15 · 10 → 5 · 2 → 1.
- **EX-275** Hoje: Teoria 40 e Questões 20. Misto de 60 (40 + 20) → os dois concluídos, total 60.
- **EX-276** Hoje só Teoria 60. Misto de 90 (60 + 30) → bloco concluído com 90.
- **EX-277** Hoje só Questões 30. Misto de 45 (30 + 15) → bloco concluído com 45, e o tópico não conta como visto.
- **EX-278** Hoje: Teoria 60 e Questões 60. Misto de 120 com a sugestão (80 + 40) → os dois concluídos: a teoria passa 20 para o bloco de Questões.
- **EX-279** "Não era esse" no EX-275 → os dois blocos abertos, e o Histórico continua com Teoria 40 e Questões 20.
- **EX-280** Início às 23:40, 60 min → os dois registros no dia em que começou.
- **EX-281** Duas baterias anotadas, app fechado e reaberto → as duas continuam lá.
- **EX-282** Lançar só a teoria com 50 min → um registro de Teoria com 50, sem bateria.
- **EX-283** Falha ao gravar as questões → a teoria também não fica gravada.
- **EX-284** Nível 3, duas baterias mistas seguidas abaixo da régua, com "Revisei antes" em Sim → não rebaixa.

## 6. Caminhos considerados

- **(a) Um lançamento que grava dois registros.** Horas, nota, reforço e baixa funcionam com as regras que já existem, e o banco não muda. O tempo em questões é uma estimativa.
- **(b) Contador de baterias no cronômetro.** Resolve o "vai e volta", mas sozinho só atende quem usa o cronômetro.
- **(c) Tipo novo "Teoria + Questões".** Um registro único, mas as horas não se separam, e calendário, avaliação do Mentor, relatórios e baixa teriam de aprender o tipo.

Escolhido: **a e b juntos**. ◆ Foi a recomendação do Claude; o usuário pediu o desenho em seguida, sem escolher outro.

**Tempo em questões:** pensei num botão para marcar o começo e o fim de cada bateria. Daria o tempo exato, mas são dois toques a mais por bateria, e esquecer um estraga a conta. ◆ Ficou a sugestão de um terço, que a pessoa corrige.

## 7. Ordem de execução

1. **Lançamento único:** regra, gravação, baixa e tela de bateria. Já resolve o lançamento manual e o fim do cronômetro.
2. **Contador no cronômetro.**

As duas saem na mesma versão da web, a seguinte à do cronograma livre.

## 8. Cuidados para quem executa

- Partir do `main` **já com o cronograma livre** e reler `baixa.ts`, `cronometro.ts`, `Foco.tsx`, `Bateria.tsx`, `estudo-manual.tsx` e `painel-bloco.tsx`: a outra sessão mexe em todos. O plano só deve ser escrito depois disso.
- Não acrescentar valor em `TIPOS_SESSAO` nem no enum de `study_sessions.tipo`. "Teoria + questões" é escolha de tela.
- `registrarBateria` e `registrarTempo` abrem cada um a sua transação, e `b.transacao` não aninha. É preciso separar a parte que grava para usar as duas numa transação só (EX-283).
- `desfazerBaixaAutomatica` junta na primeira sessão as partes que recebe. Chamar uma vez para a teoria e outra para as questões, nunca com as duas juntas (EX-279).
- Uma saída é `bateriaRegistrar` ganhar `teoriaMin`, em vez de um canal novo. Fica a cargo de quem executa.
- A etapa de observação e páginas (pedidos 4 e 5) vai mexer nos mesmos formulários. Se ela vier antes, as páginas ficam no registro de Teoria.

## 9. Conferência

Seções 4 e 5 escritas teste primeiro. Prévia das telas nos dois temas, aprovada antes do código, no computador e no celular. Durante o trabalho, só as partes afetadas da fumaça. Antes de publicar: `pnpm test`, `pnpm typecheck` e as duas fumaças completas.

## 10. Ajustes ao planejar (2026-12-29, sobre o `main` 1.19.0)

Decisões técnicas do plano; nenhuma muda o que a pessoa vê no que foi aprovado.

- O cronograma livre, a observação e as páginas, a situação do assunto e os desafios já estão no `main`. Vai como **web 1.20.0**, SPEC **6.42**.
- **Páginas e observação** ficam no registro de Teoria.
- **"Não era esse"** junta de volta as partes de um mesmo estudo por início, criação e matéria; no estudo misto isso juntaria teoria com questões. A chave passa a incluir o **tipo**, e uma chamada só desfaz as duas (substitui o "chamar uma vez para cada" da seção 8).
- **Ciclo:** a volta só avança depois de abatidas as duas partes, para a teoria não cair na volta seguinte.
- **Aberto pelo painel do bloco:** o bloco vai como destino da baixa (parte do mesmo tipo), não como card ligado à bateria.
- **Data e hora "Da última vez"** e revisões do lançamento manual: com Teoria + questões, a janela manual não grava; ela leva para a tela de bateria, onde páginas, observação e revisões são preenchidas.

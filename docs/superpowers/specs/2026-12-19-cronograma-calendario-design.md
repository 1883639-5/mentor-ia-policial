# Cronograma de estudo com calendário — desenho

Data: 19/12/2026 · Situação: **aprovado em 19/12/2026** · Muda o SPEC 4.3, 4.4, 4.9, 6.4, 6.6, 6.13, 6.16 a 6.20 (o SPEC é atualizado depois da aprovação, junto com o código).

## 1. O que se quer

Ver de forma ampla tudo o que está programado, dia a dia, e o histórico do que já foi feito. O candidato define o tamanho do cronograma e é avaliado sobre ele. Saber que tipo de estudo mais faz. Ter no cronômetro uma palavra de ânimo do Coruja.

Fora do escopo: prever cronogramas depois do atual, sincronizar com agenda externa, mudar as fórmulas de acerto, reforço e nível.

## 2. Cronograma de estudo

- "Meta da semana" passa a se chamar **Cronograma de estudo** em todo o app.
- Duração escolhida pela pessoa, de **7 a 30 dias**. Padrão: 7 (quem já usa não percebe salto). Fica no passo do assistente de planejamento e pode ser mudada depois.
- Começa no dia em que é criado; dura N dias corridos.
- O calendário mostra **só o cronograma atual** no futuro. Os dias depois do fim aparecem vazios, com "o próximo é montado em DD/MM".
- Ao terminar, na primeira abertura do app: gera a avaliação do que fechou e depois o próximo, com a mesma duração, a partir de hoje. Se a pessoa ficou dias sem abrir, o intervalo fica sem programação.
- Mudar a duração: vale a partir do próximo. **Encerrar e começar outro** vale na hora; o encerrado só é avaliado se durou 7 dias ou mais.
- Geração: o motor semanal atual é aplicado em trechos de 7 dias (o último pode ser menor), cada trecho considerando como já programado o que os anteriores programaram. Assim continuam valendo "1 revisão por matéria por semana" e "1 teste por semana", agora por trecho.
- Refazer (planejamento novo, "regerar", troca de duração) só troca o que é **de hoje em diante**. Card pendente de dia passado fica, como histórico "não cumprido".
- **Modo Ciclo continua.** O cronograma define o período: a projeção das sessões vai até o último dia, e a avaliação segue o período. A volta continua independente.
- **Modo Atraso** continua olhando a semana corrente (domingo a sábado), somando os atrasados do cronograma.

## 3. Calendário

- Três visões: **Mês**, **Semana** e **Dia**, com anterior, próximo e **Hoje**. A lista por **Prioridades** continua.
- Semana de **domingo a sábado**.
- **Mês:** cada dia mostra os itens com a cor do tipo, a matéria abreviada e o tipo por extenso no detalhe; o que não couber vira "+N". Os dias do cronograma atual têm borda que marca o período.
- **Semana:** a grade atual, com as cores.
- **Dia:** lista na ordem, com matéria, assunto, tipo, previsto, feito e placar.
- **Histórico:** o passado nunca some. Fica **levemente esmaecido**, com marca de concluído, e o clique abre o que foi estudado (inclusive lançamentos manuais, cronômetro avulso, baterias e simulados fora do programado). Programado e não feito aparece como **não cumprido**. Vai até o primeiro dia estudado. O esmaecido é feito por cor, com contraste mínimo de 4,5:1.
- Arrastar só de hoje até o fim do cronograma, com a trava didática valendo no período inteiro.

## 4. Matéria sem repetição espaçada

No mesmo dia, todos os cards de uma matéria ficam **em sequência** (teoria e depois questões de Informática, por exemplo); depois de passar para outra matéria, ela não volta.

- Vale na geração e ao arrastar: o card solto num dia que já tem a matéria entra logo após os dela.
- Reforço conta: fica junto dos blocos da mesma matéria. A matéria com reforço abre o dia.
- Continua o limite de 2 blocos por matéria por dia e o limite de matérias por dia.

## 5. Cores por tipo de estudo

- Uma cor para cada: Teoria, Questões, Mapeamento, Lei Seca, Revisão, Teste, Estudo livre, Aprofundamento e **Reforço (vermelho, exclusivo)**.
- Sem verde (redesign Divisa). A cor não muda com o destaque escolhido em Configurações.
- O nome do tipo aparece sempre junto; a cor não é a única pista. Há legenda.
- "Atrasado" e "não cumprido" deixam de usar vermelho no cronograma: borda tracejada âmbar e texto.
- Tons definidos na prévia, nos tokens de `estilos.css`, claro e escuro.

## 6. Tipo de estudo no registro

- **Registrar estudo manual:** escolher Teoria, Mapeamento, Lei Seca, Revisão, Teste, Estudo livre ou Reforço. Padrão: Teoria. Questões continuam pela bateria.
- **Reforço:** lista os reforços abertos da matéria e abate o escolhido pela regra de registro parcial (6.15). Sem reforço aberto, a opção fica desligada.
- **Cronômetro avulso:** pede o tipo do mesmo jeito (sem isso a estatística ficaria furada). Vindo de um card, o tipo é o do card.
- Guardado na sessão (`study_sessions.tipo`, migração nova). Sessões antigas herdam o tipo do card ligado; bateria conta como Questões; simulado e Arena têm linha própria; o resto aparece como "Sem tipo".
- **Painéis:** novo quadro **Tempo por tipo de estudo**, em horas e %, por período (cronograma atual, mês, tudo).

## 7. Semana começando no domingo

Vale para o app inteiro: calendário, histórico, painéis, mapa do ano, desafios, tempo do mentor. Onde hoje diz "a partir da segunda seguinte" (troca de nível, reforços de simulado) passa a ser "do domingo seguinte". A disponibilidade já cadastrada não muda, só a ordem em que aparece.

## 8. Avaliação por cronograma

- Substitui a quinzena (6.19): uma avaliação ao fim de cada cronograma, sobre os dias dele.
- Comparações com a anterior são **por dia** (horas, questões), para períodos de tamanhos diferentes.
- Compromissos valem até o fim do próximo cronograma e têm o alvo proporcional à duração.
- "Metas semanais em dia ou com atraso" passa a contar os trechos de 7 dias do cronograma.
- Tom, faixas de acerto e padrão de erros não mudam. Avaliações já gravadas ficam como estão.
- A primeira avaliação depois da atualização cobre o que falta desde a última quinzena fechada.

## 9. Palavra do Coruja no cronômetro

- Cartão abaixo de "Sessão de hoje", com o Coruja e uma frase motivacional ou um versículo (fé, perseverança, ajuda espiritual, mandamentos), com a referência.
- Muda a cada vez que a tela abre e ao concluir um bloco. Não muda sozinho durante o estudo.
- Versículos da **Bíblia Livre** (licença CC BY, com crédito na Ajuda), copiados da fonte e conferidos um a um; nunca escritos de memória.
- Em Configurações dá para desligar os versículos (fica só a frase motivacional).

## 10. Caminhos considerados

1. **Aplicar o motor semanal em trechos de 7 dias (escolhido).** Reaproveita regras já testadas; o custo é que o fim de cada trecho não "enxerga" o seguinte.
2. Reescrever o motor para N dias de uma vez. Distribuição um pouco mais lisa, mas refaz os exemplos EX-11 a EX-37 e arrisca regressões.
3. Manter a geração semanal e só desenhar o mês. Mais barato, mas não mostra o cronograma inteiro, que é o pedido.

## 11. Entrega em duas etapas

| Etapa | Conteúdo | Modelo sugerido |
|---|---|---|
| A | Tipo de estudo no registro, quadro por tipo, palavra do Coruja | Sonnet, esforço alto |
| B | Domingo, cronograma de 7 a 30 dias, calendário, cores, sem repetição, avaliação por cronograma | Opus nas regras, Sonnet nas telas |

Cada etapa tem prévia claro e escuro aprovada antes das telas (SPEC 12.2), regras com teste primeiro e sessão própria.

## 12. Decisões minhas, para conferir

Duração padrão 7 · o cronograma recomeça sozinho · motor em trechos · cronômetro avulso também pede o tipo · domingo no app inteiro · opção de desligar versículos · Bíblia Livre · entrega em duas etapas.

## Livre para quem programa

Nomes de tabelas e colunas novas, componentes do calendário, tons exatos (via prévia) e o banco de frases.

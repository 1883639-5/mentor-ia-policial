# Plano: duração dos blocos, limite de matérias por dia e Ajuda

Prévia em `docs/design/previas/blocos-ajuda/` (b1 assistente, b2 semana, b3 Ajuda; claro e escuro).

## Decisões do usuário (2026-12-15)
- Bloco acima de 1h traz **teoria e questões do mesmo tópico**.
- A sobra do dia de 30 min ou mais vira **um bloco menor**.
- Ajuda: **uma tela com busca** (sem botão "?" nas telas e sem tour).

## Regra nova: SPEC 6.20 Blocos do planejamento (teste primeiro)
- O planejamento guarda `blocoMin` ∈ {60, 80, 90, 120, 150, 180} e `maxMateriasDia` ∈ {1…5, nulo = sem limite}. Novo planejamento: 60 e 3. Os planejamentos que já existem ficam com 60 e sem limite, para a semana atual não mudar sozinha.
- **Dia**: capacidade (disponibilidade − Arena − reforços) dividida em blocos de `blocoMin`. Uma sobra de 30 min ou mais vira o último bloco, mais curto. Abaixo de 30 min, a sobra fica para o aprofundamento.
- **Dentro do bloco** (conteúdo Mentor):
  - bloco de até 60 min: um card só, como hoje;
  - acima de 60 min: estudo do tópico com ⅔ e questões do mesmo tópico com ⅓, arredondados para 5 min (2h = 1h20 + 40; 1h30 = 1h + 30);
  - questões de tópicos já vistos e revisões continuam no último bloco da matéria na semana, cada uma com ⅓ do bloco. O resto desse bloco recebe o próximo tópico, e as questões dele vão para o bloco seguinte da matéria;
  - Livre: um card "Estudo livre" do tamanho do bloco.
- **Distribuição**: as matérias recebem os blocos pelo tempo, não pela contagem, para que os blocos menores não distorçam a proporção. O máximo continua de 2 blocos da mesma matéria por dia, e um dia não recebe uma matéria nova quando já tem `maxMateriasDia` diferentes. Reforços não contam no limite. Bloco sem lugar vai para a bandeja.
- **Ciclo**: as sessões passam a ter até `blocoMin` (hoje é 60). A projeção encerra o dia quando a próxima sessão traria uma matéria além do limite, e o tempo que sobra vira aprofundamento.
- **Registro**: teoria concluída antes do previsto passa os minutos que sobraram para as questões do mesmo bloco.
- Exemplos para os testes:
  - EX-34: 3h30 livres com blocos de 2h → blocos de 2h e 1h30;
  - EX-35: com limite de 3, nenhum dia tem 4 matérias;
  - EX-36: bloco de 2h do Mentor → Teoria 80 + Questões 40 do mesmo tópico;
  - EX-37: 5h num dia com blocos de 2h30 e uma matéria só → dois blocos dela.

## Banco
Migração 0007: `planejamentos.bloco_min` (padrão 60) e `planejamentos.max_materias_dia` (nulo). `meta_items` ganha `bloco` (inteiro, agrupa os cards de um bloco no dia), para a tela desenhar o quadro do bloco e passar a sobra da teoria para as questões.

## Telas
- **Novo planejamento**: o passo 4 "Blocos" (b1), com a duração, o limite e uma terça de exemplo calculada na hora. O Resumo vira o passo 5 e mostra os dois valores.
- **Semana**: os cards do mesmo bloco ficam dentro de um quadro com a matéria e a duração (b2). O subtítulo da semana mostra "Blocos de 2h · até 3 matérias por dia". O mesmo vale para o Ciclo.
- **Ajuda** (b3): item fixo no rodapé da barra lateral, atalho F1 e entrada no Ctrl+K. Índice por grupo, busca no texto e um artigo por vez, com "Veja também".

## Conteúdo da Ajuda
Textos em Markdown dentro do app (`renderer/src/ajuda/*.md`), escritos para qualquer pessoa que estude para a PF. Nenhum dado pessoal; os números das regras vêm da SPEC.

1. Começando: o que é o PF Mentor; primeiro uso (níveis, disponibilidade, pastas, régua); um dia de estudo do início ao fim.
2. Planejar: Cronograma ou Ciclo; como o Mentor monta a semana; blocos e limite de matérias; matérias e prioridade; Mentor ou Livre (incidência dos dossiês); teoria, questões, revisão e teste da semana; reforços e prazos; Modo Atraso e trava do calendário; bandeja e aprofundamento.
3. Estudar e registrar: Briefing e Iniciar missão; Cronômetro; bateria de questões (calculadora Cebraspe); as 6 causas de erro; "Parei no meio"; registrar só o tempo; Bizu; Arena de flashcards; Caderno de Erros; Simulados.
4. Acompanhar: avaliação quinzenal (tom, compromissos); Painéis (Benchmark, Desempenho, Padrão de Erros, Jornada, Favoritas); falso domínio e níveis; Edital; Materiais e busca; Histórico.
5. Sistema: Configurações e backup; Coruja no Escritório (opcional); atalhos de teclado; glossário (acerto líquido, nota líquida, régua, nível, bloco, sessão, volta, bateria, reforço, infração, aprofundamento).

## Etapas
| # | Etapa | Modelo · esforço |
|---|---|---|
| 1 | Regra 6.20 no core-engine, teste primeiro (EX-34 a 37), Cronograma e Ciclo | Sonnet · alto |
| 2 | Migração 0007, repositório do planejamento e geração com `bloco` | Sonnet · alto |
| 3 | Telas: passo Blocos, quadro do bloco na Semana, sobra da teoria | Sonnet · alto |
| 4 | Tela Ajuda (índice, busca, F1, Ctrl+K) | Sonnet · médio |
| 5 | Textos da Ajuda a partir da SPEC | Sonnet · baixo |
| 6 | Fumaça, SPEC 6.20, decisões e revisão | Sonnet · médio; revisão Opus |

## Fora desta entrega
- Deixar o app pronto para outras pessoas: o concurso fixo (Agente PF), o edital embutido e o Escritório só deste computador.
- Tutorial guiado e botão "?" em cada tela.

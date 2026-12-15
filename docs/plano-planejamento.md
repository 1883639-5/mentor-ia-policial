# Plano — card aberto, planejamento por Ciclo ou Cronograma, matérias e conteúdo

Pedido de 2026-12-15 (itens 2 a 5). O redesenho visual com o Impeccable (item 1) está **pausado**: `apps/desktop/PRODUCT.md` foi escrito e o segundo sorteio de direções ficou sem escolha; nada do visual atual muda neste plano.

## Decisões já tomadas
| Assunto | Decisão |
|---|---|
| Tempo de cada matéria no Ciclo | O Mentor calcula (peso × nível); você ajusta |
| Incidência por tópico | Extraída dos dossiês estratégicos; você revisa e corrige na tela Edital |
| Registro menor que o previsto | Pergunta no registro: **Terminei o conteúdo** (sem sobra) ou **Parei no meio** (a sobra vira card na bandeja) |
| "Necessário" na prioridade | Tópico **ainda não visto** |
| Reforço com prazo | O prazo continua valendo; "reforço por último" vale para revisões e aprofundamentos sem prazo |

## Regras novas (entram no SPEC como 6.15 a 6.18, teste primeiro)

### 6.15 Card aberto e registro do bloco
- Clicar num card da Semana abre o **painel do bloco** (lateral, sem cobrir o calendário): disciplina, tópico, tipo, previsto, motivo de estar ali ("mais cobrado", "abre DRE", "reforço até qui 17h"), Bizu, material, favorito, histórico do tópico (última bateria, acerto líquido).
- **Registrar estudo** no próprio painel: tempo estudado (atalhos 15/30/45/60 e campo livre, até 1440) e início (padrão: agora − tempo).
  - Teoria, Mapeamento, Lei Seca, Revisão, Aprofundar → sessão de tempo ligada ao card.
  - Questões e Teste → abre o registro de bateria já preenchido (disciplina, tópico, tempo, início); salvar a bateria conclui o card.
- **Terminei o conteúdo**: card concluído com o tempo real; Teoria/Mapeamento contam como vistos no 6.10; nenhuma sobra.
- **Parei no meio**: card concluído com o tempo real; se `previsto − feito ≥ sobraMinima` (15 min) nasce um card com a diferença, mesmo tipo e tópico, na bandeja, marcado "continuação"; o tópico ainda não conta como visto.
- **Reforço** não se divide: registro parcial deixa o reforço pendente com o tempo que falta e o mesmo prazo.
- **Desfazer registro** (enquanto a sobra não foi movida nem registrada): apaga a sessão e a sobra, volta o card a pendente.
- **Editar** no painel: dia e posição (com trava didática), duração, tópico, tipo, material. Excluir só cards criados pelo Mentor que não sejam reforço.
- EX-20: Teoria 60 min, registra 45 e "Parei no meio" → card concluído com 45; sobra de 15 na bandeja.
- EX-21: Teoria 60, registra 50 e "Parei no meio" → sem sobra (10 < 15).
- EX-22: Reforço intenso 30 min, registra 20 → reforço pendente com 10 min, mesmo prazo.

### 6.16 Planejamento
- Um **planejamento ativo** por vez: modo (Ciclo ou Cronograma), disciplinas ativas, conteúdo (Livre ou Mentor), data de início.
- **Matérias**: você marca quais entram. Sugestão para "começar com N": as N de maior `s(d) = w · fatorNivel(ℓ)`. As outras ficam **em espera**: saem da meta e do ciclo, mantêm histórico, nível e reforços já criados (que continuam com prazo).
- Trocar de planejamento refaz os cards pendentes que o Mentor criou; concluídos, registros e reforços ficam.
- EX-23: 11 disciplinas, "começar com 4" → as 4 de maior s(d), e a distribuição de blocos (6.4 passo 4) roda só sobre elas.

### 6.17 Modo Ciclo
- **Volta do ciclo**: as disciplinas ativas em ordem de s(d) decrescente; cada uma recebe `min(d) = arredondar para 30 (V · s(d) / Σ s)`, mínimo 30, com `V` = disponibilidade semanal − Arena (ajustável por matéria e no total).
- A volta vira uma **sequência de sessões de até 60 min**, intercalando as matérias na proporção de `min(d)` (a de maior saldo relativo vai primeiro; empate pela ordem de s(d)), como se faz num ciclo de concurso: Inf · Cont · Inf · Port · Cont · Inf…
- A **próxima** é a primeira sessão não concluída. Tempo registrado numa matéria abate a primeira sessão pendente dela, mesmo fora da ordem. "Parei no meio" deixa a mesma sessão como próxima, com o saldo. Fechou todas → começa a volta seguinte.
- **Semana no modo Ciclo**: hoje mostra a sugestão do dia (blocos de até 60 min, na sequência, até encher a disponibilidade; reforços com prazo primeiro); dias passados mostram o feito; dias futuros mostram a projeção tracejada, recalculada a cada registro. Sem arrastar para datas futuras: no ciclo a ordem manda.
- Trava didática e Falso Domínio continuam valendo; Modo Atraso não se aplica (não há meta datada para atrasar).
- EX-24: V = 1200 min, 4 disciplinas com s = 0,375; 0,300; 0,150; 0,350 → 383, 306, 153, 357 → arredondado 390, 300, 150, 360.
- EX-25: sequência Inf 60 · Cont 60 · Inf 60 · Port 60. Registra Inf 60 → próxima é Cont 60. Registra Cont 45 com "Parei no meio" → próxima é Cont 15; registra Port 60 fora da ordem → a sessão de Port fica feita e a próxima continua Cont 15.

### 6.18 Conteúdo: Livre ou Mentor
- **Livre**: os blocos têm disciplina e tempo, sem tópico ("tópico à sua escolha"); ao registrar você escolhe o tópico (opcional) e se foi teoria ou questões.
- **Mentor**: o passo 5 do 6.4 troca "próximo tópico pela ordem do edital" por esta prioridade, nesta ordem:
  1. **mais cobrado** — incidência alta > média > baixa (sem dado = média);
  2. **necessário** — ainda não visto antes de já visto;
  3. **introdutório** — se o melhor tópico está travado por pré-requisito, entra o pré-requisito (o que abre conteúdo relevante);
  4. **reforço** — revisões sem prazo e aprofundamentos por último.
  Reforços com prazo e tópicos em infração continuam na frente (decisão acima).
- **Incidência**: campo `incidencia` (alta, média, baixa) no edital, extraído dos dossiês, e `incidencia_usuario` no banco, que prevalece. A tela Edital ganha o seletor por tópico e o filtro "mais cobrados".
- EX-26: Contabilidade com Escrituração (alta, não visto), DRE (alta, exige Escrituração) e Balanço (média) → Escrituração, depois DRE, depois Balanço.

## Banco (migração nova)
- `planejamentos`: id, modo, disciplinas_json, conteudo, volta_min_json (ajustes do ciclo), inicio, ativo, criado_em.
- `study_sessions.meta_item_id` (qual card o registro concluiu); `meta_items.origem_item_id` (sobra) e `meta_items.concluido_min`.
- `topics.incidencia` (do edital) e `topics.incidencia_usuario`.
- Settings: `sobraMinima` (15).

## Telas
- **Semana**: painel do bloco (6.15); faixa do ciclo no topo no modo Ciclo; chip do planejamento ativo; botão **Novo planejamento**.
- **Novo planejamento** (assistente em 4 passos): 1 Modo · 2 Matérias · 3 Conteúdo · 4 Resumo (volta do ciclo ou prévia da semana) → Criar. Também no Ctrl K e em Configurações.
- **Edital**: incidência por tópico (selo e seletor), filtro "mais cobrados", origem (dossiê ou você).

## Etapas
| # | Etapa | Modelo · esforço |
|---|---|---|
| 1 | Prévia de design das telas acima, claro e escuro | Opus · alto |
| 2 | Incidência: extrair dos dossiês para o edital, com página de origem | Sonnet · alto |
| 3 | Regras 6.15–6.18 no core-engine, teste primeiro (EX-20…26) | Sonnet · alto |
| 4 | Migração, repositórios e IPC | Sonnet · alto |
| 5 | Telas: painel do bloco, assistente, Semana em Ciclo, Edital | Sonnet · alto |
| 6 | Fumaça, capturas, decisões, instalador | Sonnet · médio |
| 7 | Revisão final | Opus · alto |

## Em aberto
- O redesenho Impeccable volta depois, sobre as telas já com estas funções.

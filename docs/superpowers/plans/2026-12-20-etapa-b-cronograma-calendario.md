# Etapa B — Cronograma de 7 a 30 dias e calendário — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Situação:** plano e prévia aprovados em 20/12/2026. A etapa A está na `main` (0.9.0), com a migração `0013`; a desta etapa é a `0014`.

**Goal:** A meta semanal vira um cronograma de 7 a 30 dias, visto em calendário (mês, semana e dia) com histórico, e avaliado pelo próprio período.

**Architecture:** Uma linha de `weekly_metas` passa a ser um cronograma (ganha `fim` e `legado`), então `meta_items.meta_id` continua valendo. `gerarMeta` roda em trechos de 7 dias, e uma função pura leva de um trecho ao outro o que já foi programado. O calendário é montado no `core-engine` a partir de cards e sessões e lido por um canal novo.

**Tech Stack:** TypeScript, `node:sqlite` + Drizzle, Electron, React, Tailwind v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-cronograma-calendario-design.md`, seções 2 a 5, 7, 8 e 10. Leia também `CLAUDE.md` e SPEC 4.4, 6.4 a 6.6, 6.8, 6.16, 6.17, 6.19, 6.20 e 6.23.

## Global Constraints

- **Só começa com a etapa A na `main`.** Ramo `etapa-b-cronograma`, a partir da `main`. Commit ao fim de cada tarefa; sem push, merge nem `pnpm lancar` sem pedido.
- **Tarefas 9 a 12 (telas) só com a prévia `docs/design/previas/cronograma/index.html` aprovada** (SPEC 12.2).
- Regra da Seção 6: teste primeiro. `core-engine` sem I/O e sem `Date.now()`. Os exemplos `EX-xx` continuam passando; só mudam os que esta página cita.
- Duração do cronograma: inteiro de **7 a 30**, padrão **7**. Semana de **domingo a sábado**.
- Índice de dia da semana no banco e no core continua **0 = segunda … 6 = domingo**: a disponibilidade gravada não é migrada.
- Português do Brasil, vírgula decimal, cores só por token, contraste ≥ 4,5:1 nos quatro temas, sem verde. **Vermelho (`al`) no cronograma é só reforço.**
- Nomes internos (`weekly_metas`, `lerSemana`, `metaRegerar`, tela `semana`) ficam. Muda o texto que a pessoa lê.

## Review Focus

1. App fechado por semanas, com o cronograma vencido no meio: avalia o que fechou, começa o novo **hoje** e não inventa programação no intervalo (Tarefas 4 e 8).
2. Refazer no meio do período: o que ficou para trás vira "não cumprido", não some e não conta duas vezes no Modo Atraso (Tarefa 4).
3. Atualização numa quarta-feira, com a meta de segunda a domingo em curso: a semana continua até domingo, sem desafio novo nem avaliação perdida (Tarefas 1, 4 e 8).
4. Card previsto para segunda e feito na quarta: aparece uma vez só, na quarta (Tarefa 6).
5. Reforço de simulado num cronograma de 30 dias: entra nos próximos dias, não espera o cronograma seguinte e vence (Tarefa 5).

## Arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/cronograma.ts` (novo) | trechos, avanço dos tópicos, ordem por matéria, dia do reforço |
| `packages/core-engine/src/calendario.ts` (novo) | montagem dos dias do calendário |
| `packages/core-engine/src/{tempo,meta,atraso,avaliacao,desafios,historico,reforcos,trava}.ts` | domingo, datas e período variável |
| `packages/database/src/cronograma.ts` (novo) | abrir, encerrar, achar o cronograma de uma data, pôr card no dia |
| `packages/database/src/calendario.ts` (novo) | leitura do calendário |
| `packages/database/src/{schema,seed,motor,planejamento,avaliacao,mentoria,dominio,paineis,repositorios}.ts`, `migrations/0014_*` | uso das regras novas |
| `apps/desktop/src/renderer/src/componentes/calendario/{mes,semana,dia,entrada}.tsx` (novos) | as três visões |
| `apps/desktop/src/renderer/src/tipos-estudo.ts` (novo) | sigla, nome e classe de cor de cada tipo |

---

### Task 1: Semana de domingo a sábado

**Files:** Modify `core-engine/src/{tempo,atraso,desafios,historico,reforcos,mentor,trava,paineis}.ts`, `database/src/{mentoria,motor,paineis,repositorios}.ts`; Test `core-engine/test/{tempo,trava-atraso,mentoria,historico,paineis,reforcos}.test.ts`, `database/test/mentoria.test.ts`.

**Interfaces — Produces:**

```ts
inicioDaSemana(data: string): string                    // agora o domingo (a própria data, se for domingo)
export const ORDEM_SEMANA = [6, 0, 1, 2, 3, 4, 5]       // índices da disponibilidade na ordem da tela
domingoSeguinte(hoje: string): string                   // substitui segundaSeguinte
disponibilidadeDasDatas(disp: number[], datas: string[]): number[]
capacidadeRestante(minutosPorDia: number[], minutosHoje: number, p: Parametros): number  // dias de hoje em diante
blocosDoDesafio(e: { extraMin: number; restante: number; datas: string[]; minutosPorDia: number[] }): { data: string; duracaoMin: number }[]
```

`blocosDoDesafio` recebe as datas já cortadas no menor entre prazo, sábado e fim do cronograma.

O desafio da semana é procurado por `semana between inicioDaSemana(hoje) and +6 dias`, e não por igualdade: o que foi oferecido na segunda, antes da atualização, continua valendo.

- [ ] **Step 1:** Testes: `inicioDaSemana('2026-12-20')` = `'2026-12-20'` (domingo); `('2026-12-19')` = `'2026-12-13'`; `diaDaSemana('2026-12-20')` continua 6; `domingoSeguinte('2026-12-20')` = `'2026-12-27'`; `disponibilidadeDasDatas([1,2,3,4,5,6,7], ['2026-12-20','2026-12-21'])` = `[7, 1]`; `capacidadeRestante([60, 60], 20, p)` com Arena 15 = 70; com um desafio gravado em `2026-12-21`, ler em `2026-12-23` não cria outro.
- [ ] **Step 2:** `pnpm test` → os novos falham. Testes antigos que esperam segunda como início são corrigidos para domingo, um a um; nenhum outro valor muda.
- [ ] **Step 3:** Implementar e trocar todos os usos (`grep -rn "inicioDaSemana\|segundaSeguinte\|capacidadeRestante"`).
- [ ] **Step 4:** `pnpm test && pnpm typecheck` → PASS. Commit.

### Task 2: Matéria em sequência no dia (core)

**Files:** Create `core-engine/src/cronograma.ts`, `test/cronograma.test.ts`; Modify `core-engine/src/{meta,index}.ts`.

**Interfaces — Produces:**

```ts
type ItemDeMateria = { disciplinaId: string | null; kind: KindItem }
agruparPorMateria<T extends ItemDeMateria>(itens: T[]): T[]
reordenarDia<T extends ItemDeMateria & { id: string }>(dia: T[], item: T, ordem: number): T[]
```

`agruparPorMateria`: matérias com reforço primeiro, na ordem em que os reforços chegam; depois as outras, pela primeira aparição. Dentro da matéria: reforços e depois os demais, na ordem em que estavam. Sem matéria (aprofundamento) fica no fim. Estável.

`reordenarDia` devolve o dia com o item na posição pedida, já agrupado:
- dia que já tem a matéria: entra logo após os cards dela, ou entre eles se a posição pedida for ali;
- item do próprio dia solto fora do grupo dele: a matéria inteira vai para a posição;
- o reforço não perde a frente: a matéria com reforço continua abrindo o dia.

Em `gerarMeta`: a ordem final do dia usa `agruparPorMateria`, e em `diaMinimo` o pré-requisito de **outra matéria** exige o dia seguinte (no mesmo dia a ordem já não é garantida).

- [ ] **Step 1:** Testes (letra = matéria, `r` = reforço, `·` = aprofundamento):
  - `agrupar(A1 B1 A2 B2)` → `A1 A2 B1 B2`; `agrupar(A1 B1 rB A2)` → `rB B1 A1 A2`; `agrupar(A1 · B1)` → `A1 B1 ·`;
  - soltar `A3` no fim de `A1 A2 B1` → `A1 A2 A3 B1`; soltar `A1` no fim do próprio dia `A1 A2 B1` → `B1 A1 A2`; soltar `B1` no início de `rA A1 B1` → `rA A1 B1`;
  - EX-38 `gerarMeta` com 4 matérias e dias de 4 blocos: em nenhum dia uma matéria reaparece depois de outra.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS, com os `EX` antigos (ajuste só a ordem dentro do dia). Commit.

### Task 3: Trechos de 7 dias (core)

**Files:** Modify `core-engine/src/{cronograma,meta}.ts`; Test `core-engine/test/cronograma.test.ts`.

**Interfaces — Produces:**

```ts
export const DIAS_CRONOGRAMA = { min: 7, max: 30, padrao: 7 } as const
trechosDoCronograma(inicio: string, fim: string): { inicio: string; fim: string }[]
trechoDe(inicio: string, fim: string, data: string): { inicio: string; fim: string } | null
avancarTopicos(topicos: TopicoMeta[], itens: ItemMeta[]): TopicoMeta[]
type EntradaCronograma = Omit<EntradaMeta, 'semanaInicio' | 'disponibilidade' | 'semanasDeUso' | 'extraMin'> & {
  inicio: string; fim: string; disponibilidade: number[] /* segunda a domingo */; inicioUso: string
  extraSemanal: number; extraUsado: { data: string; minutos: number }[]
}
gerarCronograma(e: EntradaCronograma, p?: Parametros): { itens: ItemMeta[]; bandeja: ItemMeta[]; dias: DiaMeta[] }
```

Regras:
- `gerarMeta` passa a aceitar de 1 a 7 dias; `disponibilidade` é a dos dias do trecho, na ordem deles (`disponibilidadeDasDatas`).
- Trechos contados do `inicio` do cronograma; os que terminam antes de `aPartirDe` são pulados.
- `avancarTopicos` (só itens com data): estudo → `teoriaConcluidaEm` = data do item; `questoes` → `temBateria` e sai a infração; `revisao` → `revisaoEm` = data. Item da bandeja não avança nada, então o tópico volta a ser candidato no trecho seguinte.
- Reforço que ficou na bandeja de um trecho tenta no seguinte; os alocados saem da lista.
- Só a bandeja do **último** trecho é devolvida (mais os reforços que não couberam em nenhum).
- `bloco` (6.20) é renumerado para não repetir entre trechos.
- Tempo do mentor (6.23) por trecho: `round(extraSemanal × dias do trecho / 7) − extraUsado` daquele trecho, nunca negativo.
- `semanasDeUso` de cada trecho: `floor(dias de inicioUso até o início do trecho / 7) + 1`.

- [ ] **Step 1:** Testes:
  - EX-39 `trechosDoCronograma('2026-12-20', '2027-01-08')` (20 dias) → 3 trechos, de 7, 7 e 6 dias;
  - EX-40 20 dias, uma matéria com 3 tópicos em cadeia (T2 exige T1, T3 exige T2): nenhuma Teoria repetida em dias diferentes, e cada pré-requisito vem antes;
  - no máximo 1 Revisão por matéria e 1 Teste por trecho;
  - reforço de 30 min que vence no dia 10 sai uma única vez, até o dia 10;
  - com `aPartirDe` no dia 9, não há item antes do dia 9, e o trecho 2 não passa do extra já usado;
  - 7 dias dão o mesmo resultado de `gerarMeta`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS. Commit.

### Task 4: Cronograma no banco

**Files:** Create `database/src/cronograma.ts`, `migrations/0014_*`, `database/test/cronograma.test.ts`; Modify `database/src/{schema,seed,motor,planejamento,dominio,mentoria,avaliacao}.ts`, `apps/desktop/src/main/motor.ts`.

**Interfaces — Produces:**

```ts
weekly_metas: + fim text, + legado integer (0/1, padrão 0)      // week_start é o primeiro dia
CONFIG_PADRAO.diasCronograma = 7
ITEM_STATUS: + 'nao_cumprido'
type Cronograma = { id: string; inicio: string; fim: string; modoAtraso: boolean; legado: boolean }
cronogramaEm(b: Banco, data: string): Promise<Cronograma | null>           // substitui metaDaSemana
ultimoCronograma(b: Banco): Promise<Cronograma | null>
encerrarCronograma(b: Banco, agora: string): Promise<void>
gerarMetaSemanal(b, agora, forcar?): Promise<{ id: string; gerada: boolean }>   // mesmo nome, N dias
```

Migração: depois das colunas, `UPDATE weekly_metas SET fim = date(week_start, '+6 days'), legado = 1`.

Regras:
- Sem cronograma hoje: cria de `hoje` a `hoje + diasCronograma − 1`. Os `pendente` (atividade e aprofundamento) de cronogramas anteriores, com data, viram `nao_cumprido`; continuações da bandeja (`origem_item_id`) passam para o novo. Senão o tópico delas fica travado em `emAndamento`.
- Refazer (`forcar`): os pendentes de **antes de hoje** viram `nao_cumprido`; apaga e regera só os de hoje em diante e os da bandeja. `inicio` e `fim` não mudam. Reforço, continuação, card com origem em sessão e card de desafio ficam, como hoje.
- `encerrarCronograma`: `fim` = ontem. Se começou hoje, a própria linha é reaproveitada com o `fim` novo (a coluna `week_start` é única).
- `nao_cumprido` conta como não feito na avaliação e não entra no Modo Atraso, na bandeja nem na lista de hoje. Registrar estudo nele é permitido e conclui o card (`registrarBloco` aceita `pendente`, `adiado` e `nao_cumprido`); desfazer o devolve a `nao_cumprido` se a data é de antes de hoje e o cronograma dele foi refeito ou acabou.
- `lerSemana` devolve o cronograma inteiro: `semanaInicio` = início, `fim` novo, `dias` do período. `pendenteMin` e `capacidadeMin` vão de hoje até o menor entre sábado e `fim`, com os atrasados do cronograma somados (6.6). `avaliarModoAtraso` usa a mesma conta; a mensagem diz "até sábado".
- `moverItem`: data de hoje a `fim`, posição por `reordenarDia`, trava no período inteiro. A mensagem da trava passa a dizer a data (`está na quarta, 23/12`), e `não está agendado neste cronograma`.
- `tempoLivreDoMentor(b, data)` conta o trecho da data (`trechoDe`).
- `main/motor.ts`: a ordem vira `gerarAvaliacaoPendente` → `gerarMetaSemanal`.

- [ ] **Step 1:** Testes: migração dá `fim` = domingo e `legado` = 1 a uma linha antiga; com `diasCronograma` 20, cria 20 dias e itens depois do dia 14; abrir 10 dias depois do fim cria outro começando hoje, sem itens no intervalo; refazer no dia 5 deixa um pendente do dia 2 como `nao_cumprido`, e `pendenteMin` não o conta; encerrar no mesmo dia não cria segunda linha; continuação na bandeja passa para o cronograma novo; mover para ontem ou para depois do fim falha; registrar estudo num `nao_cumprido` conclui.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** `pnpm --filter @pf/database test` → PASS. Commit.

### Task 5: Cards que entram depois, sem quebrar a sequência

**Files:** Modify `core-engine/src/cronograma.ts`, `database/src/{cronograma,motor,dominio,avaliacao,mentoria}.ts`; Test `core-engine/test/cronograma.test.ts`, `database/test/cronograma.test.ts`.

**Interfaces — Produces:**

```ts
diaDoReforco(dias: { data: string; disponivel: number; agendado: number }[], e: { de: string; ate: string; duracaoMin: number }): string | null
encaixarNoDia(b: Banco, itemId: string, data: string): Promise<void>   // grava a data e renumera o dia com reordenarDia
```

- `diaDoReforco`: primeiro dia de `de` a `ate` em que cabe; senão o de maior folga com `disponivel > 0` (empate: o mais cedo); sem dia no intervalo, `null`.
- Usam `encaixarNoDia`: reforço de bateria, Mapeamento do falso domínio, bloco de desafio e "Pôr no cronograma" da avaliação.
- Reforço de simulado: `de` = domingo seguinte, `ate` = dia em que vence. Cada um conta no `agendado` antes do próximo. Se o cronograma acaba antes do domingo, fica na bandeja e entra no próximo, como hoje.
- Mapeamento do falso domínio: procura de hoje a hoje + 6, sem passar do `fim`.

- [ ] **Step 1:** Testes: dois reforços de 60 num domingo com 60 livres vão para domingo e segunda; simulado no dia 3 de um cronograma de 30 agenda os reforços até o prazo; reforço de uma matéria já no dia fica junto dela, e ela abre o dia.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS. Commit.

### Task 6: Dados do calendário

**Files:** Create `core-engine/src/calendario.ts`, `database/src/calendario.ts`, testes dos dois; Modify `apps/desktop/src/shared/canais.ts`, `src/main/ipc.ts`, `core-engine/src/index.ts`.

**Interfaces — Consumes:** `LinhaTipo`, `linhaDoTipo` (etapa A). **Produces:**

```ts
type TipoCalendario = LinhaTipo | 'aprofundamento'
type SituacaoCal = 'programado' | 'projecao' | 'atrasado' | 'feito' | 'parcial' | 'nao_cumprido'
type EntradaCal = {
  chave: string; itemId: string | null; origem: 'card' | 'avulsa' | 'simulado' | 'arena'
  tipo: TipoCalendario; situacao: SituacaoCal
  disciplinaId: string | null; disciplina: string | null; topico: string | null; titulo: string | null
  previstoMin: number | null; feitoMin: number
  placar: { certas: number; erradas: number; brancos: number; formato: Formato } | null
  nivelReforco: NivelReforco | null; expiresAt: string | null; ordem: number
}
type DiaCal = { data: string; estado: 'passado' | 'hoje' | 'futuro'; noCronograma: boolean; disponivelMin: number; previstoMin: number; feitoMin: number; entradas: EntradaCal[] }
type Calendario = { hoje: string; primeiroDia: string; cronograma: { inicio: string; fim: string } | null; proximoEm: string | null; dias: DiaCal[] }
gradeDoMes(mes: string): { de: string; ate: string }     // 'AAAA-MM' → semanas completas, de domingo a sábado
montarCalendario(e: EntradaMontagem): DiaCal[]
lerCalendario(b: Banco, de: string, ate: string, agora: string): Promise<Calendario>   // até 42 dias
```

Canal `calendarioLer: 'calendario:ler'`.

Regra dos dias: **o que foi feito fica no dia em que foi feito; o que não foi feito fica no dia previsto.** Cada item aparece uma vez por dia:
- sessões do mesmo card no mesmo dia somam numa entrada só; reforço feito em dois dias aparece nos dois;
- card concluído sem sessão entra no dia de `completed_at`;
- pendente com data passada: `atrasado` se o cronograma dele está em curso, senão `nao_cumprido`; `expirado` (reforço) também é `nao_cumprido`;
- linhas de um mesmo simulado viram uma, com a soma do placar; Arena é uma por dia;
- Ciclo: hoje e futuro vêm da projeção (`projecao`), agrupada por matéria; `lerCiclo` projeta até o `fim` do cronograma;
- `primeiroDia` = menor entre o primeiro dia estudado e o início do primeiro cronograma; `proximoEm` = `fim + 1`.

- [ ] **Step 1:** Testes: `gradeDoMes('2026-12')` = `2026-11-29` a `2027-01-02`; card de segunda feito na quarta aparece só na quarta; lançamento manual de Lei Seca entra como `avulsa` com o tipo; pendente de ontem é `atrasado` no cronograma atual e `nao_cumprido` num encerrado; três linhas do mesmo simulado viram uma; reforço com 20 min ontem e 10 hoje aparece nos dois dias; 43 dias → erro; Ciclo de 20 dias projeta até o dia 20, sem matéria repetida fora de sequência no dia.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** `pnpm test && pnpm typecheck` → PASS. Commit.

### Task 7: Duração no planejamento

**Files:** Modify `database/src/planejamento.ts`, `apps/desktop/src/{shared/canais,main/ipc}.ts`; Test `database/test/cronograma.test.ts`.

**Interfaces — Produces:** `EntradaPlanejamento.dias: number`; `PreviaPlanejamento` ganha `inicio`, `fim`, `avaliaEncerrado: boolean`; canais `cronogramaDuracao(dias)` (vale a partir do próximo) e `cronogramaEncerrar(dias)` (encerra e começa outro agora).

- `dias` fora de 7 a 30, ou não inteiro → `O cronograma vai de 7 a 30 dias.`
- Criar um planejamento encerra o atual e começa outro hoje. `cardsQueSaem` conta os pendentes de hoje em diante e da bandeja. `avaliaEncerrado` é verdadeiro se o atual teve 7 dias ou mais até ontem; nesse caso a avaliação sai antes de criar o novo.
- `blocosPorDisciplina` usa os dias do período, e não 7 fixos.

- [ ] **Step 1:** Testes: 6, 31 e 7,5 falham; criar com 20 muda `diasCronograma` e o `fim`; `cronogramaDuracao(15)` não muda o atual e vale no próximo; encerrar no dia 10 gera a avaliação dos 9 dias, e no dia 4 não gera.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar (o teste de avaliação fica `it.todo` até a Tarefa 8). **Step 4:** PASS. Commit.

### Task 8: Avaliação por cronograma

**Files:** Modify `core-engine/src/{avaliacao,frases-coruja}.ts`, `database/src/avaliacao.ts`; Test `core-engine/test/avaliacao.test.ts`, `database/test/avaliacao.test.ts`.

**Interfaces — Produces:**

```ts
periodoAAvaliar(e: { fechado: { inicio: string; fim: string; legado: boolean } | null; ultimaFim: string | null; primeiroDia: string | null }): { inicio: string; fim: string } | null
EntradaAvaliacao: + proximoDias: number, + proximoPlanoMin: number
Compromisso.dias?: number                    // duração para a qual o alvo foi pensado; ausente = 14
alvoProporcional(c: Compromisso, dias: number): number
```

- `periodoAAvaliar`: cronograma normal → os dias dele, se 7 ou mais. `legado` → do dia seguinte a `ultimaFim` (ou `primeiroDia`) até o fim dele, se 7 ou mais, no máximo os últimos 30. Já avaliado (`ultimaFim >= fim`) → `null`.
- `DIAS_QUINZENA` e `periodoDaQuinzena` saem. Os dias vêm do período; "anterior" é o período da avaliação anterior.
- Alvos para o próximo: horas = `min(proximoPlanoMin, max(60, minutos × 1,2 × proximoDias / dias))`, para cima de 30 em 30; dias = os limites atuais (7 e 12 em 14) proporcionais a `proximoDias`. Ao medir `horas` e `dias`, o alvo é proporcional aos dias que o período teve de fato.
- Comparação com a anterior, quando mostra horas: por dia (`3h10 por dia, contra 2h40`).
- "Metas semanais" vira "Trechos de 7 dias": em dia se todas as atividades do trecho foram feitas até o último dia dele.
- `resumoMentor.andamento` segue o cronograma em curso.
- Textos: "quinzena" → "cronograma" (`a terceira avaliação seguida em alerta`). Avaliações gravadas não são reescritas.

- [ ] **Step 1:** Testes: EX-41 cronograma de 20 dias avalia exatamente 20, com plano somado dia a dia; EX-42 10 h em 10 dias e próximo de 20 → alvo de 24 h; compromisso de 20 h para 20 dias, encerrado em 10, com 10 h feitas → cumprido; legado que fecha em 27/12 com última avaliação até 13/12 → 14/12 a 27/12; legado que deixa 4 dias → nenhuma; app fechado 60 dias → uma só avaliação, do último fechado; avaliação antiga de 14 dias (sem `dias`) ainda é lida e medida. EX-27 a EX-33 seguem com `dias: 14`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar e ligar o teste da Tarefa 7. **Step 4:** PASS; `grep -rni quinzen packages/*/src` só em comentário histórico. Commit.

### Task 9: Cores por tipo

**Files:** Create `renderer/src/tipos-estudo.ts`; Modify `estilos.css`, `itens.ts`, e quem usa `chipItem`; Test `apps/desktop/test/tipos-estudo.test.ts`.

**Interfaces — Produces:** `TIPOS_UI: Record<TipoCalendario, { sigla: string; nome: string; cor: string }>`; utilitários CSS `.tipo-<id>`, que definem `--t`.

| Tipo | Sigla | Claro | Escuro |
|---|---|---|---|
| Teoria | TEO | `#1b5cae` | `#79a9f2` |
| Questões | QUE | `#0a6475` | `#5fd0e0` |
| Mapeamento | MAP | `#50259a` | `#cdb4f7` |
| Lei Seca | LEI | `#7a5200` | `#e0b04a` |
| Revisão | REV | `#a02678` | `#ee86c6` |
| Teste · Simulado | TES · SIM | `var(--tx)` | `var(--tx)` |
| Estudo livre · Arena · Sem tipo | LIV · ARE · CRO | `var(--mu)` | `var(--mu)` |
| Aprofundamento | APR | `var(--mu)`, borda tracejada | idem |
| Reforço | REF | `var(--al-tx)` | `var(--al-tx)` |

Fundo da entrada: `--t` a 14% sobre `--sf`. **Passado:** fundo com `--t` a 6% e texto com `--tx` a 78%, os dois sobre `--sf2`; a sigla mantém `--t` cheio (a prévia mede ≥ 4,5:1 nos quatro temas; não use `opacity`). Atrasado e não cumprido: borda tracejada **neutra** e o texto da situação, nunca `al`. O desenho dizia âmbar; mudou porque o âmbar se confunde com Lei Seca e com a cor do tema amarelo.

- [ ] **Step 1:** Teste que lê `estilos.css` e confere, nos quatro temas, contraste ≥ 4,5:1 de cada tipo (normal e passado) e que só `reforco` usa `--al*`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar; o quadro "Tempo por tipo" (etapa A) passa a usar as mesmas cores. **Step 4:** PASS. Commit.

### Task 10: Calendário em mês, semana e dia

**Files:** Create `componentes/calendario/{mes,semana,dia,entrada}.tsx`, `renderer/src/calendario.ts`; Modify `telas/Semana.tsx`, `componentes/{painel-bloco,ciclo-semana}.tsx`, `estado.tsx`; Test `apps/desktop/test/calendario.test.ts`.

**Interfaces — Produces:** em `renderer/src/calendario.ts`:

```ts
type VisaoCal = 'mes' | 'semana' | 'dia'
intervaloDaVisao(v: VisaoCal, ref: string): { de: string; ate: string }
andar(v: VisaoCal, ref: string, passo: -1 | 1): string           // 31/01 + 1 mês = 28/02
podeAndar(v: VisaoCal, ref: string, passo: -1 | 1, limite: { primeiroDia: string; fim: string }): boolean
```

- Título "Cronograma de estudo", com o período, o dia em curso (`dia 5 de 20`) e o progresso. Controles: Mês · Semana · Dia · Prioridades, anterior, próximo, **Hoje**. Abre em Mês; a última visão é lembrada (`localStorage`, por perfil).
- **Mês:** até 3 entradas por dia e "+N" (abre o Dia); os dias do cronograma têm marca no topo; dias depois do fim ficam vazios, e o primeiro deles diz "Próximo cronograma".
- **Semana:** a grade atual com as cores. Bandeja, faixa do Ciclo e Modo Atraso continuam nas visões Mês e Semana.
- **Dia:** lista com matéria, assunto, tipo, previsto, feito e placar; no passado, o total do dia e o que não foi cumprido.
- Clique em entrada de card abre o painel do bloco; em avulsa, simulado ou Arena, abre o Dia. Clique no número do dia abre o Dia.
- `atrasado` e `nao_cumprido` aparecem iguais ("Não cumprido"); o painel do `atrasado` acrescenta "ainda dá para remarcar".
- Arrastar em Mês e Semana: o destino vai de hoje até o fim; a origem é qualquer card pendente, inclusive atrasado. "Mover para" vira campo de data com os mesmos limites; funciona pelo teclado.
- Mês em janela estreita (< 900 px): só siglas e número de itens.

- [ ] **Step 1:** Testes: `intervaloDaVisao('semana', '2026-12-23')` = 20 a 26/12; `andar('mes', '2027-01-31', 1)` = `'2027-02-28'`; não anda antes de `primeiroDia` nem depois do `fim`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar conforme a prévia. **Step 4:** PASS e `pnpm typecheck`; em `pnpm dev`, com 20 dias: arrastar de um dia a outro no mês, abrir um dia passado, trocar de mês. Claro e escuro, amarelo e azul. Commit.

### Task 11: Assistente e demais telas

**Files:** Modify `componentes/{novo-planejamento,navegacao,paleta,estudo-manual}.tsx`, `telas/{Briefing,Avaliacao,Paineis,Historico,Onboarding,Configuracoes}.tsx`, `database/src/{paineis,repositorios}.ts`; Test `database/test/cronograma.test.ts`.

- Assistente: passo novo **Período** entre Conteúdo e Blocos: atalhos 7, 15, 20 e 30, e campo de 7 a 30, com a data do fim. O modo hoje chamado "Cronograma" passa a se chamar **Por dia**, para não confundir com o período.
- Menu: "Cronograma" no lugar de "Semana". Botões "Refazer cronograma" e **Duração**, com "Valer a partir do próximo" e "Encerrar e começar outro" (este diz se o atual será avaliado e pede confirmação).
- Briefing: "Semana" vira "Cronograma": minutos estudados no período, do total disponível nele.
- `painelTipos`: o período `semana` vira `cronograma` (início do atual até hoje).
- Dias na ordem `ORDEM_SEMANA` em Onboarding, Configurações, assistente e mapa do ano; gravar continua por índice.
- Textos: "Pôr na semana" → "Pôr no cronograma"; "até domingo" → "até sábado"; "semana fechada de domingo a sábado"; primeira avaliação "sai quando o cronograma terminar".

- [ ] **Step 1:** Teste: `painelTipos(b, 'cronograma')` exclui a véspera do início; salvar a disponibilidade pela tela com domingo em primeiro grava no índice 6 (função pura `paraOrdemDaTela` / `paraIndice`, testada).
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS; `grep -rniE "meta da semana|quinzena|segunda a domingo" apps/desktop/src` vazio. Commit.

### Task 12: SPEC, ajuda, fumaça e novidades

**Files:** Modify `SPEC.md` (1.1, 4.3, 4.4, 4.9, 4.10, 6.4 a 6.6, 6.8, 6.13, 6.16 a 6.20, 6.23, 7, 8), `ajuda/artigos.ts`, `docs/decisoes.md`, `README.md`, `apps/desktop/novidades.json`, `apps/desktop/scripts/fumaca.mjs`.

- EX-38 a EX-42 entram no SPEC com os textos dos testes.
- Novidades: versão `0.10.0`.
- Fumaça: capturas de Mês, Semana e Dia (passado e hoje) e do passo Período, nos dois temas.

- [ ] **Step 1:** Escrever os textos.
- [ ] **Step 2:** Rodar a migração numa **cópia** do banco em uso: abre, a meta em curso continua até domingo, e o mês passado aparece no calendário.
- [ ] **Step 3:** `pnpm test`, `pnpm typecheck`, `pnpm --filter @pf/desktop fumaca` → tudo passa; olhar as capturas. Commit.

# Cronograma livre, baixa automática e alinhamento: plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:executing-plans (ou superpowers:subagent-driven-development) e siga tarefa a tarefa. Os passos usam `- [ ]`.

**Situação:** aprovado pelo usuário em 2026-12-28, para execução direta. Desenho e prévia aprovados em 2026-12-28. Nada implementado.

**Objetivo:** a pessoa edita o próprio cronograma nos dois modos, o estudo do que estava previsto conclui o bloco sozinho, e os controles ficam alinhados em todas as telas.

**Arquitetura:** as decisões (qual bloco recebe o estudo, qual é a ordem guardada) são funções puras em `core-engine`. `packages/database` grava, num arquivo novo para a baixa e outro para a edição da volta. Os canais existentes ganham campos, e só quatro são novos. O alinhamento sai dos componentes comuns e é conferido na fumaça.

**Tecnologia:** TypeScript, Vitest, Drizzle + SQLite, Zod, React + Tailwind v4, Playwright. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-28-cronograma-livre-design.md`. **Prévia aprovada:** `docs/design/previas/cronograma-livre/index.html`. Leia os dois antes de começar.

## Restrições gerais

- Tamanho **médio** (CLAUDE.md). Sai como web **1.15.0**. O código parte de `origin/main` (`c6e3c67`), num worktree novo, ramo `cronograma-livre`. A pasta principal está noutro ramo, com documentos soltos de outros trabalhos: não mexa neles e use `git add` sempre por caminho.
- Migração **0021**; exemplos **EX-255 a EX-271**; SPEC **6.38** para a baixa. Confira em `origin/main` se outro ramo já usou esses números; se usou, avance todos.
- Regra da Seção 6: teste primeiro, com o número EX no `it`. `core-engine` sem I/O; o "agora" chega por parâmetro.
- Reforço e revisão marcada não mudam em nada nesta entrega.
- Tolerância da baixa: **5 minutos**. Alturas no computador: **38 px** e **32 px**; no toque, **44 px**.
- Interface em pt-BR, só tokens de tema, dois temas e duas cores, contraste 4,5:1. Celular e tablet só por `celular:`, `toque:` ou `useFormato()`.
- `b.transacao` não aninha.
- Fumaça sempre com limite de tempo. Push, PR e publicação só a pedido do usuário.

## O que o código obrigou a decidir

1. **Bateria abate um bloco só.** O placar não se divide em duas sessões. O tempo que passa do bloco fica nele, e o próximo bloco continua aberto. O desenho (4.3) falava em passar o resto adiante; isso vale para cronômetro sem bateria e lançamento manual.
2. **Bloco com teoria e questões** é uma sessão só do ciclo em duas linhas do banco (mesmo `grupo`). Editar volta mostra uma linha por grupo.
3. **Matéria nova na volta atual** entra como Estudo livre, sem tópico, também no conteúdo Mentor. Da volta seguinte em diante, o Mentor escolhe o assunto.
4. **Excluir, Adicionar e Antes/Depois no Ciclo** só mudam as próximas voltas se já houver uma ordem guardada. Quem guarda é a caixa de Editar volta.
5. **Uma coluna a mais** que o desenho: `antes_da_baixa_json`, para "Não era esse" devolver o tipo e o tópico que o bloco tinha.
6. **Refazer cronograma** apagaria um bloco feito pela metade, porque até hoje isso não existia no modo Por dia. Ele passa a ficar.

## Arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/baixa.ts` (novo) | escolher os blocos e os minutos de cada um |
| `packages/core-engine/src/planejamento.ts` | ordem guardada da volta |
| `packages/core-engine/src/meta.ts` | tempo ocupado pelos blocos que ficaram |
| `packages/database/src/schema.ts`, `migrations/0021_*` | colunas novas |
| `packages/database/src/baixa.ts` (novo) | gravar, desfazer e a passada única |
| `packages/database/src/edicao.ts` (novo) | adicionar estudo e salvar a volta |
| `packages/database/src/{planejamento,motor,cronograma,plano,extras}.ts` | matéria no editar, proteção ao refazer, trava com confirmação, volta com a ordem guardada |
| `packages/servicos/src/{canais,tratadores,motor}.ts` | canais |
| `apps/desktop/src/renderer/src/componentes/{editar-volta,adicionar-estudo,trava-aviso}.tsx` (novos) | janelas |
| `.../componentes/{painel-bloco,ciclo-semana,mover-para,estudo-manual,avisos,ui}.tsx`, `telas/{Semana,Foco,Bateria}.tsx`, `cronometro.ts`, `estado.tsx` | uso |
| `apps/web/scripts/{apoio-fumaca,fumaca-web,fumaca-toque}.mjs` | conferência |

## Foco da revisão

1. **A volta muda enquanto a janela está aberta** (cronômetro concluído, outro aparelho): salvar não pode apagar o que foi feito. Tarefa 4.
2. **Refazer cronograma com um bloco pela metade:** o bloco e o estudo ficam. Tarefa 3.
3. **Estudo dividido entre dois blocos e depois editado ou excluído no Histórico:** só o bloco daquela parte muda. Tarefa 2.
4. **Matéria extra excluída que está na ordem guardada:** a volta seguinte nasce sem ela, sem erro. Tarefa 4.
5. **Cronômetro que passa da meia-noite:** a baixa é no dia em que o estudo começou. Tarefa 2.

---

## Parte A: regras e banco (Opus)

### Tarefa 1: escolher o bloco (core)

**Arquivos:** criar `packages/core-engine/src/baixa.ts` e `packages/core-engine/test/baixa.test.ts`; exportar em `src/index.ts`.

**Produz:**
```ts
export const TOLERANCIA_BAIXA_MIN = 5
export type BlocoAberto = { id: string; topicoId: string | null; tipo: TipoAtividade; previstoMin: number; feitoMin: number; ordem: number }
export type EstudoFeito = { topicoId: string | null; tipo: TipoSessao | null; minutos: number; temPlacar: boolean; blocoId?: string | null }
export type ParteDaBaixa = { blocoId: string; minutos: number; conclui: boolean }
/** `blocos`: só os abertos da mesma matéria. Vazio = estudo avulso. */
export function planejarBaixa(estudo: EstudoFeito, blocos: BlocoAberto[]): ParteDaBaixa[]
```

- [ ] **1. Testes que falham**, com `bloco(id, previstoMin, mais?)` e `estudo(minutos, mais?)` como ajudantes:
```ts
it('EX-262: outro tipo de estudo conclui o bloco da matéria', () =>
  expect(planejarBaixa(estudo(60, { tipo: 'questoes' }), [bloco('a', 60, { tipo: 'teoria', topicoId: 'crase' })])).toEqual([{ blocoId: 'a', minutos: 60, conclui: true }]))
it('EX-263: metade deixa aberto; a outra metade conclui', () => {
  expect(planejarBaixa(estudo(30), [bloco('a', 60)])).toEqual([{ blocoId: 'a', minutos: 30, conclui: false }])
  expect(planejarBaixa(estudo(30), [bloco('a', 60, { feitoMin: 30 })])).toEqual([{ blocoId: 'a', minutos: 30, conclui: true }])
})
it('EX-264: 56 de 60 conclui, 55 também, 54 não', () =>
  expect([56, 55, 54].map((m) => planejarBaixa(estudo(m), [bloco('a', 60)])[0]!.conclui)).toEqual([true, true, false]))
it('EX-265: o que passa vai para o próximo', () =>
  expect(planejarBaixa(estudo(60, { tipo: 'teoria' }), [bloco('t', 40, { tipo: 'teoria', ordem: 0 }), bloco('q', 20, { tipo: 'questoes', ordem: 1 })])).toEqual([
    { blocoId: 't', minutos: 40, conclui: true }, { blocoId: 'q', minutos: 20, conclui: true }]))
it('o que sobra depois do último fica no último', () =>
  expect(planejarBaixa(estudo(90), [bloco('a', 60)])).toEqual([{ blocoId: 'a', minutos: 90, conclui: true }]))
it('com placar, um bloco só', () =>
  expect(planejarBaixa(estudo(60, { temPlacar: true, tipo: 'questoes' }), [bloco('t', 40, { tipo: 'teoria' }), bloco('q', 20, { tipo: 'questoes', ordem: 1 })])).toEqual([{ blocoId: 'q', minutos: 60, conclui: true }]))
it('EX-266: sem bloco, avulso', () => expect(planejarBaixa(estudo(60), [])).toEqual([]))
it('preferência: tópico, tipo, ordem', () => { /* três blocos de 60 com ordem 0, 1 e 2: o de ordem 2 tem o tópico, o 1 tem o tipo; estudo com os dois → ordem 2; só com o tipo → 1; sem nada → 0 */ })
it('EX-270: o bloco escolhido vem primeiro', () =>
  expect(planejarBaixa(estudo(60, { blocoId: 'b' }), [bloco('a', 60, { ordem: 0 }), bloco('b', 60, { ordem: 1 })])[0]!.blocoId).toBe('b'))
```
Escreva o corpo do teste de preferência com os três casos descritos nele.

- [ ] **2.** `pnpm --filter @pf/core-engine test baixa` → falha por função inexistente.
- [ ] **3.** Implementar. Ordenar por `blocoId`, tópico igual, tipo igual e `ordem`; encher um a um. Resto de até 5 min fica no bloco atual, sem abrir uma parte no próximo.
- [ ] **4.** O mesmo comando passa. **5.** Commit: `Baixa automática: escolher o bloco do estudo`.

### Tarefa 2: gravar e desfazer a baixa (banco)

**Arquivos:** `schema.ts` e migração 0021; criar `packages/database/src/baixa.ts` e `test/baixa.test.ts`; `planejamento.ts` (exportar `passarSobraDoEstudo`; `reabrirCard` devolve o que `antes_da_baixa_json` guarda e limpa a coluna).

**Banco (uma migração para todo o plano):** `meta_items.da_pessoa` inteiro, não nulo, padrão 0; `meta_items.antes_da_baixa_json` texto; `planejamentos.volta_pessoa_json` texto. Gerar com `pnpm --filter @pf/database migracao:gerar`.

**Produz:**
```ts
export type BlocoBaixado = { itemId: string; disciplina: string; topicoId: string | null; topico: string | null; data: string | null; concluido: boolean; feitoMin: number; previstoMin: number }
export type Baixa = { sessaoIds: string[]; blocos: BlocoBaixado[] }
export async function darBaixa(b: Banco, sessaoId: string, agora: string, blocoId?: string | null): Promise<Baixa | null>
export async function desfazerBaixaAutomatica(b: Banco, sessaoIds: string[], agora: string): Promise<void>
```

- [ ] **1. Testes que falham** em `baixa.test.ts`, no molde de `planejamento.test.ts` (banco com `edital-teste.json`; cards inseridos por SQL no dia de `agora`; sessão por `registrarTempo` ou `registrarBateria`):
  - EX-262, EX-263 e EX-265 pelo banco: `status`, `concluido_min` e soma de `study_sessions.duration_min` do dia igual ao estudado (60, não 120).
  - `EX-266`: devolve `null`, e `meta_item_id` continua nulo.
  - `EX-267`: estudo com início ontem conclui o card de ontem, também quando ele está `nao_cumprido`.
  - `EX-268`: card Crase e estudo Regência → card concluído com `topic_id` Regência; em `topicosParaMeta`, `teoriaConcluidaEm` de Crase é `null`.
  - `EX-269`: depois de desfazer, card pendente com `concluido_min` nulo e tópico Crase de volta; **uma** sessão avulsa com 60 min. Repetir com o estudo dividido em dois blocos: as duas partes voltam a ser uma, com o id da primeira.
  - `EX-271`: reforço e revisão marcada da mesma matéria ficam iguais.
  - Ciclo: baixa na primeira sessão pendente da matéria; estudo anterior à criação da volta não entra; fechar a última sessão começa a volta seguinte.
  - `blocoId` de card já concluído ou de outra matéria: ignora o `blocoId` e segue a regra comum.
  - Meia-noite: início às 23:40 de ontem (São Paulo), 60 min → card de ontem.
  - Histórico: num estudo dividido 40 + 20, `excluirSessao` da parte de 20 reabre só o segundo card.
  - Bloco Estudo livre: conclui com o tipo e o tópico da sessão; ao desfazer, volta a `livre` sem tópico.
- [ ] **2.** `pnpm --filter @pf/database test baixa` → falha.
- [ ] **3.** Implementar `darBaixa`:
  - Candidatos: `kind = 'activity'`, `revisao_marcada = 0`, status `pendente`, `adiado` ou `nao_cumprido`, mesma matéria, e (`volta is null` e `scheduled_date = dia_estudo`) ou (`volta` = atual e dia de `created_at` ≤ `dia_estudo`).
  - A primeira parte fica na sessão original, com a duração reduzida. As outras viram sessões novas, iguais em matéria, tópico, tipo, origem, início e dia, sem placar.
  - Ao concluir: `completed_at` = fim do estudo; no Ciclo, também `scheduled_date`. Depois `passarSobraDoEstudo`.
  - Quando o estudo muda o tópico ou o tipo (só no `livre`) do card, guardar antes `{ tipo, topicoId }` em `antes_da_baixa_json`.
  - No fim, fora da transação: `avancarSeFechada` e `avaliarModoAtraso`.
- [ ] **4.** Implementar `desfazerBaixaAutomatica` sobre `estornarSessao(b, id, null, agora)`: junta as partes na primeira sessão e apaga as demais. As revisões marcadas pelo estudo ficam.
- [ ] **5.** `pnpm --filter @pf/database test` inteiro passa. **6.** Commit: `Baixa automática: gravar, desfazer e migração 0021`.

### Tarefa 3: blocos que o app não desfaz

**Arquivos:** `cronograma.ts` (`PROTEGIDO`), `motor.ts` (`gerarMetaSemanal`, `moverItem`), `core-engine/src/meta.ts`, `planejamento.ts` (`criarPlanejamento`, `previaPlanejamento`, `editarItem`), `test/motor.test.ts`, `test/planejamento.test.ts`, `core-engine/test/cronograma.test.ts`.

**Produz:**
```ts
// meta.ts, na entrada de gerarCronograma: tempo já tomado no dia, tirado da capacidade
ocupados?: { data: string; minutos: number }[]
// motor.ts (hoje `Recusa` é local: passa a ser exportado)
export type Recusa = { ok: false; mensagem: string; trava?: true }
// planejamento.ts
export type AlteracaoItem = { duracaoMin?: number; disciplinaId?: string; topicoId?: string | null; tipo?: TipoAtividade; materialPath?: string | null; confirmado?: boolean }
// motor.ts
export async function moverItem(b: Banco, id: string, data: string | null, ordem: number, agora: string, confirmado?: boolean): Promise<{ ok: true } | Recusa>
```

- [ ] **1. Testes que falham:**
  - `EX-259`: 2h livres e um card `da_pessoa` de 60 → `gerarMetaSemanal(b, agora, true)` mantém o card e cria só 60 min nesse dia.
  - Card com 20 de 60 min feitos: depois de refazer, continua lá, com a sessão ligada, e ocupa 40 min.
  - Card `da_pessoa` na bandeja: continua na bandeja depois de refazer e no cronograma seguinte.
  - Card `da_pessoa` de um dia passado vira `nao_cumprido` como os outros.
  - `criarPlanejamento` tira os `da_pessoa` pendentes sem estudo, e `cardsQueSaem` os conta.
  - `EX-260`: trocar a matéria com 20 min registrados → `rejects.toThrow('Este card tem estudo registrado: desfaça o registro antes de trocar a matéria.')`.
  - Trocar a matéria sem registro: `topic_id` e `material_path` nulos, `da_pessoa = 1`; mudar só a duração não marca `da_pessoa`.
  - `EX-261`: `moverItem` e `editarItem` contra a trava devolvem `{ ok: false, trava: true, mensagem }`; com `confirmado`, gravam.
  - Os EX-13 atuais continuam passando sem mudança.
- [ ] **2.** `pnpm --filter @pf/database test motor planejamento` → os novos falham.
- [ ] **3.** Implementar. Uma constante nova, `FICA_AO_REFAZER` = `PROTEGIDO` ou `da_pessoa = 1` ou `concluido_min > 0`, entra nos `delete` de `gerarMetaSemanal` e na passagem para o cronograma seguinte. O `update` para `nao_cumprido` continua com `PROTEGIDO`. `ocupados` leva só `da_pessoa` e os pela metade (o que falta deles). Sem `ocupados`, o resultado do motor é idêntico ao de hoje. Com horários fixos, `livresDasDatas` já desconta o que ficou: não desconte duas vezes.
- [ ] **4.** `pnpm test` nos dois pacotes passa. **5.** Commit: `Cronograma livre: matéria no editar, trava com confirmação e o que fica ao refazer`.

### Tarefa 4: adicionar estudo e editar a volta

**Arquivos:** criar `packages/database/src/edicao.ts` e `test/edicao.test.ts`; `core-engine/src/planejamento.ts` e teste; `plano.ts`, `planejamento.ts` (`montarVolta`, `gerarVolta`, `ajustarCiclo`, `lerCiclo`, `excluirItem`), `extras.ts`.

**Produz:**
```ts
// core
export type SessaoGuardada = { disciplinaId: string; minutos: number }
/** junta as linhas do mesmo grupo, na ordem */
export function ordemDaVolta(linhas: { disciplinaId: string; minutos: number; grupo: number | null }[]): SessaoGuardada[]
// plano.ts, em Planejamento: null = nunca guardou; [] = a pessoa desligou
voltaPessoa: SessaoGuardada[] | null
// edicao.ts
export type NovoEstudo = { disciplinaId: string; topicoId: string | null; tipo: TipoAtividade; duracaoMin: number; lugar: { em: 'dia'; data: string } | { em: 'bandeja' } | { em: 'volta'; depoisDe: string | null }; confirmado?: boolean }
export async function adicionarEstudo(b: Banco, e: NovoEstudo, agora: string): Promise<{ ok: true; id: string } | Recusa>
export type EdicaoDaVolta = { volta: number; sessoes: { ids: string[]; disciplinaId: string; minutos: number }[]; excluidos: string[]; repetir: boolean }
export async function salvarVolta(b: Banco, e: EdicaoDaVolta, agora: string): Promise<{ ok: true; voltaFechada: boolean } | { ok: false; mensagem: string }>
// CicloVisao ganha
sessoes: { ids: string[]; disciplinaId: string; disciplina: string; topico: string | null; minutos: number; feitoMin: number; feita: boolean }[]
ordemGuardada: 'nunca' | 'ligada' | 'desligada'
```

- [ ] **1. Testes que falham:**
  - `EX-255`: Inf · Cont · Inf · Port, salvar com Port primeiro → `lerCiclo` traz essa ordem, e a próxima é Port.
  - `EX-256`: a primeira Inf feita continua no começo e não muda.
  - `EX-257`: `repetir: true` com Port 60 · Inf 60 · Cont 30; fechar a volta → a seguinte tem essas matérias, ordem e tempos, com conteúdo `livre` e com `mentor` (neste, com tópicos).
  - `EX-258`: salvar com a lista vazia, e excluir a única pendente por `excluirItem` → a volta seguinte existe.
  - Volta mudou (outra `volta`, um `id` que já foi concluído, ou um pendente que faltou por ter nascido depois) → `{ ok: false, mensagem: 'A volta mudou enquanto você editava. Abra de novo para ver como ficou.' }` e nada gravado. Todo pendente da volta tem de estar em `sessoes` ou em `excluidos`; `ids: []` é sessão nova.
  - Sessão com tempo registrado: não troca de matéria nem é excluída (mesma mensagem da Tarefa 3); pode mudar de lugar e de duração, nunca abaixo do feito.
  - Mudar a duração de um grupo teoria + questões divide pela regra de 6.20 (`duracoesDoBloco`).
  - `repetir: false` grava `[]`, e a volta seguinte é a do Mentor.
  - `ajustarCiclo` limpa a ordem guardada. Excluir uma extra tira a matéria da ordem guardada, e a volta seguinte nasce sem erro. Ordem só com matérias que não existem mais → ordem do Mentor.
  - Matéria em espera na ordem guardada entra na volta seguinte sem entrar em `plano.disciplinas`.
  - `adicionarEstudo`: no dia (vai para o fim do dia, `da_pessoa = 1`), na bandeja, como próxima sessão e depois de outra; recusa dia fora do cronograma, duração fora de 5 a 1440 e tópico de outra matéria; contra a trava devolve `trava: true`.
  - Com ordem ligada, `excluirItem`, `editarItem` e `adicionarEstudo` numa sessão da volta atualizam a ordem guardada; com `nunca` ou `desligada`, não.
- [ ] **2.** `pnpm --filter @pf/database test edicao` → falha.
- [ ] **3.** Implementar. `montarVolta` recebe a sequência pronta quando há ordem ligada e pula `montarSequenciaVolta`; o resto (tópicos, tipos, grupos) não muda. `lerCiclo` usa a mesma função para projetar a volta seguinte.
- [ ] **4.** `pnpm test` em `core-engine` e `database` passa. **5.** Commit: `Cronograma livre: adicionar estudo e editar a volta`.

### Tarefa 5: canais e passada única

**Arquivos:** `servicos/src/{canais,tratadores,motor}.ts`, `servicos/test/{tratadores,motor}.test.ts`, `database/src/baixa.ts`, `database/src/seed.ts` (`CONFIG_PADRAO`).

**Produz:**
- `tempoRegistrar(e & { blocoId?: string | null })` → `{ id: string; baixa: Baixa | null }`.
- `bateriaRegistrar(e & { blocoId?: string | null })` → resposta atual mais `baixa: Baixa | null`. Com `metaItemId`, nada muda e `baixa` é `null`.
- `itemMover(id, data, ordem, confirmado?)`; `itemEditar` aceita `disciplinaId` e `confirmado`; as recusas trazem `trava`.
- Novos: `estudoAdicionar(e: NovoEstudo)`, `voltaSalvar(e: EdicaoDaVolta)`, `baixaDesfazer(sessaoIds: string[])`, `baixaRetroativaVista()`.
- `darBaixaRetroativa(b, agora): Promise<number>` em `baixa.ts`; `CONFIG_PADRAO.baixaRetroativa: null as number | null` (nulo = ainda não rodou; número = blocos concluídos, a mostrar; -1 = vista ou nada a mostrar).

- [ ] **1. Testes que falham:** tempo e bateria devolvem a baixa e chamam `motor.mudou`; `metaItemId` ganha de `blocoId`; `baixaDesfazer` devolve o card a pendente; entradas inválidas são recusadas pelo Zod. Retroativa: dois estudos avulsos em dias do cronograma atual, um com bloco → um bloco concluído, `baixaRetroativa = 1`; segunda execução não faz nada; no Ciclo grava -1 sem mexer; estudo fora do cronograma atual e simulado não entram.
- [ ] **2.** `pnpm --filter @pf/servicos test` → os novos falham. **3.** Implementar; a passada roda no `ciclo()` do motor, depois de `gerarMetaSemanal`, em ordem de início dos estudos.
- [ ] **4.** `pnpm test` e `pnpm typecheck` na raiz passam. **5.** Commit: `Cronograma livre: canais e baixa nos estudos já feitos`.

**Ponto de parada A.** Revisão de `git diff` da Parte A contra o desenho antes das telas.

---

## Parte B: telas (Sonnet, esforço alto)

### Tarefa 6: cronômetro, lançamento e aviso

**Arquivos:** `cronometro.ts` (com teste novo em `apps/web/test/baixa-textos.test.ts`), `Foco.tsx`, `Bateria.tsx`, `estudo-manual.tsx`, `estado.tsx`, `avisos.tsx`, criar `src/baixa-textos.ts`.

**Produz:** `Cronometro.blocoId: string | null`; `avisar(tipo, texto, acao?: { rotulo: string; fazer(): void })`, com 10 s na tela quando há ação; `textoDaBaixa(b: Baixa, hoje: string): string`.

- [ ] **1. Testes que falham:** `abrirDoCard` guarda o `blocoId` de atividade comum, e `null` para reforço, revisão marcada e aprofundamento; `trocarMateria` e `novoBloco` limpam. `textoDaBaixa`: "Bloco de hoje concluído: Crase." · "Bloco de ontem concluído." (sem tópico; outra data: "Bloco de 24/12 concluído.") · "Bloco de hoje: 30 de 60 min." · dois concluídos: "2 blocos de hoje concluídos." · Ciclo: "Sessão da volta concluída: Crase."
- [ ] **2.** Implementar. O cronômetro passa `blocoId` ao `tempoRegistrar` e à pré-bateria. O aviso é "Português: 1h registrada. " mais o texto, com **Não era esse**, que chama `baixaDesfazer` e avisa "O estudo ficou avulso, e o bloco voltou a aberto.".
- [ ] **3.** No cronômetro, a janela "Revisar este assunto?" abre em seguida e cobre o aviso: ela recebe o tópico do bloco abatido e mostra a mesma linha com o mesmo botão. Usado o botão, o tópico da janela volta a vazio.
- [ ] **4.** Testes, `pnpm typecheck`, conferência no navegador (`pnpm dev:web`). **5.** Commit: `Baixa automática: cronômetro, lançamento e aviso`.

### Tarefa 7: editar o cronograma

**Arquivos:** criar `editar-volta.tsx`, `adicionar-estudo.tsx`, `trava-aviso.tsx`; `painel-bloco.tsx`, `ciclo-semana.tsx`, `Semana.tsx`, os cartões de `componentes/calendario/`.

- [ ] **1.** `EditarVolta` como na seção 1 da prévia: arrastar nativo (`draggable`, como em `Semana.tsx` e `componentes/calendario/entrada.tsx`) mais setas, que são o único caminho no toque, feitas no alto sem edição, total de sessões e horas, caixa marcada quando `ordemGuardada` é `nunca` ou `ligada`. Esvaziar a lista troca o botão por **Salvar e começar a próxima volta**. Recusa mostra a mensagem e relê a volta.
- [ ] **2.** `AdicionarEstudo` como na seção 2: botão no alto do Cronograma, junto de Duração; no celular, na mesma folha dos outros botões. No Livre, o tipo padrão é Estudo livre; no Mentor, Teoria. Duração padrão: o bloco do planejamento.
- [ ] **3.** Painel do bloco como nas seções 3 e 4: linha Editar, Excluir e estrela; no Ciclo, Antes e Depois por `voltaSalvar`, com `repetir` igual a `ordemGuardada === 'ligada'`. Editar ganha Matéria. Bloco com baixa mostra **Não era esse** ao lado de Desfazer registro.
- [ ] **4.** `TravaAviso` ("Colocar mesmo assim" e "Escolher outro") no arrastar, em Mover para, em Editar e em Adicionar.
- [ ] **5.** Selo **Seu** nos três calendários e no painel; "30 de 60 min" com a barra nos blocos pela metade. Ajustar ciclo com ordem ligada avisa: "A ordem que você guardou será refeita." Refazer cronograma avisa que os blocos com o selo ficam.
- [ ] **6.** Faixa da passada única no Cronograma: "N blocos foram concluídos com estudos que você já tinha feito." e **Entendi** (`baixaRetroativaVista`).
- [ ] **7.** Conferir com a prévia, nos dois temas, no computador, tablet e celular. `pnpm typecheck`. **8.** Commit: `Cronograma livre: telas`.

### Tarefa 8: alinhamento

**Arquivos:** `apoio-fumaca.mjs`, `fumaca-web.mjs`, `fumaca-toque.mjs`, `ui.tsx`, `mover-para.tsx` e as telas que a conferência apontar.

**Produz:** `conferirAlinhamento(page, nome): Promise<string[]>` em `apoio-fumaca.mjs`. Em `main` e em cada `[role=dialog]`, entre `button`, `select` e `input` de texto visíveis que são filhos diretos do mesmo contêiner flexível em linha e se cruzam na vertical: altura e centro iguais, com folga de 1 px. Para todo botão com texto: uma linha só e nada além da borda. Exceção só com `data-altura-livre`, e cada uma justificada em comentário.

- [ ] **1.** Escrever a conferência e chamá-la em cada captura das duas fumaças. Rodar por partes e guardar a lista de falhas: ela é o roteiro desta tarefa. Tem de acusar Arena › Cards e o painel do bloco (rodando sobre o commit anterior à Tarefa 7, para provar que ela enxerga).
- [ ] **2.** Medidas comuns: `Botao` md com 38 px e sm com 32; `Segmentado` com 38 por fora; `campoBase` com 38 e um `campoCompacto` com 32; botões só de ícone, 38 ou 32. `toque:` continua com 44.
- [ ] **3.** As cinco telas da tabela 5.2 do desenho, como na prévia.
- [ ] **4.** As demais da lista, tela por tela, até a conferência zerar nos três formatos. Margem do conteúdo igual em todas.
- [ ] **5.** Olhar as capturas antes e depois de cada tela mexida, nos dois temas. **6.** Commit: `Alinhamento: duas alturas, telas revisadas e conferência na fumaça`.

## Parte C: fecho

### Tarefa 9: textos, fumaça e conferência final

- [ ] **1.** SPEC: 4.3, 4.4, 6.4, 6.5, 6.15, 6.16, 6.17, a nova 6.38, 7 e 8, com os EX-255 a EX-271. `docs/decisoes.md`: as seis decisões deste plano. Ajuda: editar a volta, adicionar estudo, baixa e "Não era esse". `apps/web/novidades.json`: 1.15.0.
- [ ] **2.** Fumaça: parte nova `livre: ['planejamento']` na web e no toque. Paradas: editar a volta e recarregar a página; adicionar e refazer; trocar a matéria; trava com confirmação; cronômetro conclui o bloco; "Não era esse". As chamadas de `tempoRegistrar` que já existem nos scripts agora dão baixa: ajuste a expectativa onde mudar, nunca a regra.
- [ ] **3.** Revisão independente do ramo inteiro por um revisor novo, com o desenho e o "Foco da revisão" em mãos. Corrigir o que for real.
- [ ] **4.** Sobre o código final: `pnpm test`, `pnpm typecheck` e as duas fumaças completas, uma de cada vez (usam as mesmas portas). Se uma falhar: corrigir, repetir a parte e depois a completa.
- [ ] **5.** Commit e parar. Push, PR e `pnpm publicar:web` só quando o usuário pedir. As regras do Firestore não mudam.

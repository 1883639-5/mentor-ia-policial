# Situação do assunto e edição dos assuntos: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pessoa marca cada assunto como Não iniciado, Iniciado ou Finalizado, e acrescenta, exclui e restaura assuntos de uma matéria do edital (web 1.17.0, SPEC 6.40).

**Architecture:** A situação é uma regra pura no `core-engine` (registros + marca da pessoa). `topics` ganha quatro colunas, que o recarregar do edital preserva. `progressoEdital` entrega a situação e os excluídos; o Mentor lê a marca em `topicosParaMeta`. A tela Edital segue a prévia aprovada.

**Tech Stack:** TypeScript, Vitest, `node:sqlite` + Drizzle (SQLite WASM na web), React + Tailwind v4, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-assuntos-do-edital-design.md`. **Visual:** `docs/design/previas/assuntos-do-edital/index.html` (o JavaScript no fim do arquivo tem as classes exatas em `linha()`, `materia()`, `pe()` e `edital()`).

## Global Constraints

- Só a web. App do Windows congelado: nada muda em `apps/desktop/src/main` nem `src/preload`.
- Regra da Seção 6 é teste primeiro; os `EX-xx` viram testes com o mesmo nome.
- `core-engine` sem I/O e sem `Date.now()`; instantes em UTC ISO 8601; dia de estudo em `America/Sao_Paulo`.
- Interface em português do Brasil; cores só pelos tokens de `estilos.css`; os dois temas e as duas cores; contraste 4,5:1.
- Celular e tablet só por `celular:`, `toque:` ou `useFormato()`; alvos de 44 px no toque.
- Situações: `'nao_iniciado' | 'iniciado' | 'finalizado'`, nesta ordem de avanço.
- Finalizado vale os 40% do estudo; bateria 40% e revisão 20% continuam medidas.
- Commits locais no ramo `assuntos-do-edital`. Sem push, PR ou publicação sem pedido do usuário.
- Este worktree não tem `node_modules`: rodar `pnpm install` antes da Tarefa 1.

## Review Focus

1. Editar um registro antigo cujo assunto foi excluído: o assunto continua selecionado e não é apagado ao salvar (Tarefa 5).
2. Acrescentar o nome de um assunto excluído: restaura o antigo, sem duplicar (Tarefa 3).
3. Estudo feito depois da marca no mesmo dia conta; concluído antes da marca não desfaz a marca (Tarefa 1).
4. Reabrir o app recarrega o edital: acrescentados, excluídos e marcas ficam (Tarefa 3).
5. Excluir um pré-requisito não trava o assunto seguinte (Tarefa 4).

---

### Task 1: Regra da situação (core-engine)

**Files:**
- Create: `packages/core-engine/src/situacao.ts`, `packages/core-engine/test/situacao.test.ts`
- Modify: `packages/core-engine/src/index.ts`

**Interfaces — Produces:**

```ts
export const SITUACOES = ['nao_iniciado', 'iniciado', 'finalizado'] as const
export type Situacao = (typeof SITUACOES)[number]
export type MarcaSituacao = { situacao: Situacao; em: string }
/** `teorias`: instantes de Teoria ou Mapeamento concluídos; `registros`: de qualquer estudo no assunto */
export type EvidenciaAssunto = { teorias: string[]; registros: string[] }
export type SituacaoAssunto = { situacao: Situacao; automatica: Situacao; marcada: boolean; vistoEm: string | null }
export function situacaoDoAssunto(ev: EvidenciaAssunto, marca: MarcaSituacao | null): SituacaoAssunto
/** o que gravar quando a pessoa escolhe; null = limpa a marca */
export function marcaAoEscolher(ev: EvidenciaAssunto, escolhida: Situacao, agora: string): MarcaSituacao | null
/** as opções de uma lista de assuntos; o atual excluído entra com " (excluído)" */
export function assuntosParaEscolher(ativos: { id: string; titulo: string }[], excluidos: { id: string; titulo: string }[], atualId: string | null): { id: string; titulo: string }[]
```

- [ ] **Step 1: Escrever o teste**

```ts
const nada = { teorias: [], registros: [] }
const T1 = '2026-12-10T13:00:00.000Z', M = '2026-12-12T13:00:00.000Z', T2 = '2026-12-12T15:00:00.000Z'
const estudado = { teorias: [T1], registros: [T1] }

it('EX-298 sem registro → Não iniciado', () => expect(situacaoDoAssunto(nada, null)).toEqual({ situacao: 'nao_iniciado', automatica: 'nao_iniciado', marcada: false, vistoEm: null }))
it('EX-299 só questões → Iniciado', () => expect(situacaoDoAssunto({ teorias: [], registros: [T1] }, null).situacao).toBe('iniciado'))
it('EX-300 teoria concluída → Finalizado, vista no dia dela', () => expect(situacaoDoAssunto(estudado, null)).toMatchObject({ situacao: 'finalizado', vistoEm: T1 }))
it('EX-301 marcado Finalizado sem registro: visto na marca', () => expect(situacaoDoAssunto(nada, { situacao: 'finalizado', em: M })).toEqual({ situacao: 'finalizado', automatica: 'nao_iniciado', marcada: true, vistoEm: M }))
it('EX-302 marcado Não iniciado depois da teoria: a teoria antiga não conta', () => expect(situacaoDoAssunto(estudado, { situacao: 'nao_iniciado', em: M })).toMatchObject({ situacao: 'nao_iniciado', automatica: 'finalizado', marcada: true, vistoEm: null }))
it('EX-303 marcado Iniciado e teoria concluída depois → Finalizado', () => expect(situacaoDoAssunto({ teorias: [T2], registros: [T2] }, { situacao: 'iniciado', em: M })).toMatchObject({ situacao: 'finalizado', marcada: false, vistoEm: T2 }))
it('estudo depois da marca no mesmo dia conta', () => expect(situacaoDoAssunto({ teorias: [], registros: [T2] }, { situacao: 'nao_iniciado', em: M }).situacao).toBe('iniciado'))
it('marcado Finalizado com teoria antiga guarda o dia antigo', () => expect(situacaoDoAssunto(estudado, { situacao: 'finalizado', em: M }).vistoEm).toBe(T1))
it('escolher o valor automático limpa a marca', () => {
  expect(marcaAoEscolher(estudado, 'finalizado', M)).toBeNull()
  expect(marcaAoEscolher(estudado, 'iniciado', M)).toEqual({ situacao: 'iniciado', em: M })
})
it('o assunto excluído só aparece quando é o atual', () => {
  const a = [{ id: '1', titulo: 'A' }], x = [{ id: '2', titulo: 'B' }]
  expect(assuntosParaEscolher(a, x, null)).toEqual(a)
  expect(assuntosParaEscolher(a, x, '2')).toEqual([...a, { id: '2', titulo: 'B (excluído)' }])
})
```

- [ ] **Step 2:** `pnpm --filter @pf/core-engine test situacao` → falha (módulo não existe).
- [ ] **Step 3:** Implementar. A situação é a maior entre a marca e o automático calculado só com o que é posterior a `marca.em`. `vistoEm` (só em Finalizado): a última teoria que conta (todas, sem marca ou com marca Finalizado; senão só as posteriores), ou `marca.em`. `marcada`: a marca define o resultado e ele difere do automático.
- [ ] **Step 4:** Mesmo comando → passa.
- [ ] **Step 5:** Commit `Assuntos do edital: regra da situação`.

### Task 2: Colunas, situação gravada e progresso

**Files:**
- Modify: `packages/database/src/schema.ts` (tabela `topics`), `src/dominio.ts` (`progressoEdital`), `src/index.ts`
- Create: `packages/database/src/assuntos.ts`, `packages/database/test/assuntos.test.ts`, `migrations/0023_*.sql` (gerada)

**Interfaces:**
- Consumes: `situacaoDoAssunto`, `marcaAoEscolher`, `EvidenciaAssunto`, `Situacao`.
- Produces:

```ts
// colunas: situacaoUsuario 'situacao_usuario' (enum SITUACOES), situacaoEm 'situacao_em', daPessoa 'da_pessoa' (boolean, false), excluidoEm 'excluido_em'
export function evidenciasDosAssuntos(b: Banco): Map<string, EvidenciaAssunto>
export function definirSituacao(b: Banco, topicoId: string, situacao: Situacao, agora: string): Promise<void>
// TopicoEdital ganha: situacao, situacaoAutomatica: Situacao; situacaoMarcada, daPessoa: boolean
// DisciplinaEdital ganha: excluidos: { id: string; titulo: string; daPessoa: boolean }[]
```

- `teorias`: `meta_items` `status='concluido' and parcial=0 and kind='activity' and activity_type in ('teoria','mapeamento')` → `completed_at`. `registros`: essas, mais `completed_at` de qualquer bloco concluído e `started_at` de `study_sessions` do assunto.

- [ ] **Step 1: Teste** (montagem como em `test/extras.test.ts`: `edital-teste.json` + assuntos `cont-1`, `cont-2`). Criar no teste `concluirTeoria(topicoId, em)`, que insere em `meta_items` um bloco `activity`/`teoria`/`concluido`, `topico(id)` e `materia(id)`, que leem de `progressoEdital`.

```ts
it('EX-301 Finalizado marcado: 40% e a marca Estudo', async () => {
  await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
  expect(await topico('cont-1')).toMatchObject({ situacao: 'finalizado', situacaoAutomatica: 'nao_iniciado', situacaoMarcada: true, estudo: true, pct: 0.4 })
})
it('EX-302 Não iniciado depois da teoria: 0%', async () => {
  concluirTeoria('cont-1', '2026-12-10T13:00:00.000Z')
  await definirSituacao(b, 'cont-1', 'nao_iniciado', AGORA)
  expect(await topico('cont-1')).toMatchObject({ situacao: 'nao_iniciado', estudo: false, pct: 0 })
})
it('escolher o automático apaga a marca gravada', async () => {
  await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
  await definirSituacao(b, 'cont-1', 'nao_iniciado', AGORA)
  expect(b.raw.prepare("select situacao_usuario as s, situacao_em as em from topics where id = 'cont-1'").get()).toEqual({ s: null, em: null })
})
it('assunto que não existe', async () => expect(definirSituacao(b, 'x', 'iniciado', AGORA)).rejects.toThrow('Tópico não encontrado.'))
```

- [ ] **Step 2:** `pnpm --filter @pf/database test assuntos` → falha.
- [ ] **Step 3:** Colunas no esquema; `pnpm --filter @pf/database migracao:gerar` (sai `0023_*`). Em `progressoEdital`, `estudo = situacao === 'finalizado'`; assuntos com `excluido_em` saem de `topicos` (e da média) e entram em `excluidos`.
- [ ] **Step 4:** `pnpm --filter @pf/database test` → todos passam, inclusive o EX-15.
- [ ] **Step 5:** Commit `Assuntos do edital: colunas e situação`.

### Task 3: Acrescentar, excluir e restaurar

**Files:**
- Modify: `packages/database/src/extras.ts` (`acrescentarAssuntos`, `excluirAssunto`, `inserirAssuntos`), `src/assuntos.ts`, `src/seed.ts`; `packages/servicos/src/tratadores.ts` (passar `agora()` a `excluirAssunto`)
- Test: `test/assuntos.test.ts`; ajustar `test/extras.test.ts` (linhas 189 e 191 deixam de esperar recusa para assunto do edital; `excluirAssunto` ganha o 3º parâmetro)

**Interfaces — Produces:**

```ts
export function acrescentarAssuntos(b, disciplinaId, linhas, agora): Promise<{ entraram: number; repetidos: number }>  // agora aceita matéria do edital
export function excluirAssunto(b, topicoId, agora: string): Promise<{ guardado: boolean }>
export function restaurarAssunto(b, topicoId): Promise<void>
```

- Matéria extra: como hoje (sem registro apaga; com registro recusa com `ASSUNTO_COM_REGISTRO`; devolve `{ guardado: false }`). `renomearAssunto` continua só de extra.
- Matéria do edital: acrescentado grava `da_pessoa = 1`. Excluir: acrescentado sem registro (`comRegistro`) → `apagarAssunto`, `{ guardado: false }`; qualquer outro → `excluido_em = agora`, `{ guardado: true }`.
- Ao guardar: apagar os blocos pendentes ou adiados com `revisao_marcada = 1` e sem nada feito; nos demais pendentes ou adiados, `topic_id = null`. Concluídos não mudam.
- O limite de `LIMITES_EXTRAS.assuntos` conta só os ativos. Título igual ao de um excluído restaura o excluído e conta em `entraram`.
- `semear`: o filtro `fora` ganha `and da_pessoa = 0`.

- [ ] **Step 1: Testes**

```ts
it('EX-304 acrescentado no edital entra no fim, marcado como da pessoa', async () => {
  expect(await acrescentarAssuntos(b, CONT, ['Juros'], AGORA)).toEqual({ entraram: 1, repetidos: 0 })
  expect((await materia(CONT)).topicos.at(-1)).toMatchObject({ titulo: 'Juros', daPessoa: true })
})
it('EX-305 excluir do edital guarda; restaurar traz de volta', async () => {
  expect(await excluirAssunto(b, 'cont-1', AGORA)).toEqual({ guardado: true })
  expect((await materia(CONT)).topicos.map((t) => t.id)).toEqual(['cont-2'])
  expect((await materia(CONT)).excluidos).toEqual([{ id: 'cont-1', titulo: 'Escrituração', daPessoa: false }])
  await restaurarAssunto(b, 'cont-1')
  expect((await materia(CONT)).topicos.map((t) => t.id)).toEqual(['cont-1', 'cont-2'])
})
it('EX-306 acrescentado sem registro é apagado de vez', /* acrescentar 'Juros', excluir → { guardado: false }, excluidos vazio, 0 linhas em topics com o título */)
it('EX-307 título de um excluído restaura o antigo', /* excluir cont-1; acrescentar 'escrituração' → entraram 1; topicos tem cont-1; 2 linhas na matéria */)
it('EX-308 reabrir não apaga o acrescentado, não devolve o excluído, nem perde a marca', /* acrescentar, excluir cont-1, definirSituacao cont-2; aplicarSeed(b, EDITAL) de novo; conferir os três */)
it('EX-309 pendentes perdem o assunto; a revisão marcada sai', /* inserir um bloco pendente de teoria e um revisao_marcada de cont-1; excluir; o primeiro fica com topic_id null, o segundo não existe */)
```

- [ ] **Step 2:** `pnpm --filter @pf/database test assuntos` → falha.
- [ ] **Step 3:** Implementar pelas regras acima. `exigirExtra` continua em renomear e nas operações de matéria.
- [ ] **Step 4:** `pnpm --filter @pf/database test` → passa.
- [ ] **Step 5:** Commit `Assuntos do edital: acrescentar, excluir e restaurar`.

### Task 4: A fila do Mentor

**Files:**
- Modify: `packages/database/src/motor.ts` (`topicosParaMeta`), `src/assuntos.ts` (`definirSituacao`), `src/planejamento.ts` (contagem de `assuntos` e `alternarDe` do Ciclo), `src/mentoria.ts` (`topicosNovos`), `src/baralho.ts` (lista de `sugerirLigacoes`)
- Test: `test/assuntos.test.ts`

**Interfaces — Consumes:** `evidenciasDosAssuntos`, `situacaoDoAssunto`.

- `topicosParaMeta`: ignora excluídos e tira dos `prereqs` o que não está na lista. Sem marca, nada muda (Lei seca segue valendo como vista). Com marca: `teoriaConcluidaEm` = dia de estudo de `vistoEm` se Finalizado, senão `null`; uma Lei seca anterior à marca não conta.
- `definirSituacao` que resulta em Finalizado: nos blocos do Mentor desse assunto, pendentes, `da_pessoa = 0`, sem nada feito, `volta is null`, sem `origem_item_id`, `revisao_marcada = 0`, com `activity_type` teoria, mapeamento ou lei_seca → `topic_id = null`.
- Ciclo: passar `alternarDe` também quando a matéria não tem assunto ativo e tem excluído.
- Contagens e sugestões (`assuntos`, `topicosNovos`, `sugerirLigacoes`) ignoram excluídos; `topicosNovos` ignora também marcados Finalizado. As consultas que só buscam o título (`select id, titulo from topics`) não mudam.

- [ ] **Step 1: Testes**

```ts
const meta = async (id: string) => (await topicosParaMeta(b, await parametrosDe(b))).find((t) => t.id === id)

it('EX-310 Finalizado marcado conta como visto no dia da marca', async () => {
  await definirSituacao(b, 'cont-1', 'finalizado', AGORA)
  expect(await meta('cont-1')).toMatchObject({ teoriaConcluidaEm: HOJE })
})
it('EX-311 Não iniciado depois da teoria volta à fila', /* concluirTeoria; marcar nao_iniciado; teoriaConcluidaEm null */)
it('EX-312 excluído sai da fila e não trava o dependente', /* inserir topic_prereqs (cont-2 depende de cont-1); excluir cont-1; meta('cont-1') undefined; meta('cont-2').prereqs [] */)
it('EX-313 o bloco de teoria já programado fica, sem o assunto', /* pendente de teoria com topic cont-1 e um da_pessoa = 1; marcar finalizado; o primeiro topic_id null, o segundo mantém */)
it('EX-314 Ciclo: matéria com todos excluídos alterna teoria e questões', /* plano em ciclo com CONT; excluir os dois; lerCiclo tem sessões de CONT com os dois tipos e topicoId null */)
```

- [ ] **Step 2:** `pnpm --filter @pf/database test assuntos` → falha.
- [ ] **Step 3:** Implementar pelas regras acima.
- [ ] **Step 4:** `pnpm test` → passa.
- [ ] **Step 5:** Commit `Assuntos do edital: a fila do Mentor`.

### Task 5: Canais e listas de escolha

**Files:**
- Modify: `packages/servicos/src/canais.ts`, `src/tratadores.ts`; `apps/web/src/ponte.ts`
- Modify: `apps/desktop/src/renderer/src/telas/Historico.tsx`, `telas/CadernoErros.tsx`, `componentes/painel-bloco.tsx`
- Test: `packages/servicos/test/extras.test.ts`

**Interfaces — Produces:**

```ts
situacaoDefinir: 'edital:situacao'            // (topicoId: string, situacao: Situacao) => null
assuntoRestaurar: 'edital:assunto-restaurar'  // (topicoId: string) => null
assuntoExcluir                                // passa a devolver { guardado: boolean }
Recursos.assuntos?: boolean                   // true só em apps/web/src/ponte.ts
```

- [ ] **Step 1: Teste** em `servicos/test/extras.test.ts`: `situacaoDefinir` muda `editalProgresso`; situação inválida (`'x'`) é recusada; `assuntoExcluir` de assunto do edital devolve `{ guardado: true }` e `assuntoRestaurar` o traz de volta.
- [ ] **Step 2:** `pnpm --filter @pf/servicos test extras` → falha.
- [ ] **Step 3:** Registrar os canais com zod (`z.enum(SITUACOES)`), chamando `motor.mudou()` depois.
- [ ] **Step 4:** Nas três telas que editam um registro que já tem assunto, montar as opções com `assuntosParaEscolher(d.topicos, d.excluidos, atualId)`. Conferir `componentes/baralho/topicos.tsx`: um assunto ligado que foi excluído não aparece e não quebra a tela.
- [ ] **Step 5:** `pnpm test` e `pnpm typecheck` → passam. Commit `Assuntos do edital: canais e listas`.

### Task 6: Tela Edital

**Files:**
- Modify: `apps/desktop/src/renderer/src/componentes/linhas-do-edital.tsx`, `telas/Edital.tsx`, `componentes/extras/materias-extras.tsx`
- Create: `apps/desktop/src/renderer/src/componentes/assuntos-da-materia.tsx` (o pé da matéria do edital: adicionar e excluídos)

Seguir a prévia aprovada. Decisões além dela:
- Situação, pé da matéria e lixeira do edital só com `recursos().assuntos`.
- Os botões de ícone mantêm os nomes de hoje: "Bizu do tópico {título}", "Renomear {título}", "Excluir {título}".
- A linha de notas mostra, nesta ordem: "Acrescentado por você"; "Você marcou · pelo app: {situação em minúsculas}"; a origem da incidência de `origemIncidencia` quando há dossiê ou ajuste (sem "sem dado").
- Marcar chama `situacaoDefinir` e lê a lista de novo; escolher o que já está marcado não chama nada.
- Aviso ao excluir: guardado, "“{título}” saiu da matéria. Para trazer de volta, abra os excluídos no pé dela."; apagado, "“{título}” foi apagado."
- Filtros: Todos, Não iniciados, Iniciados, Finalizados, Mais cobrados ("Não vistos" sai); a faixa e as contagens só do edital, sem extras.
- Depois de excluir, o foco vai para o assunto vizinho, como já faz `materias-extras.tsx`.

- [ ] **Step 1:** `LinhaAssunto` e o cabeçalho de colunas, com `SeletorSituacao` (mesmo padrão de `SeletorIncidencia`) e `CabecalhoMateria` com "{n} de {total} finalizados".
- [ ] **Step 2:** `Edital.tsx`: parágrafo de explicação da prévia, faixa, filtros e o pé da matéria (textarea, "Adicionar assuntos", "{n} excluídos", Restaurar).
- [ ] **Step 3:** `materias-extras.tsx`: mesmas colunas; Renomear e Excluir como ícones.
- [ ] **Step 4:** `pnpm typecheck` e `pnpm test` → passam. Abrir com `pnpm dev:web` e comparar com a prévia: computador e celular, claro e escuro.
- [ ] **Step 5:** Commit `Assuntos do edital: tela`.

### Task 7: SPEC, Ajuda, novidades e fumaça

**Files:**
- Modify: `SPEC.md` (nova 6.40 depois da 6.39, com EX-298 a EX-314; nota em 6.10 e 6.33), `docs/decisoes.md`, `apps/desktop/src/renderer/src/ajuda/artigos.ts` (artigo "Edital, incidência e Histórico" e "Assuntos" das extras), `apps/web/novidades.json` (1.17.0, 2026-12-29), `apps/web/scripts/fumaca-web.mjs`, `fumaca-toque.mjs`

- [ ] **Step 1:** SPEC, Ajuda e decisões, a partir do desenho.
- [ ] **Step 2:** Novidades 1.17.0: "Marque cada assunto do edital como Não iniciado, Iniciado ou Finalizado; o Mentor para de dar teoria do que está finalizado." e "Acrescente, exclua e restaure assuntos de uma matéria do edital."
- [ ] **Step 3:** Parada nova `assuntos: ['comeco']` nas duas fumaças: na web, marcar Finalizado e ver 40%, excluir, restaurar, acrescentar e usar o filtro Finalizados; no toque, marcar e excluir, com `cobrarAlinhamento`. Ajustar paradas que procurem "Não vistos" ou os botões de texto das extras.
- [ ] **Step 4:** `$env:PARTES='assuntos,extras'; pnpm --filter @pf/web fumaca` e o mesmo com `fumaca:toque`; depois `Remove-Item Env:PARTES`.
- [ ] **Step 5:** `pnpm test`, `pnpm typecheck`, `pnpm --filter @pf/web fumaca` e `pnpm --filter @pf/web fumaca:toque` completas → passam. Commit `Assuntos do edital: SPEC, Ajuda, novidades e fumaça`.

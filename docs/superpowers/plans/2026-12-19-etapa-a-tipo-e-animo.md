# Etapa A — Tipo de estudo e palavra do Coruja — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Todo tempo de estudo ganha um tipo, os Painéis mostram o tempo por tipo e o cronômetro mostra uma frase ou versículo do Coruja.

**Architecture:** Coluna nova `study_sessions.tipo` gravada por quem cria a sessão; a soma por tipo e o banco de frases são funções puras no `core-engine`. O reforço lançado à mão ou pelo cronômetro usa o registro de card que já existe (`blocoRegistrar`, 6.15).

**Tech Stack:** TypeScript, `node:sqlite` + Drizzle, Electron, React, Tailwind v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-cronograma-calendario-design.md`, seções 6, 9 e 11. Leia também `CLAUDE.md` e SPEC 4.3, 4.9, 6.15.

## Global Constraints

- Regra de negócio: teste primeiro. `core-engine` sem I/O, sem `Date.now()` e sem `Math.random()`.
- Instantes em UTC; dia de estudo em `America/Sao_Paulo`. A semana ainda começa na segunda (muda na etapa B).
- Interface em português do Brasil, números com vírgula. Cores só pelos tokens de `estilos.css`, claro e escuro, contraste ≥ 4,5:1, sem verde; vermelho (`al`) marca reforço.
- **Tarefas 4, 5, 6 (parte visual) e 8 só começam com a prévia `docs/design/previas/tipo-e-animo/index.html` aprovada** (SPEC 12.2).
- Versículos: Bíblia Livre (eBible `porbr2018`, CC BY 3.0 Brasil), copiados da fonte; nunca escritos de memória.
- Trabalhe no ramo `etapa-a-tipo-e-animo`. Commit ao fim de cada tarefa; sem push e sem `pnpm lancar` sem pedido do usuário.

## Review Focus

1. Cronômetro salvo antes da atualização (sem `tipo` no `localStorage`): o tipo sai da caixa de bateria, nunca inverte o que a pessoa tinha marcado (Tarefa 5).
2. Reforço que expira entre a escolha e o salvar: mensagem clara e o tempo não se perde (Tarefas 2 e 5).
3. Trocar de matéria com um reforço escolhido, no cronômetro ou na tela de bateria: nunca abate reforço de outra matéria (Tarefa 5).
4. Sessão antiga ligada a card que já não existe, ou backup antigo restaurado: a migração classifica sem falhar (Tarefa 2).
5. O cronômetro redesenha a cada 250 ms: a frase não pode trocar sozinha (Tarefa 8).

## Arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/tipo-sessao.ts` (novo) | tipos de sessão, nomes e soma do tempo por tipo |
| `packages/core-engine/src/animo.ts` (novo) | frases, versículos e sorteio |
| `packages/database/src/{schema,repositorios,planejamento,paineis,seed,perfis}.ts`, `migrations/0012_*` | coluna, gravação, consultas e preferência |
| `apps/desktop/src/shared/canais.ts`, `src/main/ipc.ts` | contrato |
| `apps/desktop/src/renderer/src/componentes/{seletor-tipo,palavra-do-coruja}.tsx` (novos) | telas novas |
| `apps/desktop/src/renderer/src/cronometro.ts` (novo) | decisões puras do cronômetro |

---

### Task 1: Tipos de sessão e soma por tipo (core)

**Files:** Create `packages/core-engine/src/tipo-sessao.ts`, `packages/core-engine/test/tipo-sessao.test.ts`; Modify `packages/core-engine/src/index.ts`.

**Interfaces — Produces:**

```ts
export const TIPOS_SESSAO = [...TIPOS_ATIVIDADE, 'reforco'] as const
export type TipoSessao = (typeof TIPOS_SESSAO)[number]
export const TIPOS_MANUAIS: TipoSessao[]      // teoria, mapeamento, lei_seca, revisao, teste, livre, reforco
export const TIPOS_CRONOMETRO: TipoSessao[]   // questoes + TIPOS_MANUAIS
export type LinhaTipo = TipoSessao | 'simulado' | 'arena' | 'sem_tipo'
export const NOMES_LINHA: Record<LinhaTipo, string>   // NOMES_ATIVIDADE + 'Reforço', 'Simulado', 'Arena', 'Sem tipo'
export type SessaoTipada = { source: string; tipo: TipoSessao | null; temPlacar: boolean }
export function linhaDoTipo(s: SessaoTipada): LinhaTipo
export function tempoPorTipo(s: (SessaoTipada & { minutos: number })[]): { linha: LinhaTipo; nome: string; minutos: number; pct: number }[]
```

`linhaDoTipo`, nesta ordem: `source` simulado ou arena → a própria linha; `tipo` preenchido → ele; `temPlacar` → `questoes`; senão `sem_tipo`.

- [ ] **Step 1:** Testes que falham:

```ts
it('soma por linha, do maior para o menor, com percentual inteiro', () => {
  const s = (tipo, minutos, extra = {}) => ({ source: 'manual', tipo, temPlacar: false, minutos, ...extra })
  expect(tempoPorTipo([s('teoria', 40), s('teoria', 20), s(null, 30, { temPlacar: true }), s(null, 20, { source: 'arena' }), s(null, 10)])
    .map((l) => [l.linha, l.minutos, l.pct]))
    .toEqual([['teoria', 60, 50], ['questoes', 30, 25], ['arena', 20, 17], ['sem_tipo', 10, 8]])
})
it('sem tempo não há linhas', () => {
  expect(tempoPorTipo([])).toEqual([])
  expect(tempoPorTipo([{ source: 'simulado', tipo: null, temPlacar: true, minutos: 0 }])).toEqual([])
})
it('simulado e arena não viram Questões', () => {
  expect(linhaDoTipo({ source: 'simulado', tipo: null, temPlacar: true })).toBe('simulado')
})
```

- [ ] **Step 2:** `pnpm --filter @pf/core-engine test` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar e exportar no `index.ts`.
- [ ] **Step 4:** Mesmo comando → PASS. Commit.

### Task 2: Coluna `tipo`, migração e gravação

**Files:** Modify `packages/database/src/{schema,repositorios,planejamento}.ts`; Create `migrations/0012_*.sql` (`pnpm --filter @pf/database migracao:gerar`); Test `packages/database/test/tipo-sessao.test.ts` (montagem do banco como em `motor.test.ts`).

**Interfaces — Consumes:** `TipoSessao`, `TIPOS_SESSAO`. **Produces:** `study_sessions.tipo` (texto, pode ser nulo); `registrarTempo(..., { tipo?: TipoSessao })`; `EntradaBateria.tipo?: TipoSessao`.

Regras de gravação:
- `registrarTempo`: grava `e.tipo ?? null`.
- `registrarBateria`: `e.tipo ?? 'questoes'`. Simulado e Arena ficam nulos.
- `registrarBloco`: card de reforço → `'reforco'`; senão `e.tipo ?? card.activity_type ?? null`. Vale ao criar a sessão e ao ligar uma existente (`sessaoId`), no cronograma e no ciclo; nulo não apaga o tipo que a sessão já tem.
- `registrarBloco` em reforço ignora `e.topicoId` e `e.disciplinaId`; reforço `expirado` lança `Este reforço já expirou.`

A migração termina com o preenchimento das sessões antigas:

```sql
--> statement-breakpoint
UPDATE study_sessions SET tipo = (SELECT CASE WHEN m.kind = 'reinforcement' THEN 'reforco' ELSE m.activity_type END FROM meta_items m WHERE m.id = study_sessions.meta_item_id) WHERE meta_item_id IS NOT NULL AND source NOT IN ('simulado', 'arena');
--> statement-breakpoint
UPDATE study_sessions SET tipo = 'questoes' WHERE tipo IS NULL AND correct IS NOT NULL AND source NOT IN ('simulado', 'arena');
```

- [ ] **Step 1:** Testes, um `it` por linha:
  - `registrarTempo` com `lei_seca` grava `lei_seca`;
  - bateria sem tipo grava `questoes`; com `teste` grava `teste`;
  - card Teoria → `teoria`; card de reforço → `reforco`; aprofundamento registrado com `revisao` → `revisao`; bateria ligada a card Teste → `teste`;
  - reforço de 30 com 20 registrados e outro `topicoId` → pendente, `concluido_min = 20`, assunto do card igual ao de antes;
  - reforço expirado → `toThrow(/já expirou/)` e nenhuma sessão nova;
  - preenchimento (rode os dois `UPDATE` do arquivo da migração sobre linhas com `tipo` nulo): card de reforço → `reforco`; `meta_item_id` órfão com placar → `questoes`; órfão sem placar → nulo; Arena → nulo.
- [ ] **Step 2:** `pnpm --filter @pf/database test tipo-sessao` → FAIL.
- [ ] **Step 3:** Esquema, `migracao:gerar`, acrescentar o preenchimento, gravação.
- [ ] **Step 4:** `pnpm --filter @pf/database test` → PASS, incluindo os testes antigos. Commit.

### Task 3: Consultas e contrato

**Files:** Modify `packages/database/src/{repositorios,planejamento,paineis}.ts`, `apps/desktop/src/shared/canais.ts`, `apps/desktop/src/main/ipc.ts`; Test `packages/database/test/tipo-sessao.test.ts`.

**Interfaces — Produces:**

```ts
type ReforcoAberto = { itemId: string; disciplinaId: string; topico: string | null; nivel: NivelReforco; faltaMin: number; expiraEm: string }
listarReforcosAbertos(b: Banco, agora: string): Promise<ReforcoAberto[]>        // pendente ou adiado, não vencido, por prazo
type PeriodoTipos = 'semana' | 'mes' | 'tudo'
painelTipos(b: Banco, periodo: PeriodoTipos, agora: string): Promise<{ periodo: PeriodoTipos; totalMin: number; linhas: ReturnType<typeof tempoPorTipo> }>
SessaoListada.tipo: TipoSessao | null
```

Canais: `reforcosAbertos: 'reforcos:abertos'`, `painelTipos: 'paineis:tipos'`. Os esquemas zod `tempo` e `bateria` aceitam `tipo: z.enum(TIPOS_SESSAO).optional()`; `tiposPeriodo: z.enum(['semana','mes','tudo'])`.

- [ ] **Step 1:** Testes: um reforço concluído e um vencido não aparecem, e `faltaMin` de um reforço de 30 com 20 feitos é 10; uma sessão do mês passado fica fora de `mes` e dentro de `tudo`; `semana` começa na segunda (`inicioDaSemana`); `listarSessoesDoDia` devolve o `tipo`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar consultas, canais e handlers. **Step 4:** `pnpm test && pnpm typecheck` → PASS. Commit.

### Task 4: Tipo no lançamento manual

**Files:** Create `renderer/src/componentes/seletor-tipo.tsx`; Modify `componentes/estudo-manual.tsx`.

**Interfaces — Produces:** `SeletorTipo({ tipos, valor, onChange, desligados }: { tipos: TipoSessao[]; valor: TipoSessao; onChange(t: TipoSessao): void; desligados?: TipoSessao[] })` — grupo de opções com rótulo "Tipo de estudo", navegável por teclado; a opção Reforço usa os tokens `al`.

- Padrão `teoria`.
- Sem reforço aberto na matéria, Reforço fica desligado, com o texto "Sem reforço aberto nesta matéria". Trocar de matéria volta o tipo a `teoria` se era reforço.
- Com Reforço, o campo Tópico vira "Qual reforço": `<assunto ou "Matéria toda"> · faltam N min · vence em <prazo>`, o primeiro já escolhido.
- Salvar reforço: `blocoRegistrar({ itemId, minutos, terminou: false, iniciadaEm, source: 'manual' })`. Demais: `tempoRegistrar` com `tipo`.

- [ ] **Step 1:** Implementar conforme a prévia aprovada.
- [ ] **Step 2:** `pnpm typecheck` → PASS; `pnpm dev`: lançar uma Lei Seca e um reforço, nos dois temas, e ver os dois em "Sessão de hoje". Commit.

### Task 5: Tipo no cronômetro e na bateria

**Files:** Create `renderer/src/cronometro.ts`, `apps/desktop/test/cronometro.test.ts`; Modify `renderer/src/{estado.tsx}`, `telas/{Foco,Bateria}.tsx`.

**Interfaces — Consumes:** `SeletorTipo`, `reforcosAbertos`, `blocoRegistrar`. **Produces:** `Cronometro.tipo: TipoSessao`, `Cronometro.reforcoId: string | null`, `PreBateria.tipo?: TipoSessao`, e em `cronometro.ts`:

```ts
tipoInicial(salvo: { tipo?: TipoSessao; abrirBateria: boolean }): TipoSessao   // salvo.tipo ?? (abrirBateria ? 'questoes' : 'teoria')
abreBateria(tipo: TipoSessao): boolean                                          // questoes ou teste
destino(c: { tipo: TipoSessao; reforcoId: string | null; abrirBateria: boolean }): 'bateria' | 'reforco' | 'tempo' | 'falta_reforco'
reforcoDaTela(pre: { disciplinaId: string; metaItemId?: string | null } | null, disciplinaId: string): string | null
```

- Padrão `questoes`. Escolher um tipo marca ou desmarca "Ao concluir, abrir o registro de bateria" (`abreBateria`); a pessoa ainda pode mudar a caixa, e o tipo escolhido é o gravado.
- Reforço mostra o mesmo campo "Qual reforço" da Tarefa 4. Trocar de matéria limpa `reforcoId`.
- `destino`: reforço sem `reforcoId` → `falta_reforco` (avisa e não zera); senão caixa marcada → `bateria` (leva `tipo` e `metaItemId: reforcoId`); senão reforço → `blocoRegistrar` com `source: 'cronometro'`; senão `tempoRegistrar` com `tipo`.
- Se salvar falhar (reforço expirou), o cronômetro mantém o tempo e o aviso mostra a mensagem.
- `Bateria.tsx` envia `tipo` e usa `reforcoDaTela` para `metaItemId`: trocou de matéria, não liga ao card.

- [ ] **Step 1:** Testes: `tipoInicial({ abrirBateria: false })` = `teoria`, com `true` = `questoes`, com `tipo: 'revisao'` = `revisao`; os quatro resultados de `destino`; `reforcoDaTela({ disciplinaId: 'a', metaItemId: 'm' }, 'b')` = `null` e com `'a'` = `'m'`.
- [ ] **Step 2:** `pnpm --filter @pf/desktop test` → FAIL.
- [ ] **Step 3:** Implementar `cronometro.ts`, depois as telas.
- [ ] **Step 4:** testes e `pnpm typecheck` → PASS. Commit.

### Task 6: Tempo por tipo e rótulo da sessão

**Files:** Modify `telas/Paineis.tsx` (aba Jornada), `renderer/src/sessoes.ts`; Test `apps/desktop/test/sessoes.test.ts`.

- Quadro "Tempo por tipo de estudo" com seletor Semana · Mês · Tudo (abre em Semana): por linha, nome, barra proporcional, horas e %. Vazio: "Nada registrado neste período."
- `registrosDoDia`: sem placar → `NOMES_LINHA[linha]` (`sem_tipo` continua "Cronômetro"); com placar → `"Bateria 8 C · 2 E · 0 B"` para questões e `"Teste 8 C · …"` / `"Reforço 8 C · …"` para os outros tipos.

- [ ] **Step 1:** Testes: sessão `lei_seca` → detalhe `Lei Seca`; tipo nulo sem placar → `Cronômetro`; placar 8/2/0 com `teste` → `Teste 8 C · 2 E · 0 B`; com `questoes` → `Bateria 8 C · 2 E · 0 B`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS e `pnpm typecheck`; conferir o quadro nos dois temas. Commit.

### Task 7: Banco de frases e versículos (core)

**Files:** Create `packages/core-engine/src/animo.ts`, `test/animo.test.ts`; Modify `index.ts`.

**Interfaces — Produces:**

```ts
export type Palavra = { texto: string; ref?: string }        // ref só nos versículos
export const FRASES: Palavra[]        // 24 ou mais, próprias, sem prometer aprovação
export const VERSICULOS: Palavra[]    // as referências abaixo
export function escolherPalavra(o: { versiculos: boolean; anterior: string | null; sorteio: number }): Palavra   // sorteio em [0, 1)
```

Com `versiculos: true`, o conjunto é `FRASES + VERSICULOS`; `anterior` (o texto) sai do conjunto.

Referências: Josué 1:9; Deuteronômio 31:6; Êxodo 20:12; Salmos 23:1, 27:14, 37:5, 46:1, 91:2, 121:1-2; Provérbios 3:5-6, 16:3; Eclesiastes 9:10; Isaías 40:31, 41:10; Jeremias 29:11; Mateus 7:7, 11:28, 22:37-39; Romanos 5:3-4, 12:12; 1 Coríntios 9:24, 16:13; Gálatas 6:9; Filipenses 4:13; Colossenses 3:23; 2 Timóteo 1:7; Hebreus 11:1; Tiago 1:5, 1:12.

Fonte: `https://ebible.org/porbr2018/<LIVRO><CAP>.htm` (ex.: `JOS01.htm`; nos Salmos, ache o nome do arquivo pelo índice). Leia com o navegador (`get_page_text`); o `web-fetch` corta citações.

- [ ] **Step 1:** Testes:

```ts
it('Josué 1:9 é o da Bíblia Livre', () => {
  expect(VERSICULOS.find((v) => v.ref === 'Josué 1:9')?.texto)
    .toBe('Olha que te mando que te esforces e sejas valente: não temas nem desmaies, porque o SENHOR teu Deus será contigo onde quer que fores.')
})
it('desligados, nunca sai versículo; nunca repete o anterior', () => {
  for (let k = 0; k < 100; k++) {
    const p = escolherPalavra({ versiculos: false, anterior: FRASES[0]!.texto, sorteio: k / 100 })
    expect(p.ref).toBeUndefined()
    expect(p.texto).not.toBe(FRASES[0]!.texto)
  }
})
it('as 29 referências, sem repetir', () => {
  expect(new Set(VERSICULOS.map((v) => v.ref)).size).toBe(29)
})
```

- [ ] **Step 2:** FAIL. **Step 3:** Copiar os versículos da fonte, um a um, e escrever as frases no tom do SPEC 4.14.
- [ ] **Step 4:** PASS. Reler cada versículo contra a página e anotar isso no commit.

### Task 8: Cartão do Coruja e preferência

**Files:** Create `componentes/palavra-do-coruja.tsx`; Modify `telas/{Foco,Configuracoes}.tsx`, `packages/database/src/{seed,perfis}.ts`, `apps/desktop/src/main/ipc.ts`.

- `CONFIG_PADRAO.versiculos = true`; esquema zod `config` com `versiculos: z.boolean()`; entra na lista de chaves da pessoa em `perfis.ts` (junto de `tema` e `avatar`), com teste em `perfis.test.ts`: desligado num concurso, continua desligado no outro.
- Cartão abaixo de "Sessão de hoje": `Mentor` (busto), texto e referência. Sorteia ao montar e quando muda o número de sessões do dia; nunca a cada tique do cronômetro. `anterior` é lembrado entre aberturas da tela.
- Configurações › Aparência: "Versículos no cronômetro" (ligado / desligado).

- [ ] **Step 1:** Teste de `perfis` → FAIL → implementar a preferência → PASS.
- [ ] **Step 2:** Cartão e opção conforme a prévia. Com o cronômetro correndo por 1 minuto, a frase não muda; ao concluir um bloco, muda. Conferir claro e escuro, amarelo e azul. Commit.

### Task 9: SPEC, ajuda, fumaça e novidades

**Files:** Modify `SPEC.md` (4.3, 4.9, 6.15), `renderer/src/ajuda/artigos.ts` (`cronometro`, `registrar-tempo`), `docs/decisoes.md`, `apps/desktop/novidades.json`, roteiro de fumaça.

- Crédito, na Ajuda (artigo do cronômetro), palavra por palavra: "Versículos: Bíblia Livre, © Diego Santos, Mario Sérgio e Marco Teles, 2018. Licença Creative Commons Atribuição 3.0 Brasil. http://sites.google.com/site/biblialivre/".
- Entrada no topo de `novidades.json`: versão `0.9.0`, três itens `novidade`.

- [ ] **Step 1:** Escrever os textos.
- [ ] **Step 2:** `pnpm test`, `pnpm typecheck`, `pnpm --filter @pf/desktop fumaca` → tudo passa; olhar as capturas nos dois temas. Commit.

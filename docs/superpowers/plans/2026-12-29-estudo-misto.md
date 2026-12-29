# Estudo misto (Teoria + questões): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lançar numa vez só um estudo que alterna teoria e baterias, gravando Teoria (tempo) e Questões (tempo e placar somado).

**Architecture:** "Teoria + questões" é escolha de tela, não tipo novo. O canal `bateriaRegistrar` ganha `teoriaMin`; o banco grava os dois registros numa transação e dá baixa nos dois. O cronômetro guarda as baterias anotadas no aparelho.

**Tech Stack:** TypeScript, vitest, zod, Drizzle sobre SQLite, React + Tailwind v4, lucide-react, Playwright (fumaças).

**Spec:** `docs/superpowers/specs/2026-12-28-estudo-misto-design.md` (seção 10 incluída). Prévia aprovada: `docs/design/previas/estudo-misto/index.html`.

## Global Constraints

- Só na web. Versão **1.20.0**, SPEC **6.42** (e 4.3, 4.4), exemplos **EX-338 a EX-350** (os EX-272 a EX-284 do desenho, na ordem). Sem migração.
- Nenhum valor novo em `TIPOS_SESSAO` nem no enum de `study_sessions.tipo`.
- Regras escritas **teste primeiro**; o nome `EX-xx` fica no `describe`/`it`.
- Cores só pelos tokens; tema claro e escuro; diferença de celular e tablet só por `celular:`, `toque:` ou `useFormato()`.
- Português do Brasil, vírgula decimal.
- Commits no ramo `estudo-misto`, locais. Push, PR e publicação só a pedido do usuário.

## Review Focus

1. Cronômetro salvo antes da atualização (sem `misto` nem `baterias`): abre normal, sem baterias. (Tarefa 6)
2. Com baterias anotadas, abrir o cronômetro por um card de outra matéria: as baterias e o tipo ficam. (Tarefa 6)
3. Tempo total reduzido abaixo do tempo em questões: aviso, nunca teoria zerada ou negativa. (Tarefa 1)
4. Bateria editada para menos erradas do que as causas já marcadas: a janela não salva. (Tarefa 1)
5. "Lançar só a teoria" com placar preenchido: pede confirmação antes de descartar o placar. (Tarefa 4)

## Antes de começar

- [ ] `pnpm install` neste worktree; `pnpm test` e `pnpm typecheck` passam antes de qualquer mudança.

---

### Tarefa 1: regras puras

**Files:** Create `packages/core-engine/src/estudo-misto.ts`, `packages/core-engine/test/estudo-misto.test.ts`; Modify `packages/core-engine/src/index.ts`.

**Interfaces — Produces:**
```ts
export type BateriaAnotada = { certas: number; erradas: number; brancos: number; causas: Partial<Record<Causa, number>> }
export function sugerirTempoEmQuestoes(totalMin: number): number   // um terço, de 5 em 5, entre 1 e total−1
export function erroDoTempoEmQuestoes(totalMin: number, questoesMin: number): string | null
export function somarBaterias(baterias: BateriaAnotada[]): BateriaAnotada   // lista vazia = tudo zero
export function erroDaBateriaAnotada(b: BateriaAnotada): string | null      // vazia, ou causas > erradas
```

- [ ] **Passo 1: testes que falham**
```ts
describe('EX-339: várias baterias viram uma', () => {
  it('soma placar e causas', () => {
    expect(somarBaterias([
      { certas: 8, erradas: 2, brancos: 0, causas: { conteudo: 2 } },
      { certas: 9, erradas: 1, brancos: 0, causas: {} },
      { certas: 7, erradas: 2, brancos: 1, causas: { conteudo: 1, distracao: 1 } }
    ])).toEqual({ certas: 24, erradas: 5, brancos: 1, causas: { conteudo: 3, distracao: 1 } })
  })
})
describe('EX-340: sugestão do tempo em questões', () => {
  it.each([[90, 30], [50, 15], [10, 5], [2, 1]])('%i → %i', (total, q) => expect(sugerirTempoEmQuestoes(total)).toBe(q))
})
it('tempo em questões fica entre 1 e o total menos 1', () => {
  expect(erroDoTempoEmQuestoes(90, 30)).toBeNull()
  expect(erroDoTempoEmQuestoes(20, 30)).toBe('O tempo em questões vai de 1 a 19 min.')
  expect(erroDoTempoEmQuestoes(20, 20)).not.toBeNull()
  expect(erroDoTempoEmQuestoes(20, 0)).not.toBeNull()
  expect(erroDoTempoEmQuestoes(1, 1)).toBe('O tempo total precisa ser de 2 minutos ou mais para dividir.')
})
it('recusa bateria vazia e causas a mais', () => {
  expect(erroDaBateriaAnotada({ certas: 0, erradas: 0, brancos: 0, causas: {} })).not.toBeNull()
  expect(erroDaBateriaAnotada({ certas: 5, erradas: 1, brancos: 0, causas: { conteudo: 2 } })).not.toBeNull()
  expect(erroDaBateriaAnotada({ certas: 5, erradas: 2, brancos: 0, causas: { conteudo: 1 } })).toBeNull()
})
```
- [ ] **Passo 2:** `pnpm --filter @pf/core-engine exec vitest run test/estudo-misto.test.ts` falha (módulo não existe).
- [ ] **Passo 3:** escrever o módulo e exportá-lo no `index.ts`. `somarBaterias` omite causa com soma zero.
- [ ] **Passo 4:** o mesmo comando passa.
- [ ] **Passo 5:** commit `Estudo misto: regras de tempo e soma das baterias (EX-339, EX-340)`.

### Tarefa 2: gravação dos dois registros

**Files:** Modify `packages/database/src/repositorios.ts` (`registrarBateria`, `registrarTempo`), `packages/database/src/index.ts`; Create `packages/database/src/estudo-misto.ts`, `packages/database/test/estudo-misto.test.ts`.

**Interfaces — Produces:**
```ts
// repositorios.ts: valida e devolve a parte que grava, sem abrir transação; as funções atuais passam a usá-las
export async function prepararBateria(b: Banco, e: EntradaBateria, agora: string): Promise<{ id: string; resultado: ResultadoBateria; gravar(): Promise<void> }>
export function prepararTempo(b: Banco, e: Parameters<typeof registrarTempo>[1], agora: string): { id: string; gravar(): Promise<void> }
// estudo-misto.ts
export type EntradaEstudoMisto = EntradaBateria & { teoriaMin: number }  // duracaoMin = minutos em questões
export async function registrarEstudoMisto(b: Banco, e: EntradaEstudoMisto, agora: string): Promise<{ id: string; teoriaId: string; resultado: ResultadoBateria }>
```
Teoria: `tipo: 'teoria'`, `durationMin: teoriaMin`, com a `anotacao`. Questões: `tipo: 'questoes'` (ignora `e.tipo`), com o placar, as causas e as `revisoes`. Os dois com o mesmo início (`e.iniciadaEm`, ou agora menos o total), mesmo `agora`, mesma matéria, assunto e `source`. Grava a teoria primeiro, numa única `b.transacao`.

- [ ] **Passo 1: testes que falham** (preparação igual à de `test/baixa.test.ts`; base: 60 + 30 min, 24/5/1, `revisouAntes: true`)
  - `EX-338`: dois registros, `['teoria', 60, correct null]` e `['questoes', 30, 24/5/1]`; o dia soma 90; a `id` devolvida é a das questões.
  - `EX-346`: início `2026-12-15T02:40:00.000Z` (23:40 em São Paulo) → os dois com `dia_estudo = '2026-12-14'` (use um `agora` posterior ao fim).
  - `EX-349`: com o gatilho abaixo, `registrarEstudoMisto` rejeita e `study_sessions` fica com zero linhas.
    ```sql
    create trigger falha before insert on study_sessions when new.tipo = 'questoes' begin select raise(abort, 'falha'); end
    ```
  - `EX-350`: matéria no nível 3, duas entradas mistas com nota abaixo da régua e `revisouAntes: true` → `falsoDominioDaBateria` não rebaixa; `nivel_efetivo` segue 3.
  - Revisões e anotação: `session_id` das revisões = questões; `note` e páginas só na teoria.
  - `EX-348`: `registrarTempo` com 50 min e `tipo: 'teoria'` → um registro, sem placar.
- [ ] **Passo 2:** `pnpm --filter @pf/database exec vitest run test/estudo-misto.test.ts` falha.
- [ ] **Passo 3:** separar `preparar…` e escrever `registrarEstudoMisto`.
- [ ] **Passo 4:** `pnpm --filter @pf/database test` passa inteiro (os testes de bateria e tempo não mudam).
- [ ] **Passo 5:** commit `Estudo misto: grava teoria e questões juntas (EX-338, EX-346, EX-348 a EX-350)`.

### Tarefa 3: baixa no cronograma e "Não era esse"

**Files:** Modify `packages/database/src/baixa.ts`, `packages/database/test/baixa.test.ts`.

**Interfaces — Produces:**
```ts
export async function baixarEstudoMisto(b: Banco, ids: { questoesId: string; teoriaId: string }, agora: string, blocoId?: string | null): Promise<Baixa | null>
```
- Ordem: **questões, depois teoria**.
- `blocoId`: vai para as questões se o bloco for de Questões; senão para a teoria. A outra parte recebe `null`.
- `avancarSeFechada` e `avaliarModoAtraso` rodam **uma vez, depois das duas partes** (extrair o miolo de `baixarEstudo`, que mantém o comportamento).
- Uma `Baixa` só: `sessaoIds` das duas; `blocos` sem repetir `itemId` (fica o estado final).
- `desfazerBaixaDoEstudo`: a chave que junta partes passa a incluir `coalesce(tipo, '')`.

- [ ] **Passo 1: testes que falham** (helpers `bloco`, `card`, `sessoes` do arquivo)
  - `EX-341`: blocos Teoria 40 e Questões 20; misto 40 + 20 → os dois `concluido`, 40 e 20.
  - `EX-342`: só Teoria 60; misto 60 + 30 → `concluido`, `concluido_min` 90, uma entrada em `blocos`.
  - `EX-343`: só Questões 30; misto 30 (teoria) + 15 (questões) → `concluido` com 45; o assunto não entra em `topicosParaMeta` como visto.
  - `EX-344`: Teoria 60 e Questões 60; misto 80 + 40 → os dois `concluido`, 60 e 60.
  - `EX-345`: depois do EX-341, `desfazerBaixaDoEstudo(b, baixa.sessaoIds, AGORA)` → os dois blocos `pendente` e **duas** sessões, 40 (teoria) e 20 (questões).
  - Depois do EX-342, desfazer → bloco `pendente`, `concluido_min` null, duas sessões.
  - `blocoId` de um bloco de Teoria de ontem: a teoria vai para ele, as questões para o de hoje.
  - Ciclo, com um bloco de Teoria e um de Questões faltando na volta: os dois concluídos e a volta avança uma vez; nada vai para a volta nova.
- [ ] **Passo 2:** `pnpm --filter @pf/database exec vitest run test/baixa.test.ts` falha.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** `pnpm --filter @pf/database test` passa.
- [ ] **Passo 5:** commit `Estudo misto: baixa das duas partes (EX-341 a EX-345)`.

### Tarefa 4: canal e tela de bateria

**Files:** Modify `packages/servicos/src/tratadores.ts` (`esquemas.bateria`, `bateriaRegistrar`), `packages/servicos/src/canais.ts`, `packages/servicos/test/tratadores.test.ts`, `apps/desktop/src/renderer/src/estado.tsx` (`PreBateria`), `telas/Bateria.tsx`, `componentes/painel-bloco.tsx`; Create `componentes/contador.tsx`, `componentes/causas-do-erro.tsx` (tirados de `Bateria.tsx`).

**Interfaces — Consumes:** Tarefas 1 a 3. **Produces:**
```ts
// canal bateriaRegistrar: + teoriaMin?: number (inteiro, 1 a 1439). Com ele, duracaoMin é o tempo em questões (≥ 1) e metaItemId é recusado.
export type PreBateria = { /* atual */ misto?: boolean; placar?: BateriaAnotada }   // com misto, duracaoMin é o tempo total
export function Contador(p: { id: string; rotulo: string; cor: string; valor: number; onChange(n: number): void }): JSX.Element  // no celular, uma linha: nome, −, número, +
export function CausasDoErro(p: { causas: Record<Causa, number>; onChange(c: Record<Causa, number>): void }): JSX.Element     // 2 colunas; 1 no toque
```

- [ ] **Passo 1: teste que falha** em `tratadores.test.ts`: `bateriaRegistrar` com `teoriaMin: 60, duracaoMin: 30` grava duas sessões e devolve `baixa` única; com `teoriaMin` e `metaItemId` rejeita com `Teoria + questões não se liga a um card.`; com `teoriaMin` e `duracaoMin: 0` rejeita.
- [ ] **Passo 2:** `pnpm --filter @pf/servicos test` falha.
- [ ] **Passo 3:** tratador: com `teoriaMin`, `registrarEstudoMisto` e `baixarEstudoMisto` (com a mesma proteção de `darBaixaSemFalhar`); reforço e falso domínio pela `id` das questões.
- [ ] **Passo 4:** passa. Commit `Estudo misto: canal de bateria aceita o tempo de teoria`.
- [ ] **Passo 5:** extrair `Contador` e `CausasDoErro` (sem mudar a aparência no computador).
- [ ] **Passo 6:** `Bateria.tsx`:
  - Modo misto quando `preBateria.misto` ou pela caixa **Teve teoria junto** (escondida se `preBateria.metaItemId` ou `preBateria.misto`). Título `Registrar teoria + questões`.
  - Campos `Tempo total (min)` e `em questões (min)`, com `Teoria: N min`. O segundo segue a sugestão até a pessoa editar. Erro de `erroDoTempoEmQuestoes` impede salvar.
  - Ao ligar o modo, "Revisei o conteúdo antes?" vai para **Sim** (desligar volta a Não). Placar e causas começam de `preBateria.placar`. Páginas e observação aparecem.
  - Salvar manda `teoriaMin` e `duracaoMin`, sem `tipo`.
  - **Lançar só a teoria:** `tempoRegistrar` com o total, `tipo: 'teoria'`, assunto, revisões, anotação e `blocoId`; `iniciadaEm` sempre preenchida (agora menos o total, se não houver). Com C+E+B > 0, `window.confirm('O placar digitado não será gravado. Lançar só a teoria?')`. Depois, a mesma limpeza do salvar (cronômetro zerado se veio dele).
- [ ] **Passo 7:** `painel-bloco.tsx`: botão **Fiz teoria e questões** em bloco `kind === 'activity'`, não `revisaoMarcada`, de Teoria ou Questões. Abre a bateria com `{ misto: true, blocoId: item.id, topicoId, duracaoMin: Math.max(2, falta), source: 'manual' }`, sem `metaItemId`.
- [ ] **Passo 8:** `pnpm typecheck`; no `pnpm dev:web`, lançar um estudo pela caixa e outro pelo painel e conferir Histórico, nos dois temas e em 375 px.
- [ ] **Passo 9:** commit `Estudo misto: registro na tela de bateria e no painel do bloco`.

### Tarefa 5: grade de tipos com ícones e lançamento manual

**Files:** Modify `apps/desktop/src/renderer/src/cronometro.ts` (só o tipo `OpcaoDeTipo`), `componentes/seletor-tipo.tsx`, `componentes/estudo-manual.tsx`, `apps/desktop/test/tipos-estudo.test.ts`.

**Interfaces — Produces:**
```ts
export type OpcaoDeTipo = TipoSessao | 'misto'                                   // cronometro.ts
export const OPCOES_MANUAIS: OpcaoDeTipo[]; export const OPCOES_CRONOMETRO: OpcaoDeTipo[]   // 'misto' logo depois de 'teoria'
export const nomeDaOpcao = (o: OpcaoDeTipo): string                              // 'misto' → 'Teoria + questões'
SeletorTipo({ tipos, valor, onChange, desligados?, colunas?: 3 | 4, aviso?: string })  // valor e onChange em OpcaoDeTipo
```
Ícones lucide: `questoes` ListChecks, `teoria` BookOpen, `misto` BookOpenCheck, `mapeamento` Map, `lei_seca` Scale, `revisao` RefreshCw, `teste` ClipboardCheck, `livre` Compass, `reforco` Dumbbell, `sos` LifeBuoy.

- [ ] **Passo 1: teste que falha:** `OPCOES_CRONOMETRO` = os de `TIPOS_CRONOMETRO` mais `'misto'` depois de `'teoria'`; o mesmo para os manuais; `nomeDaOpcao('misto') === 'Teoria + questões'`.
- [ ] **Passo 2:** falha; **Passo 3:** implementar. Grade de blocos iguais: ícone ao lado do nome, 38 px (44 no `toque:`); no `celular:`, 3 colunas, ícone em cima, 60 px. `aviso` substitui o texto do reforço quando presente.
- [ ] **Passo 4:** `estudo-manual.tsx`: `colunas={4}`. Com `misto`, somem última anotação, páginas, revisões e o link de bateria; o botão vira **Continuar** (exige 2 min ou mais), que abre a bateria com `{ misto: true, disciplinaId, topicoId, duracaoMin, iniciadaEm, source: 'manual' }`.
- [ ] **Passo 5:** `pnpm --filter @pf/desktop test` e `pnpm typecheck` passam. Commit `Tipos de estudo em grade com ícones; Teoria + questões no manual`.

### Tarefa 6: estado do cronômetro

**Files:** Modify `apps/desktop/src/renderer/src/cronometro.ts`, `estado.tsx` (`Cronometro`, `CRONO_VAZIO`), `apps/desktop/test/cronometro.test.ts`.

**Interfaces — Consumes:** `BateriaAnotada`, `OpcaoDeTipo`. **Produces:**
```ts
type Cronometro = … & { misto: boolean; baterias: BateriaAnotada[] }
type EscolhaDoCrono = { tipo; reforcoId; abrirBateria; misto: boolean }
export function escolherTipo(o: OpcaoDeTipo, disciplinaId: string, reforcos: Reforcos): EscolhaDoCrono
export const opcaoDoCrono = (c: { tipo: TipoSessao; misto: boolean }): OpcaoDeTipo
```
`'misto'` = `{ tipo: 'teoria', misto: true, reforcoId: null, abrirBateria: true }`.

- [ ] **Passo 1: testes que falham** (os `toEqual` atuais passam a incluir `misto: false`)
  - `escolherTipo('misto', …)` devolve o objeto acima, e `destino` dele é `'bateria'`.
  - `novoBloco` mantém `misto` e zera `baterias`; `trocarMateria` mantém os dois.
  - `abrirDoCard` com 2 baterias anotadas e card de Questões de outra matéria: `baterias` com 2, `misto: true`; muda só matéria e `blocoId`.
  - `CRONO_VAZIO` tem `misto: false` e `baterias: []` (é o que completa um cronômetro salvo antes).
- [ ] **Passo 2:** `pnpm --filter @pf/desktop exec vitest run test/cronometro.test.ts` falha. **Passo 3:** implementar. **Passo 4:** passa.
- [ ] **Passo 5:** commit `Estudo misto: cronômetro guarda as baterias anotadas`.

### Tarefa 7: telas do cronômetro

**Files:** Create `apps/desktop/src/renderer/src/componentes/baterias-do-estudo.tsx`; Modify `telas/Foco.tsx`, `componentes/tela-cheia.tsx`, `componentes/modal.tsx` (só se precisar de tela inteira no celular).

**Interfaces — Consumes:** Tarefas 1, 4, 5 e 6. **Produces:**
```ts
export const resumoDasBaterias = (l: BateriaAnotada[]): string   // '3 baterias · 24 certas · 5 erradas · 1 em branco'
export function JanelaDaBateria(p: { baterias: BateriaAnotada[]; tempo: string; onChange(l: BateriaAnotada[]): void; onFechar(): void }): JSX.Element
TelaCheia: + onBateria?(): void   // botão "+ Bateria", só com misto
```

- [ ] **Passo 1:** teste de `resumoDasBaterias` (singular `1 bateria`, `1 certa`, `1 errada`) em `apps/desktop/test/cronometro.test.ts`; ver falhar, implementar, ver passar.
- [ ] **Passo 2:** janela (seções 3.2 e 3.4 do desenho e a prévia): Certas, Erradas, Em branco; "Por que errei" recolhido e opcional; lista com Editar e Remover; salvar bloqueado por `erroDaBateriaAnotada`; no celular ocupa a tela, com o tempo no alto. O relógio não para.
- [ ] **Passo 3:** `Foco.tsx`:
  - `SeletorTipo` com `OPCOES_CRONOMETRO` e `opcaoDoCrono`. Com baterias anotadas, desliga as outras opções, com o aviso `Remova as baterias anotadas para trocar o tipo.`
  - Com `misto` e o relógio começado: linha de resumo com **Ver** e botão **+ Bateria**. A caixa "Ao concluir, abrir o registro de bateria" some.
  - Concluir: `setPreBateria({ …, misto: true, placar: somarBaterias(crono.baterias) })`, sem `tipo`.
  - Zerar: a confirmação acrescenta `As N baterias anotadas também saem.` (`A bateria anotada também sai.`).
- [ ] **Passo 4:** tela cheia: `onBateria` sai da tela cheia, abre a janela e volta à tela cheia ao fechar. O texto do tipo é `nomeDaOpcao`.
- [ ] **Passo 5:** `pnpm typecheck`; no `pnpm dev:web`: anotar duas baterias, recarregar (`EX-347`: continuam), editar, remover, concluir e salvar. Dois temas, computador e 375 px.
- [ ] **Passo 6:** commit `Estudo misto: + Bateria no cronômetro (EX-347)`.

### Tarefa 8: SPEC, Ajuda, novidades, fumaça e conferência

**Files:** Modify `SPEC.md` (4.3, 4.4, nova 6.42), `apps/desktop/src/renderer/src/telas/Ajuda.tsx`, `apps/web/novidades.json`, `apps/web/scripts/fumaca-web.mjs` (parte `cronometro`), `apps/web/scripts/fumaca-toque.mjs` (parte que passa pelo Cronômetro), capturas em `docs/design/capturas/`.

- [ ] **Passo 1:** SPEC 6.42 "Estudo misto (só na web)" com as regras das seções 4 e 10 do desenho e EX-338 a EX-350; Ajuda; novidades 1.20.0 no topo (um item `novidade` para Teoria + questões e um `melhoria` para a grade de tipos).
- [ ] **Passo 2:** fumaça: escolher Teoria + questões, anotar uma bateria, recarregar, conferir o resumo, concluir, salvar e ver duas linhas no Histórico. Antes de salvar, clicar em **Lançar só a teoria** com o placar preenchido, recusar a confirmação e conferir que nada foi gravado. No toque, abrir a janela e conferir que nada estoura a largura (`cobrarAlinhamento`).
- [ ] **Passo 3:** `PARTES=cronometro pnpm --filter @pf/web fumaca` e a parte do toque passam.
- [ ] **Passo 4:** `pnpm test`, `pnpm typecheck`, `pnpm --filter @pf/web fumaca` e `pnpm --filter @pf/web fumaca:toque`, todos passam sobre o código final.
- [ ] **Passo 5:** commit `Estudo misto: SPEC, Ajuda, novidades e fumaça (web 1.20.0)`.

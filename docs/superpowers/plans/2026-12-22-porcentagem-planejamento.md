# Porcentagem e sessões no planejamento: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ver e mudar quanto cada matéria ocupa no planejamento em %, sessões/blocos ou horas, com o Resumo valendo para o que é criado.

**Architecture:** as contas são funções puras no `core-engine` (`divisao.ts`), em **passos inteiros** (meia hora no Ciclo, um bloco no Cronograma). A tela edita localmente com elas e manda ao banco os valores prontos: `voltaMin` (já existe) no Ciclo e `blocos` (novo) no Cronograma. `gerarCronograma` passa a dividir cada trecho de 7 dias pelo que ainda falta a cada matéria.

**Tech Stack:** TypeScript, Vitest, Drizzle + SQLite, React 19, Tailwind v4, Zod.

**Spec:** `docs/superpowers/specs/2026-12-22-porcentagem-planejamento-design.md`. Prévia aprovada, com a conta funcionando: `docs/design/previas/porcentagem/index.html` (servidor `previas`, `http://127.0.0.1:4178/porcentagem/`).

## Global Constraints

- Só a web muda de versão: novidades em `apps/web/novidades.json` (1.3.0). Não mexer em `apps/desktop/novidades.json`, `src/main` nem `src/preload`.
- `core-engine` sem I/O. Cada `EX-xx` é um teste com o mesmo nome no `describe`/`it`, escrito antes do código.
- Interface em português do Brasil, vírgula decimal; cores só pelos tokens; os dois temas e as duas cores; contraste mínimo 4,5:1.
- Diferença de celular só por `celular:`, `toque:` ou `useFormato()`; alvos de 44 px; nada rola para o lado a partir de 360 px.
- A porcentagem mostrada é inteira e soma sempre 100.
- O banco só tem dados de teste: sem camada de compatibilidade com o comportamento antigo.
- Sem dependência nova, canal novo nem mudança no Firestore.
- Trabalhar no ramo `porcentagem-planejamento`, tirado de `main`. Não publicar: `pnpm publicar:web` só a pedido do usuário.

## Review Focus

1. **Texto que não é valor** (`""`, `abc`, `-5`): o campo volta ao que era, sem mudar nada nem mostrar aviso. (Tarefa 4)
2. **Mais matérias do que blocos** (cronograma de 7 dias com blocos de 3h e 10 matérias): matéria com 0 blocos é aceita, e ajustar uma não quebra nem dá valor negativo. (Tarefas 1 e 4)
3. **Matéria com prioridade 0** (dossiê com 0 itens para ela): nunca aparece `NaN`. (Tarefa 1)
4. **Bloco de 1h20 ou 2h30**, que não é múltiplo de meia hora: pedir 2 sessões mostra 2 sessões. (Tarefa 4)
5. **Uma matéria só no plano:** 100%, com − e + desligados em % e a digitação sem efeito. (Tarefas 1 e 4)

---

### Task 1: Contas da divisão

**Files:**
- Create: `packages/core-engine/src/divisao.ts`
- Modify: `packages/core-engine/src/index.ts` (exportar)
- Test: `packages/core-engine/test/divisao.test.ts`

**Interfaces:**
- Produces:
```ts
/** Maior resto. Empate: maior peso, depois a ordem da lista. Todos os pesos 0: partes iguais. */
export function repartir(total: number, pesos: number[]): number[]
/** Inteiros que somam 100; tudo 0 devolve zeros. */
export function porcentagens(valores: number[]): number[]
/** `valores` em passos inteiros; `ajustadas` são as que a pessoa mexeu. */
export type Partes = { valores: Record<string, number>; ajustadas: string[] }
export type ItemDivisao = { id: string; s: number }
/** Total fixo: `id` fica com `passos` e as outras cedem (desenho, seção 5). Não altera a entrada. */
export function ajustarParte(e: { itens: ItemDivisao[]; partes: Partes; id: string; passos: number; minimo: 0 | 1; maximo?: number }): Partes
```

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { describe, expect, it } from 'vitest'
import { ajustarParte, porcentagens, repartir, type Partes } from '../src/index'

const ids = ['inf', 'cont', 'penal', 'port', 'rl', 'adm', 'const']
const volta = [16, 11, 5, 5, 4, 2, 2] // meias horas: 480, 330, 150, 150, 120, 60 e 60 min
const itens = ids.map((id, i) => ({ id, s: volta[i]! }))
const partes = (v: number[], ajustadas: string[] = []): Partes => ({ valores: Object.fromEntries(ids.map((id, i) => [id, v[i]!])), ajustadas })
const lista = (p: Partes) => ids.map((id) => p.valores[id]!)
const soma = (v: number[]) => v.reduce((a, x) => a + x, 0)

describe('divisão do tempo entre as matérias (SPEC 6.16 e 6.17)', () => {
  it('EX-102: 480, 330, 150, 150, 120, 60 e 60 min somam 100%', () => {
    expect(porcentagens([480, 330, 150, 150, 120, 60, 60])).toEqual([36, 25, 11, 11, 9, 4, 4])
  })
  it('EX-103: 13, 8, 3, 3, 3, 2 e 2 blocos somam 100%', () => {
    expect(porcentagens([13, 8, 3, 3, 3, 2, 2])).toEqual([38, 23, 9, 9, 9, 6, 6])
  })
  it('EX-104: Informática em 40% leva 9h e as outras dividem 13h30', () => {
    const antes = partes(volta)
    const r = ajustarParte({ itens, partes: antes, id: 'inf', passos: 18, minimo: 1 })
    expect(lista(r)).toEqual([18, 10, 5, 4, 4, 2, 2])
    expect(r.ajustadas).toEqual(['inf'])
    expect(antes).toEqual(partes(volta))
  })
  it('as já ajustadas ficam, e só as outras cedem', () => {
    const r = ajustarParte({ itens, partes: partes([18, 10, 5, 4, 4, 2, 2], ['inf']), id: 'cont', passos: 12, minimo: 1 })
    expect(r.valores.inf).toBe(18)
    expect(r.valores.cont).toBe(12)
    expect(soma(lista(r))).toBe(45)
    expect(new Set(r.ajustadas)).toEqual(new Set(['inf', 'cont']))
  })
  it('EX-106: com todas ajustadas, os ajustes anteriores são soltos', () => {
    const r = ajustarParte({ itens, partes: partes(volta, ids), id: 'inf', passos: 18, minimo: 1 })
    expect(lista(r)).toEqual([18, 10, 5, 4, 4, 2, 2])
    expect(r.ajustadas).toEqual(['inf'])
  })
  it('o pedido grande demais para no máximo, com um passo para cada outra', () => {
    expect(lista(ajustarParte({ itens, partes: partes(volta), id: 'inf', passos: 45, minimo: 1 }))).toEqual([39, 1, 1, 1, 1, 1, 1])
  })
  it('`maximo` segura a matéria mexida e as que recebem', () => {
    const tres = [{ id: 'a', s: 3 }, { id: 'b', s: 2 }, { id: 'c', s: 1 }]
    const p: Partes = { valores: { a: 6, b: 4, c: 2 }, ajustadas: [] }
    expect(ajustarParte({ itens: tres, partes: p, id: 'a', passos: 11, minimo: 1, maximo: 8 }).valores.a).toBe(8)
    expect(ajustarParte({ itens: tres, partes: p, id: 'a', passos: 1, minimo: 1, maximo: 6 }).valores).toEqual({ a: 1, b: 6, c: 5 })
  })
  it('mais matérias do que blocos: aceita 0 e nunca fica negativo', () => {
    const r = ajustarParte({ itens, partes: partes([2, 1, 1, 0, 0, 0, 0]), id: 'port', passos: 2, minimo: 0 })
    expect(r.valores.port).toBe(2)
    expect(soma(lista(r))).toBe(4)
    expect(Math.min(...lista(r))).toBe(0)
  })
  it('prioridade 0 não vira NaN', () => {
    expect(repartir(4, [0, 0])).toEqual([2, 2])
    expect(porcentagens([0, 0])).toEqual([0, 0])
    const zero = ids.map((id) => ({ id, s: 0 }))
    expect(soma(lista(ajustarParte({ itens: zero, partes: partes(volta), id: 'inf', passos: 18, minimo: 1 })))).toBe(45)
  })
  it('uma matéria só fica com tudo', () => {
    const p: Partes = { valores: { inf: 45 }, ajustadas: [] }
    expect(ajustarParte({ itens: [itens[0]!], partes: p, id: 'inf', passos: 10, minimo: 1 }).valores).toEqual({ inf: 45 })
  })
})
```

- [ ] **Step 2: Ver falhar**

Run: `pnpm --filter @pf/core-engine test divisao`
Expected: FAIL, `ajustarParte` não existe.

- [ ] **Step 3: Implementar `divisao.ts`**

Algoritmo de `ajustarParte` (o que a assinatura não determina):
1. `total` = soma dos valores. Se `total > maximo × nº de matérias`, ignorar `maximo` (o excesso já ia para a bandeja).
2. Limitar `passos` entre `max(minimo, total − maximo × (n − 1))` e `min(maximo, total − minimo × (n − 1))`.
3. Livres = as que não são `id` nem ajustadas; resto = total − passos − ajustadas. Se não há livres, ou se o resto não cabe entre `minimo × livres` e `maximo × livres`, soltar todos os ajustes anteriores e refazer com todas as outras livres.
4. Repartir o resto entre as livres por `s`. Quem ficar abaixo do `minimo` é preso nele, e a conta é refeita com as demais; sem ninguém abaixo, o mesmo com quem passar do `maximo`. Repetir até ninguém violar.

- [ ] **Step 4: Ver passar**

Run: `pnpm --filter @pf/core-engine test divisao` → PASS. `pnpm --filter @pf/core-engine typecheck` → sem erros.

- [ ] **Step 5: Commit** (inclui o desenho, a prévia e este plano)

```bash
git switch -c porcentagem-planejamento
git add docs/superpowers docs/design/previas/porcentagem packages/core-engine
git commit -m "Porcentagem no planejamento: desenho, prévia e contas da divisão"
```

---

### Task 2: O cronograma cumpre o que o Resumo mostra

**Files:**
- Modify: `packages/core-engine/src/meta.ts` (`EntradaMeta`, passo 4 de `gerarMeta`)
- Modify: `packages/core-engine/src/cronograma.ts` (`EntradaCronograma`, `gerarCronograma`, função nova)
- Test: `packages/core-engine/test/cronograma.test.ts`

**Interfaces:**
- Consumes: `repartir` (Tarefa 1).
- Produces:
```ts
// meta.ts: EntradaMeta ganha
/** 6.16: peso de cada matéria na divisão dos blocos; ausente = s(d) */
pesosBlocos?: Record<string, number>
// cronograma.ts
/** Blocos de cada matéria no período, antes dos reforços: o que o Resumo mostra. `maximo`: Σ min(2, blocos do dia). */
export function blocosDoPeriodo(
  e: { disponibilidade: number[]; inicio: string; fim: string; disciplinas: DisciplinaMeta[]; blocoMin?: number; pesosBlocos?: Record<string, number> },
  p?: Parametros
): { total: number; maximo: number; porDisciplina: Record<string, number> }
```

- [ ] **Step 1: Escrever os testes que falham**, no `describe` de `gerarCronograma`, com o `cron(...)` que o arquivo já tem

```ts
const sete = ['inf', 'cont', 'penal', 'port', 'rl', 'adm', 'const'].map((id) => ({ id, w: 1 / 7, nivel: 3 }))
const pedido = { inf: 13, cont: 8, penal: 3, port: 3, rl: 3, adm: 2, const: 2 }
// 22/12/2026 (terça) a 10/01/2027: 2 blocos de 2h por dia e 1 na quarta e na quinta = 34
const vinte = { inicio: '2026-12-22', fim: '2027-01-10', aPartirDe: '2026-12-22', inicioUso: '2026-12-22', disponibilidade: [255, 255, 135, 135, 255, 255, 255], disciplinas: sete, topicos: [], reforcos: [], blocoMin: 120, maxMateriasDia: 3 }
const contar = (itens: ItemMeta[]) => {
  const vistos = new Map<string, Set<number>>()
  for (const i of itens) if (i.kind === 'activity') vistos.set(i.disciplinaId, (vistos.get(i.disciplinaId) ?? new Set()).add(i.bloco!))
  return Object.fromEntries([...vistos].map(([d, b]) => [d, b.size]))
}

it('EX-107: os blocos pedidos para 20 dias saem inteiros na soma dos trechos', () => {
  expect(blocosDoPeriodo({ ...vinte, pesosBlocos: pedido })).toEqual({ total: 34, maximo: 34, porDisciplina: pedido })
  expect(contar(gerarCronograma(cron({ ...vinte, pesosBlocos: pedido })).itens)).toEqual(pedido)
})
it('sem ajuste, o que é criado também bate com o Resumo', () => {
  const disciplinas = sete.map((d, i) => ({ ...d, w: [0.3, 0.2, 0.12, 0.12, 0.1, 0.08, 0.08][i]! }))
  const c = contar(gerarCronograma(cron({ ...vinte, disciplinas })).itens)
  expect(c).toEqual(blocosDoPeriodo({ ...vinte, disciplinas }).porDisciplina)
})
it('o ajuste vale como proporção em outra duração', () => {
  const r = blocosDoPeriodo({ ...vinte, fim: '2026-12-28', pesosBlocos: pedido })
  expect(r.total).toBe(12)
  expect(r.porDisciplina).toEqual({ inf: 4, cont: 3, penal: 1, port: 1, rl: 1, adm: 1, const: 1 })
})
```

- [ ] **Step 2: Ver falhar**

Run: `pnpm --filter @pf/core-engine test cronograma`
Expected: FAIL, `blocosDoPeriodo` não existe.

- [ ] **Step 3: Implementar**

- `gerarMeta`, passo 4: com `pesosBlocos` de soma maior que 0, `porDisciplina` vem de `repartir` na ordem de `e.disciplinas` (matéria sem peso conta 0); senão, `distribuirBlocos` como hoje. Nada mais muda em `gerarMeta`.
- `blocosDoPeriodo`: blocos do dia = `tamanhosDoDia(cap, blocoMin).length` com `blocoMin`, ou `floor(cap / 60)` sem; `cap = max(0, disponibilidade − arenaMinDia)`.
- `gerarCronograma`, só fora do Ciclo: alvo = `blocosDoPeriodo` de `max(inicio, aPartirDe)` até `fim`. Cada trecho recebe `pesosBlocos` = alvo menos o que já foi **posto em algum dia** nos trechos anteriores (mínimo 0). Contar um bloco por `bloco` distinto, ou por item quando `bloco` não existe; o que foi para a bandeja não conta. No Ciclo, nada muda.

- [ ] **Step 4: Ver passar**

Run: `pnpm --filter @pf/core-engine test` → PASS. Se um teste antigo de `gerarCronograma` mudar de contagem, conferir à mão que a soma do período agora é a de `blocosDoPeriodo` antes de atualizar o número; os de `gerarMeta` (EX-11 em diante) não podem mudar.

- [ ] **Step 5: Commit**

```bash
git add packages/core-engine
git commit -m "O cronograma divide cada trecho pelo que falta a cada matéria"
```

---

### Task 3: Guardar e devolver o ajuste

**Files:**
- Modify: `packages/database/src/schema.ts` (`planejamentos.blocosJson`, coluna `blocos_json`, texto, pode ser nula)
- Create: `packages/database/migrations/0016_*.sql`, gerada por `pnpm --filter @pf/database migracao:gerar`
- Modify: `packages/database/src/plano.ts`, `packages/database/src/planejamento.ts`, `packages/database/src/motor.ts` (chamada de `gerarCronograma`)
- Modify: `packages/servicos/src/tratadores.ts` (`esquemas.planejamento`)
- Test: `packages/database/test/cronograma.test.ts`

**Interfaces:**
- Consumes: `blocosDoPeriodo`, `pesosBlocos` (Tarefa 2).
- Produces:
```ts
EntradaPlanejamento.blocos?: Record<string, number>   // Cronograma: blocos por matéria
Planejamento.blocos: Record<string, number>           // {} sem ajuste
PreviaPlanejamento.blocosPorDisciplina: { id: string; nome: string; s: number; blocos: number }[]  // por s, depois id
PreviaPlanejamento.maxBlocosPorMateria: number        // 0 no Ciclo
CicloVisao.blocoMin: number                           // blocoMin do plano, ou 60
CicloVisao.resumo[i].s: number
```

- [ ] **Step 1: Escrever os testes que falham**, com os auxiliares que o arquivo já tem

```ts
describe('blocos ajustados no Resumo (SPEC 6.16)', () => {
  const plano = { modo: 'cronograma' as const, conteudo: 'livre' as const, dias: 14, blocoMin: 60, maxMateriasDia: null }
  const duas = () => (edital as Edital).disciplinas.slice(0, 2).map((d) => d.id)
  // 14 dias com 2 blocos de 1h (150 min menos 30 da Arena) = 28 blocos
  const porMateria = (de: string, ate: string) =>
    Object.fromEntries((b.raw.prepare("select discipline_id as d, count(*) as n from meta_items where kind = 'activity' and scheduled_date between ? and ? group by 1").all(de, ate) as { d: string; n: number }[]).map((x) => [x.d, x.n]))

  it('a prévia e o que é criado seguem o ajuste', async () => {
    const [x, y] = duas() as [string, string]
    const e = { ...plano, disciplinas: [x, y], blocos: { [x]: 20, [y]: 8 } }
    const p = await previaPlanejamento(b, e, em(DOM))
    expect(Object.fromEntries(p.blocosPorDisciplina.map((d) => [d.id, d.blocos]))).toEqual(e.blocos)
    expect(p.maxBlocosPorMateria).toBe(28)
    expect((await criarPlanejamento(b, e, em(DOM))).blocos).toEqual(e.blocos)
    expect(porMateria('2026-12-20', '2027-01-02')).toEqual(e.blocos)
  })
  it('o próximo cronograma mantém a proporção, em outra duração', async () => {
    const [x, y] = duas() as [string, string]
    await criarPlanejamento(b, { ...plano, disciplinas: [x, y], blocos: { [x]: 21, [y]: 7 } }, em(DOM))
    await encerrarEComecar(b, 8, em('2027-01-03'))
    expect(porMateria('2027-01-03', '2027-01-10')).toEqual({ [x]: 12, [y]: 4 })
  })
  it('recusa matéria fora do plano, número quebrado, negativo e tudo zero', async () => {
    const [x, y] = duas() as [string, string]
    for (const blocos of [{ outra: 3 }, { [x]: 1.5 }, { [x]: -1, [y]: 3 }, { [x]: 0, [y]: 0 }])
      await expect(previaPlanejamento(b, { ...plano, disciplinas: [x, y], blocos }, em(DOM))).rejects.toThrow('Ajuste dos blocos inválido')
  })
})
```

- [ ] **Step 2: Ver falhar**

Run: `pnpm --filter @pf/database test cronograma`
Expected: FAIL (a prévia ignora `blocos`).

- [ ] **Step 3: Implementar**

- Mensagem de validação: `Ajuste dos blocos inválido: use números inteiros das matérias escolhidas.` No Zod: `blocos: z.record(z.string(), z.number().int().min(0).max(300)).optional()`.
- `previaPlanejamento` passa a usar `blocosDoPeriodo` no lugar da conta própria, e ordena por `s` e depois `id`: a linha não pode mudar de lugar enquanto a pessoa ajusta.
- `criarPlanejamento` grava `blocosJson` só no modo Cronograma e com algum valor; `motor.ts` passa `pesosBlocos: plano.blocos` quando não vazio.
- `lerCiclo` preenche `s` com `prioridadeDisciplina` e `blocoMin`.

- [ ] **Step 4: Ver passar**

Run: `pnpm --filter @pf/database test` e `pnpm --filter @pf/servicos test` → PASS. `pnpm typecheck` → sem erros.

- [ ] **Step 5: Commit**

```bash
git add packages/database packages/servicos
git commit -m "Planejamento guarda os blocos ajustados por matéria"
```

---

### Task 4: O que se digita e o que aparece

**Files:**
- Create: `apps/desktop/src/renderer/src/divisao-tempo.ts` (sem React)
- Test: `apps/desktop/test/divisao-tempo.test.ts`

**Interfaces:**
- Consumes: `ajustarParte`, `porcentagens`, `Partes` (Tarefa 1).
- Produces:
```ts
export type Unidade = 'pct' | 'sessoes' | 'horas' | 'blocos'
/** Ciclo: passos de meia hora. Cronograma: passos de um bloco. */
export type Conta = { modo: 'ciclo' | 'cronograma'; blocoMin: number; maximo?: number; linhas: { id: string; nome: string; s: number }[] }
export const unidadesDe: (modo: Conta['modo']) => Unidade[]     // ciclo: pct, sessoes, horas; cronograma: pct, blocos
export function unidadeSalva(modo: Conta['modo'], salva: string | null): Unidade   // inválida ou nula: 'pct'
export function sessoesDe(passos: number, blocoMin: number): number                // ceil(passos * 30 / blocoMin)
export function mudar(c: Conta, p: Partes, id: string, u: Unidade, texto: string): { partes: Partes; aviso: string | null }
export function andar(c: Conta, p: Partes, id: string, u: Unidade, sentido: 1 | -1): Partes
export function pode(c: Conta, p: Partes, id: string, u: Unidade): { descer: boolean; subir: boolean }
```

- [ ] **Step 1: Escrever os testes que falham**

```ts
import { describe, expect, it } from 'vitest'
import type { Partes } from '@pf/core-engine'
import { andar, mudar, pode, sessoesDe, unidadeSalva, type Conta } from '../src/renderer/src/divisao-tempo'

const ids = ['inf', 'cont', 'penal', 'port', 'rl', 'adm', 'const']
const nomes = ['Informática', 'Contabilidade', 'Penal', 'Português', 'Raciocínio Lógico', 'Administrativo', 'Constitucional']
const conta = (modo: Conta['modo'], base: number[], extra: Partial<Conta> = {}): Conta => ({ modo, blocoMin: 120, linhas: ids.map((id, i) => ({ id, nome: nomes[i]!, s: base[i]! })), ...extra })
const de = (v: number[]): Partes => ({ valores: Object.fromEntries(ids.map((id, i) => [id, v[i]!])), ajustadas: [] })
const V = [16, 11, 5, 5, 4, 2, 2]
const B = [13, 8, 3, 3, 3, 2, 2]
const ciclo = conta('ciclo', V)
const crono = conta('cronograma', B, { maximo: 34 })
const total = (p: Partes) => Object.values(p.valores).reduce((a, x) => a + x, 0)

describe('editar o tempo das matérias', () => {
  it('EX-105: 5 sessões de 2h dão 10h, e só o total muda', () => {
    const { partes } = mudar(ciclo, de(V), 'inf', 'sessoes', '5')
    expect(partes.valores).toEqual({ ...de(V).valores, inf: 20 })
    expect(total(partes)).toBe(49) // 24h30
    expect(partes.ajustadas).toEqual(['inf'])
  })
  it('em %, aceita "40" e "40%", e avisa quando arredonda', () => {
    expect(mudar(ciclo, de(V), 'inf', 'pct', '40%')).toMatchObject({ partes: { valores: { inf: 18 } }, aviso: null })
    expect(mudar(ciclo, de(V), 'inf', 'pct', '37').aviso).toBe('O tempo anda em meias horas: 37% virou 38% (8h30).')
    expect(mudar(crono, de(B), 'inf', 'pct', '40').aviso).toBe('O cronograma anda em blocos inteiros: 40% virou 41% (14 blocos).')
  })
  it('no máximo, diz por quê', () => {
    expect(mudar(ciclo, de(V), 'inf', 'pct', '99').aviso).toBe('O máximo aqui é 87%: cada uma das outras matérias fica com pelo menos 30 min.')
    const curto = conta('cronograma', B, { maximo: 20 })
    const r = mudar(curto, de(B), 'inf', 'blocos', '30')
    expect(r.partes.valores.inf).toBe(20)
    expect(r.aviso).toBe('Informática já está no máximo: 2 blocos por dia.')
  })
  it('horas aceitam 8h30, 8:30, 8,5 e 9; o quebrado arredonda e avisa', () => {
    for (const t of ['8h30', '8:30', '8,5']) expect(mudar(ciclo, de(V), 'inf', 'horas', t)).toMatchObject({ partes: { valores: { inf: 17 } }, aviso: null })
    expect(mudar(ciclo, de(V), 'inf', 'horas', '9').partes.valores.inf).toBe(18)
    expect(mudar(ciclo, de(V), 'inf', 'horas', '3,7')).toMatchObject({ partes: { valores: { inf: 7 } }, aviso: 'O tempo anda em meias horas: ficou 3h30.' })
    expect(mudar(ciclo, de(V), 'inf', 'horas', '999').partes.valores.inf).toBe(336) // 168h, o limite do banco
  })
  it('texto que não é valor, ou o mesmo valor, não muda nada', () => {
    for (const u of ['pct', 'sessoes', 'horas'] as const)
      for (const t of ['', 'abc', '-5']) expect(mudar(ciclo, de(V), 'inf', u, t)).toEqual({ partes: de(V), aviso: null })
    expect(mudar(ciclo, de(V), 'inf', 'pct', '36')).toEqual({ partes: de(V), aviso: null })
  })
  it('bloco que não é múltiplo de meia hora: n sessões pedidas são n mostradas', () => {
    for (const blocoMin of [80, 150])
      for (const n of [1, 2, 3, 4, 5]) expect(sessoesDe(mudar(conta('ciclo', V, { blocoMin }), de(V), 'inf', 'sessoes', String(n)).partes.valores.inf!, blocoMin)).toBe(n)
  })
  it('− e + andam um passo real', () => {
    expect(andar(ciclo, de(V), 'inf', 'pct', 1).valores.inf).toBe(17)
    expect(total(andar(ciclo, de(V), 'inf', 'pct', 1))).toBe(45)
    expect(andar(ciclo, de(V), 'cont', 'sessoes', 1).valores.cont).toBe(16)
    expect(total(andar(ciclo, de(V), 'inf', 'horas', -1))).toBe(44)
    expect(andar(crono, de(B), 'cont', 'blocos', 1).valores).toMatchObject({ cont: 9 })
  })
  it('− e + desligam nos limites, e com uma matéria só', () => {
    const uma: Conta = { ...ciclo, linhas: [ciclo.linhas[0]!] }
    expect(pode(uma, { valores: { inf: 45 }, ajustadas: [] }, 'inf', 'pct')).toEqual({ descer: false, subir: false })
    expect(mudar(uma, { valores: { inf: 45 }, ajustadas: [] }, 'inf', 'pct', '50').partes.valores.inf).toBe(45)
    expect(pode(ciclo, de([1, 26, 5, 5, 4, 2, 2]), 'inf', 'horas')).toEqual({ descer: false, subir: true })
  })
  it('mais matérias do que blocos: 0 continua possível', () => {
    const poucos = [2, 1, 1, 0, 0, 0, 0]
    const r = andar(conta('cronograma', B, { maximo: 4 }), de(poucos), 'port', 'blocos', 1)
    expect(r.valores.port).toBe(1)
    expect(total(r)).toBe(4)
  })
  it('a unidade guardada só vale se existe no modo', () => {
    expect(unidadeSalva('cronograma', 'horas')).toBe('pct')
    expect(unidadeSalva('ciclo', 'horas')).toBe('horas')
    expect(unidadeSalva('ciclo', null)).toBe('pct')
  })
})
```

- [ ] **Step 2: Ver falhar**

Run: `pnpm --filter @pf/desktop test divisao-tempo`
Expected: FAIL, módulo não existe.

- [ ] **Step 3: Implementar `divisao-tempo.ts`**

- Total fixo (`ajustarParte`): Ciclo em `pct`, Cronograma sempre. Nas outras, muda só a matéria, entre 1 e 336 passos.
- `minimo`: 1 no Ciclo; no Cronograma, 1 se todas têm pelo menos 1 bloco, senão 0.
- `sessoes` para passos: `floor(n × blocoMin / 30)`, no mínimo 1.
- O aviso de "2 blocos por dia" vale quando quem segurou foi `maximo`; o de "O máximo aqui é", quando foi o mínimo das outras (no Cronograma, "pelo menos 1 bloco").
- Pedido de `pct` igual ao que já aparece não muda nada. Valor sem mudança devolve o mesmo objeto `partes`.

- [ ] **Step 4: Ver passar**

Run: `pnpm --filter @pf/desktop test divisao-tempo` → PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/desktop/src/renderer/src/divisao-tempo.ts apps/desktop/test/divisao-tempo.test.ts
git commit -m "Leitura e avisos da edição em %, sessões, horas e blocos"
```

---

### Task 5: As telas

**Files:**
- Create: `apps/desktop/src/renderer/src/componentes/divisao-tempo.tsx`
- Modify: `apps/desktop/src/renderer/src/componentes/novo-planejamento.tsx` (passo Resumo, linhas 119-135 e 281-350)
- Modify: `apps/desktop/src/renderer/src/componentes/ciclo-semana.tsx` (`AjustarCiclo`)

**Interfaces:**
- Consumes: Tarefas 3 e 4.
- Produces: `export function DivisaoTempo(props: { conta: Conta; partes: Partes; onMudar(p: Partes): void; onRecalcular(): void }): JSX.Element`

- [ ] **Step 1: Criar `DivisaoTempo`**, igual à prévia aprovada

- Tabela de verdade (`<table>`, `th scope`), com as colunas `Matéria`, `%`, `Sessões de até 2h` e `Tempo por volta` no Ciclo; `Matéria`, `%` e `Blocos de 2h` no Cronograma (o tamanho por `duracaoCurta`); linha **Total**.
- **Editar em:** grupo de botões com `aria-pressed`. A coluna escolhida vira campo com − e +; as outras são texto. A escolha fica em `localStorage`, chave `chaveLocal('pf.divisao-unidade.' + modo)`, com `try/catch` como em `Semana.tsx`.
- O campo é um rascunho local; vale ao sair ou com Enter (sem Ctrl), e Esc desfaz o rascunho sem fechar a janela. Ao focar, seleciona o texto. Ctrl+Enter continua criando o planejamento, já com o que estava digitado.
- Nomes acessíveis: `Porcentagem de Informática`, `Diminuir Informática`, `Aumentar Informática`. O aviso é um `role="status"` sempre presente, para a tela não pular.
- "ajustada por você" sob o nome; **Recalcular** só com algum ajuste.
- No celular, por `celular:`: nome na primeira linha; campo e as outras medidas na segunda; − e + com 44 px; campo com 16 px.

- [ ] **Step 2: Usar no Resumo**

- Um estado `partes: Partes | null` no lugar de `ajuste`; nulo mostra os valores da prévia. Ciclo: passos = minutos / 30, e vai como `voltaMin`. Cronograma: vai como `blocos`, com `maximo = maxBlocosPorMateria`.
- Volta a nulo ao trocar modo ou matérias (como hoje) e, no Cronograma, também ao trocar `dias`, `blocoMin` ou `limite`, porque o total de blocos muda.
- A resposta da prévia não pode apagar o que a pessoa digitou enquanto ela vinha: a tabela mostra `partes`, e a prévia só alimenta o resto da tela.

- [ ] **Step 3: Usar em "Ajustar a volta"**

- Passos iniciais = `max(1, round(previstoMin / 30))`; `s` e `blocoMin` vêm de `CicloVisao`. Largura da janela: 640. **Recalcular** volta aos valores de quando a janela abriu. Salvar manda `voltaMin` de todas as matérias.
- Texto: "Vale para esta volta e para as próximas. O que você já estudou é descontado, e as sessões pendentes são refeitas."

- [ ] **Step 4: Conferir no navegador**

Run: `pnpm typecheck` e `pnpm test` → sem erros. Abrir `pnpm dev:web` pelo servidor `web` da prévia e, no Ciclo e no Cronograma: digitar 40 em %, trocar de unidade, − e +, Recalcular, criar. No Cronograma criado, contar os blocos de uma matéria e comparar com o Resumo. Repetir em "Ajustar a volta". Comparar com a prévia nos dois temas, nas duas cores e a 390 px. Console sem erros.

- [ ] **Step 5: Commit**

```bash
git add apps/desktop/src/renderer
git commit -m "Resumo e Ajustar a volta em %, sessões, horas e blocos"
```

---

### Task 6: Fumaça, SPEC, Ajuda e novidades

**Files:**
- Modify: `apps/web/scripts/fumaca-web.mjs`, `apps/web/scripts/fumaca-toque.mjs`
- Modify: `SPEC.md` (4.18, 6.4, 6.16, 6.17, 6.20 e a faixa de exemplos do cabeçalho), `docs/decisoes.md`
- Modify: `apps/desktop/src/renderer/src/ajuda/artigos.ts` (artigo do planejamento, linhas 101-109)
- Modify: `apps/web/novidades.json`

- [ ] **Step 1: Fumaça da web:** no Cronograma, abrir **Novo planejamento**, ir ao Resumo, pôr `40` em `Porcentagem de <primeira matéria>`, conferir que o total é `100%` e que aparece "ajustada por você", criar e conferir que a janela fecha sem erro. Capturar o Resumo nos dois temas, com a medida de contraste que o script já usa.
- [ ] **Step 2: Fumaça do toque:** no celular, no mesmo Resumo, conferir que − e + têm 44 px ou mais e que a página não rola para o lado a 360 px.
- [ ] **Step 3: SPEC:** levar as regras da seção 5 do desenho para 6.16 (Cronograma), 6.17 (Ciclo) e 6.4 (trechos dividem pelo que falta), e os EX-102 a EX-107 para junto da regra de cada um. Em `decisoes.md`, registrar por que os trechos mudaram e que o ajuste é guardado como proporção.
- [ ] **Step 4: Ajuda e novidades.** Entrada nova no topo de `novidades.json`, versão `1.3.0`, com a data do dia:

```json
{ "tipo": "novidade", "texto": "No Novo planejamento, veja quanto cada matéria ocupa e ajuste em %, sessões ou horas, sem fazer conta." },
{ "tipo": "novidade", "texto": "No modo Cronograma, agora dá para mudar quantos blocos cada matéria recebe." },
{ "tipo": "correcao", "texto": "O cronograma criado passa a bater com o Resumo também nos períodos de mais de 7 dias." }
```

- [ ] **Step 5: Verificar tudo**

Run, um de cada vez (as portas são as mesmas): `pnpm test`, `pnpm typecheck`, `pnpm --filter @pf/web fumaca`, `pnpm --filter @pf/web fumaca:toque`
Expected: tudo passa.

- [ ] **Step 6: Commit**

```bash
git add SPEC.md docs apps
git commit -m "Porcentagem no planejamento: fumaça, SPEC, Ajuda e novidades 1.3.0"
```

Depois: revisão do ramo e PR. Publicar só quando o usuário pedir.

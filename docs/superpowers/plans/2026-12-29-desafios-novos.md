# Desafios novos do Coruja — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 12 desafios novos, um segundo desafio semanal quando há queda, descanso de 4 semanas e 6 lendários de 2027 (web 1.19.0).

**Architecture:** As regras ficam puras em `core-engine` (candidatos, vaga, descanso, lendários). `packages/database/src/mentoria.ts` junta os números, grava tudo na tabela `desafios` com a coluna nova `vaga` e devolve a visão; as telas só mostram.

**Tech Stack:** TypeScript, Drizzle (`sqlite-proxy`), Vitest, React, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-desafios-novos-design.md`. Arte e textos: `docs/design/previas/desafios-novos/gerar.mjs` (gerador da prévia aprovada).

## Global Constraints

- Só na web; o app do Windows está congelado. Sem mudar `apps/desktop/src/main` nem `src/preload`.
- Regra teste primeiro; `core-engine` sem I/O, "agora" por parâmetro; datas em `America/Sao_Paulo`.
- Interface em português do Brasil; cores pelos tokens; claro e escuro, amarelo e azul; no celular só por `celular:`, `toque:` ou `useFormato()`, alvos de 44 px.
- Os novos não somam tempo do mentor (`extraMin: 0`). Recusar ou falhar não tira nada.
- Nada de push, PR ou publicação sem o pedido do usuário. Commits locais, no ramo `desafios-novos`.
- Commits terminam com `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

1. Lendário já aberto quando o app é atualizado: o registrado desde a abertura conta (Tarefa 7).
2. Oferta velha, nunca respondida, de semanas passadas: não aparece nem segura a vaga (Tarefa 5).
3. Dois desafios cumpridos sem comemorar: duas janelas, uma depois da outra (Tarefa 8).
4. Matéria ou assunto excluído com desafio de lista em andamento: sai como recusado, sem quebrar a tela (Tarefa 6).
5. Linha antiga de `desafios` (sem `vaga`, sem campos novos) continua aparecendo nos cumpridos e na ficha (Tarefas 1 e 5).

---

### Tarefa 1: Tipos, arte dos brevês e ficha dos colegas

**Files:**
- Modify: `packages/core-engine/src/desafios.ts`, `packages/core-engine/src/colegas.ts`, `apps/desktop/src/renderer/src/arte/insignias.ts`, `apps/desktop/src/renderer/src/componentes/mentor.tsx`
- Test: `packages/core-engine/test/colegas.test.ts`, `apps/desktop/test/breves.test.ts` (novo)

**Interfaces — Produces:**

```ts
export const TIPOS_ANTIGOS = ['questoes','atencao','manha','reforcos','semana','arena','terreno'] as const
export const TIPOS_NOVOS = ['retorno','mira','marcha','ordem','pontocego','volume','varredura','ronda','memoria','prova','leitura','bandeira'] as const
export const TIPOS_DESAFIO = [...TIPOS_ANTIGOS, ...TIPOS_NOVOS, 'lendario'] as const
export const TIPOS_DE_QUEDA: readonly TipoDesafio[] = ['retorno','mira','marcha','ordem']
export const IDS_LENDARIOS = ['alvorada-2027','folia-2027','tiradentes-2027','inverno-2027','setembro-2027','guarda-2027'] as const
export type IdLendario = (typeof IDS_LENDARIOS)[number]
// campos opcionais novos em Desafio
topicoId?: string | null; ids?: string[]; porItemMin?: number; pct?: number; lendario?: IdLendario
/** o texto da faixa do brevê, em maiúsculas; em `ordem` sai da dificuldade (60, 75, 90%), que a ficha do colega também tem */
export function faixaDoBreve(d: Pick<Desafio, 'tipo' | 'alvo' | 'unidade' | 'dificuldade'>): string
// insignias.ts
svgBreve(a: { tipo: Exclude<TipoDesafio, 'lendario'>; nome: string; texto: string; dificuldade: 0|1|2|3 }): string
svgLendario(a: { id: IdLendario; apagado?: boolean }): string
```

O EX-213 de `test/mentoria.test.ts` passa a esperar o conjunto `TIPOS_ANTIGOS`.

`BreveDaFicha` ganha `lendario?: IdLendario`. `Breve` (componente) recebe também `lendario`, usa `faixaDoBreve`, e desenha `svgLendario` quando `tipo === 'lendario'`.

- [ ] **Step 1: testes que falham**

```ts
// colegas.test.ts
it('a ficha leva o lendário e os tipos novos, e ignora lendário desconhecido', () => {
  const n = lerNumeros(JSON.stringify({ breves: [
    { tipo: 'lendario', lendario: 'alvorada-2027', nome: 'Alvorada', dificuldade: 3, alvo: 10, unidade: 'dias' },
    { tipo: 'mira', nome: 'Zerar a mira', dificuldade: 2, alvo: 45, unidade: 'questões' },
    { tipo: 'lendario', lendario: 'outro-2030', nome: 'Outro', dificuldade: 3, alvo: 1, unidade: 'dias' }
  ] }))
  expect(n.breves.map((b) => b.tipo)).toEqual(['lendario', 'mira'])
  expect(n.breves[0]!.lendario).toBe('alvorada-2027')
})
it('faixa do brevê', () => {
  expect(faixaDoBreve({ tipo: 'ordem', alvo: 9, unidade: 'blocos', dificuldade: 1 })).toBe('60% FEITO')
  expect(faixaDoBreve({ tipo: 'marcha', alvo: 840, unidade: 'min', dificuldade: 2 })).toBe('RITMO DE ANTES')
  expect(faixaDoBreve({ tipo: 'marcha', alvo: 960, unidade: 'min', dificuldade: 3 })).toBe('RITMO +15%')
  expect(faixaDoBreve({ tipo: 'mira', alvo: 45, unidade: 'questões', dificuldade: 2 })).toBe('45 QUESTÕES')
})
```

```ts
// breves.test.ts
it('todo tipo semanal tem brevê desenhado', () => {
  for (const tipo of [...TIPOS_ANTIGOS, ...TIPOS_NOVOS]) expect(svgBreve({ tipo, nome: 'Nome', texto: '1 X', dificuldade: 2 })).toContain('<svg class="breve"')
})
it('os seis lendários têm nome, ano e versão apagada', () => {
  for (const id of IDS_LENDARIOS) {
    expect(svgLendario({ id })).toContain('2027')
    expect(svgLendario({ id, apagado: true })).toContain('lendario apagada')
  }
  expect(svgLendario({ id: 'folia-2027' })).toContain('PLANTÃO DA FOLIA')
})
```

- [ ] **Step 2:** `pnpm install`, depois `pnpm --filter @pf/core-engine exec vitest run test/colegas.test.ts` e `pnpm --filter @pf/desktop exec vitest run test/breves.test.ts` — FAIL (nomes não existem).
- [ ] **Step 3: implementar.** Portar de `gerar.mjs` para `insignias.ts`: os ícones novos de `IC`, as cores `cobre`, `gelo`, `ameixa` e a função `svgLendario`. No gerador os tipos têm outros nomes: `volta`→`retorno`, `zerar`→`mira`, `marcha`, `ordem`, `cego`→`pontocego`, `fogo`→`volume`, `varredura`, `ronda`, `memoria`, `simulado`→`prova`, `paginas`→`leitura`, `finalizar`→`bandeira`. Nome, ícone, cor e ano de cada lendário vêm da lista `LEND`, numa tabela por `IdLendario` em `insignias.ts`.
- [ ] **Step 4:** os dois testes e `pnpm typecheck` — PASS.
- [ ] **Step 5: commit** `Desafios: tipos novos, arte dos brevês e lendários`.

---

### Tarefa 2: Candidatos dos 12 (regra pura)

**Files:** Modify `packages/core-engine/src/desafios.ts`; Test `packages/core-engine/test/desafios.test.ts` (novo).

**Interfaces — Produces:** `EntradaDesafios` ganha `novos?: EntradaNovos` (opcional, para o banco só preencher na Tarefa 6):

```ts
export type EntradaNovos = {
  /** diasParado: dias completos sem registro antes de hoje; estudouAntes: dias com 30 min nos 14 que terminam no último registro */
  retorno: { diasParado: number; estudouAntes: number }
  /** matérias com 10+ questões nas duas janelas de 28 dias; acertos em fração */
  quedas: { id: string; nome: string; formato: Formato; antes: number; agora: number }[]
  ritmo: { semana: number; media: number; diasDeUso: number } // minutos
  blocos: { atrasados: number; proximos: number } | null // null no Ciclo
  errosPorAssunto: { topicoId: string; disciplinaId: string; titulo: string; erros: number; formato: Formato }[]
  tempo14: { total: number; questoes: number }
  paradas: { id: string; nome: string }[] // vazia com menos de 14 dias de uso
  revisoes: { atrasadas: number; ateOFim: number }
  cards14: { respondidos: number; certos: number }
  simulado: { diasSem: number; editalVisto: number }
  paginas: { semana: number; anterior: number }
  abertos: string[] // assuntos Iniciados há 14+ dias
}
```

Condições, metas e textos (Fácil / Médio / Difícil):

| tipo | condição | alvo, prazo, extra | `texto` (M) | `porque` |
|---|---|---|---|---|
| retorno | diasParado ≥ 4 e estudouAntes ≥ 4 | 2/3/4 dias, 7 | `3 dias seguidos com 30 min, em até 7 dias` | `Você ficou N dias parado. Não precisa compensar nada: só voltar.` |
| mira | antes − agora ≥ 0,10; a maior | 30/45/60 q, 7/7/6; acerto antes−0,05 / antes / min(antes+0,05; 0,95) | `45 questões de X em 7 dias, de volta a 71%` (F: `a até 5 pontos de 71%`; D: `com 76%`) | `X foi de 71% para 58%. Hora de ajustar a pontaria.` |
| marcha | diasDeUso ≥ 35, media ≥ 120, semana ≤ 0,7·media | media × 0,9/1/1,15 arredondada a 30; unidade `min`; 7 | `14h00 de estudo em 7 dias` | `Sua média era 14h por semana; a última teve 8h30.` |
| ordem | blocos ≠ null, atrasados ≥ 3, proximos ≥ 3 | pct 0,6/0,75/0,9; alvo ⌈proximos·pct⌉; `blocos`; 7 | `Cumprir 75% dos blocos dos próximos 7 dias` | `N blocos ficaram para trás na semana. O plano só funciona cumprido.` |
| pontocego | erros ≥ 3; o de mais erros; `topicoId` e `disciplinaId` | 15/20/30 q, 7/6/5; 0,5/0,6/0,7 (+0,1 em `me`) | `20 questões de ASSUNTO em 6 dias, com 60% líquido` (`de acerto` em `me`) | `ASSUNTO já aparece N vezes no seu caderno. Escolha o assunto ao registrar.` |
| volume | total ≥ 300 e questoes < 0,25·total | 80/150/250 q, 10 | `150 questões em 10 dias, de qualquer matéria` | `Só N% do seu tempo foi em questões. A prova cobra o resto.` |
| varredura | paradas ≥ 3; `ids` = todas | min(2/3/4; paradas) `matérias`, 7; porItemMin 30/30/45 | `Estudar 3 das matérias paradas, 30 min cada, em 7 dias` | `A, B e C estão paradas há 14 dias ou mais.` (até 3 nomes) |
| ronda | atrasadas ≥ 3 | min(3/5/7; ateOFim) `revisões`, 7 | `Concluir 5 revisões marcadas em 7 dias` | `N revisões passaram da data. O que não se revê, se perde.` |
| memoria | respondidos ≥ 30 e certos/respondidos < 0,7 | 50/100/150 `cards`, 7; acerto 0,7/0,8/0,85 | `100 cards revistos em 7 dias, com 80% de acerto` | `Você acertou N% dos cards nas últimas duas semanas.` |
| prova | diasSem ≥ 30 e editalVisto ≥ 0,2 | 1 `simulado`, 14/10/7 | `1 simulado lançado em até 10 dias` | `Faz N dias do seu último simulado.` |
| leitura | anterior ≥ 30 e semana ≤ 0,7·anterior | 60/120/200 `páginas`, 7 | `120 páginas em 7 dias` | `Foram N páginas nesta semana, contra M na anterior.` |
| bandeira | abertos ≥ 3; `ids` = abertos | min(1/2/4; abertos) `assuntos`, 10 | `Finalizar 2 assuntos iniciados em 10 dias` | `N assuntos estão abertos há mais de duas semanas.` |

Nomes: os da prévia. `chave`: o tipo; `mira:<disciplina>`; `pontocego:<topico>`. `peso`: 2, e 3 em `mira`. `formato` das questões: o da matéria.

- [ ] **Step 1: testes que falham.** Um `base(novos)` com todos os campos zerados (`blocos: null`, listas vazias) e:

```ts
it('EX-323 Rota de volta só para quem vinha estudando', () => {
  expect(tipos({ retorno: { diasParado: 5, estudouAntes: 6 } })).toContain('retorno')
  expect(tipos({ retorno: { diasParado: 3, estudouAntes: 6 } })).not.toContain('retorno')
  expect(tipos({ retorno: { diasParado: 30, estudouAntes: 3 } })).not.toContain('retorno')
})
it('EX-324 Zerar a mira pede o acerto de antes', () => {
  const d = um('mira', { quedas: [{ id: 'contabilidade', nome: 'Contabilidade', formato: 'ce', antes: 0.71, agora: 0.58 }] })
  expect(d).toMatchObject({ alvo: 45, prazoDias: 7, acerto: 0.71, chave: 'mira:contabilidade', extraMin: 0 })
  expect(tipos({ quedas: [{ id: 'x', nome: 'X', formato: 'ce', antes: 0.6, agora: 0.51 }] })).not.toContain('mira')
})
it('EX-325 Marcha forçada arredonda a média a meia hora', () => {
  expect(um('marcha', { ritmo: { semana: 510, media: 845, diasDeUso: 40 } })).toMatchObject({ alvo: 840, unidade: 'min' })
  expect(tipos({ ritmo: { semana: 600, media: 845, diasDeUso: 40 } })).not.toContain('marcha')
  expect(tipos({ ritmo: { semana: 0, media: 845, diasDeUso: 34 } })).not.toContain('marcha')
})
it('EX-326 Ordem de serviço não existe no Ciclo', () => {
  expect(um('ordem', { blocos: { atrasados: 4, proximos: 11 } })).toMatchObject({ alvo: 9, pct: 0.75 })
  expect(tipos({ blocos: null })).not.toContain('ordem')
})
it('EX-327 cada dificuldade aparece no limite e não antes', () => { /* um par (vale, não vale) para pontocego, volume, varredura, ronda, memoria, prova, leitura, bandeira, nos limites da tabela */ })
it('EX-328 nunca pede mais do que existe', () => {
  expect(um('varredura', { paradas: tres }, 'dificil').alvo).toBe(3)
  expect(um('bandeira', { abertos: ['a', 'b', 'c'] }, 'dificil').alvo).toBe(3)
  expect(um('ronda', { revisoes: { atrasadas: 3, ateOFim: 4 } }).alvo).toBe(4)
})
```

`EX-327` deve ter os `expect` escritos, dois por tipo (no limite e logo abaixo).

- [ ] **Step 2:** `pnpm --filter @pf/core-engine exec vitest run test/desafios.test.ts` — FAIL.
- [ ] **Step 3:** acrescentar os blocos em `candidatosDesafio`, no padrão dos atuais.
- [ ] **Step 4:** `pnpm --filter @pf/core-engine test` — PASS.
- [ ] **Step 5: commit** `Desafios: regras dos 12 novos (EX-323 a EX-328)`.

---

### Tarefa 3: Vaga, descanso e falas (regra pura)

**Files:** Modify `desafios.ts`, `mentor.ts`; Test `test/desafios.test.ts`, `test/mentoria.test.ts`.

**Interfaces — Produces:**

```ts
export const VAGAS = ['semana', 'queda', 'lendario'] as const
export type Vaga = (typeof VAGAS)[number]
/** chaves oferecidas nas 3 semanas anteriores; `semana` é o domingo ISO */
export function emDescanso(ofertas: { chave: string; semana: string }[], semana: string): Set<string>
export function candidatosDaVaga(cs: Candidato[], vaga: 'semana' | 'queda', o: { modoAtraso: boolean; fora: Set<string> }): Candidato[]
// MomentoDesafio ganha 'queda' e 'lendario'
```

Vaga `semana`: todos, menos os de `fora`; em Modo Atraso, nenhum. Vaga `queda`: só `TIPOS_DE_QUEDA`, menos `fora`, com pesos retorno 4, mira 3, marcha 2, ordem 2; em Modo Atraso só `retorno`. `sortearDesafio` não muda. Falas (F/M/D): queda `Vi uma queda. Que tal recuperar?` / `Percebi uma queda. Topa buscar de volta?` / `Você caiu. Recupere.` (expressão `cobrando`); lendario `Uma chance que não volta. Vamos juntos.` / `Lendário aberto. É agora ou nunca.` / `Lendário aberto. Perdeu, não volta.` (`neutro`).

- [ ] **Step 1: testes que falham**

```ts
it('EX-329 o desafio volta na quarta semana', () => {
  const o = [{ chave: 'semana', semana: '2027-01-03' }]
  expect(emDescanso(o, '2027-01-24').has('semana')).toBe(true)
  expect(emDescanso(o, '2027-01-31').has('semana')).toBe(false)
})
it('EX-330 a vaga da queda, e o Modo Atraso', () => {
  const todos = [cand('questoes'), cand('retorno'), cand('mira'), cand('volume')]
  const t = (v: 'semana' | 'queda', modoAtraso: boolean, fora: string[] = []) => candidatosDaVaga(todos, v, { modoAtraso, fora: new Set(fora) }).map((c) => c.desafio.tipo)
  expect(t('queda', false)).toEqual(['retorno', 'mira'])
  expect(t('queda', true)).toEqual(['retorno'])
  expect(t('semana', true)).toEqual([])
  expect(t('semana', false, ['mira'])).toEqual(['questoes', 'retorno', 'volume'])
})
```

- [ ] **Steps 2–4:** rodar e ver falhar; implementar; `pnpm --filter @pf/core-engine test` — PASS.
- [ ] **Step 5: commit** `Desafios: vaga da queda e descanso de 4 semanas (EX-329, EX-330)`.

---

### Tarefa 4: Lendários (regra pura)

**Files:** Create `packages/core-engine/src/lendarios.ts` (exportar no `index.ts`); Test `test/lendarios.test.ts`.

**Interfaces — Produces:**

```ts
export type Parte = { feito: number; alvo: number; unidade: 'dias' | 'dias seguidos' | 'min' | 'questões' | 'simulado' }
export type Lendario = { id: IdLendario; nome: string; inicio: string; fim: string; texto: string; meta: string; partes: { o: 'dias' | 'sequencia' | 'minutos' | 'questoes' | 'simulados'; alvo: number; minimoDia?: number }[] }
export const LENDARIOS: readonly Lendario[]
export function medirLendario(l: Lendario, r: { minutosPorDia: Record<string, number>; questoes: number; simulados: number }): { partes: Parte[]; cumprido: boolean }
```

`texto` e `meta`: da lista `LEND` do gerador. Datas de 2027 e partes: alvorada 01-10..01-23, `dias` 10 e `minutos` 1200; folia 02-06..02-10, `sequencia` 5 e `minutos` 600; tiradentes 04-01..04-21, `minutos` 1260 e `questoes` 210; inverno 07-01..07-31, `questoes` 1000; setembro 09-01..09-07, `sequencia` 7 com `minimoDia` 60; guarda 12-20..12-31, `dias` 10 e `simulados` 1. `minimoDia` padrão: `MIN_DIA_ESTUDADO`. `sequencia` usa `maiorSequencia`.

- [ ] **Step 1: testes que falham**

```ts
const l = (id: IdLendario) => LENDARIOS.find((x) => x.id === id)!
it('EX-331 Alvorada pede as duas partes', () => {
  const dias = (n: number, min: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`2027-01-${10 + i}`, min]))
  expect(medirLendario(l('alvorada-2027'), { minutosPorDia: dias(10, 120), questoes: 0, simulados: 0 }).cumprido).toBe(true)
  const curto = medirLendario(l('alvorada-2027'), { minutosPorDia: dias(10, 60), questoes: 0, simulados: 0 })
  expect(curto.cumprido).toBe(false)
  expect(curto.partes).toEqual([{ feito: 10, alvo: 10, unidade: 'dias' }, { feito: 600, alvo: 1200, unidade: 'min' }])
  expect(medirLendario(l('alvorada-2027'), { minutosPorDia: { ...dias(9, 133), '2027-01-19': 29 }, questoes: 0, simulados: 0 }).partes[0]!.feito).toBe(9)
})
it('EX-332 Sete de setembro pede 7 dias seguidos com 1h', () => {
  const semana = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`2027-09-0${i + 1}`, 60]))
  expect(medirLendario(l('setembro-2027'), { minutosPorDia: semana, questoes: 0, simulados: 0 }).cumprido).toBe(true)
  expect(medirLendario(l('setembro-2027'), { minutosPorDia: { ...semana, '2027-09-04': 59 }, questoes: 0, simulados: 0 }).partes[0]!.feito).toBe(3)
})
```

- [ ] **Steps 2–4:** falhar, implementar, passar.
- [ ] **Step 5: commit** `Desafios: os lendários de 2027 (EX-331, EX-332)`.

---

### Tarefa 5: Banco — vaga, queda, descanso

**Files:** Modify `packages/database/src/schema.ts`, `mentoria.ts`; Create `migrations/0024_*.sql` (gerada); Test `packages/database/test/desafios.test.ts` (novo, mesmo preparo de `mentoria.test.ts`).

**Interfaces:**
- Consumes: Tarefas 3 e 4.
- Produces:

```ts
type DesafioVisao = { /* atual */ vaga: Vaga; partes?: Parte[] }
type LendarioVisao = { id: IdLendario; nome: string; inicio: string; fim: string; texto: string; meta: string; estado: 'por_abrir' | 'aberto' | 'ganho' | 'encerrado'; partes: Parte[]; ganhoEm: string | null }
type DesafiosVisao = { atual: DesafioVisao | null; queda: DesafioVisao | null; lendarios: LendarioVisao[]; cumpridos: DesafioVisao[] }
```

`atual` é a vaga `semana`. Nesta tarefa `lendarios` sai `[]`.

Esquema: `vaga: text('vaga', { enum: VAGAS }).notNull().default('semana')`; sai o `.unique()` de `semana`; entra `uniqueIndex('desafios_vaga_semana').on(t.vaga, t.semana)`. Exportar `LendarioVisao` por `canais.ts` como as outras.

`lerDesafios`: cada vaga tem o seu "em andamento" e o seu "da semana". Oferece `semana` como hoje; depois `queda` (a lista `fora` inclui a chave da `semana` desta semana). Semente `${semana}:${vaga}:0` na queda; a da `semana` continua `${semana}:0`. `fora` = `emDescanso` sobre todas as linhas, mais as chaves desta semana. `trocarDesafio` sorteia dentro de `candidatosDaVaga` da linha, evitando a atual (semente `…:1`).

Nada é oferecido, em vaga nenhuma, antes de o onboarding ser concluído. Os candidatos da queda só existem com a Tarefa 6; aqui a vaga é testada com linhas inseridas.

- [ ] **Step 1: testes que falham**

```ts
it('oferta velha de queda não aparece nem segura a vaga', async () => {
  inserirLinha({ vaga: 'queda', semana: '2026-11-29', status: 'oferta' })
  expect((await lerDesafios(b, AGORA)).queda).toBeNull()
})
it('EX-333 a migração mantém os desafios antigos', () => {
  // migrar até a 0023, inserir uma linha, migrar o resto
  expect(linha.vaga).toBe('semana')
})
it('trocar fica na vaga e o recusado descansa 4 semanas', async () => { /* recusa em AGORA; em +7, +14 e +21 dias a chave não volta */ })
```

- [ ] **Step 2:** `pnpm --filter @pf/database exec vitest run test/desafios.test.ts` — FAIL.
- [ ] **Step 3:** `pnpm --filter @pf/database migracao:gerar`; conferir que o SQL só tem `DROP INDEX`, `ALTER TABLE ... ADD` e `CREATE UNIQUE INDEX` (sem recriar a tabela). Implementar.
- [ ] **Step 4:** `pnpm --filter @pf/database test` — PASS. O teste "prazo vencido encerra sem punição" de `mentoria.test.ts` pode sortear outro por causa do descanso: ajustar o preparo, não a regra.
- [ ] **Step 5: commit** `Desafios: vaga e descanso no banco (migração 0024, EX-333)`.

---

### Tarefa 6: Banco — números e medida dos 12

**Files:** Modify `mentoria.ts`, `extras.ts`; Test `test/desafios.test.ts`.

**Interfaces — Consumes:** `EntradaNovos`, `emDescanso`, `candidatosDaVaga`.

`entradaDosDesafios` preenche `novos`. Fontes: minutos e dias = `study_sessions` de qualquer origem; `blocos` = `null` se `planejamentoAtivo(b)?.modo` é Ciclo, senão `meta_items` `kind='activity'` sem `desafio_id` (atrasados: data nos 7 dias até ontem e não concluídos; proximos: data de hoje a +6); erros = `caderno_erros` dos últimos 28 dias com `topic_id` não excluído; paradas = `planejamentoAtivo(b).disciplinas`; revisões = `revisao_marcada = 1 and status = 'pendente'`; `cards14` e medida de `memoria` = primeira resposta de cada card no dia, `fora_da_conta = 0`, certa = `certa`, ou `rating > 1` quando `certa` é nulo; `editalVisto` e `abertos` = `situacaoDoAssunto` com `evidenciasDosAssuntos`, só tópicos do edital não excluídos (há 14 dias: o registro mais antigo do assunto, ou a marca).

Janelas (dias de estudo): `quedas` = `hoje−27..hoje` contra os 28 anteriores, no formato padrão; `ritmo.semana` = `hoje−7..hoje−1`, `media` = soma de `hoje−35..hoje−8` ÷ 4, `diasDeUso` desde `inicioUso`; `paginas` = `hoje−7..hoje−1` contra `hoje−14..hoje−8`; `tempo14`, `cards14` e `paradas` = `hoje−13..hoje` (questões = sessão com placar, ou tipo `questoes` ou `teste`); `errosPorAssunto` = 28 dias; `diasSem` = desde o último simulado, ou desde `inicioUso` se não há nenhum.

Medida (`medir`), sempre `created_at >= aceito` e dentro do prazo: retorno = maior sequência de dias com 30 min; mira = como `questoes`; pontocego = idem, por `topic_id`; marcha = soma de minutos; ordem = blocos concluídos com data entre o aceite e o prazo; volume = soma de questões; varredura = quantas de `ids` somam `porItemMin`; ronda = revisões marcadas concluídas; memoria = respostas e acerto; prova = simulados; leitura = soma de `page_count`; bandeira = quantos de `ids` estão Finalizados.

`aceitarDesafio` de `ordem` refaz `alvo` = ⌈blocos de hoje a +6 × pct⌉ e grava em `dados_json`.

`retirarDesafios(b, id, agora)` passa a casar `disciplinaId`, `topicoId` ou um item de `ids`; chamar também em `excluirAssunto`.

- [ ] **Step 1: testes que falham**

```ts
it('EX-334 duas ofertas na semana quando há queda, e não três', async () => {
  // uma matéria com 20 certas de 20 há 40 dias e 4 de 20 ontem: ponto fraco e queda
  const v = await lerDesafios(b, AGORA)
  expect(v.atual!.status).toBe('oferta')
  expect(v.queda!.status).toBe('oferta')
  expect(v.queda!.desafio.chave).not.toBe(v.atual!.desafio.chave)
  await lerDesafios(b, mais(24))
  expect(linhas()).toHaveLength(2)
})
it('EX-335 cada novo conta só o feito depois do aceite', async () => { /* para cada um dos 12: linha aceita inserida com o desafio do tipo; um registro antes do aceite (não conta) e um depois (conta); expect de `feito` */ })
it('excluir o assunto ou a matéria retira o desafio dele', async () => { /* pontocego por topicoId, bandeira e varredura por ids: status 'recusado' */ })
it('Ordem de serviço fixa o total no aceite', async () => { /* 8 blocos à frente, Médio: alvo 6; concluir 6 cumpre */ })
```

Os 12 `expect` de `EX-335` são escritos um a um, com o número esperado.

- [ ] **Steps 2–4:** falhar; implementar (se `mentoria.ts` passar de ~400 linhas, levar coleta e medida para `desafios-medidas.ts`); `pnpm --filter @pf/database test` e `pnpm --filter @pf/servicos test` — PASS.
- [ ] **Step 5: commit** `Desafios: medidas dos 12 novos (EX-334, EX-335)`.

---

### Tarefa 7: Banco — lendários

**Files:** Modify `mentoria.ts`; Test `test/desafios.test.ts`.

**Interfaces — Consumes:** `LENDARIOS`, `medirLendario`. **Produces:** `DesafiosVisao.lendarios` com os 6.

Registros que valem: `dia_estudo` dentro de `inicio..fim` **e** `diaDeEstudo(created_at) <= fim`; simulado: `data` no período e criado até `fim`. Linha: `id = 'lendario:<id>'`, `vaga='lendario'`, `semana = inicio`, `status='aceito'`, `aceito_em = inicio`, `termina_em = fim`, dados com `tipo:'lendario'`, `dificuldade:3`, `alvo` e `unidade` da 1ª parte. Criar na leitura se `inicio <= hoje <= fim`, ou se `hoje > fim` e a meta foi cumprida; só com o onboarding concluído; Modo Atraso não impede. `encerrarDesafios` usa `medirLendario` para essas linhas. Trocar e recusar já rejeitam (status não é `oferta`).

- [ ] **Step 1: testes que falham** (`inicioUso` e registros de janeiro de 2027):

```ts
it('EX-336 o que foi registrado desde a abertura conta, mesmo visto depois', async () => {
  await estudar({ dias: 10, min: 120, desde: '2027-01-10' }) // sem ler desafios
  const v = await lerDesafios(b, '2027-01-19T23:00:00.000Z')
  expect(v.lendarios[0]).toMatchObject({ id: 'alvorada-2027', estado: 'ganho' })
  expect(v.cumpridos.map((d) => d.id)).toContain('lendario:alvorada-2027')
})
it('EX-337 lançar depois do prazo não ganha', async () => {
  // 10 dias com data em janeiro, gravados em 2027-01-25
  expect((await lerDesafios(b, '2027-01-25T13:00:00.000Z')).lendarios[0]!.estado).toBe('encerrado')
})
it('estados por data', async () => {
  const v = await lerDesafios(b, '2027-02-07T13:00:00.000Z')
  expect(v.lendarios.map((l) => l.estado)).toEqual(['encerrado', 'aberto', 'por_abrir', 'por_abrir', 'por_abrir', 'por_abrir'])
})
```

- [ ] **Steps 2–4:** falhar; implementar; `pnpm --filter @pf/database test` — PASS.
- [ ] **Step 5: commit** `Desafios: lendários no banco (EX-336, EX-337)`.

---

### Tarefa 8: Telas

**Files:** Modify `componentes/desafio.tsx`, `componentes/premio.tsx`, `telas/Briefing.tsx`, `telas/Conquistas.tsx`, `telas/Perfil.tsx` (só se o `Breve` pedir), `estilos.css` (todos em `apps/desktop/src/renderer/src/`), `apps/web/scripts/conquistas-de-teste.mjs`.

**Interfaces — Consumes:** `DesafiosVisao` (Tarefa 5), `Breve`, `svgLendario`.

- `CartaDesafio`: na vaga `queda`, sobretítulo `Segundo desafio da semana · o Coruja viu uma queda` (sem `atual`: `O Coruja viu uma queda`) e a fala `queda`. Unidade `min` aparece em horas, com o formatador de duração que o app já usa.
- `CartaLendario({ l }: { l: LendarioVisao })`, novo: `Lendário · termina em 23 de janeiro e não volta`, nome, `4 de 10 dias · 8h de 20h`, uma barra (média das frações de cada parte, cada uma até 100%), arte `svgLendario`. Sem botões.
- Início, nesta ordem: lendários `aberto`, `atual`, `queda` (oferta ou aceito). Cumprido da semana ou da queda: a linha "Ver o brevê" de hoje.
- Conquistas > Desafios: os quadros em andamento; `Lendários de 2027` com os 6 (`ganho em DD/MM/AAAA`, `em andamento`, `encerrado`, `ainda não abriu`; só o ganho e o aberto com cor); os cumpridos. Subtítulo: `Até dois por semana, e os lendários de data marcada`. Vazio: `Nenhum desafio agora. Ele sai no domingo, ou quando o Coruja vê uma queda.`
- Comemoração: cada cumprido não celebrado entra na fila uma vez, identificado pelo `id` (hoje é pelo título, e o segundo se perde).
- `conquistas-de-teste.mjs`: a visão falsa ganha `queda`, os 6 `lendarios` (um `aberto`, um `ganho`) e um cumprido de tipo novo.

- [ ] **Step 1:** implementar os itens acima.
- [ ] **Step 2:** `pnpm typecheck` e `pnpm test` — PASS.
- [ ] **Step 3:** `$env:PARTES='conquistas'; pnpm --filter @pf/web fumaca` — PASS; abrir as capturas e conferir Início e Conquistas nos dois temas, contra a prévia. `Remove-Item Env:PARTES`.
- [ ] **Step 4: commit** `Desafios: telas do segundo desafio e dos lendários`.

---

### Tarefa 9: Documentos e conferência final

**Files:** `SPEC.md` (6.25: vaga, descanso, tabela dos 12, lendários, EX-323 a EX-337; 4.15: o subtítulo), `ajuda/artigos.ts` ("Desafio da semana": até dois, descanso, lendários), `apps/web/novidades.json` (topo), a parte `conquistas` da `fumaca-web.mjs`.

- [ ] **Step 1:** escrever SPEC e Ajuda. Novidades `1.19.0`:
  - `novidade`: `O Coruja tem 12 desafios novos e, quando percebe uma queda, oferece um segundo na semana.`
  - `novidade`: `Desafios lendários de 2027: data marcada, brevê próprio e sem volta. O primeiro, Alvorada, vai de 10 a 23 de janeiro.`
  - `melhoria`: `O mesmo desafio só volta depois de 4 semanas.`
- [ ] **Step 2:** na fumaça, afirmar na aba Desafios o título `Lendários de 2027` e 6 artes `svg.lendario`.
- [ ] **Step 3:** `pnpm test`, `pnpm typecheck`, `pnpm --filter @pf/web fumaca`, `pnpm --filter @pf/web fumaca:toque` — tudo PASS. Falhou: corrigir, repetir a parte, depois a completa.
- [ ] **Step 4: commit** `Desafios: SPEC, Ajuda, novidades e fumaça (web 1.19.0)`.

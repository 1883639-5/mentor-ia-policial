# Detalhes do cronograma atual: plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:executing-plans (ou superpowers:subagent-driven-development) e siga tarefa a tarefa. Os passos usam `- [ ]`.

**Situação:** desenho e prévia aprovados pelo usuário em 2026-12-29. Plano aguardando a revisão dele. Nada implementado.

**Objetivo:** um botão no Cronograma abre uma janela que diz qual é o cronograma atual, quais matérias entram, quanto cada uma ocupa e quanto já foi estudado.

**Arquitetura:** a conta é uma função pura em `core-engine`. `packages/database` junta os dados e `packages/servicos` expõe um canal só de leitura. A tela só mostra; os textos ficam num módulo sem React, para serem testados.

**Tecnologia:** TypeScript, Vitest, `node:sqlite`, React + Tailwind v4, Playwright. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-29-detalhes-do-cronograma-design.md`. **Prévia aprovada:** `docs/design/previas/detalhes-do-cronograma/index.html`. Leia os dois antes de começar.

## Restrições gerais

- Tamanho **médio** (CLAUDE.md), só web: web **1.18.0**, SPEC **6.41**, exemplos **EX-315 a EX-321**. Sem coluna e sem migração. Antes de começar, confira na `origin/main` se algum desses números já foi usado; se foi, avance.
- Parte do ramo `detalhes-do-cronograma`. Commits locais; **push, PR e publicação só a pedido do usuário**.
- `core-engine` sem I/O nem `Date.now()`. Regra: teste primeiro, com o `EX-xx` no nome.
- Só pelos tokens de tema; celular só por `celular:` e `toque:`. Contraste mínimo 4,5:1. Classes copiadas da prévia.
- A janela não muda nada: nenhum botão além de Fechar.
- O Windows não ganha o botão (`recursos().detalhesCronograma`).

## Pontos de atenção

1. **Matéria em espera com bloco "Seu"** (6.16): tem linha própria com proporção e não aparece em "Em espera". Teste na tarefa 1 (EX-319).
2. **Arena e simulado de matéria do plano:** contam em "Outros estudos", não na matéria, e o total continua igual ao de Painéis. Tarefas 1 e 2.
3. **Ciclo com mais estudo que a volta** (3h numa matéria de 2h por volta): a tabela mostra os dois valores, e a barra da volta para em 100%. Tarefas 1 e 3.
4. **Pessoa sem planejamento criado:** a janela abre, com todas as matérias e sem "Criado em". Tarefas 2 e 3 (EX-321).
5. **Estudar com a janela fechada e abrir de novo:** os números vêm novos, porque a leitura é feita a cada abertura. Tarefa 5.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `packages/core-engine/src/detalhes-cronograma.ts` (novo) | a conta |
| `packages/database/src/detalhes-cronograma.ts` (novo) | junta planejamento, blocos, volta, registros e disponibilidade |
| `packages/servicos/src/canais.ts`, `tratadores.ts` | canal `cronogramaDetalhes` e recurso `detalhesCronograma` |
| `apps/web/src/ponte.ts` | liga o recurso |
| `apps/desktop/src/renderer/src/detalhes-cronograma-textos.ts` (novo) | textos e fatos |
| `apps/desktop/src/renderer/src/componentes/detalhes-cronograma.tsx` (novo) | a janela |
| `apps/desktop/src/renderer/src/telas/Semana.tsx` | botão e "por dia" na linha do alto |

---

### Tarefa 1: a conta (`core-engine`)

**Arquivos:** criar `packages/core-engine/src/detalhes-cronograma.ts`, exportar em `src/index.ts`, testar em `test/detalhes-cronograma.test.ts`.

**Entrega:**

```ts
export type EntradaDetalhes = {
  materias: { id: string; nome: string; ativa: boolean; extra: boolean }[]
  /** blocos do período, com os da bandeja; sem aprofundamento */
  blocos: { disciplinaId: string; minutos: number; /** reforço ou revisão marcada */ aParte: boolean; naBandeja: boolean }[]
  /** só no Ciclo: minutos por matéria na volta em curso; manda na proporção no lugar dos blocos */
  volta: { disciplinaId: string; minutos: number }[] | null
  /** registros com dia >= inicio */
  registros: { disciplinaId: string; dia: string; minutos: number; source: string }[]
  inicio: string; fim: string; hoje: string
}
export type LinhaDetalhe = { id: string; nome: string; extra: boolean; pct: number; previstoMin: number; estudadoMin: number }
export type ContaDetalhes = {
  linhas: LinhaDetalhe[]; previstoMin: number; estudadoMin: number; outrosMin: number
  mediaMin: number | null; diasComEstudo: number; diasPassados: number; diasRestantes: number
  aParteMin: number; bandejaMin: number; emEspera: string[]
}
export function detalharCronograma(e: EntradaDetalhes): ContaDetalhes
/** o "4h30 de 26h15" do alto da tela: sem aprofundamento, feito = concluído */
export function programadoDoCronograma(itens: { kind: string; status: string; duracaoMin: number }[]): { feitoMin: number; totalMin: number }
```

**Decisões:**
- Têm linha as matérias ativas e as que têm minutos previstos. Ordem: previsto do maior para o menor; no empate, a ordem de `materias`. `pct` por `porcentagens` (`divisao.ts`), já nessa ordem.
- `estudadoMin` da linha soma os registros da matéria, menos os de `source` `arena` e `simulado`. Esses, e os de matéria sem linha, vão para `outrosMin`. `estudadoMin` do total é tudo.
- `mediaMin` = total ÷ `diasComEstudo`, arredondado; `null` sem estudo. `diasPassados` conta hoje. Registro com 0 min não conta dia.
- `aParteMin` e `bandejaMin` só no modo Por dia; no Ciclo, 0. `bandejaMin` não inclui os `aParte`.
- `emEspera`: nomes das matérias sem linha.

- [ ] **1. Testes que falham**

```ts
const base = { volta: null, registros: [], inicio: '2026-12-26', fim: '2027-01-09', hoje: '2026-12-29' }
const m = (id: string, ativa = true) => ({ id, nome: id.toUpperCase(), ativa, extra: false })
const bl = (disciplinaId: string, minutos: number, x = {}) => ({ disciplinaId, minutos, aParte: false, naBandeja: false, ...x })
const reg = (disciplinaId: string, dia: string, minutos: number, source = 'manual') => ({ disciplinaId, dia, minutos, source })

it('EX-315: a proporção é inteira, soma 100 e vai da maior para a menor', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
  const r = detalharCronograma({ ...base, materias: ids.map((i) => m(i)), blocos: [270, 255, 210, 210, 210, 210, 210].map((n, i) => bl(ids[i]!, n)) })
  expect(r.linhas.map((l) => l.pct)).toEqual([17, 16, 14, 14, 13, 13, 13])
  expect(r.previstoMin).toBe(1575)
})
it('EX-316: no Ciclo a proporção é a da volta, e o estudado soma todas as voltas', () => {
  const r = detalharCronograma({ ...base, materias: [m('a'), m('b')], blocos: [bl('a', 600)], volta: [{ disciplinaId: 'a', minutos: 120 }, { disciplinaId: 'b', minutos: 120 }], registros: [reg('a', '2026-12-26', 120), reg('a', '2026-12-28', 60)] })
  expect(r.linhas[0]).toMatchObject({ id: 'a', pct: 50, previstoMin: 120, estudadoMin: 180 })
})
it('EX-317: matéria em espera, Arena e simulado viram Outros estudos, e o total bate', () => {
  const r = detalharCronograma({ ...base, materias: [m('a'), m('z', false)], blocos: [bl('a', 60)], registros: [reg('a', '2026-12-26', 30), reg('z', '2026-12-26', 60), reg('a', '2026-12-28', 10, 'arena'), reg('a', '2026-12-28', 20, 'simulado')] })
  expect([r.linhas[0]!.estudadoMin, r.outrosMin, r.estudadoMin]).toEqual([30, 90, 120])
  expect(r.emEspera).toEqual(['Z'])
})
it('EX-318: reforço e revisão marcada ficam fora da proporção e são somados à parte', () => {
  const r = detalharCronograma({ ...base, materias: [m('a'), m('b')], blocos: [bl('a', 60), bl('b', 60), bl('a', 30, { aParte: true })] })
  expect(r.linhas.map((l) => l.pct)).toEqual([50, 50])
  expect(r.aParteMin).toBe(30)
})
it('EX-319: matéria em espera com bloco Seu ganha linha', () => {
  const r = detalharCronograma({ ...base, materias: [m('a'), m('z', false)], blocos: [bl('a', 60), bl('z', 60)], registros: [reg('z', '2026-12-29', 60)] })
  expect(r.linhas.map((l) => l.id)).toEqual(['a', 'z'])
  expect([r.emEspera, r.outrosMin]).toEqual([[], 0])
})
it('EX-320: dias com estudo, dias que faltam e média; sem estudo não há média', () => {
  const r = detalharCronograma({ ...base, materias: [m('a')], blocos: [bl('a', 60)], registros: [reg('a', '2026-12-26', 120), reg('a', '2026-12-28', 150), reg('a', '2026-12-29', 45)] })
  expect([r.diasComEstudo, r.diasPassados, r.diasRestantes, r.mediaMin]).toEqual([3, 4, 11, 105])
  expect(detalharCronograma({ ...base, materias: [m('a')], blocos: [] })).toMatchObject({ mediaMin: null, estudadoMin: 0, linhas: [{ pct: 0 }] })
})
it('o bloco na bandeja entra na proporção e é somado à parte', () => {
  const r = detalharCronograma({ ...base, materias: [m('a')], blocos: [bl('a', 60), bl('a', 30, { naBandeja: true })] })
  expect([r.previstoMin, r.bandejaMin]).toEqual([90, 30])
})
it('programado: sem aprofundamento, e feito é só o concluído', () => {
  const i = (kind: string, status: string, duracaoMin: number) => ({ kind, status, duracaoMin })
  expect(programadoDoCronograma([i('activity', 'concluido', 60), i('reinforcement', 'pendente', 30), i('deepening', 'concluido', 90)])).toEqual({ feitoMin: 60, totalMin: 90 })
})
```

- [ ] **2.** `pnpm --filter @pf/core-engine exec vitest run test/detalhes-cronograma.test.ts` → falha, função inexistente.
- [ ] **3.** Implementar as duas funções.
- [ ] **4.** Mesmo comando → passa.
- [ ] **5.** Commit: `Detalhes do cronograma: a conta (EX-315 a EX-320)`.

### Tarefa 2: leitura e canal

**Arquivos:** criar `packages/database/src/detalhes-cronograma.ts` (exportar em `index.ts`) e `packages/database/test/detalhes-cronograma.test.ts`; mudar `packages/servicos/src/canais.ts`, `tratadores.ts`, `test/tratadores.test.ts`, `apps/web/src/ponte.ts`, `apps/web/test/ponte.test.ts`.

**Usa:** `detalharCronograma`, `programadoDoCronograma` (tarefa 1); `lerSemanaCompleta`, `lerPlanejamento`, `lerTempo`, `planejamentoAtivo`.

**Entrega:**

```ts
export type DetalhesCronograma = ContaDetalhes & {
  modo: ModoPlano; conteudo: ConteudoPlano
  /** início do planejamento; null sem planejamento criado */
  criadoEm: string | null
  inicio: string; fim: string; hoje: string
  blocoMin: number; maxMateriasDia: number | null
  /** soma dos 7 dias */
  semanaMin: number
  horariosFixos: boolean
  /** Por dia */
  programado: { feitoMin: number; totalMin: number } | null
  /** Ciclo */
  volta: { numero: number; feitoMin: number; totalMin: number; sessoesFeitas: number; sessoes: number; ordemDaPessoa: boolean } | null
}
export async function lerDetalhesCronograma(b: Banco, agora: string): Promise<DetalhesCronograma>
```

Canal: `cronogramaDetalhes: 'cronograma:detalhes'`; `cronogramaDetalhes(): Promise<Resposta<DetalhesCronograma>>`; tratador só lê, sem `motor.mudou()`. Recurso: `detalhesCronograma?: boolean`, com o comentário "a janela Detalhes do cronograma (SPEC 6.41); só na web".

**Decisões:** blocos = `s.itens` + `s.bandeja`, sem `deepening`; `aParte` = `reinforcement` ou `revisaoMarcada`. Volta: `ciclo.resumo` (`previstoMin`, `feitoMin`) e `ciclo.sequencia`; `ordemDaPessoa` = `ordemGuardada === 'ligada'`. Sem planejamento: `padrao.modo`, `padrao.conteudo`. `blocoMin` nulo vira `BLOCO_MIN`. `programado` recebe `s.itens`, sem a bandeja, como o alto da tela.

- [ ] **1. Testes que falham** no banco (preparo igual ao de `anotacao.test.ts`):
  - Por dia, Livre, duas matérias, `registrarTempo` de 30 min numa delas: `modo`, `conteudo`, `criadoEm` certos; `volta` nulo; soma dos `pct` = 100; `estudadoMin` igual ao `totalMin` de `painelTipos(b, 'cronograma', agora)`.
  - Com bateria e registro numa matéria em espera: `outrosMin` > 0 e a igualdade com `painelTipos` continua.
  - Ciclo, Mentor: `programado` nulo; `volta.totalMin` = soma de `ciclo.resumo[].previstoMin`; `volta.sessoes` = `ciclo.sequencia.length`.
  - `EX-321: sem planejamento criado` → `modo: 'cronograma'`, `conteudo: 'mentor'`, `criadoEm: null`, `emEspera: []`.
  - Registro do dia anterior ao começo do cronograma não conta.
- [ ] **2.** `pnpm --filter @pf/database exec vitest run test/detalhes-cronograma.test.ts` → falha.
- [ ] **3.** Implementar a leitura; rodar de novo → passa.
- [ ] **4.** Teste em `tratadores.test.ts`: o canal responde `ok: true` e `motor.mudancas` não muda. Pôr `detalhesCronograma: true` no esperado de `ponte.test.ts`. Rodar os dois arquivos → falham; ligar canal, tratador e recurso → passam.
- [ ] **5.** `pnpm typecheck` e commit: `Detalhes do cronograma: leitura e canal`.

### Tarefa 3: textos

**Arquivos:** criar `apps/desktop/src/renderer/src/detalhes-cronograma-textos.ts`; testar em `apps/desktop/test/detalhes-cronograma-textos.test.ts`.

**Entrega:**

```ts
export function modeloDe(d: Pick<DetalhesCronograma, 'modo' | 'conteudo'>): { titulo: string; explica: string }
export type Caixa = { rotulo: string; valor: string; sub: string | null; /** 0 a 100 */ barra?: number }
export function caixasDe(d: DetalhesCronograma): Caixa[]
export function fatosDe(d: DetalhesCronograma): [string, string][]
/** a linha abaixo da tabela; null sem nada a dizer */
export function foraDaTabela(d: Pick<DetalhesCronograma, 'aParteMin' | 'bandejaMin'>): string | null
```

**Textos exatos:**

| Combinação | Título | Frase |
|---|---|---|
| Por dia, livre | Por dia · Livre | Os blocos ficam em dias marcados. O app reserva o tempo de cada matéria, e você decide o assunto. |
| Por dia, mentor | Por dia · O Mentor escolhe | Os blocos ficam em dias marcados. O Mentor escolhe o assunto de cada um. |
| Ciclo, livre | Ciclo · Livre | As matérias giram em sequência, sem dia marcado. O app reserva o tempo de cada uma, e você decide o assunto. |
| Ciclo, mentor | Ciclo · O Mentor escolhe | As matérias giram em sequência, sem dia marcado. O Mentor escolhe o assunto de cada sessão. |

- **Caixas:** "Tempo estudado" (`5h15`, "média de 1h45 por dia estudado"; sem estudo, `0 min` e `sub: null`); "Programado já feito" (`17%`, "4h30 de 26h15") ou "Volta 1" (`38%`, "4h45 de 12h30 · 4 de 14 sessões"), com barra até 100; "Dias com estudo" (`3 de 4`, "faltam 11 dias para o fim", "falta 1 dia para o fim" ou "termina hoje").
- **Fatos, nesta ordem:** Período ("26/12 a 09/01 · 15 dias"), Hoje ("dia 4 de 15"), Criado em ("26/12/2026", some se nulo), Próximo cronograma (dia seguinte ao fim), Blocos (`duracaoCurta`), Matérias por dia ("até 2" ou "sem limite"), Tempo disponível ("14h00 por semana") e, por último, Horários ("fixos" ou "quantidade por dia") no Por dia, ou Ordem da volta ("a sua" ou "a do Mentor") no Ciclo.
- **Fora da tabela:** "Reforços e revisões marcadas somam 30 min e ficam fora da proporção." e "Na bandeja, sem dia: 1h00." Com os dois, separadas por espaço.

- [ ] **1.** Testes com os valores acima: as quatro combinações; caixas dos dois modos com os números da prévia; volta com 180 de 120 min → barra 100; singular, "termina hoje" e sem estudo; fatos sem "Criado em"; `foraDaTabela` nos quatro casos.
- [ ] **2.** `pnpm --filter @pf/desktop exec vitest run test/detalhes-cronograma-textos.test.ts` → falha; implementar → passa.
- [ ] **3.** Commit: `Detalhes do cronograma: textos`.

### Tarefa 4: a janela e o botão

**Arquivos:** criar `apps/desktop/src/renderer/src/componentes/detalhes-cronograma.tsx`; mudar `telas/Semana.tsx`.

**Entrega:** `export function JanelaDetalhes({ onFechar }: { onFechar(): void })`: lê `pf('cronogramaDetalhes')` ao montar; enquanto lê, `<div aria-busy="true" className="h-64" />`; com erro, `avisar('erro', e.message)` e fecha.

- [ ] **1.** Janela com `Modal titulo="Detalhes do cronograma atual" largura={720} focoNaCaixa`, na ordem da prévia: modelo, caixas, Matérias, Como foi montado. Classes copiadas da prévia.
  - Colunas: Matéria, Proporção, "Previsto" (Por dia) ou "Por volta" (Ciclo), Estudado. No celular "Proporção" vira "%", sem barra.
  - A barra é proporcional à maior matéria, sem trilho atrás.
  - Extra: "fora do edital" ao lado do nome, em `text-mu`.
  - "Outros estudos" antes do Total, só com `outrosMin > 0`, com proporção e previsto vazios ("—").
  - Abaixo da tabela: `foraDaTabela` e "**Em espera, fora deste cronograma:** …", cada um só quando existe.
- [ ] **2.** `Semana.tsx`: botão **Detalhes do cronograma** (ícone `Info`, 15) à direita do título e, no celular, na largura toda abaixo do período, só com `recursos().detalhesCronograma`. Markup do `header` como na prévia.
- [ ] **3.** Linha sob o título: "por dia" antes do conteúdo quando há planejamento e não é Ciclo. Trocar a conta de `total` e `feitos` por `programadoDoCronograma(s.itens)`.
- [ ] **4.** `pnpm typecheck`; abrir `pnpm dev:web` e comparar com a prévia nos dois modos, no computador e em 390 px.
- [ ] **5.** Commit: `Detalhes do cronograma: janela e botão`.

### Tarefa 5: fumaças

**Arquivos:** `apps/web/scripts/fumaca-web.mjs` (parte nova `detalhes: ['comeco']`) e `fumaca-toque.mjs` (parte nova `detalhes: ['comeco']`).

- [ ] **1.** Web, com `planejamentoCriar` e `tempoRegistrar`, nos dois modos:
  - o botão abre o diálogo "Detalhes do cronograma atual", com "Por dia · Livre" e depois "Ciclo · O Mentor escolhe";
  - as porcentagens da tabela somam 100, e "Tempo estudado" é igual ao total de `painelTipos`;
  - registrar 30 min com a janela fechada e abrir de novo: o número sobe 30 min;
  - Esc fecha, e o foco volta ao botão;
  - a linha do alto diz "por dia";
  - `contrastesBaixos` no diálogo, em `QUATRO`, e capturas.
- [ ] **2.** Toque: a janela cabe na largura, sem rolagem lateral; botão e X com 44 px.
- [ ] **3.** Rodar só a parte nova, uma fumaça depois da outra (mesmas portas): `PARTES=detalhes pnpm --filter @pf/web fumaca` e `PARTES=detalhes pnpm --filter @pf/web fumaca:toque` → sem falhas.
- [ ] **4.** Commit: `Detalhes do cronograma: fumaças`.

### Tarefa 6: documentos e fecho

- [ ] **1.** `SPEC.md`: seção 6.41 com as regras do desenho e os EX-315 a EX-321; em 4.4, uma linha com o botão e a janela.
- [ ] **2.** Ajuda (`ajuda/artigos.ts`): em `cronograma-ou-ciclo`, uma seção "Qual estou usando?" que aponta o botão, só quando `detalhesCronograma` existe (como os textos que já mudam por recurso), com teste em `recursos.test.ts`.
- [ ] **3.** `apps/web/novidades.json`, no topo: 1.18.0, `novidade`: "Em Cronograma, Detalhes do cronograma mostra o modelo em uso, as matérias, a proporção e o tempo estudado de cada uma." e `melhoria`: "A linha sob o título do Cronograma agora diz também quando ele é Por dia."
- [ ] **4.** `docs/decisoes.md`: entrada curta com links para o desenho e o plano, e por que Arena e simulado ficam em "Outros estudos".
- [ ] **5.** `pnpm test` e `pnpm typecheck` ao mesmo tempo. Depois `fumaca` e `fumaca:toque` completas, em segundo plano, uma por vez. Se uma falhar: corrigir, repetir a parte e, por último, a completa dela.
- [ ] **6.** Commit: `Detalhes do cronograma: SPEC, Ajuda e novidades (web 1.18.0)`. Parar e relatar ao usuário; push, PR e publicação dependem do pedido dele.

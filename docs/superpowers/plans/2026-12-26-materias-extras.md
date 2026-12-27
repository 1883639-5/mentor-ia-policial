# Matérias extras: plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:executing-plans (ou superpowers:subagent-driven-development) e siga tarefa a tarefa. Os passos usam `- [ ]`.

**Situação:** aprovado em 2026-12-26, como o desenho e a prévia. Execução com um subagente por tarefa e uma revisão depois de cada uma (superpowers:subagent-driven-development).

**Objetivo:** a pessoa acrescenta ao plano matérias que o edital não tem, com ou sem assuntos, e exclui só essas, sem mexer nas contas do concurso.

**Arquitetura:** a extra é uma matéria comum no banco do concurso aberto, presa a um bloco reservado (`extras`, 0 itens). A divisão do tempo com a fatia é função pura no motor, usada pelo Cronograma, pelo Ciclo e pela prévia. O catálogo é um arquivo do repositório, lido em `packages/servicos`, que copia os assuntos dos editais já embutidos.

**Tecnologia:** TypeScript, Vitest, Drizzle + SQLite, Zod, React + Tailwind v4, Playwright. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-26-materias-extras-design.md`. **Prévia aprovada:** `docs/design/previas/materias-extras/index.html`. Leia os dois antes de começar.

## Restrições gerais

- Ramo `materias-extras`, tirado da `main`. O primeiro commit leva o desenho, a prévia e este plano. Há arquivos soltos de outras etapas (Comunidade, cronômetros): adicione sempre pelo caminho, nunca com `git add .`.
- Só a versão web. Não mexer em `apps/desktop/src/main`, `src/preload` nem `apps/desktop/novidades.json`. O recurso novo é **opcional** no tipo (`extras?: boolean`).
- Sem mudança em `apps/web/firestore.rules`.
- Fatia: de 5 a 50, passo 5, padrão 20. Nome da matéria: 2 a 80 letras. Assunto: até 200 letras. Até 20 extras por concurso e 300 assuntos por matéria.
- Nenhum assunto inventado: só os copiados dos `edital.json` do app e os digitados pela pessoa. Copie **título e lei seca**; incidência, fonte e pré-requisitos não vão.
- `core-engine` sem I/O. Teste primeiro. EX-174 a EX-184 têm o mesmo nome no `it`.
- Os exemplos anteriores não mudam: sem extra marcada, o resultado é idêntico ao de hoje.
- Interface em português do Brasil. Cores só por tokens, dois temas, contraste mínimo 4,5:1, alvo de toque de 44 px. Celular só por `celular:`, `toque:` ou `useFormato()`.
- Publicar, abrir PR e dar push só a pedido do usuário.

## Armadilhas do código atual

- **`semear` (`seed.ts`) roda a cada abertura e apaga assunto fora do edital.** O dossiê usa a mesma função.
- **`medidasDoBanco` lê também os bancos dos outros concursos, que podem não ter a migração nova.** Lá, use só `block_id = 'extras'`, coluna que sempre existiu. Nunca `excluida`.
- **"É extra" tem uma fonte só: `block_id = 'extras'`.** Não crie uma segunda coluna para isso.
- **`listarBlocos` alimenta a nota projetada, o simulado e a tela Edital.** O bloco reservado não pode sair dela.
- **`mentoria.ts` faz `ds.get(s.d)!.nome`.** Sessão de uma extra excluída derruba a tela se a matéria sair de `disciplinasComPeso` sem filtro ali.
- **`gerarCronograma` chama `gerarMeta` por trecho de 7 dias,** com o que falta em `pesosBlocos`. Quando tudo que falta é 0, cai na divisão por peso: a fatia precisa chegar lá também.
- **`meta_items.discipline_id` tem chave estrangeira; `study_sessions.meta_item_id` não.** Apagar um card com estudo ligado não dá erro, mas quebra o desfazer.
- **`b.transacao` não aninha.**
- **O assistente zera `partes` e `previa` quando muda a entrada.** A fatia entra na mesma lista de dependências.
- **Nos `<select>` de matéria, um id fora da lista mostra a primeira opção.** Editar um registro de extra excluída trocaria a matéria sem a pessoa ver.

## Foco da revisão

Situações que os exemplos do desenho não cobrem, da mais provável à menos provável. Cada uma tem teste na tarefa indicada.

1. Editar, no Histórico, um registro de matéria excluída: a matéria continua a mesma (Tarefa 7).
2. Excluir uma extra com estudo parcial num card pendente: os minutos ficam e o Ciclo não trava (Tarefa 2).
3. Excluir a extra que está no cronômetro: a tela não deixa, e o tempo não se perde (Tarefa 7).
4. Pouquíssimos blocos ou muitas extras: sobra ao menos 1 bloco para o edital e 1 para as extras quando há 2 ou mais (Tarefa 1).
5. Abrir Conquistas com outro concurso ainda no banco antigo: não quebra (Tarefa 3).

## Arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/extras.ts` (novo) | fatia, divisão, chave do nome |
| `packages/database/src/extras.ts` (novo) | acrescentar, renomear, assuntos, excluir |
| `packages/database/src/{schema,seed,repositorios,motor,plano,planejamento,paineis,dominio,avaliacao,mentoria,arena,historico}.ts` | marca, filtros e fatia |
| `data/catalogo-materias.json` e `packages/servicos/src/catalogo.ts` (novos) | catálogo |
| `packages/servicos/src/{canais,tratadores}.ts`, `apps/web/src/ponte.ts` | canais e recurso |
| `apps/desktop/src/renderer/src/componentes/extras/` (novo) | `adicionar-materias.tsx`, `quadro-extras.tsx`, `materias-extras.tsx`, `excluir-extra.tsx` |
| `novo-planejamento.tsx`, `Edital.tsx`, `Paineis.tsx`, `Historico.tsx`, `form-card.tsx`, `Simulados.tsx`, `Onboarding.tsx` | telas que mudam |

---

### Tarefa 1: A fatia no motor

**Arquivos:** criar `packages/core-engine/src/extras.ts` e `packages/core-engine/test/extras.test.ts`; mudar `meta.ts`, `cronograma.ts`, `index.ts`.

**Entrega:**
```ts
export const FATIA_EXTRAS = { min: 5, max: 50, passo: 5, padrao: 20 } as const
export const LIMITES_EXTRAS = { materias: 20, assuntos: 300, nomeMin: 2, nome: 80, assunto: 200 } as const
/** sem acento, minúsculas, espaços juntados */
export function chaveDoNome(s: string): string
export type MateriaComFatia = { id: string; w: number; nivel: number; extra?: boolean }
/** s(d) de todas, com a fórmula da seção 6 do desenho; na ordem recebida */
export function pesosComFatia(ds: MateriaComFatia[], fatia: number, p?: Parametros): { id: string; s: number }[]
/** blocos em dois passos: edital × extras, depois dentro de cada grupo */
export function dividirComFatia(n: number, ds: MateriaComFatia[], fatia: number, p?: Parametros, maximo?: number): Record<string, number>
```
`DisciplinaMeta` ganha `extra?: boolean`; `EntradaMeta` e a entrada de `blocosDoPeriodo` ganham `fatiaExtras?: number`; `blocosPorMateria` ganha `fatia = FATIA_EXTRAS.padrao` como último parâmetro.

- [ ] **Passo 1: testes que falham.** Use as quatro matérias do EX-11 (`DISC` de `meta.test.ts`), `ap` (nível 1) e `dt` (nível 3), as duas com `extra: true` e `w: 0.15`.

```ts
it('EX-174 duas extras com 20%: ficam com 3 de 15', () =>
  expect(dividirComFatia(15, [...DISC, ap, dt], 20)).toEqual({ informatica: 4, contabilidade: 3, portugues: 1, direito: 4, ap: 2, dt: 1 }))
it('EX-175 uma extra com 20%: as do edital não mudam', () =>
  expect(dividirComFatia(15, [...DISC, ap], 20)).toEqual({ informatica: 4, contabilidade: 3, portugues: 1, direito: 4, ap: 3 }))
it('EX-176 nenhuma extra: igual ao EX-11', () => expect(dividirComFatia(15, DISC, 20)).toEqual(distribuirBlocos(15, DISC)))
it('EX-177 só extras: a fatia não entra na conta', () => expect(dividirComFatia(10, [ap, dt], 20)).toEqual({ ap: 6, dt: 4 }))
it('EX-184 32 blocos com 20%: 6 para as extras, sejam duas ou três', () => {
  const soma = (xs: typeof DISC) => { const r = dividirComFatia(32, [...DISC, ...xs], 20); return xs.reduce((a, x) => a + r[x.id]!, 0) }
  expect(soma([ap, dt])).toBe(6)
  expect(soma([ap, dt, { ...dt, id: 'crim' }])).toBe(6)
})
it('sobra ao menos 1 bloco de cada lado quando há 2 ou mais', () => {
  expect(dividirComFatia(2, [DISC[0]!, ap], 5)).toEqual({ informatica: 1, ap: 1 })
  expect(dividirComFatia(1, [DISC[0]!, ap], 50)).toEqual({ informatica: 1, ap: 0 })
})
it('o que passa do máximo de um grupo vai para o outro', () => {
  expect(dividirComFatia(20, [DISC[0]!, ap], 20, P, 10)).toEqual({ informatica: 10, ap: 10 })
  expect(dividirComFatia(10, [DISC[0]!, DISC[1]!, ap], 50, P, 4)).toMatchObject({ ap: 4 })
})
it('pesosComFatia: a soma das extras é φ do total', () => {
  const s = new Map(pesosComFatia([...DISC, ap, dt], 20).map((x) => [x.id, x.s]))
  const extras = s.get('ap')! + s.get('dt')!
  expect(extras / [...s.values()].reduce((a, x) => a + x, 0)).toBeCloseTo(0.2, 9)
})
it('chaveDoNome junta acento, maiúscula e espaço', () => expect(chaveDoNome('  Língua   PORTUGUESA ')).toBe('lingua portuguesa'))
```
Em `cronograma.test.ts`: `gerarCronograma` de 14 dias com as seis matérias e `fatiaExtras: 20` põe, somando os trechos, os mesmos blocos por matéria que `blocosDoPeriodo` mostra; e com `pesosBlocos` preenchido, o ajuste da pessoa vale e a fatia é ignorada.

- [ ] **Passo 2:** `pnpm --filter @pf/core-engine test extras` → falha por função inexistente.
- [ ] **Passo 3: implementar.** Total das extras `X = round(n · fatia / 100)`. Com `n ≥ 2`, `X` fica entre 1 e `n − 1`; com `n = 1`, `X = 0`. Depois, `X = min(X, maximo · nº de extras)`; se `n − X` passar de `maximo · nº do edital`, o excesso vai para as extras até o máximo delas. Cada grupo usa `distribuirBlocos`, com `dividirComLimites` quando alguém passa do máximo; entre as extras o peso é igual (`w: 1`), para valer só o `fatorNivel`. `blocosPorMateria` sem ajuste e com extra na lista chama `dividirComFatia`; os outros caminhos ficam como estão. Cuidado com importação circular entre `extras.ts` e `meta.ts`.
- [ ] **Passo 4:** `pnpm --filter @pf/core-engine test` → tudo passa, com EX-11 intacto.
- [ ] **Passo 5: commit** `Matérias extras: a fatia na divisão do tempo`.

---

### Tarefa 2: Guardar, renomear e excluir no banco

**Arquivos:** criar `packages/database/src/extras.ts` e `packages/database/test/extras.test.ts`; mudar `schema.ts`, `seed.ts`, `repositorios.ts`, `planejamento.ts` (exportar `avancarSeFechada`), `index.ts`, `web.ts`; migração gerada.

**Usa:** `chaveDoNome`, `LIMITES_EXTRAS`. **Entrega:**
```ts
export const BLOCO_EXTRAS = 'extras'            // em schema.ts
export type Disciplina = { /* o de hoje */ extra: boolean }   // listarDisciplinas: edital + extras não excluídas
export type NovaExtra = { nome: string; nivel: number; assuntos: { titulo: string; leiSeca: boolean }[] }
export function acrescentarExtras(b: Banco, lista: NovaExtra[], agora: string): Promise<string[]>   // ids, na ordem
export function renomearExtra(b: Banco, id: string, nome: string): Promise<void>
export function acrescentarAssuntos(b: Banco, disciplinaId: string, linhas: string[], agora: string): Promise<{ entraram: number; repetidos: number }>
export function renomearAssunto(b: Banco, topicoId: string, titulo: string): Promise<void>
export function excluirAssunto(b: Banco, topicoId: string): Promise<void>
export type ExclusaoExtra = { nome: string; apaga: boolean; unica: boolean; blocos: number; reforcos: number; revisoes: number; assuntos: number; minutos: number; bizus: number; erros: number; cards: number }
export function lerExclusaoExtra(b: Banco, id: string): Promise<ExclusaoExtra>
export function excluirExtra(b: Banco, id: string, agora: string): Promise<{ blocos: number }>
```
Colunas novas: `disciplines.excluida` (booleano, `not null default 0`) e `planejamentos.fatia_extras` (inteiro, aceita nulo; nulo = 20).

- [ ] **Passo 1: testes que falham** (`bancoDeTeste` com `aplicarSeed` e o `edital-teste.json` mais dois tópicos de contabilidade, como em `planejamento.test.ts`):

| Teste | Confere |
|---|---|
| `EX-178 os assuntos da extra ficam ao reabrir, e o que saiu do edital sai` | 3 assuntos digitados, `aplicarSeed` de novo com um tópico a menos no edital: os 3 ficam, o do edital some |
| `EX-178 também ao guardar e retirar um dossiê` | mesma conta com `semear` pelo caminho de `dossie.ts` |
| `EX-179 nome que já está no edital é recusado` | `informatica` → erro `Informática já está no edital.`; outra extra com o mesmo nome → `X já foi acrescentada.` |
| `nome curto, longo e 21ª extra` | 1 e 81 letras recusadas; a 21ª → `Você já tem 20 matérias extras, o limite por concurso.`; nada é gravado se uma da lista falhar |
| `EX-180 sem registro: some com os assuntos` | não sobra linha em `disciplines` nem `topics` |
| `EX-180 com 2h: o histórico fica e o mesmo nome a traz de volta` | `listarHistorico` ainda mostra as 2h com o nome; `listarDisciplinas` não a traz; acrescentar com outro acento e caixa devolve o **mesmo id**, os assuntos antigos, e soma os novos sem repetir |
| `EX-183 colar 5 linhas, uma vazia e uma repetida` | `{ entraram: 3, repetidos: 1 }` |
| `linha com 201 letras ou o 301º assunto` | erro que cita o limite, e nada entra |
| `só extra pode ser renomeada ou excluída` | matéria e tópico do edital → erro `As matérias do edital não podem ser alteradas.` |
| `assunto com estudo, erro, card ou Bizu não sai` | quatro casos, erro `Este assunto já tem registro. Você pode renomear.`; sem registro sai, e o card pendente dele fica sem tópico |
| `card pendente com estudo parcial` | no Cronograma, o card vira `nao_cumprido` com os minutos; no Ciclo vira `concluido` com `parcial = 1`; `lerCiclo` segue para a próxima matéria |
| `única do planejamento` | erro `É a única matéria do planejamento em uso. Crie outro planejamento antes de excluir.` e nada muda |
| `sai do planejamento em uso` | some de `disciplinas`, `voltaMin` e `blocos`; saem blocos pendentes, reforços abertos e revisões marcadas; as outras matérias não perdem card |

- [ ] **Passo 2:** `pnpm --filter @pf/database test extras` → falha.
- [ ] **Passo 3: migração.** Mudar `schema.ts`, rodar `pnpm --filter @pf/database migracao:gerar` e conferir que o `.sql` só tem `ALTER TABLE … ADD`. Se recriar tabela, pare e reveja.
- [ ] **Passo 4: implementar.**
  - Ids com `uuidv7`, para nunca bater com os do edital. `ordem` das extras a partir de 1000; `itensEstimados: 0`; nível declarado e efetivo iguais ao escolhido; `pasta: null`.
  - O bloco reservado nasce no primeiro uso, com `onConflictDoNothing`. `listarBlocos` o deixa de fora.
  - Em `semear`, o `select` de `fora` ganha `and discipline_id not in (select id from disciplines where block_id = 'extras')`.
  - "Tem registro" = linha em `study_sessions`, `caderno_erros`, `arena_cards`, `bizus`, `bizu_md` não vazio, ou card `concluido`. Sem registro, apague cards, `topics` e a matéria, nesta ordem, na mesma transação.
  - Com registro: `excluida = 1`; cards pendentes sem estudo são apagados; os com estudo seguem a tabela acima.
  - Depois da transação: `avancarSeFechada` e `avaliarModoAtraso`.
- [ ] **Passo 5:** `pnpm --filter @pf/database test` → tudo passa. **Passo 6: commit** `Matérias extras: guardar, renomear e excluir`.

---

### Tarefa 3: O que conta e o que não conta

**Arquivos:** mudar `motor.ts`, `paineis.ts`, `dominio.ts`, `avaliacao.ts`, `mentoria.ts`, `arena.ts`, `historico.ts`, `repositorios.ts`; testes em `packages/database/test/extras-contas.test.ts`.

**Entrega:**
```ts
disciplinasComPeso(b): Promise<{ id; nome; w; nivel; extra: boolean }[]>   // extra: w = menor w do edital
pesoNoReforco(ds, id: string): number                                      // extra ou desconhecida: 0
DisciplinaEdital, PainelDesempenho['disciplinas'][number]: + extra: boolean
```

- [ ] **Passo 1: testes que falham:**

| Teste | Confere |
|---|---|
| `EX-181 a prontidão e a nota projetada não mudam` | `painelBenchmark` antes e depois de uma extra com 5 assuntos e baterias de 20 questões: `topicosTotal`, `topicosConcluidos`, `projecao` e `porBloco` iguais |
| `EX-182 bateria fraca numa extra: sem subir por peso alto` | edital em que toda matéria pesa 0,2 ou mais; a mesma bateria dá um nível acima numa do edital e o nível normal na extra; `preverEdicao` diz o mesmo |
| `a previsão da primeira passada ignora as extras` | `ritmo.faltam` e `vistosPorSemana` iguais com e sem assunto de extra estudado |
| `divisa Edital e desafio de tópicos novos ignoram as extras` | `medidasDoBanco().edital` e `topicosNovos` iguais; `horas` e `questoes` contam |
| `medidasDoBanco lê um banco sem a migração nova` | banco migrado só até a 0017: não lança |
| `simulado recusa matéria extra` | erro `Matéria extra não entra no simulado.` |
| `cards de extra excluída saem da fila` | `filaArena` e `resumoArena().devidos`, `ativos` e `porDisciplina` sem ela; ao voltar, os cards voltam |
| `extra excluída não vira desafio nem card da avaliação` | `lerDesafios` não lança; `porNaSemana` → erro `Esta matéria foi excluída.` |
| `Desempenho separa as extras` | `extra: true` na linha; `semanas` sem o bloco `extras`; a excluída só aparece se `n > 0` |
| `ultimaDisciplina não devolve matéria excluída` | devolve a mais recente que ainda está na lista |

- [ ] **Passo 2:** rodar → falha. **Passo 3: implementar.** Pontos exatos: `motor.ts` (`disciplinasComPeso`, `reforcoDaBateria` e `reforcosDoSimuladoGravado`), `historico.ts` (`w` da previsão), `paineis.ts` (`painelBenchmark` filtra `!extra`; consulta das `semanas`; lista de `painelDesempenho`), `dominio.ts` (`progressoEdital` sem as excluídas), `avaliacao.ts` (só tópicos do edital em `faltam` e `vistoEm`; os títulos continuam de todos), `mentoria.ts` (`medidasDoBanco`, `medir`, `topicosNovos`; `materias` e `descuidos` só com quem está em `ds`), `arena.ts` (`cardsAtivos`; `ativos` passa a sair dele), `repositorios.ts` (`lancarSimulado`, `ultimaDisciplina`).
- [ ] **Passo 4:** `pnpm --filter @pf/database test` e `pnpm typecheck` → passam. **Passo 5: commit** `Matérias extras: fora das contas do edital`.

---

### Tarefa 4: A fatia no planejamento

**Arquivos:** mudar `plano.ts`, `planejamento.ts`, `motor.ts`; testes em `packages/database/test/planejamento.test.ts`.

**Entrega:** `Planejamento.fatiaExtras: number`; `EntradaPlanejamento.fatiaExtras?: number`; `PlanejamentoLido.fatiaExtras: number`; `DisciplinaPlano` com `extra: boolean` e `assuntos: number`; `extra: boolean` nas linhas de `PreviaPlanejamento['volta']` e `['blocosPorDisciplina']`.

- [ ] **Passo 1: testes que falham:**
  - a prévia e o cronograma criado dão os mesmos blocos por matéria, com `fatiaExtras: 20`, em 14 dias;
  - a fatia fica guardada: `encerrarEComecar` divide de novo com ela, e `planejamentoAtivo().fatiaExtras` é a escolhida; planejamento antigo (nulo) → 20;
  - no Ciclo, a soma das extras fica a até meia hora por matéria extra da fatia pedida, e `lerCiclo().resumo[].s` usa os mesmos pesos;
  - extra sem assuntos alterna estudo e Questões nos dois modos;
  - fatia 7, 0, 55 ou 12,5 → erro `O tempo para as extras vai de 5% a 50%, de 5 em 5.`;
  - nas linhas da prévia, as do edital vêm primeiro e as extras depois, cada grupo por `s`;
  - sem extra marcada, os testes de hoje passam sem alteração.
- [ ] **Passo 2:** rodar → falha. **Passo 3: implementar:** onde hoje há `prioridadeDisciplina` em `planejamento.ts` (ler, montar volta, prévia, ciclo), usar `pesosComFatia` sobre as matérias **do planejamento**; em `lerPlanejamento`, as fora dele ficam com `prioridadeDisciplina`. Passar `fatiaExtras` em `gerarCronograma` (motor) e no `ensaio` da prévia.
- [ ] **Passo 4:** `pnpm test` → passa. **Passo 5: commit** `Matérias extras: a fatia no planejamento`.

---

### Tarefa 5: Catálogo e canais

**Arquivos:** criar `data/catalogo-materias.json`, `packages/servicos/src/catalogo.ts`, `packages/servicos/test/{catalogo,extras}.test.ts`; mudar `canais.ts`, `tratadores.ts`, `apps/web/src/ponte.ts`.

**Entrega:**
```ts
// catalogo-materias.json: { areas: [{ nome, materias: [{ nome, disciplina? }] }] }; disciplina: id nos editais
export type MateriaDoCatalogo = { nome: string; noEdital: boolean; fontes: { perfil: string; sigla: string; assuntos: number }[] }
export type CatalogoVisao = { nome: string; materias: MateriaDoCatalogo[] }[]
export function lerCatalogo(perfil: string): CatalogoVisao
export function assuntosDaFonte(nome: string, perfil: string): { titulo: string; leiSeca: boolean }[]
```

| Canal | Entrada → saída | Avisa o motor |
|---|---|---|
| `catalogoLer` (`extras:catalogo`) | → `CatalogoVisao` | não |
| `extrasAcrescentar` (`extras:acrescentar`) | `{ nome, nivel, fonte: string \| null }[]` → `string[]` | sim |
| `extraRenomear` (`extras:renomear`) | `id, nome` → `null` | sim |
| `extraExclusao` (`extras:exclusao`) | `id` → `ExclusaoExtra` | não |
| `extraExcluir` (`extras:excluir`) | `id` → `{ blocos }` | sim |
| `assuntosAcrescentar` (`extras:assuntos`) | `id, texto` → `{ entraram, repetidos }` | sim |
| `assuntoRenomear`, `assuntoExcluir` (`extras:assunto-renomear`, `-excluir`) | `topicoId[, titulo]` → `null` | sim |

`esquemas.planejamento` ganha `fatiaExtras: z.number().optional()`. A faixa é conferida no banco. `Recursos` ganha `extras?: boolean`; a web liga.

- [ ] **Passo 1: o catálogo.** Copiar áreas, nomes e ids da prévia aprovada (`DADOS.catalogo` no `index.html`; os ids das matérias com assuntos são os dos `edital.json`) e aplicar o que o usuário tiver mudado na revisão. São 71 matérias, 25 com assuntos. Na PF, Direito Processual Penal continua disponível, como na prévia: "Direito Penal e Processual Penal" traz só parte dela (inquérito, provas e flagrante).
- [ ] **Passo 2: testes que falham:** nenhum nome repetido pela `chaveDoNome`; todo `disciplina` existe em algum edital; toda matéria dos quatro editais está no catálogo; na PF, Informática vem com `noEdital: true`, Direito Processual Penal com `false` e as fontes PRF (16), PC-PR (57) e PM-PR (28), e Física só com a PRF (9); na PRF, Direito Processual Penal vem com `noEdital: true`; acrescentar pelo canal com fonte copia os títulos e não a incidência; fonte que não existe → erro, nada gravado; `assuntosAcrescentar` parte o texto por linha (`\r\n` e `\n`) e tira espaços e marcadores `-`, `•` do começo; cada canal que grava chama `motor.mudou` uma vez.
- [ ] **Passo 3:** rodar → falha. **Passo 4: implementar** e rodar `pnpm --filter @pf/servicos test` e `pnpm typecheck`. **Passo 5: commit** `Matérias extras: catálogo e canais`.

---

### Tarefa 6: Assistente e janela Adicionar matérias

**Arquivos:** criar `componentes/extras/adicionar-materias.tsx` e `quadro-extras.tsx`; mudar `novo-planejamento.tsx`. A prévia manda no visual e nos textos.

**Entrega:** `<AdicionarMaterias onFechar onAdicionadas(ids: string[]) />` e `<QuadroExtras materias escolhidas fatia onAlternar onFatia onAdicionar />`.

- [ ] **Passo 1: janela.** Busca por `chaveDoNome`, áreas, várias de uma vez, assuntos e nível por linha, "já está no seu edital" e "já acrescentada" desligadas, `Adicionar "…"` só com 2 letras ou mais e sem nome igual. Digitada entra num grupo "Digitadas por você". Erro do canal aparece na janela, sem perder as escolhas.
- [ ] **Passo 2: passo Matérias.** O título "Matérias do edital" e a lista só com `!extra`; `total`, `quantas` e **Sugerir** só com as do edital, e Sugerir mantém as extras marcadas. Quadro das extras com a fatia quando houver uma do edital e uma extra marcadas. Barras por `pesosComFatia`. Ao voltar da janela, reler `planejamentoLer`, chamar `recarregar()`, marcar as novas e **não** repor o que a pessoa já tinha escolhido no assistente.
- [ ] **Passo 3: Resumo.** Etiqueta "extra"; linhas "Edital" e "Extras" abaixo do Total, só com extra marcada; a frase "Você pediu N% para as extras. O cronograma anda em blocos inteiros, e ficaram M%." (no Ciclo, "O ciclo anda de meia em meia hora") quando `M ≠ N` e nada foi ajustado. **Recalcular** volta à fatia.
- [ ] **Passo 4:** tudo atrás de `recursos().extras`. `pnpm typecheck` e conferir no navegador (`pnpm dev:web`): dois temas, computador e celular, contraste e foco do teclado. **Passo 5: commit** `Matérias extras: assistente e janela`.

---

### Tarefa 7: Edital, exclusão e as outras telas

**Arquivos:** criar `componentes/extras/materias-extras.tsx` e `excluir-extra.tsx`; mudar `Edital.tsx`, `Paineis.tsx`, `Historico.tsx`, `form-card.tsx`, `Simulados.tsx`, `Onboarding.tsx`, `Semana.tsx`.

- [ ] **Passo 1: Edital.** `Conclusao` e as contagens de incidência só com `!extra`. Tirar de `Edital.tsx` para componente a linha do assunto, sem mudar o visual, e usá-la também em `MateriasExtras`, com Renomear e Excluir. Nível, "Adicionar assuntos", "Excluir matéria" e renomear a matéria como na prévia. O aviso depois de acrescentar traz **Novo planejamento**, que leva ao Cronograma com o assistente aberto (`setPlanejamentoAberto(true)`, do estado, já faz isso).
- [ ] **Passo 2: excluir.** A janela lê `extraExclusao` e mostra "Sai" e "Fica". Com `unica`, mostra o motivo e não oferece excluir. Com tempo no cronômetro (`crono`) desta matéria: "Pare o cronômetro desta matéria antes de excluir." Depois de excluir, se `blocos > 0` no Cronograma, oferece **Refazer cronograma** (`metaRegerar`).
- [ ] **Passo 3: outras telas.** Desempenho: grupo "Matérias extras" depois das do edital, sem "Bloco". Simulados e Onboarding: só `!extra`. Histórico e `form-card`: se a matéria do registro não está na lista, ela entra como opção, com o nome que o registro traz.
- [ ] **Passo 4:** `pnpm test`, `pnpm typecheck` e conferência no navegador, incluindo editar um registro de matéria excluída e salvar: a matéria não muda. **Passo 5: commit** `Matérias extras: Edital, exclusão e painéis`.

---

### Tarefa 8: SPEC, Ajuda, novidades e fumaças

**Arquivos:** `SPEC.md`, `docs/decisoes.md`, `ajuda/artigos.ts`, `apps/web/novidades.json`, `apps/web/scripts/{fumaca-web,fumaca-toque}.mjs`.

- [ ] **Passo 1: SPEC.** Seção nova "Matérias extras (só na web)" com as regras, a tabela do que conta e os EX-174 a EX-184, no próximo número livre da Seção 6; ajustar 4.8, 4.9, 6.4, 6.10, 6.12, 6.16, 6.17, 6.24, 6.25 e 7. Em `decisoes.md`: a fatia única, o bloco reservado e por que não há catálogo pronto na internet.
- [ ] **Passo 2: Ajuda** (`requer: 'extras'`, como já é com `materiais`) e **novidades** na próxima versão da web (hoje a última é a 1.7.0).
- [ ] **Passo 3: fumaça da web.** Parte `extras: ['planejamento']`: acrescentar uma do catálogo com assuntos, uma sem e uma digitada; criar um planejamento em cada modo e conferir a etiqueta e as somas; registrar estudo numa delas; colar assuntos; recarregar a página e conferir que ficaram; tentar excluir com o cronômetro contando nela; excluir com e sem registro; conferir o Histórico, editar o registro e ver que a matéria não mudou.
- [ ] **Passo 4: fumaça do toque.** Parte `extras` com a janela, o quadro, o Edital e a exclusão, nos três aparelhos.
- [ ] **Passo 5:** `PARTES=extras pnpm --filter @pf/web fumaca` e `PARTES=extras pnpm --filter @pf/web fumaca:toque` → passam. **Passo 6: commit** `Matérias extras: SPEC, Ajuda, novidades e fumaça`.

---

### Tarefa 9: Fechamento

- [ ] **Passo 1:** `pnpm test`, `pnpm typecheck` e, uma de cada vez, `pnpm --filter @pf/web fumaca` e `pnpm --filter @pf/web fumaca:toque`, completas.
- [ ] **Passo 2:** revisão independente do ramo inteiro contra o desenho e o "Foco da revisão" (superpowers:requesting-code-review). Corrigir e repetir só o que mudou, e por fim a fumaça completa afetada.
- [ ] **Passo 3:** confirmar que o usuário revisou o catálogo. Publicar só quando ele pedir.

## Quem faz o quê

| Tarefas | Modelo | Esforço |
|---|---|---|
| 1 a 4 (regras e banco) | Opus | alto |
| 5 a 7 (catálogo e telas) | Sonnet | alto |
| 8 (textos e fumaças) | Haiku | médio |
| 9 (revisão) | Opus | alto |

As tarefas dependem uma da outra na ordem. Bons pontos para abrir outra sessão: depois da 4 e depois da 7.

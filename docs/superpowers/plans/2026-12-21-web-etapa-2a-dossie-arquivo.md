# Etapa 2, entrega A: dossiê como arquivo

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a incidência dos dossiês deixa os arquivos do projeto e passa a entrar no app do Windows por um arquivo que a pessoa importa, confere e pode retirar.

**Architecture:** `core-engine` ganha as regras puras do dossiê (ler, comparar, aplicar). O dossiê aceito fica numa tabela do banco do concurso e é juntado ao edital antes do seed e na página Concurso. Os canais de conferir, guardar e retirar são comuns, para a entrega B reaproveitar na web; só a escolha do arquivo é do Windows.

**Tech Stack:** TypeScript, Drizzle + `node:sqlite` / SQLite WASM, Electron, React + Tailwind v4, Vitest, Playwright. Nenhuma dependência nova.

**Spec:** [desenho da etapa 2](../specs/2026-12-21-web-etapa-2-login-design.md), seções 4.2 (itens 2 a 5), 5, 5.1, 5.2, 8 e 9. A entrega B (login, Pessoas, Firebase) terá plano próprio.

## Global Constraints

- Ramo `web-etapa-2a-dossie`, criado da `main` **depois** do merge da etapa 1.
- `core-engine` sem I/O: nada de `fs`, `electron`, banco ou `Date.now()`; o "agora" chega por parâmetro. Regras escritas teste primeiro.
- Interface em português do Brasil. Cores só pelos tokens de tema; os dois temas funcionam; contraste mínimo 4,5:1.
- Nenhuma tela pergunta "é web?": lê `window.pf.recursos`.
- O ajuste da pessoa (`incidencia_usuario`) sempre vale mais que o dossiê, e importar ou retirar um dossiê nunca o apaga.
- Formato do arquivo: `delogocon-dossie/1`. Limite: 900 KB (900 × 1024 bytes em UTF-8).
- Nada tirado dos dossiês reais (tema, página, contagem) entra em código, teste, documento, prévia ou mensagem de commit. Exemplos são inventados.
- Os testes de `packages/database` rodam nos dois SQLite, como hoje.

## Review Focus

1. **Arquivo colado do Gemini com cerca ` ```json ` ou BOM:** o app lê assim mesmo (tarefa 1).
2. **"Média" com acento, maiúsculas ou `pagina` como número:** aceito e normalizado, sem recusar o arquivo inteiro (tarefa 1).
3. **Edital muda numa atualização e o dossiê guardado fica velho:** o app abre; tópicos que sumiram são ignorados, e itens que não fecham mais com os blocos também (tarefas 1 e 2).
4. **Arquivo do concurso errado** (PC-PR com a PF aberta): recusa dizendo os dois concursos, sem mudar nada (tarefas 1 e 3).
5. **Falha no meio da gravação:** o dossiê e a incidência anteriores continuam inteiros (tarefa 2).

## Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/dossie.ts` (novo) | Ler, comparar e aplicar; fonte em texto |
| `packages/core-engine/src/concurso.ts` | Resumo do concurso com o dossiê |
| `packages/core-engine/src/planejamento.ts` | Motivo do bloco separa dossiê de ajuste da pessoa |
| `packages/database/src/schema.ts`, `migrations/0015_*` | Tabela `dossie` |
| `packages/database/src/dossie.ts` (novo) | Guardar, ler e retirar |
| `packages/database/src/seed.ts`, `preparar.ts` | Seed com edital + dossiê |
| `packages/servicos/src/canais.ts`, `tratadores.ts`, `perfis.ts` | Canais e resumo |
| `apps/desktop/src/main/ipc.ts`, `index.ts`; `apps/web/src/worker/sessao.ts`, `ponte.ts` | Ligação nos dois apps |
| `apps/desktop/src/renderer/src/componentes/importar-dossie.tsx` (novo) | Janela de conferência |
| `apps/desktop/src/renderer/src/telas/Concurso.tsx`, `Edital.tsx` | Botões e textos sem dossiê |
| `data/perfis/*/edital.json`, `pf-agente/perfil.json` | Perdem o que veio dos dossiês |

---

### Tarefa 1: Regras do dossiê

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `packages/core-engine/src/dossie.ts`, `packages/core-engine/test/dossie.test.ts`
- Modify: `packages/core-engine/src/index.ts`, `src/concurso.ts`, `src/planejamento.ts` (`motivosDoBloco`), `test/concurso.test.ts`, `test/planejamento.test.ts`; `packages/database/src/planejamento.ts` (perto da linha 692)

**Interfaces:**
- Consumes: `separarFonte` e `EditalDoConcurso` de `concurso.ts`.
- Produces:

```ts
export const FORMATO_DOSSIE = 'delogocon-dossie/1'
export const LIMITE_DOSSIE = 900 * 1024
export type TopicoDoDossie = { id: string; incidencia: 'alta' | 'media' | 'baixa'; documento: string; pagina?: string; tema?: string }
export type Dossie = { formato: typeof FORMATO_DOSSIE; concurso: string; editalVersao: string; topicos: TopicoDoDossie[]; itensPorMateria?: Record<string, number>; notaDoPeso?: string }
export type EditalDoDossie = EditalDoConcurso & { versao: string }
export type LeituraDoDossie =
  | { ok: true; dossie: Dossie; semCorrespondencia: string[]; editalDiferente: boolean }
  | { ok: false; erros: string[] }
export type MudancasDoDossie = {
  novos: { id: string; titulo: string; depois: string }[]
  alterados: { id: string; titulo: string; antes: string; depois: string }[]
  retirados: { id: string; titulo: string; antes: string }[]
  semMudanca: number
  itens: { id: string; nome: string; antes: number; depois: number }[]
}
export function lerDossie(texto: string, concurso: string, edital: EditalDoDossie): LeituraDoDossie
export function compararDossies(antes: Dossie | null, depois: Dossie, edital: EditalDoDossie): MudancasDoDossie
export function aplicarDossie<E extends EditalDoConcurso>(edital: E, dossie: Dossie | null): E
export function fonteDoTopico(t: Pick<TopicoDoDossie, 'documento' | 'pagina' | 'tema'>): string
```

- `EntradaConcurso` ganha `dossie?: Dossie | null`; `ResumoConcurso` ganha `dossie: { topicos: number } | null` (tópicos do dossiê que existem no edital).
- `EntradaMotivo` ganha `incidenciaOrigem?: 'dossie' | 'usuario'`.

- [ ] **Passo 1: testes de leitura** em `dossie.test.ts`, com um edital inventado: bloco I de 10 itens (matérias `mat-a` 5 e `mat-b` 5), bloco II de 6 (`mat-c`), tópicos `a1`, `a2`, `b1`, `c1`, versão `v1`; e `base()`, que devolve um dossiê válido com `a1` alta ("Dossiê Exemplo", p. 1, "Tema exemplo") e `b1` média.

```ts
const ler = (d: unknown) => lerDossie(typeof d === 'string' ? d : JSON.stringify(d), 'conc-x', edital)
const erros = (d: unknown) => { const r = ler(d); return r.ok ? [] : r.erros }

it('EX-75: aceita o dossiê válido', () => expect(ler(base())).toEqual({ ok: true, dossie: base(), semCorrespondencia: [], editalDiferente: false }))
it('aceita cerca de código e BOM', () => {
  expect(ler('\uFEFF' + JSON.stringify(base())).ok).toBe(true)
  expect(ler('```json\n' + JSON.stringify(base()) + '\n```\n').ok).toBe(true)
})
it('normaliza acento, maiúsculas e página numérica', () => {
  const r = ler({ ...base(), topicos: [{ id: 'a1', incidencia: 'Média', documento: ' Dossiê Exemplo ', pagina: 3 }] })
  expect(r.ok && r.dossie.topicos).toEqual([{ id: 'a1', incidencia: 'media', documento: 'Dossiê Exemplo', pagina: '3' }])
})
it('EX-76: recusa o arquivo de outro concurso', () => expect(erros({ ...base(), concurso: 'conc-y' })).toEqual(['Este dossiê é do concurso "conc-y", e o aberto é "conc-x".']))
it('recusa o que não é JSON', () => expect(erros('oi')).toEqual(['O arquivo não é um JSON válido.']))
it('recusa formato desconhecido', () => expect(erros({ ...base(), formato: 'x/9' })).toEqual(['Formato desconhecido: "x/9". O esperado é "delogocon-dossie/1".']))
it('recusa arquivo grande', () => expect(erros(' '.repeat(LIMITE_DOSSIE + 1))).toEqual(['O arquivo passa de 900 KB.']))
it('junta os erros de cada tópico', () => {
  expect(erros({ ...base(), topicos: [
    { id: 'a1', incidencia: 'altíssima', documento: 'D' },
    { id: 'a2', incidencia: 'alta' },
    { id: 'b1', incidencia: 'alta', documento: 'D: x' },
    { id: 'c1', incidencia: 'alta', documento: 'D' },
    { id: 'c1', incidencia: 'baixa', documento: 'D' }
  ] })).toEqual([
    'Tópico "a1": incidência "altíssima" não existe. Use alta, media ou baixa.',
    'Tópico "a2": falta o documento.',
    'Tópico "b1": o documento não pode ter dois-pontos seguidos de espaço.',
    'Tópico "c1" aparece mais de uma vez.'
  ])
})
it('EX-77: descarta e lista o tópico que não existe no edital', () => {
  const r = ler({ ...base(), topicos: [...base().topicos, { id: 'zz', incidencia: 'alta', documento: 'D' }] })
  expect(r).toMatchObject({ ok: true, semCorrespondencia: ['zz'] })
  expect(r.ok && r.dossie.topicos.map((t) => t.id)).toEqual(['a1', 'b1'])
})
it('avisa quando a versão do edital é outra', () => expect(ler({ ...base(), editalVersao: 'v0' })).toMatchObject({ ok: true, editalDiferente: true }))
it('EX-78: itens por matéria precisam fechar com os blocos', () => {
  const com = (itens: object, nota: string | undefined = 'Nota.') => erros({ ...base(), itensPorMateria: itens, notaDoPeso: nota })
  expect(com({ 'mat-a': 7, 'mat-b': 3, 'mat-c': 6 })).toEqual([])
  expect(com({ 'mat-a': 7, 'mat-b': 4, 'mat-c': 6 })).toEqual(['Bloco I: os itens somam 11, e o edital tem 10.'])
  expect(com({ 'mat-a': 7, 'mat-c': 6 })).toEqual(['Falta a quantidade de itens da matéria "mat-b".'])
  expect(com({ 'mat-a': 7, 'mat-b': 3, 'mat-c': 6 }, '')).toEqual(['Falta "notaDoPeso", que diz de onde vêm os itens por matéria.'])
})
```

  Mais dois casos no mesmo estilo: quantidade negativa ou quebrada (`Itens da matéria "mat-a" precisam ser um número inteiro, de 0 em diante.`) e raiz que é lista ou `null` (`O arquivo não é um JSON válido.`).

- [ ] **Passo 2: testes de aplicar e comparar.**

```ts
it('EX-79: aplicar troca a incidência inteira e preserva o resto', () => {
  const r = aplicarDossie(edital, base())
  expect(r.topicos.find((t) => t.id === 'a1')).toMatchObject({ incidencia: 'alta', incidenciaFonte: 'Dossiê Exemplo, p. 1: Tema exemplo' })
  expect(r.topicos.find((t) => t.id === 'a2')).not.toHaveProperty('incidencia')
  expect(edital.topicos.some((t) => t.incidencia)).toBe(false) // não muda a entrada
  expect(aplicarDossie(edital, null)).toEqual(edital)
})
it('dossiê velho: ignora tópico que sumiu e itens que não fecham mais', () => {
  const velho = { ...base(), topicos: [{ id: 'sumiu', incidencia: 'alta', documento: 'D' }], itensPorMateria: { 'mat-a': 1, 'mat-b': 1, 'mat-c': 1 }, notaDoPeso: 'N' } as Dossie
  expect(aplicarDossie(edital, velho)).toEqual(edital)
})
it('EX-80: comparar separa novos, alterados, retirados e itens', () => {
  const antes = { ...base(), topicos: [t('a1', 'alta'), t('a2', 'alta'), t('b1', 'media')] }
  const depois = { ...base(), topicos: [t('a1', 'baixa'), t('b1', 'media'), t('c1', 'alta')], itensPorMateria: { 'mat-a': 7, 'mat-b': 3, 'mat-c': 6 }, notaDoPeso: 'N' }
  const m = compararDossies(antes, depois, edital)
  expect([m.novos, m.alterados, m.retirados].map((l) => l.map((x) => x.id))).toEqual([['c1'], ['a1'], ['a2']])
  expect(m.semMudanca).toBe(1)
  expect(m.itens).toEqual([{ id: 'mat-a', nome: 'Matéria A', antes: 5, depois: 7 }, { id: 'mat-b', nome: 'Matéria B', antes: 5, depois: 3 }])
})
```

  `antes` e `depois` de um tópico são textos prontos: `Alta · Dossiê Exemplo, p. 1: Tema exemplo`. Mudou só a fonte, conta como alterado.

- [ ] **Passo 3:** `pnpm --filter @pf/core-engine test dossie`. Esperado: falha por módulo inexistente.
- [ ] **Passo 4: implementar `dossie.ts`** e exportar em `index.ts`. Validação à mão, no estilo de `lerCardsIA` em `arena.ts`. Ordem: tamanho, JSON, `formato`, `concurso` (cada um encerra com um erro só); depois junta todos os erros de tópicos e itens. `fonteDoTopico` escreve `documento[, p. pagina][: tema]`. `pagina` também não pode ter `": "` (mesma mensagem, com "a página").
- [ ] **Passo 5: resumo do concurso.** Testes em `concurso.test.ts`: com `dossie`, `incidencias` vêm dele, `dossie` é `{ topicos: 2 }` e `notaDoPeso` é a do dossiê **só se** ele trouxe itens que valeram; sem `dossie`, `dossie` é `null` e a nota é a do perfil. `resumirConcurso` aplica o dossiê no começo. Troque os exemplos com nomes de temas e dossiês reais por inventados, mantendo os números dos `EX-49` a `EX-58`, com Português 8 no lugar de 10.
- [ ] **Passo 6: motivo do bloco.** Teste: `incidencia: 'alta', incidenciaOrigem: 'usuario'` → `Incidência alta, ajustada por você`; sem origem ou `dossie` → `Incidência alta nos dossiês`; `incidencia: null` → nenhuma frase. Em `packages/database/src/planejamento.ts`, passe a origem que já é calculada ali.
- [ ] **Passo 7:** `pnpm --filter @pf/core-engine test`, `pnpm --filter @pf/database test` e `pnpm typecheck`. Esperado: tudo passa. Commit: `Regras do dossiê: ler, comparar e aplicar (web 2A, tarefa 1)`.

### Tarefa 2: Dossiê guardado no banco do concurso

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `packages/database/src/dossie.ts`, `packages/database/test/dossie.test.ts`, `packages/database/migrations/0015_*.sql` (gerada)
- Modify: `packages/database/src/schema.ts`, `src/seed.ts`, `src/preparar.ts`, e as entradas `src/index.ts` e `@pf/database/web`

**Interfaces:**
- Consumes: `Dossie`, `aplicarDossie` (tarefa 1).
- Produces:

```ts
export type DossieGuardado = { dossie: Dossie; guardadoEm: string }
export function lerDossieGuardado(b: Banco): DossieGuardado | null
export function guardarDossie(b: Banco, edital: Edital, dossie: Dossie, agora: string): Promise<void>
export function retirarDossie(b: Banco, edital: Edital): Promise<void>
/** seed.ts: o mesmo trabalho de aplicarSeed, para quem já está numa transação */
export function semear(b: Banco, edital: Edital): Promise<void>
```

- [ ] **Passo 1: testes** em `dossie.test.ts`, sobre banco em memória preparado com um edital inventado:
  1. guardar → `topics.incidencia`, `incidencia_fonte` e `disciplines.itens_estimados` mudam, e `lerDossieGuardado` devolve o mesmo dossiê e o instante;
  2. guardar, depois `prepararBanco` de novo com o mesmo edital → a incidência continua (é o defeito que o seed teria);
  3. guardar outro → a incidência do primeiro some;
  4. retirar → `incidencia` e `incidencia_fonte` nulas, itens do edital de volta, `lerDossieGuardado` é `null`;
  5. `incidencia_usuario` igual antes e depois de guardar e de retirar;
  6. falha no meio: com um gatilho SQL temporário que dispara `raise(abort)` ao atualizar um tópico, `guardarDossie` rejeita e o dossiê e a incidência anteriores continuam;
  7. `prepararBanco` com um edital em que um tópico do dossiê sumiu → abre sem erro;
  8. linha com JSON estragado → `lerDossieGuardado` devolve `null` e `prepararBanco` abre.
- [ ] **Passo 2:** `pnpm --filter @pf/database test dossie`. Esperado: falha por módulo inexistente.
- [ ] **Passo 3: tabela** `dossie` no `schema.ts`: `id integer primary key` (sempre 1), `dados_json text not null`, `guardado_em text not null`. Gere com `pnpm --filter @pf/database migracao:gerar`. Não use `settings`: `lerConfig` manda todas as linhas para as telas.
- [ ] **Passo 4: implementar.** `b.transacao` é uma fila: **chamar uma transação dentro de outra trava para sempre**. Por isso o corpo de `aplicarSeed` vira `semear`, `aplicarSeed` passa a ser `b.transacao(() => semear(b, edital))`, e `guardarDossie` e `retirarDossie` abrem uma transação só, com a linha da tabela e `semear`. `prepararBanco` usa `aplicarSeed(b, aplicarDossie(edital, lerDossieGuardado(b)?.dossie ?? null))`, depois de migrar.
- [ ] **Passo 5:** `pnpm --filter @pf/database test` (os dois SQLite) e `pnpm typecheck`. Esperado: tudo passa. Commit: `Dossiê guardado no banco do concurso (web 2A, tarefa 2)`.

### Tarefa 3: Canais

Modelo: **Opus**, esforço médio.

**Files:**
- Modify: `packages/servicos/src/canais.ts`, `src/tratadores.ts`, `src/perfis.ts`; `apps/desktop/src/main/ipc.ts`, `src/main/index.ts`, preload se ele listar canais à mão; `apps/web/src/worker/sessao.ts`, `apps/web/src/ponte.ts`
- Test: `packages/servicos/test/tratadores.test.ts`, `packages/servicos/test/perfis.test.ts`, `apps/web/test/sessao.test.ts`

**Interfaces:**
- Consumes: tarefas 1 e 2.
- Produces, em `canais.ts`:

```ts
export type ConferenciaDoDossie =
  | { ok: false; erros: string[] }
  | { ok: true; topicos: number; semCorrespondencia: string[]; editalDiferente: boolean; mudancas: MudancasDoDossie }
// ApiPf
dossieEscolher(): Promise<Resposta<{ nome: string; texto: string } | null>>  // 'dossie:escolher', só no Windows
dossieConferir(texto: string): Promise<Resposta<ConferenciaDoDossie>>        // 'dossie:conferir', não grava
dossieGuardar(texto: string): Promise<Resposta<null>>                        // 'dossie:guardar'
dossieRetirar(): Promise<Resposta<null>>                                     // 'dossie:retirar'
// Recursos
importarDossie: boolean   // Windows: true; web: false até a entrega B
// OpcoesDosTratadores
concurso: { id: string; edital: Edital }
// perfis.ts
resumoDoConcurso(id: string, edital: Edital | null, complemento: ComplementoDoConcurso | null, dossie: Dossie | null): ResumoConcurso
```

- [ ] **Passo 1: testes.** Em `tratadores.test.ts`: conferir devolve as mudanças e não altera o banco; guardar valida de novo e recusa texto inválido com os erros juntos por espaço; guardar e retirar chamam `motor.mudou()` uma vez; arquivo de outro concurso não muda nada. Em `perfis.test.ts`: `resumoDoConcurso` com dossiê mostra a incidência dele. Em `sessao.test.ts`: `dossieGuardar` seguido de `concursoLer` traz a incidência, e ela continua depois de fechar e abrir a sessão; `dossieEscolher` responde "Disponível só no programa do Windows.".
- [ ] **Passo 2:** rodar os três arquivos. Esperado: falham por canal desconhecido.
- [ ] **Passo 3: implementar.** `dossieEscolher` no `ipc.ts`, no molde de `escolherArquivo`, com filtro `json`; confere o tamanho com `stat` **antes** de ler e lança `O arquivo passa de 900 KB.`. Em `index.ts`, `ligar()` passa o edital do perfil a `registrarIpc`, e `concursoLer` lê o dossiê do banco ativo. Na web, `concursoLer` faz o mesmo.
- [ ] **Passo 4:** `pnpm test` e `pnpm typecheck`. Esperado: tudo passa. Commit: `Canais para conferir, guardar e retirar o dossiê (web 2A, tarefa 3)`.

### Tarefa 4: Prévia de design (aprovação do usuário)

Modelo: **Sonnet**, esforço alto.

**Files:**
- Create: `docs/design/previas/dossie/index.html`

- [ ] **Passo 1:** prévia nos temas claro e escuro, no padrão de `docs/design/previas/web/index.html`, com dados inventados:
  1. Concurso **sem dossiê**: cartão "O que mais cai" com o texto da tarefa 5 e o botão "Importar dossiê";
  2. Concurso **com dossiê**: como hoje, mais "Trocar dossiê" e "Retirar dossiê";
  3. janela de conferência: resumo das mudanças, listas que abrem, itens por matéria, avisos, "Usar este dossiê" e "Cancelar";
  4. janela com o arquivo recusado e a lista de erros;
  5. confirmação de retirada;
  6. Edital sem dossiê.
- [ ] **Passo 2: parar e pedir a aprovação do usuário.** Sem ela, a tarefa 5 não começa.
- [ ] **Passo 3:** commit: `Prévia do dossiê aprovada (web 2A, tarefa 4)`.

### Tarefa 5: Telas

Modelo: **Sonnet**, esforço alto.

**Files:**
- Create: `apps/desktop/src/renderer/src/componentes/importar-dossie.tsx`
- Modify: `telas/Concurso.tsx`, `telas/Edital.tsx`, `componentes/novo-planejamento.tsx` (linha 231), `ajuda/artigos.ts` (linhas 204, 211 e 576), todos em `apps/desktop/src/renderer/src`
- Test: `apps/desktop/test/textos.test.ts`

**Interfaces:**
- Consumes: canais e `recursos().importarDossie` (tarefa 3); `ResumoConcurso.dossie` (tarefa 1).
- Produces: `ImportarDossie({ aoTerminar(): void, aoFechar(): void })` e `resumoDasMudancas(m: MudancasDoDossie): string`.

Textos fixos:

| Onde | Texto |
|---|---|
| Concurso sem dossiê, Windows | "Nenhum dossiê neste concurso. Sem ele, todos os tópicos contam como incidência média, a não ser os que você ajustar em Edital." |
| Concurso sem dossiê, web | O mesmo, sem botão |
| Edital, tópico sem dado | "sem dado" |
| Edital, texto de apoio | "Clique em Alta, Média ou Baixa para ajustar: o seu ajuste vale mais que o dossiê e muda a ordem que o Mentor usa. Tópico sem dado conta como média." |
| Depois de importar | "Dossiê importado: {n} tópicos com incidência." |
| Retirar, confirmação | "Os tópicos voltam a contar como incidência média. Os seus ajustes em Edital continuam." |
| Depois de retirar | "Dossiê retirado." |

- [ ] **Passo 1: teste** de `resumoDasMudancas`: `3 novos · 1 alterado · 2 retirados · 40 sem mudança`; partes zeradas somem; tudo zero vira `Nada muda`.
- [ ] **Passo 2:** rodar. Esperado: falha por função inexistente.
- [ ] **Passo 3: implementar** conforme a prévia aprovada, com `modal.tsx` e `ui.tsx`. A janela segue: escolher → conferir → usar. Cancelar a escolha do arquivo fecha sem aviso. Durante a gravação, os botões ficam desativados. Ao terminar, a página Concurso relê os dados.
- [ ] **Passo 4:** `pnpm --filter @pf/desktop test`, `pnpm typecheck` e conferir as telas nos dois temas com `pnpm dev`, comparando com a prévia item a item. Commit: `Importar e retirar o dossiê na página Concurso (web 2A, tarefa 5)`.

### Tarefa 6: Gerar os três arquivos (confirmação do usuário)

Modelo: **Opus**, esforço alto. Nada desta tarefa entra no git.

**Files:**
- Create: `.spike/gerar-dossies.ts` (a pasta já é ignorada)

- [ ] **Passo 1:** pergunte ao usuário em que pasta, **fora do repositório**, guardar os arquivos.
- [ ] **Passo 2: o script** recebe essa pasta e recusa um caminho dentro do repositório. Para `pf-agente`, `pcpr-delegado` e `pmpr-cadete`: separa cada `incidenciaFonte` por `/^(.+), p\. (.+?): (.+)$/` (falha se alguma não casar) e grava `<concurso>.dossie.json`. Só o da PF leva `itensPorMateria`, com os itens atuais, e a `notaDoPeso` atual do perfil.
- [ ] **Passo 3: ida e volta, dentro do script.** Para cada concurso, `limpo` = edital sem `incidencia` e `incidenciaFonte` (e, na PF, com os itens da tarefa 7). O arquivo gravado é relido por `lerDossie`, sem erro nem `semCorrespondencia`, e `aplicarDossie(limpo, dossie)` precisa ter a mesma incidência, fonte e itens de hoje em cada tópico e matéria. Saída esperada: uma linha `ok` por concurso, com o número de tópicos igual ao de tópicos com `incidencia` no edital atual.
- [ ] **Passo 4:** importe o arquivo da PF pelo app e confira a página Concurso. Como os editais ainda têm a incidência, ela deve ficar igual.
- [ ] **Passo 5: parar.** Peça ao usuário que confirme que guardou uma cópia dos três arquivos. Sem o sim, a tarefa 7 não começa.

### Tarefa 7: Tirar a incidência do projeto

Modelo: **Opus**, esforço alto.

**Files:**
- Modify: `data/perfis/{pf-agente,pcpr-delegado,pmpr-cadete}/edital.json`, `data/perfis/pf-agente/perfil.json`; `packages/database/test/perfis.test.ts`, `apps/desktop/test/concurso.test.ts`, `apps/desktop/scripts/fumaca.mjs`, `apps/web/scripts/fumaca-web.mjs`; `SPEC.md`, `README.md`, `docs/decisoes.md` e o que o passo 5 achar

- [ ] **Passo 1: testes que falham.** Em `perfis.test.ts`, para cada perfil: nenhum tópico tem as chaves `incidencia` ou `incidenciaFonte`, e `JSON.stringify(edital)` não casa com `/dossi/i`. Em `concurso.test.ts`, no teste da PF: `incidencias` vazio, `dossie` nulo e Bloco I com `[8, 8, 8, 8, 7, 7, 7, 7]`.
- [ ] **Passo 2:** rodar os dois. Esperado: falham nos três concursos.
- [ ] **Passo 3: limpar os editais** com um script descartável que preserva a formatação dos arquivos. Na PF: `portugues`, `direito-administrativo`, `direito-constitucional` e `direito-penal` com 8; `legislacao-especial`, `direitos-humanos`, `rlm` e `estatistica` com 7; `observacao` perde a frase das questões por disciplina; `notaDoPeso` do perfil fica igual à da PRF: "O edital só diz os itens de cada bloco; aqui eles estão divididos por igual entre as matérias.". Não mude `versao`: os arquivos da tarefa 6 apontam para ela.
- [ ] **Passo 4: fumaças.** A do Windows ganha uma parada no começo: Concurso sem dossiê mostra o texto da tarefa 5; importa um dossiê inventado, montado em tempo de execução com ids do `edital.json` (inclua um tópico alto de Contabilidade e um de Informática), trocando `dialog.showOpenDialog` como já se faz na linha 125; confere a janela, usa, e a página mostra o tema. As verificações das linhas 977 a 983 e 1176 passam a usar esse dossiê. No fim, retira e confere que voltou. A da web confere o texto sem dossiê, sem botão, e que nenhum `.js` de `dist` casa com `/incidenciaFonte:\s*["'`]/`.
- [ ] **Passo 5: textos.** Procure `dossi` em todos os arquivos do git, inclusive `docs/design/previas`, `novidades.json` e planos, e também cada `documento` dos três arquivos gerados. Onde houver tema, página, contagem ou comentário sobre o conteúdo de um dossiê real, corte ou troque por exemplo inventado; a palavra "dossiê" sozinha pode ficar. Pontos certos: `docs/decisoes.md` 222, 223, 233, 287 e 390; `SPEC.md` 582 e os `EX-49` e `EX-50`.
- [ ] **Passo 6: SPEC e decisões.** SPEC 4.12 e 6.22 (dossiê importado), 6.18 (de onde vem a incidência), uma seção nova **6.26 Dossiê** com o formato, as regras e os `EX-75` a `EX-80`; README (linha 48); em `decisoes.md`, por que a tabela própria, por que `semear`, e a divisão igual do Bloco I da PF. Sem entrada em `novidades.json`: as novidades são escritas quando houver lançamento.
- [ ] **Passo 7: tudo junto:** `pnpm test`, `pnpm typecheck`, `pnpm build:web`, `pnpm --filter @pf/desktop fumaca`, `pnpm --filter @pf/web fumaca`. Esperado: zero falhas. Commit: `Incidência dos dossiês sai dos arquivos do projeto (web 2A, tarefa 7)`.
- [ ] **Passo 8:** revisão do ramo inteiro (Opus) e entrega ao usuário, com o que ele deve testar: importar os três arquivos guardados.

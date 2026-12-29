# Observação e páginas lidas: plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:executing-plans (ou superpowers:subagent-driven-development) e siga tarefa a tarefa. Os passos usam `- [ ]`.

**Situação:** aprovado pelo usuário em 2026-12-28, para execução em sessão nova. Desenho e prévia aprovados no mesmo dia. Nada implementado.

**Objetivo:** anotar, em qualquer registro de estudo, as páginas lidas e uma observação, e rever a anotação anterior antes de estudar.

**Arquitetura:** a regra (o que vale como anotação) é uma função pura em `core-engine`. `packages/database` ganha quatro colunas em `study_sessions` e um arquivo `anotacao.ts`; os registros que já existem aceitam um campo a mais. Há dois canais novos. Nas telas, um componente só, usado em todos os formulários.

**Tecnologia:** TypeScript, Vitest, Drizzle + SQLite, Zod, React + Tailwind v4, Playwright. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-28-observacao-e-paginas-design.md`. **Prévia aprovada:** `docs/design/previas/observacao-paginas/index.html`. Leia os dois antes de começar.

## Restrições gerais

- Tamanho **médio** (CLAUDE.md), só web. Sai como web **1.16.0**; parte do ramo `observacao-paginas`, que é o `origin/main` mais o commit destes documentos. Commits no ramo da sessão; `git add` sempre por caminho.
- Migração **0022**; exemplos **EX-285 em diante** (272 a 284 são do estudo misto); SPEC **6.39**. Confira em `origin/main` se algo já usou esses números; se usou, avance.
- **Não rodar junto com o estudo misto:** os dois mexem nos mesmos formulários.
- Regra da Seção 6: teste primeiro, com o número EX no `it`. `core-engine` sem I/O.
- Os dois campos são **opcionais**. Observação até **500** caracteres; páginas de **1 a 99999**; só a quantidade, de **1 a 9999**.
- Páginas aparecem em todo registro de tempo, **menos no tipo `questoes`**; a observação, em todos. Simulado e Arena não recebem anotação.
- **"Da última vez"** só no painel do bloco e no registro manual. **Nada dele no cronômetro**, nem o botão "Continuar da N" na janela Estudo gravado.
- Interface em pt-BR, só tokens de tema, dois temas e duas cores, contraste 4,5:1. Celular e tablet só por `celular:`, `toque:` ou `useFormato()`. Alturas: 38 e 32 px no computador, 44 no toque.
- `b.transacao` não aninha.
- Push, PR e publicação só a pedido do usuário.

## O que o código obrigou a decidir

1. **A baixa copia a sessão** para cada bloco que recebe o estudo. As cópias saem sem anotação, senão as páginas contam em dobro.
2. **Salvar uma bateria no Histórico reavalia reforço e Falso Domínio.** Mudar só a anotação grava as quatro colunas e não reavalia nada.
3. **O Histórico não muda o tipo** de um estudo. Registro do tipo Questões não mostra páginas; não há o que apagar.
4. A janela **Estudo gravado** continua com **Agora não**; o botão **Marcar revisões** vira **Salvar**.
5. Sair da janela Estudo gravado com algo digitado **pede confirmação**: sem isso, um Esc por engano perde o texto.

## Foco da revisão

Entradas e falhas que o desenho pressupõe e que mais machucariam quem usa. Cada uma tem teste na tarefa indicada.

1. Só o "De" preenchido ao salvar: o app recusa e diz o que falta, sem gravar o estudo sem as páginas em silêncio (tarefa 5).
2. Estudo dividido entre dois blocos e depois "Não era esse": o total de páginas do período não muda em nenhum dos dois momentos (tarefa 2).
3. Corrigir só a observação de uma bateria antiga não cria nem apaga reforço (tarefa 3).
4. Tópico escolhido sem anotação anterior: não mostrar a página de outro tópico (tarefa 2).
5. Observação longa sem espaços ou com quebras de linha não estoura a linha do Histórico no celular (tarefa 8, fumaça).

---

## Parte A: regra e banco

### Tarefa 1: a regra da anotação

**Arquivos:** criar `packages/core-engine/src/anotacao.ts` e `test/anotacao.test.ts`; modificar `src/index.ts`, `src/historico.ts`, `test/historico.test.ts`.

**Produz:**
```ts
export const MAX_OBSERVACAO = 500
export type Anotacao = { paginaDe?: number | null; paginaAte?: number | null; paginas?: number | null; observacao?: string | null }
export type AnotacaoGravada = { paginaDe: number | null; paginaAte: number | null; paginas: number | null; observacao: string | null }
export const temPaginas: (tipo: string | null) => boolean
export function normalizarAnotacao(a: Anotacao | undefined, tipo: string | null): AnotacaoGravada
export const continuarDe: (a: { paginaAte: number | null }) => number | null
// ItemResumo ganha paginas?: number | null; ResumoHistorico ganha paginas: number
```

- [ ] **1.** Escrever o teste:

```ts
const VAZIA = { paginaDe: null, paginaAte: null, paginas: null, observacao: null }
const n = (a: Anotacao, tipo: string | null = 'teoria') => normalizarAnotacao(a, tipo)

describe('6.39 anotação do estudo', () => {
  it('EX-285 de 42 a 57 são 16 páginas; de 10 a 10, uma', () => {
    expect(n({ paginaDe: 42, paginaAte: 57 })).toMatchObject({ paginaDe: 42, paginaAte: 57, paginas: 16 })
    expect(n({ paginaDe: 10, paginaAte: 10 }).paginas).toBe(1)
  })
  it('EX-286 fim antes do começo, ou uma ponta só, é recusado', () => {
    expect(() => n({ paginaDe: 57, paginaAte: 42 })).toThrow('A última página vem antes da primeira.')
    expect(() => n({ paginaDe: 42 })).toThrow('Informe o começo e o fim das páginas.')
    expect(() => n({ paginaAte: 42 })).toThrow('Informe o começo e o fim das páginas.')
  })
  it('EX-287 só a quantidade fica sem começo nem fim', () => expect(n({ paginas: 16 })).toEqual({ ...VAZIA, paginas: 16 }))
  it('EX-288 nada preenchido, e observação só com espaços, é vazio', () => {
    expect(n({})).toEqual(VAZIA)
    expect(normalizarAnotacao(undefined, 'teoria')).toEqual(VAZIA)
    expect(n({ observacao: '  \n ' })).toEqual(VAZIA)
  })
  it('EX-289 observação é aparada e vai até 500', () => {
    expect(n({ observacao: ' parei aqui ' }).observacao).toBe('parei aqui')
    expect(n({ observacao: 'a'.repeat(500) }).observacao).toHaveLength(500)
    expect(() => n({ observacao: 'a'.repeat(501) })).toThrow('A observação passa de 500 caracteres.')
  })
  it('EX-290 no tipo Questões as páginas saem e a observação fica', () => {
    expect(n({ paginaDe: 1, paginaAte: 5, observacao: 'x' }, 'questoes')).toEqual({ ...VAZIA, observacao: 'x' })
    expect(temPaginas(null)).toBe(true)
  })
  it('limites', () => {
    expect(() => n({ paginaDe: 0, paginaAte: 3 })).toThrow('As páginas vão de 1 a 99999.')
    expect(() => n({ paginaDe: 1, paginaAte: 100000 })).toThrow('As páginas vão de 1 a 99999.')
    expect(() => n({ paginas: 10000 })).toThrow('A quantidade de páginas vai de 1 a 9999.')
    expect(() => n({ paginas: 1.5 })).toThrow('A quantidade de páginas vai de 1 a 9999.')
  })
  it('continuar da página seguinte; sem intervalo, não há de onde', () => {
    expect(continuarDe({ paginaAte: 57 })).toBe(58)
    expect(continuarDe({ paginaAte: null })).toBeNull()
  })
})
```
Em `historico.test.ts`, no caso de soma já existente, dar `paginas: 16` a um item e `paginas: 30` a outro e esperar `paginas: 46` no resumo.

- [ ] **2.** `pnpm --filter @pf/core-engine exec vitest run test/anotacao.test.ts test/historico.test.ts`. Esperado: falha (módulo ausente).
- [ ] **3.** Implementar. Com intervalo, `paginas` é calculado e o valor recebido é ignorado.
- [ ] **4.** Rodar de novo: passa.
- [ ] **5.** Commit: `Anotação do estudo: regra`.

### Tarefa 2: colunas, gravação e "da última vez"

**Arquivos:** modificar `packages/database/src/schema.ts`, `repositorios.ts`, `planejamento.ts`, `baixa.ts`, `index.ts`; criar `src/anotacao.ts`, `test/anotacao.test.ts`, `migrations/0022_*.sql` (gerada).

**Consome:** tarefa 1. **Produz:**
```ts
// schema: pageFrom 'page_from', pageTo 'page_to', pageCount 'page_count' (integer), note 'note' (text), todas sem valor obrigatório
export function colunasDaAnotacao(a: AnotacaoGravada): { pageFrom: number | null; pageTo: number | null; pageCount: number | null; note: string | null }
export function anotarSessao(b: Banco, sessaoId: string, a: Anotacao): AnotacaoGravada   // 'Sessão não encontrada.'; arena e simulado: 'Esse registro não recebe anotação.'
export type UltimaAnotacao = AnotacaoGravada & { dia: string }
export function ultimaAnotacao(b: Banco, e: { disciplinaId: string; topicoId: string | null }): UltimaAnotacao | null
// EntradaBateria, o parâmetro de registrarTempo e EntradaBloco ganham anotacao?: Anotacao
```

- [ ] **1.** Acrescentar as colunas e gerar: `pnpm --filter @pf/database migracao:gerar`. Esperado: `0022_*.sql` com quatro `ALTER TABLE study_sessions ADD`, sem recriar a tabela.
- [ ] **2.** Escrever `test/anotacao.test.ts`, com os ajudantes (`bloco`, `estudar`, `bateria`, `AGORA`) copiados de `test/baixa.test.ts`. Casos e o que afirmam:
  - `tempo, bateria e bloco gravam a anotação` — `registrarTempo` com `{paginaDe:42,paginaAte:57,observacao:'x'}` deixa `page_from 42, page_to 57, page_count 16, note 'x'`; `registrarBateria` deixa só `note`; `registrarBloco` grava na sessão cujo id devolve.
  - `anotação inválida não grava nada` — `registrarTempo` com `{paginaDe:5}` rejeita e `select count(*) from study_sessions` continua 0.
  - `bloco com grupo de duas linhas: a anotação fica numa sessão só`.
  - `EX-291 estudo dividido em dois blocos conta as páginas uma vez` — dois blocos de 45 min, estudo de 90 com 16 páginas: duas sessões, `sum(page_count)` = 16.
  - `EX-292 "Não era esse" junta as partes e mantém a anotação` — depois de `desfazerBaixaDoEstudo`, uma sessão com 16 e a observação. Repetir anotando **depois** da baixa, com `anotarSessao` no `sessaoIds[0]`.
  - `EX-293 a última anotação é a do mesmo tópico; sem tópico, a da matéria` — anotações em `cont-1` (mais antiga) e `cont-2`: pedir `cont-1` devolve a de `cont-1`; pedir `null` devolve a de `cont-2`; pedir um tópico sem anotação devolve `null`; registro mais novo sem anotação é ignorado.
  - `anotar registro de arena é recusado`.
- [ ] **3.** Rodar: falha.
- [ ] **4.** Implementar. Normalizar **antes** de abrir a transação, com o tipo que vai ser gravado. Em `baixa.ts`, a cópia da sessão recebe `pageFrom: null, pageTo: null, pageCount: null, note: null`, e a junção de `desfazerBaixaDoEstudo` usa `coalesce` nas quatro colunas. Em `registrarBloco`, com `sessaoId` recebido (bateria), `anotacao` é ignorada.
- [ ] **5.** `pnpm --filter @pf/database exec vitest run`: tudo passa, nos dois motores.
- [ ] **6.** Commit: `Anotação do estudo: colunas, gravação e a última`.

### Tarefa 3: Histórico e detalhe do bloco

**Arquivos:** `packages/database/src/historico.ts`, `planejamento.ts` (`detalheDoBloco`), `test/anotacao.test.ts`.

**Produz:** `ItemHistorico` ganha `estudo: string | null` (o `tipo` da sessão) e os quatro campos de `AnotacaoGravada` (nulos no simulado); `AlteracaoSessao` ganha `anotacao?: Anotacao`, que substitui a anotação inteira; cada item de `DetalheBloco.sessoes` ganha os quatro campos.

- [ ] **1.** Testes:
  - `o Histórico devolve a anotação e soma as páginas` — `resumo.paginas` = 46 com 16 e 30; o filtro por matéria muda a soma.
  - `editar a anotação de um tempo de estudo` — troca as páginas e apaga a observação.
  - `EX-294 mudar só a observação de uma bateria não reavalia nada` — bateria que gerou reforço; guardar `select * from meta_items` e `level_changes`; `editarSessao(b, id, { certas, erradas, brancos, causas, anotacao: { observacao: 'y' } })` com os **mesmos** números; as duas tabelas ficam iguais e o resultado é `{ desfez: { reforco: false, falsoDominio: false }, reforco: null, falsoDominio: null }`.
  - `mudar o placar e a observação juntos reavalia e grava os dois`.
  - `o detalhe do bloco traz a anotação de cada sessão`.
- [ ] **2.** Rodar: falha.
- [ ] **3.** Implementar. Em `editarSessao`, se `alt.anotacao` veio e nenhum outro campo difere do gravado (inclusive as causas), atualizar só as quatro colunas e voltar.
- [ ] **4.** `pnpm --filter @pf/database exec vitest run`: passa.
- [ ] **5.** Commit: `Anotação do estudo: Histórico e detalhe do bloco`.

### Tarefa 4: canais

**Arquivos:** `packages/servicos/src/canais.ts`, `tratadores.ts`, `test/tratadores.test.ts`.

**Produz:**
```ts
sessaoAnotar: 'sessao:anotar'       // (sessaoId: string, anotacao: Anotacao) => Promise<Resposta<AnotacaoGravada>>
anotacaoUltima: 'anotacao:ultima'   // (disciplinaId: string, topicoId: string | null) => Promise<Resposta<UltimaAnotacao | null>>
// tempoRegistrar, bateriaRegistrar, EntradaBloco e AlteracaoSessao aceitam anotacao?: Anotacao
```

- [ ] **1.** Teste: cada um dos três registros com `anotacao` chega ao banco; `sessaoAnotar` e `anotacaoUltima` respondem; `sessaoEditar` com `anotacao` passa; texto de 501 caracteres volta como erro com a mensagem da tarefa 1; campo desconhecido dentro de `anotacao` é recusado.
- [ ] **2.** Rodar `pnpm --filter @pf/servicos exec vitest run`: falha.
- [ ] **3.** Esquema `anotacao = z.object({ paginaDe, paginaAte, paginas, observacao }).strict().partial().optional()` (números `int().nullable()`, texto `max(2000).nullable()`: o limite de 500 é da regra), usado em `bateria`, `tempo`, `bloco` e `alteracaoSessao`. `sessaoAnotar` chama `motor.mudou()`. O preload e a ponte da web saem de `CANAIS` e não mudam.
- [ ] **4.** Passa; `pnpm typecheck` limpo.
- [ ] **5.** Commit: `Anotação do estudo: canais`.

---

## Parte B: telas

### Tarefa 5: o componente dos campos

**Arquivos:** criar `apps/desktop/src/renderer/src/anotacao-textos.ts`, `componentes/anotacao.tsx`, `apps/desktop/test/anotacao-textos.test.ts`.

**Produz:**
```ts
export type CamposDaAnotacao = { modo: 'intervalo' | 'quantidade'; de: string; ate: string; quantas: string; observacao: string }
export function camposDe(a: AnotacaoGravada | null, modo: CamposDaAnotacao['modo']): CamposDaAnotacao
export function anotacaoDe(c: CamposDaAnotacao, comPaginas: boolean): Anotacao | undefined   // undefined se nada foi preenchido
export function erroDaAnotacao(c: CamposDaAnotacao, comPaginas: boolean): string | null      // usa normalizarAnotacao
export function textoPaginas(a: AnotacaoGravada): string | null   // 'p. 42–57 · 16 páginas' | '16 páginas' | '1 página'
export function textoUltima(u: UltimaAnotacao): string            // 'Da última vez (22/12): parou na p. 57' | '… leu 16 páginas' | '… ' + observação
// componentes/anotacao.tsx
export function useAnotacao(inicial?: AnotacaoGravada): [CamposDaAnotacao, (c: CamposDaAnotacao) => void]   // o modo fica em localStorage
export function CamposAnotacao(p: { valor; onChange; comPaginas: boolean; continuar?: number | null }): JSX.Element
export function UltimaVez(p: { disciplinaId: string; topicoId: string | null; onUltima?(u: UltimaAnotacao | null): void }): JSX.Element | null
```

- [ ] **1.** Testes das funções puras: os exemplos dos comentários acima; `EX-295` só o "de" preenchido → `erroDaAnotacao` devolve "Informe o começo e o fim das páginas."; no modo quantidade, o que sobrou em "de" e "até" é ignorado, e vice-versa; com `comPaginas: false`, páginas digitadas não dão erro nem são enviadas; tudo vazio → `anotacaoDe` é `undefined`.
- [ ] **2.** Rodar `pnpm --filter @pf/desktop exec vitest run test/anotacao-textos.test.ts`: falha.
- [ ] **3.** Implementar como na prévia: rótulo "Páginas lidas (opcional)" com o seletor **De X a Y / Só a quantidade** (`Segmentado`), a conta ao lado, o botão **Continuar da N** quando `continuar`, e a observação em `textarea` de duas linhas com `maxLength={500}`. `UltimaVez` não desenha nada sem resultado.
- [ ] **4.** Passa; `pnpm typecheck` limpo.
- [ ] **5.** Commit: `Anotação do estudo: campos`.

### Tarefa 6: onde se preenche

**Arquivos:** `componentes/marcar-revisoes.tsx` (`JanelaRevisoes`), `telas/Foco.tsx`, `componentes/estudo-manual.tsx`, `componentes/painel-bloco.tsx`, `componentes/revisao-marcada.tsx`, `telas/Bateria.tsx`.

**Consome:** tarefas 4 e 5. Em todos, `erroDaAnotacao` impede salvar e mostra a mensagem onde a tela já mostra erros.

- [ ] **1.** **Estudo gravado:** `JanelaRevisoes` ganha a prop `tipo` (de `crono.tipo`; `'reforco'` no reforço) e os campos acima das revisões, sem `continuar`. **Salvar** chama `sessaoAnotar` (se `anotacaoDe` não é `undefined`) e `revisoesMarcar` (se há pedido). Sair (Esc, ✕ ou **Agora não**) com algo digitado pede `window.confirm('Descartar a anotação? O estudo continua gravado.')`.
- [ ] **2.** **Registrar estudo manual:** `UltimaVez` abaixo de disciplina e tópico (`disciplinaId`, `assunto`), com `continuar={continuarDe(ultima)}`; campos abaixo da duração; `comPaginas={temPaginas(tipo)}`; `anotacao` vai no `tempoRegistrar` e no `blocoRegistrar` do reforço.
- [ ] **3.** **Painel do bloco:** `UltimaVez` enquanto o bloco está pendente, com a matéria e o tópico do bloco ou os escolhidos no formulário; campos no formulário de registro; `anotacao` no `blocoRegistrar`. "Registrar só o tempo" de bloco de Questões fica sem páginas.
- [ ] **4.** **Revisão marcada:** campos abaixo dos minutos; `anotacao` no `blocoRegistrar`.
- [ ] **5.** **Bateria:** campos depois de "Por que você errou?"; `comPaginas` só com `tipoDaTela(...)` preenchido e diferente de `'questoes'`; `anotacao` no `bateriaRegistrar`; limpar depois de salvar.
- [ ] **6.** `pnpm typecheck` e `pnpm --filter @pf/desktop exec vitest run`: passam. Conferir no `pnpm dev:web` as cinco telas contra a prévia.
- [ ] **7.** Commit: `Anotação do estudo: telas de registro`.

### Tarefa 7: onde se vê

**Arquivos:** `telas/Historico.tsx`, `componentes/painel-bloco.tsx`, `ajuda/artigos.ts`, `apps/web/novidades.json`.

- [ ] **1.** Linha do Histórico: segunda linha com `textoPaginas` (em `text-gold-tx`) e a observação (`whitespace-pre-line break-words`), só quando houver algo.
- [ ] **2.** Cartão **Tempo**: acrescentar " · N páginas" (ou "1 página") ao detalhe quando `resumo.paginas > 0`.
- [ ] **3.** Editar: `CamposAnotacao` com `useAnotacao(item)` e `comPaginas={temPaginas(item.estudo)}`; `alteracao` leva `anotacao` (o objeto inteiro, `{}` para apagar) só quando os campos mudaram.
- [ ] **4.** CSV: colunas `Página inicial`, `Página final`, `Páginas`, `Observação` no fim.
- [ ] **5.** Painel do bloco: cada sessão da lista mostra páginas e observação abaixo da data.
- [ ] **6.** Ajuda: artigo `anotacao` (os campos, onde preencher, "Da última vez", estudo dividido entre blocos). `novidades.json`: 1.16.0.
- [ ] **7.** `pnpm typecheck` e `pnpm test`: passam.
- [ ] **8.** Commit: `Anotação do estudo: Histórico, painel e Ajuda`.

---

## Parte C: fecho

### Tarefa 8: fumaça, SPEC e decisões

**Arquivos:** `apps/web/scripts/fumaca-web.mjs`, `fumaca-toque.mjs`, `SPEC.md`, `docs/decisoes.md`.

- [ ] **1.** Parte nova `anotacao: ['comeco']` nas duas fumaças. Paradas, cada uma afirmando o texto que aparece: concluir um bloco no cronômetro, anotar 42 a 57 na janela e ver "p. 42–57 · 16 páginas" no Histórico; no registro manual, ver "Da última vez" e usar **Continuar da 58**; o cronômetro **não** mostra "Da última vez"; editar a observação no Histórico e recarregar a página; no celular, observação de 500 caracteres sem espaços, sem rolagem lateral (`scrollWidth <= innerWidth`). Capturas nos dois temas.
- [ ] **2.** A parada que usa "Agora não" continua; onde houver "Marcar revisões", trocar por "Salvar".
- [ ] **3.** `PARTES=anotacao,cronometro,livre,alinhamento pnpm --filter @pf/web fumaca` e, no toque, `PARTES=anotacao`. Esperado: "Tudo certo".
- [ ] **4.** SPEC: 4.3, 4.4, 7, 8 (se o componente for novo na lista) e a nova **6.39**, com os EX-285 em diante. `docs/decisoes.md`: as cinco decisões deste plano e a do cronômetro sem "Da última vez".
- [ ] **5.** Commit: `Anotação do estudo: fumaça, SPEC e decisões`.

### Fecho

- [ ] **1.** Revisão independente do ramo inteiro por um revisor novo, com o desenho e o "Foco da revisão".
- [ ] **2.** Sobre o código final: `pnpm test`, `pnpm typecheck` e as duas fumaças completas, uma de cada vez (mesmas portas). Se uma falhar: corrigir, repetir a parte e depois a completa.
- [ ] **3.** Commit e parar. Push, PR e `pnpm publicar:web` só quando o usuário pedir. As regras do Firestore não mudam.

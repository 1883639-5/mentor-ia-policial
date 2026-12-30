# Bizu em tela cheia e Mural: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Bizu passa a abrir em tela cheia, com o cronômetro à mão, e o Cronograma ganha o Mural: os mesmos blocos em A fazer, Fazendo e Feito.

**Architecture:** As colunas não são gravadas. O canal novo `muralLer` lê os cards, e uma regra pura no `core-engine` os distribui com o card do cronômetro. O fim do estudo sai de `Foco.tsx` para uma peça comum às duas telas, com a decisão numa função pura. A tela cheia do Bizu é a mesma janela com outras classes: o editor não é recriado.

**Tech Stack:** TypeScript, vitest, zod, SQLite, React + Tailwind v4, lucide-react, Playwright (fumaças). Nenhuma biblioteca nova.

**Spec:** `docs/superpowers/specs/2026-12-29-bizu-tela-cheia-e-mural-design.md`. Prévia aprovada: `docs/design/previas/bizu-cheia-e-mural/index.html` (vale para medidas, textos e posições).

## Global Constraints

- Só na web, atrás de `recursos().mural` e `recursos().bizuCheia`. Sem migração, sem nuvem.
- Versão **1.21.0**, SPEC **6.43** (e 4.3, 4.4, 4.8, 4.18), exemplos **EX-351 a EX-366**: os 16 do desenho, na ordem. Base: `origin/main` com a 1.20.0. Se o `main` andou, conferir os três números antes.
- Regras **teste primeiro**; o nome `EX-xx` fica no `describe`/`it`.
- Cores só pelos tokens, nos dois temas, contraste 4,5:1. Diferença de celular e tablet só por `celular:`, `toque:` ou `useFormato()`. Nenhuma classe do computador muda por causa deles.
- Alvo de toque de 44 px (`toque:min-h-11`). Português do Brasil.
- Tudo o que se arrasta também se faz por botão.
- Commits locais no ramo `bizu-cheia-e-mural`. Push, PR e publicação só a pedido do usuário.

## Review Focus

1. O card do cronômetro sumiu ou foi concluído em outro aparelho: o estudo aparece como avulso no alto de Fazendo, e Concluir grava o tempo. (Tarefas 3 e 5)
2. Esc na tela cheia do navegador com a lista de páginas aberta: o navegador sai da tela cheia sozinho, mas só a lista fecha; a folha continua cobrindo o app. (Tarefa 2)
3. Bateria abandonada sem salvar, e depois outro bloco começa: a tela de bateria não traz o placar antigo. (Tarefa 7)
4. Dois toques rápidos em Concluir ou Começar: um registro só, um relógio só. (Tarefa 6)
5. Erradas diminuídas abaixo dos motivos já marcados: os motivos que sobram saem. (Tarefa 3)

## Decisões que o desenho deixou abertas

- **Ciclo:** reforços e revisões marcadas de até hoje + 6 aparecem num grupo **Reforços e revisões**, antes da volta. Sem isso, um reforço venceria sem ser visto.
- **Menos de 1 min e sem placar** no cronômetro: trocar de bloco não pergunta.
- **Fazendo sem cronômetro → Feito:** igual a A fazer → Feito, com os minutos que faltam.
- **Revisão marcada:** concluir por qualquer porta conclui o card. Hoje o tempo vai como avulso, e a revisão continua pendente.
- **Trava ao começar:** a 6.5 só compara assuntos diferentes. O aviso "questões antes da teoria do mesmo assunto", do desenho, é regra nova, e só avisa.

## Arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/mural.ts` (novo) | Colunas, o que cada movimento faz, aviso ao começar |
| `packages/core-engine/src/estudo-misto.ts` | `mudarPlacar` |
| `packages/database/src/mural.ts` (novo) | Lê os cards do Mural |
| `packages/servicos/src/canais.ts`, `tratadores.ts` | Canal `muralLer`; recursos `mural` e `bizuCheia` |
| `renderer/src/cronometro.ts`, `estado.tsx` | `revisaoId`, começar, placar, plano de conclusão |
| `renderer/src/componentes/concluir-bloco.tsx` (novo) | Concluir e a pergunta "Faltou tempo" |
| `renderer/src/componentes/comecar-card.tsx` (novo) | Começar e a pergunta "Já há um estudo em andamento" |
| `renderer/src/componentes/mural/` (novo) | `mural.tsx`, `card-mural.tsx`, `placar-no-card.tsx`, `perguntas.tsx`, `arrastar.ts` |
| `renderer/src/componentes/bizu/` | `tempo.tsx` e `cheia.ts` (novos), `janela.tsx`, `barra.tsx` |
| `renderer/src/pedir-tela-cheia.ts`, `cartao-escondido.ts` (novos) | Tela cheia do navegador; quem esconde o cartão flutuante |

`renderer/` = `apps/desktop/src/renderer/`. Testes de tela pura em `apps/desktop/test/`.

## Antes de começar

- [ ] Worktree novo a partir de `origin/main`, ramo `bizu-cheia-e-mural`. Copiar da pasta principal o desenho, este plano e `docs/design/previas/bizu-cheia-e-mural/`, e commitar.
- [ ] `pnpm install`; `pnpm test` e `pnpm typecheck` passam antes de qualquer mudança.

---

### Tarefa 1: tempo do cronômetro no cabeçalho do Bizu

**Files:** Create `renderer/src/componentes/bizu/tempo.tsx`; Modify `bizu/janela.tsx`, `renderer/src/cronometro.ts`; Test `apps/desktop/test/cronometro.test.ts`.

**Interfaces — Produces:**
```ts
// cronometro.ts: null = sem bloco iniciado. `botao` null = tempo encerrado. `nome` null = contando
export function tempoNoBizu(c: Cronometro, l: LeituraCronometro): { tempo: string; nome: 'pausado' | 'descanso' | 'tempo encerrado' | null; botao: string | null } | null
export function TempoNoBizu(): ReactNode   // tempo.tsx
```

- [ ] **Passo 1: teste que falha**
```ts
describe('EX-366: o tempo no Bizu', () => {
  const T = 1_800_000_000_000
  const min22 = { ...CRONOMETRO_VAZIO, disciplinaId: 'a', iniciadaEm: new Date(T).toISOString(), correndoDesde: T }
  const em = T + 1_337_000 // 22:17
  const ver = (c: Cronometro, t: number) => tempoNoBizu(c, lerCronometro(c, t))
  it('pausa em 22:17 e retoma dali', () => {
    expect(ver(min22, em)).toEqual({ tempo: '22:17', nome: null, botao: 'Pausar' })
    const pausado = acionarVisto(min22, 'estudando', em)
    expect(ver(pausado, em + 600_000)).toEqual({ tempo: '22:17', nome: 'pausado', botao: 'Continuar' })
    const segue = acionarVisto(pausado, 'pausado', em + 600_000)
    expect(ver(segue, em + 603_000)?.tempo).toBe('22:20')
  })
  it('sem bloco iniciado não aparece; encerrado não tem botão', () => {
    expect(ver(CRONOMETRO_VAZIO, T)).toBeNull()
    expect(ver({ ...min22, modo: 'regressivo', tempoMin: 20 }, em)).toMatchObject({ nome: 'tempo encerrado', botao: null })
  })
})
```
- [ ] **Passo 2:** `pnpm --filter @pf/desktop test cronometro` → falha: `tempoNoBizu` não existe.
- [ ] **Passo 3: implementar.** `botao` usa `ROTULO_DO_BOTAO`; `tempo` usa `relogio(l.mostradorSeg)`; `descansando` e `esperando` = "descanso".
- [ ] **Passo 4: `TempoNoBizu`** chama `useLeituraDoCrono` nele mesmo, para a `Escrita` não redesenhar a cada meio segundo. O botão (⏸/▶, `aria-label` = `botao`) faz `prepararSom()` e `setCrono(acionarVisto(c, situacao, Date.now()))`, como o cartão. `onMouseDown` e `onPointerDown` com `preventDefault`: o foco e o cursor ficam no texto. Sem contar: `text-mu` e o nome ao lado (`celular:sr-only`).
- [ ] **Passo 5: cabeçalho.** Entra em `janela.tsx` antes de Exportar PDF. No celular: título e × na 1ª linha; tempo e PDF na 2ª, só com `celular:order-*` e `celular:basis-full`.
- [ ] **Passo 6:** teste passa; `pnpm typecheck`; commit `Bizu: tempo do cronômetro com pausar e retomar`.

### Tarefa 2: Bizu em tela cheia

**Files:** Create `renderer/src/pedir-tela-cheia.ts`, `renderer/src/cartao-escondido.ts`, `bizu/cheia.ts`, `apps/desktop/test/bizu-cheia.test.ts`; Modify `componentes/tela-cheia.tsx`, `bizu/janela.tsx`, `bizu/barra.tsx`, `aviso-cronometro.ts`, `componentes/cartao-cronometro.tsx`, `packages/servicos/src/canais.ts` (recurso `bizuCheia?: boolean`), `apps/web/src/ponte.ts`; Test `apps/desktop/test/aviso-cronometro.test.ts`.

**Interfaces — Produces:**
```ts
// pedir-tela-cheia.ts: o efeito que hoje está em TelaCheia (linhas 47 a 61), ligado só com `ativa`
export function usePedirTelaCheia(ativa: boolean, aoSairDoNavegador: () => void): void
// cartao-escondido.ts: mesmo molde de tela-cheia-aberta.ts
export function escondeuOCartao(): () => void
export const useCartaoEscondido: () => boolean
// bizu/cheia.ts
export type PassoDeSaida = 'fechar_aberto' | 'sair_da_cheia' | 'fechar_bizu'
export function passoDeSaida(e: { algoAberto: boolean; cheia: boolean }): PassoDeSaida
export function lerCheia(): boolean            // chaveLocal('pf.bizu-cheia') === 'sim'
export function guardarCheia(v: boolean): void
// aviso-cronometro.ts: 4º parâmetro
avisoDoCronometroVisivel(situacao, tela, registrando = false, escondido = false): boolean
```

- [ ] **Passo 1: testes que falham**
```ts
describe('SPEC 4.8: sair da tela cheia do Bizu', () => {
  it('primeiro o que está por cima, depois a tela cheia, depois o Bizu', () => {
    expect(passoDeSaida({ algoAberto: true, cheia: true })).toBe('fechar_aberto')
    expect(passoDeSaida({ algoAberto: false, cheia: true })).toBe('sair_da_cheia')
    expect(passoDeSaida({ algoAberto: true, cheia: false })).toBe('fechar_aberto')
    expect(passoDeSaida({ algoAberto: false, cheia: false })).toBe('fechar_bizu')
  })
})
// aviso-cronometro.test.ts
it('escondido por quem já mostra o tempo', () => expect(avisoDoCronometroVisivel('estudando', 'semana', false, true)).toBe(false))
```
- [ ] **Passo 2:** `pnpm --filter @pf/desktop test bizu-cheia aviso-cronometro` → falha.
- [ ] **Passo 3:** implementar as funções. `TelaCheia` passa a usar `usePedirTelaCheia(true, onSair)`, sem mudar de comportamento.
- [ ] **Passo 4: a janela.** `cheia` mora em `JanelaBizu` (começa em `lerCheia()`), e só com `topicoId` escolhido. **A árvore não muda entre os modos**: mesma `div`, mesmo `nav`, mesma `Folha`; trocam as classes.
  - Moldura: sem `p-6`, sem borda, sem raio, sem `max-h` nem `w` fixos.
  - Folha: `toque:max-w-none`, no computador `max-w-[1100px]`, margem pequena no toque.
  - `nav` das páginas: escondido (`hidden`); com a lista aberta, `absolute` por cima da folha, com `data-menu`. Escolher uma página fecha a lista.
  - Cabeçalho numa linha: **Página N de M** (`aria-expanded`), "matéria · assunto", salvamento, `TempoNoBizu`, **PDF**, **Sair da tela cheia**, ×. Em `max-[1100px]:` os dois botões mostram só o ícone, a mesma medida da barra do topo.
  - Na janela, **Tela cheia** fica ao lado de Exportar PDF. No celular, na 2ª linha.
  - `barra.tsx`: `semNomes?: boolean`; "Cor" e "Marca-texto" viram `sr-only`.
- [ ] **Passo 5: sair.** `esc.current`, o voltar e `aoSairDoNavegador` usam `passoDeSaida`; `algoAberto` = menu, lista, exportar, excluir, sem salvar ou renomear. O Esc do navegador chega só como `fullscreenchange`: com algo aberto, fecha isso e a folha segue cobrindo o app. `useVoltar(cheia, …)` e `useVoltar(lista, …)` vêm depois do `useVoltar` que já existe. × grava, fecha e sai. Entrar e sair chama `guardarCheia`.
- [ ] **Passo 6:** com `cheia`, um efeito chama `entrouEmTelaCheia()` (o recado novo espera, 6.37) e `escondeuOCartao()`. `CartaoCronometro` passa `useCartaoEscondido()`. Avisos já ficam em z-50, acima do Bizu.
- [ ] **Passo 7: fumaças.** Na parte `estudo` da web e `bizu` do toque: escrever, entrar em tela cheia, conferir que o mesmo `.bizu-doc` continua (guardar o elemento em `window` antes e comparar com `===`), digitar mais, desfazer com Ctrl+Z, abrir a lista e apertar Esc (a folha fica), Esc de novo (volta à janela), pausar com o texto focado (`document.activeElement` ainda é o editor), fechar e reabrir (abre cheia). No toque: folha com a largura da tela, menos a margem, e nenhuma rolagem lateral.
- [ ] **Passo 8:** `pnpm --filter @pf/desktop test`; `PARTES=estudo` na web e `PARTES=bizu` no toque; commit `Bizu em tela cheia`.

### Tarefa 3: regras puras do Mural

**Files:** Create `packages/core-engine/src/mural.ts`, `packages/core-engine/test/mural.test.ts`; Modify `src/estudo-misto.ts`, `src/index.ts`, `test/estudo-misto.test.ts`.

**Interfaces — Produces:**
```ts
export type ColunaMural = 'a_fazer' | 'fazendo' | 'feito'
export type FiltroMural = 'hoje' | '7dias' | 'tudo'
export type CardMural = {
  id: string; kind: KindItem; activityType: TipoAtividade | null; nivelReforco: NivelReforco | null
  disciplinaId: string | null; disciplina: string | null; topicoId: string | null; topico: string | null
  previstoMin: number; feitoMin: number
  /** dia previsto; null = bandeja ou sessão da volta */
  data: string | null; ordem: number; daVolta: boolean
  /** instante; null = aberto. `feitoEm`: o dia de estudo dele */
  concluidoEm: string | null; feitoEm: string | null
  parcial: boolean; expiresAt: string | null; revisaoMarcada: boolean; daPessoa: boolean
  /** tem estudo gravado; dele, alguma bateria */
  temRegistro: boolean; temBateria: boolean
  /** aviso ao começar (6.5) */
  trava: string | null
}
/** `chave`: 'atrasados', 'reforcos', 'volta', 'bandeja' ou a data */
export type GrupoMural = { chave: string; minutos: number; cards: CardMural[] }
export type Mural = { aFazer: GrupoMural[]; fazendo: CardMural[]; feito: GrupoMural[] }
export function montarMural(e: { hoje: string; ciclo: boolean; filtro: FiltroMural; cards: CardMural[]; doCronometro: string | null }): Mural

export type AcaoMural = 'comecar' | 'escolher' | 'concluir' | 'bateria' | 'registrar' | 'largar' | 'desfazer' | 'reabrir' | 'tem_bateria' | 'ja_feito'
export function acaoAoSoltar(card: CardMural, de: ColunaMural, para: ColunaMural, noCronometro: boolean): AcaoMural | null

type Agendado = { id: string; topicoId: string | null; activityType: TipoAtividade | null; data: string | null }
export function travaParaComecar(card: Agendado, abertos: Agendado[], ctx: ContextoTrava): string | null

// estudo-misto.ts: nunca negativo; baixar `erradas` corta os motivos que sobram, do último para o primeiro de CAUSAS
export function mudarPlacar(b: BateriaAnotada, campo: 'certas' | 'erradas' | 'brancos', valor: number): BateriaAnotada
```

- [ ] **Passo 1: testes que falham.** `card(parcial)` completa com um bloco aberto de Teoria, 60 min, `data: '2026-12-29'`. Hoje = `2026-12-29`.
```ts
const chaves = (gs: GrupoMural[]) => gs.map((g) => [g.chave, g.cards.map((c) => c.id)])
describe('EX-360: filtro de A fazer', () => {
  const cards = [card({ id: 'atras', data: '2026-12-27' }), card({ id: 'hoje' }), card({ id: 'd6', data: '2027-01-04' }), card({ id: 'd7', data: '2027-01-05' }), card({ id: 'band', data: null })]
  const ver = (filtro: FiltroMural) => chaves(montarMural({ hoje: '2026-12-29', ciclo: false, filtro, cards, doCronometro: null }).aFazer)
  it('Hoje, 7 dias e Tudo', () => {
    expect(ver('hoje')).toEqual([['atrasados', ['atras']], ['2026-12-29', ['hoje']]])
    expect(ver('7dias')).toEqual([['atrasados', ['atras']], ['2026-12-29', ['hoje']], ['2027-01-04', ['d6']], ['bandeja', ['band']]])
    expect(ver('tudo').map(([c]) => c)).toEqual(['atrasados', '2026-12-29', '2027-01-04', '2027-01-05', 'bandeja'])
  })
})
describe('Fazendo sai do cronômetro e do tempo registrado', () => {
  const cards = [card({ id: 'parte', feitoMin: 30 }), card({ id: 'relogio' }), card({ id: 'pronto', concluidoEm: '2026-12-29T13:00:00.000Z', feitoEm: '2026-12-29', feitoMin: 60 })]
  it('o do cronômetro vem primeiro', () => expect(montarMural({ hoje: '2026-12-29', ciclo: false, filtro: '7dias', cards, doCronometro: 'relogio' }).fazendo.map((c) => c.id)).toEqual(['relogio', 'parte']))
  it('card do cronômetro que já foi concluído fica em Feito, e o que sumiu não aparece', () => {
    expect(montarMural({ hoje: '2026-12-29', ciclo: false, filtro: '7dias', cards, doCronometro: 'pronto' }).fazendo.map((c) => c.id)).toEqual(['parte'])
    expect(montarMural({ hoje: '2026-12-29', ciclo: false, filtro: '7dias', cards, doCronometro: 'sumiu' }).fazendo.map((c) => c.id)).toEqual(['parte'])
  })
})
describe('EX-361: no Ciclo', () => {
  it('a volta na ordem dela, sem filtro; reforços e revisões antes', () => {
    const cards = [card({ id: 's2', daVolta: true, data: null, ordem: 2 }), card({ id: 's1', daVolta: true, data: null, ordem: 1 }), card({ id: 's3', daVolta: true, data: null, ordem: 3 }), card({ id: 'ref', kind: 'reinforcement', data: '2026-12-31' })]
    const m = montarMural({ hoje: '2026-12-29', ciclo: true, filtro: 'hoje', cards, doCronometro: 's3' })
    expect(chaves(m.aFazer)).toEqual([['reforcos', ['ref']], ['volta', ['s1', 's2']]])
    expect(m.fazendo.map((c) => c.id)).toEqual(['s3'])
  })
})
describe('B4: o que cada movimento faz', () => {
  const T = card({}), Q = card({ activityType: 'questoes' })
  it.each([
    [T, 'a_fazer', 'fazendo', false, 'comecar'], [card({ disciplinaId: null }), 'a_fazer', 'fazendo', false, 'escolher'],
    [T, 'fazendo', 'feito', true, 'concluir'], [Q, 'fazendo', 'feito', true, 'concluir'],
    [T, 'a_fazer', 'feito', false, 'registrar'], [Q, 'a_fazer', 'feito', false, 'bateria'], [card({ feitoMin: 30, temRegistro: true }), 'fazendo', 'feito', false, 'registrar'],
    [T, 'fazendo', 'a_fazer', true, 'largar'], [card({ feitoMin: 30, temRegistro: true }), 'fazendo', 'a_fazer', false, 'desfazer'],
    [card({ temRegistro: true }), 'feito', 'a_fazer', false, 'desfazer'], [card({ temRegistro: true, temBateria: true }), 'feito', 'a_fazer', false, 'tem_bateria'],
    [T, 'feito', 'a_fazer', false, 'reabrir'], [T, 'feito', 'fazendo', false, 'ja_feito'], [T, 'feito', 'feito', false, null]
  ] as const)('%#', (c, de, para, relogio, acao) => expect(acaoAoSoltar(c, de, para, relogio)).toBe(acao))
})
describe('6.5 ao começar', () => {
  const ctx = { prereqs: { dre: ['esc'] }, concluidos: [], nomes: { dre: 'DRE', esc: 'Escrituração' } }
  const teoria = { id: 't', topicoId: 'dre', activityType: 'teoria', data: '2026-12-30' } as const
  const questoes = { id: 'q', topicoId: 'dre', activityType: 'questoes', data: '2026-12-31' } as const
  it('questões antes da teoria do mesmo assunto', () => expect(travaParaComecar(questoes, [teoria], { ...ctx, prereqs: {} })).toBe('Trava didática: a teoria de DRE ainda não foi feita. Ela está na quarta, 30/12.'))
  it('assunto que exige outro', () => expect(travaParaComecar(teoria, [], ctx)).toBe('Trava didática: DRE exige Escrituração antes.'))
  it('já visto não avisa', () => expect(travaParaComecar(questoes, [teoria], { ...ctx, concluidos: ['dre', 'esc'] })).toBeNull())
})
// estudo-misto.test.ts
it('menos erradas que motivos: os que sobram saem', () => {
  expect(mudarPlacar({ certas: 0, erradas: 3, brancos: 0, causas: { desconhecimento: 2, falta_atencao: 1 } }, 'erradas', 2).causas).toEqual({ desconhecimento: 2 })
  expect(mudarPlacar({ certas: 0, erradas: 0, brancos: 0, causas: {} }, 'certas', -1).certas).toBe(0)
})
```
- [ ] **Passo 2:** `pnpm --filter @pf/core-engine test mural estudo-misto` → falha.
- [ ] **Passo 3:** implementar. Dentro do dia, ordem por `ordem`. Fazendo sem cronômetro: por `data`, bandeja no fim. Feito: por `feitoEm` decrescente e, no dia, `concluidoEm` decrescente. `minutos` do grupo: o que falta em A fazer, `feitoMin` em Feito. Grupo vazio não sai. "Bateria" só para `activity` de Questões ou Teste que não seja revisão marcada. `travaParaComecar` olha primeiro o mesmo assunto (só Questões e Teste, com Teoria, Mapeamento ou Lei Seca aberta), depois os pré-requisitos; sem `data`, a frase do dia não aparece.
- [ ] **Passo 4:** testes passam; commit `Mural: regras das colunas e dos movimentos`.

### Tarefa 4: ler o Mural

**Files:** Create `packages/database/src/mural.ts`, `packages/database/test/mural.test.ts`; Modify `packages/database/src/index.ts`, `packages/servicos/src/canais.ts`, `tratadores.ts`, `packages/servicos/test/tratadores.test.ts`, `apps/web/src/ponte.ts` (`mural: true`).

**Interfaces — Produces:**
```ts
export type DadosDoMural = { hoje: string; ciclo: boolean; volta: number | null; cards: CardMural[] }
export async function lerMural(b: Banco, agora: string): Promise<DadosDoMural>
// canais: muralLer: 'mural:ler'  →  muralLer(): Promise<Resposta<DadosDoMural>>; Recursos.mural?: boolean
```

- [ ] **Passo 1: testes que falham** (preparo igual ao de `calendario.test.ts`; os cards e dias saem do cronograma gerado):
  - **EX-351:** bloco de daqui a dois dias; `registrarTempo` 60 min e `baixarEstudo(b, id, agora, bloco)` → `feitoEm` = hoje, `feitoMin` 60, `temRegistro` true.
  - **EX-352:** o mesmo com 32 min → `concluidoEm` null, `feitoMin` 32; em `lerSemana`, status `pendente`.
  - **EX-353:** `registrarBloco({ minutos: 32, terminou: true })` → `feitoEm` hoje, `feitoMin` 32, e nenhum card novo na bandeja.
  - **EX-355:** `concluirItem` sem registro → concluído, `temRegistro` false.
  - **EX-357:** Questões de 45 min; `registrarBateria` de 21 min e `ligarBateria` no card → concluído, `feitoMin` 21, `temBateria` true.
  - **EX-358:** feito com 60 min, `desfazerRegistroBloco` → aberto, `feitoMin` 0, `data` igual à de antes.
  - **EX-359:** com bateria ligada → `temBateria` true, e `desfazerRegistroBloco` recusa com "exclua a bateria no Histórico".
  - **EX-361:** no Ciclo, registrar a 3ª sessão da volta → ela com `feitoEm`, e a 1ª continua a primeira aberta.
  - **EX-362:** reforço de 60 min com 20 → aberto, `feitoMin` 20, mesmo `expiresAt`.
  - Revisão marcada pendente e reforço sem cronograma aparecem; card não cumprido de cronograma antigo e revisão baixada por outra (`baixa_por`), não.
- [ ] **Passo 2:** `pnpm --filter @pf/database test mural` → falha.
- [ ] **Passo 3: `lerMural`.** Uma consulta em `meta_items` com nomes de matéria e assunto, sem `baixa_por`:
  - abertos (`pendente`, `adiado`): os da meta em curso, os da `voltaAtual`, reforços sem meta e revisões marcadas com data até o fim do cronograma;
  - concluídos: `completed_at` a partir de `inicioDoDiaUTC(início)`; no Ciclo, das sessões, só as da `voltaAtual`.

  `temRegistro` e `temBateria` saem de uma consulta só em `study_sessions` (`correct is not null` = bateria). Dia de conclusão com `diaDeEstudo`. `trava` com `contextoTrava` e `travaParaComecar` sobre os abertos. Reforço vencido fica de fora (`estadoReforco`).
- [ ] **Passo 4: canal.** `lidar(CANAIS.muralLer, () => lerMural(b, agora()))`. Teste em `tratadores.test.ts`, no molde de `cronogramaDetalhes`: `{ ok: true, valor: { hoje, cards: [...] } }`.
- [ ] **Passo 5:** `pnpm --filter @pf/database test mural`, `pnpm --filter @pf/servicos test`, `pnpm typecheck`; commit `Mural: canal de leitura`.

### Tarefa 5: contas do cronômetro

**Files:** Modify `renderer/src/cronometro.ts`, `renderer/src/estado.tsx`; Test `apps/desktop/test/cronometro.test.ts`.

**Interfaces — Produces:**
```ts
// Cronometro ganha `revisaoId: string | null`; novoBloco e trocarMateria o zeram, comEscolhas o mantém, abrirDoCard o preenche na revisão marcada
// PreBateria ganha `voltarAoMural?: boolean`
export const cardDoCrono: (c: Cronometro) => string | null       // iniciado: blocoId ?? revisaoId ?? reforcoId (só no tipo Reforço)
export function comecarDoCard(c: Cronometro, card: CardDoCrono, faltaMin: number, p: PreferenciasCronometro, agora: number): Cronometro   // sempre do zero e já correndo
export function estudoEmAndamento(c: Cronometro, cardId: string | null, agora: number): { minutos: number; questoes: number } | null
export const comPlacar: (c: Cronometro, b: BateriaAnotada) => Cronometro    // tudo zero = lista vazia
export type CardParaConcluir = { id: string; previstoMin: number; feitoMin: number; topicoId: string | null }
export type Conclusao =
  | { tipo: 'erro'; texto: string } | { tipo: 'bateria'; pre: PreBateria }
  | { tipo: 'perguntar'; minutos: number; totalMin: number; previstoMin: number }
  | { tipo: 'bloco'; itemId: string; terminou: boolean } | { tipo: 'tempo' }
export function planoDeConclusao(c: Cronometro, minutos: number, porta: 'foco' | 'mural', card: CardParaConcluir | null): Conclusao
```

- [ ] **Passo 1: testes que falham.** `T` como na Tarefa 1; `P = PREFERENCIAS_PADRAO`; `pt` = Teoria, 60 min, matéria `pt`; `q` = Questões; `cardDe(id, previstoMin, feitoMin = 0)`.
```ts
const teoria = comecarDoCard(CRONOMETRO_VAZIO, pt, 60, P, T)
describe('EX-354 e B5: faltou tempo', () => {
  const plano = (min: number) => planoDeConclusao(teoria, min, 'mural', cardDe('pt', 60))
  it('56 de 60 grava; 54 pergunta', () => {
    expect(plano(56)).toEqual({ tipo: 'tempo' })
    expect(plano(54)).toEqual({ tipo: 'perguntar', minutos: 54, totalMin: 54, previstoMin: 60 })
  })
  it('soma o que já estava registrado', () => expect(planoDeConclusao(teoria, 20, 'mural', cardDe('pt', 60, 30))).toMatchObject({ tipo: 'perguntar', totalMin: 50 }))
  it('pelo Cronômetro não pergunta', () => expect(planoDeConclusao(teoria, 32, 'foco', cardDe('pt', 60))).toEqual({ tipo: 'tempo' }))
  it('card que sumiu grava como tempo', () => expect(planoDeConclusao(teoria, 32, 'mural', null)).toEqual({ tipo: 'tempo' }))
  it('menos de 1 minuto', () => expect(planoDeConclusao(teoria, 0, 'mural', null)).toMatchObject({ tipo: 'erro' }))
})
describe('EX-356 e EX-365: já há um estudo em andamento', () => {
  const placar = { certas: 14, erradas: 5, brancos: 1, causas: {} }
  const c = comPlacar(comecarDoCard(CRONOMETRO_VAZIO, q, 45, P, T), placar)
  const em = T + 21 * 60_000
  it('conta minutos e questões; o próprio card não pergunta', () => {
    expect(estudoEmAndamento(c, 'pt', em)).toEqual({ minutos: 21, questoes: 20 })
    expect(estudoEmAndamento(c, 'q', em)).toBeNull()
    expect(estudoEmAndamento(teoria, 'x', T + 20_000)).toBeNull()
  })
  it('descartar e começar: nada passa para o novo', () => {
    const novo = comecarDoCard(c, pt, 60, P, em)
    expect(novo).toMatchObject({ disciplinaId: 'pt', blocoId: 'pt', baterias: [], acumuladoMs: 0, correndoDesde: em, blocoMin: 60 })
  })
})
describe('EX-357 e EX-363: questões', () => {
  const placar = { certas: 14, erradas: 5, brancos: 1, causas: { desconhecimento: 2 } }
  const c = comPlacar(comecarDoCard(CRONOMETRO_VAZIO, q, 45, P, T), placar)
  it('do Mural vai com o card ligado e volta', () =>
    expect(planoDeConclusao(c, 21, 'mural', { ...cardDe('q', 45), topicoId: 't1' })).toMatchObject({ tipo: 'bateria', pre: { duracaoMin: 21, source: 'cronometro', tipo: 'questoes', metaItemId: 'q', topicoId: 't1', placar, voltarAoMural: true } }))
  it('do Cronômetro leva o placar e segue pela baixa', () => {
    const r = planoDeConclusao(c, 21, 'foco', cardDe('q', 45))
    expect(r).toMatchObject({ tipo: 'bateria', pre: { blocoId: 'q', placar } })
    expect(r).not.toHaveProperty('pre.metaItemId')
  })
  it('parar para registrar guarda o placar', () => expect(pararParaRegistrar(c, T + 60_000).baterias).toEqual([placar]))
})
it('EX-362: reforço não pergunta nem termina', () => expect(planoDeConclusao(comecarDoCard(CRONOMETRO_VAZIO, reforco, 60, P, T), 20, 'mural', cardDe('r1', 60))).toEqual({ tipo: 'bloco', itemId: 'r1', terminou: false }))
it('revisão marcada conclui por qualquer porta', () => {
  const c = comecarDoCard(CRONOMETRO_VAZIO, { ...pt, id: 'rev', activityType: 'revisao', revisaoMarcada: true }, 30, P, T)
  expect(cardDoCrono(c)).toBe('rev')
  expect(planoDeConclusao(c, 10, 'foco', cardDe('rev', 30))).toEqual({ tipo: 'bloco', itemId: 'rev', terminou: true })
})
```
- [ ] **Passo 2:** `pnpm --filter @pf/desktop test cronometro` → falha.
- [ ] **Passo 3:** implementar. `comecarDoCard` = `acionar(abrirDoCard(novoBloco(c, p), …), agora)`. A folga é `cobreOBloco`. Textos de erro iguais aos de `Foco.tsx` (linhas 108 e 110). Misto: mesmo `pre` de hoje, com `blocoId`, mais `voltarAoMural` no Mural. `lerCrono` já completa o `revisaoId` que faltar pelo `CRONO_VAZIO`.
- [ ] **Passo 4:** testes novos e antigos passam; `pnpm typecheck`; commit `Cronômetro: começar por um card e plano de conclusão`.

### Tarefa 6: concluir numa peça só

**Files:** Create `renderer/src/componentes/concluir-bloco.tsx`; Modify `telas/Foco.tsx`, `telas/Bateria.tsx`.

**Interfaces — Consumes:** `planoDeConclusao`, `cardDoCrono`. **Produces:**
```ts
export function useConcluirBloco(aoGravar?: () => void): { concluir(porta: 'foco' | 'mural'): Promise<void>; registrarSemPerguntar(): Promise<void>; janelas: ReactNode }
```

- [ ] **Passo 1:** mover `concluir` de `Foco.tsx` (linhas 104 a 145) para o hook, com as mesmas mensagens, `avisarEstudo`, `setRevisar`/`JanelaRevisoes` e estado do cronômetro depois de gravar. O card vem de `pf('blocoDetalhe', cardDoCrono(crono))`; se falhar, `null`. O assunto do reforço sai dele.
- [ ] **Passo 2:** um `useRef` de ocupado barra o segundo toque até o primeiro acabar.
- [ ] **Passo 3: "Faltou tempo"** (`Modal`): "Você estudou 32 de 60 min." Com registro anterior, acrescenta "contando o que já estava registrado". **Terminei o conteúdo** = `blocoRegistrar({ itemId, minutos, terminou: true, iniciadaEm, source: 'cronometro' })`. **Continuar depois** = `tempoRegistrar` com `blocoId`. × não grava e não para o relógio. Vale o tempo mostrado na pergunta. `registrarSemPerguntar` pula a pergunta e segue como Continuar depois.
- [ ] **Passo 4:** `Foco.tsx` usa `concluir('foco')` e `janelas`. Na grade de tipos, fora do misto e com placar, o tipo segue travado com "Zere o placar para trocar o tipo.", e o resumo (`resumoDaBateria`) aparece abaixo, com um botão **Zerar placar**.
- [ ] **Passo 5: `Bateria.tsx`.** Depois de salvar sem `blocoErro`, `voltarAoMural` também leva a `semana` (linha 173 e `soTeoria`).
- [ ] **Passo 6:** fumaça `PARTES=cronometro` da web passa sem mudar o que já existe. Parada nova: dois cliques seguidos em Concluir bloco gravam uma sessão. Commit `Cronômetro: concluir numa peça comum`.

### Tarefa 7: começar um card

**Files:** Create `renderer/src/componentes/comecar-card.tsx`; Modify `componentes/painel-bloco.tsx`, `componentes/trava-aviso.tsx`; Test `apps/desktop/test/cronometro.test.ts` (texto da pergunta).

**Interfaces — Consumes:** `useConcluirBloco`, `comecarDoCard`, `estudoEmAndamento`. **Produces:**
```ts
type CardAComecar = CardDoCrono & { disciplina: string | null; faltaMin: number; trava?: string | null }
export function useComecarCard(aoComecar: (id: string) => void): { comecar(card: CardAComecar): void; abrirNoCronometro(card: CardAComecar): void; janelas: ReactNode }
// cronometro.ts
export function textoDoAndamento(atual: string, e: { minutos: number; questoes: number }, novo: string): string
```

- [ ] **Passo 1: teste que falha**
```ts
it('EX-365: a pergunta diz o que há no relógio', () => {
  expect(textoDoAndamento('Contabilidade', { minutos: 32, questoes: 0 }, 'Português')).toBe('Contabilidade está com 32 min. Esse tempo não passa para Português.')
  expect(textoDoAndamento('Contabilidade', { minutos: 21, questoes: 20 }, 'Português')).toBe('Contabilidade está com 21 min e 20 questões. Esse tempo não passa para Português.')
  expect(textoDoAndamento('Português', { minutos: 32, questoes: 0 }, 'Português')).toBe('Português está com 32 min. Esse tempo não passa para o outro bloco.')
})
```
- [ ] **Passo 2:** rodar, falhar, implementar.
- [ ] **Passo 3: `comecar`**, nesta ordem: matéria excluída (`materiaExcluida`) → aviso `MATERIA_DO_CARD_EXCLUIDA`; `trava` → `TravaAviso` com `rotulos={{ confirmar: 'Começar mesmo assim', escolher: 'Cancelar' }}` (propriedade nova, opcional); `estudoEmAndamento` → a pergunta; senão `comecarDoCard`. Se o card já é o do cronômetro, só retoma com `acionarVisto`. Começar, retomar e descartar chamam `setPreBateria(null)`, para uma bateria abandonada não voltar com o placar antigo.
- [ ] **Passo 4: a pergunta** (`Modal` "Já há um estudo em andamento"): **Concluir {matéria} antes** = `concluir('mural')`, e o outro não começa; **Descartar os 32 min e começar**; × não muda nada.
- [ ] **Passo 5: painel.** O botão Cronômetro usa `abrirNoCronometro`: mesma pergunta, e depois `abrirDoCard` parado e `navegar('foco')`, como hoje. Ajustar a parada da fumaça que hoje espera o tempo passar de um card para outro, se houver.
- [ ] **Passo 6:** testes; `PARTES=cronometro`; commit `Começar um card sem levar o tempo do outro`.

### Tarefa 8: a visão Mural, com botões

**Files:** Create `componentes/mural/{mural,card-mural,placar-no-card,perguntas}.tsx`; Modify `telas/Semana.tsx`, `componentes/painel-bloco.tsx`.

**Interfaces — Consumes:** Tarefas 3 a 7. **Produces:** `Mural({ versao, onAbrir(id, registrar?: boolean), onMudou })`; `PainelBloco` ganha `irParaRegistro?: boolean` (rola até Registrar estudo e foca os minutos).

- [ ] **Passo 1: visão.** Em `Semana.tsx`, o `prioridades` vira `area: 'calendario' | 'mural' | 'prioridades'`. A chave `pf.cronograma-visao.<perfil>` aceita também `'mural'`, e com ela o Cronograma abre no Mural (`visaoInicial` segue cuidando de Mês, Semana e Dia). Botão **Mural** entre Dia e Prioridades, só com `recursos().mural`; `celular:flex-auto` para os cinco caberem em 360 px. As setas de data somem no Mural.
- [ ] **Passo 2: `mural.tsx`.** Lê `pf('muralLer')` ao abrir, a cada `versaoMotor` e depois de cada ação. Monta com `montarMural` e `cardDoCrono(crono)`. Filtro Hoje, 7 dias, Tudo em `chaveLocal('pf.mural-filtro')`, escondido no Ciclo. Três colunas com a altura da tela e `overflow-y-auto`; cabeçalho com o total e, em cada grupo, o nome e os minutos. `escondeuOCartao()` enquanto montado. Estudo avulso no cronômetro (ou card que sumiu): faixa no alto de Fazendo, com tempo, Pausar e Concluir. Coluna vazia: "Nada a fazer neste filtro.", "Comece um bloco de A fazer.", "Nada concluído ainda.". Volta que virou desde a leitura anterior: aviso "Volta 3 concluída. Estas são as sessões da volta 4."
- [ ] **Passo 3: `card-mural.tsx`.** Conteúdo e botões da B3, com `chipItem`, `rotuloItem`, selo **Seu** e `textoPrazo`. O corpo é um botão que abre o painel. O tempo e a barra ficam num componente próprio com `useLeituraDoCrono`; descanso e "tempo encerrado" no lugar do tempo (`legendaDoCronometro`).
- [ ] **Passo 4: `placar-no-card.tsx`.** Só no card do cronômetro com `destino(crono) === 'bateria'`. Fora do misto: três `Contador` (Certas, Erradas, Branco), o total de questões e, com erradas, **Por que errei** recolhido, com `causas-do-erro.tsx`. Grava com `setCrono((c) => comPlacar(c, mudarPlacar(…)))`; o + dos motivos para nas erradas. No misto: `resumoDasBaterias` e **+ Bateria** (`JanelaDaBateria`).
- [ ] **Passo 5: ações.** Uma função `agir(acao, card)` atende botão e arrasto:

| Ação | O que faz |
|---|---|
| `comecar` | `useComecarCard().comecar`, e a tela fica no Mural |
| `escolher` | `onAbrir(id)` |
| `concluir` | `useConcluirBloco().concluir('mural')` |
| `bateria` | `setPreBateria` igual a `lancarBateria` do painel; a tela já volta sozinha |
| `registrar` | `onAbrir(id, true)` |
| `largar` | Pergunta: **Registrar o tempo** (`registrarSemPerguntar`) ou **Descartar** (zera) |
| `desfazer` | Confirma com os minutos e, por `blocoDetalhe`, as revisões que saem (`avisoSaem`); `blocoDesfazer` |
| `reabrir` | `itemConcluir(id, false)` |
| `tem_bateria` | Aviso "Este bloco tem bateria. Para refazer, exclua a bateria no Histórico.", com a ação **Abrir Histórico** |
| `ja_feito` | Aviso "Este bloco já foi feito. Leve para A fazer se quiser refazer." |

  Depois de mudar de coluna, um `role="status"` escondido diz "Português foi para Fazendo.". Sem arrastar, voltar para A fazer fica num menu do card (**Voltar para A fazer**), em Fazendo e em Feito.
- [ ] **Passo 6: fumaça da web, parte nova `mural: ['comeco']`.** Paradas: abrir e lembrar a visão; começar e ver o relógio no card, sem o cartão flutuante; 14, 5 e 1 no placar, recarregar a página e o placar continuar; Concluir → bateria com 20 questões; sair sem salvar → card em Fazendo com o placar (EX-363); começar outro bloco, descartar e abrir Registrar bateria: placar vazio; salvar → volta ao Mural, em Feito; Questões de A fazer para Feito e cancelar → continua em A fazer (EX-364); desfazer registro; "Terminei o conteúdo" e "Continuar depois" com o relógio adiantado, como as paradas do cronômetro já fazem. `capturar` nos dois temas.
- [ ] **Passo 7:** `PARTES=mural`, depois `pnpm --filter @pf/desktop test` e `pnpm typecheck`; commit `Mural no Cronograma`.

### Tarefa 9: arrastar e celular

**Files:** Create `componentes/mural/arrastar.ts`, `apps/desktop/test/arrastar.test.ts`; Modify `mural.tsx`, `card-mural.tsx`.

**Interfaces — Produces:**
```ts
export const LIMIAR_PX = 6, TOQUE_LONGO_MS = 330
export type Pega = 'espera' | 'pega' | 'desiste'
/** mouse: pega ao passar do limiar. Toque: pega aos 330 ms parado; mexer antes disso é rolagem */
export function decidirPega(tipo: string, andouPx: number, passouMs: number): Pega
export function colunaEm(x: number, y: number, caixas: { coluna: ColunaMural; caixa: DOMRect }[]): ColunaMural | null
export function useArrastar(e: { ativo: boolean; aoSoltar(id: string, para: ColunaMural): void }): { pego: { id: string; sobre: ColunaMural | null } | null; aoPegar(id: string): (e: React.PointerEvent) => void }
```

- [ ] **Passo 1: testes que falham**
```ts
it('mouse pega pelo movimento; toque, pelo tempo parado', () => {
  expect(decidirPega('mouse', 5, 900)).toBe('espera')
  expect(decidirPega('mouse', 6, 10)).toBe('pega')
  expect(decidirPega('touch', 2, 329)).toBe('espera')
  expect(decidirPega('touch', 2, 330)).toBe('pega')
  expect(decidirPega('touch', 9, 100)).toBe('desiste')
})
it('fora das colunas não há destino', () => expect(colunaEm(5, 5, [{ coluna: 'feito', caixa: new DOMRect(10, 0, 10, 10) }])).toBeNull())
```
  Se o ambiente do vitest não tiver `DOMRect`, usar `{ left, top, right, bottom }` no tipo e no teste.
- [ ] **Passo 2:** rodar, falhar, implementar.
- [ ] **Passo 3: o gancho.** Um fantasma segue o ponteiro com `transform`. Pego no toque, um `touchmove` não passivo com `preventDefault` segura a rolagem; `pointercancel`, Esc ou o card sumir de uma leitura nova cancelam. O clique que vem depois de soltar não abre o painel. O cronômetro redesenhar o card não solta o arrasto.
- [ ] **Passo 4: destino.** A coluna sob o ponteiro ganha borda e o texto da ação de `acaoAoSoltar`: `comecar` e `escolher` "Solte para começar"; `concluir`, `bateria` e `registrar` "Solte para concluir"; `largar`, `desfazer`, `reabrir` e `tem_bateria` "Solte para voltar para A fazer"; `ja_feito` "Já foi feito". Soltar chama `agir`. Placar, botões e a faixa do estudo avulso não iniciam arrasto.
- [ ] **Passo 5: celular** (`useFormato() === 'celular'`): abas "A fazer 9 · Fazendo 1 · Feito 6" (`role="tablist"`), uma coluna por vez, sem arrastar. Abre em Fazendo se houver algo lá; senão, em A fazer.
- [ ] **Passo 6: fumaças.** Web, parte `mural`: arrastar com o mouse para Fazendo e para Feito; soltar fora não muda nada. Toque, parte nova `mural: ['comeco']`: no tablet, toque longo com arrasto (eventos de toque pelo CDP, `Input.dispatchTouchEvent`), deslizar rola a coluna, toque curto abre o painel; no celular, abas e botões; sem rolagem lateral em 360 px; alvos de 44 px.
- [ ] **Passo 7:** `PARTES=mural` nas duas; commit `Mural: arrastar com mouse e toque, abas no celular`.

### Tarefa 10: textos e conferência final

**Files:** Modify `SPEC.md`, `renderer/src/ajuda/artigos.ts`, `apps/web/novidades.json`, `docs/decisoes.md`, `CLAUDE.md` (só se faltar algo).

- [ ] **Passo 1: SPEC.** Seção **6.43 Mural (só na web)** com colunas, movimentos, perguntas e EX-351 a EX-366; 4.3 (concluir comum, revisão marcada, placar); 4.4 (visão Mural, e trocar `@dnd-kit/core` pelo arrastar do navegador); 4.8 e 4.18 (tela cheia e tempo no Bizu); 6.5 (aviso ao começar).
- [ ] **Passo 2: Ajuda.** Artigo do Cronograma: o Mural, atrás de `mural`. Artigo do Bizu: tela cheia e pausar, atrás de `bizuCheia`. No celular, a lista continua dizendo que para editar é melhor o computador.
- [ ] **Passo 3: `novidades.json`, 1.21.0**, com a data do dia:
  - novidade: "Mural no Cronograma: os blocos em A fazer, Fazendo e Feito. Comece qualquer matéria na hora, arrastando ou pelo botão."
  - novidade: "Placar no próprio card: anote certas, erradas e em branco enquanto o tempo corre."
  - novidade: "Bizu em tela cheia, com o cronômetro para pausar e retomar sem sair do texto."
  - melhoria: "Começar outro bloco com tempo no cronômetro agora pergunta o que fazer com ele."
- [ ] **Passo 4:** `docs/decisoes.md`: Fazendo derivado, arrastar próprio, tela cheia sem recriar o editor.
- [ ] **Passo 5: tudo, uma vez:** `pnpm test`, `pnpm typecheck`, `pnpm --filter @pf/web fumaca`, `pnpm --filter @pf/web fumaca:toque`. Falhou: corrigir, repetir a parte e, por último, a completa dela. Antes, conferir que nenhuma outra sessão usa as portas.
- [ ] **Passo 6:** comparar as capturas com a prévia, nos dois temas. Revisão do ramo inteiro. Commit `Web 1.21.0: SPEC, Ajuda e novidades`.
- [ ] **Passo 7:** parar e avisar o usuário. Falta com ele: no tablet de verdade, a tela cheia sem as barras do aparelho, o toque longo e o voltar. Push, PR e `pnpm publicar:web` só a pedido.

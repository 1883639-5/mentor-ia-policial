# Cronômetros: plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:executing-plans (ou superpowers:subagent-driven-development) e siga tarefa a tarefa. Os passos usam `- [ ]`.

**Objetivo:** estudar com cronômetro Livre, Regressivo ou Pomodoro, em quatro mostradores, com tela cheia.

**Arquitetura:** o cronômetro guardado tem só escolhas e instantes. Uma função pura do `core-engine` recebe esse objeto e o "agora" e devolve a situação, o tempo estudado e o que o mostrador deve exibir. Tela, cartão flutuante, topo, tela cheia e sinal leem essa mesma função; nenhum temporizador muda o estado.

**Tecnologia:** TypeScript, Vitest, React + Tailwind v4, Playwright. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-23-cronometros-design.md`. **Prévia aprovada:** `docs/design/previas/cronometros/index.html`. Leia os dois antes de começar.

## Restrições gerais

- **Só comece com a fase 2 (revisões) na `main`.** Crie o ramo `cronometros` a partir dela. O primeiro commit leva o desenho, a prévia e este plano. Procure pelo nome da função, não pelo número da linha.
- Só a versão web. Não mexer em `apps/desktop/src/main`, `src/preload` nem `apps/desktop/novidades.json`.
- Sem migração, canal novo, mudança na nuvem ou nas regras do Firestore.
- `core-engine` sem I/O: o "agora" chega por parâmetro.
- Teste primeiro. EX-117 a EX-129 têm o mesmo nome no `it`. Confira antes se a numeração continua livre.
- Interface em português do Brasil. Cores só por tokens: estudo em `--gold`, descanso em `--mu`. Dois temas, duas cores, contraste mínimo 4,5:1.
- Celular e tablet só por `celular:`, `toque:` ou `useFormato()`. Alvo de toque mínimo: 44 px.
- Limites: alvo e tempo de 5 a 240 (alvo pode ficar vazio); estudo de 5 a 120; descanso de 1 a 60. Padrões: Livre, Círculo, 60, 60, 25, 5, som ligado.
- Publicar, abrir PR e dar push só a pedido do usuário. Nos commits, adicione arquivos pelo caminho.
- O banco só tem dados de teste: não é preciso converter cronômetros salvos em formato antigo, só não quebrar ao lê-los.

## Armadilhas do código atual

1. `espacoLigaRelogio` ignora o Espaço quando existe um `[role="dialog"]`. A tela cheia é um: ela precisa do próprio ouvinte de teclado.
2. `app-aberto.ts` (`temTempoPorRegistrar`) lê `acumuladoMs` e `correndoDesde` do JSON salvo. Não renomeie esses campos.
3. `painel-bloco.tsx` (`abrirNoCronometro`) mexe no cronômetro **mesmo com um bloco em andamento**. No regressivo, trocar o tempo ali encerraria o bloco na hora.
4. Com o celular deitado, `useFormato()` devolve `tablet` (640 px ou mais). Então `celular:` já quer dizer "em pé": é o que empilha Digital e Placas.
5. Os avisos (`Avisos`) ficam fora da tela do cronômetro. Peça a tela cheia ao navegador para `document.documentElement`, não para o relógio: do contrário, os avisos somem.
6. A `fumaca-toque.mjs` acha o relógio por `getByRole('img')` e lê "00:01 de…" no nome. O papel vira `timer` e o texto muda.
7. As duas fumaças e o `dev:web` usam as mesmas portas: uma por vez.

## Pontos de atenção na revisão

Casos que o desenho sugere e que mais podem incomodar; cada um tem teste na tarefa indicada.

- Digitar "25" num campo com mínimo 5: o "2" não pode virar 5 no meio da digitação (Tarefa 4).
- Abrir um card com um bloco já em andamento: modo e tempos do bloco não mudam (Tarefa 2).
- O regressivo acaba com o foco no botão, que vira "Concluir bloco": o próximo Espaço não pode concluir (Tarefa 5).
- O relógio do aparelho é atrasado durante o bloco: o tempo não fica negativo (Tarefa 1).
- Desbloquear o celular uma hora depois do fim: situação certa, sem som (Tarefa 6).

## Arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/cronometro.ts` (novo) | Situação e ações, puro |
| `renderer/src/preferencias-cronometro.ts` (novo) | Modo, mostrador, tempos e som deste aparelho |
| `renderer/src/cronometro.ts` | Abrir a partir do card, textos e regra do som |
| `renderer/src/componentes/mostrador.tsx` (novo) | Os quatro desenhos |
| `renderer/src/componentes/escolha-do-cronometro.tsx` (novo) | Modo e campos, antes de iniciar |
| `renderer/src/componentes/tela-cheia.tsx` (novo) | Relógio na tela toda |
| `renderer/src/componentes/sinal-de-fim.tsx` (novo) | Som e aviso, em qualquer tela |
| `estado.tsx`, `Foco.tsx`, `cartao-cronometro.tsx`, `aviso-cronometro.ts`, `barra-topo.tsx`, `Briefing.tsx`, `painel-bloco.tsx`, `Bateria.tsx` | Passam a usar o motor |

`renderer/` é `apps/desktop/src/renderer/`; os testes dele ficam em `apps/desktop/test/`.

---

### Tarefa 1: a conta no motor

**Arquivos:** criar `packages/core-engine/src/cronometro.ts` e `packages/core-engine/test/cronometro.test.ts`; exportar em `src/index.ts`.

**Entrega:**

```ts
export type ModoCronometro = 'livre' | 'regressivo' | 'pomodoro'
export type SituacaoCronometro = 'parado' | 'estudando' | 'pausado' | 'encerrado' | 'descansando' | 'esperando'

export type RelogioGuardado = {
  modo: ModoCronometro
  alvoMin: number | null      // Livre; null = sem alvo
  tempoMin: number            // Regressivo, já com os minutos somados
  estudoMin: number
  descansoMin: number
  acumuladoMs: number         // todo o estudo já fechado (nunca o descanso)
  etapaMs: number             // Pomodoro: a parte de acumuladoMs que é da etapa atual
  correndoDesde: number | null
  descansoDesde: number | null
  rodada: number              // começa em 1
  iniciadaEm: string | null   // null = parado
}

export type LeituraCronometro = {
  situacao: SituacaoCronometro
  estudadoMs: number
  mostradorSeg: number        // Livre: arredonda para baixo; os outros, para cima
  fracao: number              // 0 a 1. Livre: estudado/alvo (sem alvo: fração da hora). Outros: o que falta/total
  rodada: number
  desde: number | null        // instante do fim: em 'encerrado', 'descansando' e 'esperando'
}

export function lerCronometro(c: RelogioGuardado, agora: number): LeituraCronometro
export function acionar<T extends RelogioGuardado>(c: T, agora: number): T        // o botão principal
export function pausarEstudo<T extends RelogioGuardado>(c: T, agora: number): T
export function somarMinutos<T extends RelogioGuardado>(c: T, minutos: number, agora: number): T
```

**Regras que a assinatura não mostra**

- Pomodoro correndo: se `etapaMs + (agora − correndoDesde) ≥ estudo`, o descanso começou em `correndoDesde + (estudo − etapaMs)`, mesmo que nada tenha sido gravado. Depois de `descansoMin`, a situação é `esperando`.
- `acionar`: parado → estudando; estudando → pausado; pausado → estudando; descansando e esperando → estudando, com `rodada + 1` e `etapaMs = 0`; encerrado → devolve o mesmo objeto.
- `pausarEstudo` só age em `estudando`. Se a etapa já acabou, grava o descanso com o instante certo (`descansoDesde`) em vez de pausar.
- `somarMinutos` só age em `encerrado`: o acumulado vira o tempo antigo, e o novo trecho conta a partir de `agora`.
- `agora` menor que `correndoDesde` ou `descansoDesde` vale zero decorrido.

- [ ] **Passo 1: testes que falham.** `h(8, 25)` é `Date.UTC(2026, 11, 23, 11, 25)`; `novo(modo, extra)` monta um relógio parado com os padrões; `min(l)` é `Math.round(l.estudadoMs / 60_000)`.

| `it` | Preparo | Espera de `lerCronometro` |
|---|---|---|
| EX-117 | Livre 60, 8h00 → 9h15 | `estudando`, `mostradorSeg` 4500, `fracao` 1, 75 min |
| EX-118 | Livre `null`, 8h00 → 9h15 | `mostradorSeg` 4500, `fracao` 0,25, 75 min |
| EX-119 | Regressivo 60, 8h00 → 8h40 | `mostradorSeg` 1200, 40 min |
| EX-120 | Regressivo 60, 8h00 → 11h00 | `encerrado`, 0, 60 min, `desde` 9h00 |
| EX-121 | Encerrado às 9h00; `somarMinutos(10)` às 9h30 | 9h39: `estudando`, 60 s; 9h40: `encerrado`, 70 min |
| EX-122 | Regressivo 60, pausa das 8h20 às 8h35 | 9h14: `estudando`; 9h15: `encerrado`, 60 min |
| EX-123 | Pomodoro 25/5, 8h00 → 8h27 | `descansando`, 180 s, 25 min, `desde` 8h25 |
| EX-124 | O mesmo, 9h00 | `esperando`, 0, 25 min, `desde` 8h30 |
| EX-125 | Dois ciclos com `acionar` às 8h30 e 9h00, lido às 9h10 | `estudando`, `rodada` 3, 60 min |
| EX-126 | `acionar` às 8h27 | 8h28: `estudando`, `rodada` 2, `mostradorSeg` 1440, 26 min |
| EX-127 | `JSON.parse(JSON.stringify(c))` às 8h10, lido às 8h28 | `descansando`, 120 s, 25 min |
| EX-128 | Pausa das 8h10 às 8h20 | 8h34: `estudando`; 8h35: `descansando`, 300 s |

  Mais quatro, sem número:
  - `o relógio do aparelho atrasado não dá tempo negativo`: Livre das 8h00, lido às 7h50 → 0 min, `mostradorSeg` 0.
  - `pausar depois do fim da etapa grava o descanso`: Pomodoro, `pausarEstudo` às 8h27 → `descansoDesde` = 8h25, `acumuladoMs` = 25 min, `correndoDesde` nulo.
  - `acionar no encerrado não muda nada`: `toBe(c)`.
  - `o segundo da regressiva só cai quando passa`: Regressivo 60, 400 ms depois → `mostradorSeg` 3600.

- [ ] **Passo 2:** `pnpm --filter @pf/core-engine exec vitest run test/cronometro.test.ts` → falha por falta do módulo.
- [ ] **Passo 3: implemente** e exporte.
- [ ] **Passo 4:** o mesmo comando passa; `pnpm --filter @pf/core-engine typecheck` limpo.
- [ ] **Passo 5:** commit `Motor do cronômetro: livre, regressivo e Pomodoro`.

---

### Tarefa 2: estado, preferências e cards

**Arquivos:** criar `preferencias-cronometro.ts` e `apps/desktop/test/preferencias-cronometro.test.ts`; mudar `estado.tsx`, `cronometro.ts`, `barra-topo.tsx`, `Briefing.tsx`, `painel-bloco.tsx`, `Bateria.tsx`, `Foco.tsx`; testes em `apps/desktop/test/cronometro.test.ts` e `apps/web/test/app-aberto.test.ts`.

**Usa:** tudo da Tarefa 1.

**Entrega:**

```ts
// preferencias-cronometro.ts
export type Mostrador = 'circulo' | 'ponteiros' | 'digital' | 'placas'
export type PreferenciasCronometro = { modo: ModoCronometro; mostrador: Mostrador; alvoMin: number | null; tempoMin: number; estudoMin: number; descansoMin: number; som: boolean }
export const PREFERENCIAS_PADRAO: PreferenciasCronometro
export function lerPreferencias(salvo: string | null): PreferenciasCronometro  // campo ausente ou fora do limite → padrão
export function minutosDoCampo(texto: string, campo: 'alvoMin' | 'tempoMin' | 'estudoMin' | 'descansoMin', anterior: number | null): number | null

// cronometro.ts
export function novoBloco(c: Cronometro, p: PreferenciasCronometro): Cronometro            // zera tempo e blocoMin; mantém matéria, tipo, reforço e caixa
export function abrirDoCard(c: Cronometro, card: CardDoCrono, faltaMin: number, p: PreferenciasCronometro): Cronometro
// CardDoCrono = o parâmetro atual de doCard + { disciplinaId: string }

// estado.tsx
export type Cronometro = RelogioGuardado & { disciplinaId: string; arquivo: string | null; abrirBateria: boolean; tipo: TipoSessao; reforcoId: string | null; blocoMin: number | null }
// useEstado() ganha: prefCrono: PreferenciasCronometro; setPrefCrono(m: Partial<PreferenciasCronometro>): void
```

**Decisões**

- Chave das preferências: `chaveLocal('pf.mostrador')`, uma só para todos os concursos.
- O cronômetro é guardado por concurso, e as preferências, por aparelho. Ao ler um cronômetro parado e sem `blocoMin`, aplique `novoBloco`, para ele não trazer o modo de outro dia.
- `minutosDoCampo` corta nos limites. Vazio vale `null` só no alvo; nos outros, volta ao `anterior`.
- `abrirDoCard`, sem bloco em andamento: aplica `novoBloco`, a matéria e o `doCard`; `alvoMin` e `tempoMin` recebem `max(1, faltaMin)`, e `blocoMin` também. As preferências não mudam.
- `abrirDoCard`, com bloco em andamento: troca matéria e tipo, como hoje; no Livre, troca também o alvo; nos outros modos, os tempos ficam.
- `Briefing` passa a mandar `faltaMin = duracaoMin − (concluidoMin ?? 0)` do primeiro bloco.
- `trocarPerfil` usa `pausarEstudo`. `decorridoMs` some; o topo mostra `mostradorSeg`, com o ícone de pausa em `estudando` e `descansando`.
- `Foco.concluir` usa `Math.round(estudadoMs / 60_000)` e, ao ir para a bateria, `pausarEstudo`. Ao concluir ou zerar, `novoBloco`. `Bateria` também usa `novoBloco` no lugar de `CRONOMETRO_VAZIO`.

- [ ] **Passo 1: testes que falham.**
  - `EX-129`: card com 40 min pendentes no Regressivo → `tempoMin` 40, `lerCronometro` parado com `mostradorSeg` 2400; as preferências seguem com 60.
  - Card com 3 min pendentes → `tempoMin` 3.
  - Bloco regressivo de 60 em andamento + `abrirDoCard` com falta de 10 → `tempoMin` 60, `modo`, `acumuladoMs` e `correndoDesde` iguais, matéria nova.
  - `lerPreferencias`: `null`, `'{'` e `{"estudoMin":999}` → padrão no campo ruim.
  - `minutosDoCampo('', 'alvoMin', 60)` → `null`; `('', 'tempoMin', 60)` → 60; `('2', 'estudoMin', 25)` → 5; `('500', 'tempoMin', 60)` → 240.
  - `app-aberto.test.ts`: ao sair da conta, um Pomodoro no descanso (`acumuladoMs` 1.500.000, `correndoDesde` nulo) é mantido, e `pf.mostrador` é apagado.
- [ ] **Passo 2:** rode `pnpm --filter @pf/desktop test` e `pnpm --filter @pf/web test` ao mesmo tempo → falham os novos.
- [ ] **Passo 3: implemente.** Na tela, só o necessário para compilar: o visual fica igual ao de hoje no Livre.
- [ ] **Passo 4:** os mesmos comandos e `pnpm typecheck` passam. Busca por `decorridoMs` em `apps` não acha nada.
- [ ] **Passo 5:** commit `Cronômetro guardado com modo e preferências do aparelho`.

---

### Tarefa 3: os quatro mostradores

**Arquivos:** criar `componentes/mostrador.tsx` e `apps/desktop/test/mostrador.test.ts`; mudar `cronometro.ts`, `estilos.css` e `Foco.tsx`.

**Entrega:**

```tsx
// cronometro.ts
export function tempoFalado(seg: number): string
export function rotuloDoMostrador(l: LeituraCronometro, modo: ModoCronometro): string
export function partesDoRelogio(seg: number): string[]   // 4500 → ['1','15','00']; 1476 → ['24','36']
// mostrador.tsx
export function MostradorDoCronometro(p: { mostrador: Mostrador; leitura: LeituraCronometro; modo: ModoCronometro; grande?: boolean }): JSX.Element
export function SeletorMostrador(p: { valor: Mostrador; onChange(m: Mostrador): void }): JSX.Element
```

- Os desenhos estão prontos nas funções `circulo`, `ponteiros`, `digital` e `placas` da prévia: mesmas medidas, cores e viewBox, em JSX. As animações das placas são `cai` e `sobe`, em `estilos.css`.
- Raiz com `role="timer"`, `aria-live="off"` e o rótulo por extenso; o resto é `aria-hidden`.
- Placas: cada algarismo guarda o anterior e só gira quando muda. `prefers-reduced-motion` troca sem girar.
- O regressivo com mais de 60 min nos Ponteiros mostra a fatia cheia (na prévia, `inteiro`).

- [ ] **Passo 1: testes que falham.** `tempoFalado`: 0 → `0 segundos`; 61 → `1 minuto e 1 segundo`; 1476 → `24 minutos e 36 segundos`; 4500 → `1 hora e 15 minutos`; 3605 → `1 hora e 5 segundos`; 3661 → `1 hora, 1 minuto e 1 segundo`. `rotuloDoMostrador`: Livre → `24 minutos e 36 segundos`; Regressivo → `Faltam 24 minutos e 36 segundos`; descansando → `Descanso, faltam 3 minutos`; encerrado → `Tempo encerrado`; esperando → `Descanso encerrado`. `partesDoRelogio`: os dois exemplos acima, e 36000 → `['10','00','00']`.
- [ ] **Passo 2:** `pnpm --filter @pf/desktop exec vitest run test/mostrador.test.ts` falha.
- [ ] **Passo 3: implemente** e troque o anel de `Foco.tsx` pelo componente, com o seletor embaixo ligado a `setPrefCrono`.
- [ ] **Passo 4:** teste e typecheck passam. No `pnpm dev:web`, compare os quatro com a prévia nos dois temas e nas duas cores, inclusive com hora (`1:15:00`) e no celular.
- [ ] **Passo 5:** commit `Quatro mostradores no cronômetro`.

---

### Tarefa 4: modos na tela do cronômetro

**Arquivos:** criar `componentes/escolha-do-cronometro.tsx`; mudar `Foco.tsx` e `cronometro.ts`; teste em `apps/desktop/test/cronometro.test.ts`.

**Entrega:**

```ts
export function legendaDoCronometro(c: Cronometro, l: LeituraCronometro): { forte: string; resto: string }
export const ROTULO_DO_BOTAO: Record<SituacaoCronometro, string>
```

`ROTULO_DO_BOTAO`: `Iniciar`, `Pausar`, `Continuar`, `Concluir bloco` (encerrado), `Voltar ao estudo` (descansando e esperando). O `Retomar` de hoje vira `Continuar`.

**Legendas exatas** (`forte` em negrito; os separadores `·` ficam em `resto`)

| Caso | Texto |
|---|---|
| Livre com alvo | `de 1:00:00 · faltam 35:24` |
| Livre, alvo cumprido | **`alvo cumprido`** ` · +15:00` |
| Livre sem alvo | `sem alvo` |
| Regressivo parado | `o tempo desce até 00:00 e para` |
| Regressivo | `24 min estudados de 1h00` |
| Regressivo encerrado | **`Tempo encerrado`** ` · 1h00 estudados` |
| Pomodoro parado | `25 min de estudo, 5 de descanso` |
| Pomodoro, estudo | **`Estudo`** ` · 2º pomodoro · 49 min estudados` |
| Pomodoro, descanso | **`Descanso`** ` · 25 min estudados` |
| Pomodoro, esperando | **`Descanso encerrado`** ` · 25 min estudados` |
| Pomodoro com `blocoMin` | troca `25 min estudados` por `25 de 60 min do bloco` |

- [ ] **Passo 1: testes que falham:** uma linha por caso da tabela. As durações usam `horas()` de `formato.ts`; se ele escrever outra forma para 60 min, vale a dele, na tela e no teste.
- [ ] **Passo 2: implemente os textos;** o teste passa.
- [ ] **Passo 3: a escolha.** Seletor Livre, Regressivo e Pomodoro com `aria-pressed`; os campos e as dicas da prévia. O campo guarda o texto enquanto a pessoa digita e só passa por `minutosDoCampo` ao sair dele, no Enter ou ao iniciar. Mudar um campo ou o modo grava nas preferências e aplica `novoBloco`. Vindo de um card, os campos mostram o tempo do card.
- [ ] **Passo 4: os botões.** Parado: Iniciar. Em andamento: Zerar, o principal e Concluir bloco. Encerrado: Zerar, `+5 min`, `+10 min` e Concluir bloco. O Espaço chama `acionar`, que nada faz no encerrado. Com o bloco iniciado, o modo aparece escrito, sem seletor. O intervalo de 250 ms vale em `estudando` e `descansando`.
- [ ] **Passo 5:** `pnpm test` e `pnpm typecheck` passam. No `dev:web`: digite `25` no Estudo sem o valor pular para 5; faça um bloco em cada modo; concluir continua abrindo a bateria, o reforço ou a janela de revisões.
- [ ] **Passo 6:** commit `Livre, regressivo e Pomodoro na tela do cronômetro`.

---

### Tarefa 5: tela cheia

**Arquivos:** criar `componentes/tela-cheia.tsx`; mudar `Foco.tsx`, `cronometro.ts` e `estilos.css`; teste em `apps/desktop/test/cronometro.test.ts`.

**Entrega:**

```tsx
export function teclaDaTelaCheia(code: string, situacao: SituacaoCronometro): 'acionar' | 'sair' | null
export function TelaCheia(p: { crono: Cronometro; leitura: LeituraCronometro; mostrador: Mostrador; materia: string; tipo: string; onAcionar(): void; onConcluir(): void; onSair(): void }): JSX.Element
```

- [ ] **Passo 1: testes que falham.** `teclaDaTelaCheia`: `Space` + estudando → `acionar`; `Space` + encerrado → `null`; `Escape` e `KeyF` → `sair`; `KeyA` → `null`.
- [ ] **Passo 2: implemente a camada.** Portal no `body`, `fixed inset-0`, `role="dialog"`, `aria-modal`, nome `Cronômetro em tela cheia`. As contas de tamanho são as de `#cheia` na prévia; em pé (`celular:`), Digital e Placas empilham. Um botão só, com `ROTULO_DO_BOTAO`; no encerrado ele chama `onConcluir`, e a tela cheia fecha **antes** de concluir, para a janela de revisões ou a bateria aparecer.
- [ ] **Passo 3: teclado e foco.** Ao abrir, o foco vai para a camada (`tabIndex={-1}`), não para o botão; ao virar `encerrado`, volta para ela. Ao fechar, vai para **Tela cheia**. Tab fica entre o botão e o ×. Ouvinte próprio com `teclaDaTelaCheia`; se o alvo for um botão, o Espaço é dele. **F** abre a partir da tela do cronômetro, sem Ctrl, fora de campos e sem janela aberta.
- [ ] **Passo 4: o navegador.** `document.documentElement.requestFullscreen?.()` com `catch` vazio: sem suporte, a camada já cobre o app. O `fullscreenchange` que sai fecha a camada. `useVoltar(aberta, onSair)` cuida do voltar do celular. Desmontar sai da tela cheia do navegador.
- [ ] **Passo 5: o ×.** Some 3 s depois do último `pointermove` ou `pointerdown`, só em `estudando` e `descansando`; `focus-visible` o mostra. Some por opacidade: continua no Tab. O primeiro toque com ele escondido só o mostra.
- [ ] **Passo 6: a tela acesa.** `navigator.wakeLock?.request('screen')` em `estudando` e `descansando`; pede de novo no `visibilitychange`, porque o navegador solta ao esconder; solta ao pausar ou fechar. Recusa é ignorada.
- [ ] **Passo 7:** testes e typecheck passam. No `dev:web`: os quatro mostradores em 1280×800, 375×812 e 812×375, sem rolagem nem corte, inclusive com `1:15:00`.
- [ ] **Passo 8:** commit `Cronômetro em tela cheia`.

---

### Tarefa 6: sinal de fim e cartão flutuante

**Arquivos:** criar `componentes/sinal-de-fim.tsx`; mudar `cronometro.ts`, `avisos.tsx`, `cartao-cronometro.tsx`, `aviso-cronometro.ts` e `Foco.tsx`; testes em `cronometro.test.ts` e `aviso-cronometro.test.ts`.

**Entrega:**

```ts
export function sinalDeFim(antes: SituacaoCronometro | null, l: LeituraCronometro, agora: number): 'encerrado' | 'descansando' | 'esperando' | null
export function avisoDoCronometroVisivel(situacao: SituacaoCronometro, tela: Tela): boolean
```

- `sinalDeFim`: há sinal quando a situação mudou para uma das três, `antes` não é `null` e `agora − l.desde ≤ 90_000`. Os 90 s cobrem o atraso de até um minuto da aba escondida.
- O cartão aparece fora do Foco em `estudando`, `descansando`, `esperando` e `encerrado`.

- [ ] **Passo 1: testes que falham.** `estudando` → `descansando` há 1 s: sinal; há 60 s: sinal; há 1 h: `null`; `antes` nulo: `null`; mesma situação: `null`; `estudando` → `pausado`: `null`. Cartão: as seis situações em `briefing`, e nenhuma em `foco`.
- [ ] **Passo 2: implemente o sinal.** `SinalDeFim` fica dentro de `Avisos`, ao lado do cartão, e existe também no celular. Avisos por `avisar('ok', …)`: `Tempo encerrado: 1h00 de estudo.`, `Hora do descanso: 5 min.` e `Descanso encerrado. Volte ao estudo quando quiser.` Som por WebAudio, sem arquivo: duas notas curtas (660 e 880 Hz, 150 ms cada, com entrada e saída suaves). O `AudioContext` é criado ou retomado no gesto de `acionar`, porque o navegador bloqueia som sem gesto. Sem suporte, fica só o aviso.
- [ ] **Passo 3: a caixa `Som ao terminar`**, abaixo da caixa da bateria, ligada a `prefCrono.som`.
- [ ] **Passo 4: o cartão.** Títulos: `Cronômetro ativo` (Livre), `Regressivo`, `Tempo encerrado`, `Pomodoro · estudo`, `Pomodoro · descanso` e `Descanso encerrado`. Tempo por `mostradorSeg`, barra por `fracao`, legenda por `legendaDoCronometro`. Primeiro botão: `Pausar` ou `Voltar ao estudo`; no encerrado, só `Voltar ao Foco`.
- [ ] **Passo 5:** testes e typecheck passam. No `dev:web`, com Pomodoro de 5 e 1: vá para Hoje, espere o fim e confira som, aviso e cartão; com a caixa desmarcada, só o aviso.
- [ ] **Passo 6:** commit `Sinal de fim e cartão com os modos do cronômetro`.

---

### Tarefa 7: fumaça, documentos e novidades

**Arquivos:** `apps/web/scripts/fumaca-web.mjs`, `apps/web/scripts/fumaca-toque.mjs`, `SPEC.md`, `ajuda/artigos.ts`, `docs/decisoes.md`, `apps/web/novidades.json`.

- [ ] **Passo 1: fumaça da web.** Adiante o relógio da página como a `fumaca-toque.mjs` já faz com `Date.now`, sem esperar de verdade. Paradas:
  - Regressivo de 60, adiantado 3 h → `Tempo encerrado`; `+10 min`, adiantado 10 min; concluir → registro de 70 min.
  - Pomodoro 25/5: adiantado 27 min → `Descanso`; recarregar a página → continua no descanso; `Voltar ao estudo`, adiantado 10 min; concluir → **um** registro de 35 min.
  - Trocar os quatro mostradores no meio do bloco → o nome do `timer` não volta a zero.
  - Tela cheia por **F**: um botão visível além do ×; Espaço pausa; no regressivo encerrado, com o foco vindo do Pausar, o Espaço não conclui; Esc fecha e devolve o foco.
  - Capturas da tela e da tela cheia nos dois temas.
- [ ] **Passo 2: fumaça do toque.** Troque `getByRole('img')` por `getByRole('timer')`, com a espera no texto novo (`segundos`, sem começar por `0 segundos` nem `1 segundo`). Na tela cheia, em pé e deitado: sem rolagem, botão com 44 px ou mais, e o voltar do aparelho fecha só ela.
- [ ] **Passo 3: documentos.** SPEC 4.3 (modos, mostradores, sinal, cartão), 4.18 (tela cheia no toque), 8 (cores do estudo e do descanso) e uma seção nova com as regras e EX-117 a EX-129 (6.30, se ainda estiver livre). Ajuda: artigo `cronometro`, com os três modos, os mostradores, a tela cheia e o limite do som com o celular bloqueado. `docs/decisoes.md`: situação calculada por instantes, regressivo que para no zero, descanso que espera a pessoa.
- [ ] **Passo 4: novidades.** Entrada nova no topo, na versão seguinte à que estiver lá:
  - `novidade`: `Escolha como contar o tempo: Livre, Regressivo ou Pomodoro, com o descanso que você quiser.`
  - `novidade`: `O relógio agora tem quatro mostradores: Círculo, Ponteiros, Digital e Placas.`
  - `novidade`: `Tela cheia no cronômetro: só o relógio e um botão.`
- [ ] **Passo 5: verificação.** `pnpm test` e `pnpm typecheck` ao mesmo tempo. Depois, uma de cada vez, `pnpm --filter @pf/web fumaca` e `pnpm --filter @pf/web fumaca:toque`; repita as duas com `CANAL=msedge`.
- [ ] **Passo 6:** commit `Cronômetros: fumaça, SPEC, Ajuda e novidades`.
- [ ] **Passo 7: com o usuário, antes de publicar:** num iPhone e num Android, tela cheia, tela acesa, som e voltar. Publicar só a pedido dele.

## Modelo por tarefa

| Tarefas | Modelo | Esforço |
|---|---|---|
| 1 e 2 | Opus | médio |
| 3 a 6 | Sonnet | alto |
| 7 | Haiku; Sonnet se uma fumaça falhar | padrão |
| Revisão final do ramo | Opus | médio |

# Etapa 5 da versão web: celular e tablet — plano

**Situação:** aprovado em 2026-12-22. Execução: uma sessão com Sonnet para as tarefas 2 a 10, como em "Modelo por tarefa". Tarefas 2 a 12 feitas e site publicado em 2026-12-22. A prova da tarefa 1 foi feita depois de publicar, num Android; falta iPhone ou iPad.

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:subagent-driven-development ou superpowers:executing-plans, tarefa por tarefa. Os passos usam caixas (`- [ ]`).

**Objetivo:** ver o cronograma, registrar estudo e acompanhar o rendimento pelo celular e pelo tablet, no mesmo site, sem mudar nada no computador.

**Arquitetura:** um módulo da página decide o formato (celular, tablet ou computador) e o escreve em `<html data-formato>`. O Tailwind ganha as variantes `celular:` e `toque:`, que só valem com esse atributo. As telas são as mesmas; mudam por essas variantes e, onde a estrutura é outra, por `useFormato()`. O app do Windows nunca liga o módulo, então fica sempre em "computador".

**Tecnologia:** React 19, Tailwind 4, Vitest, Playwright com Chrome e Edge simulando toque. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-22-web-etapa-5-celular-design.md`. **Prévia aprovada:** `docs/design/previas/celular/index.html` (telas 1 a 8 no celular, três no tablet). Ela é um esboço de disposição: ícones, mascote e brasão são os do app.

## Restrições gerais

- **Só começa com a etapa 4 na `main`.** Ramo novo a partir dela.
- Nada de push, PR, merge ou `pnpm publicar:web` sem pedido do usuário. `--ensaio` pode.
- Repositório público: nenhum e-mail, uid, chave, endereço do site, nome do projeto ou conteúdo de dossiê em arquivo ou commit.
- Interface em português do Brasil. Cores só pelos tokens; dois temas e duas cores; contraste mínimo 4,5:1.
- Celular: largura menor que 640 px. Tablet: 640 px ou mais, com o toque como ponteiro principal. Computador: o resto.
- Nas telas ajustadas: alvos de 44 px ou mais, sem rolagem da página para o lado, nada que dependa de passar o mouse ou arrastar.
- Nenhuma classe do computador muda. Toda diferença entra por `celular:`, `toque:` ou `useFormato()`.
- Nenhuma tela pergunta "é web?" nem lê a largura por conta própria.
- `politica.ts` só muda se a tarefa 1 mandar.
- Não rodar as fumaças da web junto com `regras:web` ou `dev:web`: as portas são as mesmas.

## Pontos de atenção

Cada um tem teste na tarefa indicada.

1. Girar o celular no meio de um registro: o que foi digitado continua lá (tarefa 3).
2. Apertar o voltar do Android com um bloco aberto: fecha o bloco, não o app (tarefa 4).
3. Tocar num campo no iPhone: a página não dá zoom sozinha, porque o texto do campo tem 16 px (tarefa 2).
4. Aviso ou trava aparecendo no pé da tela: não cobre a barra de navegação (tarefa 3).
5. iPad, que se apresenta como Mac, e Edge no Android, que se apresenta como Chrome: nome certo e caminho de instalar certo (tarefa 8).

## Modelo por tarefa

| Tarefa | Modelo | Esforço |
|---|---|---|
| 1. Prova em aparelho de verdade | Sem código | — |
| 2. Formato, variantes e fumaça do toque | Sonnet | alto |
| 3. Barra, trilho, Registrar e Mais | Sonnet | alto |
| 4. Voltar e janelas em tela cheia | Sonnet | alto |
| 5. Hoje e Cronograma | Sonnet | alto |
| 6. Cronômetro, Bateria e Simulado | Sonnet | alto |
| 7. Cards, Painéis e Avaliações | Sonnet | alto |
| 8. Entrada, aparelho e instalar | Sonnet | médio |
| 9. O mínimo das outras telas | Sonnet | médio |
| 10. Ajuda, README, SPEC e novidades | Sonnet | médio |
| 11. Revisão final | Opus | alto |
| 12. Ensaio da publicação | Haiku | baixo |

Trocar de modelo no meio relê a conversa inteira: faça as tarefas 2 a 10 numa sessão nova com Sonnet, a 11 em outra com Opus e a 12 em outra com Haiku.

## Precisa de você

| Quando | O quê |
|---|---|
| Antes da 2 | A prova da tarefa 1, num Android e, se houver, num iPhone ou iPad: uns 10 minutos |
| Depois da 11 | Dizer se pode enviar o ramo, abrir o PR e juntar na `main` |
| Depois da 12 | Pedir a publicação e fazer a conferência final nos aparelhos |

## Arquivos

Telas e componentes em `apps/desktop/src/renderer/src/` (abaixo, `R/`).

| Arquivo | Papel |
|---|---|
| `R/formato-tela.ts` (novo) | Decide o formato, escreve `data-formato`, `useFormato()` |
| `R/voltar.ts` (novo) | Botão voltar do aparelho. Sem React |
| `R/itens-toque.ts` (novo) | Quais telas ficam na barra, no trilho e no Mais. Sem React |
| `R/componentes/navegacao-toque.tsx` (novo) | `BarraInferior`, `Trilho`, `FolhaRegistrar` |
| `R/telas/Mais.tsx` (novo) | Lista das outras telas, busca, tema, perfil e instalar |
| `R/componentes/calendario/faixa-dias.tsx` (novo) | A semana no alto da visão Dia |
| `R/estilos.css` | Variantes, altura, bordas do aparelho, calendário no celular |
| `R/App.tsx`, `barra-topo.tsx`, `modal.tsx`, `avisos.tsx`, `painel-bloco.tsx` | Moldura do app |
| `R/telas/*` das tarefas 5 a 9 | Só variantes, salvo onde a tarefa diz |
| `apps/web/src/main.tsx`, `apps/web/index.html` | Ligam o formato antes da primeira tela |
| `apps/web/src/nuvem/aparelho.ts`, `apps/web/src/instalacao.ts`, `packages/servicos/src/canais.ts` | Nome do aparelho e caminho de instalar |
| `apps/web/scripts/apoio-fumaca.mjs`, `fumaca-toque.mjs`, `medir-toque.mjs` (novos) | Fumaça do toque |

---

### Tarefa 1: Prova em aparelho de verdade

Sem código: usa o site que já está no ar. Decide o que a tarefa 8 faz com o login.

- [ ] **1.** No aparelho, no Chrome (Android) ou no Safari (iPhone ou iPad): abrir o endereço, tocar em **Entrar com Google** e entrar. Se aparecer "Aberto em outro computador", tocar em **Usar aqui**.
- [ ] **2.** Esperar **Salvo**. Adicionar à tela inicial pelo menu do navegador, abrir pelo ícone e **entrar de novo** ali dentro.
- [ ] **3.** Iniciar o cronômetro, bloquear a tela por 2 minutos, desbloquear: o tempo conta os 2 minutos.
- [ ] **4.** Anotar em `docs/decisoes.md`, seção nova "Versão web: celular e tablet (etapa 5)": aparelho, sistema, navegador, resultado dos três passos e **as palavras exatas** do menu usado para adicionar à tela inicial.
- [ ] **5. Decisão sobre o login:**

| Resultado | O que muda |
|---|---|
| Entrou no navegador e no app instalado | Nada |
| A janela do Google foi bloqueada no primeiro toque e abriu no segundo | Tarefa 8, passo 6 |
| Não entra no navegador, ou entra no navegador e não no app instalado | **Pare** e volte ao desenho: trocar a forma de login é outra decisão |
| Sem iPhone nem iPad para testar | Segue; a Ajuda e `docs/decisoes.md` dizem "não testado no iPhone" |

---

### Tarefa 2: Formato, variantes e fumaça do toque

**Arquivos:**
- Criar: `R/formato-tela.ts`, `apps/web/scripts/{apoio-fumaca,fumaca-toque,medir-toque}.mjs`
- Mudar: `R/estilos.css`, `apps/web/src/main.tsx`, `apps/web/index.html`, `apps/web/scripts/fumaca-web.mjs`, `apps/web/package.json`
- Teste: `apps/desktop/test/formato-tela.test.ts`

**Produz:**

```ts
export type Formato = 'celular' | 'tablet' | 'computador'
export const formatoDe: (m: { estreita: boolean; toque: boolean }) => Formato
/** Só a web chama, antes do primeiro render. Sem isso, o formato é sempre 'computador'. */
export function iniciarFormato(janela: Pick<Window, 'matchMedia'>, raiz: Pick<HTMLElement, 'dataset'>): void
export function lerFormato(): Formato
export function useFormato(): Formato
```

Variantes `celular:` e `toque:` (celular ou tablet); variável CSS `--pe` (altura ocupada no pé da tela). Em `medir-toque.mjs`: `medirToque(): { sobra: number; pequenos: string[]; cortados: string[] }`, para `page.evaluate`.

- [ ] **1. Guarde o "antes".** `pnpm --filter @pf/desktop fumaca` (relógio fixo) e copie `docs/design/capturas/` para fora do repositório. A pasta não vai para o git; a tarefa 9 compara com ela.
- [ ] **2. Teste que falha:**

```ts
it.each([
  [{ estreita: true, toque: true }, 'celular'],
  [{ estreita: true, toque: false }, 'celular'],
  [{ estreita: false, toque: true }, 'tablet'],
  [{ estreita: false, toque: false }, 'computador']
] as const)('%o é %s', (m, f) => expect(formatoDe(m)).toBe(f))

it('sem ser iniciado, é computador', () => expect(lerFormato()).toBe('computador'))

it('acompanha a mudança e escreve na página', () => {
  const j = janelaFalsa({ '(max-width: 639.98px)': true, '(pointer: coarse)': true }) // matchMedia com `mudar(consulta, valor)`
  const raiz = { dataset: {} as DOMStringMap }
  iniciarFormato(j, raiz)
  expect(raiz.dataset.formato).toBe('celular')
  j.mudar('(max-width: 639.98px)', false)
  expect(raiz.dataset.formato).toBe('tablet')
  expect(lerFormato()).toBe('tablet')
})
```

- [ ] **3.** `pnpm --filter @pf/desktop test formato-tela` → falha: o módulo não existe.
- [ ] **4. `formato-tela.ts`:** estado no módulo, `useSyncExternalStore` no gancho. As duas consultas são as do teste.
- [ ] **5.** O mesmo comando → passa.
- [ ] **6. `estilos.css`**, logo depois dos `@import`. Sem `:where`, para vencer as classes `max-[1100px]:` que já existem:

```css
@custom-variant toque (:is([data-formato='celular'], [data-formato='tablet']) &);
@custom-variant celular ([data-formato='celular'] &);
:root { --pe: 0px; }
[data-formato='celular'] { --pe: calc(64px + env(safe-area-inset-bottom)); }
[data-formato='tablet'] { --pe: env(safe-area-inset-bottom); }
```

  E mais duas regras para `celular` e `tablet`: `html`, `body` e `#root` com `100dvh`; `input`, `select` e `textarea` com `font-size: 16px` (com `!important`, para vencer `text-sm`).
- [ ] **7. Página:** em `index.html`, `content="width=device-width, initial-scale=1, viewport-fit=cover"`. Em `main.tsx`, `iniciarFormato(window, document.documentElement)` antes de `createRoot`.
- [ ] **8. Fumaça:** tire de `fumaca-web.mjs` para `apoio-fumaca.mjs` a construção do emulador, o servidor, `parada`, `afirmar`, `pf`, `esperarApp`, `concluirComeco` e a vigia de console e de rede, sem mudar o comportamento. `pnpm --filter @pf/web fumaca` → continua sem falhas.
- [ ] **9. `medirToque`**, dentro da página:
  - `sobra`: `document.documentElement.scrollWidth - innerWidth`, ou o maior excesso de `main` se for maior;
  - `pequenos`: botões, links, campos e `[role=button]` visíveis com largura ou altura menor que 44 px, contando a `<label>` que os envolve. Fora: links no meio de um parágrafo;
  - `cortados`: elementos visíveis com texto cuja borda direita passa de `innerWidth`, fora de um recipiente com rolagem lateral própria.
- [ ] **10. `fumaca-toque.mjs`**, com `"fumaca:toque"` em `package.json` no molde de `fumaca`. Três aparelhos, cada um num contexto com `isMobile: true, hasTouch: true`: celular 390 × 844, tablet em pé 820 × 1180 e tablet deitado 1180 × 820. Capturas em `docs/design/capturas/toque/`, nos quatro temas. Primeira parada: entra como pessoa de teste, conclui o começo e confere:

```js
afirmar((await page.evaluate(() => document.documentElement.dataset.formato)) === esperado, 'formato')
afirmar((await page.locator('input, select').first().evaluate((e) => getComputedStyle(e).fontSize)) === '16px', 'campo sem zoom') // em Registrar bateria
```

  E, num contexto comum de 1280 × 800, `data-formato` é `computador`.
- [ ] **11.** `pnpm --filter @pf/web fumaca:toque` → passa. `pnpm test` e `pnpm typecheck` → passam.
- [ ] **12. Commit:** `Formato da tela, variantes e fumaça do toque (web 5, tarefa 2)`

---

### Tarefa 3: Barra, trilho, Registrar e Mais

**Arquivos:**
- Criar: `R/itens-toque.ts`, `R/componentes/navegacao-toque.tsx`, `R/telas/Mais.tsx`
- Mudar: `R/estado.tsx` (`Tela` ganha `'mais'`), `R/App.tsx`, `R/componentes/{barra-topo,avisos,seletor-perfil}.tsx`, `R/telas/Semana.tsx` (aviso da trava)
- Teste: `apps/desktop/test/itens-toque.test.ts`, `fumaca-toque.mjs`

**Consome:** `useFormato`, `celular:`, `toque:`, `--pe`.
**Produz:**

```ts
export type ItemToque = { id: Tela | 'registrar'; nome: string }
export const itensDaBarra: (f: 'celular' | 'tablet') => ItemToque[]
export const itensDoMais: (f: 'celular' | 'tablet', r: Recursos) => { id: Tela; nome: string }[]
/** O item aceso: uma tela que está no Mais acende Mais; 'avaliacao' acende Painéis; 'bateria' acende Registrar. */
export const itemAceso: (tela: Tela, f: 'celular' | 'tablet') => ItemToque['id']
```

- [ ] **1. Teste que falha:**

```ts
const nomes = (l: { nome: string }[]) => l.map((i) => i.nome)
it('barra do celular', () => expect(nomes(itensDaBarra('celular'))).toEqual(['Hoje', 'Cronograma', 'Registrar', 'Painéis', 'Mais']))
it('trilho do tablet', () => expect(nomes(itensDaBarra('tablet'))).toEqual(['Hoje', 'Cronograma', 'Cronômetro', 'Cards', 'Painéis', 'Registrar', 'Mais']))
it('Mais do celular', () =>
  expect(nomes(itensDoMais('celular', web))).toEqual(['Arena de flashcards', 'Cronômetro', 'Simulados', 'Caderno de erros', 'Histórico', 'Conquistas', 'Bizus', 'Edital', 'Concurso', 'Configurações', 'Seu perfil', 'Atualizações', 'Ajuda']))
it('no tablet, o que está no trilho sai do Mais', () => expect(nomes(itensDoMais('tablet', web))).not.toContain('Cronômetro'))
it('quem administra vê Administração antes de Configurações', () => {
  const l = nomes(itensDoMais('celular', { ...web, administracao: true }))
  expect(l.indexOf('Administração')).toBe(l.indexOf('Configurações') - 1)
})
it.each(['celular', 'tablet'] as const)('%s: toda tela do menu do computador tem caminho', (f) => {
  const caminhos = new Set([...itensDaBarra(f), ...itensDoMais(f, web)].map((i) => i.id))
  for (const { id } of itensNav(web)) if (id !== 'bateria') expect(caminhos).toContain(id) // a bateria abre por Registrar
})
it.each([['caderno', 'mais'], ['avaliacao', 'paineis'], ['bateria', 'registrar'], ['semana', 'semana']] as const)('%s acende %s', (t, i) => expect(itemAceso(t, 'celular')).toBe(i))
```

- [ ] **2.** `pnpm --filter @pf/desktop test itens-toque` → falha. Escreva `itens-toque.ts` → passa.
- [ ] **3. Fumaça que falha.** Nova parada, nos três aparelhos:
  - `nav[aria-label="Navegação principal"]` tem os itens do teste, com `aria-current="page"` no aceso;
  - Registrar abre uma folha (`role="dialog"`, "O que registrar?") com **Bateria de questões**, **Tempo de estudo** e **Placar de simulado**, que levam à tela da bateria, ao formulário de estudo manual e à tela de simulados;
  - `pequenos` vazio na barra, no alto e na folha;
  - **girar:** em Registrar bateria, preencher Certas com 7, trocar o tamanho para 844 × 390 e voltar: Certas continua 7;
  - **pé livre:** disparar um aviso (salvar uma bateria) e conferir que a caixa dele termina acima do topo da barra;
  - em 844 × 390, o trilho rola e **Mais** continua ao alcance.
- [ ] **4. `navegacao-toque.tsx`.** Ícones do lucide já usados em `navegacao.tsx`; Registrar usa `Plus` e Mais usa `Menu`. Barra: 64 px mais a borda do aparelho, Registrar com fundo `bg-gold`. Trilho: 72 px, itens de 52 px com nome embaixo, com rolagem própria (celular deitado). A folha é o `Modal` com o conteúdo colado no pé no celular; **Tempo de estudo** abre `EstudoManual`.
- [ ] **5. `App.tsx`.** `BarraLateral` no computador, `Trilho` antes do conteúdo no tablet, `BarraInferior` depois dele no celular. **`<main>` não pode mudar de lugar na árvore nem de `key`** ao trocar de formato: é isso que segura o formulário ao girar. Margens do conteúdo no celular: `px-3.5 py-4`. Se o formato virar `computador` com a tela `mais`, navegue para `briefing`.
- [ ] **6. `barra-topo.tsx`.** Em `toque`: 56 px mais a borda de cima do aparelho, com seletor de concurso, situação da nuvem **com o texto** (hoje escondido abaixo de 1100 px) e tempo do bloco. Somem o botão de recolher, a busca, o tema e o perfil: vão para o Mais.
- [ ] **7. `Mais.tsx`.** Título "Mais"; botões **Buscar** e **Tema claro/escuro**; a lista de `itensDoMais`, em linhas de 48 px; `ItemInstalar` no fim, quando houver convite.
- [ ] **8. Pé da tela.** `avisos.tsx` e o aviso da trava em `Semana.tsx` sobem `--pe` e, no celular, ocupam a largura toda menos 12 px de cada lado. O cartão flutuante do cronômetro não aparece no celular: o tempo já está no alto.
- [ ] **9.** `fumaca:toque` e `fumaca` → passam. Compare as capturas com a prévia 1, 3 e 8.
- [ ] **10. Commit:** `Navegação do celular e do tablet (web 5, tarefa 3)`

---

### Tarefa 4: Voltar e janelas em tela cheia

**Arquivos:**
- Criar: `R/voltar.ts`
- Mudar: `R/componentes/{modal,painel-bloco,paleta,seletor-perfil}.tsx`, `R/App.tsx`
- Teste: `apps/desktop/test/voltar.test.ts`, `fumaca-toque.mjs`

**Produz:**

```ts
export type Voltar = {
  /** Algo abriu por cima. Devolve a função a chamar quando ele fechar por outro caminho. */
  abrir(fechar: () => void): () => void
}
export function criarVoltar(janela: Pick<Window, 'history' | 'addEventListener'>): Voltar
/** Só age em toque; no computador não mexe no histórico. */
export function useVoltar(aberto: boolean, fechar: () => void): void
```

- [ ] **1. Teste que falha**, com um histórico falso que conta as entradas:

```ts
it('voltar fecha o que está aberto', () => { v.abrir(fechar); j.voltar(); expect(fechar).toHaveBeenCalledTimes(1); expect(j.entradas).toBe(0) })
it('fechar pelo botão gasta a entrada e não fecha duas vezes', () => { v.abrir(fechar)(); expect(j.entradas).toBe(0); expect(fechar).not.toHaveBeenCalled() })
it('com dois abertos, fecha primeiro o de cima', () => { v.abrir(a); v.abrir(b); j.voltar(); expect(b).toHaveBeenCalled(); expect(a).not.toHaveBeenCalled() })
it('fechar um e abrir outro em seguida não fecha o novo', () => { v.abrir(a)(); v.abrir(b); j.entregarEventos(); expect(b).not.toHaveBeenCalled() })
```

- [ ] **2.** `pnpm --filter @pf/desktop test voltar` → falha. Escreva `voltar.ts`: uma pilha de `fechar`, um `pushState` por abertura, e um contador de `history.back()` feitos pelo próprio app, cujos `popstate` são ignorados (o evento chega depois, e é o que o quarto teste cobre). → passa.
- [ ] **3. Onde usar:** `Modal`, `PainelBloco`, paleta, seletor de concurso e `JanelaBizu` (com a mesma função do botão Fechar dela, que grava antes). Em `App.tsx`, toda tela diferente de `briefing` conta como aberta, e voltar leva a `briefing`.
- [ ] **4. Fumaça que falha:** no celular, abrir Cronograma, abrir um bloco, `page.goBack()`: o bloco fecha e o Cronograma continua. Outro `goBack()`: Hoje. Abrir Registrar e voltar: a folha fecha. Os diálogos ocupam 390 × 844 e `pequenos` vem vazio neles.
- [ ] **5. Tela cheia no celular.** `Modal`: sem margem em volta, sem borda, altura `100dvh`, cabeçalho fixo no alto e botão Fechar de 44 px; a largura vinda de `largura` deixa de valer. `PainelBloco`: no celular vira diálogo pelo mesmo `Modal`, por portal, porque a animação `an-tela` prende o `fixed` (ver o comentário em `modal.tsx`). No tablet em pé também é diálogo; deitado, fica ao lado, como no computador.
- [ ] **6.** `fumaca:toque` → passa. `pnpm test` e `pnpm typecheck` → passam.
- [ ] **7. Commit:** `Voltar fecha o que está aberto, e janelas em tela cheia (web 5, tarefa 4)`

---

### Tarefa 5: Hoje e Cronograma

**Arquivos:**
- Criar: `R/componentes/calendario/faixa-dias.tsx`
- Mudar: `R/telas/{Briefing,Semana}.tsx`, `R/componentes/calendario/{dia,entrada,mes,semana}.tsx`, `R/calendario.ts`, `R/componentes/{mover-para,desafio,mentor}.tsx`, `R/estilos.css`
- Teste: `apps/desktop/test/calendario.test.ts`, `fumaca-toque.mjs`

**Produz:** `visaoInicial(salva: string | null, f: Formato, larga: boolean): VisaoCal` em `calendario.ts`; `FaixaDias({ cal, dia, onAbrirDia })`.

- [ ] **1. Teste que falha:**

```ts
it.each([
  [null, 'celular', false, 'dia'], [null, 'tablet', false, 'dia'], [null, 'tablet', true, 'semana'], [null, 'computador', true, 'mes'],
  ['mes', 'celular', false, 'mes'], ['xis', 'computador', true, 'mes']
] as const)('visão salva %s em %s (larga: %s): %s', (s, f, l, v) => expect(visaoInicial(s, f, l)).toBe(v))
```

- [ ] **2.** `pnpm --filter @pf/desktop test calendario` → falha. Mova a regra de `visaoSalva` para `visaoInicial`; `larga` é `matchMedia('(min-width: 1000px)')` lido em `formato-tela.ts`, por `lerLarga(): boolean`. → passa.
- [ ] **3. Fumaça que falha**, em Hoje e em cada visão do Cronograma: `sobra` 0, `pequenos` e `cortados` vazios, contraste nos quatro temas. E o uso: marcar um bloco como feito em Hoje; no Cronograma, tocar num bloco pendente, usar **Mover para** amanhã, tocar em amanhã na faixa e ver o bloco lá.
- [ ] **4. Hoje no celular (prévia 1).** Uma coluna, nesta ordem: título, **Iniciar missão** na largura toda, avaliação pronta e fala do Coruja, blocos de hoje, contagem de blocos feitos (só o texto, sem as divisas), desafio, panorama em duas colunas, compromissos e reforços. Em `toque`, um cartão **"N cards para revisar"** depois dos blocos, que abre a Arena; some com zero. O número é o mesmo que o Panorama já usa. A indicação Enter some em `toque`.
- [ ] **5. Cronograma (prévia 2 e tablet deitado).**
  - `FaixaDias`: sete botões, de domingo a sábado, com letra, número, ✓ se tudo o que havia foi feito ou um ponto se há pendente; o dia aberto em `bg-gold`, hoje com borda. Aparece na visão Dia em `toque`. Lê a semana com `calendarioLer`, à parte da leitura do dia, e relê quando `versao` muda.
  - Setas, Hoje e as opções Mês, Semana, Dia e Prioridades com 44 px; no celular as quatro opções dividem a largura.
  - **Duração**, **Novo planejamento** e **Refazer cronograma** ficam depois do calendário no celular.
  - **Mês no celular:** cada dia mostra o número e até quatro pontos com a cor do tipo; a célula inteira abre o dia.
  - **Semana no celular:** os dias um embaixo do outro, altura pelo conteúdo.
  - **Bandeja** também na visão Dia em `toque`, com os cartões na largura toda no celular.
  - `draggable` só no computador. O texto "Arraste um card…" vira, em `toque`: "Toque num card para registrar ou mudar de dia." Na Bandeja: "Não coube no cronograma ou você adiou. Toque num card para mudar de dia."
- [ ] **6.** `fumaca:toque` e `fumaca` → passam. Compare com a prévia.
- [ ] **7. Commit:** `Hoje e Cronograma no celular e no tablet (web 5, tarefa 5)`

---

### Tarefa 6: Cronômetro, Bateria e Simulado

**Arquivos:**
- Mudar: `R/telas/{Foco,Bateria,Simulados}.tsx`, `R/componentes/{seletor-tipo,estudo-manual,reforco,ui}.tsx`
- Teste: `fumaca-toque.mjs`

**Produz:** `CampoContagem({ rotulo, valor, onChange }: { rotulo: string; valor: number; onChange(n: number): void })` em `ui.tsx`: campo numérico (`inputMode="numeric"`) entre os botões − e + de 44 px, que não desce de zero.

- [ ] **1. Fumaça que falha**, com `sobra`, `pequenos`, `cortados` e contraste como na tarefa 5, e o uso:
  - **cronômetro:** Iniciar missão, esperar 3 s, ir para Hoje, voltar pelo tempo no alto: continua contando. Pausar e concluir;
  - **bateria:** 22 certas, 5 erradas e 3 em branco, com os erros nas causas; o resultado aparece antes de salvar; salvar e achar a bateria em Histórico;
  - **estudo manual** por Registrar › Tempo de estudo;
  - **simulado:** título, data e placar de duas matérias; salvar e ver na lista.
- [ ] **2. Cronômetro (prévia 4).** Relógio na largura disponível, até 300 px; Pausar e Concluir na largura toda, sem a indicação Espaço; Material e Sessão de hoje embaixo.
- [ ] **3. Bateria (prévia 5).** Uma coluna no celular, duas no tablet em pé. Certas, Erradas e Em branco lado a lado; causas com `CampoContagem`, uma por linha. O resultado vem depois das causas e **Salvar bateria** no fim, na largura toda. O formato do resultado, que hoje está só na dica (`Bateria.tsx`, `title={nomeDoFormato(...)}`), vira texto em `toque`.
- [ ] **4. Simulado.** No celular a tabela de placar vira um cartão por matéria, com C, E e B em `CampoContagem`; no tablet fica a tabela. Os totais em duas colunas. **Salvar simulado** aparece no fim, não no alto. O vínculo com PDF já não existe na web.
- [ ] **5.** `fumaca:toque` e `fumaca` → passam. Compare com a prévia.
- [ ] **6. Commit:** `Registrar estudo pelo celular e pelo tablet (web 5, tarefa 6)`

---

### Tarefa 7: Cards, Painéis e Avaliações

**Arquivos:**
- Mudar: `R/telas/{Arena,Cards,Paineis,Avaliacao}.tsx`, `R/componentes/form-card.tsx`
- Teste: `fumaca-toque.mjs`

- [ ] **1. Fumaça que falha:** as medidas da tarefa 5 na Arena, em Cards, nas seis abas dos Painéis e numa avaliação aberta. O uso: criar um card, revisar, mostrar a resposta, dar a nota, ver o próximo; abrir Painéis e trocar de aba; tocar num quadrado do Padrão de Erros e num dia da Jornada e **ler** o que hoje está só na dica.
- [ ] **2. Arena (prévia 6).** O card ocupa a tela, com a resposta e as notas (3 ou 4) presas acima de `--pe`, em duas colunas no celular. O quadro **Teclado** e as indicações Espaço e Enter somem em `toque`. Fila e sessão de hoje ficam depois do card.
- [ ] **3. Painéis (prévia 7 e tablet em pé).** As seis abas numa faixa que rola para o lado; a aberta fica à vista. Em cada aba, números em duas colunas no celular, depois o resto numa coluna. Tabelas largas rolam dentro do próprio cartão, com a primeira coluna presa.
- [ ] **4. O que está só na dica** (`Paineis.tsx`, três `title=`): os quadrados viram botões em `toque`, e o texto da dica aparece numa linha embaixo do gráfico, com `aria-live="polite"`. Os quadrados da Jornada são de 13 px: em `toque`, o alvo é a **coluna da semana**, com 44 px de altura no mínimo, e a linha lista os dias dela.
- [ ] **5. Avaliação.** Uma coluna; o índice lateral já some abaixo de 1180 px. Aceitar e recusar orientação com 44 px.
- [ ] **6.** `fumaca:toque` e `fumaca` → passam. Compare com a prévia.
- [ ] **7. Commit:** `Cards e rendimento no celular e no tablet (web 5, tarefa 7)`

---

### Tarefa 8: Entrada, aparelho e instalar

**Arquivos:**
- Mudar: `apps/web/src/nuvem/aparelho.ts`, `apps/web/src/instalacao.ts`, `apps/web/src/main.tsx`, `packages/servicos/src/canais.ts`, `R/componentes/instalacao.tsx`, `R/textos.ts`, `R/nuvem-textos.ts`, `apps/web/src/telas/*.tsx`, `R/telas/{Onboarding,EscolhaConcurso}.tsx`, `apps/web/index.html`, `apps/web/scripts/{icones,pacote}.mjs`
- Criar: `apps/web/public/icones/icone-180.png`
- Teste: `apps/web/test/{aparelho,instalacao,manifesto,pacote}.test.ts`, `apps/desktop/test/{instalacao-textos,nuvem-textos}.test.ts`, `fumaca-toque.mjs`

**Produz:**

```ts
export type Plataforma = 'computador' | 'android' | 'apple'
export const plataformaDe: (userAgent: string, toques: number) => Plataforma // aparelho.ts
export function esteAparelho(memoria: Pick<Storage, 'getItem' | 'setItem'>, userAgent: string, toques?: number): Aparelho
export type EstadoDaInstalacao = { plataforma: Plataforma } & (…as três fases de hoje…) // canais.ts
```

- [ ] **1. Testes que falham**, com o texto real do navegador de cada um:

| Navegador e `maxTouchPoints` | Nome | Plataforma |
|---|---|---|
| Safari no iPhone, 5 | `Safari no iPhone` | `apple` |
| Chrome no iPhone (`CriOS/`), 5 | `Chrome no iPhone` | `apple` |
| Edge no iPhone (`EdgiOS/`), 5 | `Edge no iPhone` | `apple` |
| Safari no iPad, que diz `Macintosh`, 5 | `Safari no iPad` | `apple` |
| Safari no Mac, 0 | `Safari no Mac` | `computador` |
| Edge no Android (`EdgA/`), 5 | `Edge no Android` | `android` |
| Samsung Internet (`SamsungBrowser/`), 5 | `Samsung Internet no Android` | `android` |
| Chrome no Windows com tela de toque, 10 | `Chrome no Windows` | `computador` |

  E em `instalacao.test.ts`: iPhone sem convite dá `{ fase: 'sem-oferta', navegador: 'outro', plataforma: 'apple' }`; Android com convite dá `{ fase: 'oferecida', plataforma: 'android' }`.
- [ ] **2.** `pnpm --filter @pf/web test aparelho instalacao` → falha. Implemente → passa.
- [ ] **3. Cartão de instalar.** No computador, nada muda. Nos outros o título é **Instalar no aparelho**, com teste em `instalacao-textos.test.ts`:

| Situação | Texto |
|---|---|
| Android, com convite | "O DelogoCon ganha ícone na tela inicial e abre sem a barra do navegador. É o mesmo app, com a mesma conta e os mesmos registros." e o botão **Instalar app** |
| Android, sem convite | "Se você já instalou, abra o DelogoCon pelo ícone. Se não, instale pelo menu do navegador:" e os passos anotados na tarefa 1 |
| iPhone e iPad | "Toque em **Compartilhar** e depois em **Adicionar à Tela de Início**. No app instalado, entre de novo com a sua conta: os registros descem da nuvem. Antes, espere aparecer **Salvo** no alto." |
| Instalado agora | "**Instalado.** Abra o DelogoCon pelo ícone na tela inicial." |
| No app instalado | "**Você está no app instalado.** Para desinstalar, segure o ícone na tela inicial. Antes, espere aparecer **Salvo** no alto: o que não subiu se perde." |

  "Para abrir, ainda precisa de internet." continua em todos. Se a tarefa 1 anotou outras palavras para o menu, valem as anotadas.
- [ ] **4. Ícone do iPhone:** `icone-180.png`, com fundo `#211f1c` até a borda (o iPhone recorta sozinho), e `<link rel="apple-touch-icon" href="/icones/icone-180.png" />`. `manifesto.test.ts` confere a linha e o tamanho 180 × 180; `pacote.mjs` passa a exigir o arquivo.
- [ ] **5. "Computador" vira "aparelho"** onde o texto fala de onde estão os registros ou de quem está com a vez: `Nuvem.tsx`, `DadosEstragados.tsx`, `nuvem-textos.ts`, `registros.ts` e o cartão Conta. Ex.: "O DelogoCon está aberto em outro aparelho", "está só neste aparelho". Os identificadores (`'outro-computador'`) não mudam. Atualize os testes e os seletores das duas fumaças. `grep -rn "computador"` nesses arquivos só pode achar comentários e identificadores.
- [ ] **6. Só se a tarefa 1 mandar** (janela do Google bloqueada no primeiro toque): carregar o que a janela precisa quando a tela Entrar aparece, e não no clique, só em `plataforma === 'apple'`. Atualize o comentário em `firebase.ts` que explica a escolha atual e o teste de rede da fumaça.
- [ ] **7. Fumaça que falha, depois passa:** entrar, aguardando liberação, escolha de concurso, os três passos do primeiro uso (pela tela, não pelo atalho) e "Aberto em outro aparelho" no celular, com as medidas da tarefa 5. Em `PaginaDeAviso`, no celular, a margem cai para 12 px e o cartão ocupa a largura.
- [ ] **8.** `pnpm test`, `pnpm typecheck`, `fumaca:toque`, `fumaca` → passam.
- [ ] **9. Commit:** `Entrar e instalar pelo celular (web 5, tarefa 8)`

---

### Tarefa 9: O mínimo das outras telas

**Arquivos:**
- Mudar, só com variantes: `R/telas/{CadernoErros,Historico,Conquistas,Perfil,Bizus,Edital,Concurso,Configuracoes,Ajuda,Atualizacoes}.tsx`, `apps/web/src/telas/administracao/*.tsx`
- Teste: `fumaca-toque.mjs`

- [ ] **1. Fumaça que falha:** abre cada uma pelo Mais, no celular e no tablet, e exige `cortados` vazio. `sobra` pode ser maior que zero só dentro de um recipiente com rolagem própria. `pequenos` não é exigido aqui.
- [ ] **2.** Corrija o que falhar com `celular:grid-cols-1`, quebra de linha ou `overflow-x-auto` no recipiente. Não redesenhe. O editor do Bizu fica como está; em `toque`, a lista de Bizus avisa: "Para editar, prefira o computador."
- [ ] **3.** `fumaca:toque` → passa nos três aparelhos, no Chrome e com `CANAL=msedge`.
- [ ] **4. O computador não mudou.** `pnpm --filter @pf/desktop fumaca` → passa. Compare byte a byte as capturas com as guardadas na tarefa 2. Toda diferença é defeito a corrigir. Exceção: captura que já varia entre duas rodadas sem mudança de código; essas, compare a olho e diga quais foram.
- [ ] **5. Commit:** `As outras telas abrem inteiras no celular (web 5, tarefa 9)`

---

### Tarefa 10: Ajuda, README, SPEC e novidades

**Arquivos:** `R/ajuda/artigos.ts`, `README.md`, `SPEC.md`, `CLAUDE.md`, `docs/decisoes.md`, `apps/web/novidades.json`, `docs/superpowers/specs/2026-12-21-app-no-navegador-design.md`

- [ ] **1. SPEC:** seção 1, tirar "app de celular" do que está fora do escopo e pôr "app em loja"; seção nova **4.18 Celular e tablet (só na web)**, com os três formatos, as telas ajustadas, o voltar e o que não muda; 4.17, os casos de Android, iPhone e iPad; 6.28, "aparelho"; 11, a fumaça do toque; 12, a linha da etapa 5, **implementada, ainda não publicada**.
- [ ] **2. Ajuda, só na web:** artigo **No celular e no tablet**: como abrir e instalar em cada um, um aparelho por vez e **Usar aqui**, o cronômetro fica no aparelho onde começou, precisa de internet. Troque "outro computador" por "outro aparelho" nos artigos da nuvem.
- [ ] **3. README e CLAUDE.md:** o README diz que funciona no celular e no tablet; o CLAUDE.md ganha `pnpm --filter @pf/web fumaca:toque` e a regra "diferença de celular e tablet só por `celular:`, `toque:` ou `useFormato()`".
- [ ] **4. Novidades 1.1.0**, com `"data": null`:
  - novidade: "O DelogoCon agora se ajusta ao celular e ao tablet: veja o dia, mude um estudo de data, registre e acompanhe o rendimento."
  - novidade: "No celular, o botão Registrar junta bateria, tempo de estudo e placar de simulado."
  - novidade: "Dá para instalar no Android, no iPhone e no iPad. Veja em Configurações."
- [ ] **5.** `pnpm test`, `pnpm typecheck` → passam. `grep` no diff por e-mail, endereço e nome do projeto → nada.
- [ ] **6. Commit:** `Ajuda, SPEC e novidades do celular (web 5, tarefa 10)`

---

### Tarefa 11: Revisão final

Sessão nova, com Opus.

- [ ] **1.** Revise o ramo inteiro contra o desenho, em especial a seção "Seria fracasso". Olhe as capturas de `toque/` ao lado da prévia.
- [ ] **2.** Rode tudo de novo: `pnpm test`, `pnpm typecheck`, `fumaca` e `fumaca:toque` no Chrome e no Edge, e a fumaça do Windows.
- [ ] **3.** Corrija o que achar, com teste. Relate e **pare**: enviar o ramo e juntar na `main` são decisão do usuário.

---

### Tarefa 12: Ensaio da publicação

Depois do ramo na `main`.

- [ ] **1.** `pnpm publicar:web --ensaio` → tudo pronto.
- [ ] **2.** Relate e **pare**.

**A pedido do usuário:** pôr a data em `apps/web/novidades.json`, commit, `pnpm publicar:web`. Depois, à mão, num Android e, se houver, num iPhone ou iPad:

1. entrar, instalar, abrir pelo ícone e entrar de novo onde for preciso;
2. ver o dia, mudar um estudo de data, registrar uma bateria e esperar **Salvo**;
3. bloquear a tela com o cronômetro correndo;
4. apertar voltar com um bloco aberto (Android);
5. abrir no computador, tocar em **Usar aqui** e ver o que foi registrado.

Se o login falhar no aparelho, é erro sério: voltar a versão pelo console do Firebase.

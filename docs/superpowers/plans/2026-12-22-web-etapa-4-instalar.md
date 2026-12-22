# Etapa 4 da versão web: instalar o app e congelar o do Windows — plano

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:subagent-driven-development ou superpowers:executing-plans, tarefa por tarefa. Os passos usam caixas (`- [ ]`).

**Objetivo:** o DelogoCon da web ganha o botão "Instalar app", no Chrome e no Edge, e a 0.11.0 fica pronta para ser a última versão do Windows com novidades.

**Arquitetura:** manifesto e ícones estáticos em `apps/web/public`. Um módulo da página (`instalacao.ts`) guarda o convite do navegador e diz a situação; as telas comuns leem isso por `window.pf`, como já leem a nuvem. Sem service worker: abrir sem internet está fora.

**Tecnologia:** Vite 8, React 19, Vitest, Playwright com Chrome e Edge, Firebase Hosting. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-22-web-etapa-4-instalar-design.md`. **Prévia aprovada:** `docs/design/previas/instalar/index.html` (os códigos `1a` a `5a` abaixo são as telas dela; os textos do app são os da prévia, palavra por palavra).

## Restrições gerais

- Nada de push, PR, merge, `pnpm publicar:web` ou `pnpm lancar` sem pedido do usuário. `--ensaio` pode.
- Repositório público: nenhum e-mail, uid, chave, endereço do site, nome do projeto ou conteúdo de dossiê em arquivo ou commit.
- Interface em português do Brasil. Cores só pelos tokens; dois temas e duas cores; contraste mínimo 4,5:1.
- Nenhuma tela pergunta "é web?": lê `window.pf`.
- Manifesto: nome e nome curto `DelogoCon`, `lang` `pt-BR`, `id`, `start_url` e `scope` `/`, `display` `standalone`, `background_color` `#141312`, `theme_color` `#211f1c`.
- A política de conteúdo (`politica.ts`) não muda.
- Não rodar a fumaça da web junto com `regras:web` ou `dev:web`: as portas são as mesmas.

## Pontos de atenção

Cada um tem teste na tarefa indicada.

1. Dois cliques seguidos em **Instalar app**: abre uma janela só, sem erro (tarefa 2).
2. Tela cheia (F11) na janela instalada: o cartão continua dizendo que está instalado (tarefa 2).
3. O convite chega enquanto a tela de login ainda está aberta: o botão aparece ao entrar (tarefa 2).
4. Quem usa só o teclado cancela a instalação: o item some, e o foco vai para Atualizações, não para o nada (tarefas 3 e 5).
5. A pessoa troca só a cor, sem trocar o tema: a barra da janela acompanha (tarefa 3).

## Modelo por tarefa

| Tarefa | Modelo | Esforço |
|---|---|---|
| 1. Manifesto, ícones e prova no navegador | Sonnet | médio |
| 2. Situação da instalação, canais e ponte | Sonnet | alto |
| 3. Menu, cartão, aviso de aba e barra da janela | Sonnet | alto |
| 4. Novidades da web, pacote e publicação | Sonnet | médio |
| 5. Fumaça da web | Sonnet | médio |
| 6. Ajuda, README, SPEC e novidades da 0.11.0 | Sonnet | médio |
| 7. Revisão final | Opus | alto |
| 8. Ensaios dos dois lançamentos | Haiku | baixo |

Trocar de modelo no meio relê a conversa inteira: faça as tarefas 1 a 6 numa sessão nova com Sonnet, a 7 em outra com Opus e a 8 em outra com Haiku.

## Precisa de você

| Quando | O quê |
|---|---|
| Tarefa 1 | Instalar de teste no Chrome e no Edge deste computador, uns 5 minutos, e depois desinstalar |
| Depois da 7 | Dizer se pode enviar o ramo, abrir o PR e juntar na `main` |
| Depois da 8 | Pedir a publicação da web e, em seguida, o lançamento da 0.11.0 (nessa ordem) |

## Arquivos

| Arquivo | Papel |
|---|---|
| `apps/web/public/manifest.webmanifest`, `apps/web/public/icones/*` (novos) | O que o navegador lê para instalar |
| `apps/web/scripts/icones.mjs` (novo) | Gera os PNGs a partir da marca |
| `apps/web/src/instalacao.ts` (novo) | O convite e a situação. Sem React |
| `apps/web/src/barra-da-janela.ts` (novo) | Cor da barra da janela |
| `packages/servicos/src/canais.ts` | Tipo `EstadoDaInstalacao` e três membros em `ApiPf` |
| `apps/web/src/ponte.ts`, `apps/web/src/main.tsx`, `apps/desktop/src/preload/index.ts` | Ligam os três membros |
| `apps/desktop/src/renderer/src/componentes/instalacao.tsx` (novo) | `useInstalacao`, `ItemInstalar` e `CartaoInstalar` |
| `navegacao.tsx`, `Configuracoes.tsx`, `AvisoDeAba.tsx`, `worker/armazem.ts` | Usam as peças e os textos novos |
| `apps/web/novidades.json` (novo) | Versões da web |
| `apps/web/scripts/pacote.mjs`, `publicar.mjs`, `firebase.json` | Conferência e cabeçalhos |

---

### Tarefa 1: Manifesto, ícones e prova no navegador

**Arquivos:**
- Criar: `apps/web/public/manifest.webmanifest`, `apps/web/scripts/icones.mjs`, `apps/web/public/icones/{icone.svg,icone-192.png,icone-512.png,icone-512-recorte.png}`
- Mudar: `apps/web/index.html`, `apps/web/package.json` (script `icones`)
- Teste: `apps/web/test/manifesto.test.ts`

**Produz:** os quatro caminhos `/icones/...` acima e `/manifest.webmanifest`.

- [ ] **1. Teste que falha.** Lê o manifesto com `JSON.parse` e a página com `readFileSync`:

```ts
it('tem o que o Chrome e o Edge exigem', () => {
  expect(manifesto).toMatchObject({
    name: 'DelogoCon', short_name: 'DelogoCon', lang: 'pt-BR', id: '/', start_url: '/', scope: '/',
    display: 'standalone', background_color: '#141312', theme_color: '#211f1c'
  })
  expect(manifesto).not.toHaveProperty('prefer_related_applications')
  expect(manifesto.icons).toEqual([
    { src: '/icones/icone-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icones/icone-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icones/icone-512-recorte.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ])
})
it('cada PNG existe e tem o tamanho que o manifesto diz', () => {
  for (const { src, sizes } of manifesto.icons) {
    const png = readFileSync(join(publica, src))
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes) // largura e altura no cabeçalho IHDR
  }
})
it('a página aponta para o manifesto e para a marca atual', () => {
  expect(pagina).toContain('<link rel="manifest" href="/manifest.webmanifest" />')
  expect(pagina).toContain('<link rel="icon" href="/icones/icone.svg" type="image/svg+xml" />')
  expect(pagina).toContain('<meta name="theme-color" content="#211f1c" />')
  expect(readFileSync(join(publica, 'icones/icone.svg'), 'utf8')).toBe(readFileSync(marca, 'utf8')) // apps/desktop/build/icone.svg
})
```

- [ ] **2.** `pnpm --filter @pf/web test manifesto` → falha: o manifesto não existe.
- [ ] **3. `scripts/icones.mjs`:** copia `apps/desktop/build/icone.svg` para `public/icones/icone.svg` e, com o Playwright (`chromium.launch({ channel: 'chrome' })`), captura o SVG em 192 e 512 px com `omitBackground: true`. No de recorte, o fundo `#211f1c` ocupa o quadrado inteiro, sem cantos arredondados, e o desenho do D fica em escala 0,72 a partir do centro (cabe no círculo seguro de 80%). Script em `package.json`: `"icones": "node scripts/icones.mjs"`. Rode e olhe os três PNGs.
- [ ] **4.** Escreva o manifesto e troque, em `index.html`, o ícone embutido pelas três linhas do teste. `description`: "Mentoria de estudos para concursos policiais."
- [ ] **5.** `pnpm --filter @pf/web test manifesto` → passa. `pnpm build:web` → `apps/web/dist` tem o manifesto e `icones/`.
- [ ] **6. Prova, com o usuário.** `pnpm dev:web` e `http://localhost:5174`, no Chrome e depois no Edge, entrando como pessoa de teste. Instale pelo ícone da barra de endereço e anote em `docs/decisoes.md`, numa seção "Versão web: instalar o app (etapa 4)":
  - o que acontece com a aba ao instalar: vira a janela, ou fica aberta ao lado;
  - se Ctrl 1 a Ctrl 7 abrem as telas na janela instalada;
  - se a janela mostra o ícone atual, também no menu Iniciar;
  - o que o menu ⋮ da janela diz para desinstalar.

  Se os atalhos **não** funcionarem nos dois navegadores, tire "e os atalhos de Ctrl 1 a Ctrl 7 passam a funcionar" do cartão (tarefa 3) e da Ajuda (tarefa 6). Se a instalação não for oferecida, **pare** e volte ao desenho. No fim, desinstale nos dois.
- [ ] **7. Commit:** `Manifesto e ícones da marca atual (web 4, tarefa 1)`

---

### Tarefa 2: Situação da instalação, canais e ponte

**Arquivos:**
- Criar: `apps/web/src/instalacao.ts`
- Mudar: `packages/servicos/src/canais.ts`, `apps/web/src/ponte.ts`, `apps/web/src/main.tsx`, `apps/desktop/src/preload/index.ts`
- Teste: `apps/web/test/instalacao.test.ts`, `apps/web/test/ponte.test.ts`

**Produz:**

```ts
// packages/servicos/src/canais.ts
/** O app da web como programa do computador (SPEC 4.17). */
export type EstadoDaInstalacao =
  | { fase: 'oferecida' | 'instalada' | 'na-janela' }
  | { fase: 'sem-oferta'; navegador: 'Chrome' | 'Edge' | 'outro' }
// em ApiPf
/** null onde não há o que instalar (Windows) */
instalacaoLer(): EstadoDaInstalacao | null
/** Devolve a função que cancela. */
aoMudarInstalacao(fn: (e: EstadoDaInstalacao) => void): () => void
/** Abre a janela do navegador. Chame dentro do clique. Cancelar não é erro. */
instalar(): Promise<Resposta<null>>

// apps/web/src/instalacao.ts
export type Instalacao = { ler(): EstadoDaInstalacao; aoMudar(fn: (e: EstadoDaInstalacao) => void): () => void; instalar(): Promise<void> }
export function criarInstalacao(janela: Pick<Window, 'addEventListener' | 'matchMedia'> & { navigator: Pick<Navigator, 'userAgent'> }): Instalacao
```

`OpcoesDaPonte` ganha `instalacao: Instalacao`.

- [ ] **1. Testes que falham**, com uma janela falsa (`EventTarget` mais um `matchMedia` controlável) e um convite falso (`preventDefault`, `prompt` e `userChoice`):

| Teste | Confere |
|---|---|
| `sem convite, diz o navegador` | UA do Chrome → `Chrome`; com `Edg/` → `Edge`; do Firefox e com `OPR/` → `outro` |
| `o convite chega: oferecida, e o navegador não mostra o aviso dele` | `ler()` é `{ fase: 'oferecida' }`, `preventDefault` chamado, ouvinte avisado uma vez |
| `cancelar: volta a sem-oferta; outro convite oferece de novo` | `userChoice` com `dismissed`; `instalar()` resolve sem erro |
| `aceitar: instalada` | `userChoice` com `accepted` |
| `instalou pelo menu do navegador: instalada` | evento `appinstalled`, sem `instalar()` |
| `dois cliques seguidos usam o convite uma vez` | duas chamadas de `instalar()`; `prompt` chamado 1 vez; as duas resolvem |
| `sem convite, instalar rejeita` | mensagem "O navegador não ofereceu a instalação agora. Tente pelo menu do navegador." |
| `na janela instalada: na-janela, mesmo com convite` | `(display-mode: standalone)` casa |
| `a aba vira janela sem recarregar` | `matchMedia` avisa a mudança; ouvinte recebe `na-janela` |
| `tela cheia na janela instalada continua na-janela` | `standalone` deixa de casar e `browser` também não casa |
| `voltou para uma aba: deixa de ser na-janela` | `(display-mode: browser)` passa a casar |
| `convite que chega antes de alguém ouvir não se perde` | `ler()` depois do evento, sem `aoMudar` antes |

- [ ] **2.** `pnpm --filter @pf/web test instalacao` → falha: módulo não existe.
- [ ] **3.** Implemente `criarInstalacao`. Ordem de quem manda: `na-janela`, convite guardado, `instalada`, `sem-oferta`. `prompt()` tem de ser chamado antes de qualquer `await`.
- [ ] **4.** Rode de novo → passa.
- [ ] **5. Teste da ponte, que falha:** `instalacaoLer` devolve o estado, `aoMudarInstalacao` repassa a função, `instalar` responde `{ ok: true, valor: null }` e, rejeitando, `{ ok: false, erro: <mensagem> }`; nenhum pedido vai ao Worker.
- [ ] **6.** Ligue: `ponte.ts` no molde de `nuvemEnviar`; `main.tsx` cria `criarInstalacao(window)` **antes** do `await nuvemDoFirebase(...)` e o passa à ponte; `preload` devolve `instalacaoLer: () => null`, `aoMudarInstalacao: () => () => undefined` e `instalar: soNoNavegador`.
- [ ] **7.** `pnpm test` e `pnpm typecheck` → passam.
- [ ] **8. Commit:** `Situação da instalação em window.pf (SPEC 4.17, web 4, tarefa 2)`

---

### Tarefa 3: Menu, cartão, aviso de aba e barra da janela

**Arquivos:**
- Criar: `apps/desktop/src/renderer/src/componentes/instalacao.tsx`, `apps/web/src/barra-da-janela.ts`
- Mudar: `componentes/navegacao.tsx`, `telas/Configuracoes.tsx`, `apps/web/src/main.tsx`, `apps/web/src/telas/AvisoDeAba.tsx`, `apps/web/src/worker/armazem.ts`
- Teste: `apps/web/test/barra-da-janela.test.ts`, `apps/desktop/test/instalacao-textos.test.ts`

**Consome:** `EstadoDaInstalacao` e os três membros da tarefa 2.

**Produz:**

```ts
// componentes/instalacao.tsx
export function useInstalacao(): EstadoDaInstalacao | null   // no molde de useNuvem
export function ItemInstalar(p: { recolhida: boolean; className: string; aoSumir(): void }): ReactNode
export function CartaoInstalar(): ReactNode                 // null quando useInstalacao() é null
export const CAMINHOS: Record<'Chrome' | 'Edge', string[]>
// apps/web/src/barra-da-janela.ts
export function pintarBarra(documento: Document): () => void   // devolve como parar
```

- [ ] **1. Testes que falham.** `CAMINHOS` é exatamente:

```ts
expect(CAMINHOS).toEqual({
  Chrome: ['Mais (⋮), no alto à direita', 'Transmitir, salvar e compartilhar', 'Instalar esta página como um app…'],
  Edge: ['Configurações e muito mais (…), no alto à direita', 'Mais ferramentas', 'Aplicativos', 'Instale este site como um aplicativo']
})
```

  `pintarBarra`: com `getComputedStyle` devolvendo outro `--sf` a cada tema, muda o `content` de `meta[name=theme-color]` ao começar, ao trocar `data-tema` e ao trocar **só** `data-cor`; depois de parar, não muda mais. O pacote não tem DOM nos testes: use um documento falso e um `MutationObserver` falso por `vi.stubGlobal`.
- [ ] **2.** Rode os dois → falham.
- [ ] **3. `pintarBarra`:** `MutationObserver` em `documentElement`, só nos atributos `data-tema` e `data-cor`; lê `--sf`. Chame em `main.tsx`, antes de `temaDoSistema()`.
- [ ] **4. `ItemInstalar`** (telas 1a, 1b, 1d): só com `fase === 'oferecida'`; ícone `MonitorDown` de 18 px, texto e nome acessível "Instalar app", `title` com a barra recolhida, as mesmas classes dos vizinhos. Fica em `navegacao.tsx`, antes de Atualizações. Erro de `instalar` vai para `avisar('erro', …)`. Se o item some com o foco nele, `aoSumir` põe o foco no botão Atualizações.
- [ ] **5. `CartaoInstalar`** (telas 2a a 2e e 3b), logo abaixo do cartão Conta e na mesma coluna: título "Instalar no computador" e um conteúdo por situação, com os textos da prévia. "Instalado." em `role="status"`. Se o botão some com o foco nele, o foco vai para o título (`tabIndex={-1}`).
- [ ] **6. Aviso de aba** (tela 4a): "O DelogoCon já está aberto em outra aba ou janela" e "Só uma grava por vez, para nada se perder." Em `armazem.ts`: "O DelogoCon foi aberto em outra aba ou janela."
- [ ] **7.** `pnpm test` e `pnpm typecheck` → passam. Com `pnpm dev:web`, compare cada tela com a prévia nos dois temas e nas duas cores. Para forçar a oferta, use no console o convite falso da tarefa 5.
- [ ] **8. Commit:** `Instalar app no menu e em Configurações (web 4, tarefa 3)`

---

### Tarefa 4: Novidades da web, pacote e publicação

**Arquivos:**
- Criar: `apps/web/novidades.json`
- Mudar: `apps/web/src/ponte.ts`, `apps/web/scripts/pacote.mjs`, `apps/web/scripts/publicar.mjs`, `apps/web/firebase.json`
- Teste: `apps/web/test/ponte.test.ts`, `apps/web/test/pacote.test.ts`

- [ ] **1. Testes que falham.** Em `ponte.test.ts`, troque a importação para `../novidades.json`; o teste da versão continua igual e ganha `expect(novidades.at(-1)!.versao).toBe('1.0.0')`. Em `pacote.test.ts`, `montar` passa a gravar também um manifesto com um ícone e o arquivo dele, e entram:

| Caso | Problemas esperados |
|---|---|
| pasta vazia | `['falta index.html', 'não há nenhum arquivo .js', 'falta manifest.webmanifest']` |
| sem o manifesto | `['falta manifest.webmanifest']` |
| manifesto cita ícone que não veio | `['falta icones/icone-512.png']` |
| manifesto que não é JSON | `['manifest.webmanifest não é um JSON válido']` |

- [ ] **2.** Rode → falham.
- [ ] **3.** `novidades.json`, versão `1.0.0`, `data: null`, três itens do tipo `novidade`:
  - "Instale o DelogoCon no computador pelo item Instalar app, no menu, ou em Configurações."
  - "Os seus registros ficam salvos na sua conta e abrem em qualquer computador."
  - "Entre com a sua conta Google."
- [ ] **4.** `ponte.ts` lê este arquivo; `problemasDoPacote` confere manifesto e ícones. Rode → passam.
- [ ] **5. `firebase.json`:** regra `^/manifest\.webmanifest$` com `no-cache` e `nosniff`; a de `/assets/` vira `^/(assets|icones)/.*$`, com o mesmo 1 dia.
- [ ] **6. `publicar.mjs`:** antes dos testes, sem `--ensaio`, para se a versão do topo de `apps/web/novidades.json` está sem data: "ponha a data de hoje na versão X em apps/web/novidades.json e faça o commit." Em `problemaNoAr`, confere que o manifesto publicado é igual ao local e não fica guardado, e que o ícone de 192 responde `image/png`: "não entrega o que o navegador precisa para instalar".
- [ ] **7.** `pnpm publicar:web --ensaio` → "Ensaio: tudo pronto para publicar. Nada foi ao ar."
- [ ] **8. Commit:** `Versões da web em lista própria, e manifesto conferido ao publicar (web 4, tarefa 4)`

---

### Tarefa 5: Fumaça da web

**Arquivos:** mudar `apps/web/scripts/fumaca-web.mjs`.

O Playwright abre janelas anônimas, em que o navegador nunca oferece a instalação. Por isso o convite é de mentira:

```js
const convidar = (p, resposta) => p.evaluate((outcome) => {
  const e = new Event('beforeinstallprompt', { cancelable: true })
  e.prompt = async () => void (window.__convites = (window.__convites ?? 0) + 1)
  e.userChoice = Promise.resolve({ outcome })
  window.dispatchEvent(e)
}, resposta)
```

- [ ] **1. Paradas novas**, antes de "segunda aba":
  - `o navegador aceita instalar o site`: por CDP (`contexto.newCDPSession(page)`), `Page.getAppManifest` sem erros, e `Page.getInstallabilityErrors` vazio depois de tirar só o `in-incognito`.
  - `sem convite, o cartão ensina o caminho do navegador e o menu não mostra nada`: texto do Chrome ou do Edge, conforme `canal`. Captura `10-instalar-sem-oferta`.
  - `convite: Instalar app no menu e em Configurações; cancelar some com os dois`: captura `10-instalar`; clique no menu com `dismissed`; `__convites` é 1; o item sumiu; o foco está em Atualizações.
  - `aceitar: o cartão diz Instalado`: clique no botão do cartão com `accepted`.
  - `a barra da janela acompanha tema e cor`: `meta[name=theme-color]` igual ao `--sf` calculado nas quatro combinações; devolva tema e cor de antes.
- [ ] **2. Contraste:** nas duas situações do cartão e no item do menu, meça texto contra fundo nas quatro combinações, com a mesma conta que `apps/desktop/scripts/fumaca.mjs` já usa. Se der para importar sem mover muito, ponha a conta num arquivo comum; senão, copie só a função. Mínimo 4,5.
- [ ] **3.** Atualize os três textos "em outra aba" para "em outra aba ou janela".
- [ ] **4.** `pnpm --filter @pf/web fumaca` no Chrome e com `CANAL=msedge` → sem `FALHOU`. Olhe as capturas novas.
- [ ] **5.** `pnpm --filter @pf/desktop fumaca` → passa, e nem o item nem o cartão aparecem no Windows.
- [ ] **6. Commit:** `Fumaça da instalação no Chrome e no Edge (web 4, tarefa 5)`

---

### Tarefa 6: Ajuda, README, SPEC e novidades da 0.11.0

**Arquivos:** `ajuda/artigos.ts`, `README.md`, `SPEC.md`, `CLAUDE.md`, `docs/decisoes.md`, `docs/superpowers/specs/2026-12-21-app-no-navegador-design.md` (seção 7), `apps/desktop/novidades.json`. Teste: `apps/desktop/test/recursos.test.ts`.

- [ ] **1. Teste que falha:** o artigo `instalar` aparece com `web` e não com `windows`; o texto cita "Instalar app", "Salvo" e os caminhos do Chrome e do Edge.
- [ ] **2. Artigo `instalar`**, "Instalar no computador", grupo Sistema, `requer: 'conta'`, depois de `conta-e-acesso` e citado no `veja` dele. Diz: o que muda; como instalar pelo menu, por Configurações e pelo menu do navegador; que ainda precisa de internet para abrir; que a aba e a janela não gravam ao mesmo tempo; que instalar no Chrome e no Edge conta como dois computadores; como desinstalar, esperando **Salvo** antes. Se a prova confirmou, o artigo `atalhos` ganha, só na web: "Numa aba, Ctrl 1 a Ctrl 7 trocam de aba do navegador. No app instalado, eles abrem as telas."
- [ ] **3. SPEC:** nova **4.17 Instalar (só na web)**, com a tabela de situações do desenho; 1 (a web evolui, o Windows está congelado, e o que é correção grave); 2 (peças novas no "segundo caminho"); 9 (fase 5 suspensa, e por quê); 11 (manifesto, cabeçalhos, publicação); 12 (linha "Web — etapa 4").
- [ ] **4. `CLAUDE.md`:** o app do Windows está congelado na 0.11.0; novidade só na web; `apps/desktop` fica porque guarda as telas; fumaça do Windows obrigatória só ao mexer em `src/main` ou `src/preload`, ou ao lançar correção; as versões da web ficam em `apps/web/novidades.json`.
- [ ] **5. README:** a web vem primeiro, com "peça o endereço a quem administra", sem endereço; sai "Ainda não está publicado"; o Windows vem depois, com a situação dele. No desenho da etapa 1, a seção 7 aponta para esta decisão.
- [ ] **6. `apps/desktop/novidades.json`**, versão `0.11.0`, `data: null`:
  - novidade: "O dossiê do concurso agora é um arquivo que você importa na página Concurso. Os editais não trazem mais a incidência pronta."
  - novidade: "O DelogoCon continua no navegador, com a sua conta Google e os registros salvos na nuvem. Peça o endereço a quem administra."
  - melhoria: "Esta é a última versão do app do Windows com novidades. Ele continua funcionando, e correções graves ainda chegam por aqui."

  Antes, `git fetch --tags` e `git log v0.10.0..HEAD --oneline -- apps/desktop packages`: acrescente só o que a pessoa vê no Windows e que não esteja nesses três itens.
- [ ] **7.** `pnpm test` e `pnpm typecheck` → passam.
- [ ] **8. Commit:** `Ajuda, SPEC, README e novidades da etapa 4 (web 4, tarefa 6)`

---

### Tarefa 7: Revisão final

- [ ] **1.** Leia o diff inteiro do ramo contra o desenho e a prévia, com atenção a: convite usado duas vezes; ouvintes que não se cancelam; o Windows sem nenhum sinal da instalação; cabeçalho que alcance `/__/auth/`; dado pessoal, endereço ou nome do projeto.
- [ ] **2.** Corrija o que achar, com teste antes quando for comportamento.
- [ ] **3.** `pnpm test`, `pnpm typecheck` e as fumaças da web (Chrome e Edge) e do Windows → tudo passa.
- [ ] **4. Commit** das correções, se houver, e **pare**: enviar, abrir PR e juntar na `main` são decisão do usuário.

---

### Tarefa 8: Ensaios dos dois lançamentos

Depois do ramo na `main`.

- [ ] **1.** `pnpm publicar:web --ensaio` → tudo pronto.
- [ ] **2.** `pnpm lancar --ensaio` → instalador da 0.11.0 em `apps/desktop/release/`.
- [ ] **3.** Confira que o instalador não leva incidência: nenhum `incidenciaFonte` preenchido em `data/perfis/*/edital.json`.
- [ ] **4.** Relate e **pare**.

**A pedido do usuário, nesta ordem:**

1. **Web:** pôr a data em `apps/web/novidades.json`, commit, `pnpm publicar:web`. Depois, à mão, no Chrome e no Edge: instalar, abrir pelo menu Iniciar, **entrar com Google na janela instalada**, atalhos, aba e janela juntas, trocar tema e cor, desinstalar. Se o login falhar na janela, é erro sério: voltar a versão pelo console do Firebase.
2. **Windows:** `pnpm lancar`, e conferir que a 0.10.0 instalada se atualiza sozinha para a 0.11.0.
3. **Instaladores antigos:** se o usuário decidir, tirar do GitHub as versões até a 0.10.0, que levam a incidência dos dossiês. Só depois de a 0.11.0 estar no ar. O histórico do git continua com esses dados.

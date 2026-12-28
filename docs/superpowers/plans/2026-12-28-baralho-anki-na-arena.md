# Baralho do Anki na Arena: plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:executing-plans (ou superpowers:subagent-driven-development) e siga tarefa a tarefa. Os passos usam `- [ ]`.

**Situação:** aprovado pelo usuário em 2026-12-28. Etapas A e B (tarefas 1 a 10) feitas e revisadas no ramo `claude/youthful-kepler-06d90c`, que continua o `baralho-anki`, sem push. Próxima: etapa C (tarefa 11 em diante, as telas). Leia antes "O que a etapa A deixou" e "O que a etapa B deixou".

**Objetivo:** qualquer pessoa traz o próprio baralho do Anki (`.apkg`) para a Arena, que solta 20 cards novos por dia dos assuntos que ela estudou e mostra uma estatística separada da de questões.

**Arquitetura:** o `.apkg` é lido no Worker e vira um pacote próprio (texto e imagens), guardado no IndexedDB da conta e em partes no Firestore. No banco da pessoa ficam só os assuntos, a ligação com o edital e os cards já respondidos. A fila junta as revisões do banco com os novos escolhidos no pacote.

**Tecnologia:** TypeScript, Vitest, Drizzle + SQLite WASM, Zod, React + Tailwind v4, Firestore, Playwright. Uma dependência nova: `fzstd` 0.1.1 (MIT, sem dependências), em `apps/web`. O zip é lido com código próprio e `DecompressionStream`.

**Desenho:** `docs/superpowers/specs/2026-12-28-baralho-anki-na-arena-design.md`. **Prévia aprovada:** `docs/design/previas/baralho-anki/index.html`. Leia os dois antes de começar.

## Restrições gerais

- Tamanho **grande** (CLAUDE.md). Só na web: no Windows, `recursos.baralhoAnki` não existe e nada aparece.
- O repositório é **público** e o baralho é de terceiros. Nunca entram no git o `.apkg`, cards, imagens, nomes de assunto ou capturas dele. Testes, fumaça e SPEC usam cards inventados.
- Nada do baralho vai para IA nem para outro site.
- SPEC **6.36**; exemplos **EX-221 a EX-238**; migração **0020**; versão web **1.12.0**. Antes de começar, confira em `origin/main` se outro ramo já usou esses números; se usou, avance todos.
- Regra da Seção 6: teste primeiro, com o número EX no `it`. `core-engine` sem I/O; o "agora" chega por parâmetro.
- 20 novos por dia, no total. FSRS da Arena, no máximo 180 dias. Parte de até 921.600 bytes (`PARTE_MAX`).
- **Teto de 60 MB por conta** (a prévia ainda mostra 100; vale 60): ver "Cota".
- Estatística da Arena e desempenho em questões nunca se misturam, nem na tela nem no cálculo.
- Interface em pt-BR, vírgula decimal, só tokens de tema, claro e escuro, contraste 4,5:1. Celular e tablet só por `celular:`, `toque:` ou `useFormato()`.
- `git add` sempre por caminho: há documentos de outros trabalhos soltos na pasta. Push, PR, publicar e regras do Firestore só a pedido do usuário.

## Cota

Cota grátis do Firestore, conferida em 2026-12-28 em firebase.google.com/docs/firestore/quotas: 1 GiB guardado, 20.000 gravações e 50.000 leituras por dia, 10 GiB de saída por mês, **para o projeto inteiro**. O baralho do usuário ocupa cerca de 51 MB (57 partes).

- Leituras, gravações e saída sobram. O aperto é o espaço, dividido com os registros de estudo de todos. Se encher, os registros podem parar de ser salvos: o dano não fica só no baralho.
- Com 60 MB por conta, cabem cerca de 17 contas cheias; com 100, cerca de 10.
- A regra garante o teto por construção: cada conta tem 70 vagas de parte, numeradas, e nenhuma outra é aceita.

## Provas já feitas com o arquivo real

| Prova | Resultado |
|---|---|
| Zip | 1.844 entradas, todas sem compressão, sem zip64 |
| Mídia | 1.840 arquivos, cada um comprimido em zstd |
| Banco no SQLite do app | Abre em 17 ms e lê as 7.892 notas, com os dois acertos abaixo |
| `fzstd` com o arquivo real | **Não provado.** É o primeiro passo da tarefa 3 |

## Armadilhas do código atual

1. **O banco do Anki vem em modo WAL** (bytes 18 e 19 do cabeçalho valem 2) e não abre em memória: `SQLITE_CANTOPEN`. Troque os dois por 1 antes de `sqlite3_deserialize`.
2. **Ordenação `unicase`:** registre com `capi.sqlite3_create_collation_v2` antes da primeira consulta.
3. **Não reconstrua `arena_cards`.** O `check` `tipo_campos` não aceita um tipo novo, e refazer a tabela apagaria `arena_reviews` em cascata: o migrador roda em transação, onde `pragma foreign_keys = off` não tem efeito. A migração só acrescenta. O tipo e a letra ficam em `baralho_cards`; em `arena_cards`, múltipla escolha é gravada como `pergunta_resposta`, e `SELECT_CARD` devolve o tipo certo.
4. **`max(id)` em `importarCsv`** supõe uuid. Os ids do baralho começam com `bk:`: exclua-os dessa consulta.
5. **`resumoArena` também é chamada por `motor.ts` e `mentoria.ts`, sem o pacote.** O número de novos tem de sair só do banco (`total` do assunto menos os vistos).
6. **`atualizarSessaoArena` recalcula os minutos do dia pelas respostas.** Removido o baralho, o tempo cairia na resposta seguinte. A duração gravada nunca diminui.
7. **`limparPartes` apaga pelo nome e o servidor recusa o lote inteiro** se a regra não conhecer o caminho. As regras novas vão ao ar antes do site; `publicar:web` já para se forem diferentes.
8. **`comRegistro` e o seed** apagam tópicos sem registro. A ligação com o baralho não segura o tópico: some junto, e o assunto volta a "Sem par".
9. **O seletor de arquivo** abre antes de qualquer `await`.
10. **Os minutos da Arena não têm ajuste em tela nenhuma.** `arenaMinDia` só existe como padrão (15) e o canal de configurações o recusa. O atalho prometido no desenho precisa dele, e mudar o valor muda o tempo que sobra para o plano (`motor.ts`, `planejamento.ts`, `horarios.ts`).
11. **Cada `chamar` grava o banco inteiro.** O pacote fica fora dele, e o progresso do envio não passa por `chamar`.

## O que a etapa A deixou

Diferenças em relação ao texto das tarefas:

- A letra certa da múltipla escolha está em `card.rico.letra`; `card.gabarito` continua só C ou E.
- `cardEditar` e `cardExcluir` recusam card de baralho: a tela usa Corrigir e Tirar da fila (tarefa 12 esconde os dois botões).
- `lerApkg` conta em `sem-frente-ou-verso` também o card de baralho ou modelo que não veio no arquivo.
- `gravarBaralho` devolve em `novos` a diferença no total. Quem chama tem o pacote antigo, se quiser o número exato.
- `estatisticaDaArena().cards.noBaralho` soma os cards próprios.

Achados menores da revisão, por fazer:

- **Tarefa 8:** feitos na etapa B.
- **Tarefa 12:** apagar a primeira de duas linhas `[imagem]` tira a segunda (numerar resolve); Corrigir aceita verso vazio em pergunta e resposta.
- **Tarefa 13:** "Próximos 7 dias" conta os cards de matéria extra excluída; card que muda de tipo ao importar de novo entra em avaliadas e em autoavaliadas.
- Ligar o assunto a outra matéria no mesmo dia pode dividir os minutos da Arena entre as duas.

## O que a etapa B deixou

Diferenças em relação ao texto das tarefas:

- **Uma gravação só.** Partes, lista e banco entram juntos no IndexedDB: ou o baralho fica inteiro, ou nada muda.
- O item guardado no aparelho tem também `faltam`, `enviadas` e `naNuvem`. `parteLocal` pede o `em` da importação, e há `anotarEnvio`.
- `removerLocal(id, { em })`: removido em outro aparelho, sai só o pacote, porque o banco segue os registros. `removerLocal(id, { concurso })`: removido aqui, saem também os cards e as respostas, até do banco de outro concurso.
- `importarApkg` recebe também o `em` que a conta tem do baralho: a importação nova vale mesmo com o relógio atrasado.
- `gravarVaga` e `apagarVagas` conferem o índice na mesma transação. Sem isso, dois aparelhos ao mesmo tempo trocavam as partes um do outro.
- Os baralhos têm fila e prazo próprios na nuvem (3 minutos por parte). O plano pedia a mesma fila dos registros, e uma parte lenta atrasaria o envio do estudo.
- `tudoEnviado()` virou `porEnviar()`: `{ feitas, total }` ou `null`.
- Os testes de regra ficam em `apps/web/test-regras/`.

Para a etapa C (telas):

- **Sair com o envio pela metade:** `contaSair()` devolve `{ saiu: false, aviso }`, com `O baralho ainda está indo para a sua conta: 23 de 57 partes.` A janela "Ainda falta enviar", em `Configuracoes.tsx`, ainda não mostra o `aviso`.
- **Fases** em `baralhoAnki.situacao()`: `guardado` (Na sua conta), `enviando`, `chegando`, `parado` (Esperando a internet) e duas novas: `sem-espaco` (dois aparelhos importaram ao mesmo tempo, e este baralho ficou só aqui) e `estragado` (alguma parte sumiu ou não abre: importar o arquivo de novo).
- `situacao().lida` é `false` até a conta responder. Antes disso, não diga que um baralho "não está na conta".
- Página "O DelogoCon passou para outro aparelho": diz "Tudo o que você fez aqui já está na nuvem" mesmo com baralho por enviar. Sair funciona e não apaga nada deste aparelho; falta acertar o texto.
- O aviso da saída diz "ainda está indo" também para o baralho `sem-espaco`, que não vai: precisa de texto próprio.
- Desistir da conferência deixa o arquivo na memória, até uns 50 MB: a tela precisa de um "descartar". O botão Importar precisa ficar desativado depois do clique.
- `guardado` com `feitas` menor que `total` é a economia de dados: as imagens vêm quando aparecem.
- **Baralho que está no banco e não em `situacao()`:** a tela pede para importar de novo ou oferece Remover. O que está em `situacao()` e não em `baralhosLer`, no concurso aberto, também só tem Remover ou importar de novo. `remover(id)` serve aos dois casos.
- **Baralho "chegando" que nunca chega:** o aparelho que enviava perdeu os dados. Importar o arquivo de novo resolve.
- Quando o texto chega de outro aparelho, a Arena precisa reler a fila: ouça `aoMudar`.
- Baralho de um concurso da pessoa que foi excluído continua na conta, só com Remover.
- `cardCorrigir` aceita até 50.000 caracteres por lado.
- A fumaça precisa cobrir a chegada em outro aparelho e "Apagar meus dados" com baralho.

## O que a etapa C deixou

Tarefas 11 a 13 feitas no ramo `claude/vibrant-chebyshev-60f870`, sem push. Fumaça por partes verde: web `abas,nuvem` e toque `cards,cronograma` (em portas trocadas, porque outra sessão usava as padrão); as completas ficam para a etapa D. As telas foram conferidas em um emulador em outras portas, com um `.apkg` inventado: claro e escuro, amarelo e azul, 1280 e 375 px.

**Para a etapa D**

- **Parte `baralho` nas fumaças:** ainda não existe. Nomes usados pelas telas: `Importar baralho` / `Importar outro baralho` / `Importar de novo`, `Conferir assuntos`, `Importar N cards`, grupo `Modo da Arena` (`Revisão do dia` · `Cards` · `Estatística`), região `Card atual`, `Tirar da fila`, aba `Fora da fila N` (role `tab`), `Corrigir`.
- A aba da web passou de `Revisar` para `Revisão do dia` (a fumaça do toque já foi ajustada); no Windows continua `Revisar`.
- Na fumaça, **espere o `Salvo` antes de fechar o navegador** depois de importar. Fechando antes, o outro aparelho recebe o baralho e não recebe os assuntos, e a tela pede para importar de novo.
- **Novidades: 1.14.0** (a 1.12.0 e a 1.13.0, de Colegas, já saíram do `main`). A SPEC 6.37 também é do `main`.
- **Ajuda e SPEC** precisam dizer: card de baralho só aparece na lista depois de respondido ou tirado da fila; ele não se edita nem se exclui (usa-se `Corrigir` e `Tirar da fila`).

**Conflitos prováveis ao juntar o `main` (1.12.0)**

Os dois lados mudaram: `apps/web/firestore.rules`, `apps/web/test-regras/nuvem-firebase.test.ts`, `apps/web/scripts/fumaca-toque.mjs`, `apps/web/src/acesso/firebase.ts`, `apps/web/src/acesso/nuvem.ts`, `apps/web/src/main.tsx`, `apps/web/src/ponte.ts`, `apps/web/test/ponte.test.ts`, `packages/core-engine/src/index.ts` e `packages/servicos/src/canais.ts`. Depois de juntar, rode `pnpm regras:web`: as regras dos dois precisam valer juntas. As regras publicadas têm de ser as do ramo junto.

**Decisões tomadas**

- O título do erro de importação é `Não deu para importar` (a prévia diz `Não consegui ler`): o mesmo canal traz erro de internet.
- Na web, a imagem do card fica com no máximo 45% da altura da tela, para as respostas não saírem de vista; o toque amplia.
- O cartão `Arena` das Configurações fica na grade, ao lado de `Mentoria`.
- `Próximos 7 dias` não conta card de matéria excluída. Cada resposta conta como avaliada ou autoavaliada pelo que guardou, e não pelo tipo que o card tem hoje.
- O teste dos minutos da Arena (15 para 30) passou de primeira: a capacidade já era lida na hora. Fica como guarda.

**Achados adiados**

- Ligar o assunto a outra matéria no mesmo dia pode dividir os minutos da Arena entre as duas.
- O aviso `A Arena tem tomado X min por dia` e os botões dele não foram vistos no navegador: pedem uma semana de uso. A conta tem teste no banco.
- Os avisos de baralho chegando de outro aparelho e de imagem que ainda não chegou não foram vistos no navegador. A fumaça `baralho`, no segundo aparelho, cobre os dois.

## Foco da revisão

Cinco situações que o desenho não detalha e que mais podem atingir quem usa. Cada uma tem teste na tarefa indicada.

1. **Fechar ou ficar sem espaço no meio da importação** → nada pela metade: ou o baralho inteiro, ou como estava (tarefa 8).
2. **Abrir em outro aparelho antes de o envio terminar** → as revisões funcionam, e a Arena diz que o baralho está chegando (tarefa 10).
3. **Arquivo errado:** zip qualquer, `.apkg` cortado, formato antigo, baralho vazio → mensagem que diz o que fazer, sem mexer em nada (tarefa 3).
4. **Banco e pacote desencontrados,** depois de backup restaurado, cópia trocada ou "Começar de novo" → a Arena abre, os vistos continuam, e o app pede para importar de novo ou oferece remover (tarefas 5 e 8).
5. **Matéria ou tópico ligado some** (extra excluída, edital corrigido) → o assunto volta a "Sem par"; nenhum card visto se perde (tarefa 5).

## Decisões deste plano

- **O card só entra no banco quando é respondido, tirado da fila ou corrigido.** Assim, os 20 de ontem que ninguém respondeu não tomam o lugar do assunto de hoje. O id é fixo: `bk:<baralhoId>:<codigo>`.
- **Card próprio, feito à mão ou por CSV, entra antes dos do baralho** e conta nos 20.
- **Liberar à mão** vale como estudo naquele instante, para a ordem.
- **Assunto sem matéria** fica guardado e não entra na fila: a sessão da Arena precisa de matéria.
- **As imagens baixam em segundo plano** no outro aparelho; a da vez passa na frente. Com economia de dados ligada, só a da vez.
- **O baralho é de um concurso; o espaço é da conta.** A lista mostra também os de outros concursos, só com Remover.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `packages/core-engine/src/baralho-texto.ts` (novo) | HTML do Anki → formato próprio; texto puro; edição |
| `packages/core-engine/src/baralho.ts` (novo) | Tipo e gabarito, modelos, lacuna, assuntos, sugestões, repetidos, espaço |
| `packages/core-engine/src/arena-novos.ts` (novo) | Escolha dos novos do dia |
| `packages/core-engine/src/arena-estatistica.ts` (novo) | Contas da estatística |
| `packages/database/src/anki.ts` (novo) | Abre a coleção do Anki e devolve notas e baralhos |
| `packages/database/src/baralho.ts` (novo) | Baralhos, assuntos, ligação, liberação, remoção |
| `packages/database/src/arena.ts`, `schema.ts`, `seed.ts` | Fila, resposta, Tirar da fila, Corrigir, ajuste `novosPorDia` |
| `packages/servicos/src/canais.ts`, `tratadores.ts` | Canais e tipos |
| `apps/web/src/worker/apkg.ts`, `baralho-local.ts` (novos) | Lê o arquivo; guarda, entrega e remove o pacote |
| `apps/web/src/nuvem/baralhos.ts`, `envio-do-baralho.ts` (novos) | O que se pede à nuvem; enviar e baixar |
| `apps/web/src/baralho.ts` (novo) | `window.pf.baralhoAnki` |
| `apps/web/src/acesso/firebase.ts`, `apps/web/firestore.rules` | Firestore e regras |
| `apps/desktop/src/renderer/src/componentes/baralho/` (nova) | Importar, assuntos, card rico, Tirar da fila, Corrigir |
| `apps/desktop/src/renderer/src/telas/arena/Estatistica.tsx` (novo) | A aba Estatística |

## Etapas e modelos

| Etapa | Tarefas | Modelo |
|---|---|---|
| A. Regras e banco | 1 a 7 | Opus, esforço alto |
| B. Aparelho e nuvem | 8 a 10 | Opus, esforço alto, sessão nova |
| C. Telas | 11 a 13 | Sonnet, esforço alto, sessão nova |
| D. Documentos, fumaças e conferência | 14 | Sonnet, esforço médio; revisão final com Opus |

**Antes da tarefa 1:** crie a pasta de trabalho no ramo `baralho-anki`, a partir de `origin/main`. Acrescente `*.apkg` e `*.anki2*` ao `.gitignore` e faça o primeiro commit com ele, o desenho, a prévia e este plano. Rode `pnpm test` e `pnpm typecheck` para ter a base.

---

### Tarefa 1: Texto do Anki no formato próprio

**Arquivos:** criar `packages/core-engine/src/baralho-texto.ts` e `packages/core-engine/test/baralho-texto.test.ts`; exportar em `packages/core-engine/src/index.ts`.

**Produz:**
```ts
export type Pedaco = { s: string; b?: true; i?: true; u?: true; h?: true; sub?: true; sup?: true; url?: string }
/** m: posição em PacoteTexto.midias; null = não veio no baralho */
export type Bloco = { t: 'p' | 'li'; x: Pedaco[] } | { t: 'img'; m: number | null }
export type Rico = Bloco[]
export function converterHtml(html: string, midia: (nome: string) => number | null): Rico
export function textoDe(r: Rico): string            // parágrafos separados por \n; imagem não conta
export function paraEditar(r: Rico): string         // como textoDe, com uma linha "[imagem]" por imagem
export function deEditar(texto: string, antes: Rico): Rico
```

- [ ] **Teste que falha:**
```ts
const semMidia = () => null
it('marcas', () => expect(converterHtml('A <b>pena</b><br>CO<sub>2</sub>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'A ' }, { s: 'pena', b: true }] }, { t: 'p', x: [{ s: 'CO' }, { s: '2', sub: true }] }]))
it('cor vira destaque; preto e branco, não', () => {
  expect(converterHtml('<span style="color: rgb(255,0,0)">x</span>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'x', h: true }] }])
  expect(converterHtml('<font color="#000000">x</font>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'x' }] }])
})
it('imagem', () => expect(converterHtml('<img src="a%20b.jpg"><img src="falta.png">', (n) => (n === 'a b.jpg' ? 3 : null))).toEqual([{ t: 'img', m: 3 }, { t: 'img', m: null }]))
it('vídeo do YouTube vira link', () => expect(converterHtml('<iframe src="https://www.youtube.com/embed/abc?rel=0"></iframe>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'Abrir vídeo no YouTube', url: 'https://www.youtube.com/watch?v=abc' }] }]))
it('nada executável passa', () => {
  expect(converterHtml('<script>x()</script><style>p{}</style><a href="javascript:x()">oi</a>', semMidia)).toEqual([{ t: 'p', x: [{ s: 'oi' }] }])
  expect(converterHtml('<iframe src="https://exemplo.com"></iframe>', semMidia)).toEqual([])
})
it('etiqueta desconhecida some e o texto fica; entidades viram letras', () => expect(textoDe(converterHtml('<exato>5 &lt; 7&nbsp;&amp; 8', semMidia))).toBe('5 < 7 & 8'))
it('editar preserva a formatação do que não mudou e as imagens', () => {
  const r = converterHtml('<b>um</b><br>dois<img src="i">', () => 0)
  expect(paraEditar(r)).toBe('um\ndois\n[imagem]')
  expect(deEditar('um\ntrês\n[imagem]', r)).toEqual([r[0], { t: 'p', x: [{ s: 'três' }] }, r[2]])
})
```
- [ ] `pnpm --filter @pf/core-engine test baralho-texto` → falha por módulo inexistente.
- [ ] Implemente com um leitor de etiquetas por expressão regular: o Worker não tem `DOMParser`. `div`, `p`, `br` e `li` abrem bloco; bloco vazio some; pedaços vizinhos com as mesmas marcas se juntam; link só `https:`.
- [ ] Rode de novo → passa. Commit `Baralho: texto do Anki no formato do app`.

### Tarefa 2: Tipo, gabarito, assuntos e sugestões

**Arquivos:** criar `packages/core-engine/src/baralho.ts` e `packages/core-engine/test/baralho.test.ts`; exportar no `index.ts`.

**Consome:** `Rico`, `converterHtml`, `textoDe`; `PARTE_MAX`.

**Produz:**
```ts
export type Letra = 'A' | 'B' | 'C' | 'D' | 'E'
export type TipoNoBaralho = 'cebraspe' | 'multipla_escolha' | 'pergunta_resposta'
export type CardDoBaralho = { codigo: string; assunto: number; tipo: TipoNoBaralho; gabarito: 'C' | 'E' | Letra | null; letras: Letra[]; frente: Rico; verso: Rico }
export type AssuntoDoBaralho = { caminho: string; nome: string; niveis: string[] }
/** midias: [início no fluxo, tamanho, tipo MIME] */
export type PacoteTexto = { v: 1; nome: string; assuntos: AssuntoDoBaralho[]; midias: [number, number, string][]; cards: CardDoBaralho[] }
export type Certeza = 'boa' | 'duvida' | 'nenhuma'
export const BARALHO = { limiteBytes: 60_000_000, vagas: 70, arquivoMax: 200 * 1024 * 1024 } as const

export function classificarCard(frente: Rico, verso: Rico): Pick<CardDoBaralho, 'tipo' | 'gabarito' | 'letras'> & { semGabarito: boolean }
export type ModeloAnki = { cloze: boolean; campos: string[]; frente: string; verso: string }
/** null: falta frente ou verso */
export function montarNota(modelo: ModeloAnki, valores: string[], ord: number): { frente: string; verso: string } | null
export function assuntosDoBaralho(caminhos: string[][]): { assuntos: AssuntoDoBaralho[]; de: number[] }  // de[i]: assunto do caminho i
export function sugerirMateria(niveis: string[], materias: { id: string; nome: string }[]): string | null
export function sugerirTopicos(nome: string, topicos: { id: string; titulo: string }[]): { ids: string[]; certeza: Certeza }
export function tirarRepetidos(cards: CardDoBaralho[], imagem: (m: number) => string): { cards: CardDoBaralho[]; pulados: number }
export function espacoDoBaralho(e: { usado: number; vagasUsadas: number; bytes: number }): { cabe: boolean; faltamMb: number }
```

- [ ] **Testes que falham** (`r(t)` = `converterHtml(t, () => null)`):
```ts
it('Certo/Errado pelo começo do verso', () => {
  expect(classificarCard(r('A pena é de 2 anos.'), r('ERRADO. É de 3.'))).toMatchObject({ tipo: 'cebraspe', gabarito: 'E' })
  expect(classificarCard(r('x'), r('<b>Certo</b>'))).toMatchObject({ gabarito: 'C' })
  expect(classificarCard(r('x'), r('Certamente não.'))).toMatchObject({ tipo: 'pergunta_resposta' })
})
it('múltipla escolha', () => expect(classificarCard(r('Qual?<br>A) um<br>B) dois<br>C) três<br>D) quatro'), r('LETRA B<br>porque'))).toEqual({ tipo: 'multipla_escolha', gabarito: 'B', letras: ['A', 'B', 'C', 'D'], semGabarito: false }))
it('EX-233: verso sem gabarito reconhecível entra como pergunta e resposta e é contado', () => {
  const f = r('Qual?<br>A) um<br>B) dois<br>C) três')
  expect(classificarCard(f, r('É a segunda.'))).toMatchObject({ tipo: 'pergunta_resposta', gabarito: null, semGabarito: true })
  expect(classificarCard(f, r('Letra E'))).toMatchObject({ tipo: 'pergunta_resposta', semGabarito: true }) // letra que não existe
})
it('EX-236: lacuna', () => expect(montarNota({ cloze: true, campos: ['Texto'], frente: '{{cloze:Texto}}', verso: '{{cloze:Texto}}' }, ['A pena é de {{c1::2 a 8}} anos'], 0)).toEqual({ frente: 'A pena é de [...] anos', verso: '2 a 8' }))
it('mais de dois campos usa o modelo', () => {
  const m = { cloze: false, campos: ['P', 'R', 'Nota'], frente: '{{P}}', verso: '{{FrontSide}}<hr>{{R}}{{#Nota}}<br>{{Nota}}{{/Nota}}' }
  expect(montarNota(m, ['a?', 'b', ''], 0)).toEqual({ frente: 'a?', verso: '<hr>b' })
  expect(montarNota(m, ['a?', '', ''], 0)).toBeNull()
})
it('dois campos: primeiro e segundo, sem olhar o modelo', () => expect(montarNota({ cloze: false, campos: ['F', 'V'], frente: '{{F}}{{V}}', verso: '' }, ['f', 'v'], 0)).toEqual({ frente: 'f', verso: 'v' }))
it('comentário com vídeo é parte do assunto de cima', () => {
  const x = assuntosDoBaralho([['Curso', '02 PENAL', '08 INQUÉRITO'], ['Curso', '02 PENAL', '08 INQUÉRITO', 'COMENTÁRIO COM VÍDEO']])
  expect(x.assuntos).toHaveLength(1); expect(x.assuntos[0]!.nome).toBe('INQUÉRITO'); expect(x.de).toEqual([0, 0])
})
it('EX-235: baralho sem subdivisão vira um assunto só, sem matéria', () => {
  const x = assuntosDoBaralho([['Meus cards']])
  expect(x.assuntos.map((a) => a.nome)).toEqual(['Meus cards']); expect(sugerirMateria(x.assuntos[0]!.niveis, [{ id: 'dp', nome: 'Direito Penal' }])).toBeNull()
})
it('sugestões', () => {
  const t = [{ id: 'a', titulo: 'Atos administrativos' }, { id: 'b', titulo: 'Licitações e contratos' }]
  expect(sugerirTopicos('Atos Administrativos: atributos', t)).toEqual({ ids: ['a'], certeza: 'boa' })
  expect(sugerirTopicos('9999/06 drogas', t)).toEqual({ ids: [], certeza: 'nenhuma' })
})
it('só o repetido por inteiro é pulado', () => {
  const c = (codigo: string, v: string, m = 0): CardDoBaralho => ({ codigo, assunto: 0, tipo: 'cebraspe', gabarito: 'C', letras: [], frente: [...r('x'), { t: 'img', m }], verso: r(v) })
  const { cards, pulados } = tirarRepetidos([c('1', 'Certo'), c('2', 'Certo', 1), c('3', 'Certo, pela lei')], () => 'mesma')
  expect(cards.map((x) => x.codigo)).toEqual(['1', '3']); expect(pulados).toBe(1)
})
it('EX-237: conta com 40 MB e arquivo de 30 MB', () => expect(espacoDoBaralho({ usado: 40e6, vagasUsadas: 44, bytes: 30e6 })).toEqual({ cabe: false, faltamMb: 10 }))
```
- [ ] Rode e veja falhar.
- [ ] Implemente. Valores fixados:
  - Certo/Errado: `/^\W*(certo|certa|errado|errada|correto|correta|incorreto|incorreta)(?![\p{L}])/iu` em `textoDe(verso)`.
  - Alternativas: `/(?:^|\s)\(?([A-E])\s?[).\-–]\s/g` na frente, valendo com A, B e C presentes. Letra: `/^\W*(?:gabarito\W*)?(?:letra|alternativa)?\W*([A-E])(?![\p{L}])/iu`, e só se a letra estiver entre as alternativas. As alternativas são testadas antes de Certo/Errado.
  - Semelhança: sem acento, minúsculas, sem palavras de até 2 letras nem `dos das para com por sobre lei`; palavras em comum ÷ o menor dos dois conjuntos. A partir de 0,6 é `boa` (vão todos os tópicos nesse nível, até 8); de 0,3 a 0,6, `duvida` (só o melhor). `sugerirMateria` usa 0,6 no melhor nível.
  - `nome` do assunto perde a numeração da frente (`/^\d+(\.\d+)*\s+/`), mas não número de lei com barra.
  - Imagem com partes tapadas: modelo com campo `Occlusion` ou `Oclusão` fica fora.
- [ ] Rode → passa. Commit `Baralho: tipo, gabarito, assuntos e sugestões (EX-233, 235 a 237)`.

### Tarefa 3: Ler o `.apkg`

**Arquivos:** criar `packages/database/src/anki.ts` (exportar em `web.ts`), `apps/web/src/worker/apkg.ts`, `apps/web/test/apoio/apkg-inventado.ts` e `apps/web/test/apkg.test.ts`; `apps/web/package.json` (`"fzstd": "0.1.1"`).

**Consome:** tarefa 2; `MotorSqlite`, `passar`, `resumir`.

**Produz:**
```ts
// @pf/database/web
export type NotaDoAnki = { codigo: string; caminho: string[]; modelo: ModeloAnki; valores: string[]; ord: number }
export function lerColecaoAnki(motor: MotorSqlite, bytes: Uint8Array): NotaDoAnki[]   // na ordem do baralho
// apkg.ts
export type ForaDoBaralho = { motivo: 'sem-frente-ou-verso' | 'imagem-tapada' | 'repetido'; quantos: number }
export type ApkgLido = { texto: PacoteTexto; midia: Uint8Array; fora: ForaDoBaralho[]; semGabarito: number; imagensQueFaltam: number }
export async function lerApkg(motor: MotorSqlite, arquivo: Uint8Array, nome: string): Promise<ApkgLido>
export class ApkgRecusado extends Error {}
// apoio de teste
export function apkgInventado(o: { baralhos: { caminho: string[]; notas: string[][]; campos?: string[]; cloze?: boolean }[]; midias?: Record<string, Uint8Array>; formato?: 'novo' | 'antigo' }): Uint8Array
```

- [ ] **Primeiro, a prova da biblioteca.** Instale `fzstd`, descomprima com ela a coleção e as 1.840 mídias do arquivo real, fora do repositório, e compare os bytes com `zlib.zstdDecompressSync`. Anote o tempo. **Se um byte diferir ou passar de 30 s, pare e diga ao usuário** antes de trocar de biblioteca.
- [ ] **Testes que falham:**
```ts
it('lê o baralho inventado', async () => {
  const x = await lerApkg(motor, apkgInventado({ baralhos: [{ caminho: ['Prova', 'Direito', 'Atos'], notas: [['Frente <img src="f.png">', 'CERTO']] }], midias: { 'f.png': PNG } }), 'a.apkg')
  expect(x.texto.cards).toHaveLength(1)
  expect(x.texto.midias).toEqual([[0, PNG.length, 'image/png']])
  expect(x.midia).toEqual(PNG)
})
it('mídia que nenhum card usa e som não entram', …)            // midias: []
it('nota com dois cards (ida e volta) vira dois códigos', …)   // ['g1', 'g1#1']
it.each([['texto qualquer', new TextEncoder().encode('oi')], ['cortado', inteiro.slice(0, inteiro.length / 2)]])('%s é recusado', async (_n, b) =>
  expect(lerApkg(motor, b, 'x')).rejects.toThrow('Este arquivo não é um baralho do Anki, ou veio incompleto.'))
it('formato antigo', () => expect(lerApkg(motor, apkgInventado({ baralhos: [UM], formato: 'antigo' }), 'x')).rejects.toThrow('Este baralho foi exportado no formato antigo do Anki. No Anki, exporte de novo sem marcar "Oferecer suporte a versões antigas".'))
it('vazio', () => expect(lerApkg(motor, apkgInventado({ baralhos: [] }), 'x')).rejects.toThrow('Este baralho não tem nenhum card.'))
it.skipIf(!process.env.APKG_REAL)('o arquivo real, só na máquina do usuário', …) // 7.892 lidos; 6 repetidos; 7.356 CE, 275 ME e 261 P&R antes de tirar os repetidos
```
- [ ] Rode e veja falhar.
- [ ] Implemente. Zip pelo diretório central (métodos 0 e 8, com `deflate-raw`); recuse zip64 e soma descomprimida acima de 400 MB. Formato novo = existe `collection.anki21b`. `media` é protobuf: entrada = campo 1, nome = 1, tamanho = 2. `lerColecaoAnki` aplica as armadilhas 1 e 2. O `config` do modelo é protobuf: frente = campo 1, verso = campo 2. MIME pelos primeiros bytes (JPEG, PNG, GIF, WebP), nunca pelo nome; o resto conta como imagem que falta.
- [ ] O caso do arquivo real imprime só totais: nenhum texto de card na saída.
- [ ] Rode, também com `APKG_REAL`, e compare com a seção 3 do desenho. Commit `Baralho: leitura do .apkg no navegador`.

### Tarefa 4: Novos do dia e contas da estatística

**Arquivos:** criar `packages/core-engine/src/arena-novos.ts`, `arena-estatistica.ts` e os testes de mesmo nome; exportar no `index.ts`.

**Produz:**
```ts
export type AssuntoLiberado = { id: string; ultimoEm: string; hoje: boolean; porVer: string[] }
export function novosDoBaralho(assuntos: AssuntoLiberado[], vagas: number): string[]

export type RespostaDaArena = { cardId: string; tipo: TipoNoBaralho; dia: string; em: string; certa: boolean | null; nota: Nota; ms: number; foraDaConta: boolean }
export type ContasDaArena = { respostas: number; acerto: number | null; comDuvida: number | null; minutos: number; avaliadas: number; autoavaliadas: { respostas: number; lembradas: number } }
export const FIRME_DIAS = 21
export const MIN_RESPOSTAS = 10
export function contasDaArena(rs: RespostaDaArena[]): ContasDaArena
```

- [ ] **Testes que falham** (`n(k, q)` = códigos `k1…kq`):
```ts
it('EX-221: um assunto, 210 por ver → 20 dele, na ordem', () => expect(novosDoBaralho([{ id: 'a', ultimoEm: T, hoje: true, porVer: n('a', 210) }], 20)).toEqual(n('a', 20)))
it('EX-222: dois hoje → 10 de cada, alternados', …)               // começa ['b1','a1','b2','a2'], com b o mais recente
it('EX-223: 6 do de hoje e 14 do de ontem', …)                    // [...n('h', 6), ...n('o', 14)]
it('EX-224: já viu 8 → no máximo 12', () => expect(novosDoBaralho([A210], 12)).toHaveLength(12))
it('EX-225: nada liberado → nenhum', () => expect(novosDoBaralho([], 20)).toEqual([]))
it('EX-229: errou e depois acertou no dia → um erro', () => expect(contasDaArena([ce('x', '10:00', false), ce('x', '10:05', true)])).toMatchObject({ respostas: 2, avaliadas: 1, acerto: 0 }))
it('EX-230: 3 respostas fora da conta: saem do acerto, o tempo fica', …) // avaliadas 1, acerto 1, minutos dos 4
it('pergunta e resposta não entra no acerto', …)                  // avaliadas 0, acerto null, autoavaliadas { respostas: 2, lembradas: 1 }
```
- [ ] Rode, implemente, rode. `acerto` vai de 0 a 1 e usa a primeira resposta de cada card por dia, só de Certo/Errado e múltipla escolha. `lembradas` = nota maior que 1. `ms` limitado a 120.000 por resposta, como na Arena.
- [ ] Commit `Arena: novos por assunto estudado e contas da estatística (EX-221 a 225, 229, 230)`.

### Tarefa 5: Baralhos e assuntos no banco

**Arquivos:** `packages/database/src/schema.ts`; migração 0020 (`pnpm --filter @pf/database migracao:gerar`); criar `packages/database/src/baralho.ts` e `packages/database/test/baralho.test.ts`; exportar em `index.ts` e `web.ts`.

**Tabelas (todas novas):**

| Tabela | Colunas |
|---|---|
| `baralhos` | `id` pk, `nome`, `importado_em` |
| `baralho_assuntos` | `id` pk, `baralho_id` (cascade), `ordem`, `caminho`, `nome`, `discipline_id` nulo (set null), `total`, `liberado_em` nulo; único (`baralho_id`, `caminho`) |
| `baralho_assunto_topicos` | `assunto_id` (cascade), `topic_id` (cascade); pk dos dois |
| `baralho_cards` | `card_id` pk (cascade), `baralho_id` (cascade), `assunto_id` (cascade), `codigo`, `tipo`, `letra` nula, `letras`, `frente_json`, `verso_json` |

Só `add column`: `arena_cards.saida_motivo`, `saida_nota`, `saida_em`, `corrigido_em`; `arena_reviews.certa` (inteiro nulo) e `fora_da_conta` (padrão 0). A migração preenche `certa` das respostas de Certo/Errado que já existem.

**Produz:**
```ts
export type Ligacao = { caminho: string; disciplinaId: string | null; topicos: string[] }
export type Pacotes = ReadonlyMap<string, PacoteTexto>          // pelo id do baralho
export const idDoCard = (baralhoId: string, codigo: string): string => `bk:${baralhoId}:${codigo}`
export function gravarBaralho(b: Banco, e: { id: string; pacote: PacoteTexto; ligacoes: Ligacao[] }, agora: string): Promise<{ novos: number; atualizados: number }>
export type AssuntoVisao = { id: string; nome: string; disciplinaId: string | null; topicos: string[]; total: number; vistos: number; liberadoEm: string | null; estudadoEm: string | null }
export type BaralhoVisao = { id: string; nome: string; importadoEm: string; assuntos: AssuntoVisao[] }
export function lerBaralhos(b: Banco): BaralhoVisao[]
export function ligarAssunto(b: Banco, assuntoId: string, l: Omit<Ligacao, 'caminho'>): Promise<void>
export function liberarAssunto(b: Banco, assuntoId: string, agora: string): Promise<void>
export function removerBaralho(b: Banco, id: string): Promise<void>
/** Os que podem dar card novo; `porVer` é a conta feita só pelo banco. */
export function assuntosLiberados(b: Banco, hoje: string): { id: string; baralhoId: string; caminho: string; ultimoEm: string; hoje: boolean; porVer: number }[]
```

- [ ] **Testes que falham:**
  - `EX-226: registro só com a matéria não libera` → `assuntosLiberados` devolve `[]`.
  - `EX-227: registro em "acareação" libera Prova`, com o assunto ligado a oito tópicos → um liberado, `hoje: true`.
  - Registro de Simulado ou da Arena não libera; registro anterior à importação libera; `liberarAssunto` libera sem criar linha em `study_sessions`.
  - `EX-234: importar de novo` → `{ novos: 0 }`, mesmos assuntos, ligações e `liberado_em`, e `fsrs_json` idêntico. Um texto mudado atualiza `frente_json`, menos em card com `corrigido_em`.
  - Card visto que saiu do pacote novo continua na fila, e `porVer` não fica negativo.
  - **Foco 5:** excluir a extra sem registro deixa o assunto com `disciplinaId: null` e fora dos liberados; corrigir o edital sem o tópico tira só a ligação.
  - **Foco 4:** banco com `baralho_cards` e `Pacotes` vazio → `lerBaralhos` funciona.
  - `removerBaralho` apaga cards, respostas e assuntos; `study_sessions` fica igual.
  - Migração sobre um banco da 0019 com card e resposta: as duas linhas continuam, com `certa` preenchida.
- [ ] Rode e veja falhar. Gere a migração e **leia o SQL**: se houver `DROP TABLE` ou `__new_`, está errado (armadilha 3).
- [ ] Implemente e rode → passa. Commit `Baralho no banco: assuntos, ligação e liberação (EX-226, 227, 234)`.

### Tarefa 6: Fila, resposta, Tirar da fila e Corrigir

**Arquivos:** `packages/database/src/arena.ts`, `seed.ts` (`novosPorDia: 20` em `CONFIG_PADRAO`), `packages/core-engine/src/arena.ts`; criar `packages/database/test/arena-baralho.test.ts`.

**Consome:** `novosDoBaralho`, `assuntosLiberados`, `Pacotes`, `idDoCard`, `deEditar`.

**Produz:**
```ts
// core-engine: TipoCard ganha 'multipla_escolha'; Resposta aceita { tipo: 'multipla_escolha'; gabarito: Letra; resposta: Letra; confianca? }
// Card ganha: rico?: { baralhoId: string; frente: Rico; verso: Rico; letras: Letra[] }, assunto?: string, saida?: { motivo: MotivoSaida; nota: string | null; podeVoltar: boolean }
export type MotivoSaida = 'suspenso' | 'errado' | 'desatualizado'
export function filaArena(b: Banco, agora: string, pacotes?: Pacotes): Promise<CardFila[]>
export function responderCard(b: Banco, e: { cardId: string; resposta?: 'C' | 'E' | Letra; confianca?: Nota; elapsedMs: number }, agora: string, pacotes?: Pacotes): Promise<ResultadoResposta>
export function tirarDaFila(b: Banco, id: string, s: { motivo: MotivoSaida; nota?: string }, agora: string, pacotes?: Pacotes): Promise<void>
export function devolverCard(b: Banco, id: string, agora: string): Promise<void>
export function corrigirCard(b: Banco, id: string, c: { frente: string; verso: string; gabarito: 'C' | 'E' | Letra | null }, agora: string, pacotes?: Pacotes): Promise<void>
```

- [ ] **Testes que falham:**
  - A fila traz as vencidas, depois os novos próprios e por fim os do baralho, até `novosPorDia`. Listar não grava nada: `arena_cards` tem o mesmo tamanho antes e depois.
  - Ontem 20 apareceram sem resposta e hoje a pessoa estudou outro assunto → os de hoje vêm primeiro.
  - Primeira resposta cria o card com o id `bk:` e `foi_novo = 1`; `novosHoje` passa a 1.
  - `EX-228: gabarito B, marcou C` → `{ nota: 1, acertou: false, volta: true }`.
  - `EX-231: Suspenso e devolvido` → `due_at` e `fsrs_json` iguais aos de antes; respostas com `fora_da_conta = 0`.
  - Errado, com 3 respostas → as 3 com `fora_da_conta = 1`. `devolverCard` antes de corrigir rejeita com `Corrija o card antes de devolver à fila.`; depois de corrigir, volta como novo.
  - Tirar um card nunca respondido o cria já fora da fila, sem resposta nenhuma.
  - `resumoArena`, sem pacote, dá o mesmo número de novos que `filaArena` com pacote.
  - Excluir o registro de estudo do assunto → os cards já respondidos continuam na fila, e novos dele não entram mais.
  - Sem o pacote no aparelho, `filaArena` traz só o que já está no banco.
  - Remover o baralho e responder outro card da matéria no mesmo dia não diminui `duration_min` (armadilha 6).
  - `importarCsv` depois de cards `bk:` mantém a ordem dos arquivos (armadilha 4).
- [ ] Rode, implemente, rode. `Suspender` da lista grava o motivo `suspenso`; card antigo suspenso sem motivo conta como suspenso.
- [ ] `pnpm --filter @pf/database test` inteiro → passa: os testes da Arena de hoje não mudam. Commit `Arena: fila por assunto, múltipla escolha, Tirar da fila e Corrigir (EX-228, 231)`.

### Tarefa 7: Estatística no banco e o que ela não toca

**Arquivos:** criar `packages/database/src/arena-estatistica.ts`, `packages/database/test/arena-estatistica.test.ts` e `packages/database/test/arena-separada.test.ts`.

**Produz:**
```ts
export type PeriodoDaArena = 7 | 30 | null
export type LinhaDaEstatistica = { id: string | null; nome: string; vistos: number; total: number; respostas: number; acerto: number | null; poucas: boolean }
export type EstatisticaDaArena = {
  contas: ContasDaArena
  cards: { noBaralho: number; vistos: number; firmes: number; foraDaFila: number }
  proximos7: { dia: string; cards: number }[]
  materias: (LinhaDaEstatistica & { assuntos: LinhaDaEstatistica[] })[]
  /** média diária da semana acima do tempo reservado */
  passouDoTempo: { mediaMin: number; metaMin: number } | null
}
export function estatisticaDaArena(b: Banco, periodo: PeriodoDaArena, agora: string): Promise<EstatisticaDaArena>
```

- [ ] **Testes que falham:** cards próprios entram na matéria, sem assunto; 9 respostas dão `poucas: true` e `acerto: null`, 10 dão a porcentagem; intervalo de 21 dias é firme, de 20 não; vencidos entram no primeiro dia de `proximos7`; média de 16 min com meta de 15 preenche `passouDoTempo`, de 15 não.
- [ ] `EX-232`, um `it` por item: calcule antes, grave 30 respostas erradas na Arena, calcule depois, e compare com `toEqual`: reforços, Falso Domínio, nota projetada, aproveitamento por tópico, porcentagem do edital, avaliação do Coruja. Use as funções que as telas chamam; a da avaliação está em `packages/database/src/avaliacao.ts`.
- [ ] Rode, implemente, rode. Se um `EX-232` falhar, o defeito é da consulta que lê a Arena, não do teste. Commit `Estatística da Arena, separada das questões (EX-232)`.

### Tarefa 8: O baralho no aparelho

**Arquivos:** criar `apps/web/src/worker/baralho-local.ts` e `apps/web/test/baralho-local.test.ts`; alterar `apps/web/src/worker/sessao.ts`, `apps/web/src/ponte.ts` (`TipoDePedido`), `packages/servicos/src/canais.ts` e `tratadores.ts`.

**Consome:** `lerApkg`, tarefas 5 a 7, `empacotar`/`desempacotar` como modelo, `Armazem.gravar(chave, dados, ...junto)`.

**Produz:**
```ts
/** partes: as de texto (gzip do PacoteTexto) e depois as de mídia, com até PARTE_MAX cada */
export type ItemDoBaralho = { id: string; concurso: string; nome: string; bytes: number; partesDeTexto: number; partes: { vaga: number; sha256: string }[]; pronto: boolean; em: string }
export type AssuntoNaConferencia = { caminho: string; nome: string; cards: number; disciplinaId: string | null; topicos: string[]; certeza: Certeza }
export type Conferencia = { nome: string; jaExiste: string | null; cards: number; porTipo: Record<TipoNoBaralho, number>; semGabarito: number; imagensQueFaltam: number; fora: ForaDoBaralho[]; assuntos: AssuntoNaConferencia[]; bytes: number }
export type BaralhoLocal = {
  conferirApkg(arquivo: Uint8Array, nome: string): Promise<Conferencia>
  importarApkg(ligacoes: Ligacao[], ocupadas: number[]): Promise<ItemDoBaralho>
  itensLocais(): Promise<(ItemDoBaralho & { faltam: number[] })[]>
  parteLocal(id: string, n: number): Promise<Uint8Array>
  receberItem(item: ItemDoBaralho): Promise<void>
  receberParte(id: string, n: number, dados: Uint8Array): Promise<void>
  imagem(id: string, m: number): Promise<{ dados: Uint8Array; mime: string } | { faltam: number[] }>
  removerLocal(id: string): Promise<void>
}
```
Canais novos em `CANAIS`: `arenaTirar`, `arenaDevolver`, `cardCorrigir`, `arenaEstatistica`, `baralhosLer`, `baralhoLigar`, `baralhoLiberar`. `criarTratadores` recebe `pacotes?: () => Promise<Pacotes>`. `Recursos` ganha `baralhoAnki?: boolean`.

Chaves no IndexedDB: `<conta>/baralhos` (itens) e `<conta>/baralho/<id>/<n>`. Ficam sob a conta, então Sair e Apagar meus dados já as levam.

- [x] **Testes que falham**, com `armazem-falso` e o `.apkg` inventado:
  - Conferir não grava nada. Importar grava partes e itens num só `gravar`, e depois o banco.
  - **Foco 1:** `gravar` que rejeita por falta de espaço → mensagem `Não há espaço neste navegador para o baralho. Nada foi importado.`, sem item, sem parte e sem linha no banco. Falha ao gravar o banco → as partes saem.
  - Reimportar é reconhecido quando metade ou mais dos códigos do menor dos dois já existe; mantém o id e as vagas.
  - `imagem` que atravessa duas partes volta inteira; com parte ausente devolve `{ faltam: [n] }`.
  - `receberParte` com sha256 diferente rejeita e não grava.
  - `arenaFila` pela sessão traz os novos do pacote; um pacote de outro concurso não entra.
  - **Foco 4:** baralho no banco sem pacote → `arenaFila` responde e `baralhosLer` o traz; pacote sem linha no banco aparece em `itensLocais`.
  - Canal novo com entrada inválida é recusado pelo Zod: motivo desconhecido, letra F, anotação acima de 500 caracteres.
- [x] Rode, implemente, rode. A leitura do arquivo corre fora da fila da sessão; só a gravação entra nela. O `PacoteTexto` aberto fica na memória e é relido ao trocar de concurso ou receber partes de texto.
- [x] `pnpm typecheck`. Commit `Baralho no aparelho: importar, guardar e remover`.

### Tarefa 9: Nuvem, regras do Firestore e Apagar meus dados

**Arquivos:** criar `apps/web/src/nuvem/baralhos.ts`; alterar `apps/web/src/acesso/firebase.ts`, `apps/web/src/acesso/nuvem.ts` (comentários de `marcar` e `limparPartes`), `apps/web/firestore.rules`, `apps/web/scripts/regras.mjs`, `apps/web/test/nuvem.test.ts` e `apps/web/test/apoio/nuvem-falsa.ts`.

**Produz:**
```ts
export type Baralhos = {
  /** [] só com o servidor confirmando */
  ler(uid: string): Promise<ItemDoBaralho[]>
  /** Transação. null de `mudar` não grava. Recusado se este aparelho não souber que os dados foram apagados. */
  trocar(uid: string, depois: string | null, mudar: (itens: ItemDoBaralho[]) => ItemDoBaralho[] | null): Promise<ItemDoBaralho[]>
  gravarVaga(uid: string, vaga: number, dados: Uint8Array): Promise<void>
  lerVaga(uid: string, vaga: number): Promise<Uint8Array>
  apagarVagas(uid: string, vagas: number[]): Promise<void>
}
// nuvemDoFirebase devolve também `baralhos: Baralhos`
```

- [x] **Testes de regra que falham** (`pnpm regras:web`):

| Quem e o quê | Resultado |
|---|---|
| Pessoa liberada lê e grava o próprio índice e a própria vaga | aceita |
| `EX-238`: outra pessoa liberada lê índice ou vaga | recusa |
| `EX-238`: administrador lê índice ou vaga de outra pessoa | recusa |
| Pendente, bloqueada ou sem login | recusa |
| Vagas `0` e `69` / `70`, `-1`, `01`, `x` | aceita / recusa |
| Vaga com 921.600 / 921.601 bytes | aceita / recusa |
| Vaga sem índice; vaga com campo a mais; índice com 21 itens | recusa |
| Índice sem a marca de dados apagados que existe | recusa |
| Com a marca e sem índice, a própria pessoa apaga vaga | aceita |

- [x] Rode e veja falhar. Escreva as regras: suba `dona` para o alto como `dona(uid)` e acrescente:
```
match /baralhos/{uid} {
  allow get: if dona(uid);
  allow create, update: if dona(uid)
    && request.resource.data.keys().hasOnly(['itens', 'depois'])
    && request.resource.data.itens is map && request.resource.data.itens.size() <= 20
    && request.resource.data.get('depois', null) == (temMarca(uid) ? marca(uid).em : null);
  allow delete: if eu(uid) && marcando(uid).em == request.time;
  match /vagas/{n} {
    allow get: if dona(uid);
    allow create, update: if dona(uid) && n.matches('^([0-9]|[1-6][0-9])$')
      && request.resource.data.keys().hasOnly(['dados'])
      && request.resource.data.dados is bytes && request.resource.data.dados.size() <= 921600
      && exists(/databases/$(database)/documents/baralhos/$(uid));
    allow delete: if dona(uid) || (eu(uid) && temMarca(uid) && !exists(/databases/$(database)/documents/baralhos/$(uid)));
  }
}
```
- [x] Rode → passa, e os casos antigos também.
- [x] Em `firebase.ts`, `gravarVaga` usa a mesma fila `gravar` dos registros, uma parte por vez, para que o envio do estudo entre no meio. `marcar` apaga também `baralhos/{uid}`; `limparPartes` apaga também as 70 vagas. Teste no emulador: baralho gravado, `marcar` e `limparPartes` → índice e vagas não existem mais; sem baralho, nada falha.
- [x] No Firestore, `itens` é um mapa pelo id do baralho, sem o `id` dentro; `ler` e `trocar` convertem para a lista. Teste no emulador: gravar e ler devolve a mesma lista.
- [x] Commit `Baralho na nuvem: regras, vagas e Apagar meus dados (EX-238)`.

### Tarefa 10: Enviar, baixar e a ponte

**Arquivos:** criar `apps/web/src/nuvem/envio-do-baralho.ts`, `apps/web/src/baralho.ts`, `apps/web/test/envio-do-baralho.test.ts` e `apps/web/test/baralho.test.ts`; alterar `ponte.ts`, `nuvem/app-aberto.ts`, `main.tsx` e `canais.ts` (`ApiPf`).

**Produz:**
```ts
export type FaseDoBaralho = 'guardado' | 'enviando' | 'chegando' | 'parado'
export type SituacaoDosBaralhos = { usado: number; limite: number; baralhos: { id: string; nome: string; concurso: string; fase: FaseDoBaralho; feitas: number; total: number }[] }
export type EnvioDoBaralho = {
  acertar(): Promise<void>                       // envia e baixa o que falta; chamadas juntas viram uma
  buscar(id: string, partes: number[]): Promise<void>   // passa na frente
  remover(id: string): Promise<void>
  tudoEnviado(): boolean
  situacao(): SituacaoDosBaralhos
  aoMudar(fn: (s: SituacaoDosBaralhos) => void): () => void
  parar(): void
}
export function criarEnvioDoBaralho(o: { uid: string; depois: string | null; baralhos: Baralhos; local: BaralhoLocal; poupar(): boolean }): EnvioDoBaralho
// ApiPf
export type BaralhoAnki = {
  escolher(): Promise<Resposta<(Conferencia & { cabe: boolean; faltamMb: number }) | null>>
  importar(ligacoes: Ligacao[]): Promise<Resposta<{ id: string }>>
  remover(id: string): Promise<Resposta<null>>
  imagem(baralhoId: string, m: number): Promise<string | null>   // data:
  situacao(): SituacaoDosBaralhos
  aoMudar(fn: (s: SituacaoDosBaralhos) => void): () => void
}
```

- [x] **Testes que falham**, com `nuvem-falsa`:
  - Ordem do envio: índice com `pronto: false`, as partes e `pronto: true` por último. Interrompido na parte 3 de 5, `acertar` de novo grava só as que faltam.
  - **Foco 2:** aparelho B abre com `pronto: false` → fase `chegando`, nenhuma parte aceita com sha diferente, e a fila traz as revisões. Com `pronto: true`, baixa o texto primeiro e depois as imagens.
  - `poupar()` verdadeiro → baixa só o texto; `buscar` traz a parte pedida.
  - Sem internet → fase `parado`, sem erro na tela; `voltou` retoma.
  - Removido em A → B apaga o pacote local, e o banco segue os registros.
  - Remover sem internet → `Sem internet. O baralho não foi removido.`, e nada muda.
  - `prepararSaida` com o envio pela metade → `false`, e a saída avisa: `O baralho ainda está indo para a sua conta: 23 de 57 partes.`
  - `parar` (outra aba, fechar) interrompe entre uma parte e outra.
  - `escolher`: seletor antes de qualquer `await`; arquivo acima de 200 MB recusado sem ler; desistiu → `null`. O espaço usado vem do servidor: sem internet, `Conecte-se à internet para importar um baralho.`
- [x] Rode, implemente, rode. `acertar` roda quando o app aparece, depois de importar e em `voltou`.
- [x] `pnpm test` e `pnpm typecheck`. Commit `Baralho: envio, chegada no outro aparelho e ponte`.

### Tarefa 11: Telas de importar e de assuntos

**Arquivos:** criar em `apps/desktop/src/renderer/src/componentes/baralho/`: `importar.tsx`, `assuntos.tsx`, `lista-de-baralhos.tsx`; alterar `telas/Cards.tsx`.

**Consome:** `window.pf.baralhoAnki`, canais da tarefa 8. **Prévia:** seções de importar, assuntos e "Não há espaço".

- [ ] Na coluna da direita de Cards, o cartão **Baralhos do Anki** aparece só com `recursos().baralhoAnki`, para toda conta. Tem o botão Importar baralho e, por baralho: cards, vistos, situação (`Na sua conta`, `Enviando 23 de 57`, `Chegando de outro aparelho`, `Esperando a internet`), Assuntos e Remover. Mostra também `51 de 60 MB usados`.
- [ ] Importar em três passos: Conferir a leitura, Conferir os assuntos, Importar. Assuntos sem matéria pedem a matéria antes; depois vêm "Sem par" e "Em dúvida"; os bons ficam recolhidos por matéria. As matérias extras aparecem na escolha.
- [ ] Textos fixos: `Importe só material que você pode usar. Ele fica na sua conta e ninguém mais vê.` · `Este baralho já foi importado. O texto será atualizado e o seu progresso continua.` · `Não há espaço para este baralho` com `Remova um baralho que libere pelo menos 10 MB e tente de novo.` · ao remover: `Os cards deste baralho e as respostas deles serão apagados, na conta e neste aparelho. O tempo de estudo fica.`
- [ ] A tela Assuntos, aberta depois, muda a ligação e tem **Liberar** nos que ainda não foram estudados.
- [ ] Baralho no banco sem pacote: `O baralho não está nesta conta. Importe o arquivo de novo: o seu progresso continua.`
- [ ] `pnpm typecheck` e conferência no navegador (`pnpm dev:web`) com o `.apkg` inventado: claro e escuro, amarelo e azul, 1280 e 375 px, só com o teclado. Commit `Telas: importar baralho e ligar os assuntos`.

### Tarefa 12: Revisão e lista de cards

**Arquivos:** criar `componentes/baralho/texto-rico.tsx`, `imagem.tsx`, `tirar-da-fila.tsx`, `corrigir.tsx`; alterar `telas/Arena.tsx` e `telas/Cards.tsx`.

- [ ] `<TextoRico rico baralhoId />` monta elementos React a partir de `Rico`, sem `dangerouslySetInnerHTML`. Destaque pelo token do tema; link com `target="_blank" rel="noopener noreferrer"`. A imagem ocupa a largura do card e amplia no toque; ausente, `Imagem não veio no baralho`; sem internet, `A imagem ainda não chegou a este aparelho.`
- [ ] Múltipla escolha: enunciado como veio e botões das `letras`, com as mesmas etapas de Certo/Errado. **Teclado:** A a E respondem só em múltipla escolha; em Certo/Errado, C e E continuam. O resultado diz `Gabarito: B` em texto, não só por cor.
- [ ] **Tirar da fila** no card e no menu da lista: Suspenso, Errado, Desatualizado e a anotação opcional (500 caracteres). O card sai na hora e entra o seguinte, com o cronômetro do card zerado.
- [ ] **Corrigir** usa `paraEditar`; diz `As linhas [imagem] marcam onde as imagens ficam.` e, em Errado ou Desatualizado, oferece Devolver à fila ao salvar.
- [ ] Sem card e com baralho: `Nenhum assunto do baralho foi estudado ainda. Registre um estudo com assunto ou libere um assunto em Cards.` (EX-225).
- [ ] A lista ganha o filtro **Fora da fila**, com motivo e anotação, e a sigla `M/E`. O contador `x de 20` lê `novosPorDia`.
- [ ] Conferência como na tarefa 11, com os três tipos, imagem alta, imagem ausente e vídeo. Confira que a revisão de card próprio não mudou. Commit `Arena: card do baralho, múltipla escolha e Tirar da fila`.

### Tarefa 13: Aba Estatística e ajustes da Arena

**Arquivos:** criar `telas/arena/Estatistica.tsx`; alterar `telas/Arena.tsx`, `telas/Configuracoes.tsx`, `packages/servicos/src/tratadores.ts` (`novosPorDia: z.number().int().min(0).max(100)`, `arenaMinDia: z.number().int().min(5).max(120)`), `packages/servicos/test/tratadores.test.ts`, `packages/database/test/planejamento.test.ts`.

- [ ] Abas **Revisão do dia · Cards · Estatística**. A aba segue a prévia: período 7 dias, 30 dias ou Tudo; Respostas, **Acerto nos cards**, Com dúvida, Tempo; cards no baralho, vistos, firmes e fora da fila; próximos 7 dias; matérias que abrem em assuntos; linha separada de pergunta e resposta. Leia a skill `dataviz` antes das barras dos 7 dias.
- [ ] Menos de 10 respostas: `poucas respostas`. Aviso: `A Arena tem tomado 22 min por dia, e o plano reserva 15.`, com `Ajustar minutos` e `Ajustar novos por dia`.
- [ ] **Testes que falham:** `novosPorDia` 0 e 100 passam, 101 e 1,5 não; `arenaMinDia` 5 e 120 passam, 4 não. De 15 para 30 minutos, a capacidade de amanhã no plano cai 15 minutos, e blocos concluídos e os de hoje ficam iguais.
- [ ] Configurações ganha o cartão **Arena**, com **Cards novos por dia** (zero é válido: só revisões) e **Minutos por dia**. Embaixo dos minutos: `Este tempo sai do que sobra para o plano, a partir de amanhã.`
- [ ] Nenhum número daqui aparece em Desempenho, Panorama ou Briefing. Conferência como na tarefa 11. Commit `Arena: estatística própria, novos e minutos por dia`.

### Tarefa 14: Documentos, fumaças e conferência final

**Arquivos:** `SPEC.md` (6.36 nova; 4.6, 6.9, 6.28, 6.29, 6.35 e 7), `docs/decisoes.md`, `apps/desktop/src/renderer/src/ajuda/artigos.ts`, `apps/web/novidades.json`, `apps/web/scripts/fumaca-web.mjs` e `fumaca-toque.mjs`, texto de privacidade do site.

- [ ] SPEC 6.36 com as regras 1 a 19 e os EX-221 a 238. Em `decisoes.md`: cota, teto de 60 MB, `fzstd`, WAL e `unicase`, migração que só acrescenta, card gravado na resposta.
- [ ] Ajuda: artigo "Trazer o seu baralho do Anki", com o jeito de exportar no Anki e o que cada motivo de Tirar da fila faz. Privacidade: o baralho fica na conta, ninguém mais lê, e sai em Apagar meus dados. Novidades: 1.12.0.
- [ ] Parte `baralho` nas duas fumaças (`definirPartes`: `baralho: ['estudo']`), com o `.apkg` inventado gerado no script: importar; registrar estudo; responder os três tipos; tirar da fila; ver a estatística; recarregar sem internet e revisar com imagem; entrar no segundo aparelho e ver a imagem; excluir os dados e conferir que as vagas sumiram.
- [ ] `git log -p origin/main..HEAD --stat` e uma busca por `.apkg`, `.anki2` e imagens novas: nada do baralho real no ramo.
- [ ] Revisão do ramo inteiro com Opus, a partir do "Foco da revisão". Corrija e rode `pnpm test`, `pnpm typecheck`, `pnpm regras:web` e, uma de cada vez, as duas fumaças completas.
- [ ] **Com o usuário**, em `pnpm dev:web`: importar o arquivo real, comparar os totais com a seção 3 do desenho e sortear 30 cards dos três tipos, com imagem, ao lado do Anki. Qualquer diferença de gabarito volta para a tarefa 2.
- [ ] Commit `Baralho do Anki: SPEC, Ajuda, novidades e fumaças`. **Pare aqui.** Publicar é a pedido: primeiro o usuário publica as regras do Firestore, depois o site.

## Fica de fora

Tocar vídeo ou som dentro do app, imagem com partes tapadas, formato antigo do Anki, trazer o progresso do Anki, dividir baralho entre contas e a versão do Windows.

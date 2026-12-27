# Subir edital: plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans e siga tarefa a tarefa. Os passos usam `- [ ]`.

**Situação:** aprovado pelo usuário em 2026-12-27, para execução por uma sessão só (superpowers:executing-plans), com revisor novo no fim. O desenho, a prévia e os 9 ajustes do teste de leitura foram aprovados em 2026-12-27.

**Objetivo:** a pessoa sobe o PDF de um edital, confere o que a IA encontrou e o app cria um concurso só dela, com o planejamento de sempre.

**Arquitetura:** o concurso da pessoa é um banco como os outros, em uma de cinco vagas (`meu-1` a `meu-5`); o edital dele mora no próprio banco, numa tabela de uma linha. Vaga excluída é um banco sem essa linha, que sobe para a nuvem como mudança comum. A leitura roda na página: texto do PDF num worker, dois pedidos ao Gemini pelo Firebase AI Logic e conferência por funções puras do `core-engine`.

**Tecnologia:** TypeScript, Vitest, Drizzle + SQLite, Zod, React + Tailwind v4, Playwright. Já no projeto: `firebase` 13.5.1 (`firebase/ai`, `firebase/app-check`) e `unpdf` 3.1.0, hoje só no desktop, que passa a ser dependência também de `apps/web`, na mesma versão.

**Desenho:** `docs/superpowers/specs/2026-12-27-subir-edital-design.md`. **Prévia aprovada:** `docs/design/previas/subir-edital/index.html`. Leia os dois antes de começar.

## Restrições gerais

- Trabalhe no ramo da sessão que executa, tirado de `claude/adoring-napier-465794`. Antes da Tarefa 1, junte `origin/main` nele e rode `pnpm install`, `pnpm test` e `pnpm typecheck`. Commit sempre pelo caminho.
- Só a versão web. Não mexer em `apps/desktop/src/main`, `src/preload` nem `apps/desktop/novidades.json`. O que é novo em `Recursos` e `ApiPf` é **opcional**.
- **Os quatro concursos do app não mudam:** nem `data/perfis/`, nem a ordem, nem os cartões da página inicial, nem os textos deles.
- Sem mudança em `apps/web/firestore.rules`.
- Repositório público: nenhuma chave, PDF ou dado pessoal. O edital dos testes é inventado.
- A IA só copia. Número calculado pelo app aparece sempre como "o plano usa N".
- Limites: 5 concursos da pessoa, 300 páginas, 14 MB no PDF digitalizado, 40 matérias, 300 assuntos por matéria, 600 letras por assunto.
- Modelo: `gemini-3.5-flash-lite`, com o nome num só lugar. Se aparecer *Blaze* ou pedido de cartão, parar e avisar o usuário.
- `core-engine` sem I/O. Teste primeiro. EX-185 a EX-205 têm o mesmo nome no `it`.
- Interface em português do Brasil, cores só por tokens, dois temas, contraste mínimo 4,5:1, alvo de toque de 44 px. Celular só por `celular:`, `toque:` ou `useFormato()`.
- Publicar, abrir PR e dar push só a pedido do usuário.

## Decisões deste plano

O desenho deixou estes pontos abertos:

- **Total que dá para somar.** Prova sem total, mas com todos os blocos ou todas as matérias informados: o total é a soma. Só sem isso vale "prova sem total".
- **Duração da prova.** A leitura não a traz. O edital da pessoa guarda `duracaoMin: 0`, e a página Concurso não mostra duração.
- **Rascunho e saída da conta.** O rascunho fica com os dados da conta neste navegador; "Sair" e "Apagar meus dados" o levam junto.
- **Reabrir com PDF.** O arquivo só existe enquanto a página está aberta. Depois de recarregar, "Abrir o PDF na página" e o segundo pedido de um PDF digitalizado pedem o arquivo de novo.
- **Resposta cortada.** O desenho diz pedir só o que falta. Um JSON cortado não diz com segurança o que falta: o app repete o pedido inteiro, uma vez, como no teste, e a repescagem cobre matéria vazia.
- **Vaga reaproveitada.** "Voltar à cópia guardada", num concurso criado em vaga que já foi usada, pode trazer o concurso antigo. A troca é reversível, e a janela diz o nome do que vai voltar.

## Armadilhas do código atual

- **`EDITAIS[id]!` e `PERFIS.find(...)!` aparecem em `sessao.ts`, `perfis-web.ts`, `servicos/perfis.ts` e `catalogo.ts`.** Para `meu-N` dão `undefined`. Edital e perfil do concurso aberto passam a vir de `g.ativo()`.
- **`prepararBanco` migra e semeia juntos.** O edital da pessoa só pode ser lido depois de migrar.
- **`semear` roda a cada abertura e nunca apaga matéria.** Tirar matéria do edital da pessoa exige apagá-la, com os cards pendentes, na mesma transação.
- **`criarBanco` copia nome, foto e preferências do último banco de `criados`.** Uma vaga excluída ali apagaria o nome e a foto da pessoa.
- **`medidas` abre todos os bancos, inclusive os que não têm a migração nova.** Perguntar pela tabela nova num banco antigo lança erro.
- **`w = itensEstimados / itensProva`** (`motor.ts`): `itensProva` 0 divide por zero.
- **`recomecarConcurso` cria o banco a partir do edital embutido.** Concurso da pessoa que não abre não tem edital para recomeçar.
- **`CONCURSOS` (`textos-da-nuvem.ts`) é a lista que "Apagar meus dados" percorre.** Vaga fora dela deixa partes na nuvem.
- **`b.transacao` não aninha.**
- **O armazém só grava pela aba que tem a vez.** O rascunho passa pelo Worker, não por outra instância na página.
- **A política da página não tem `unsafe-eval`.** Confira o `unpdf` no pacote publicado, não só no Vite.
- **`GraficoSemanal` só conhece os blocos I, II e III.**

## Foco da revisão

Situações que os exemplos do desenho não cobrem, da mais provável à menos provável. Cada uma tem teste na tarefa indicada.

1. Excluir um concurso e criar outro depois: nome, foto e preferências continuam (Tarefa 4).
2. Cair a internet ou fechar a aba no meio da leitura: o rascunho volta no passo em que estava, sem gastar outro pedido (Tarefa 6).
3. Edital com o mesmo nome de matéria em dois blocos, ou o mesmo assunto em duas matérias: nada se mistura nem some (Tarefas 1 e 2).
4. Corrigir o edital com planejamento em andamento: o plano, os cards e o cronômetro continuam (Tarefa 3).
5. Clicar duas vezes em "Criar concurso": um concurso só (Tarefa 4).

## Arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/edital-da-pessoa.ts` (novo) | tipos, contas, pendências, montagem do concurso |
| `packages/core-engine/src/leitura.ts` (novo) | corte no cargo, conferência, sobras, repescagem |
| `packages/database/src/concurso-da-pessoa.ts` (novo) | guardar, ler, corrigir, o que está preso |
| `packages/database/src/{schema,seed,preparar,repositorios,paineis,web,index}.ts` | tabela, prova incompleta |
| `packages/servicos/src/{canais,perfis,catalogo}.ts` | recurso, tipos da ponte, edital por parâmetro |
| `apps/web/src/worker/{vagas,perfis-web,sessao,nuvem-local,index}.ts` | vagas, criar, corrigir, excluir, rascunho |
| `apps/web/src/edital/` (novo) | `pdf.worker.ts`, `pedidos.ts`, `leitor.ts`, `gemini.ts`, `gravado.ts`, `api.ts` |
| `apps/desktop/src/renderer/src/componentes/edital-da-pessoa/` (novo) | passos e conferência |
| `apps/desktop/src/renderer/src/telas/OutroConcurso.tsx` (novo) | a tela que junta os passos |

---

### Tarefa 1: Contas do edital da pessoa

**Arquivos:** criar `packages/core-engine/src/edital-da-pessoa.ts` e `test/edital-da-pessoa.test.ts`; mudar `index.ts`.

**Entrega:**
```ts
export const LIMITES_EDITAL = { concursos: 5, materias: 40, assuntos: 300, assunto: 600, nome: 80, paginas: 300, pdfMb: 14 } as const
export type Situacao = 'confere' | 'conferir' | 'pessoa'          // 'pessoa': confirmado ou digitado por ela
export type Numero = { valor: number | null; pagina: number | null; situacao: Situacao }
export type AssuntoDaPessoa = { id: string; titulo: string; pagina: number | null; leiSeca: boolean; situacao: Situacao; motivo?: 'nao-achei' | 'cortado' }
export type Sobra = { texto: string; pagina: number; ignorada: boolean }
export type MateriaDaPessoa = { id: string; nome: string; questoes: Numero; situacao: Situacao; assuntos: AssuntoDaPessoa[]; sobras: Sobra[] }
export type BlocoDaPessoa = { id: string; nome: string; questoes: Numero; materias: MateriaDaPessoa[] }   // id: 'I', 'II'…
export type EditalDaPessoa = {
  cargo: string; instituicao: string; banca: string | null; formato: 'ce' | 'me' | null
  total: Numero; pesos: { pagina: number; trecho: string } | null; blocos: BlocoDaPessoa[]
  /** próximo número de código; nunca volta */ proximo: number
}
export function contasDoEdital(e: EditalDaPessoa): {
  total: number | null; porBloco: boolean
  itensDoBloco: Record<string, number>; plano: Record<string, number>   // por id de bloco e de matéria
  problemas: string[]                                                    // somas que não fecham
}
/** O que impede criar: somas, limites, formato, matéria sem assunto, itens para conferir, sobras sem decisão. */
export function pendencias(e: EditalDaPessoa): { quantos: number; textos: string[] }
export function novoId(e: EditalDaPessoa, tipo: 'm' | 'a'): { id: string; proximo: number }   // 'm1', 'a2'…
export type ConcursoMontado = {
  perfil: { instituicao: string; sigla: string; cargo: string; cargoCompleto: string; banca: string | null; formato: 'ce' | 'me'; blocos: Record<string, string>; notaDoEdital: string; notaDoPeso: string }
  edital: Omit<EditalDoConcurso, 'topicos'> & { versao: string; topicos: { id: string; disciplina: string; titulo: string; leiSeca: boolean }[]; prova: { total: boolean; porBloco: boolean } }
}
export function montarConcurso(e: EditalDaPessoa, versao: string): ConcursoMontado
```

- [ ] **Passo 1: testes que falham.** `prova(total, blocos)` é um ajudante do teste que monta `EditalDaPessoa` a partir de números (`null` = não informado).

```ts
it('EX-185', () => { const c = contas(prova(100, [[null, [40, 30, null]]])); expect(c.plano.m3).toBe(30); expect(c.problemas).toEqual([]) })
it('EX-186', () => expect(Object.values(contas(prova(60, [[60, Array(8).fill(null)]])).plano)).toEqual([8, 8, 8, 8, 7, 7, 7, 7]))
it('EX-187', () => expect(contas(prova(100, [[null, [40, 30, 35]]])).problemas).toEqual(['As matérias somam 105 questões, e a prova tem 100.']))
it('EX-188', () => { const c = contas(prova(80, [[null, [null, null, null, null]]])); expect(Object.values(c.plano)).toEqual([20, 20, 20, 20]); expect(c.porBloco).toBe(true) })
it('EX-189', () => { const c = contas(prova(120, [[null, [null, null]], [null, [null, null]]])); expect(Object.values(c.plano)).toEqual([30, 30, 30, 30]); expect(c.porBloco).toBe(false) })
it('EX-190', () => {
  const e = prova(null, [[null, Array(5).fill(null)]])
  expect(contas(e)).toMatchObject({ total: null, porBloco: false })
  const { edital } = montarConcurso(e, 'v1')
  expect(edital.itensProva).toBe(5)                                   // 1 cada: peso 0,2, sem dividir por zero
  expect(edital.prova).toEqual({ total: false, porBloco: false })
})
```
Mais: matéria sem número quando não resta questão; todas informadas somando menos que o bloco; blocos com soma diferente da prova; total vindo da soma dos blocos e da soma das matérias; mesma matéria em dois blocos, com ids e contas separados; `pendencias` libera só com `quantos: 0`; formato `null` pede a escolha; `novoId` depois de tirar um assunto não repete código.

- [ ] **Passo 2:** `pnpm --filter @pf/core-engine test edital-da-pessoa` → falha por função inexistente.
- [ ] **Passo 3: implementar.** Resto do bloco dividido por igual, a sobra para as primeiras, na ordem do edital. Bloco único sem número usa o total da prova. Blocos sem total: o resto da prova (total menos blocos e matérias informados) é dividido entre as matérias sem número dos blocos sem total; `itensDoBloco` é a soma do plano. `sigla` é a instituição. `notaDoPeso`: "Questões não informadas no edital foram divididas por igual para montar o plano.", só quando houve divisão; senão, "Questões de cada matéria conforme o edital."
- [ ] **Passo 4:** `pnpm --filter @pf/core-engine test` → tudo passa.
- [ ] **Passo 5: commit** `Subir edital: contas da prova`.

---

### Tarefa 2: Conferência da leitura

**Arquivos:** criar `packages/core-engine/src/leitura.ts` e `test/leitura.test.ts`; mudar `index.ts`.

**Usa:** os tipos da Tarefa 1. **Entrega:**
```ts
export type NumeroLido = { valor: number; pagina: number; trecho: string } | null
export type AssuntoLido = { numero: string; grupo: string; titulo: string; pagina: number }
export type MateriaLida = { nome: string; pagina: number; questoes: NumeroLido; assuntos: AssuntoLido[] }
export type CargoLido = { nome: string; paginasDoQuadroDeProvas: number[]; paginasDoConteudo: number[]; tituloDoConteudo: string; tituloSeguinte: string }
export type LeituraDosCargos = { instituicao: string; banca: string; cargos: CargoLido[] }
export type LeituraDoEdital = { totalDeQuestoes: NumeroLido; formato: string; pesosDiferentes: { pagina: number; trecho: string } | null; blocos: { nome: string; questoes: NumeroLido; materias: MateriaLida[] }[] }
export type Pagina = { numero: number; texto: string }
export function semRepetidas(paginas: string[]): string[]                       // tira linhas que estão em mais da metade das páginas
export function paginasDoCargo(paginas: string[], c: CargoLido): Pagina[]       // quadro e conteúdo ±1, com o corte
export function conferirLeitura(l: LeituraDoEdital, q: { cargo: string; instituicao: string; banca: string; paginas: Pagina[]; digitalizado: boolean }): EditalDaPessoa
export function paraRepescar(e: EditalDaPessoa): string[]                       // ids das matérias sem assunto ou com 5 sobras ou mais
export function juntarRepescagem(antes: EditalDaPessoa, depois: EditalDaPessoa, ids: string[]): EditalDaPessoa
export function citaNorma(titulo: string): boolean                              // lei seca
```

- [ ] **Passo 1: testes que falham**, um por exemplo, com páginas curtas escritas no teste: EX-191 (`'confere'` e título `Agentes públicos: conceito`), EX-192, EX-193, EX-194, EX-201 (`motivo: 'cortado'` e sobra com "menor potencial ofensivo"), EX-202 (um assunto), EX-203 (`paraRepescar` devolve a matéria; vazia de novo, `situacao: 'conferir'`), EX-204, EX-205. Mais:

```ts
it('página que é do quadro e do conteúdo vai inteira', …)            // o corte não pode levar o quadro
it('título do cargo que não está no texto: nada é cortado', …)
it('assunto curto não cobre outro lugar igual', …)                   // "Crase" duas vezes, uma no título e outra sobrando
it('o mesmo assunto em duas matérias fica nas duas', …)
it('trecho numerado de 4 letras sobra; sem número, só a partir de 20', …)   // "7.4 Dolo" sobra, "Dolo" não
it('item-pai com lista própria continua', …)                          // "Atos: conceito; requisitos" com filhos
it('juntarRepescagem fica com a versão que deixa menos sobra', …)
it('digitalizado: toda matéria fica para conferir', …)
it('citaNorma', () => { expect(citaNorma('Lei nº 8.112/1990')).toBe(true); expect(citaNorma('Constituição Federal: art. 5º')).toBe(true); expect(citaNorma('Leis de Newton')).toBe(false) })
```

- [ ] **Passo 2:** `pnpm --filter @pf/core-engine test leitura` → falha.
- [ ] **Passo 3: implementar.** O algoritmo já foi provado em `.spike/leitura/comparar.mjs` e `ler.mjs` (pasta fora do git; se não existir, valem as regras abaixo):
  - **Comparar:** sem acento, minúsculas, só letras e números, com as páginas anterior, informada e seguinte emendadas. O grupo pode estar uma página antes.
  - **Cortado:** achado o título, a letra logo depois dele no texto corrido, sem `.`, `;` nem `:` no fim do título, marca `cortado`.
  - **Item-pai:** o número do filho começa com o do pai mais ponto, ou o grupo do filho é igual ao título do pai. Sai, salvo com `;` ou texto depois de `:`.
  - **Trecho da matéria:** do nome dela, até 400 letras antes do primeiro assunto, até o começo da próxima; na última, até o fim do último assunto achado.
  - **Sobras:** cada assunto cobre a primeira ocorrência depois do anterior, a no máximo 4.000 letras; se não houver, a primeira ainda livre no trecho. O grupo cobre uma vez, ao mudar. Número de página ("3 de 60") não conta.
  - **Número:** o trecho está na página, e o valor aparece nele como número inteiro, não como parte de outro.
- [ ] **Passo 4:** `pnpm --filter @pf/core-engine test` → tudo passa.
- [ ] **Passo 5: commit** `Subir edital: conferência com o texto do PDF`.

---

### Tarefa 3: O edital dentro do banco

**Arquivos:** criar `packages/database/src/concurso-da-pessoa.ts` e `test/concurso-da-pessoa.test.ts`; mudar `schema.ts`, `seed.ts`, `preparar.ts`, `repositorios.ts`, `paineis.ts`, `extras.ts` (exportar `temRegistro`, `apagar`, `tirarDoPlano`), `index.ts`, `web.ts`; migração gerada.

**Entrega:**
```ts
// schema.ts: concurso_da_pessoa (id = 1, dados_json, criado_em, atualizado_em)
// seed.ts: Edital ganha prova?: { total: boolean; porBloco: boolean }; CONFIG_PADRAO.prova = { total: true, porBloco: true }, regravado a cada semear
export type Guardado = { edital: EditalDaPessoa; criadoEm: string; atualizadoEm: string }
/** null: vaga vazia, banco de concurso do app ou banco sem a migração. Nunca lança. */
export function lerConcursoDaPessoa(raw: SqliteBruto): Guardado | null
export function guardarConcursoDaPessoa(b: Banco, e: EditalDaPessoa, agora: string): Promise<void>
/** id da matéria ou do assunto → por que não pode sair */
export function presosAoEstudo(b: Banco): Promise<Record<string, string>>
export function corrigirConcursoDaPessoa(b: Banco, e: EditalDaPessoa, agora: string): Promise<void>
export function resumoDaExclusao(b: Banco): Promise<{ nome: string; minutos: number; questoes: number; erros: number; cards: number; bizus: number; simulados: number; agendaLigada: boolean }>
```
`projecaoRecente` ganha `falta: 'total' | 'blocos' | null`; com `falta`, `completa` é `false`. `PainelBenchmark` e `ResumoBriefing` a repassam.

- [ ] **Passo 1: testes que falham.**
  - **EX-196**: assunto com 2h; renomear mantém as 2h no mesmo id; tirá-lo é recusado com "Este assunto já tem registro. Você pode renomear."
  - Tirar matéria com estudo é recusado; sem estudo, ela sai com assuntos e cards pendentes, e sai do planejamento em uso. A única do planejamento é recusada.
  - Corrigir com planejamento ativo: mesmos cards, mesmo planejamento, mesmo nível em cada matéria (Foco 4).
  - Tentar gravar com `pendencias` maior que zero, ou com `proximo` menor que o guardado, é recusado.
  - EX-189 e EX-190 no banco: `projecaoRecente` devolve `falta`; `lancarSimulado` com blocos sem total confere só o total da prova; sem total, recusa com "O edital não informa o total de questões. Informe em Corrigir edital."; `salvarNotaCorte` sem total recusa com a mesma frase. Informar o total em `corrigir` faz tudo voltar.
  - **EX-199**: `acrescentarExtras` com nome que está no edital da pessoa é recusado.
  - `lerConcursoDaPessoa` num banco sem a tabela → `null`.
- [ ] **Passo 2:** `pnpm --filter @pf/database test concurso-da-pessoa` → falha.
- [ ] **Passo 3:** tabela em `schema.ts` e `pnpm --filter @pf/database migracao:gerar`. Confira que o `.sql` só cria a tabela.
- [ ] **Passo 4: implementar.** `corrigir` numa transação: compara com o guardado, recusa o que está preso, apaga o que saiu, grava e semeia com `montarConcurso`. Em `calcularSimulado`, os blocos sem total entram com `itens: null`, que não excede.
- [ ] **Passo 5:** `pnpm --filter @pf/database test` e `pnpm --filter @pf/core-engine test` → tudo passa, sem mudar os testes dos quatro concursos.
- [ ] **Passo 6: commit** `Subir edital: o concurso da pessoa no banco`.

---

### Tarefa 4: Vagas, criar, corrigir e excluir na sessão

**Arquivos:** criar `apps/web/src/worker/vagas.ts` e `apps/web/test/concurso-da-pessoa.test.ts`; mudar `perfis-web.ts`, `sessao.ts`, `worker/index.ts`, `ponte.ts`, `packages/servicos/src/{canais,perfis,catalogo,tratadores}.ts`.

**Usa:** Tarefas 1 a 3. **Entrega:**
```ts
// vagas.ts, sem trazer os editais: a página também a importa
export const VAGAS = ['meu-1', 'meu-2', 'meu-3', 'meu-4', 'meu-5'] as const
export const ehVaga = (id: string): boolean
// perfis-web.ts
type GerenciadorWeb = /* o de hoje */ & {
  ativo(): { id: string; banco: BancoWeb; edital: Edital; perfil: Perfil }
  /** perfis das vagas ocupadas, na ordem de criação */
  daPessoa(): Promise<Perfil[]>
  /** `evitar`: vagas ocupadas na nuvem e ausentes aqui. Devolve a vaga; não troca o concurso aberto. */
  criar(e: EditalDaPessoa, evitar: string[]): Promise<string>
  /** só o aberto: põe a vaga vazia no lugar e abre o usado antes dele */
  excluir(): Promise<void>
}
// canais.ts
Recursos.outroConcurso?: boolean
INTERNOS.{ proprioCriar, proprioLer, proprioCorrigir, proprioExclusao, proprioExcluir, rascunhoLer, rascunhoGravar }
PerfilVisao ganha daPessoa?: boolean
/** `paginas`: todas até a leitura do cargo; depois, só as usadas, já sem cabeçalho e rodapé */
export type Rascunho = { arquivo: string; paginas: Pagina[]; digitalizado: boolean; cargos: LeituraDosCargos | null; cargo: string | null; edital: EditalDaPessoa | null }
```

- [ ] **Passo 1: testes que falham**, no estilo de `sessao.test.ts`:
  - **EX-200**: `perfisLer` com e sem concurso da pessoa traz os quatro primeiro, iguais e na mesma ordem; `instituicoes` não muda; os bytes dos quatro bancos e do registro deles não mudam ao criar e excluir.
  - Criar cai em `meu-1`, depois em `meu-2`; pula o que está em `evitar`; reaproveita a vaga excluída; o sexto é recusado com "Você já tem 5 concursos seus, o limite por conta."
  - `proprioCriar` exige um rascunho guardado e o apaga na mesma vez da fila. Dois pedidos seguidos criam um concurso só; o segundo é recusado com "Este edital já virou concurso." (Foco 5).
  - Trocar para o criado abre com as matérias dele, `onboardingConcluido: false` e nome, foto e tema da pessoa.
  - Excluir e criar de novo: nome, foto e tema continuam (Foco 1).
  - Excluir abre o usado antes; sem outro, o `PERFIL_PADRAO`. `ultimo` apontando para vaga vazia abre o usado antes.
  - Depois de excluir, `medidas` não soma as horas dele; divisas ganhas continuam.
  - Bizu, caderno de erros, agenda (`sigla`), catálogo de extras e página Concurso (sem duração) funcionam no concurso da pessoa; `INTERNOS.dossie` nele devolve `mudou: false`.
- [ ] **Passo 2:** `pnpm --filter @pf/web test concurso-da-pessoa` → falha.
- [ ] **Passo 3: implementar.** Em `prontoParaUso`, vaga migra, lê o edital e só então prepara; sem edital, lança `VagaVazia`, que `abrirInicial` trata. `criar` e `excluir` gravam com `sujo: true` e `mudancas + 1`, mantendo a `base` da vaga; `excluir` usa também `guardarAnterior: true` e tira a vaga de `criados`. O registro ganha `nomes?: Record<string, string>`, para a tela de dados estragados. `resumoDoConcurso`, `lerCatalogo` e `exigirForaDoEdital` recebem perfil e edital em vez do id. O rascunho fica em `<conta>/rascunho-edital`, validado com Zod ao ler; ilegível vira `null`.
- [ ] **Passo 4:** `pnpm --filter @pf/web test`, `pnpm --filter @pf/servicos test` e `pnpm typecheck` → tudo passa.
- [ ] **Passo 5: commit** `Subir edital: vagas dos concursos da pessoa`.

---

### Tarefa 5: Nuvem, dois aparelhos e apagar dados

**Arquivos:** mudar `apps/web/src/worker/nuvem-local.ts`, `src/nuvem/{sincronizador,app-aberto}.ts`, `src/telas/{textos-da-nuvem.ts,Nuvem.tsx,DadosEstragados.tsx}`, `src/main.tsx`; testes em `sessao-da-nuvem.test.ts`, `nuvem.test.ts`, `app-aberto.test.ts`, `textos-da-nuvem.test.ts` e `test-regras/registros-firebase.test.ts`.

**Entrega:** `CONCURSOS` inclui as cinco vagas; `Lado` ganha `nome: string | null` (`null` = concurso excluído); `comparar` devolve os nomes; `Sincronizador.naNuvem(): string[]`; `nomeDoConcurso(id, nomes?)`.

- [ ] **Passo 1: testes que falham.**
  - **EX-197**: dois aparelhos com a mesma conta; um exclui e envia; o outro baixa, não envia de volta, abre o usado antes, e a vaga aceita um novo nos dois.
  - Choque: os dois criam na mesma vaga sem internet → tela de escolha com os dois nomes; o não escolhido vira a cópia guardada.
  - Choque entre excluir num aparelho e estudar no outro → a tela diz "excluído" de um lado e o nome do outro.
  - Vaga na nuvem que não desceu para este aparelho não é usada ao criar.
  - **EX-198** (`pnpm regras:web`): apagar meus dados com `meu-1` na nuvem não deixa parte nenhuma, e as regras aceitam `meu-1-a-0`.
  - Dados estragados de um concurso da pessoa mostram o nome guardado e, no lugar de "Começar de novo", "Excluir este concurso".
- [ ] **Passo 2:** rodar os arquivos mudados → falham.
- [ ] **Passo 3: implementar.** Antes de criar, a página chama `sincronizador.conferir()`; se a resposta for `reabrir`, o app reabre e o rascunho continua.
- [ ] **Passo 4:** `pnpm --filter @pf/web test` e `pnpm regras:web` → passam, com `firestore.rules` sem mudança.
- [ ] **Passo 5: commit** `Subir edital: nuvem e exclusão entre aparelhos`.

---

### Tarefa 6: Ler o PDF e falar com o Gemini

**Arquivos:** criar `apps/web/src/edital/{pdf.worker,pedidos,leitor,gemini,gravado,api}.ts`, `apps/web/test/leitor.test.ts`, `apps/web/test-leitura/leitura.test.ts` e `apps/web/vitest.leitura.config.ts`; mudar `politica.ts` (e teste), `configuracao.ts`, `.env.exemplo`, `acesso/firebase.ts`, `acesso/nuvem.ts`, `ponte.ts`, `package.json`, `packages/servicos/src/canais.ts`.

**Usa:** Tarefas 2, 4 e 5. **Entrega:**
```ts
// canais.ts (Rascunho vem da Tarefa 4)
export type FalhaDaLeitura = 'sem-internet' | 'cota-do-dia' | 'ocupado' | 'incompleta' | 'nao-e-pdf' | 'com-senha' | 'grande' | 'sem-conteudo'
export type RespostaDaLeitura = { ok: true; valor: Rascunho } | { ok: false; falha: FalhaDaLeitura }
ApiPf.concursoDaPessoa?: {
  rascunho(): Promise<Rascunho | null>; guardarRascunho(r: Rascunho | null): Promise<void>
  escolherPdf(): Promise<RespostaDaLeitura | null>                       // null: cancelou
  lerCargos(r: Rascunho): Promise<RespostaDaLeitura>
  lerConteudo(r: Rascunho, cargo: string): Promise<RespostaDaLeitura>
  abrirPdf(pagina: number): boolean                                      // false: o arquivo não está mais na memória
  cancelar(): void
  criar(e: EditalDaPessoa): Promise<Resposta<{ id: string }>>
  ler(): Promise<Resposta<{ edital: EditalDaPessoa; presos: Record<string, string> }>>
  corrigir(e: EditalDaPessoa): Promise<Resposta<null>>
  exclusao(): Promise<Resposta<ResumoDaExclusao>>; excluir(): Promise<Resposta<null>>
}
// leitor.ts: sem Firebase
export type Motor = { pedir(p: { instrucao: string; esquema: object; texto?: string; pdf?: Uint8Array; sinal: AbortSignal }): Promise<{ texto: string; terminou: boolean }> }
export class ErroDoMotor extends Error { tipo: 'sem-internet' | 'cota-do-dia' | 'ocupado'; esperarMs?: number }
```

- [ ] **Passo 1: testes que falham**, com um `Motor` de mentira que conta os pedidos:
  - **EX-195**: resposta cortada duas vezes → `incompleta`, dois pedidos, rascunho no passo anterior.
  - Uma vez cortada e depois boa → segue. JSON fora do esquema conta como cortada (Zod).
  - EX-203: matéria vazia gera **um** pedido só com ela; boa → sem repescagem.
  - Cargo único pula a escolha. Nenhum cargo ou nenhuma página de conteúdo → `sem-conteudo`.
  - `ocupado` espera `esperarMs` (até 65 s) e tenta mais uma vez, só uma; `cota-do-dia` não tenta de novo.
  - Reabrir com rascunho que já tem `edital` não faz pedido nenhum (Foco 2).
  - Mais de 10% das páginas sem texto → `digitalizado`, e o pedido leva o PDF; acima de 14 MB → `grande`. Acima de 300 páginas → `grande`.
  - `politica`: produção libera só `firebasevertexai.googleapis.com`, `content-firebaseappcheck.googleapis.com`, `www.google.com/recaptcha/` e `www.gstatic.com/recaptcha/` além dos de hoje; o emulador não muda.
- [ ] **Passo 2:** `pnpm --filter @pf/web test leitor politica` → falha.
- [ ] **Passo 3: implementar.**
  - `pedidos.ts`: as duas instruções e os dois esquemas de `.spike/leitura/ler.mjs` (`P1`, `P2`, `E1`, `E2`), como estão, e a linha da repescagem: "Traga somente estas matérias, com todos os assuntos delas: …".
  - `gemini.ts`, carregado só ao abrir a tela: `getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true })`, resposta em partes, `responseMimeType: 'application/json'`, `maxOutputTokens: 65536`, `thinkingLevel` baixo, 90 s sem novidade cancela. 429 com cota por dia → `cota-do-dia`; outro 429 e 503 → `ocupado`. O App Check também só liga aqui.
  - `CHAVE_DO_RECAPTCHA` vem de `VITE_RECAPTCHA_ENTERPRISE`, **opcional**: sem ela, `recursos.outroConcurso` é `false` e nada aparece. É chave pública de site, mas fica em `.env.local` como as outras.
  - `gravado.ts`: respostas gravadas de um edital inventado, só no modo emulador, como `emulador.ts`.
  - O PDF é lido num worker próprio, que a tela pode encerrar.
- [ ] **Passo 4:** `pnpm --filter @pf/web test`, `pnpm typecheck` e `pnpm build:web` → passam; o pacote inicial não cresce com `firebase/ai` nem `unpdf`.
- [ ] **Passo 5: medir com os editais de verdade.** `pnpm --filter @pf/web leitura` lê `editais-teste/` com a chave de `.env.leitura` (ambos fora do git), pelo código do app, e compara com `data/perfis/*/edital.json`. É a primeira vez que os 9 ajustes rodam juntos. Três leituras de cada edital, uma de cada vez. **Passa** com o critério da seção 10 do desenho. Se não passar, pare e mostre os números ao usuário. Sem os arquivos, a medição se pula e avisa; ela não entra em `pnpm test`.
- [ ] **Passo 6: commit** `Subir edital: leitura do PDF com o Gemini`.

---

### Tarefa 7: Entrada, PDF e cargo

**Arquivos:** criar `telas/OutroConcurso.tsx`, `componentes/edital-da-pessoa/{passo-pdf,passo-cargo,textos}.tsx`; mudar `App.tsx`, `estado.tsx`, `perfil.tsx`, `telas/EscolhaConcurso.tsx`, `componentes/seletor-perfil.tsx`; testar em `apps/desktop/test/edital-da-pessoa-textos.test.ts`.

**Usa:** `ApiPf.concursoDaPessoa`. **Entrega:** `useEstado().outroConcurso: 'subir' | 'corrigir' | null` e `abrirOutroConcurso(modo)`; `App.tsx` mostra a tela antes do teste de `onboardingConcluido`. `Brasao` sem imagem para o id mostra o emblema neutro da prévia.

- [ ] **Passo 1: testes que falham** para `textos.tsx`: a frase de cada `FalhaDaLeitura` (cota: "A leitura de hoje acabou. Tente de novo amanhã. O que você já leu está guardado."), "p. 14", singular e plural de "itens para conferir".
- [ ] **Passo 2: implementar** conforme a prévia. Na página inicial, o único acréscimo é a linha abaixo dos quatro cartões; no seletor, "Seus concursos" e "Outro concurso" vêm depois dos quatro. Os 18 anos são confirmados uma vez por aparelho. Com rascunho guardado, a tela abre nele, com "Descartar" à vista. Durante a leitura, dá para cancelar, e o botão não aceita segundo clique.
- [ ] **Passo 3: conferir no navegador** com `pnpm dev:web`: dois temas, duas cores, computador e 375 px, só teclado, Voltar do navegador em cada passo.
- [ ] **Passo 4:** `pnpm test` e `pnpm typecheck` → passam. **Commit** `Subir edital: escolher o PDF e o cargo`.

---

### Tarefa 8: Conferir, criar, corrigir e excluir

**Arquivos:** criar `componentes/edital-da-pessoa/{conferir,materia,sobras,excluir}.tsx` e `edicao.ts` (sem React), `apps/desktop/test/edital-da-pessoa-edicao.test.ts`; mudar `telas/OutroConcurso.tsx`, `telas/Edital.tsx`.

**Entrega, em `edicao.ts`:** funções puras `(e: EditalDaPessoa, …) => EditalDaPessoa` para confirmar, corrigir, tirar e acrescentar assunto e matéria, mudar número, virar sobra em assunto, ignorar uma ou todas.

- [ ] **Passo 1: testes que falham:** corrigir marca `pessoa` e mantém o id; sobra vira assunto no lugar dela na ordem do edital; ignorar todos vale só na matéria; acrescentar matéria no limite de 40 é recusado; "não informado" volta ao apagar o número.
- [ ] **Passo 2: implementar** conforme a prévia. Cada mudança grava o rascunho. Se a leitura achou pesos diferentes, a tela mostra o trecho, a página e o aviso de que a nota projetada conta questões, não pontos. "Criar concurso" mostra o motivo enquanto estiver travado; ao criar, chama `criar`, que já apaga o rascunho, e usa `trocarPerfil(id)`, que já leva ao passo de níveis. "Corrigir edital" usa a mesma tela, com o que está preso sem "Tirar" e com o motivo escrito. "Excluir concurso" lista o que some, avisa das conquistas e da agenda, e pede confirmação; com a agenda ligada, o botão fica travado e diz para desligá-la antes.
- [ ] **Passo 3: conferir no navegador** como na Tarefa 7, com um edital de 8 matérias e 300 assuntos numa delas: a lista não trava ao digitar.
- [ ] **Passo 4:** `pnpm test` e `pnpm typecheck` → passam. **Commit** `Subir edital: conferir, criar, corrigir e excluir`.

---

### Tarefa 9: Telas com prova incompleta

**Arquivos:** mudar `telas/{Paineis,Simulados,Briefing,Edital,Concurso}.tsx`, `textos.ts`, `packages/core-engine/src/concurso.ts` e os testes deles.

- [ ] **Passo 1: testes que falham:** `faltaParaProjecao(perfil, falta, blocos)` devolve, nos quatro do app, o texto de hoje, letra por letra ("A projeção aparece quando os três blocos tiverem baterias ou simulados. Hoje ela usa só o que já foi lançado."); no da pessoa, "todos os blocos", "a prova" (bloco único), "O edital não informa as questões de cada bloco." ou "O edital não informa o total de questões."; `resumirConcurso` com `duracaoMin: 0` devolve `duracao: null`, e sem total devolve `prova: null`; `estilosDosBlocos(ids)` mantém as três cores e traços de I, II e III e dá traço próprio do quarto em diante.
- [ ] **Passo 2: implementar.** Na tela Edital do concurso da pessoa, questão calculada aparece como "o plano usa N", e o bloco sem total não mostra "itens". Sem total, Simulados e nota de corte ficam fechados, com o motivo e o atalho "Corrigir edital".
- [ ] **Passo 3: conferir** as cinco telas no navegador, com um concurso de cada tipo (completo, blocos sem total, sem total) e com a PF, que deve estar igual.
- [ ] **Passo 4:** `pnpm test` e `pnpm typecheck` → passam. **Commit** `Subir edital: telas com prova incompleta`.

---

### Tarefa 10: Fumaças, textos e passo a passo do Google

**Arquivos:** mudar `apps/web/scripts/{fumaca-web,fumaca-toque}.mjs`, `ajuda/artigos.ts`, `telas/{Privacidade.tsx,textos-da-privacidade.ts}`, `apps/web/novidades.json`, `SPEC.md`, `docs/{decisoes,roteiro-firebase}.md`.

- [ ] **Passo 1:** parte `edital` (depende de `comeco`) nas duas fumaças, com as respostas gravadas: subir, escolher cargo, conferir, corrigir, criar, níveis, planejar, registrar estudo, recarregar, corrigir edital, excluir; e ainda PDF digitalizado, cota esgotada e resposta cortada. No toque, em celular e tablet. A parte confere que os quatro cartões da página inicial são os mesmos.
- [ ] **Passo 2:** `$env:PARTES='edital'; pnpm --filter @pf/web fumaca` e o mesmo na `fumaca:toque` → passam.
- [ ] **Passo 3:** SPEC: nova seção 6.34 com as regras e EX-185 a EX-205, e as seções citadas no desenho. Privacidade: o edital vai para o Google, que pode usá-lo para melhorar produtos e mostrá-lo a revisores; o site é protegido por reCAPTCHA. Ajuda, novidades 1.9.0 e decisões.
- [ ] **Passo 4:** em `roteiro-firebase.md`, o passo a passo do usuário: AI Logic com Gemini Developer API; App Check com reCAPTCHA Enterprise; exigir login; 5 pedidos por minuto por pessoa; `VITE_RECAPTCHA_ENTERPRISE` em `.env.local`. Parar se aparecer *Blaze* ou cartão.
- [ ] **Passo 5: commit** `Subir edital: fumaças, Ajuda e SPEC`.

---

### Tarefa 11: Revisão final

- [ ] Revisão do ramo inteiro por um revisor novo, com o desenho, este plano e o Foco da revisão.
- [ ] `pnpm test`, `pnpm typecheck`, `pnpm regras:web` e, uma de cada vez, `fumaca` e `fumaca:toque` completas → tudo passa.
- [ ] **Com o usuário:** ele faz o passo a passo do Google. Num site de prova ou depois de publicar, a pedido dele, confere: o App Check só liga nesta tela; o reCAPTCHA funciona no app instalado no iPhone; o botão de abrir o PDF funciona no celular (se não, mostra só o número da página).
- [ ] O usuário cria um concurso com um edital de verdade, em computador e celular.

## Modelo por etapa

| Tarefas | Modelo | Esforço |
|---|---|---|
| 1 a 6: regras, banco, nuvem e leitura | Opus | alto |
| 7 a 9: telas | Sonnet | alto |
| 10: fumaças e textos | Haiku | médio |
| 11: revisão final | Opus | alto |

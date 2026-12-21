# Versão web, etapa 1 — O app no navegador — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Situação:** plano aprovado em 21/12/2026. O desenho foi aprovado no mesmo dia.

**Goal:** O DelogoCon abre e funciona no Chrome e no Edge, com as mesmas telas, regras e canais do app do Windows, e guarda os dados no navegador.

**Architecture:** `@pf/database` passa a aceitar qualquer SQLite síncrono, e ganha um segundo motor, o SQLite WASM. Os canais e o ciclo do motor saem de `apps/desktop/src/main` para `packages/servicos`, usado pelos dois apps. `apps/web` roda esses canais num Web Worker, com o banco na memória, e grava a cópia inteira no IndexedDB antes de responder à tela.

**Tech Stack:** TypeScript, `@sqlite.org/sqlite-wasm` 3.55.0-build1, Drizzle (`sqlite-proxy`), Vite, React, Tailwind v4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-app-no-navegador-design.md`. Leia também `CLAUDE.md` e SPEC 2, 4.1, 4.8, 6.9, 6.22 e 12.2.

## Global Constraints

- Branch `web-etapa-1-navegador`, já criada. Commit ao fim de cada tarefa; **sem push, merge nem `pnpm lancar`** sem pedido. O repositório é público.
- **A Tarefa 1 é a prova.** Se algum teste do banco falhar no WASM por limite do SQLite, e não do adaptador, pare e fale com o usuário.
- **As Tarefas 7 e 8 só começam com a prévia da Tarefa 2 aprovada** (SPEC 12.2).
- `core-engine` não muda, salvo o campo da Tarefa 9. Nenhuma regra ou canal com duas cópias.
- O app do Windows continua igual para quem usa: `contextIsolation`, `sandbox`, sem `nodeIntegration`, zod em toda entrada.
- Nenhuma tela pergunta "é web?": ela lê `window.pf.recursos`.
- Nada é publicado nesta etapa, então a incidência dos editais fica como está (desenho, 4.4).
- Nada é importado do app do Windows: os dados de lá são de teste.
- Português do Brasil, vírgula decimal, cores só por token, contraste ≥ 4,5:1 nos dois temas e nas duas cores.
- Chrome e Edge atuais. Safari, celular, login, nuvem, instalação e notificação do sistema ficam de fora.

## Review Focus

1. Armazenamento cheio ao registrar uma bateria: a tela mostra o erro, o banco volta ao último estado salvo, e tentar de novo não duplica o registro (Tarefa 4).
2. Aba fechada ou escondida com texto do Bizu ainda por gravar: o texto é gravado ao esconder a aba (Tarefa 7).
3. Duas abas, com a primeira congelada pelo navegador: "Usar aqui" funciona mesmo sem resposta dela, e a primeira nunca grava por cima depois (Tarefa 6).
4. Cópia salva estragada: a tela explica e oferece recomeçar só naquele concurso; os outros ficam intactos (Tarefas 4 e 6).
5. Aba aberta de um dia para o outro: ao voltar para ela, os prazos e o Briefing são recalculados na hora (Tarefa 5).

## Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `packages/database/src/sqlite.ts` (novo) | Interface mínima de SQLite |
| `packages/database/src/banco.ts` (novo) | `Banco`, `montarBanco`: Drizzle e fila de transações, sem `node:*` |
| `packages/database/src/conexao.ts` | Fica só com `abrirBanco(caminho)` do `node:sqlite` |
| `packages/database/src/sqlite-wasm.ts` (novo) | O mesmo contrato sobre o SQLite WASM |
| `packages/database/src/preparar.ts` (novo) | Migrar, semear, contar dias e copiar preferências; sai de `perfis.ts` |
| `packages/database/src/web.ts` (novo) | Entrada `@pf/database/web`, sem `node:*` |
| `packages/servicos/` (novo) | `canais`, `tratadores`, `motor`, `perfis`, `documentos`, `flashcards`, `pdf-html`, `pdf-fontes`, `concurso`, `motivos`, `pdf-nomes` |
| `apps/desktop/src/shared/*.ts` | Viram reexportação de `@pf/servicos/*`, para não mexer nos 49 imports |
| `apps/desktop/src/main/ipc.ts` | Liga os tratadores comuns ao `ipcMain` e acrescenta os 14 canais do Windows |
| `apps/web/` (novo) | `index.html`, `src/main.tsx`, `src/ponte.ts`, `src/arquivos.ts`, `src/imprimir.ts`, `src/telas/`, `src/worker/` |

---

### Tarefa 1: O banco no SQLite do navegador (a prova)

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `packages/database/src/sqlite.ts`, `src/banco.ts`, `src/sqlite-wasm.ts`, `vitest.config.ts`, `test/apoio/conexao-wasm.ts`, `test/sqlite-wasm.test.ts`, `test/backup.test.ts`
- Modify: `packages/database/src/conexao.ts`, `backup.ts`, `mentoria.ts`, `migrador.ts`, `perfis.ts` (só o tipo de `contarDias`), `ids.ts`, `index.ts`, `package.json`, `test/repositorios.test.ts`

**Interfaces:**
- Produces:
```ts
// sqlite.ts
export type Comando = {
  get(...p: unknown[]): unknown            // undefined quando não há linha
  all(...p: unknown[]): unknown[]
  run(...p: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint }
  setReturnArrays(sim: boolean): void
}
export type SqliteBruto = { prepare(sql: string): Comando; exec(sql: string): void; close(): void; readonly isOpen: boolean }
// banco.ts  (Banco.raw passa a ser SqliteBruto)
export type Banco = { raw: SqliteBruto; orm: Orm; transacao<T>(fn: () => Promise<T>): Promise<T>; foraDeTransacao<T>(fn: () => T): Promise<T>; fechar(): void }
export function montarBanco(raw: SqliteBruto): Banco
// sqlite-wasm.ts
export type MotorSqlite = Awaited<ReturnType<typeof carregarSqlite>>
export function carregarSqlite(): Promise<Sqlite3Static>
export type BancoWeb = Banco & { exportar(): Promise<Uint8Array>; totalDeMudancas(): number }
export class CopiaEstragada extends Error {}
export function abrirBancoWasm(motor: MotorSqlite, copia?: Uint8Array): BancoWeb
```

- [x] **Passo 1: separar o que é do Node.** `conexao.ts` reexporta `./banco`, para os 17 `import type { Banco } from './conexao'` ficarem como estão. `montarBanco` recebe o corpo atual de `abrirBanco` a partir do `drizzle(...)`. `foraDeTransacao` entra na mesma `fila` de `transacao`. Troque `DatabaseSync` por `SqliteBruto` em `mentoria.ts`, `migrador.ts` e `contarDias`; `backup.ts` só usa `prepare`, então também troca. `ids.ts` passa a usar `crypto.getRandomValues` global e `DataView`/hex manual, sem `Buffer`.
- [x] **Passo 2:** `pnpm --filter @pf/database test && pnpm typecheck`. Esperado: tudo passa, sem mudança de resultado.
- [x] **Passo 3: escrever `test/sqlite-wasm.test.ts`** (falha: módulo não existe):
```ts
const m = await carregarSqlite()
it('lê, grava e devolve undefined sem linha', () => {
  const { raw } = abrirBancoWasm(m)
  raw.exec('create table t (id integer primary key, n text, v real); insert into t values (1, null, 1.5)')
  expect(raw.prepare('select * from t').all()).toEqual([{ id: 1, n: null, v: 1.5 }])
  expect(raw.prepare('select * from t where id = ?').get(9)).toBeUndefined()
  expect(Number(raw.prepare('update t set n = ? where id = 1').run('a').changes)).toBe(1)
})
it('devolve linhas como listas só no comando que pediu', () => {
  const { raw } = abrirBancoWasm(m)
  const c = raw.prepare('select 1 as a, 2 as a'); c.setReturnArrays(true)
  expect(c.get()).toEqual([1, 2])
  expect(raw.prepare('select 1 as a').get()).toEqual({ a: 1 })
})
it('recusa undefined e booleano, como o node:sqlite', () => {
  const { raw } = abrirBancoWasm(m)
  expect(() => raw.prepare('select ?').get(undefined)).toThrow()
  expect(() => raw.prepare('select ?').get(true)).toThrow()
})
it('liga as chaves estrangeiras', () => expect(abrirBancoWasm(m).raw.prepare('pragma foreign_keys').get()).toEqual({ foreign_keys: 1 }))
it('exporta e reabre igual; a exportação espera a transação', async () => {
  const b = abrirBancoWasm(m); b.raw.exec('create table t (n)')
  let copia!: Promise<Uint8Array>
  await b.transacao(async () => { b.raw.exec('insert into t values (1)'); copia = b.exportar(); await Promise.resolve(); b.raw.exec('insert into t values (2)') })
  expect(abrirBancoWasm(m, await copia).raw.prepare('select count(*) as c from t').get()).toEqual({ c: 2 })
})
it('conta mudanças só quando grava', () => {
  const b = abrirBancoWasm(m); b.raw.exec('create table t (n)'); const antes = b.totalDeMudancas()
  b.raw.prepare('select * from t').all(); expect(b.totalDeMudancas()).toBe(antes)
  b.raw.prepare('insert into t values (?)').run(1); expect(b.totalDeMudancas()).toBeGreaterThan(antes)
})
it('cópia estragada lança CopiaEstragada', () => {
  expect(() => abrirBancoWasm(m, new Uint8Array(4096).fill(7))).toThrow(CopiaEstragada)
})
```
- [x] **Passo 4: implementar `sqlite-wasm.ts`.** Dependência exata `"@sqlite.org/sqlite-wasm": "3.55.0-build1"`. Pontos que os testes não decidem:
  - Comandos compilados ficam num `Map` por texto do SQL, no máximo 200, e são finalizados ao sair do mapa e no `close()`. O `node:sqlite` finaliza sozinho; o WASM não.
  - Todo uso termina com `reset` e limpeza dos parâmetros, inclusive quando dá erro, para não deixar o banco travado.
  - Abrir com cópia: `sqlite3_deserialize` com `FREEONCLOSE | RESIZEABLE`, seguido de `pragma quick_check`; qualquer falha vira `CopiaEstragada`.
  - Exportar: `sqlite3_js_db_export`, dentro de `foraDeTransacao`. Contar: `sqlite3_total_changes`.
- [x] **Passo 5: rodar os testes do banco nos dois motores.** `vitest.config.ts` com dois `projects`: `node` (todos) e `wasm` (menos `perfis`, `materiais`, `escritorio` e `backup`). No `wasm`, um plugin de `resolveId` troca `src/conexao` por `test/apoio/conexao-wasm.ts`, cujo `abrirBanco(caminho)` aceita só `':memory:'` e usa um motor carregado com `await` no topo do módulo. Mova o `describe('11 backup')` de `repositorios.test.ts` para `backup.test.ts`.
- [x] **Passo 6:** `pnpm --filter @pf/database test`. Esperado: os projetos `node` e `wasm` passam; anote as duas contagens de testes no commit. Falha só no `wasm`: descubra se é do adaptador (corrija) ou do SQLite (pare e avise).
- [x] **Passo 7:** `pnpm test`, `pnpm typecheck` e commit: `Banco roda também no SQLite do navegador (web, tarefa 1)`.

### Tarefa 2: Prévia de design (aprovação do usuário)

Modelo: **Sonnet**, esforço alto. Pode andar em paralelo com as Tarefas 3 a 6.

**Files:** Create: `docs/design/previas/web/index.html`

- [x] **Passo 1:** uma página com os tokens de `estilos.css` e um seletor de tema e cor, com dados realistas, mostrando:
  1. Começo do uso com três etapas: `Concurso`, `Diagnóstico`, `Régua e revisão`; o resumo sem Materiais e Backup.
  2. Configurações sem os cartões Pastas e Backup.
  3. Importar flashcards: botão **Escolher arquivos** e, ao lado, a lista **Matéria dos arquivos CSV**.
  4. Exportar PDF sem "Salvar em", com a frase `O navegador abre a impressão. Em Destino, escolha "Salvar como PDF".` e o botão **Abrir impressão**.
  5. Cronômetro e Simulados sem o cartão de PDF.
  6. Aviso de outra aba: título `O DelogoCon já está aberto em outra aba`, texto `Só uma aba grava por vez, para nada se perder.`, botão **Usar aqui**.
  7. Banco estragado: título `Não consegui abrir os dados deste concurso`, o nome do concurso, botões **Tentar de novo**, **Abrir outro concurso** e **Começar de novo**. "Abrir outro concurso" lista os demais, com a frase `Os dados de {concurso} ficam como estão.` "Começar de novo" pede confirmação: `Isso apaga o que foi registrado em {concurso} neste navegador. Os outros concursos não mudam.`
- [x] **Passo 2 (aprovada em 21/12/2026, com o botão "Abrir outro concurso"):** conferir contraste ≥ 4,5:1 e a aparência a 1280 e a 1024 px nos quatro temas; commit; mostrar ao usuário e **esperar aprovação**.

### Tarefa 3: Canais e motor comuns

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `packages/database/src/web.ts`, `packages/servicos/package.json` (`@pf/servicos`, com `exports` `".": "./src/index.ts"` e `"./*": "./src/*.ts"`), `tsconfig.json`, `src/{index,canais,tratadores,motor,perfis,documentos,flashcards,pdf-html,pdf-fontes,concurso,motivos,pdf-nomes}.ts`, `test/tratadores.test.ts`, `test/motor.test.ts`
- Modify: `apps/desktop/src/shared/*.ts` (reexportação), `src/main/{ipc,index,motor,perfis,exportar,flashcards}.ts`, `package.json`, `packages/database/package.json` (`exports`: `"."` e `"./web"`)
- Delete: `apps/desktop/src/main/pdf-html.ts`, `pdf-fontes.ts` (movidos; ajuste os imports de `test/pdf-bizu.test.ts`)

**Interfaces:**
- Consumes: `Banco` da Tarefa 1.
- Produces:
```ts
// canais.ts: CANAIS, ApiPf e tipos, movidos sem mudança
export type Canal = (typeof CANAIS)[keyof typeof CANAIS]
export type Tratador = (...args: unknown[]) => unknown
export type Tratadores = Partial<Record<Canal, Tratador>>
// tratadores.ts
export function criarTratadores(d: { b: Banco; motor: Motor; medidas(): Medidas[] | Promise<Medidas[]>; exigePastaDeBackup: boolean; depoisDoOnboarding?(): Promise<void>; agora?(): string }): Tratadores
export function responder(fn: () => unknown): Promise<Resposta<unknown>>   // undefined vira null; erro vira { ok: false, erro }
export function salvarFoto(b: Banco, dataUrl: unknown): Promise<Config>
// motor.ts
export type PlataformaMotor = { notificar(titulo: string, corpo: string): void; emPrimeiroPlano(): boolean; avisarTela(): void; registrarErro(texto: string): void; emFila?<T>(fn: () => Promise<T>): Promise<T> }
export function iniciarMotor(b: Banco, p: PlataformaMotor): Motor   // Motor = { mudou(); parar() }, como hoje
// perfis.ts
export const PERFIS: Perfil[]; export const EDITAIS: Record<string, Edital>
export function complementoEmbutido(id: string): ComplementoDoConcurso | null
export function resumoDoConcurso(id: string, edital: Edital | null, complemento: ComplementoDoConcurso | null): ResumoConcurso
// documentos.ts
export type Documento = { html: string; rodape: string; segmentos: string[] }
export function documentoDoBizu(b: Banco, perfil: Perfil, topicoId: unknown, opcoes: unknown, fontes: string): Promise<Documento>
export function documentoDoCaderno(b: Banco, perfil: Perfil, disciplinaId: unknown, topicoId: unknown, fontes: string, agora: string): Promise<Documento>
// flashcards.ts
export type ArquivoDeCards = { arquivo: string; disciplinaId: string | null; texto: string }
export function importarTextos(b: Banco, arquivos: ArquivoDeCards[], agora: string): Promise<ResultadoImportacao[]>
```

- [x] **Passo 1: testes que falham.** Em `tratadores.test.ts`, com banco em memória e `edital-teste.json` do pacote `database`:
  - `'todo canal tem dono'`: chaves de `criarTratadores` ∪ `CANAIS_DO_WINDOWS` ∪ `CANAIS_DO_APP` = valores de `CANAIS`, sem repetição. As duas listas são constantes de `canais.ts`: a primeira com `backupAgora, escolherPasta, escolherArquivo, abrirArquivo, flashcardsImportar, flashcardsPasta, bizuExportarPdf, errosExportarPdf, fotoEscolher, materiaisBuscar, materiaisEstado, materiaisReindexar, cadernoListar, cadernoRascunho`; a segunda com `perfisLer, concursoLer, perfilTrocar, atualizacaoLer, atualizacaoProcurar, atualizacaoInstalar`.
  - `'entrada inválida vira erro em português'`: `responder(() => t[CANAIS.erroRegistrar]!({}))` devolve `{ ok: false }` com `erro` não vazio.
  - `'começo do uso exige pasta de backup só no Windows'`: com `exigePastaDeBackup: true` e `pastaBackup: ''`, o erro é `Escolha a pasta de backup.`; com `false`, conclui e `onboardingConcluido` é `true`.
  - `'foto só aceita JPEG em data URL de até 200 KB'`: `salvarFoto` recusa `data:image/svg+xml,...` e um texto de 300 000 caracteres.
  - `'um JSON ruim não impede os outros arquivos'`: `importarTextos` com um `.json` inválido e um `.csv` bom devolve dois resultados, o primeiro com `erros` preenchido.
  Em `motor.test.ts`: `'depois de parar, não avisa mais a tela'` e `'ciclos do relógio passam por emFila; mudou() não'`, com relógio falso do Vitest.
- [x] **Passo 2:** `pnpm --filter @pf/servicos test`. Esperado: falha por módulo inexistente.
- [x] **Passo 3: mover, sem reescrever.** Schemas zod e tratadores saem de `ipc.ts` como estão, sem o argumento `evento`. O glob de `data/perfis` passa a `../../../data/perfis/*/…`. `@pf/servicos` importa tudo de `@pf/database/web`. Essa entrada nasce aqui: reexporta o que está em `index.ts` menos `conexao`, `backup`, `materiais` e `perfis`, e acrescenta `banco`, `sqlite`, `sqlite-wasm` e `type Perfil`. `mudou()` chama o ciclo direto: ele roda dentro do canal em andamento, e pôr na fila travaria.
- [x] **Passo 4: Windows por cima.** `registrarIpc` junta `criarTratadores(...)` com os 14 do Windows e mantém `emAndamento`/`encerrado`. `exportar.ts` e `flashcards.ts` ficam só com janela, pasta e arquivo, chamando `documentoDo…` e `importarTextos`. `perfis.ts` do main fica só com a pasta de teste por cima de `EDITAIS`. Registro, backup e notificação continuam com o mesmo texto.
- [x] **Passo 5:** `pnpm test && pnpm typecheck`; depois `pnpm --filter @pf/desktop fumaca`. Esperado: tudo passa, com as telas iguais.
- [x] **Passo 6:** commit: `Canais e motor num pacote comum ao Windows e à web (web, tarefa 3)`.

### Tarefa 4: Guardar e reabrir os bancos no navegador

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `packages/database/src/preparar.ts`, `packages/database/test/web.test.ts`, `apps/web/package.json` (`@pf/web`), `apps/web/tsconfig.json`, `apps/web/src/worker/armazem.ts`, `apps/web/src/worker/perfis-web.ts`, `apps/web/test/perfis-web.test.ts`
- Modify: `packages/database/src/perfis.ts`, `index.ts`, `web.ts`

**Interfaces:**
- Produces:
```ts
// preparar.ts (extraído de perfis.ts, que passa a usá-lo)
export function prepararBanco(b: Banco, o: { edital: Edital; formato?: 'ce' | 'me'; agora: string }): Promise<{ migracoes: string[]; bizusConvertidos: number }>
export function contarDias(raw: SqliteBruto): number
export function copiarPreferencias(de: Banco, para: Banco): Promise<void>
// armazem.ts
export type Armazem = { ler(chave: string): Promise<Uint8Array | undefined>; gravar(chave: string, dados: Uint8Array): Promise<void>; apagar(chave: string): Promise<void> }
export function armazemIndexedDb(nome?: string): Armazem          // banco 'delogocon', store 'arquivos'; gravar resolve no oncomplete da transação
// perfis-web.ts
export class ConcursoEstragado extends Error { perfil: string }
export type GerenciadorWeb = {
  ativo(): { id: string; banco: BancoWeb }
  /** true se gravou; em falha lança e o banco ativo volta ao último estado salvo */
  salvar(): Promise<boolean>
  trocar(id: string): Promise<boolean>
  diasDeEstudo(id: string): Promise<number>
  medidas(): Promise<Medidas[]>
  fechar(): void
}
export function abrirGerenciadorWeb(o: { conta: string; armazem: Armazem; motor: MotorSqlite; editais: Record<string, Edital>; formatos: Record<string, 'ce' | 'me'>; agora(): string; aoReabrir(): void }): Promise<GerenciadorWeb>
export function recomecarConcurso(armazem: Armazem, conta: string, perfil: string): Promise<void>
/** só muda o `ultimo` do registro, para a próxima abertura; não toca em nenhum banco */
export function escolherConcurso(armazem: Armazem, conta: string, perfil: string): Promise<void>
```
- Chaves: `<conta>/<concurso>` para os bancos e `<conta>/perfis` para o registro `{ ultimo, criados }` em JSON. Sem registro, abre `PERFIL_PADRAO`.
- `index.ts` e `web.ts` passam a exportar `preparar`. `PERFIL_PADRAO` muda de `perfis.ts` para `preparar.ts`.

- [x] **Passo 1: testes que falham** em `perfis-web.test.ts`, com `Armazem` de `Map` e dois editais de teste:
  - `'reabre com o que foi salvo'`: registra uma bateria, `salvar()`, `fechar()`, abre outro gerenciador com o mesmo armazém e a bateria está lá.
  - `'não grava quando nada mudou'`: segundo `salvar()` devolve `false` e `gravar` não é chamado.
  - `'falha ao salvar desfaz e avisa'`: `gravar` lança `QuotaExceededError`; `salvar()` rejeita com `Não consegui salvar neste navegador: o espaço acabou. A última alteração não foi registrada.`; `aoReabrir` é chamado uma vez; o banco ativo não tem a bateria; com `gravar` normal, registrar de novo e salvar deixa **uma** bateria. Outros erros usam `Não consegui salvar neste navegador. A última alteração não foi registrada.`
  - `'troca de concurso guarda os dois e leva as preferências'`: tema e nome acompanham; os estudos do primeiro continuam lá ao voltar.
  - `'medidas somam todos os concursos criados'` e `'diasDeEstudo de concurso nunca aberto é 0'`.
  - `'concurso estragado não afeta os outros'`: bytes inválidos em `local/prf` com `ultimo: 'prf'` fazem a abertura lançar `ConcursoEstragado` com `perfil === 'prf'`; depois de `recomecarConcurso`, ele abre vazio e `local/pf-agente` tem os mesmos bytes de antes.
  - `'abrir outro concurso deixa o estragado como está'`: com `local/prf` estragado e `ultimo: 'prf'`, depois de `escolherConcurso(…, 'pf-agente')` a abertura funciona no PF e os bytes de `local/prf` não mudam.
  - `'concurso estragado não derruba os outros'`: com o PF aberto, `medidas()` pula o estragado e `diasDeEstudo('prf')` é 0.
  - `'trocar para um concurso estragado salva o atual e lança ConcursoEstragado'`: o `ultimo` passa a ser o estragado, para a página recarregar já na tela dele, de onde dá para começar de novo ou voltar.
  - `'troca que não consegue salvar mantém o concurso atual'`.
- [x] **Passo 2:** `pnpm --filter @pf/web test`. Esperado: falha por módulo inexistente.
- [x] **Passo 3: implementar.** `salvar` compara `totalDeMudancas()` com o valor do último salvamento, exporta e grava. A falha reabre a partir dos últimos bytes gravados, guardados na memória. Ao abrir, sempre salva uma vez, porque migrar e semear mudam o banco.
- [x] **Passo 4: conferir que a entrada web não puxa Node.** Teste em `packages/database/test/web.test.ts` (projeto `node`): empacota `src/web.ts` com `vite.build({ write: false })` e o código final não contém `node:`.
- [x] **Passo 5:** `pnpm test && pnpm typecheck`; commit: `Bancos guardados no navegador, um por concurso (web, tarefa 4)`.

### Tarefa 5: Worker, ponte e o app abrindo no navegador

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `apps/web/index.html`, `vite.config.ts`, `src/main.tsx`, `src/estilos-web.css`, `src/ponte.ts`, `src/worker/index.ts`, `src/worker/sessao.ts`, `test/sessao.test.ts`, `test/ponte.test.ts`, `.claude/launch.json` (configuração `web`, porta 5174; a pasta não vai para o git)
- Modify: `package.json` da raiz (`dev:web`, `build:web`), `packages/servicos/src/canais.ts`, `apps/desktop/src/preload/index.ts`

**Interfaces:**
- Consumes: `criarTratadores`, `iniciarMotor`, `resumoDoConcurso` (Tarefa 3); `abrirGerenciadorWeb` (Tarefa 4).
- Produces:
```ts
// canais.ts, em ApiPf
export type Recursos = { materiais: boolean; pastas: boolean; abrirArquivo: boolean; atualizacao: boolean; prefixoLocal: string }
recursos: Recursos       // Windows: todos true e prefixoLocal ''. Web: todos false e prefixoLocal 'local/'
// sessao.ts (testável sem Worker)
export type EstadoInicial = { fase: 'pronto' } | { fase: 'outra-aba' } | { fase: 'estragado'; perfil: string }
export function criarSessao(o: { conta: string; armazem: Armazem; motor: MotorSqlite; avisar(e: 'motor'): void; agora?(): string }): { iniciar(): Promise<EstadoInicial>; chamar(canal: string, args: unknown[]): Promise<Resposta<unknown>>; acordar(): Promise<void>; recomecar(perfil: string): Promise<void>; abrirOutro(perfil: string): Promise<void>; encerrar(): Promise<void> }
// ponte.ts
export function criarPonte(porta: Pick<Worker, 'postMessage' | 'addEventListener'>): { api: ApiPf; iniciar(tomar?: boolean): Promise<EstadoInicial>; recomecar(perfil: string): Promise<void>; abrirOutro(perfil: string): Promise<void>; ociosa(): Promise<void>; encerrar(): Promise<void> }
```

- [x] **Passo 1: testes que falham.** Em `sessao.test.ts`:
  - `'só responde depois de gravar'`: com `gravar` pendurado, a promessa de `bateriaRegistrar` não resolve; ao liberar, resolve com `ok: true`.
  - `'falha ao gravar chega à tela como erro'`: `{ ok: false, erro: 'Não consegui salvar…' }`, e a sessão atende a chamada seguinte com o motor e os tratadores do banco reaberto.
  - `'chamadas entram em fila'`: duas baterias pedidas juntas ficam gravadas, as duas.
  - `'canal do Windows responde em português'`: `materiaisBuscar` devolve `Disponível só no programa do Windows.`
  - `'canal desconhecido é recusado'`.
  - `'acordar recalcula os prazos'`: com `agora` 24 h à frente, `acordar()` dispara o ciclo e o aviso `motor`.
  - `'perfisLer, concursoLer e perfilTrocar'` funcionam com os editais embutidos.
  Em `ponte.test.ts`, com porta falsa: respostas fora de ordem chegam a quem pediu; `aoMudarMotor` devolve a função que cancela; `ociosa()` só resolve sem chamadas pendentes por 50 ms.
- [x] **Passo 2:** `pnpm --filter @pf/web test`. Esperado: falha.
- [x] **Passo 3: sessão e Worker.** Cada `chamar` ocupa a fila inteira: tratador, `salvar()`, resposta. Os ciclos do relógio entram pela mesma fila (`emFila`) e também salvam. `aoReabrir` recria motor e tratadores. `notificar` não faz nada na web; `emPrimeiroPlano` devolve `true`. `worker/index.ts` só traduz mensagens `{ id, tipo, canal?, args? }` e `{ id, valor?, erro? }`.
- [x] **Passo 4: página.** `ponte.api` cobre todo `CANAIS`. `atualizacaoLer` responde na própria ponte com a versão do topo de `apps/desktop/novidades.json`, `estado: { fase: 'em-dia', procuradoEm: null }` e a lista por `lerNovidades`/`juntarNovidades`. `perfilTrocar` com sucesso recarrega a página; se o concurso escolhido estiver estragado, também recarrega, e a página abre em `DadosEstragados`. `visibilitychange` para visível chama `acordar`. Pede `navigator.storage.persist()` uma vez, sem travar se for negado.
- [x] **Passo 5: Vite.** Raiz `apps/web`, `optimizeDeps.exclude: ['@sqlite.org/sqlite-wasm']`, `worker.format: 'es'`, `server.fs.allow` na raiz do repositório. `estilos-web.css` importa `estilos.css` do desktop e declara `@source` para `apps/desktop/src/renderer/src`. CSP do `index.html`: a do desktop com `script-src 'self' 'wasm-unsafe-eval'` e `worker-src 'self'`.
- [x] **Passo 6: conferir no navegador** com o servidor `web`: abrir, console sem erro, fazer o começo do uso (ainda com a etapa de pastas; use o canal pelo console para concluir), registrar um tempo, recarregar e ver o registro.
- [x] **Passo 7:** `pnpm test && pnpm typecheck && pnpm build:web`; fumaça do Windows; commit: `O app abre no navegador, com o banco num Worker (web, tarefa 5)`.

### Tarefa 6: Uma aba por vez e dados que não abrem

Modelo: **Opus**, esforço alto. As duas telas seguem a prévia; sem aprovação ainda, faça só a parte do Worker.

**Files:**
- Create: `apps/web/src/worker/trava.ts`, `apps/web/src/telas/AvisoDeAba.tsx`, `apps/web/src/telas/DadosEstragados.tsx`, `apps/web/test/trava.test.ts`
- Modify: `apps/web/src/worker/index.ts`, `src/ponte.ts`, `src/main.tsx`

**Interfaces:**
- Produces:
```ts
export type Trava = { pegar(tomar: boolean): Promise<boolean>; soltar(): void }
export function criarTrava(o: { nome: string; locks: LockManager; canal: BroadcastChannel; aoPedirem(): Promise<void>; aoPerder(): void }): Trava
```

- [x] **Passo 1: testes que falham**, com `LockManager` falso:
  - `'a segunda aba não abre sozinha'`: `pegar(false)` devolve `false` depois de 1 s de espera. A espera existe porque, ao recarregar, a página anterior demora um instante para soltar a trava.
  - `'usar aqui pede, espera a outra gravar e abre'`: a ordem é `aoPedirem` resolvido, trava solta, `pegar(true)` `true`.
  - `'aba congelada: toma a trava após 3 s'`: sem resposta, usa `steal: true`; quando a antiga acorda, `aoPerder` roda e a sessão dela recusa gravar.
- [x] **Passo 2:** rodar e ver falhar; **Passo 3:** implementar `trava.ts` com Web Locks, nome `delogocon/<conta>`, segurada pelo Worker.
- [x] **Passo 4: soltar sem perder texto.** Ao receber o pedido, a página desmonta o React (a janela do Bizu grava ao desmontar), espera `ponte.ociosa()`, chama `encerrar()` e mostra `AvisoDeAba`. Depois de `aoPerder`, `gravar` lança sempre.
- [x] **Passo 5: telas.** `main.tsx` escolhe pelo `EstadoInicial`: app, `AvisoDeAba` ou `DadosEstragados`. "Começar de novo" chama `recomecar(perfil)` só depois da confirmação. "Abrir outro concurso" lista os concursos com edital, menos o estragado; escolher um chama `abrirOutro(perfil)` e recarrega a página. Os nomes e brasões vêm dos arquivos embutidos, porque o banco não abriu. Textos exatos na Tarefa 2.
- [x] **Passo 6:** testes, conferência com duas abas no navegador e commit: `Uma aba por vez e recomeço de concurso estragado (web, tarefa 6)`.

### Tarefa 7: Telas que escondem o que é do Windows

Modelo: **Sonnet**, esforço alto. **Exige a prévia aprovada.**

**Files (em `apps/desktop/src/renderer/src`):** Modify: `App.tsx`, `componentes/navegacao.tsx`, `componentes/paleta.tsx`, `componentes/painel-bloco.tsx`, `componentes/bizu/janela.tsx`, `telas/Onboarding.tsx`, `telas/Configuracoes.tsx`, `telas/Foco.tsx`, `telas/Simulados.tsx`, `telas/Atualizacoes.tsx`, `telas/Semana.tsx`, `estado.tsx`, `ajuda/artigos.ts`. Create: `recursos.ts`. Test: `apps/desktop/test/recursos.test.ts`

**Interfaces:**
- Produces:
```ts
export const recursos = (): Recursos => window.pf.recursos
export const chaveLocal = (nome: string): string => recursos().prefixoLocal + nome
export function etapasDoComeco(r: Recursos): ('Concurso' | 'Pastas' | 'Diagnóstico' | 'Régua e revisão')[]
```

- [x] **Passo 1: teste que falha:** `etapasDoComeco` com `pastas: false` devolve três etapas, e com `true`, quatro; `chaveLocal('x')` é `'x'` no Windows e `'local/x'` na web.
- [x] **Passo 2: implementar e aplicar.**

| Onde | Com o recurso desligado |
|---|---|
| Menu, `Ctrl+K`, `Ctrl 6` | `materiais`: sem o item e sem o atalho |
| `Onboarding` | `pastas`: a etapa é escolhida pelo **nome**, não pelo número; sem Materiais e Backup no resumo; envia as pastas como `''` |
| `Configuracoes` | `pastas`: sem os cartões Pastas e Backup |
| `Foco`, `painel-bloco`, `Simulados` | `abrirArquivo`: sem abrir nem escolher arquivo |
| `Atualizacoes` | `atualizacao`: sem "Procurar agora" |
| `estado`, `Semana` | chaves do `localStorage` passam por `chaveLocal` |
| `ajuda/artigos.ts` | artigos sobre pastas, backup, Materiais e atualização recebem `requer?: keyof Recursos` e somem da lista e da busca |

- [x] **Passo 3: texto do Bizu ao esconder a aba.** Em `janela.tsx`, `visibilitychange` com `document.hidden` chama `salvador.gravarJa()`. Vale nos dois apps.
- [x] **Passo 4:** `pnpm test && pnpm typecheck`; fumaça do Windows; conferir as telas no navegador nos dois temas e nas duas cores; commit: `Telas escondem o que só existe no Windows (web, tarefa 7)`.

### Tarefa 8: Foto, flashcards e PDF no navegador

Modelo: **Sonnet**, esforço alto. **Exige a prévia aprovada.**

**Files:**
- Create: `apps/web/src/arquivos.ts`, `apps/web/src/imprimir.ts`, `apps/web/test/imprimir.test.ts`
- Modify: `apps/web/src/ponte.ts`, `src/worker/sessao.ts`; no renderer do desktop: `telas/Cards.tsx`, `componentes/salvar-em.tsx`, `componentes/bizu/exportar.tsx`, `componentes/exportar-erros.tsx`; `packages/servicos/src/canais.ts`

**Interfaces:**
- Consumes: `salvarFoto`, `importarTextos`, `documentoDoBizu`, `documentoDoCaderno`.
- Produces:
```ts
// canais internos da web, atendidos só pela sessão e fora de ApiPf
export const INTERNOS = { foto: 'web:foto', cards: 'web:cards', bizu: 'web:bizu-doc', erros: 'web:erros-doc' } as const
// ApiPf: flashcardsImportar(disciplinaId?: string | null) — o Windows ignora o argumento
export function escolherArquivos(o: { aceitar: string; varios: boolean }): Promise<File[]>   // [] se a pessoa cancelar
export function fotoQuadrada(f: File): Promise<string>                                       // JPEG 240×240, qualidade 0,85
export function paginaDeImpressao(d: Documento): string
export function imprimir(d: Documento): Promise<void>
```

- [x] **Passo 1: testes que falham.** `paginaDeImpressao` põe no HTML `@page { size: A4; margin: 0.65in 0.71in 0.75in }`, o rodapé em `@bottom-left` e o número da página em `@bottom-right`; matéria chamada `</style><script>` não sai do bloco de estilo. Em `sessao.test.ts`: `INTERNOS.cards` importa um CSV para a matéria escolhida e um JSON pela matéria de dentro do arquivo; `INTERNOS.bizu` devolve `html` com o texto da página.
- [x] **Passo 2: implementar.** O seletor de arquivo abre na página, antes de qualquer `await`, porque o navegador exige o clique. Foto que não abre: `Não consegui abrir essa imagem. Use um arquivo PNG ou JPG.` `imprimir` usa um `iframe` escondido com `srcdoc` e `sandbox="allow-same-origin allow-modals"`, espera as fontes, chama `print()` e se remove no `afterprint`; o título da página vira o nome do arquivo durante a impressão. As fontes entram no Worker por `import()` só na hora de exportar.
- [x] **Passo 3: telas**, conforme a prévia: `Cards` com a lista **Matéria dos arquivos CSV** quando `pastas` é `false`; `SalvarEm` dá lugar à frase da impressão; o botão não exige pasta; sem o aviso "PDF salvo em".
- [x] **Passo 4:** testes; conferir foto, CSV, JSON e os dois PDFs no Chrome; fumaça do Windows; commit: `Foto, flashcards e PDF pelo navegador (web, tarefa 8)`.

### Tarefa 9: De onde vem o peso de cada matéria

Modelo: **Sonnet**, esforço médio.

**Files:** Modify: `data/perfis/*/perfil.json`, `packages/core-engine/src/concurso.ts`, `packages/core-engine/test/concurso.test.ts`, `packages/database/src/perfis.ts` (tipo `Perfil`), `apps/desktop/src/renderer/src/telas/Concurso.tsx`

- [x] **Passo 1: teste que falha:** `resumirConcurso` devolve `notaDoPeso` igual à do perfil, e `null` quando ele não tem.
- [x] **Passo 2:** acrescentar `notaDoPeso?: string` a `PerfilDoConcurso` e `Perfil`, e `notaDoPeso: string | null` a `ResumoConcurso`. A tela mostra a frase, ou nada. Textos:

| Concurso | `notaDoPeso` |
|---|---|
| `pf-agente` | `O edital só diz os itens de cada bloco; aqui eles estão divididos por igual entre as matérias.` (texto trocado na etapa 2A) |
| `prf` | `O edital só diz os itens de cada bloco; aqui eles estão divididos por igual entre as matérias.` |
| `pcpr-delegado` | `Questões por matéria do edital de 2026, item 9.5.` |
| `pmpr-cadete` | `Questões por matéria do edital de 2025, item 8.1.1.` |

- [x] **Passo 3:** `pnpm test && pnpm typecheck`; commit: `Página Concurso diz de onde vem o peso das matérias (web, tarefa 9)`.

### Tarefa 10: Fumaça da web, textos e conferência final

Modelo: **Sonnet**, esforço alto; a revisão final do ramo é do **Opus**.

**Files:**
- Create: `apps/web/scripts/fumaca-web.mjs`
- Modify: `apps/web/package.json` (`fumaca`), `SPEC.md` (1, 2, 3, 4.1, 4.8, 4.15, 11, 12), `CLAUDE.md` (Estrutura e Comandos), `docs/decisoes.md`, `README.md`

- [x] **Passo 1: a fumaça.** `vite build`, `vite preview` e Playwright com `channel: 'chrome'`, relógio real, sem depender do dia da semana. Em cada parada, captura nos dois temas em `docs/design/capturas/web/`. Roteiro e o que conferir:
  1. Começo do uso com três etapas; planejamento de cronograma criado.
  2. Cronômetro ligado e registrado; bateria com erro e causa; a nota líquida aparece.
  3. CSV importado e um card respondido na Arena; erro no Caderno de erros.
  4. Bizu escrito e aba escondida antes da pausa de 1 s: o texto continua lá depois.
  5. PDF do Bizu e do caderno: `print` é chamado e o HTML tem o texto.
  6. Troca para a PRF e volta: dados e tema preservados.
  7. Recarregar: tudo continua lá.
  8. Segunda aba mostra o aviso; "Usar aqui" passa o app para ela, e a primeira mostra o aviso.
  9. Bytes estragados no IndexedDB: a tela aparece e "Começar de novo" recupera.
  10. Nenhum erro no console e nenhuma chamada a outro endereço.
- [x] **Passo 2:** rodar `pnpm --filter @pf/web fumaca`. Esperado: 10 paradas, zero falhas. Uma rodada também com `channel: 'msedge'`.
- [ ] **Passo 3: conferir à mão no Chrome** os atalhos `Ctrl 1` a `Ctrl 7`, `Ctrl B`, `Ctrl E`, `Ctrl S`, `Ctrl K` e `F1`, porque o Playwright não passa pelos atalhos do próprio navegador. Se o Chrome ficar com algum, relate ao usuário com a lista; não invente outro atalho.
- [x] **Passo 4: textos.** SPEC 1 tira "uso por outras pessoas" e "sincronização em nuvem" do fora de escopo e aponta para o desenho; SPEC 2 ganha o segundo caminho; `decisoes.md` registra as medições (testes nos dois motores, tamanho do pacote, tempo de abrir e de salvar). Sem entrada em `novidades.json`: nada foi publicado.
- [x] **Passo 5: tudo junto:** `pnpm test`, `pnpm typecheck`, `pnpm build:web`, as duas fumaças. Commit: `Fumaça da web, SPEC e decisões (web, tarefa 10)`.
- [ ] **Passo 6:** revisão do ramo inteiro e entrega ao usuário, com o comando `pnpm dev:web` para ele usar por alguns dias.

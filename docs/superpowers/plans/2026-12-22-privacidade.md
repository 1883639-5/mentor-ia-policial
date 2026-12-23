# Privacidade na versão web: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Situação:** aprovado pelo usuário em 2026-12-22. Tarefas 1 a 8 feitas no mesmo dia; falta a tarefa 9 (publicar), a pedido do usuário.

**Goal:** cada pessoa lê, antes de entrar, o que o app guarda dela, e apaga tudo sozinha, sem que outro aparelho devolva o que foi apagado.

**Architecture:** uma marca em `apagados/{uid}` é gravada no mesmo lote que apaga o registro principal; as regras do Firestore recusam dali em diante quem não conhece a data dela. O controlador de acesso (`controle.ts`) lê a marca a cada conferência, e uma regra pura decide se segue, apaga a cópia do aparelho ou termina a limpeza. As telas da privacidade moram em `apps/web` e entram no app por uma propriedade, como a Administração.

**Tech Stack:** o que já existe. Do Firebase entram `reauthenticateWithPopup`, `deleteUser` (Auth) e `writeBatch` (Firestore Lite), do pacote já instalado.

**Spec:** [desenho da privacidade](../specs/2026-12-22-privacidade-design.md). Prévia aprovada: `docs/design/previas/privacidade/index.html`; os números de tela abaixo (`3a`, `5b`…) são os endereços dela (`index.html#3a`), e **os textos das telas são os da prévia, palavra por palavra**.

## Global Constraints

- Ramo `privacidade`, já criado da `main`.
- **Repositório público:** nenhum e-mail, uid, chave, nome de projeto do Firebase nem dado real em código, teste, documento, captura ou commit. Pessoas de teste usam `@exemplo.com`.
- Plano Spark. Nada de Cloud Functions nem Storage. Nenhuma dependência nova.
- Só `acesso/firebase.ts` e `acesso/emulador.ts` importam `firebase`.
- `core-engine` sem I/O e sem `Date.now()`. Regras escritas teste primeiro, com o nome do `EX` no `it`.
- `apps/desktop/src/main` e `src/preload` não mudam, então nada de canal novo em `ApiPf`. No Windows nenhuma tela muda.
- Falha de rede nunca é tratada como marca, nem como falta dela: sem resposta, nada é apagado.
- "Seus dados foram apagados" só aparece com todos os passos confirmados.
- Interface em português do Brasil, cores só pelos tokens, dois temas e duas cores, contraste mínimo 4,5:1. Diferença de celular só por `celular:`, `toque:` ou `useFormato()`.
- `regras:web`, `fumaca` e `fumaca:toque` usam as mesmas portas: uma de cada vez.
- Publicar as regras e o site só a pedido do usuário (tarefa 9).

## Review Focus

1. **Registros feitos depois de apagar** (administrador, ou bloqueado que foi liberado de novo): sobrevivem a recarregar, a Sair e entrar, e a abrir em outro aparelho. Nunca são tomados por antigos (tarefas 4 e 5).
2. **Lote que passou do prazo e chega ao servidor depois:** o app não diz "nada foi apagado"; a próxima conferência acha a marca e termina (tarefa 5).
3. **Outra conta escolhida na janela do Google:** nada é apagado, de nenhuma das duas (tarefas 3 e 5).
4. **Duas pessoas no mesmo navegador:** apagar os dados de uma não toca na cópia da outra (tarefa 4).
5. **Dois cliques, ou Esc com a janela do Google aberta:** uma limpeza só, e a janela não fecha no meio (tarefa 7).

## Arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/marca.ts` (novo) | Regra pura: o que fazer com a marca |
| `apps/web/firestore.rules` | Coleção `apagados` e quem apaga o quê |
| `apps/web/src/acesso/nuvem.ts`, `firebase.ts`, `emulador.ts` | Marca, confirmação da conta, lote, partes, login |
| `apps/web/src/nuvem/copia-local.ts` (novo) | O que a página sabe e apaga deste navegador, de qualquer conta |
| `apps/web/src/worker/armazem.ts` | Listar chaves; preservar `dono` e `marca` |
| `apps/web/src/acesso/controle.ts` | A ordem de apagar, retomar e perceber a marca |
| `apps/web/src/nuvem/registros.ts`, `sincronizador.ts`, `app-aberto.ts`, `main.tsx` | Levar `depois` à nuvem; avisar quando o registro sumiu |
| `apps/web/src/telas/textos-da-privacidade.ts`, `Privacidade.tsx` (novos), `Acesso.tsx` | As telas |
| `apps/desktop/src/renderer/src/App.tsx`, `telas/Configuracoes.tsx`, `telas/Perfil.tsx` | Onde a privacidade entra no app, e a frase da foto |

---

### Task 1: A regra da marca

**Files:**
- Create: `packages/core-engine/src/marca.ts`, `packages/core-engine/test/marca.test.ts`
- Modify: `packages/core-engine/src/index.ts` (exportar), `packages/core-engine/src/acesso.ts` (campo novo em `Consulta`), `SPEC.md` (seção 6.29 e as linhas citadas no passo 5)

**Interfaces — Produces:**

```ts
/** `em` em ISO, UTC, com milissegundos: é o que o servidor grava. */
export type Marca = { em: string; login: 'sai' | 'fica' }
export type LeituraDaMarca = { tipo: 'resposta'; marca: Marca | null } | { tipo: 'sem-resposta' }
/** `conhecida`: a data da marca que este aparelho já atendeu. `temRegistros`: há banco desta conta aqui. */
export type CopiaDaqui = { conhecida: string | null; temRegistros: boolean }
export type DecisaoDaMarca = 'seguir' | 'aprender' | 'apagar-daqui' | 'terminar'
export function decidirMarca(leitura: LeituraDaMarca, daqui: CopiaDaqui, logado: boolean): DecisaoDaMarca
export function loginDaMarca(quem: { administrador: boolean; situacao: SituacaoDaPessoa | null }): Marca['login']
/** A data a mostrar em Acesso bloqueado: só se apagou depois do bloqueio, porque antes disso pode ter registrado de novo. */
export function apagouBloqueada(marca: Marca | null, decididoEm: string | null): string | null
```

Em `acesso.ts`, a resposta de `Consulta` ganha `decididoEm?: string | null` (quando o administrador decidiu).

- [ ] **Step 1: Escrever os testes que falham**

```ts
const T1 = '2026-12-22T12:00:00.000Z', T2 = '2026-12-23T12:00:00.000Z'
const com = (login: 'sai' | 'fica', em = T1) => ({ tipo: 'resposta', marca: { em, login } }) as const
const sem = { tipo: 'resposta', marca: null } as const
const cheio = { conhecida: null, temRegistros: true }, vazio = { conhecida: null, temRegistros: false }

it('EX-96 sem resposta, nada é apagado', () => { for (const l of [true, false]) expect(decidirMarca({ tipo: 'sem-resposta' }, cheio, l)).toBe('seguir') })
it('sem marca, segue', () => expect(decidirMarca(sem, cheio, true)).toBe('seguir'))
it('EX-97 marca que o aparelho não conhece: apaga a cópia daqui', () => {
  expect(decidirMarca(com('fica'), cheio, true)).toBe('apagar-daqui')
  expect(decidirMarca(com('fica', T2), { conhecida: T1, temRegistros: true }, true)).toBe('apagar-daqui')
  expect(decidirMarca(com('sai'), cheio, false)).toBe('apagar-daqui')
})
it('EX-98 marca já atendida: os registros feitos depois ficam', () => expect(decidirMarca(com('fica'), { conhecida: T1, temRegistros: true }, true)).toBe('seguir'))
it('EX-99 aparelho vazio só aprende a data', () => {
  expect(decidirMarca(com('fica'), vazio, true)).toBe('aprender')
  expect(decidirMarca(com('sai'), vazio, false)).toBe('seguir')
})
it('EX-100 login ainda válido com marca "sai": falta terminar', () => {
  expect(decidirMarca(com('sai'), vazio, true)).toBe('terminar')
  expect(decidirMarca(com('sai'), { conhecida: T1, temRegistros: false }, true)).toBe('terminar')
})
it('EX-101 o login fica para quem está bloqueado e para quem administra', () => {
  expect(loginDaMarca({ administrador: false, situacao: 'bloqueada' })).toBe('fica')
  expect(loginDaMarca({ administrador: true, situacao: 'liberada' })).toBe('fica')
  for (const situacao of ['liberada', 'pendente', null] as const) expect(loginDaMarca({ administrador: false, situacao })).toBe('sai')
})
it('a data em Acesso bloqueado só vale se apagou depois do bloqueio', () => {
  expect(apagouBloqueada({ em: T2, login: 'fica' }, T1)).toBe(T2)
  expect(apagouBloqueada({ em: T1, login: 'fica' }, T2)).toBeNull()
  expect(apagouBloqueada(null, T1)).toBeNull()
  expect(apagouBloqueada({ em: T2, login: 'fica' }, null)).toBeNull()
})
```

- [ ] **Step 2: Ver falhar** — `pnpm --filter @pf/core-engine exec vitest run test/marca.test.ts`. Esperado: FAIL, módulo `marca` não existe.
- [ ] **Step 3: Implementar `marca.ts`** com as assinaturas acima. Ordem de `decidirMarca`: sem resposta ou sem marca; `sai` com login; data conhecida; tem registros; vazio.
- [ ] **Step 4: Ver passar** — o mesmo comando, e `pnpm --filter @pf/core-engine test`.
- [ ] **Step 5: SPEC** — seção **6.29 Apagar os próprios dados (só na web)**, com a tabela "o que cada um apaga", a marca, a ordem, os limites e `EX-96` a `EX-101`. Em 4.15, a frase da foto na web; em 4.16, "Só a própria pessoa pode apagar os registros"; em 6.27, o resumo na entrada; em 6.28, a linha "a nuvem foi apagada à mão" ganha "sem marca (6.29)".
- [ ] **Step 6: Commit** — `git commit -m "Regra da marca de dados apagados (SPEC 6.29)"`

### Task 2: As regras do Firestore

**Files:**
- Modify: `apps/web/firestore.rules`
- Test: `apps/web/test-regras/regras.test.ts`

**Interfaces — Produces:** os documentos `apagados/{uid}` = `{ em: timestamp, login: 'sai' | 'fica' }` e o campo opcional `depois: timestamp` em `registros/{uid}`.

- [ ] **Step 1: Escrever os testes que falham**, num `describe('apagar os próprios dados')`, com as pessoas do arquivo (nina sem cadastro, pia pendente, beto bloqueado, lia liberada, ana administradora). `lote(login)` monta o `writeBatch`: marca com `serverTimestamp()`, apaga `registros/{uid}` e, com `sai`, apaga `pessoas/{uid}`.

| Teste | Esperado |
|---|---|
| lia e pia: `lote('sai')` | aceito |
| beto: `lote('sai')`; beto: apagar só `pessoas/beto` | recusados |
| beto e ana: `lote('fica')` | aceito, e `pessoas/beto` continua `bloqueada` |
| ana: `lote('sai')` | recusado |
| lia: marca sem apagar `registros/lia`; marca `sai` sem apagar `pessoas/lia`; `em` inventado; campo a mais | recusados |
| lia: apagar `registros/lia` ou `pessoas/lia` sem marca no lote | recusados |
| lia grava ou apaga em `apagados/ana`, `registros/ana`, `registros/ana/partes/*` | recusados |
| sem login: `get` de `apagados/lia` | aceito; `list` de `apagados`, recusado |
| qualquer um, inclusive ana: apagar `apagados/lia` | recusado |
| depois da marca `fica`, ana cria `registros/ana` sem `depois`; com `depois` de outra hora | recusados |
| idem, com `depois` igual ao `em` lido da marca | aceito, e as atualizações seguintes também |
| partes: apagar com `registros` de pé; apagar sem marca | recusados |
| partes: num lote só, os 240 nomes (4 concursos × `a`,`b`,`c` × 0 a 19), a maioria inexistente | aceito, e nenhuma parte sobra |
| lia, depois de `lote('sai')`: criar `pessoas/lia` | recusado |
| sem marca, tudo o que já era aceito em `registros` | continua (os testes atuais passam sem mudar) |

- [ ] **Step 2: Ver falhar** — `pnpm regras:web`. Esperado: falham os "aceito" novos.
- [ ] **Step 3: Escrever as regras**

```
function eu(uid) { return logado() && request.auth.uid == uid; }
function temMarca(uid) { return exists(/databases/$(database)/documents/apagados/$(uid)); }
function marca(uid) { return get(/databases/$(database)/documents/apagados/$(uid)).data; }
/* no mesmo lote desta gravação */
function marcando(uid) { return getAfter(/databases/$(database)/documents/apagados/$(uid)).data; }
function bloqueada(uid) {
  return exists(/databases/$(database)/documents/pessoas/$(uid))
    && get(/databases/$(database)/documents/pessoas/$(uid)).data.situacao == 'bloqueada';
}

match /apagados/{uid} {
  allow get: if true;
  allow create, update: if eu(uid)
    && request.resource.data.keys().hasOnly(['em', 'login'])
    && request.resource.data.keys().hasAll(['em', 'login'])
    && request.resource.data.em == request.time
    && !existsAfter(/databases/$(database)/documents/registros/$(uid))
    && (request.resource.data.login == 'fica'
      || (request.resource.data.login == 'sai' && !admin() && !bloqueada(uid)
        && !existsAfter(/databases/$(database)/documents/pessoas/$(uid))));
}
// pessoas: create ganha
  && !(temMarca(uid) && marca(uid).login == 'sai')
// pessoas: delete ganha
  || (eu(uid) && resource.data.situacao != 'bloqueada' && marcando(uid).login == 'sai' && marcando(uid).em == request.time)
// registros: hasOnly aceita também 'depois', e create, update ganham
  && (!temMarca(uid) || request.resource.data.get('depois', null) == marca(uid).em)
// registros: novo
  allow delete: if eu(uid) && marcando(uid).em == request.time;
// partes: novo
  allow delete: if eu(uid) && temMarca(uid) && !exists(/databases/$(database)/documents/registros/$(uid));
```

O comentário do arquivo explica por que `apagados` se lê sem login (desenho, seção 5).

- [ ] **Step 4: Ver passar** — `pnpm regras:web`. Se o lote de 240 esbarrar no limite de consultas das regras, dividir em lotes de 80 no teste e anotar o número para a tarefa 3.
- [ ] **Step 5: Commit** — `git commit -m "Regras do Firestore para cada um apagar o que é seu"`

### Task 3: O que a página pede ao Firebase

**Files:**
- Modify: `apps/web/src/acesso/nuvem.ts`, `firebase.ts`, `emulador.ts`, `apps/web/src/nuvem/registros.ts`, `apps/web/src/telas/textos-da-nuvem.ts` (exportar `CONCURSOS: string[]`, os ids de `PERFIS`), `apps/web/test/apoio/nuvem-falsa.ts`
- Test: `apps/web/test-regras/nuvem-firebase.test.ts`, `registros-firebase.test.ts`

**Interfaces:**
- Consumes: `Marca` (tarefa 1).
- Produces, no tipo `Nuvem`:

```ts
/** Sem precisar de login. null só com o servidor confirmando que não existe. 8 segundos. */
marca(uid: string): Promise<Marca | null>
/** Abre a janela do Google para a conta que está logada. Rejeita com ErroDeLogin; outra conta é `auth/user-mismatch`. */
confirmarConta(): Promise<void>
/** O lote do passo 2 do desenho: tudo ou nada. 30 segundos. */
marcar(uid: string, login: Marca['login']): Promise<void>
/** Todos os nomes possíveis; o que não existe não atrapalha, e repetir não faz mal. 30 segundos. */
limparPartes(uid: string, concursos: string[]): Promise<void>
/** Login que já não existe conta como apagado. Login antigo rejeita com ErroDeLogin `auth/requires-recent-login`. */
apagarLogin(): Promise<void>
```

- `Registros.tomarVez(uid: string, eu: Aparelho, depois: string | null)`: ao criar o documento, grava `depois` como `Timestamp`; ao atualizar, não mexe nele.
- `consultar` passa a devolver `decididoEm` (ISO ou null).

- [ ] **Step 1: Escrever os testes que falham** (emulador)

```ts
it('apagar tudo: registro, partes, cadastro e login somem, e a marca fica', …)   // depois: ler → null, lerParte rejeita, marca → { login: 'sai' }
it('quem entra de novo com a mesma conta Google é outra pessoa', …)              // uid diferente, consultar → situacao null, marca(uid novo) → null
it('a marca se lê sem login, e sem servidor rejeita em vez de dizer null', …)    // servidorParado(): ErroDaNuvem
it('login já apagado em outro aparelho conta como apagado', …)
it('bloqueada: marcar "fica" mantém cadastro e login; "sai" é recusado sem mudar nada', …)
it('confirmarConta com outra conta rejeita com auth/user-mismatch, e quem estava logado continua', …)
it('tomarVez com a data da marca cria o registro; sem ela, ou com outra, é recusado', …)
it('o `em` lido da marca volta idêntico em `depois`', …)                          // milissegundos não se perdem
```

- [ ] **Step 2: Ver falhar** — `pnpm regras:web`.
- [ ] **Step 3: Implementar.** `confirmarConta` liga `entrando` durante a janela, como `entrar`, e usa `reauthenticateWithPopup(u, google, browserPopupRedirectResolver)` com `login_hint` igual ao e-mail; no emulador, `emulador.confirmarComo(auth, pessoa)` com `reauthenticateWithCredential`, achando a pessoa de teste pelo e-mail. `marcar` passa por `gravar`, para não cruzar com um envio. `limparPartes` usa `writeBatch` no tamanho que a tarefa 2 aprovou. `apagarLogin` termina com a cópia do login apagada (`gravarCopia(null)`).
- [ ] **Step 4: Ver passar** — `pnpm regras:web`, `pnpm --filter @pf/web test`, `pnpm typecheck`.
- [ ] **Step 5: Commit** — `git commit -m "Marca, confirmação da conta e limpeza no Firebase"`

### Task 4: A cópia deste navegador

**Files:**
- Create: `apps/web/src/nuvem/copia-local.ts`, `apps/web/test/copia-local.test.ts`
- Modify: `apps/web/src/worker/armazem.ts`, `apps/web/test/apoio/armazem-falso.ts`
- Test: `apps/web/test/armazem.test.ts`

**Interfaces — Produces:**

```ts
// armazem.ts
export const chaveDaMarca = (conta: string): string => `${conta}/marca`
// Armazem.apagarConta: agora preserva `dono` e `marca`
// ArmazemDaAba ganha: chaves(): Promise<string[]>

// copia-local.ts — usado pela página, com o app fechado
export type CopiaLocal = {
  /** Contas com algo além de `dono` e `marca`, no IndexedDB ou no localStorage. Nunca `local` nem `delogocon`. */
  contas(): Promise<string[]>
  ler(uid: string): Promise<CopiaDaqui>
  /** Assume a conta, apaga tudo dela (bancos, preferências, conferência, cronômetro) e guarda `em` como data conhecida. */
  apagar(uid: string, em: string): Promise<void>
}
export function criarCopiaLocal(o: { armazem: ArmazemDaAba; memoria: Pick<Storage, 'length' | 'key' | 'getItem' | 'removeItem'> }): CopiaLocal
```

`temRegistros` olha só o IndexedDB. `aprender` (tarefa 1) usa o mesmo `apagar`: sem bancos, ele só tira as sobras e guarda a data. `dono` fica porque é ele que impede uma aba congelada de gravar por cima; é um número sorteado, sem dado da pessoa.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('apagar tira bancos, preferências, conferência e cronômetro, e guarda a data', …)
it('apagar os dados de Bruno não toca nos de Carla', …)
it('aba congelada que tenta gravar depois de apagar é recusada', …)           // outro armazém que era o dono
it('contas lista quem só tem localStorage, e ignora local, delogocon e quem só tem dono e marca', …)
it('Sair preserva a data conhecida: os registros feitos depois não são tomados por antigos', async () => {
  await copia.apagar(BRUNO, T1); await armazem.gravar(`${BRUNO}/pf-agente`, bytes); await armazem.apagarConta(BRUNO)
  expect(await copia.ler(BRUNO)).toEqual({ conhecida: T1, temRegistros: false })
})
it('se a gravação falhar, rejeita e a data conhecida não muda', …)
```

- [ ] **Step 2: Ver falhar** — `pnpm --filter @pf/web exec vitest run test/copia-local.test.ts test/armazem.test.ts`.
- [ ] **Step 3: Implementar.** Ordem em `apagar`: `assumir`, `apagarConta`, localStorage, e só então gravar a marca. Interrompido antes do fim, a próxima abertura apaga de novo.
- [ ] **Step 4: Ver passar** — o mesmo comando e `pnpm --filter @pf/web test`.
- [ ] **Step 5: Commit** — `git commit -m "Cópia local por conta: ler, apagar e lembrar a marca"`

### Task 5: O controlador apaga, retoma e percebe

**Files:**
- Modify: `apps/web/src/acesso/controle.ts`, `apps/web/src/acesso/nuvem.ts` (textos do erro)
- Test: `apps/web/test/controle.test.ts`

**Interfaces:**
- Consumes: tarefas 1, 3 e 4.
- Produces:

```ts
// TelaDeAcesso
| { tela: 'bloqueado'; pessoa: Pessoa; apagadoEm: string | null }
| { tela: 'apagando' }
/** `outro`: foi apagado em outro aparelho. `email` null quando ninguém está logado. */
| { tela: 'apagado'; em: string; outro: boolean; email: string | null }
| { tela: 'falta-terminar'; erro: string | null }
| { tela: 'nao-sei' }

// Controle
/** `erro`: nada foi apagado, e a janela mostra o motivo. null: a limpeza começou, e as telas são do controlador. */
apagar(): Promise<{ erro: string | null }>
/** De 'falta-terminar'. */
terminarDeApagar(): Promise<void>
/** De 'apagado'. */
irParaEntrada(): void
/** O que a janela de apagar vai dizer. */
quemSou(): 'comum' | 'bloqueada' | 'admin'

// OpcoesDoControle ganha
copia: CopiaLocal
concursos: string[]
// e abrir passa a ser
abrir(conta: ContaAberta & { marca: string | null }, confirmado: boolean, aviso?: string): Promise<void>

// nuvem.ts
export function mensagemDaConfirmacao(codigo: string, email: string): string
```

`mensagemDaConfirmacao`, sempre terminando em "Nada foi apagado.":

| Código | Texto |
|---|---|
| `popup-closed-by-user`, `cancelled-popup-request` | A janela do Google foi fechada antes de confirmar. Nada foi apagado. |
| `user-mismatch` | Você escolheu outra conta do Google. Confirme com {email}. Nada foi apagado. |
| `popup-blocked` | O navegador bloqueou a janela do Google. Libere os pop-ups deste site e tente de novo. Nada foi apagado. |
| `network-request-failed` | Sem internet. Confira a conexão e tente de novo. Nada foi apagado. |
| outro | Não consegui confirmar a sua conta. Tente de novo. Nada foi apagado. |

Marca que não gravou, com o servidor dizendo não: "O servidor recusou o pedido. Nada foi apagado."

- [ ] **Step 1: Escrever os testes que falham.** `passos` registra a ordem, como hoje.

| Teste | Esperado |
|---|---|
| liberada apaga | ordem `confirmarConta`, `marca`, `marcar sai`, `fechar`, `limparPartes`, `copia.apagar`, `apagarLogin`; tela `apagado`, `outro: false` |
| bloqueada apaga | `marcar fica`, sem `apagarLogin`; tela `bloqueado` com `apagadoEm` |
| administrador apaga | `marcar fica`; `abrir` de novo com `marca` nova e aviso "Os seus registros foram apagados." |
| janela fechada; outra conta | `erro` da tabela; nenhum `marcar`, `fechar` ou `copia.apagar` |
| ler a marca antes falha | `erro` "Sem internet…"; nada gravado |
| `marcar` recusado | `erro` do servidor; app continua aberto |
| `marcar` sem resposta, marca nova lida em seguida | segue como se tivesse dado certo |
| `marcar` sem resposta, marca ainda antiga ou nula | `fechar` e tela `nao-sei`, nunca "nada foi apagado" |
| de `nao-sei`, `conferirDeNovo` com a marca já no servidor | termina e mostra `apagado`, `outro: false` |
| `limparPartes` ou `apagarLogin` falha | tela `falta-terminar`; `terminarDeApagar` repete e chega a `apagado` |
| `terminarDeApagar` com `requires-recent-login` | chama `confirmarConta` e tenta mais uma vez |
| recarregar com marca `sai` e login válido | termina sozinho; falhando, `falta-terminar` |
| outro aparelho, marca desconhecida e login recusado | `copia.apagar`, tela `apagado`, `outro: true`, com o e-mail |
| ninguém logado, cópia de Bruno e marca de Bruno | tela `entrar`, depois `copia.apagar(bruno)` e `apagado` com `email: null`; a cópia de Carla, sem marca, fica |
| app aberto e marca `fica` desconhecida | `fechar`, `copia.apagar`, `abrir` com aviso "Os seus registros foram apagados em outro aparelho." |
| marca já conhecida | `copia.apagar` nunca é chamado |
| marca sem resposta | abre como hoje, com `marca` igual à conhecida; nada é apagado |
| `copia.apagar` rejeita | tela `falta-terminar`; o app não abre |
| textos por salvar no Bizu ao apagar | não aparecem em tela nenhuma depois |

- [ ] **Step 2: Ver falhar** — `pnpm --filter @pf/web exec vitest run test/controle.test.ts`.
- [ ] **Step 3: Implementar.** Tudo dentro de `naFila`. `conferir` lê `consultar` e `marca` em paralelo; `logado` é `consulta.tipo !== 'sem-login'`. Antes de `apagar-daqui` e `aprender` com login, `limparPartes`: recusado quer dizer que já há registro novo, e segue; sem resposta leva a `falta-terminar`. `outro` é falso quando `memoria` tem `delogocon/apagando` igual ao uid: gravado antes de `marcar`, tirado no fim. O pedido de acesso (`pedirAcesso`) nunca sai com marca `sai`.
- [ ] **Step 4: Ver passar** — o mesmo comando; os testes antigos do arquivo só mudam no que ganhou campo.
- [ ] **Step 5: Commit** — `git commit -m "Controlador apaga os dados, retoma e percebe a marca"`

### Task 6: O app aberto leva a data e percebe que sumiu

**Files:**
- Modify: `apps/web/src/nuvem/sincronizador.ts`, `app-aberto.ts`, `apps/web/src/main.tsx`
- Test: `apps/web/test/sincronizador.test.ts`, `app-aberto.test.ts`

**Interfaces:**
- Consumes: `Registros.tomarVez(uid, aparelho, depois)`, `criarCopiaLocal`, `CONCURSOS`, `abrir(conta, confirmado, aviso)`.
- Produces: `OpcoesDoSincronizador.depois: string | null`; `OpcoesDoAppAberto.conferirAcesso(): void` e `aviso?: string`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// sincronizador
it('toma a vez levando a data da marca', …)
it('com a vez aqui e o registro sumido da nuvem, conferir perde a vez em vez de criar outro', …)   // aoPerderAVez(null, …), tomarVez não é chamado
// app-aberto
it('registro sumido: pede para conferir o acesso', …)                 // conferirAcesso chamado só com vez nula
it('o aviso de abertura aparece uma vez, e não volta ao reabrir', …)
```

- [ ] **Step 2: Ver falhar** — `pnpm --filter @pf/web exec vitest run test/sincronizador.test.ts test/app-aberto.test.ts`.
- [ ] **Step 3: Implementar.** Em `conectar`, `if (!lido && comVez) throw new PerdeuAVez(null)`. Com a nuvem apagada à mão e sem marca, a pessoa vê a tela de sempre, e "Usar aqui" envia tudo. Se um teste atual contrariar isso, parar e avisar o usuário. Em `main.tsx`, criar `criarCopiaLocal({ armazem: armazemIndexedDb(), memoria: localStorage })` e ligar `conferirAcesso` a `controle.conferirDeNovo`.
- [ ] **Step 4: Ver passar** — `pnpm --filter @pf/web test` e `pnpm typecheck`.
- [ ] **Step 5: Commit** — `git commit -m "O app aberto percebe os dados apagados em outro aparelho"`

### Task 7: As telas

**Files:**
- Create: `apps/web/src/telas/textos-da-privacidade.ts`, `apps/web/src/telas/Privacidade.tsx`, `apps/web/test/textos-da-privacidade.test.ts`
- Modify: `apps/web/src/telas/Acesso.tsx`, `apps/web/src/telas/administracao/textos.ts`, `apps/web/src/main.tsx`, `apps/desktop/src/renderer/src/App.tsx`, `telas/Configuracoes.tsx`, `telas/Perfil.tsx`
- Test: `apps/web/test/administracao.test.ts`

**Interfaces:**
- Consumes: `Controle.apagar`, `terminarDeApagar`, `irParaEntrada`, `quemSou`.
- Produces:

```ts
// textos-da-privacidade.ts
export const oQueSome: Record<'comum' | 'bloqueada' | 'admin', { some: string[]; fica: string | null; nota: string | null }>
export const confirma = (digitado: string): boolean            // sem espaços nas pontas, maiúsculas ou minúsculas
// Privacidade.tsx
export function JanelaDoTexto(p: { aoFechar(): void })
export function JanelaDeApagar(p: { quem: 'comum' | 'bloqueada' | 'admin'; apagar(): Promise<{ erro: string | null }>; aoFechar(): void })
export function PrivacidadeDaConta(p: { quem: 'comum' | 'admin'; apagar(): Promise<{ erro: string | null }> })
// App.tsx e Configuracoes.tsx: propriedade privacidade?: ReactNode, no fim do cartão Conta
```

| Tela | Onde |
|---|---|
| 1a, 1b | `Acesso`, tela `entrar` |
| 2a, 2b, 3a, 3b, 3c, 6a | `PrivacidadeDaConta`, em Configurações |
| 3d, 3e, 3f, 3g, 3h | `Acesso`, telas novas; sem e-mail, 3h diz "Os dados de uma conta usada aqui foram apagados em {data}, em outro aparelho. A cópia que estava aqui também foi apagada." |
| 4a a 4c, 5a a 5d | `Acesso`, telas `aguardando` e `bloqueado` |
| 6b | aviso ao reabrir (tarefa 5) |
| 7a | `confirmacao('remover', …)`: "Só a própria pessoa pode apagá-los." depois de "…se você liberar a pessoa." |
| 7b | `Perfil`: com `recursos().nuvem`, "A foto fica guardada com os seus registros, na nuvem."; sem, a frase de hoje |

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('só APAGAR acende o botão', () => {
  for (const s of ['APAGAR', 'apagar', ' Apagar ']) expect(confirma(s)).toBe(true)
  for (const s of ['', 'APAGA', 'APAGAR TUDO', 'SIM']) expect(confirma(s)).toBe(false)
})
it('bloqueada e quem administra leem o que fica', () => {
  expect(oQueSome.bloqueada.fica).toBe('O seu nome, o seu e-mail e o bloqueio. Apagar os registros não libera o acesso.')
  expect(oQueSome.admin.fica).toBe('O seu login e a administração do app. As outras pessoas não são afetadas.')
  expect(oQueSome.comum.fica).toBeNull()
})
it('Remover diz quem pode apagar os registros', …)      // nas duas situações: bloqueada e as outras
```

- [ ] **Step 2: Ver falhar** — `pnpm --filter @pf/web exec vitest run test/textos-da-privacidade.test.ts test/administracao.test.ts`.
- [ ] **Step 3: Implementar.** Reaproveitar `Modal`, `Botao`, `PaginaDeAviso`. Durante a espera do Google, os botões e o campo ficam desativados, e Esc e o X não fecham (como `trocando` em `CopiaGuardada`). A chamada de `apagar` sai no próprio clique, sem `await` antes: é o que deixa o navegador abrir a janela. O campo tem 16 px, para o iPhone não ampliar a página. O foco vai ao título das páginas novas (`focar`).
- [ ] **Step 4: Ver passar** — `pnpm test` e `pnpm typecheck`.
- [ ] **Step 5: Olhar no navegador** — `pnpm dev:web`, comparando com a prévia nos dois temas, nas duas cores e a 390 px.
- [ ] **Step 6: Commit** — `git commit -m "Telas da privacidade: o que o app guarda e apagar os dados"`

### Task 8: Fumaças, novidades e documentos

**Files:**
- Modify: `apps/web/scripts/fumaca-web.mjs`, `fumaca-toque.mjs`, `apps/web/novidades.json`, `docs/decisoes.md`, o desenho e este plano (situação)

- [ ] **Step 1: Passos novos na `fumaca-web`**, com capturas nos dois temas, antes de "nenhum erro no console":
  1. O resumo está na entrada, e o texto completo abre e fecha com Esc.
  2. Carla apaga com o app aberto num segundo contexto: some da Administração de Ana; o segundo contexto, ao conferir, mostra `3h`; o IndexedDB e o localStorage dos dois não têm chave dela além de `dono` e `marca`.
  3. Carla entra de novo: cai em **Aguardando**, é liberada e começa sem nenhum registro.
  4. A primeira chamada `accounts:delete` é cortada (`page.route`): aparece **Falta terminar de apagar**; recarregar termina.
  5. Bruno bloqueado apaga: a tela diz a data, continua bloqueado, e recarregar não muda nada.
  6. Ana apaga, registra uma bateria, recarrega, sai e entra: a bateria nova continua, e a Administração também.
  7. Um contexto que estava fechado, com cópia de antes, abre e não devolve nada à nuvem: `registros` continua sem os concursos antigos.
- [ ] **Step 2: Passo novo na `fumaca-toque`:** no celular, com 390 × 500 (teclado aberto), a janela de apagar rola, e o campo e o botão são alcançáveis.
- [ ] **Step 3: Rodar** — `pnpm --filter @pf/web fumaca` e depois `pnpm --filter @pf/web fumaca:toque`. Esperado: "Tudo certo no chrome" nas duas. Olhar as capturas.
- [ ] **Step 4: Novidades** — versão `1.2.0`, `"data": null`: "Agora você vê o que o app guarda antes de entrar e em Configurações, no cartão Conta." (novidade), "Apagar meus dados: apague os seus registros e a sua conta quando quiser, em Configurações." (novidade), "O Perfil diz onde a foto fica guardada de verdade." (tipo `correcao`).
- [ ] **Step 5: `docs/decisoes.md`** — por que a marca se lê sem login, por que `dono` e `marca` ficam, por que as partes se apagam pelo nome.
- [ ] **Step 6: Rodar tudo** — `pnpm typecheck`, `pnpm test`, `pnpm regras:web`.
- [ ] **Step 7: Commit** — `git commit -m "Fumaça, novidades e decisões da privacidade"`

### Task 9: No ar (só a pedido do usuário)

- [ ] **Step 1:** Revisão do ramo inteiro e PR. Merge a pedido.
- [ ] **Step 2:** Publicar as regras: `pnpm --filter @pf/web exec firebase deploy --only firestore:rules --project <projeto de apps/web/.env.local>`. O site atual funciona com elas.
- [ ] **Step 3:** Datar a 1.2.0 e rodar `pnpm publicar:web`.
- [ ] **Step 4:** Com o usuário, no site real e com uma conta de teste **dele**: pedir acesso, liberar, registrar, apagar, conferir no console que `registros`, `partes`, `pessoas` e o login sumiram, e entrar de novo. É aqui que se confirma o que o emulador não prova: a janela do Google, o limite de consultas das regras no lote e os milissegundos da marca. Não testar com a conta de administrador do usuário: os registros dele seriam apagados.

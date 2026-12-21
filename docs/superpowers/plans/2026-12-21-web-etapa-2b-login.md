# Etapa 2, entrega B: login, Pessoas e Dossiês na web

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** na web, só usa o DelogoCon quem entrou com Google e foi liberado; o administrador libera, bloqueia e remove pessoas, e publica o dossiê de cada concurso, tudo pela própria página.

**Architecture:** quem decide é o Firebase, por regras do Firestore testadas no emulador; não há Cloud Functions. A página fala com o Firebase por uma interface só (`Nuvem`), e um controlador sem React decide entre abrir o app e mostrar uma tela de acesso, usando uma regra pura do `core-engine`. O Worker não conhece o Firebase: recebe a conta em `iniciar` e o dossiê publicado por um canal interno.

**Tech Stack:** o que já existe, mais `firebase` 13.5.1 (Auth e Firestore Lite), `@firebase/rules-unit-testing` 6.0.0 e `firebase-tools` 15.40.0 (os dois últimos só para desenvolvimento).

**Spec:** [desenho da etapa 2](../specs/2026-12-21-web-etapa-2-login-design.md), seções 3, 4, 5.1 (web), 6, 7, 8 e 9. A entrega A ([plano](2026-12-21-web-etapa-2a-dossie-arquivo.md)) já cumpriu o resto.

## Global Constraints

- Ramo `web-etapa-2b-login`, criado da `main` depois do merge da entrega A. Se ela ainda estiver aberta, crie de `web-etapa-2a-dossie`. Sem merge, push nem publicação sem pedido do usuário.
- **Repositório público:** nenhum e-mail ou uid de administrador, nenhuma chave e nenhum conteúdo de dossiê real em código, teste, documento, prévia, captura ou commit. Pessoas de teste usam `@exemplo.com`.
- Plano Spark. Nada de Cloud Functions, Storage nem outro serviço com cobrança.
- Só `apps/web` depende de `firebase`; o pacote do Windows não muda de tamanho nem ganha login.
- `core-engine` sem I/O: o "agora" chega por parâmetro. Regras escritas teste primeiro.
- Nenhuma tela pergunta "é web?": lê `window.pf.recursos`.
- 7 dias sem internet; conferência a cada 1 hora com o app aberto; aviso (não trava) acima de 10 pessoas; dossiê de até 900 KB.
- Falha de rede nunca é tratada como bloqueio, e bloqueio nunca é tratado como falha de rede.
- Interface em português do Brasil. Cores só pelos tokens; dois temas e duas cores (amarelo queimado e azul escuro); contraste mínimo 4,5:1.
- Os bancos da conta `local` (etapa 1) não passam para a conta nova e não são apagados.

## Review Focus

1. **Janela do Google fechada ou bloqueada pelo navegador:** fechar não mostra erro; bloqueio de pop-up diz o que fazer (tarefa 4).
2. **Login trocado em outra aba** (saiu, ou entrou com outra conta): a aba aberta grava, fecha e passa a mostrar a situação do login novo, sem misturar bancos (tarefa 4).
3. **Rede que não responde** (Wi-Fi de hotel, servidor lento): depois de 8 segundos vale a regra dos 7 dias; nunca aparece "Acesso bloqueado" (tarefas 3 e 4).
4. **Bloqueio com texto do Bizu que não conseguiu gravar:** o texto aparece na tela para copiar (tarefas 4 e 7).
5. **Dossiê publicado que não serve mais** (edital mudou, arquivo estragado): o concurso abre, e o que não serve é ignorado (tarefa 6).

## O que foi conferido antes de planejar (2026-12-21)

| Ponto | Resultado |
|---|---|
| Java do emulador | A [documentação](https://firebase.google.com/docs/emulator-suite/install_and_configure) pede Java 25, e o `firebase-tools` 16 recusa menos que isso. O **15.40.0 aceita o Java 21 deste computador**: testado fora do projeto com Auth e Firestore, em 7 segundos. Por isso a versão fica fixa, e ninguém precisa instalar Java agora. A 15 avisa que o suporte vai acabar |
| Cloud Functions | [Publicar exige o Blaze](https://firebase.google.com/docs/functions/get-started). O desenho não precisa delas |
| Cota grátis do Firestore | [1 banco por projeto, 1 GiB, 50 mil leituras e 20 mil gravações por dia](https://firebase.google.com/docs/firestore/quotas). Cada conferência gasta até 3 leituras do app, mais as das regras: 10 pessoas ficam muito longe do limite |
| Regras da tarefa 1 | Rascunho testado no emulador: ler o próprio cadastro que não existe, criar pendente, não se liberar, administrador liberar e publicar 899 KB |
| `localhost` no login | Projetos criados depois de 28/04/2025 [não incluem `localhost`](https://firebase.google.com/docs/auth/faq-and-troubleshooting) nos domínios autorizados: entra no roteiro |
| Sem rede no Firestore Lite | O erro vem com o código `unknown`, não `unavailable`. Por isso só uma leitura concluída conta como resposta; todo o resto é "sem resposta" |
| Login no emulador | A janela do Google carrega um script de `apis.google.com` mesmo no emulador. Os testes entram com credencial falsa, sem janela |

## O que só você pode fazer

Nada disto é necessário até a tarefa 8: as anteriores usam só o emulador, sem conta nenhuma. O passo a passo detalhado será o `docs/roteiro-firebase.md` (tarefa 8).

| Quando | O quê |
|---|---|
| Agora | Aprovar este plano |
| Tarefa 5 | Aprovar a prévia das telas |
| Tarefa 9 | Criar o projeto no Firebase, no plano Spark, sem Analytics |
| Tarefa 9 | Ligar o login Google e acrescentar `localhost` aos domínios autorizados |
| Tarefa 9 | Criar o Firestore, edição Standard, em `southamerica-east1` (**a região não muda depois**) |
| Tarefa 9 | Registrar o app da web e copiar as quatro chaves para `apps/web/.env.local` (fora do git) |
| Tarefa 9 | Publicar as regras (`firebase login` é seu) |
| Tarefa 9 | Entrar no app, copiar o seu identificador e criar `administradores/<uid>` no console |
| Tarefa 9 | Entrar com uma segunda conta Google e publicar os seus dossiês |

## Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `apps/web/firestore.rules`, `firebase.json` (novos) | Quem lê e escreve; portas do emulador |
| `apps/web/test-regras/` (novo) | Testes das regras, fora do `pnpm test` |
| `packages/core-engine/src/acesso.ts` (novo) | Regra de acesso |
| `packages/core-engine/src/dossie.ts` | Lista de tópicos para preencher |
| `packages/servicos/src/dossie.ts` (novo) | Conferência usada pelo canal e pela administração |
| `apps/web/src/acesso/nuvem.ts` (novo) | Interface `Nuvem` e tipos; sem Firebase |
| `apps/web/src/acesso/firebase.ts` (novo) | Único arquivo que importa `firebase` |
| `apps/web/src/acesso/emulador.ts` (novo) | Login de teste; não entra no pacote de produção |
| `apps/web/src/acesso/controle.ts` (novo) | Controlador: abre, fecha, confere, sai |
| `apps/web/src/main.tsx`, `ponte.ts`, `worker/index.ts`, `worker/sessao.ts` | Uma conta por Worker; dossiê publicado |
| `apps/web/src/telas/Acesso.tsx`, `telas/administracao/` (novos) | Telas |
| `apps/web/configuracao.ts`, `politica.ts` (novos), `vite.config.ts`, `index.html` | Chaves e política de conteúdo |
| `packages/servicos/src/canais.ts`, `apps/desktop/src/preload/index.ts` e telas comuns | `recursos.conta`, `recursos.administracao`, `contaSair` |

---

### Task 1: Regras do Firestore

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `apps/web/firestore.rules`, `apps/web/firebase.json`, `apps/web/vitest.regras.config.ts`, `apps/web/test-regras/regras.test.ts`
- Modify: `apps/web/package.json`, `package.json`, `.gitignore`, `pnpm-lock.yaml`

**Interfaces:**
- Produces: os documentos `pessoas/<uid>` (`nome`, `email`, `situacao`, `pedidoEm`, `decididoEm`), `administradores/<uid>` (vazio) e `dossies/<concurso>` (`arquivo`: o JSON da seção 5 em texto; `publicadoEm`); o comando `pnpm regras:web`.

O dossiê vai como **texto num campo só**: chega à pessoa igual ao que foi conferido, e não gera um índice por tópico.

- [ ] **Passo 1: dependências e comandos.** Em `apps/web`: `firebase@13.5.1`; de desenvolvimento, `firebase-tools@15.40.0` e `@firebase/rules-unit-testing@6.0.0`, versões exatas. Se o pnpm avisar de scripts de instalação bloqueados, deixe bloqueados (`allowBuilds: false`) e confira que o emulador sobe. Se recusar um pacote por ser recente, use `minimumReleaseAgeExclude`, como já se faz com o Vite. `firebase.json`: regras em `firestore.rules`; Auth em `127.0.0.1:9099`, Firestore em `127.0.0.1:8080`, `ui.enabled: false`, `singleProjectMode: true`. Script `regras`: `firebase emulators:exec --project demo-delogocon --only firestore "vitest run --config vitest.regras.config.ts"`; na raiz, `regras:web`. O prefixo `demo-` impede qualquer acesso a um projeto real. `.gitignore`: `firestore-debug.log` já cai em `*.log`; acrescente `.firebase/` e `.firebaserc`.
- [ ] **Passo 2: testes.** Contextos com `authenticatedContext(uid, { email, email_verified: true, firebase: { sign_in_provider: 'google.com', identities: {} } })`; os documentos de partida entram com `withSecurityRulesDisabled`. `ana` é administradora sem cadastro; `lia` liberada; `beto` bloqueado; `pia` pendente; `nina` sem cadastro. Um teste por linha:

| Quem | Pode | Não pode |
|---|---|---|
| Sem login | nada | ler `pessoas/lia`, `administradores/ana`, `dossies/pf-agente` |
| `nina` | ler `pessoas/nina` (não existe) e `administradores/nina`; criar-se `pendente` | criar-se `liberada`; criar com e-mail de outra pessoa; com campo a mais; sem `nome`; com nome vazio ou de 101 letras; com `pedidoEm` do próprio relógio; criar `pessoas/lia`; criar `administradores/nina` |
| `nina` com e-mail não verificado, ou com provedor `password` | nada | criar o próprio cadastro |
| `pia` | ler o próprio | ler dossiê; mudar a própria situação; apagar-se; listar `pessoas` |
| `beto` | ler o próprio | ler dossiê; criar de novo por cima; apagar-se |
| `lia` | ler o próprio e um dossiê | ler `pessoas/pia`; listar; publicar e apagar dossiê; ler `administradores/ana` |
| `ana` | listar e ler `pessoas`; liberar, bloquear e remover `pia`; ler, publicar, trocar e apagar dossiê | bloquear ou remover `pessoas/ana`; mudar `email` ou `nome` de alguém; pôr situação `pendente` ou `outra`; `decididoEm` do próprio relógio; criar administrador; publicar com campo a mais, `arquivo` que não é texto ou com mais de 921600 letras |
| Qualquer um | | ler ou escrever em `outra/coisa` |

- [ ] **Passo 3:** `pnpm regras:web`, com `firestore.rules` negando tudo. Esperado: falham os testes de "pode".
- [ ] **Passo 4: as regras:**

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function logado() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.firebase.sign_in_provider == 'google.com';
    }
    function admin() {
      return logado() && exists(/databases/$(database)/documents/administradores/$(request.auth.uid));
    }
    function liberada() {
      return logado() && get(/databases/$(database)/documents/pessoas/$(request.auth.uid)).data.situacao == 'liberada';
    }

    // Criado à mão no console: nenhuma regra deixa escrever aqui.
    match /administradores/{uid} {
      allow get: if logado() && request.auth.uid == uid;
    }

    match /pessoas/{uid} {
      allow get: if (logado() && request.auth.uid == uid) || admin();
      allow list: if admin();
      allow create: if logado() && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['nome', 'email', 'situacao', 'pedidoEm'])
        && request.resource.data.keys().hasAll(['nome', 'email', 'situacao', 'pedidoEm'])
        && request.resource.data.nome is string
        && request.resource.data.nome.size() >= 1 && request.resource.data.nome.size() <= 100
        && request.resource.data.email == request.auth.token.email
        && request.resource.data.situacao == 'pendente'
        && request.resource.data.pedidoEm == request.time;
      allow update: if admin() && request.auth.uid != uid
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['situacao', 'decididoEm'])
        && request.resource.data.situacao in ['liberada', 'bloqueada']
        && request.resource.data.decididoEm == request.time;
      allow delete: if admin() && request.auth.uid != uid;
    }

    match /dossies/{concurso} {
      allow get: if liberada() || admin();
      allow create, update: if admin()
        && concurso.matches('^[a-z0-9-]{1,40}$')
        && request.resource.data.keys().hasOnly(['arquivo', 'publicadoEm'])
        && request.resource.data.keys().hasAll(['arquivo', 'publicadoEm'])
        && request.resource.data.arquivo is string
        && request.resource.data.arquivo.size() <= 921600
        && request.resource.data.publicadoEm == request.time;
      allow delete: if admin();
    }
  }
}
```

- [ ] **Passo 5:** `pnpm regras:web` passa inteiro; `pnpm test` continua sem precisar do emulador. Commit: `Regras do Firestore com testes no emulador (web 2B, tarefa 1)`.

### Task 2: Regra de acesso e lista de tópicos

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `packages/core-engine/src/acesso.ts`, `packages/core-engine/test/acesso.test.ts`, `packages/servicos/src/dossie.ts`
- Modify: `packages/core-engine/src/dossie.ts`, `src/index.ts`, `test/dossie.test.ts`; `packages/servicos/src/index.ts`, `src/tratadores.ts`

**Interfaces:**
- Produces:

```ts
// core-engine/src/acesso.ts
export const DIAS_SEM_INTERNET = 7
export const CONFERIR_A_CADA_MS = 3_600_000
export type SituacaoDaPessoa = 'pendente' | 'liberada' | 'bloqueada'
export type Consulta =
  | { tipo: 'resposta'; administrador: boolean; situacao: SituacaoDaPessoa | null }  // null = sem cadastro
  | { tipo: 'sem-resposta' }
  | { tipo: 'sem-login' }            // o Firebase recusou o login guardado
export type UltimaConferencia = { em: string; administrador: boolean }
export type DecisaoDeAcesso = 'abrir' | 'aguardar' | 'bloquear' | 'entrar' | 'pedir-internet'
export function decidirAcesso(consulta: Consulta, ultima: UltimaConferencia | null, agora: string):
  { decisao: DecisaoDeAcesso; administrador: boolean; ultima: UltimaConferencia | null }
export function horaDeConferir(tentadaEm: string | null, agora: string): boolean
// core-engine/src/dossie.ts
export function listaParaDossie(concurso: string, edital: EditalDoDossie): object
// servicos/src/dossie.ts
export function conferirDossie(texto: string, concurso: { id: string; edital: Edital }, guardado: Dossie | null): ConferenciaDoDossie
```

`ultima` na saída é o que deve ficar guardado: `null` manda apagar.

- [ ] **Passo 1: testes de acesso**, com `agora = '2026-12-21T12:00:00.000Z'`, `antes(ms)` que devolve o instante anterior e `ok = { em: agora, administrador: false }`:

```ts
const resp = (situacao: SituacaoDaPessoa | null, administrador = false): Consulta => ({ tipo: 'resposta', administrador, situacao })
const SETE = 7 * 86_400_000

it('EX-81: liberada abre e renova a conferência', () =>
  expect(decidirAcesso(resp('liberada'), null, agora)).toEqual({ decisao: 'abrir', administrador: false, ultima: ok }))
it('EX-82: sem resposta, vale por 7 dias desde a última conferência', () => {
  const u = (ms: number) => ({ em: antes(ms), administrador: false })
  expect(decidirAcesso({ tipo: 'sem-resposta' }, u(SETE), agora)).toEqual({ decisao: 'abrir', administrador: false, ultima: u(SETE) })
  expect(decidirAcesso({ tipo: 'sem-resposta' }, u(SETE + 1), agora)).toEqual({ decisao: 'pedir-internet', administrador: false, ultima: u(SETE + 1) })
  expect(decidirAcesso({ tipo: 'sem-resposta' }, null, agora).decisao).toBe('pedir-internet')
})
it('EX-83: bloqueio vale na hora, e ficar sem internet depois não reabre', () => {
  const r = decidirAcesso(resp('bloqueada'), ok, agora)
  expect(r).toEqual({ decisao: 'bloquear', administrador: false, ultima: null })
  expect(decidirAcesso({ tipo: 'sem-resposta' }, r.ultima, agora).decisao).toBe('pedir-internet')
})
it('EX-84: sem cadastro ou sem login volta para Entrar', () => {
  expect(decidirAcesso(resp(null), ok, agora)).toEqual({ decisao: 'entrar', administrador: false, ultima: null })
  expect(decidirAcesso({ tipo: 'sem-login' }, ok, agora)).toEqual({ decisao: 'entrar', administrador: false, ultima: null })
})
it('EX-85: administrador abre em qualquer situação', () => {
  for (const s of [null, 'pendente', 'bloqueada', 'liberada'] as const)
    expect(decidirAcesso(resp(s, true), null, agora)).toEqual({ decisao: 'abrir', administrador: true, ultima: { em: agora, administrador: true } })
})
it('EX-86: pendente aguarda', () =>
  expect(decidirAcesso(resp('pendente'), ok, agora)).toEqual({ decisao: 'aguardar', administrador: false, ultima: null }))
it('relógio que voltou muito não dá prazo sem fim', () =>
  expect(decidirAcesso({ tipo: 'sem-resposta' }, { em: antes(-SETE - 1), administrador: false }, agora).decisao).toBe('pedir-internet'))
it('hora de conferir: nunca conferiu, ou passou 1 hora para qualquer lado', () => {
  expect([null, antes(3_600_000), antes(-3_600_000), antes(3_599_999)].map((t) => horaDeConferir(t, agora))).toEqual([true, true, true, false])
})
```

- [ ] **Passo 2: testes da lista**, em `dossie.test.ts`, com o edital inventado que já existe lá: `listaParaDossie('conc-x', edital)` traz `formato`, `concurso`, `editalVersao: 'v1'`, `instrucao`, `materias` (`{ id, nome, bloco, itens }`) e um tópico por tópico do edital, na ordem, como `{ id, materia: 'Matéria A', titulo, incidencia: '', documento: '', pagina: '', tema: '' }`. Preenchendo `a1` e tirando os outros, `lerDossie(JSON.stringify(...))` responde `ok: true`. O objeto devolvido não tem `itensPorMateria` nem `notaDoPeso`.
- [ ] **Passo 3:** `pnpm --filter @pf/core-engine test acesso dossie`. Esperado: falha por função inexistente.
- [ ] **Passo 4: implementar.** `instrucao`, texto fixo: "Preencha incidencia (alta, media ou baixa) e documento em cada tópico que o material mostrar que cai; pagina e tema são opcionais. Apague da lista os tópicos sem dado. Não mude id, formato, concurso nem editalVersao, e não invente tópicos. Se o material trouxer a quantidade de itens por matéria, acrescente itensPorMateria (um número por id de materias, fechando com a soma de cada bloco) e notaDoPeso, dizendo de onde veio. Responda só com o JSON.". `conferirDossie` é o corpo atual de `CANAIS.dossieConferir`, que passa a chamá-la; os testes de `tratadores.test.ts` seguem iguais.
- [ ] **Passo 5:** testes de `core-engine` e `servicos` e `pnpm typecheck` passam. Commit: `Regra de acesso e lista de tópicos para o dossiê (web 2B, tarefa 2)`.

### Task 3: Firebase na página, emulador e política de conteúdo

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `apps/web/src/acesso/nuvem.ts`, `src/acesso/firebase.ts`, `src/acesso/emulador.ts`, `src/acesso/pessoas-de-teste.ts`, `apps/web/configuracao.ts`, `apps/web/politica.ts`, `apps/web/.env.exemplo`, `apps/web/scripts/dev-emulador.mjs`, `apps/web/scripts/semear.mjs`
- Modify: `apps/web/vite.config.ts`, `index.html`, `package.json`, `tsconfig.json`; `package.json` (raiz), `.gitignore`
- Test: `apps/web/test/configuracao.test.ts`, `apps/web/test/nuvem.test.ts`, `apps/web/test-regras/nuvem-firebase.test.ts`

**Interfaces:**
- Consumes: tarefa 1; `Consulta` e `SituacaoDaPessoa` (tarefa 2).
- Produces:

```ts
// nuvem.ts
export type Pessoa = { uid: string; nome: string; email: string }
export type Cadastro = Pessoa & { situacao: SituacaoDaPessoa; pedidoEm: string; decididoEm: string | null }
export type Publicado = { arquivo: string; publicadoEm: string }   // instantes ISO em UTC
export type Nuvem = {
  usuario(): Promise<Pessoa | null>                       // espera a leitura do login guardado
  quandoMudar(fn: (p: Pessoa | null) => void): () => void
  entrar(teste?: PessoaDeTeste): Promise<Pessoa>          // rejeita com ErroDeLogin; `teste` só no emulador
  sair(): Promise<void>
  consultar(p: Pessoa): Promise<Consulta>                 // nunca rejeita; no máximo 8 s
  pedirAcesso(p: Pessoa): Promise<void>
  dossie(concurso: string): Promise<Publicado | null>     // null só com o servidor confirmando
  listarPessoas(): Promise<Cadastro[]>
  decidir(uid: string, situacao: 'liberada' | 'bloqueada'): Promise<void>
  remover(uid: string): Promise<void>
  publicarDossie(concurso: string, arquivo: string): Promise<void>
  retirarDossie(concurso: string): Promise<void>
}
export class ErroDeLogin extends Error { constructor(readonly codigo: string) }
export function mensagemDoLogin(codigo: string): string | null
// firebase.ts
/** Cada chamada cria um app do Firebase com nome próprio, para o teste ter várias pessoas ao mesmo tempo. */
export function nuvemDoFirebase(c: Configuracao, opcoes?: { emulador?: boolean; persistencia?: Persistence; portaDoFirestore?: number }): Promise<Nuvem>
// pessoas-de-teste.ts
export type PessoaDeTeste = { sub: string; nome: string; email: string }
export const PESSOAS_DE_TESTE: PessoaDeTeste[]   // Ana (administradora), Bruno, Carla; todas @exemplo.com
// configuracao.ts
export type Configuracao = { apiKey: string; authDomain: string; projectId: string; appId: string }
export function lerConfiguracao(env: Record<string, string | undefined>): Configuracao
// politica.ts
export function politica(p: { emulador: boolean; authDomain: string }): string
```

- [ ] **Passo 1: testes sem emulador.**
  - `mensagemDoLogin`: `auth/popup-closed-by-user` e `auth/cancelled-popup-request` → `null`; `auth/popup-blocked` → "O navegador bloqueou a janela do Google. Libere os pop-ups deste site e tente de novo."; `auth/network-request-failed` → "Sem internet. Confira a conexão e tente de novo."; `auth/unauthorized-domain` → "Este endereço não está autorizado no Firebase. Veja o roteiro de instalação."; outro → "Não consegui entrar com o Google. Tente de novo.".
  - `lerConfiguracao`: com as quatro variáveis `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` e `VITE_FIREBASE_APP_ID`, devolve os valores sem espaços em volta; faltando uma, lança `Falta VITE_FIREBASE_PROJECT_ID em apps/web/.env.local. Veja docs/roteiro-firebase.md.`; `authDomain` com `/`, espaço ou `;` é recusado (ele entra na política).
  - `politica`: no projeto real, `script-src` é o de hoje mais `https://apis.google.com`; `frame-src` é só `https://<authDomain>`; `connect-src` é `'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com`; não contém `127.0.0.1`. No emulador, `connect-src` é `'self' http://127.0.0.1:9099 http://127.0.0.1:8080`, sem nenhum endereço `https`. As outras diretivas ficam iguais às atuais do `index.html`.
- [ ] **Passo 2: testes com o emulador**, em `nuvem-firebase.test.ts` (o script `regras` passa a subir `auth,firestore`), usando `nuvemDoFirebase` com `emulador: true` e `inMemoryPersistence`. O `vitest.regras.config.ts` usa `mode: 'emulador'` e `fileParallelism: false`, porque os arquivos dividem o mesmo banco:
  1. `entrar(bruno)` → `consultar` dá `{ tipo: 'resposta', administrador: false, situacao: null }`; depois de `pedirAcesso`, `pendente`;
  2. a administradora lista, libera, e `consultar` de Bruno dá `liberada`; `listarPessoas` devolve datas ISO e `decididoEm` preenchido;
  3. publicar e `dossie('pf-agente')` devolve o mesmo texto; depois de retirar, `null`; `dossie` de quem está pendente rejeita;
  4. com `portaDoFirestore` numa porta fechada, `consultar` devolve `sem-resposta`;
  5. pessoa sem nome no Google: `nome` é o e-mail; nome de 150 letras é cortado em 100.
- [ ] **Passo 3:** rodar os dois conjuntos. Esperado: falham por módulo inexistente.
- [ ] **Passo 4: implementar `firebase.ts`.** `firebase/auth` com `initializeAuth(app, { persistence })` (`indexedDBLocalPersistence`, se a opção não vier), **sem** `popupRedirectResolver`: ele é passado a `signInWithPopup(auth, provider, browserPopupRedirectResolver)`, para `apis.google.com` só carregar no clique. Provedor com `prompt: 'select_account'`. Banco por `firebase/firestore/lite`, que só usa pedidos HTTP e não guarda cópia. `consultar` renova o login com `getIdToken()` e lê `administradores/<uid>` e `pessoas/<uid>` em paralelo. Só as duas leituras concluídas dão `resposta`; `auth/user-disabled`, `auth/user-token-expired`, `auth/user-not-found` e `auth/invalid-user-token` dão `sem-login`; qualquer outro erro, ou 8 segundos, dá `sem-resposta`. `setLogLevel('silent')` no Firestore: sem rede ele escreve erros no console.
- [ ] **Passo 5: modos.** `vite.config.ts` lê a configuração com `loadEnv` e troca `%POLITICA%` no `index.html`. Modo `emulador`: configuração fixa do projeto `demo-delogocon`, ignora `.env.local`. Modos `projeto` e `production`: `lerConfiguracao`, e a construção para se faltar chave. Modo `test`: não lê chave. O import de `emulador.ts` fica dentro de `if (import.meta.env.MODE === 'emulador')`, para sair do pacote de produção.

| Comando | O que faz |
|---|---|
| `pnpm dev:web` | `firebase emulators:exec --project demo-delogocon --only auth,firestore "node scripts/dev-emulador.mjs"`: semeia e abre o Vite com `--mode emulador`; ao fechar, tudo para |
| `pnpm dev:web:projeto` | `vite --mode projeto`, com `.env.local` |
| `pnpm build:web` | `vite build`, com `.env.local` |

  `semear.mjs` exporta `semear()`: cria Ana pelo endereço `accounts:signInWithIdp` do emulador, com credencial falsa, e grava `administradores/<localId>` com `Authorization: Bearer owner`. O login pela página com o mesmo `sub` cai no mesmo uid (conferido). `.env.exemplo` tem as quatro variáveis vazias; `.gitignore` ganha `!.env.exemplo` e `dist-*/`.
- [ ] **Passo 6:** `pnpm test`, `pnpm regras:web` e `pnpm typecheck` passam; `git check-ignore apps/web/.env.local` responde o caminho. Commit: `Firebase na página, com emulador e política de conteúdo (web 2B, tarefa 3)`.

### Task 4: Controlador de acesso e uma conta por Worker

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `apps/web/src/acesso/controle.ts`, `apps/web/test/controle.test.ts`
- Modify: `apps/web/src/main.tsx`, `src/ponte.ts`, `src/worker/index.ts`; `packages/servicos/src/canais.ts`; `apps/desktop/src/preload/index.ts`; `apps/web/test/ponte.test.ts`, `apps/desktop/test/recursos.test.ts`

**Interfaces:**
- Consumes: `Nuvem`, `Pessoa` (tarefa 3); `decidirAcesso`, `horaDeConferir` (tarefa 2).
- Produces:

```ts
// canais.ts, em Recursos
conta: { nome: string; email: string } | null   // Windows: null
administracao: boolean                          // Windows: false
// canais.ts, em ApiPf (fora de CANAIS)
contaSair(): Promise<Resposta<null>>            // no Windows responde "Disponível só no navegador."
// ponte.ts
export type ContaAberta = Pessoa & { administrador: boolean }
export function criarPonte(porta: Pick<Worker, 'postMessage' | 'addEventListener'>, o: { conta: ContaAberta; sair(): Promise<void>; recarregar?(): void }): Ponte
// Ponte.iniciar(tomar?) manda ao Worker [conta.uid, tomar]
// controle.ts
export type TelaDeAcesso = { naoSalvos: string[] } & (
  | { tela: 'entrar'; erro: string | null }
  | { tela: 'aguardando' | 'bloqueado' | 'precisa-de-internet'; pessoa: Pessoa })
export type Controle = {
  comecar(): Promise<void>
  entrar(teste?: PessoaDeTeste): Promise<void>
  conferirDeNovo(): Promise<void>
  /** a cada minuto e ao voltar para a aba: só confere se passou 1 hora */
  tique(): Promise<void>
  /** evento `online` do navegador: confere já */
  voltouInternet(): Promise<void>
  sair(): Promise<void>
}
export function criarControle(o: {
  nuvem: Nuvem
  memoria: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  agora(): string
  abrir(conta: ContaAberta, confirmado: boolean): Promise<void>
  /** grava, fecha o banco e encerra o Worker; devolve o que não gravou. Sem app aberto, devolve [] */
  fechar(): Promise<string[]>
  mostrar(t: TelaDeAcesso): void
  /** o servidor confirmou o acesso com o app já aberto */
  confirmado(): void
}): Controle
```

**Decisões:** um Worker por conta aberta; fechar o app grava, encerra o banco e chama `worker.terminate()`, o que também solta a trava de aba. Assim nenhum Worker vê duas contas. A última conferência fica no `localStorage`, em `<uid>/acesso`; valor ilegível conta como nenhuma.

- [ ] **Passo 1: testes do controlador**, com `Nuvem`, memória e relógio falsos. `abrir`, `fechar`, `mostrar` e `nuvem.sair` anotam a ordem das chamadas:
  1. sem login → `entrar`, sem consultar;
  2. login guardado e liberada → `abrir` com a conta e `confirmado: true`; `<uid>/acesso` guardado;
  3. login guardado sem cadastro → `nuvem.sair`, tela `entrar`, e `pedirAcesso` **não** é chamado;
  4. `entrar()` sem cadastro → `pedirAcesso` uma vez, consulta de novo, `aguardando`; administrador sem cadastro abre direto, sem pedir;
  5. `pedirAcesso` rejeita (cadastro criado em outra janela) → consulta de novo e segue a resposta;
  6. `entrar()` com `popup-closed-by-user` → `entrar` com `erro: null`; com `popup-blocked` → a mensagem da tarefa 3;
  7. app aberto e bloqueio na conferência → ordem `fechar`, `mostrar(bloqueado)`; os textos devolvidos por `fechar` chegam em `naoSalvos`;
  8. app aberto e removida → `fechar`, `nuvem.sair`, `entrar`;
  9. app aberto e `sem-resposta` dentro de 7 dias → nada fecha; no oitavo dia → `fechar` e `precisa-de-internet`;
  10. bloqueado e `conferirDeNovo` com liberada → `abrir`;
  11. `tique` antes de 1 hora não consulta; depois, consulta uma vez, mesmo se falhar; `voltouInternet` consulta sempre;
  12. `quandoMudar(null)` vindo de outra aba → `fechar` e `entrar`; com outro uid → `fechar` e a situação da conta nova, com o banco dela;
  13. `sair` → `fechar`, apaga `<uid>/acesso`, `nuvem.sair`, `entrar`; funciona sem internet;
  14. `tique`, `voltouInternet` e `sair` ao mesmo tempo → um de cada vez, e depois de `sair` nada reabre.
- [ ] **Passo 2: testes da ponte e dos recursos.** `iniciar(true)` manda `args: ['uid-1', true]`; `recursos` tem `prefixoLocal: 'uid-1/'`, `conta: { nome, email }` e `administracao` conforme a conta; `contaSair` chama `sair` e devolve `{ ok: true, valor: null }`. Em `recursos.test.ts`, os dois mapas ganham os campos novos.
- [ ] **Passo 3:** rodar. Esperado: falham.
- [ ] **Passo 4: implementar.** O controlador atende tudo numa fila só, e os avisos de `quandoMudar` causados por ele mesmo são ignorados comparando o uid na vez deles. No Worker, a primeira mensagem `iniciar` cria trava e sessão com `delogocon/<uid>`; uid fora de `/^[\w-]{1,128}$/` ou diferente do primeiro é recusado. Em `main.tsx`, `abrir` cria Worker, ponte e `window.pf`; os caminhos de hoje (outra aba, estragado, ceder, perder) continuam, ligados à ponte da vez, e `ceder` e `fechar` compartilham a gravação. `setInterval` de 1 minuto, `visibilitychange` e `online` chamam o controlador. Antes de haver banco, o tema segue `prefers-color-scheme`. As telas da tarefa 7 ainda não existem: por enquanto, `mostrar` escreve o nome da situação e botões simples.
- [ ] **Passo 5:** `pnpm test` e `pnpm typecheck`. Depois, com `pnpm dev:web`: entrar como Bruno, liberar pela API do emulador, usar, sair, entrar como Carla e conferir que o começo do uso aparece vazio. Commit: `Login, regra de acesso e contas separadas (web 2B, tarefa 4)`.

### Task 5: Prévia de design (aprovação do usuário)

Modelo: **Sonnet**, esforço alto. Pode ser feita em paralelo com as tarefas 1 a 4.

**Files:**
- Create: `docs/design/previas/acesso/index.html`

- [ ] **Passo 1:** prévia nos temas claro e escuro, com a troca de cor (amarelo queimado e azul escuro), no padrão de `docs/design/previas/dossie/index.html`, com pessoas inventadas:
  1. **Entrar**: normal, com erro e com texto do Bizu por copiar;
  2. **Aguardando liberação**: e-mail usado, "Conferir de novo", "Sair" e "Copiar meu identificador";
  3. **Acesso bloqueado** e **Precisa de internet**;
  4. **Pessoas**: as três listas da seção 4.1 do desenho, sem ninguém, acima de 10, e as confirmações de Bloquear e Remover;
  5. **Dossiês**: concurso sem e com dossiê, conferência, arquivo recusado e confirmação de "Retirar do ar";
  6. cartão **Conta** em Configurações, com nome, e-mail e "Sair", e o item **Administração** no menu.

  "Importar dossiê" e as telas sem dossiê já foram aprovadas na entrega A.
- [ ] **Passo 2: parar, mostrar ao usuário e pedir a aprovação.** Sem ela, a tarefa 7 não começa. Se um texto mudar aqui, vale o da prévia aprovada.
- [ ] **Passo 3:** commit: `Prévia do acesso e da administração aprovada (web 2B, tarefa 5)`.

### Task 6: O dossiê publicado chega ao concurso

Modelo: **Opus**, esforço médio.

**Files:**
- Create: `apps/web/src/acesso/dossie.ts`, `apps/web/test/dossie-publicado.test.ts`
- Modify: `packages/servicos/src/canais.ts` (`INTERNOS`), `apps/web/src/worker/sessao.ts`, `src/ponte.ts`, `src/main.tsx`, `apps/web/test/sessao.test.ts`

**Interfaces:**
- Consumes: `Nuvem.dossie`, `Publicado` (tarefa 3); `abrirDossieGuardado`, `guardarDossie`, `retirarDossie`, `lerDossieGuardado` (entrega A).
- Produces:

```ts
INTERNOS.dossie = 'web:dossie'   // args [concurso: string, publicado: Publicado | null] → { mudou: boolean }
Ponte.entregarDossie(concurso: string, publicado: Publicado | null): Promise<{ mudou: boolean }>
export function sincronizarDossie(nuvem: Pick<Nuvem, 'dossie'>, ponte: Pick<Ponte, 'api' | 'entregarDossie'>): Promise<void>  // nunca rejeita
```

- [ ] **Passo 1: testes da sessão:**
  1. entregar um dossiê → `concursoLer` traz a incidência, `guardadoEm` é o `publicadoEm`, e `avisar('motor')` acontece;
  2. o mesmo `publicadoEm` de novo → `{ mudou: false }`, sem gravação;
  3. `null` com um guardado → retirado; `null` sem guardado → `{ mudou: false }`;
  4. concurso que não é o aberto → `{ mudou: false }`, nada muda;
  5. arquivo que não é JSON, ou de outro concurso → `{ mudou: false }`, e o guardado continua;
  6. itens que não fecham com o edital → a incidência entra, os itens ficam os do edital;
  7. `incidencia_usuario` igual antes e depois.
- [ ] **Passo 2: testes de `sincronizarDossie`:** pede o dossiê do concurso `ativo` de `perfisLer`; se `nuvem.dossie` rejeitar, `entregarDossie` **não** é chamado (sem internet vale o guardado); se devolver `null`, é chamado com `null`.
- [ ] **Passo 3:** rodar. Esperado: falham.
- [ ] **Passo 4: implementar.** O Worker usa `abrirDossieGuardado`, que tolera edital mais novo, e não `lerDossie`, que recusaria o arquivo inteiro. Em `main.tsx`: ao abrir com o acesso confirmado, sincroniza antes de mostrar o app, esperando no máximo 3 segundos (passou disso, termina em segundo plano). Também sincroniza em `confirmado()`, o que cobre quem abriu sem internet, e depois de publicar ou retirar na administração. Trocar de concurso recarrega a página, então passa pelo mesmo caminho.
- [ ] **Passo 5:** `pnpm --filter @pf/web test`, `pnpm typecheck`. Commit: `Dossiê publicado chega ao banco do concurso (web 2B, tarefa 6)`.

### Task 7: Telas

Modelo: **Sonnet**, esforço alto. Só depois da aprovação da tarefa 5.

**Files:**
- Create: `apps/web/src/telas/Acesso.tsx`, `apps/web/src/telas/textos-nao-salvos.tsx`, `apps/web/src/telas/administracao/{index,Pessoas,Dossies,textos}.ts(x)`, `apps/web/test/administracao.test.ts`
- Modify: `apps/web/src/main.tsx`, `src/telas/AvisoDeAba.tsx`, `src/estilos-web.css`; em `apps/desktop/src/renderer/src`: `App.tsx`, `estado.tsx` (`Tela`), `componentes/navegacao.tsx`, `componentes/paleta.tsx`, `componentes/importar-dossie.tsx`, `telas/Configuracoes.tsx`; `apps/desktop/test/recursos.test.ts`

**Interfaces:**
- Consumes: `Controle`, `TelaDeAcesso` (tarefa 4); `Nuvem` (tarefa 3); `listaParaDossie`, `conferirDossie` (tarefa 2); `sincronizarDossie` (tarefa 6).
- Produces: `App({ administracao }: { administracao?: ReactNode })`; `Tela` ganha `'administracao'`; `Conferencia` exportada de `importar-dossie.tsx`, com `rodape?: string`; em `administracao/textos.ts`, `separarPessoas(lista: Cadastro[], eu: string): { aguardando; liberadas; bloqueadas }` e `resumoDeLiberadas(n: number): { texto: string; aviso: string | null }`.

A administração fica em `apps/web` e entra no `App` como conteúdo pronto, carregada com `lazy`: o Windows não leva a tela nem o Firebase.

| Onde | Texto |
|---|---|
| Entrar | "Entre com a sua conta Google. O administrador libera quem pode usar." · botão "Entrar com Google" |
| Aguardando | "Aguardando liberação" · "Você entrou como {e-mail}. O administrador precisa liberar o seu acesso." · "Conferir de novo", "Copiar meu identificador", "Sair" |
| Bloqueado | "Acesso bloqueado" · "O acesso de {e-mail} foi bloqueado pelo administrador. Os seus registros continuam neste navegador." |
| Precisa de internet | "Precisa de internet" · "Não consegui conferir o seu acesso, e a última conferência tem mais de 7 dias. Conecte-se e confira de novo. Os seus registros continuam aqui." |
| Conta, em Configurações | "Ao sair, os seus registros ficam neste navegador e voltam quando você entrar com esta conta." |
| Pessoas | "{n} de 10 liberadas" · acima de 10: "Passou das 10 pessoas previstas. Você pode continuar liberando." |
| Bloquear, confirmação | "{nome} deixa de usar o app e não consegue pedir de novo. Para desfazer, use Liberar. Os registros no navegador da pessoa não são apagados." |
| Remover, confirmação | "Apaga o cadastro de {nome}, que pode pedir acesso de novo. Os registros no navegador da pessoa não são apagados. Para impedir a volta, use Bloquear." |
| Dossiês, sem nenhum | "Nenhum dossiê publicado para este concurso." |
| Publicar, aviso | "Dossiê publicado: {n} tópicos com incidência." |
| Retirar do ar, confirmação | "O concurso volta a funcionar sem dossiê para todas as pessoas. O arquivo não fica guardado aqui." |
| Rodapé da conferência | "Os ajustes que cada pessoa fez em Edital continuam valendo mais que o dossiê." |

- [ ] **Passo 1: testes.** `separarPessoas` ordena os que aguardam por `pedidoEm`, do mais antigo, e os outros por nome, e deixa de fora quem está usando (o administrador não se libera, bloqueia nem remove). `resumoDeLiberadas(3)` → `3 de 10 liberadas`, sem aviso; `10` sem aviso; `11` com aviso. `itensNav`: com `administracao: true`, o último item é Configurações e o anterior é Administração; com `false`, a lista é a de hoje. Os textos das duas confirmações dizem o que apaga e o que não apaga.
- [ ] **Passo 2:** rodar. Esperado: falham.
- [ ] **Passo 3: telas de acesso** conforme a prévia, sobre `PaginaDeAviso`. Botão desativado durante o pedido; o foco vai para o título ao trocar de tela, e o erro usa `role="alert"`. `TextosNaoSalvos` sai de `AvisoDeAba` e aparece em qualquer tela de acesso com `naoSalvos`. No emulador, abaixo do botão, "Entrar como" com as pessoas de teste, vindo de `emulador.ts`. `estilos-web.css` ganha `@source` para `apps/web/src`, se as classes novas não saírem no pacote.
- [ ] **Passo 4: administração.** Pessoas relê a lista depois de cada ação e tem "Atualizar". Dossiês: escolhe o concurso, baixa `<concurso>.topicos.json` (`listaParaDossie`), escolhe o arquivo com `escolherArquivos`, confere contra o publicado (`conferirDossie`, com o publicado lido por `abrirDossieGuardado`) e publica `JSON.stringify` do dossiê devolvido por `lerDossie`, nunca o texto bruto. Se a leitura do publicado falhar, a tela diz isso e não deixa publicar, porque a comparação estaria errada. Erro de rede em qualquer ação: "Não consegui falar com o servidor. Nada foi mudado." só quando a gravação não foi enviada; se foi enviada sem resposta, "Não sei se foi salvo. Atualize para conferir.".
- [ ] **Passo 5:** `pnpm test`, `pnpm typecheck` e conferência na tela com `pnpm dev:web`, item a item contra a prévia, nos dois temas e nas duas cores; `pnpm dev` para ver que o Windows não ganhou menu nem cartão novo. Commit: `Telas de acesso, Pessoas e Dossiês (web 2B, tarefa 7)`.

### Task 8: Fumaça, documentos e roteiro

Modelo: **Sonnet**, esforço médio.

**Files:**
- Create: `docs/roteiro-firebase.md`
- Modify: `apps/web/scripts/fumaca-web.mjs`, `apps/web/package.json`; `apps/desktop/src/renderer/src/ajuda/artigos.ts`, `apps/desktop/test/recursos.test.ts`; `SPEC.md`, `README.md`, `CLAUDE.md`, `docs/decisoes.md`, desenho da etapa 2 (6.2)

- [ ] **Passo 1: construção da fumaça.** `fumaca` passa a rodar dentro de `firebase emulators:exec --only auth,firestore`. Constrói ao mesmo tempo `dist-emulador` (`--mode emulador`, usado na navegação) e `dist-conferencia` (produção, com chaves inventadas passadas pelo ambiente); nenhuma toca `dist`. Em `dist-conferencia`, nenhum arquivo contém `demo-delogocon`, `127.0.0.1:9099` ou `Entrar como`, nem casa com a busca de `incidenciaFonte` que já existe. Chamadas para fora continuam proibidas, menos para as portas 9099 e 8080 de `127.0.0.1`.
- [ ] **Passo 2: paradas novas**, antes e depois das atuais, que passam a rodar com Bruno já liberado:
  1. Bruno entra → Aguardando, com o e-mail; Ana entra em outro contexto do navegador, vê o pedido e libera; Bruno confere de novo e usa;
  2. Bruno não tem Administração no menu;
  3. Ana baixa a lista da PF, publica um dossiê inventado, montado em tempo de execução com ids da lista; Bruno recarrega e a página Concurso mostra o tema; Ana retira; Bruno recarrega e volta "Nenhum dossiê neste concurso.";
  4. Bruno registra uma bateria e sai; Carla, já liberada, entra **no mesmo navegador** e o Histórico está vazio; ela sai, Bruno volta e a bateria está lá;
  5. sem servidor (rotas das portas 9099 e 8080 abortadas): recarregar abre o app; com `<uid>/acesso` de 8 dias atrás, aparece Precisa de internet; liberadas as rotas, "Conferir de novo" abre. Os erros de rede do console contam como esperados só nesta parada;
  6. com o app aberto e texto novo no Bizu, Ana bloqueia; o evento `online` leva Bruno a Acesso bloqueado; Ana libera, "Conferir de novo" abre, e o texto está lá;
  7. Ana remove Bruno; ele volta para Entrar, e recarregar não cria pedido; clicar em entrar cria.
- [ ] **Passo 3: ajuda.** Artigos "Conta e acesso" (`requer: 'conta'`: sair, sem internet por 7 dias, duas contas no mesmo navegador, limites da seção 7) e "Administração" (`requer: 'administracao'`: liberar, bloquear × remover, publicar dossiê). Teste: no Windows, nenhum dos dois aparece.
- [ ] **Passo 4: `docs/roteiro-firebase.md`**, com um passo por linha de "O que só você pode fazer", na ordem, dizendo onde clicar e o que deve aparecer. Inclui: conferir na tela que o plano é Spark; onde fica cada uma das quatro chaves; publicar as regras com `pnpm --filter @pf/web exec firebase login` e `pnpm --filter @pf/web exec firebase deploy --only firestore:rules --project <id-do-projeto>`, ou colando o arquivo na aba Regras; criar `administradores/<uid>` com o id exato e sem campos; apagar o login de quem foi removido em Authentication; tirar `localhost` dos domínios quando houver endereço definitivo; nunca pôr e-mail, uid ou chave no repositório. Confira os nomes dos menus na documentação do dia.
- [ ] **Passo 5: SPEC e decisões.** SPEC: seção nova **6.27 Acesso na web**, com a regra e os `EX-81` a `EX-86`; **4.16 Administração**; 6.26 (dossiê publicado na web); 7 (documentos do Firestore); 11 (quem protege o quê e os limites da seção 7 do desenho); 12 (linha "Web — etapa 2"). README e CLAUDE.md: comandos novos. `decisoes.md`: `firebase-tools` 15.40.0 pelo Java 21, e o que fazer quando for preciso a 16 (instalar o Java 25); Firestore Lite; dossiê como texto; um Worker por conta; "sem resposta" para tudo o que não é leitura concluída. No desenho, 6.2: o Java 25 deixou de ser necessário por enquanto. Sem entrada em `novidades.json`.
- [ ] **Passo 6: tudo junto**, em paralelo onde não disputam porta: `pnpm test`, `pnpm typecheck`, `pnpm regras:web`; depois `pnpm --filter @pf/web fumaca`, a mesma com `CANAL=msedge`, e `pnpm --filter @pf/desktop fumaca`. Esperado: zero falhas. Commit: `Fumaça com duas contas, SPEC, ajuda e roteiro do Firebase (web 2B, tarefa 8)`.

### Task 9: Projeto real e revisão de segurança

Modelo: **Opus**, esforço alto.

- [ ] **Passo 1: revisão do ramo inteiro**, com atenção a: cada linha da tabela 6.1 do desenho contra `firestore.rules`; caminhos que abrem o app sem passar por `decidirAcesso`; gravação antes de fechar em bloqueio, remoção, saída e troca de conta; texto vindo do Firestore mostrado sempre como texto; política de conteúdo sem endereço sobrando. Corrija o que for real e rode de novo o passo 6 da tarefa 8.
- [ ] **Passo 2: busca de dados pessoais** em todos os commits do ramo: e-mail fora de `exemplo.com`, `AIza`, `.firebaseapp.com` que não seja `demo-delogocon` ou exemplo, e nomes de documentos dos dossiês reais. Esperado: nada.
- [ ] **Passo 3: parar.** Peça ao usuário que siga `docs/roteiro-firebase.md`. Não peça que cole chaves, e-mail ou uid na conversa.
- [ ] **Passo 4: conferência no projeto real, com o usuário**, em `pnpm dev:web:projeto` e também com `pnpm build:web` seguido de `pnpm --filter @pf/web preview`: a janela do Google abre sem erro de política no console; a conta dele passa por Aguardando e, com o documento criado, abre com Administração; a segunda conta pede, é liberada, usa, é bloqueada e removida; os dossiês dele são publicados e chegam à segunda conta. Se a política barrar algum endereço, acrescente só ele em `politica.ts`, com teste.
- [ ] **Passo 5:** commit das correções: `Revisão de segurança do login (web 2B, tarefa 9)`. Push e PR só com o pedido do usuário.

---

## Ordem e dependências

1 → 3 → 4 → 6 → 7 → 8 → 9. A 2 pode andar junto com a 1, e a 5 junto com as 1 a 4. A 7 espera a aprovação da 5.

## Decisões que tomei e você pode mudar

- `firebase-tools` preso na 15.40.0, para usar o Java 21. A alternativa é instalar o Java 25 e usar a 16.
- O administrador não aparece na lista de Pessoas nem entra na conta das 10.
- "Copiar meu identificador" aparece para todos em Aguardando liberação: a página não tem como saber quem será administrador, e o identificador sozinho não dá acesso a nada.
- O dossiê também é conferido de hora em hora, junto com o acesso, e não só ao abrir.
- Antes do login, o tema segue o do sistema, porque a preferência da pessoa está no banco dela.

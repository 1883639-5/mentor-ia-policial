# Etapa 3 da versão web: registros de estudo na nuvem

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Situação:** aprovado pelo usuário em 2026-12-22. Implementado e conferido no projeto real em 2026-12-22, com as regras do Firestore publicadas. Falta só publicar o site (tarefa 9, passo 5), a pedido do usuário.

**Goal:** cada pessoa entra com a conta Google em qualquer computador e encontra os próprios registros de estudo, que sobem sozinhos para o Firestore.

**Architecture:** o banco de cada concurso continua salvo inteiro no navegador; a cópia comprimida sobe em partes para um conjunto livre (`a`, `b` ou `c`), e uma transação troca o documento principal, conferindo a vez e a versão. As decisões são regras puras no `core-engine`. O Worker guarda, comprime e confere, sem conhecer o Firebase; um sincronizador na página, sem React e sem Firebase, põe tudo em ordem.

**Tech Stack:** o que já existe. Nenhuma dependência nova: `CompressionStream` e `crypto.subtle` são do navegador, e o Firestore Lite 13.5.1 já traz `runTransaction` e `Bytes`.

**Spec:** [desenho da etapa 3](../specs/2026-12-22-web-etapa-3-nuvem-design.md). Prévia aprovada: `docs/design/previas/nuvem/index.html`; os números de tela abaixo (`3a`, `4b`…) são os endereços dela (`index.html#3a`), e **os textos são os de lá**.

## Global Constraints

- Ramo `web-etapa-3-nuvem`, criado da ponta de `web-etapa-2b-login` (onde estão o desenho e este plano) ou da `main`, se ele já tiver entrado. **Antes de criar, confirme com o usuário que a decisão sobre reescrever o histórico daquele ramo já foi tomada.** Sem push, PR, merge nem publicação sem pedido dele.
- **Repositório público:** nenhum e-mail, uid, chave, nome de projeto do Firebase nem conteúdo de dossiê real em código, teste, documento, captura ou commit. Pessoas de teste usam `@exemplo.com`.
- Plano Spark. Nada de Cloud Functions nem Storage.
- Só `apps/web` depende de `firebase`, e só `acesso/firebase.ts` e `acesso/emulador.ts` o importam.
- `core-engine` sem I/O e sem `Date.now()`. Regras escritas teste primeiro, com o nome do `EX` no `it`.
- Nenhuma tela pergunta "é web?": lê `window.pf.recursos`. No Windows nada muda.
- Tempos: envio 20 s depois da última mudança, no máximo 5 min com uso contínuo, pelo menos 3 min entre envios; vez renovada a cada 3 min e vencida em 10 min. Parte de até 921.600 bytes, no máximo 20.
- Falha de rede nunca é tratada como nuvem vazia. "Salvo" só aparece com o servidor confirmando.
- O banco só tem dados de teste: não há migração de dados antigos além do que o desenho diz em 6.3.
- Interface em português do Brasil, cores só pelos tokens, dois temas e duas cores, contraste mínimo 4,5:1.

## Review Focus

1. **Internet que cai e volta no meio do envio**, inclusive depois de a transação valer e a resposta se perder: a próxima tentativa reconhece a própria versão e não pergunta "Qual dos dois vale?" (tarefa 5).
2. **Computador que dormiu com o app aberto** e acorda horas depois, com a vez já em outro: não envia por cima e mostra a tela 3b ou 3c (tarefa 6).
3. **Abrir o app em dois computadores sem registrar nada:** não gera envio nem pergunta, apesar de o motor mexer no banco (tarefa 4).
4. **Texto do Bizu por gravar** quando a vez é perdida, na hora de sair ou quando a nuvem é mais nova: grava antes de fechar, ou aparece para copiar (tarefa 6).
5. **Sair com pressa:** fechar a aba durante "Enviando antes de sair…" não apaga nada deste computador (tarefa 6).

## O que foi conferido antes de planejar (2026-12-22)

| Ponto | Resultado |
|---|---|
| Partes em bytes no Firestore Lite | No emulador: 921.600 bytes gravam em ~0,1 s e voltam inteiros; 921.601 são recusados |
| Regra da vez | Gravar parte antes de ter a vez, ou com outro `aparelho`, dá `permission-denied` |
| Transação no Lite | `runTransaction` funciona, com `serverTimestamp()` dentro de um mapa |
| Administrador sem cadastro | `liberada() \|\| admin()` funciona, mesmo com `liberada()` dando erro por falta do documento |
| Tamanho | Tabela da seção 4 do desenho |
| Leituras que escrevem | `desafiosLer` e `conquistasConferir` mudam o banco sozinhos; o motor e a abertura também |

## O que só você pode fazer

| Quando | O quê |
|---|---|
| Agora | Aprovar este plano |
| Antes da tarefa 1 | Decidir o que fazer com o histórico do ramo `web-etapa-2b-login` |
| Tarefa 9 | Publicar as regras do Firestore, **antes** do site |
| Tarefa 9 | Testar com a sua conta em dois computadores, ou em dois navegadores |
| Tarefa 9 | Mandar publicar o site |

## Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `packages/core-engine/src/nuvem.ts` (novo) | Regras puras e os tipos da nuvem |
| `packages/database/src/comparar.ts` (novo) | O que só existe em um de dois bancos |
| `apps/web/firestore.rules` | `registros` e `partes` |
| `apps/web/src/nuvem/registros.ts` (novo) | Interface `Registros` e erros; sem Firebase |
| `apps/web/src/acesso/firebase.ts` | Implementa `Registros` |
| `apps/web/src/worker/armazem.ts`, `perfis-web.ts`, `sessao.ts`, `index.ts` | Estado da nuvem junto do banco; exportar, receber, comparar, esquecer |
| `apps/web/src/worker/pacote.ts` (novo) | Comprimir, dividir, juntar e conferir |
| `apps/web/src/nuvem/sincronizador.ts` (novo) | A ordem das coisas |
| `apps/web/src/nuvem/aparelho.ts` (novo) | Identificador e nome deste navegador |
| `apps/web/src/main.tsx`, `ponte.ts`, `acesso/controle.ts` | Abrir, perder a vez e sair |
| `apps/web/src/telas/Nuvem.tsx` (novo), `DadosEstragados.tsx`, `Acesso.tsx`, `administracao/` | Telas de página inteira e textos |
| `apps/desktop/src/renderer/src/componentes/aviso-nuvem.tsx` (novo), `barra-topo.tsx`, `telas/Configuracoes.tsx` | Aviso na barra e cartão Conta |
| `packages/servicos/src/canais.ts`, `apps/desktop/src/preload/index.ts` | `recursos.nuvem` e as chamadas novas |

---

### Task 1: Regras puras da nuvem

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `packages/core-engine/src/nuvem.ts`, `packages/core-engine/test/nuvem.test.ts`
- Modify: `packages/core-engine/src/index.ts`, `SPEC.md` (nova seção 6.28)

**Interfaces:**
- Produces:

```ts
export const RENOVAR_VEZ_MS = 180_000
export const VEZ_VENCE_MS = 600_000
export const ENVIO = { quieto: 20_000, maximo: 300_000, intervalo: 180_000 }
export const PARTE_MAX = 921_600
export const PARTES_MAX = 20

export type Conjunto = 'a' | 'b' | 'c'
/** Instantes em ISO, UTC. `migracao` é o nome da última aplicada; `nome` é o computador ("Chrome no Windows"). */
export type CopiaNaNuvem = { versao: number; conjunto: Conjunto; partes: number; sha256: string; migracao: string; alteradoEm: string; salvoEm: string; nome: string }
export type ConcursoNaNuvem = { atual: CopiaNaNuvem; guardada: CopiaNaNuvem | null; guardadaEm: string | null }
export type Vez = { aparelho: string; nome: string; desde: string; vistoEm: string }
export type RegistroNaNuvem = { vez: Vez | null; ultimo: string; concursos: Record<string, ConcursoNaNuvem> }
/** `mudancas` só cresce, a cada mudança da pessoa. `guardarAnterior`: o próximo envio guarda o que está na nuvem (Começar de novo).
 * `enviando`: o último pacote exportado e ainda não confirmado; é como se reconhece um envio que valeu e cuja resposta se perdeu. */
export type EstadoLocal = {
  base: number | null; sujo: boolean; alteradoEm: string | null; mudancas: number; guardarAnterior: boolean
  enviando: { sha256: string; mudancas: number } | null
}

export type DecisaoDoConcurso = 'nada' | 'enviar' | 'baixar' | 'escolher' | 'app-antigo'
export function decidirConcurso(local: EstadoLocal | null, nuvem: CopiaNaNuvem | null, migracaoDoApp: string): DecisaoDoConcurso
export function vezLivre(vez: Vez | null, aparelho: string, agora: string): boolean
export function quandoEnviar(m: { primeira: string; ultima: string; envioAnterior: string | null }): string
export function conjuntoLivre(c: ConcursoNaNuvem | null): Conjunto
/** null: a nuvem não está mais como quem envia pensava (versão ou conjunto). */
export function publicar(c: ConcursoNaNuvem | null, nova: Omit<CopiaNaNuvem, 'versao'>, o: { base: number | null; guardarAnterior: boolean; agora: string }): ConcursoNaNuvem | null
export function guardarOutra(c: ConcursoNaNuvem, copia: Omit<CopiaNaNuvem, 'versao'>, agora: string): ConcursoNaNuvem | null
export function voltarParaGuardada(c: ConcursoNaNuvem, agora: string): ConcursoNaNuvem | null
```

- [ ] **Passo 1: testes.** `local(base, sujo)` e `nuvem(versao, migracao = '0015_x')` montam os objetos; `APP = '0015_x'`.

```ts
it('EX-87: a nuvem é mais nova e nada mudou aqui: baixa', () => expect(decidirConcurso(local(3, false), nuvem(4), APP)).toBe('baixar'))
it('EX-88: só este computador mudou: envia', () => expect(decidirConcurso(local(4, true), nuvem(4), APP)).toBe('enviar'))
it('EX-89: nada mudou: nada a fazer', () => expect(decidirConcurso(local(4, false), nuvem(4), APP)).toBe('nada'))
it('EX-90: os dois mudaram: a pessoa escolhe', () => {
  expect(decidirConcurso(local(3, true), nuvem(4), APP)).toBe('escolher')
  expect(decidirConcurso(local(null, true), nuvem(1), APP)).toBe('escolher') // banco de antes da nuvem
})
it('EX-91: um lado vazio', () => {
  expect(decidirConcurso(null, nuvem(4), APP)).toBe('baixar')
  expect(decidirConcurso(local(null, true), null, APP)).toBe('enviar')
  expect(decidirConcurso(local(4, false), null, APP)).toBe('enviar') // apagada à mão no console
  expect(decidirConcurso(local(null, false), null, APP)).toBe('nada') // recém-criado, sem mudança da pessoa
  expect(decidirConcurso(null, null, APP)).toBe('nada')
})
it('EX-92: salvo por uma versão mais nova do app', () => {
  for (const l of [null, local(3, true), local(4, false)]) expect(decidirConcurso(l, nuvem(4, '0016_y'), APP)).toBe('app-antigo')
})
it('EX-93: a vez vale por 10 minutos sem sinal', () => {
  const v = (ms: number) => ({ aparelho: 'casa', nome: 'Chrome no Windows', desde: antes(ms), vistoEm: antes(ms) })
  expect(vezLivre(null, 'note', agora)).toBe(true)
  expect(vezLivre(v(0), 'casa', agora)).toBe(true)
  expect(vezLivre(v(600_000), 'note', agora)).toBe(false)
  expect(vezLivre(v(600_001), 'note', agora)).toBe(true)
})
it('EX-94: envia 20 s depois da última mudança, no máximo em 5 min, com 3 min entre envios', () => {
  expect(quandoEnviar({ primeira: t(0), ultima: t(0), envioAnterior: null })).toBe(t(20))
  expect(quandoEnviar({ primeira: t(0), ultima: t(295), envioAnterior: null })).toBe(t(300))
  expect(quandoEnviar({ primeira: t(0), ultima: t(0), envioAnterior: t(-10) })).toBe(t(170))
})
it('EX-95: o envio usa o conjunto livre, e a escolha guarda o outro lado', () => {
  const c1 = publicar(null, copia('a'), { base: null, guardarAnterior: false, agora })!
  expect(c1).toMatchObject({ atual: { versao: 1, conjunto: 'a' }, guardada: null })
  const c2 = publicar(c1, copia('b'), { base: 1, guardarAnterior: true, agora })!
  expect(c2).toMatchObject({ atual: { versao: 2, conjunto: 'b' }, guardada: { versao: 1, conjunto: 'a' }, guardadaEm: agora })
  expect(conjuntoLivre(c2)).toBe('c')
  expect(voltarParaGuardada(c2, agora)).toMatchObject({ atual: { versao: 3, conjunto: 'a' }, guardada: { versao: 2, conjunto: 'b' } })
  expect(guardarOutra(c1, copia('b'), agora)).toMatchObject({ atual: { versao: 1, conjunto: 'a' }, guardada: { conjunto: 'b' } })
})
it('publicar recusa versão que mudou e conjunto ocupado', () => {
  expect(publicar(c1, copia('b'), { base: null, guardarAnterior: false, agora })).toBeNull()
  expect(publicar(c1, copia('a'), { base: 1, guardarAnterior: false, agora })).toBeNull()
})
```

Mais dois: sem `guardarAnterior`, a guardada que já havia continua; data estragada em `vistoEm` conta como vez livre. `guardarOutra` dá `versao: 0` à cópia guardada, que nunca foi a atual.

- [ ] **Passo 2:** `pnpm --filter @pf/core-engine test`. Esperado: falha por `nuvem` não existir.
- [ ] **Passo 3:** escreva as funções. `app-antigo` é conferido primeiro (`nuvem.migracao > migracaoDoApp`, comparação de texto).
- [ ] **Passo 4:** passa. Escreva a SPEC 6.28 com as tabelas 5.2 e 5.3 do desenho e a lista `EX-87…95`.
- [ ] **Passo 5:** commit `Regras da nuvem dos registros (SPEC 6.28, web 3, tarefa 1)`.

### Task 2: O que só existe em cada lado

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `packages/database/src/comparar.ts`, `packages/database/test/comparar.test.ts`
- Modify: `packages/database/src/index.ts`, `src/web.ts`

**Interfaces:**
- Produces:

```ts
export type EstudoDeUmLado = { em: string; titulo: string; tipo: 'bateria' | 'simulado' | 'tempo'; questoes: number | null; minutos: number; tipoDeEstudo: string | null }
export type SoDeUmLado = { estudos: EstudoDeUmLado[]; flashcards: number; erros: number; bizus: string[] }
export function soDesteLado(este: SqliteBruto, outro: SqliteBruto): SoDeUmLado
```

`titulo` é a matéria, ou o título do simulado. Os dois bancos chegam já migrados.

- [ ] **Passo 1: testes**, nos dois motores, como os outros do pacote. Partem de um banco copiado para dois:
  - iguais: `{ estudos: [], flashcards: 0, erros: 0, bizus: [] }` dos dois lados;
  - uma bateria só em um: aparece com matéria, `tipo: 'bateria'`, `questoes` = certas + erradas + brancos, e o outro lado continua vazio;
  - um simulado de três matérias vira **uma** linha, com o total de questões;
  - tempo sem placar: `tipo: 'tempo'`, `questoes: null`, `tipoDeEstudo` preenchido;
  - bateria editada em um lado (mesmo id, placar diferente): aparece nos dois, cada um com o seu placar;
  - sessão com `source = 'arena'` não entra em `estudos`; `flashcards` conta `arena_reviews` pelo id;
  - Bizu alterado: o título do assunto aparece no lado com `editado_em` mais novo, ou no único que o tem;
  - `estudos` do mais novo para o mais antigo.
- [ ] **Passo 2:** falha; **Passo 3:** implemente lendo cada tabela dos dois lados e comparando por id em memória (`ATTACH` não serve: são dois bancos em memória separados); **Passo 4:** `pnpm --filter @pf/database test` passa.
- [ ] **Passo 5:** commit `Comparação de dois bancos do mesmo concurso (web 3, tarefa 2)`.

### Task 3: Firestore: regras e acesso

Modelo: **Opus**, esforço alto.

**Files:**
- Modify: `apps/web/firestore.rules`, `apps/web/test-regras/regras.test.ts`, `apps/web/src/acesso/firebase.ts`
- Create: `apps/web/src/nuvem/registros.ts`, `apps/web/test-regras/registros-firebase.test.ts`

**Interfaces:**
- Consumes: os tipos da tarefa 1.
- Produces:

```ts
// apps/web/src/nuvem/registros.ts
export type Aparelho = { id: string; nome: string }
export class PerdeuAVez extends Error { constructor(readonly vez: Vez | null) }
/** Tudo rejeita com ErroDaNuvem quando a nuvem não atende: 8 s para ler o principal, 30 s para o resto. */
export type Registros = {
  /** null só com o servidor confirmando que não existe */
  ler(uid: string): Promise<RegistroNaNuvem | null>
  /** Sempre toma; quem decide se pode é `vezLivre` ou o clique em "Usar aqui". Cria o documento se faltar. */
  tomarVez(uid: string, eu: Aparelho): Promise<RegistroNaNuvem>
  /** Rejeita com PerdeuAVez. */
  renovarVez(uid: string, aparelho: string): Promise<void>
  /** Não faz nada se a vez já é de outro. */
  liberarVez(uid: string, aparelho: string): Promise<void>
  gravarParte(uid: string, aparelho: string, onde: { concurso: string; conjunto: Conjunto; n: number }, dados: Uint8Array): Promise<void>
  lerParte(uid: string, onde: { concurso: string; conjunto: Conjunto; n: number }): Promise<Uint8Array>
  /** Transação: confere a vez (PerdeuAVez) e aplica `mudar`; null de `mudar` não grava nada e volta como null. Renova a vez. */
  trocar(uid: string, aparelho: string, concurso: string, mudar: (c: ConcursoNaNuvem | null) => ConcursoNaNuvem | null): Promise<ConcursoNaNuvem | null>
}
```

`nuvemDoFirebase` passa a devolver `Nuvem & { registros: Registros }`. `ultimo` recebe o concurso de `trocar`. Cópia com `salvoEm: ''` é gravada com `serverTimestamp()`; as datas voltam em ISO.

- [ ] **Passo 1: testes das regras**, com as pessoas que já existem no arquivo:

| Quem | Pode | Não pode |
|---|---|---|
| Sem login, `nina`, `pia`, `beto` | nada | ler ou criar o próprio `registros/<uid>`; gravar parte |
| `lia`, `ana` | ler o próprio, mesmo inexistente; criar; atualizar; com a vez, gravar e reescrever `pf-agente-a-0` e `prf-c-19` com 921.600 bytes; ler parte | ler, criar ou gravar parte no de outra pessoa; apagar o principal ou uma parte; listar partes; campo a mais no principal ou na parte; faltar `vez`, `ultimo` ou `concursos`; parte com 921.601 bytes; `dados` em texto; `aparelho` diferente do da vez; gravar parte com `vez: null`; nomes `pf-agente-d-0`, `pf-agente-a-20`, `pf-agente-a-01` |

- [ ] **Passo 2:** `pnpm regras:web`. Esperado: falham os de "pode".
- [ ] **Passo 3: as regras**, dentro de `match /databases/…`:

```
match /registros/{uid} {
  function dona() { return logado() && request.auth.uid == uid && (liberada() || admin()); }
  allow get: if dona();
  allow create, update: if dona()
    && request.resource.data.keys().hasOnly(['vez', 'ultimo', 'concursos'])
    && request.resource.data.keys().hasAll(['vez', 'ultimo', 'concursos']);
  // só grava parte quem está com a vez: um computador que a perdeu não estraga o envio do outro
  match /partes/{parte} {
    allow get: if dona();
    allow create, update: if dona()
      && parte.matches('^[a-z0-9-]{1,40}-[abc]-(1?[0-9])$')
      && request.resource.data.keys().hasOnly(['dados', 'aparelho'])
      && request.resource.data.dados is bytes
      && request.resource.data.dados.size() <= 921600
      && request.resource.data.aparelho == get(/databases/$(database)/documents/registros/$(uid)).data.vez.aparelho;
  }
}
```

- [ ] **Passo 4: testes do acesso** (`registros-firebase.test.ts`, no emulador, com dois aparelhos da mesma pessoa): ler inexistente dá `null`; tomar, renovar, outro toma, renovar rejeita com `PerdeuAVez` e `vez.nome` do outro; parte vai e volta idêntica; `trocar` grava e devolve ISO; `trocar` de quem perdeu a vez rejeita sem gravar; `mudar` que devolve `null` não grava; `liberarVez` de quem não a tem não tira a do outro; servidor parado rejeita com `ErroDaNuvem` no prazo, nunca `null`.
- [ ] **Passo 5:** implemente; `pnpm regras:web` e `pnpm test` passam. Commit `Registros no Firestore, com regras e testes no emulador (web 3, tarefa 3)`.

### Task 4: O Worker guarda o estado da nuvem

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `apps/web/src/worker/pacote.ts`, `apps/web/test/pacote-da-nuvem.test.ts`
- Modify: `apps/web/src/worker/armazem.ts`, `perfis-web.ts`, `sessao.ts`, `index.ts`, `apps/web/src/ponte.ts`; os testes de cada um

**Interfaces:**
- Consumes: `EstadoLocal`, `PARTE_MAX`, `PARTES_MAX` (tarefa 1); `soDesteLado` (tarefa 2).
- Produces:

```ts
// armazem.ts: `junto` entra na mesma transação
gravar(chave: string, dados: Uint8Array, junto?: { chave: string; dados: Uint8Array }): Promise<void>
/** Tudo o que começa com `<conta>/`, menos o dono da aba. */
apagarConta(conta: string): Promise<void>

// pacote.ts
export type Pacote = { partes: Uint8Array[]; sha256: string }
export class PacoteEstragado extends Error {}
export function empacotar(banco: Uint8Array): Promise<Pacote>             // gzip; sha256 do comprimido; mais de 20 partes: Error
export function desempacotar(partes: Uint8Array[], sha256: string): Promise<Uint8Array>  // PacoteEstragado

// sessao.ts e ponte.ts, com os mesmos nomes. Valem com o banco aberto ou fechado, menos as marcadas.
export type Exportado = Pacote & { migracao: string; alteradoEm: string; mudancas: number }
estados(): Promise<Record<string, EstadoLocal>>                            // só concursos com banco guardado
/** Grava `enviando` antes de responder. Rejeita se o banco não abre: cópia estragada não sobe por cima da boa. */
exportar(concurso: string): Promise<Exportado>
/** `sujo` só vira falso se `mudancas` ainda for a do pacote. Limpa `enviando`. */
enviado(concurso: string, versao: number, mudancas: number): Promise<void>
receber(concurso: string, partes: Uint8Array[], copia: { sha256: string; versao: number }): Promise<void>   // só fechado
comparar(concurso: string, partes: Uint8Array[], sha256: string): Promise<{ aqui: SoDeUmLado; nuvem: SoDeUmLado }>
trazerDeNovo(concurso: string): Promise<void>                              // só fechado: apaga banco e estado
escolherUltimo(concurso: string): Promise<void>                            // só se este navegador ainda não tem registro
esquecer(): Promise<void>                                                  // só fechado: apagarConta
```

O estado fica em `<conta>/<concurso>/nuvem`, em JSON. `iniciar` se divide em dois pedidos da ponte: `pegar(tomar): Promise<'minha' | 'outra-aba'>` (trava de aba e `assumir`) e `iniciar(): Promise<EstadoInicial>`, sem `outra-aba`. `Aviso` ganha `'mudou'`: a pessoa mudou algo e já está gravado.

- [ ] **Passo 1: testes do pacote:** vai e volta idêntico com 0,4 MB e com 3 MB de bytes aleatórios (4 partes, todas até 921.600); `sha256` errado, parte faltando e parte trocada de ordem dão `PacoteEstragado`; mais de 20 partes rejeita com "Os registros deste concurso passaram do tamanho que a nuvem aceita.".
- [ ] **Passo 2: testes do armazém:** banco e estado caem juntos quando a transação falha; `apagarConta('x')` não toca em `xy/…` nem em `x/dono`.
- [ ] **Passo 3: testes da sessão:**
  - **abrir não suja:** abrir, concluir o começo, `enviado`, encerrar, reabrir 10 dias depois, chamar **todos** os canais de leitura (lista escrita no teste, com `desafiosLer`, `conquistasConferir` e `briefingMotor`), `acordar`: `sujo` continua falso e nenhum `'mudou'` sai;
  - registrar bateria: `sujo`, `alteradoEm` = agora, `mudancas` + 1, um aviso `'mudou'`;
  - dossiê publicado que chega (`INTERNOS.dossie`) não suja;
  - `enviado` com `mudancas` antiga: `base` nova e `sujo` ainda verdadeiro;
  - gravação que falha: o estado volta junto com o banco;
  - banco guardado sem estado: `{ base: null, sujo: true, alteradoEm: null, mudancas: 0, guardarAnterior: false, enviando: null }`; `exportar` usa a hora da exportação quando `alteradoEm` é nulo;
  - `receber` troca o banco e deixa `sujo: false`, `base: versao`; com bytes que não abrem como banco, rejeita e o anterior continua;
  - `receber`, `trazerDeNovo` e `esquecer` com o banco aberto rejeitam;
  - `recomecar` cria o banco vazio já com `sujo: true`, `guardarAnterior: true` e a `base` de antes; `enviado` limpa `guardarAnterior`;
  - `exportar` de concurso que não é o aberto lê a cópia guardada, e rejeita se ela estiver estragada;
  - `exportar` deixa `enviando` gravado, e ele sobrevive a encerrar e abrir de novo.
- [ ] **Passo 4:** implemente. `salvar(daPessoa: boolean)` no gerenciador: `chamar` passa verdadeiro, menos para `desafiosLer`, `conquistasConferir` e `INTERNOS.dossie`; motor, `acordar`, abertura e `trocar` passam falso. `comparar` migra em memória a cópia que veio da nuvem.
- [ ] **Passo 5:** `pnpm --filter @pf/web test` e `pnpm typecheck` passam. Commit `Estado da nuvem junto do banco no Worker (web 3, tarefa 4)`.

### Task 5: Sincronizador

Modelo: **Opus**, esforço alto.

**Files:**
- Create: `apps/web/src/nuvem/sincronizador.ts`, `apps/web/src/nuvem/aparelho.ts`, `apps/web/test/sincronizador.test.ts`, `apps/web/test/aparelho.test.ts`

**Interfaces:**
- Consumes: tarefas 1, 3 e 4.
- Produces:

```ts
// aparelho.ts
/** Guardado em `delogocon/aparelho` no localStorage; sem localStorage, vale só para esta página. */
export function esteAparelho(memoria: Pick<Storage, 'getItem' | 'setItem'>, userAgent: string): Aparelho   // nome: "Chrome no Windows"; senão "Outro navegador"

// sincronizador.ts
export type DoWorker = Pick<Ponte, 'estados' | 'exportar' | 'enviado' | 'receber' | 'comparar' | 'escolherUltimo'>
export type Abertura =
  | { tipo: 'abrir' }
  | { tipo: 'outro-computador'; nome: string; salvoEm: string | null }
  | { tipo: 'escolher'; concurso: string; aqui: Lado; nuvem: Lado }
  | { tipo: 'app-antigo' }
  | { tipo: 'sem-registros' }
export type Lado = { alteradoEm: string | null; so: SoDeUmLado }
export type EstadoDaNuvem = {
  fase: 'salvo' | 'falta' | 'enviando' | 'offline' | 'recusado'
  /** último envio confirmado */
  salvoEm: string | null
  /** do concurso aberto */
  guardada: { nome: string; alteradoEm: string; guardadaEm: string } | null
}
export type Sincronizador = {
  /** Com o banco fechado. `tomar`: a pessoa clicou em "Usar aqui". */
  preparar(o: { comServidor: boolean; tomar: boolean }): Promise<Abertura>
  /** Rejeita sem mudar nada; depois de resolver, chame `preparar` de novo. */
  escolher(concurso: string, lado: 'aqui' | 'nuvem'): Promise<void>
  /** Com o banco aberto: liga os relógios. */
  comecar(concurso: string): void
  mudou(): void
  /** Aba escondida, "Tentar agora". */
  enviarJa(): Promise<void>
  /** Aba de volta ou internet de volta: 'reabrir' quando é preciso fechar o banco e chamar `preparar`. */
  conferir(): Promise<'segue' | 'reabrir'>
  /** true: a nuvem confirmou tudo, e nada mudou desde então */
  enviarTudo(): Promise<boolean>
  tudoNaNuvem(): Promise<boolean>   // o que há aqui está na nuvem, pelo que se leu dela nesta abertura? decide se sair apaga
  /** Envia o que falta e troca a atual com a guardada; depois, feche o banco e chame `preparar`. */
  voltarCopia(concurso: string): Promise<void>
  /** Para os relógios. `liberar`: também solta a vez. */
  parar(o: { liberar: boolean }): Promise<void>
  estado(): EstadoDaNuvem
}
export function criarSincronizador(o: {
  uid: string; aparelho: Aparelho; registros: Registros; worker: DoWorker; migracaoDoApp: string
  agora(): string
  /** devolve como cancelar */
  esperar(ms: number, fn: () => void): () => void
  aoMudar(e: EstadoDaNuvem): void
  aoPerderAVez(vez: Vez | null, faltaEnviar: boolean): void
  /** Uma tentativa automática descobriu que a nuvem mudou: o mesmo que `conferir` responder 'reabrir'. */
  aoReabrir(): void
}): Sincronizador
```

**A ordem de `preparar`:** `estados()`; `ler`; reconhecer o envio cuja resposta se perdeu; se alguma cópia da nuvem é de app mais novo, `app-antigo`; se a vez não está livre e não é para tomar, `outro-computador` (`salvoEm` é o maior entre os concursos); `tomarVez`; decidir com o registro que `tomarVez` devolveu; baixar o que for `baixar`; o primeiro `escolher` vira a pergunta; `abrir`. Os que são `enviar` sobem depois de `comecar`. Navegador sem nenhum banco recebe `escolherUltimo(registro.ultimo)`.

**A ordem do envio:** `exportar`; `gravarParte` de cada parte no conjunto livre; `trocar` com `publicar`; `enviado`. Um envio por vez.

- [ ] **Passo 1: testes**, com `Registros` e Worker falsos em memória e relógio de mentira. Um por linha:
  - as oito linhas da tabela 5.2 do desenho;
  - `ler` que falha: com banco aqui, `abrir`; sem nenhum, `sem-registros`. Com `comServidor: false`, o mesmo, sem chamar a nuvem;
  - baixar com `sha256` errado: tenta mais uma vez e depois age como nuvem sem resposta; o banco daqui não muda;
  - dois concursos com dois lados: pergunta um, depois o outro;
  - `escolher('aqui')`: envia com `guardarAnterior`, e a nuvem antiga vira a guardada. `escolher('nuvem')`: sobe o daqui como guardada, depois `receber`. Falha em qualquer parte: rejeita, e nem banco nem estado daqui mudam;
  - tempos do envio de `EX-94` com `esperar`; `enviarJa` ignora os 3 minutos;
  - cair entre duas partes e cair antes de `trocar`: a versão da nuvem não muda, e o próximo envio dá certo;
  - **`trocar` valeu e a resposta se perdeu:** `preparar` e a tentativa seguinte leem o registro, encontram `atual.sha256` igual ao de `enviando` e chamam `enviado` com a versão da nuvem, antes de decidir qualquer coisa. Não perguntam nada, mesmo com a página recarregada no meio;
  - mudança durante o envio: termina em `falta`, não em `salvo`, e outro envio é marcado;
  - `renovarVez` a cada 3 minutos; `PerdeuAVez` em `renovarVez`, `trocar` ou `gravarParte` recusada chama `aoPerderAVez` uma vez só, com `faltaEnviar` certo, e para os relógios;
  - `fase`: rede que falha dá `offline`; `recusado` da nuvem dá `recusado`; os dois tentam de novo em 3 minutos;
  - `conferir`: vez de outro, nuvem mais nova ou dois lados dão `reabrir`; sem resposta dá `segue`; aberto sem servidor e agora com resposta, toma a vez livre e segue;
  - `enviarTudo` com mudança chegando durante o envio envia de novo antes de responder `true`; nuvem que falha dá `false`;
  - `voltarCopia` troca as duas e falha sem mudar nada.
- [ ] **Passo 2:** falham; **Passo 3:** implemente; **Passo 4:** `pnpm --filter @pf/web test` passa.
- [ ] **Passo 5:** commit `Sincronizador dos registros (web 3, tarefa 5)`.

### Task 6: Ligar ao app: abrir, perder a vez e sair

Modelo: **Opus**, esforço alto.

**Files:**
- Modify: `apps/web/src/main.tsx`, `apps/web/src/ponte.ts`, `apps/web/src/acesso/controle.ts`, `packages/servicos/src/canais.ts`, `apps/desktop/src/preload/index.ts`; `apps/web/test/controle.test.ts`, `ponte.test.ts`, `apps/desktop/test/recursos.test.ts`
- Create: `apps/web/src/nuvem/app-aberto.ts` (o `abrirApp` de `main.tsx`, que já é grande), `apps/web/src/telas/Nuvem.tsx`, `apps/web/test/app-aberto.test.ts`

**Interfaces:**
- Consumes: `Sincronizador`, `Abertura`, `EstadoDaNuvem` (tarefa 5). O tipo `EstadoDaNuvem` passa a morar em `canais.ts`, porque as telas o usam.
- Produces:

```ts
// canais.ts
Recursos: { nuvem: boolean }                       // false no Windows
ApiPf: {
  contaSair(mesmoAssim?: boolean): Promise<Resposta<{ saiu: boolean }>>   // saiu: false = falta enviar, e nada mudou
  nuvemLer(): EstadoDaNuvem | null                 // null no Windows
  aoMudarNuvem(fn: (e: EstadoDaNuvem) => void): () => void
  nuvemEnviar(): Promise<Resposta<null>>
  nuvemVoltarCopia(): Promise<Resposta<null>>      // dando certo, o app fecha e abre de novo
}
// controle.ts
sair(mesmoAssim?: boolean): Promise<boolean>
OpcoesDoControle: { prepararSaida(): Promise<boolean>; fechar(o?: { sair: boolean }): Promise<string[]> }
// telas/Nuvem.tsx
export type TelaDaNuvem =
  | { tela: 'buscando' } | { tela: 'sem-registros' } | { tela: 'app-antigo' }
  | { tela: 'outro-computador'; nome: string; salvoEm: string | null }
  | { tela: 'passou'; vez: Vez | null; faltaEnviar: boolean; salvoEm: string | null }
  | { tela: 'escolher'; concurso: string; aqui: Lado; nuvem: Lado }
export function Nuvem(p: { t: TelaDaNuvem; naoSalvos: string[]; acoes: AcoesDaNuvem }): ReactNode
export type AcoesDaNuvem = { usarAqui(): Promise<void>; conferir(): Promise<void>; escolher(lado: 'aqui' | 'nuvem'): Promise<void>; sair(): Promise<void> }
```

Nesta tarefa, `Nuvem.tsx` tem só título e botões, para o fluxo ser testado; o visual vem na 7.

**Abrir:** `pegar` (aba) → `preparar` → `iniciar` → `comecar` → dossiê → app na tela. "Buscando" só aparece se `preparar` passar de 400 ms em navegador sem banco.

**Sair, com o app aberto:** `gravarPendencias` → `enviarTudo` (até 30 s) → se falhar e não for `mesmoAssim`, devolve `false` com o app como estava → fecha o banco → `esquecer` e limpeza do `localStorage`, só se `enviarTudo` deu certo → `parar({ liberar: true })` → sai da conta. Pelas telas de `Nuvem`, sair só apaga se nenhum `EstadoLocal` estiver `sujo` e todas as `base` forem as versões da nuvem lidas nesta abertura.

**Limpeza do `localStorage`:** as chaves `<uid>/…`, menos as de cronômetro (`<uid>/pf.cronometro…`) com tempo por registrar.

- [ ] **Passo 1: testes do controlador:** sair com `prepararSaida` verdadeiro fecha com `{ sair: true }` antes de `nuvem.sair`; com falso, devolve `false`, não fecha e não sai; com `mesmoAssim`, fecha sem apagar; bloqueio, remoção e troca de conta em outra aba fecham **sem** apagar.
- [ ] **Passo 2: testes de `app-aberto`**, com ponte, sincronizador e `mostrar` falsos: a ordem de abrir; outra aba vem antes de outro computador; `reabrir` e perder a vez gravam as pendências antes de fechar, e o texto que não gravou chega em `naoSalvos`; a vez perdida mostra `passou` com `faltaEnviar` certo; voltar à aba depois de horas chama `conferir` antes de `acordar`; `esquecer` nunca é chamado antes de `enviarTudo` responder `true`; cronômetro com tempo sobrevive à saída.
- [ ] **Passo 3:** implemente. `visibilitychange` escondida chama `gravarPendencias` e `enviarJa`; visível e `online` chamam `conferir`. `beforeunload` continua como é.
- [ ] **Passo 4:** `pnpm test`, `pnpm typecheck` e `pnpm --filter @pf/desktop fumaca` passam. Commit `Nuvem ligada à abertura, à vez e à saída (web 3, tarefa 6)`.

### Task 7: Telas da prévia

Modelo: **Sonnet**, esforço alto. Prévia já aprovada; não há outra a fazer.

**Files:**
- Create: `apps/desktop/src/renderer/src/componentes/aviso-nuvem.tsx`, `apps/web/src/telas/textos-da-nuvem.ts`, `apps/web/test/textos-da-nuvem.test.ts`
- Modify: `apps/web/src/telas/Nuvem.tsx`, `DadosEstragados.tsx`, `Acesso.tsx`, `administracao/textos.ts`, `apps/web/test/administracao.test.ts`; `apps/desktop/src/renderer/src/componentes/barra-topo.tsx`, `telas/Configuracoes.tsx`

**Interfaces:**
- Consumes: tudo o que a tarefa 6 produz.
- Produces: `quandoFoi(iso: string, agora: string): string` ("hoje, às 14h32", "ontem, às 21h04", "21/12, às 21h04", no fuso de São Paulo) e `linhasDoLado(so: SoDeUmLado, agora: string): { titulo: string; detalhe: string }[]`.

- [ ] **Passo 1: testes dos textos:** as três formas de `quandoFoi`, com a virada do dia em São Paulo; "Bateria de 20 questões · ontem, 20h10"; "1 flashcard respondido" e "12 flashcards respondidos"; "1 Bizu alterado: Crase"; lado vazio dá a frase de `4c`.
- [ ] **Passo 2: aviso na barra** (`1a` a `1e`), à esquerda do tempo do bloco, só com `recursos().nuvem`. Ícones `CloudCheck`, `CloudUpload` e `CloudOff`. O texto some abaixo de 1.100 px, e o `aria-label` traz a frase inteira. Clicar abre Configurações. `falta` diz "O que você acabou de fazer sobe em poucos minutos". A mudança de fase não é anunciada pelo leitor de tela, menos `offline` e `recusado` (`role="status"`).
- [ ] **Passo 3: páginas inteiras** (`2a` a `4d`) com `PaginaDeAviso`; a de escolha tem 760 px. Lados como `radio` num `fieldset`; "Continuar" desativado até escolher. Lista com mais de 8 estudos mostra 8 e "e mais N".
- [ ] **Passo 4: cartão Conta** (`5a` a `6b`): situação, "Tentar agora", cópia guardada com confirmação, "Enviando antes de sair…" e a janela "Ainda falta enviar". A cópia guardada diz "O lado que não ficou valendo em 22/12: **Chrome no Windows**, até 21/12, às 21h04", porque "Este computador", da prévia, estaria errado em outro computador.
- [ ] **Passo 5: textos que mudam** (`7a` a `7d`). "Trazer da nuvem" só aparece quando a nuvem tem aquele concurso; chama `trazerDeNovo` e abre de novo. Se havia mudança por enviar, a tela diz que ela se perde. "Começar de novo" passa a dizer que o que está na nuvem vira a cópia guardada.
**Vindo da tarefa 6:** `Nuvem.tsx` e o cartão Conta já funcionam, só com título, texto simples e botões ("Sair mesmo assim" inclusive). `escolher` rejeita quando a nuvem não confirma, e é aí que entra `4d`. Depois de `nuvemVoltarCopia` o app inteiro é montado de novo: o aviso `5e` precisa ser mostrado pelo app que abre, não pela tela que chamou.

- [ ] **Passo 6:** confira as 26 situações contra a prévia nos dois temas e nas duas cores, com teclado, a 1.280 e a 720 px. `pnpm test` e `pnpm typecheck` passam. Commit `Telas da nuvem dos registros (web 3, tarefa 7)`.

### Task 8: Fumaça, SPEC, ajuda e roteiro

Modelo: **Sonnet**, esforço médio.

**Files:**
- Modify: `apps/web/scripts/fumaca-web.mjs`, `SPEC.md` (4.16, 6.27, 7, 11, 12), `docs/decisoes.md`, `docs/roteiro-firebase.md`, `apps/desktop/src/renderer/src/ajuda/artigos.ts`, `README.md`, se falar de dados só no navegador

- [ ] **Passo 1: fumaça**, com dois contextos do Playwright para a mesma pessoa (dois computadores). Paradas novas:
  1. registra no primeiro, espera "Salvo", abre no segundo com "Usar aqui": a bateria está lá;
  2. o primeiro, ao voltar para a aba, mostra "passou para outro computador";
  3. sem rede (bloqueando as chamadas à porta do Firestore) nos dois, uma bateria em cada; com a rede de volta, "Qual dos dois vale?" lista só a de cada lado; escolhe um; a cópia guardada aparece em Conta; volta a ela;
  4. sair apaga: o IndexedDB não tem mais chaves da conta, e entrar de novo traz tudo;
  5. sair sem rede mostra "Ainda falta enviar", e "Sair mesmo assim" mantém os dados;
  6. bytes estragados: "Trazer da nuvem" recupera;
  7. removida e liberada de novo: os registros voltam num navegador limpo.

  **Medido ao fim da tarefa 6:** só duas paradas antigas mudam. A de bytes estragados deve estragar só a chave que termina em `/pf-agente`: hoje estraga também `/pf-agente/nuvem`, e aí o app pergunta qual lado vale. A última precisa aceitar os 403 do Firestore nas paradas de bloqueio e de remoção.

  As paradas antigas de sair e de trocar de conta mudam com a regra nova. Para não esperar minutos, a fumaça usa o esconder da aba, que envia na hora.
- [ ] **Passo 2:** `pnpm --filter @pf/web fumaca` passa no Chrome e com `CANAL=msedge`.
- [ ] **Passo 3: textos.** SPEC 7: tabela dos documentos novos, sem a frase "nenhum registro de estudo sai do navegador". SPEC 11: o limite "limpar os dados do site apaga os registros" vira os limites da seção 7 do desenho. SPEC 12: linha **Web — etapa 3**. Ajuda: "Conta e acesso" e o trecho "Não há cópia de segurança" explicam a nuvem, a vez, a escolha, a cópia guardada e que o administrador pode ver os registros pelo console. Roteiro: publicar as regras antes do site; apagar à mão os registros de alguém (documento **e** a subcoleção `partes`); onde ver o uso do dia. Decisões: um bloco com as medições.
- [ ] **Passo 4:** commit `Fumaça, SPEC, ajuda e roteiro da nuvem (web 3, tarefa 8)`.

**Vindo da tarefa 7:** as telas estão prontas. No ramo, `preview_start` sobe o servidor da pasta principal: para ver o app daqui é preciso uma configuração em `.claude/launch.json` com `pnpm -C <worktree> dev:web`. Para simular falta de internet no navegador, recusar o `fetch` à porta 8080; o Firestore Lite lê por `batchGet`, com o caminho no corpo, e não no endereço. `localhost` e `outro.localhost` têm armazenamentos separados e servem de dois computadores. Depois de voltar à cópia guardada, "Salvo às" mostra a hora em que aquela cópia subiu, não a da troca.

### Task 9: Revisão final e projeto real

Modelo: **Opus**, esforço alto, em sessão nova.

- [x] **Passo 1:** revisão do ramo inteiro com superpowers:requesting-code-review, com foco em **perda de dados** (toda ordem de queda entre gravar, enviar, trocar e apagar) e em **segurança** (regras, mistura de contas, dado pessoal no repositório).
- [x] **Passo 2:** `pnpm test`, `pnpm typecheck`, `pnpm regras:web`, `pnpm --filter @pf/web fumaca` e `pnpm --filter @pf/desktop fumaca`, um depois do outro. Todos passam.
- [x] **Passo 3 (usuário):** publicar as regras pelo roteiro, seção 5.
- [x] **Passo 4 (usuário, com ajuda):** com `pnpm dev:web:projeto`, a mesma conta em dois navegadores: registrar, passar a vez, ficar sem internet e escolher, sair e voltar. Conferir no console o tamanho e o uso do dia.
- [ ] **Passo 5:** só a pedido do usuário, `pnpm publicar:web`.

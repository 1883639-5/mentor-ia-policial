# Google Agenda: plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:executing-plans (ou superpowers:subagent-driven-development) e siga tarefa a tarefa. Os passos usam `- [ ]`.

**Situação:** aprovado em 2026-12-23. Execução em sequência numa sessão nova (superpowers:executing-plans), com uma revisão independente no final, depois de a fase 4 entrar na `main`. A Tarefa 1 pode vir antes.

**Objetivo:** mandar os blocos com hora do cronograma para uma agenda própria do app no Google Agenda da pessoa e mantê-la certa.

**Arquitetura:** o motor monta a lista de eventos desejados e compara com o que está na agenda, em funções puras. O Worker entrega essa lista por um canal. A página, que é quem tem o login, pede a chave ao Google e faz as chamadas. A chave vive só na memória da página; as escolhas e o resumo do último envio ficam em `settings`.

**Tecnologia:** TypeScript, Vitest, Firebase Auth (já em uso), Google Calendar API v3 por `fetch`, React + Tailwind v4, Playwright. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-23-google-agenda-design.md`. **Prévia aprovada:** `docs/design/previas/agenda/index.html`. Leia os dois antes de começar.

## Restrições gerais

- **Só comece com a fase 4 (horários fixos) na `main`.** A Tarefa 1 é exceção: não depende dela e pode ser feita antes. Ramo `google-agenda`. O primeiro commit leva o desenho, a prévia e este plano.
- Só a versão web. Não mexer em `apps/desktop/src/main`, `src/preload` nem `apps/desktop/novidades.json`. O recurso novo é **opcional** no tipo (`agenda?: boolean`), para o Windows não precisar mudar.
- Sem migração, sem mudança em `firestore.rules`, sem servidor e sem plano pago.
- Permissão pedida: só `https://www.googleapis.com/auth/calendar.app.created`. Nenhuma mais larga, nem como saída para um erro.
- **A chave de acesso nunca é gravada nem escrita em log:** nem `settings`, nem `localStorage`, nem IndexedDB, nem mensagem de erro, nem argumento de canal.
- `core-engine` sem I/O: o "agora" chega por parâmetro. Datas no fuso `America/Sao_Paulo`.
- Teste primeiro. EX-148 a EX-160 têm o mesmo nome no `it`. Confira antes se a numeração continua livre.
- Interface em português do Brasil. Cores só por tokens, menos as amostras das cores do Google. Dois temas, duas cores, contraste mínimo 4,5:1. Alvo de toque mínimo: 44 px.
- Os testes automáticos nunca falam com o Google. Só a Tarefa 1 e a conferência final usam a conta do usuário, com ele.
- Publicar, abrir PR e dar push só a pedido do usuário. Nos commits, adicione arquivos pelo caminho.

## Armadilhas do código atual

- **A janela do Google só abre dentro do clique.** Peça a chave antes de qualquer `await` (ver `confirmarConta` em `controle.ts` e `fotoEscolher` em `ponte.ts`).
- **O login mora na página, e o banco, no Worker.** As chamadas ao Google ficam na página; o Worker só monta a lista.
- **Gravar o resumo do envio também avisa que algo mudou** (`mudou`). O envio automático compara antes de chamar o Google; se a lista for igual, não faz nada. Sem isso, entra em laço.
- **`AUTOMATICOS` (`worker/sessao.ts`) lista os canais que não contam como mudança da pessoa.** `agendaGravar` fica fora dela: o identificador da agenda precisa chegar à nuvem, senão outro aparelho cria uma segunda agenda.
- **A virada do dia chega pelo aviso `motor`, não por `mudou`.** A situação é relida nos dois; o envio automático vale para os dois.
- **A política de conteúdo bloqueia endereço novo** (`apps/web/politica.ts`), e o teste do emulador exige que ela não tenha `https:`.
- **`reauthenticateWithPopup` mexe no estado do login.** Siga `confirmarConta`: `entrando = true`, e `acertar()` no fim se houve aviso perdido.
- **Refazer troca o id de todos os cards.** Se a comparação só olhar o id, tudo é apagado e recriado a cada Refazer.
- **`salvarConfig` só aceita chaves que existem em `CONFIG_PADRAO`.**

## Foco da revisão

Situações que os exemplos do desenho não cobrem, da mais provável à menos provável. Cada uma tem teste na tarefa indicada.

1. Dois cliques em Atualizar, ou um clique durante o envio automático: um envio só (Tarefa 4).
2. Trocar de concurso ou sair no meio do envio: ele para, e nada do outro concurso vai para a agenda errada (Tarefa 4).
3. A pessoa arrasta um evento do app para um dia passado: ele volta, sem repetir (Tarefa 2).
4. Matéria ou assunto muito longo, ou com acentos e aspas: título inteiro, sem quebrar o envio (Tarefa 2).
5. A pessoa usa o app em outro aparelho: a agenda é a mesma, sem criar outra (Tarefas 3 e 4).

---

### Tarefa 1: Ensaio com o Google de verdade

Descartável: nada deste código vai para o ramo final. Precisa do usuário para o console e para entrar com a conta dele.

**Arquivos:** criar `docs/roteiro-google-agenda.md`; página de ensaio no scratchpad ou em ramo à parte.

- [x] **Passo 1: roteiro para o usuário:** escrito em `docs/roteiro-google-agenda.md`. O usuário faz o que ele pede e conta as quatro respostas da seção 5; quem executa não altera o console. **Respostas do usuário em 2026-12-23:** API ativada; permissão na lista **não sensível**; app em produção; login normal.
- [x] **Passo 2: ensaio** em `localhost`, com botões que chamam `reauthenticateWithPopup` com `addScope` e `login_hint`, e depois as chamadas da tabela da Tarefa 4. Mostrar só "sim/não" e códigos de resposta, nunca a chave.
- [x] **Passo 3: responder, com evidência:**
  - `GoogleAuthProvider.credentialFromResult(r)?.accessToken` vem preenchido?
  - O login do app continua de pé, com a mesma pessoa, depois da janela?
  - Na segunda vez, a janela fecha sozinha?
  - Criar agenda, criar, listar (por `privateExtendedProperty`), corrigir, retirar evento e excluir a agenda funcionam só com a permissão estreita?
  - `colorId` de 1 a 11 dá as cores da prévia, nesta ordem: Lavanda, Sálvia, Uva, Flamingo, Banana, Tangerina, Pavão, Grafite, Mirtilo, Manjericão, Tomate?
  - Com a permissão desmarcada na janela, qual código volta?
  - O navegador aceita as chamadas de outra origem (CORS), inclusive `PATCH` e `DELETE`?
  - No iPhone, com o app instalado na tela inicial, a janela abre e volta? (Precisa do site no ar ou de um endereço de teste; se não der agora, fica anotado para a conferência final.)

  **Resultado em 2026-12-23, no computador, com a conta do usuário:**
  - A chave veio nas duas vezes, com a mesma pessoa e o login de pé. As janelas ficaram abertas 3,2 s e 2,8 s.
  - Só com a permissão estreita: criar agenda, criar 11 eventos com cor, evento até meia-noite, dia inteiro, listar pela marca (13 de 13), corrigir a hora, trocar dia inteiro por hora, voltar à cor da agenda, retirar evento e excluir a agenda. Tudo aceito. Retirar de novo: 410.
  - A agenda pessoal não é alcançada: 404 `notFound`.
  - Cores de 1 a 10 conferidas na tela, na ordem da prévia; a 11 (Tomate) ficou fora da imagem.
  - API desligada no projeto: 403 `accessNotConfigured`. Não é falta de permissão da pessoa: vira `outra`, e não `permissao`.
  - **Listar logo depois de excluir a agenda respondeu 200, e não 404.** A detecção de agenda excluída não pode depender só da listagem.
  - Agenda excluída pelo app: por 2 minutos, ler, listar, corrigir e criar continuaram em 200. Logo depois da exclusão, 200 não prova que ela existe.
  - Outra agenda excluída pelo app, consultada alguns minutos depois: `GET /calendars/{id}` respondeu 404 `notFound`. Excluída à mão e consultada na hora: 200.
  - `GET /users/me/calendarList/{id}` responde 401 `authError` com esta permissão, embora a documentação a liste. **Não usar**, nem pedir permissão mais larga por causa disso.
  - Nenhum aviso de app não verificado.
  - Falta, para a conferência final: 404 na agenda excluída **à mão**, depois de alguns minutos; código com a permissão desmarcada (esperado: 403); iPhone.

- [x] **Passo 4: parar e mostrar o resultado ao usuário.** Se a chave não vier, o login cair, a permissão estreita não bastar ou o navegador recusar as chamadas, o desenho muda antes de seguir. As outras respostas só mudam textos ou a tabela de cores. Excluir a agenda de teste.
- [ ] **Passo 5:** registrar as respostas em `docs/decisoes.md`. Commit `Google Agenda: roteiro do console e resultado do ensaio`.

### Tarefa 2: Lista de eventos e comparação no motor

**Arquivos:** criar `packages/core-engine/src/agenda.ts` e `packages/core-engine/test/agenda.test.ts`; exportar em `src/index.ts`.

**Consome:** `Horario` de `horarios.ts` (fase 4).
**Produz:**

```ts
export type OpcoesAgenda = { cor: number | null; lembrete: 0 | 5 | 10 | 15 | 30; arena: boolean; revisoes: boolean }   // cor: 1 a 11, null = a da agenda
export type Evento = { chave: string; dia: string; horario: Horario | null; titulo: string; descricao: string; cor: number | null; lembrete: number }  // horario null = dia inteiro
export type EventoNoGoogle = Evento & { id: string }     // horario e dia lidos de onde o evento está agora; `diaDaMarca` à parte
export type BlocoAgenda = {
  chave: string; dia: string; horario: Horario | null; feito: boolean; reforco: boolean
  disciplina: string; topico: string | null
  partes: { nome: string; min: number }[]
}
export type EntradaAgenda = {
  hoje: string; fim: string                              // fim do cronograma
  blocos: BlocoAgenda[]; arenas: { dia: string; horario: Horario }[]
  revisoes: { chave: string; dia: string; disciplina: string; topico: string | null; feita: boolean }[]
  opcoes: OpcoesAgenda; endereco: string
}
export const DIAS_ENVIADOS = 28
export function periodoDaAgenda(hoje: string, fim: string): { de: string; ate: string }
export function montarEventos(e: EntradaAgenda): { eventos: Evento[]; semHorario: number; ate: string }
export function resumoPorDia(eventos: Evento[]): Record<string, string>
export function compararAgenda(desejados: Evento[], noGoogle: (EventoNoGoogle & { diaDaMarca: string })[], hoje: string): { criar: Evento[]; corrigir: { id: string; evento: Evento }[]; retirar: string[] }
export type SituacaoAgenda = 'sem-hora' | 'desligada' | 'perdeu-a-hora' | 'em-dia' | 'mudou' | 'acabando'
export function situacaoDaAgenda(e: { ligada: boolean; temHora: boolean; enviado: { ate: string; dias: Record<string, string> } | null; desejados: Evento[]; hoje: string; fim: string }): SituacaoAgenda
```

**Regras:**

- Período: `hoje` até `hoje + 27`, sem passar de `fim`.
- Entram os blocos com hora. Um bloco já feito só entra se o dia dele é hoje; feito antes da hora, sai do dia futuro. `semHorario` conta os por fazer sem hora no período.
- Revisão: por fazer de hoje em diante, ou feita hoje. As atrasadas não vão, senão a agenda mudaria todo dia.
- Título: `disciplina · topico`; sem assunto, só a disciplina; reforço: `Reforço · topico`; Arena: `Arena`; revisão: `Revisão · topico`. Descrição: `Teoria 40 min · Questões 20 min`, linha em branco, `endereco`.
- `compararAgenda`: ignora o que tem `diaDaMarca` antes de hoje. Primeiro casa os iguais em tudo menos `chave` (nada a fazer); depois, os que sobraram com a mesma `chave` (corrigir); o resto é criar e retirar.
- `resumoPorDia`: um texto curto por dia (FNV-1a sobre os eventos do dia em ordem, sem `chave`). Dia sem evento não entra.
- `situacaoDaAgenda`: `mudou` se algum dia entre hoje e o menor entre `enviado.ate` e o fim do período de agora tem resumo diferente. Senão, `acabando` se `enviado.ate < fim` e faltam menos de 7 dias até `enviado.ate`. Sem hora: desligada → `sem-hora`; ligada → `perdeu-a-hora`.

- [ ] **Passo 1: testes** EX-148 a EX-156 e EX-158 a EX-160, com os números do desenho, e mais:
  - Refazer que troca todos os ids sem mudar nada → `criar`, `corrigir` e `retirar` vazios.
  - Dois eventos iguais no mesmo horário no Google e um desejado → um retirado.
  - Evento de hoje arrastado para ontem (`dia` ontem, `diaDaMarca` hoje) → `corrigir`, sem `criar`.
  - Evento com `diaDaMarca` de ontem arrastado para amanhã → não é tocado.
  - Mudar cor ou lembrete → todos em `corrigir`, e a situação é `mudou`.
  - Bloco de amanhã feito hoje → sai da lista.
  - Assunto de 300 letras, com aspas e acentos → título inteiro.
  - Ligada e sem hora → `perdeu-a-hora`, com lista vazia e tudo de hoje em diante em `retirar`.
- [ ] **Passo 2:** `pnpm --filter @pf/core-engine test agenda` → falha por falta do módulo.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** o mesmo comando → passa. `pnpm typecheck` limpo.
- [ ] **Passo 5:** commit `Google Agenda: eventos do cronograma e comparação no motor`.

### Tarefa 3: Canais e configuração

**Arquivos:** criar `packages/database/src/agenda.ts` e `packages/database/test/agenda.test.ts`; alterar `seed.ts` (`CONFIG_PADRAO`), `index.ts`, `web.ts`, `packages/servicos/src/canais.ts` e `tratadores.ts`; teste em `packages/servicos/test/tratadores.test.ts`.

**Produz:**

```ts
// CONFIG_PADRAO
agenda: { calendario: null, opcoes: { cor: null, lembrete: 10, arena: true, revisoes: true }, enviado: null } as ConfigAgenda
export type ConfigAgenda = { calendario: string | null; opcoes: OpcoesAgenda; enviado: { em: string; ate: string; dias: Record<string, string> } | null }   // ligada = calendario não nulo

// canais
agendaLer(endereco: string): Resposta<AgendaLida>
agendaGravar(m: Partial<ConfigAgenda>): Resposta<ConfigAgenda>
export type AgendaLida = { config: ConfigAgenda; situacao: SituacaoAgenda; eventos: Evento[]; semHorario: number; ate: string; sigla: string }

// Recursos
agenda?: boolean
```

- [ ] **Passo 1: testes**
  - EX-149 e EX-150 pelo banco, com horários fixos ligados.
  - A hora de cada evento é a mesma de `lerCalendario`.
  - Teoria e questões do mesmo `grupo` → um evento com duas partes; card do tempo do mentor com hora também vai.
  - Dois concursos: a configuração de um não aparece no outro.
  - `agendaGravar` com cor 12, lembrete 7 ou campo desconhecido (`chaveDeAcesso`) → recusado pelo zod, e nada muda.
  - Desligar (`calendario: null`) limpa `enviado` e mantém as opções.
- [ ] **Passo 2:** `pnpm --filter @pf/database test agenda` → falha; implementar; passa.
- [ ] **Passo 3:** `pnpm test` e `pnpm typecheck` → passam.
- [ ] **Passo 4:** commit `Google Agenda: canais e configuração`.

### Tarefa 4: Falar com o Google

**Arquivos:** criar `apps/web/src/agenda/google.ts` (chamadas), `apps/web/src/agenda/agenda.ts` (quem conduz), `apps/web/test/agenda-google.test.ts`, `apps/web/test/agenda.test.ts` e `apps/web/scripts/agenda-de-mentira.mjs`; alterar `acesso/nuvem.ts`, `acesso/firebase.ts`, `acesso/emulador.ts`, `ponte.ts`, `main.tsx`, `politica.ts` e `test/configuracao.test.ts`.

**Produz:**

```ts
// acesso/nuvem.ts
chaveDaAgenda(teste?: PessoaDeTeste): Promise<string>     // rejeita com ErroDeLogin, como confirmarConta

// agenda/google.ts — `pedir` é o fetch, injetado nos testes
export type FalhaDaAgenda = 'janela-fechada' | 'janela-bloqueada' | 'outra-conta' | 'permissao' | 'sem-internet' | 'vencida' | 'excluida' | 'devagar' | 'outra'
export class ErroDaAgenda extends Error { falha: FalhaDaAgenda }
export function criarGoogle(o: { base: string; chave: string; pedir: typeof fetch; esperar(ms: number): Promise<void> }): {
  criarAgenda(nome: string): Promise<string>
  excluirAgenda(id: string): Promise<void>
  existe(id: string): Promise<boolean>                    // GET /calendars/{id}; 404 e 410 → false
  listar(id: string): Promise<(EventoNoGoogle & { diaDaMarca: string })[]>
  criar(id: string, e: Evento): Promise<void>
  corrigir(id: string, evento: string, e: Evento): Promise<void>
  retirar(id: string, evento: string): Promise<void>
}

// packages/servicos/src/canais.ts, na ApiPf (só a web implementa)
export type EstadoDaAgenda = {
  situacao: SituacaoAgenda; opcoes: OpcoesAgenda; nome: string; semHorario: number
  enviado: { em: string; ate: string } | null
  andamento: { feitos: number; total: number } | null
  falha: { tipo: FalhaDaAgenda; faltam: number | null; total: number | null } | null
}
agendaEstado(): EstadoDaAgenda | null
aoMudarAgenda(fn: (e: EstadoDaAgenda) => void): () => void
agendaLigar(o: OpcoesAgenda): Promise<Resposta<null>>
agendaAtualizar(): Promise<Resposta<null>>
agendaOpcoes(o: OpcoesAgenda): Promise<Resposta<null>>
agendaDesligar(excluir: boolean): Promise<Resposta<null>>
```

**Chamadas** (base `https://www.googleapis.com/calendar/v3`, cabeçalho `Authorization: Bearer`):

| O quê | Pedido |
|---|---|
| Criar agenda | `POST /calendars` com `summary` "DelogoCon · PF" e `timeZone` "America/Sao_Paulo" |
| Excluir agenda | `DELETE /calendars/{id}`; 404 e 410 valem como feito |
| Ver se existe | `GET /calendars/{id}` |
| Listar | `GET /calendars/{id}/events?privateExtendedProperty=delogocon=1&maxResults=2500`, seguindo `nextPageToken`. **Sem `timeMin`:** só assim se acha o evento arrastado para o passado |
| Criar evento | `POST /calendars/{id}/events` |
| Corrigir | `PATCH /calendars/{id}/events/{evento}` |
| Retirar | `DELETE /calendars/{id}/events/{evento}`; 404 e 410 valem como feito |

**Evento:** `start`/`end` com `dateTime` e `timeZone`, ou `date` no dia inteiro (o fim é o dia seguinte); ao corrigir, o formato que não é usado vai como `null`. `colorId` só com cor escolhida; ao voltar para a da agenda, `null`. `reminders: { useDefault: false, overrides }`, vazio sem lembrete e no dia inteiro. `extendedProperties.private: { delogocon: '1', chave, dia }`.

**Regras de quem conduz:**

- Um envio por vez: pedido durante um envio devolve a mesma promessa.
- Ordem: chave → ler do canal → ver se a agenda existe → listar → comparar → criar, corrigir, retirar (3 de cada vez) → gravar `enviado`. `enviado` só é gravado com tudo confirmado.
- Ao ligar, o id da agenda é gravado logo depois de criada, antes do primeiro evento.
- A chave vale 55 min na memória. 401 apaga a chave e vira `vencida`, que a tela mostra como desatualizada, sem erro.
- 403 por limite e 429: esperar 1, 2, 4, 8 e 16 s, com até 1 s sorteado, e então `devagar`. Outro 403: `permissao`. 404 ou 410 ao ver se a agenda existe, listar, criar ou corrigir: `excluida`, e `enviado` não é gravado. Corrigir um evento que sumiu também dá 404: antes de concluir, ver de novo se a agenda existe; se existe, criar o evento.
- Uma agenda recém-excluída no Google ainda aceita tudo por alguns minutos. Um envio nesse intervalo diz "em dia"; o seguinte percebe. É um limite do Google, dito na Ajuda.
- Queda de rede ou 5xx: **parar**, sem repetir o pedido. O próximo envio relê a agenda e completa. Repetir às cegas é o que cria evento em dobro.
- Automático: 5 s depois do aviso `mudou` ou `motor`, se há chave válida, a agenda está ligada e a situação é `mudou` ou `acabando`. Nunca abre janela.
- Sair, trocar de concurso ou perder a vez para outra aba: esquece a chave e interrompe entre um pedido e outro.
- "Criar de novo" é `agendaLigar` com as mesmas opções.

- [ ] **Passo 1: testes de `google.ts`** com `pedir` falso: corpo de cada pedido; EX-158 (fim em `00:00` do dia seguinte); dia inteiro; duas páginas ao listar; cada código da lista acima; nenhuma mensagem de erro contém a chave.
- [ ] **Passo 2: testes de `agenda.ts`** com um Google falso em memória:
  - EX-153, EX-154, EX-155 e EX-157, contando os pedidos.
  - Dois `agendaAtualizar` ao mesmo tempo → uma listagem.
  - Agenda que responde 200 por um tempo e depois 404 → o envio seguinte mostra `excluida`, e "Criar de novo" manda tudo para a agenda nova.
  - Evento apagado entre listar e corrigir → criado de novo, sem `excluida`.
  - Sair no meio → nenhum pedido depois, e `enviado` não muda.
  - Outro aparelho com o mesmo `calendario` → usa a mesma agenda.
  - `agendaLigar` com a janela fechada → nada gravado, `janela-fechada`.
  - Gravar `enviado` não dispara outro envio.
  - `agendaDesligar(true)` com a exclusão recusada → continua ligada, com a falha. `agendaDesligar(false)` → não abre janela.
  - A chave não aparece em nenhum argumento de canal.
- [ ] **Passo 3:** falham; implementar; passam.
- [ ] **Passo 4: login, política e mentira.** `chaveDaAgenda` no Firebase segue o resultado da Tarefa 1; no emulador, devolve uma chave de teste. `connect-src` ganha `https://www.googleapis.com`; no emulador, `http://127.0.0.1:9198`, onde responde `agenda-de-mentira.mjs` (os sete pedidos, em memória, com falhas ligáveis por um endereço de controle). `dev:web` também o inicia. Atualizar `configuracao.test.ts`.
- [ ] **Passo 5:** `recursos.agenda = true` na web. `pnpm test`, `pnpm typecheck` e `pnpm build:web` → passam; conferir que o pacote de produção não contém `9198`.
- [ ] **Passo 6:** commit `Google Agenda: chave, envio e retomada`.

### Tarefa 5: Telas

**Arquivos:** criar `apps/desktop/src/renderer/src/agenda-textos.ts`, `componentes/agenda-google.tsx` (quadro, janelas de ligar e desligar, faixa de aviso) e `apps/desktop/test/agenda-textos.test.ts`; alterar `telas/Configuracoes.tsx`, `telas/Semana.tsx`, `apps/web/src/telas/Privacidade.tsx` e `textos-da-privacidade.ts` com o teste dele.

**Produz:** `avisoDaAgenda(e: EstadoDaAgenda, onde: 'config' | 'cronograma'): { tom: 'neutro' | 'atencao' | 'erro'; titulo: string; texto: string; botao: string | null } | null`; `CORES_DO_GOOGLE: { id: number | null; nome: string; amostra: string }[]`.

- [ ] **Passo 1: testes dos textos**, palavra por palavra como no desenho (seções 6 e 8) e na prévia: os nove casos do quadro, "Enviando 34 de 96", "1 bloco ficou sem horário e não foi enviado." e o plural. No Cronograma, `em-dia`, `desligada` e `sem-hora` → null.
- [ ] **Passo 2:** falham; implementar; passam.
- [ ] **Passo 3: Configurações e janelas** como na prévia. O quadro só existe com `recursos.agenda`. "Escolher horários" leva ao quadro do tempo disponível, ou a criar planejamento Por dia, no Ciclo. Mudar cor, lembrete ou o que incluir grava na hora. Excluir a agenda é o botão principal da janela só quando essa opção está escolhida.
- [ ] **Passo 4: Cronograma:** faixa no alto, só com aviso.
- [ ] **Passo 5: Privacidade:** o trecho novo em **O que o app guarda**, no app e antes de entrar; a linha em **Apagar meus dados?** só com a agenda ligada no concurso aberto, com "Se você ligou a agenda em outro concurso, desligue lá também."
- [ ] **Passo 6:** conferir no navegador (`pnpm dev:web`) as três telas, nos dois temas, nas duas cores e em 375 px, provocando cada falha pela agenda de mentira.
- [ ] **Passo 7:** commit `Google Agenda: ligar, atualizar e desligar`.

### Tarefa 6: Fumaça, SPEC, Ajuda e novidades

**Arquivos:** `apps/web/scripts/fumaca-web.mjs`, `fumaca-toque.mjs`, `SPEC.md`, `docs/decisoes.md`, `apps/desktop/src/renderer/src/ajuda/artigos.ts`, `apps/web/novidades.json`.

- [ ] **Passo 1: fumaça da web.** Parte `agenda: ['horarios']`: ligar, conferir na agenda de mentira os eventos e o horário deles, trocar dois blocos e ver a atualização automática, apagar a chave (recarregar) e ver o aviso, atualizar, cair no meio e continuar sem repetir, desligar excluindo. Procurar a chave de teste no IndexedDB e no `localStorage`: não pode estar lá.
- [ ] **Passo 2: fumaça do toque.** Parte `agenda`: quadro e janelas em 375 px, sem rolagem lateral, alvos de 44 px.
- [ ] **Passo 3: SPEC.** Seção nova **6.32 Google Agenda** (6.31 é a dos horários fixos; confira), com as regras e EX-148 a EX-160; seções 4 (Configurações e Cronograma), 6.27 (política da página), 6.29 (privacidade) e 7 (`settings.agenda`). Em `docs/decisoes.md`: por que sem servidor, por que a permissão estreita, por que não repetir pedido depois de queda.
- [ ] **Passo 4: Ajuda.** Artigo "Google Agenda": ligar, o que vai, por que pede um clique, só de ida, desligar, e o que fazer com "O Google não verificou este app", se o ensaio mostrou essa tela.
- [ ] **Passo 5: novidades da web.** Versão seguinte à do topo do arquivo.
- [ ] **Passo 6: completas.** `pnpm test`, `pnpm typecheck`, `pnpm --filter @pf/web fumaca` e `pnpm --filter @pf/web fumaca:toque`, uma de cada vez. Se uma falhar, corrija, repita a parte e, por último, a completa dela.
- [ ] **Passo 7:** commit `Google Agenda: SPEC, Ajuda, novidades e fumaça`.

### Fechamento

- [ ] Revisão independente do ramo inteiro contra o desenho, com atenção à chave de acesso e ao Foco da revisão. Corrigir o que for confirmado.
- [ ] Conferência com a conta do usuário: ligar, trocar um bloco, atualizar e desligar excluindo; excluir a agenda à mão no Google, esperar 10 min e atualizar (tem de aparecer "não está mais no seu Google"); desmarcar a permissão na janela; e o iPhone, com o app instalado.
- [ ] Parar e mostrar ao usuário. Push, PR e publicação só a pedido. Antes de publicar, o roteiro do console (Tarefa 1) tem de estar feito no projeto do site.

## Modelo por tarefa

| Tarefa | Modelo · esforço | Por quê |
|---|---|---|
| 1 | Opus · médio | Poucas linhas, mas decide se o desenho se sustenta |
| 2 e 3 | Opus · médio | Regra nova e canais |
| 4 | Opus · alto | Permissão, chave e retomada; é onde um erro custa mais |
| 5 | Sonnet · alto | Telas com a prévia pronta |
| 6 | Haiku · médio | Roteiro definido |
| Revisão final | Opus · alto | Segurança da chave e o ramo inteiro |

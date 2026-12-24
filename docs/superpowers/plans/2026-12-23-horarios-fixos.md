# Horários fixos: plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:executing-plans (ou superpowers:subagent-driven-development) e siga tarefa a tarefa. Os passos usam `- [ ]`.

**Situação:** aprovado em 2026-12-23. Execução em sequência numa sessão nova (superpowers:executing-plans), com uma revisão independente no final, depois de a fase 3 entrar na `main`.

**Objetivo:** a pessoa informa em que horas estuda em cada dia, e cada bloco do cronograma ganha começo e fim.

**Arquitetura:** as faixas ficam em `settings`, e a soma delas é gravada em `availability`, que todas as contas atuais já leem. O gerador recebe os intervalos livres de cada data e faz blocos que caibam neles. A hora de cada card não é gravada: uma função pura a calcula das faixas e da ordem do dia, e cronograma, calendário e Hoje leem essa mesma função.

**Tecnologia:** TypeScript, Vitest, Drizzle/SQLite, zod, React + Tailwind v4, Playwright. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-23-horarios-fixos-design.md`. **Prévia aprovada:** `docs/design/previas/horarios/index.html`. Leia os dois antes de começar.

## Restrições gerais

- **Só comece com a fase 3 (cronômetros) na `main`.** Crie o ramo `horarios-fixos` a partir dela. O primeiro commit leva o desenho, a prévia e este plano. Procure pelo nome da função, não pelo número da linha.
- Só a versão web. Não mexer em `apps/desktop/src/main`, `src/preload` nem `apps/desktop/novidades.json`. Os canais novos entram só em `packages/servicos/src/canais.ts`; o preload não cita canal por canal.
- Sem migração, mudança na nuvem ou nas regras do Firestore.
- `core-engine` sem I/O: o "agora" chega por parâmetro. Minutos do dia no fuso `America/Sao_Paulo`.
- Teste primeiro. EX-130 a EX-147 têm o mesmo nome no `it`. Confira antes se a numeração continua livre.
- **Com Horários fixos desligado, nada muda:** nenhum teste existente é alterado, salvo os que contam passos do assistente.
- Interface em português do Brasil. Cores só por tokens; a marca de "agora" usa `--gold`, nunca `--al`. Dois temas, duas cores, contraste mínimo 4,5:1.
- Celular e tablet só por `celular:`, `toque:` ou `useFormato()`. Alvo de toque mínimo: 44 px.
- Limites: 0 a 4 faixas por dia, de 5 em 5 min, mínimo de 30 min cada, fim até 1440.
- Publicar, abrir PR e dar push só a pedido do usuário. Nos commits, adicione arquivos pelo caminho.

## Armadilhas do código atual

- **O dia da semana começa na segunda** (0 = segunda … 6 = domingo) em `availability`. Na tela, a ordem é de domingo a sábado: use `ORDEM_SEMANA` e `paraOrdemDaTela`.
- **`montarCalendario` reagrupa por matéria ao mostrar.** Com horário, a ordem é a da hora; se reagrupar, "Trocar de horário" parece não funcionar.
- **`previstoMin` de card pendente é o que falta**, e não a duração. O encaixe usa a duração inteira, senão registrar uma parte muda a hora dos outros.
- **`passarSobraDoEstudo` aumenta as questões** quando a teoria do mesmo grupo termina antes. Sem o desconto da Tarefa 3, o bloco cresce e empurra os seguintes.
- **As revisões marcadas (fase 2) usam a mesma tabela.** Têm `revisao_marcada = 1`, `meta_id` nulo e, muitas vezes, `origem_session_id`, o mesmo campo que protege cards ao refazer. Toda leitura nova de `meta_items` filtra `revisao_marcada = 0`; sem isso, elas ocupam faixa. `moverItem` já as desvia no começo, antes da trava.
- **Refazer grava `day_order` a partir de zero**, mesmo com cards mantidos no dia. Os novos têm de vir depois deles.
- **`blocosDoPeriodo` e `gerarMeta` calculam os tamanhos separadamente.** Se só um receber as faixas, o Resumo não bate com o criado.
- **A fumaça da web clica em Continuar 5 vezes** no modo Por dia. O passo novo faz 6.
- **Transação dentro de transação trava para sempre:** `b.transacao` (`banco.ts`) põe tudo numa fila, e a de dentro espera a de fora. `salvarConfig` e `salvarDisponibilidade` abrem a sua. Em `salvarTempo`, separe a gravação das duas em funções sem transação e abra uma só. Em `criarPlanejamento`, grave o tempo antes de `fecharAtual`, fora da transação dele, depois de validar tudo.

## Foco da revisão

Situações que os exemplos do desenho não cobrem, da mais provável à menos provável. Cada uma tem teste na tarefa indicada.

1. Registrar um bloco, desfazer ou parar no meio não muda a hora dos outros blocos do dia (Tarefa 3).
2. Refazer o cronograma à noite, com blocos já feitos hoje: os novos só usam o tempo que resta, sem sobrepor (Tarefa 3).
3. Todas as faixas vazias, ou um campo de hora apagado: Salvar e Continuar ficam desligados, com o motivo (Tarefa 4).
4. O app aberto quando a hora vira: "Próximo" passa a "Agora" sem recarregar (Tarefa 5).
5. Todo bloco que o gerador põe num dia ganha hora, com faixas de qualquer tamanho (Tarefa 2, teste com faixas sorteadas).

---

### Tarefa 1: Faixas e encaixe no motor

**Arquivos:** criar `packages/core-engine/src/horarios.ts` e `packages/core-engine/test/horarios.test.ts`; exportar em `src/index.ts`.

**Produz:**

```ts
export type Faixa = [ini: number, fim: number]          // minutos desde 00:00
export type Horario = { ini: number; fim: number }
export type Horarios = { ativo: boolean; faixas: Faixa[][] }   // 7 dias, 0 = segunda
export type Unidade = { id: string; min: number; reforco?: boolean; extra?: boolean; desde?: number; ate?: number; depois?: string[] }

export function validarFaixas(faixas: Faixa[]): string | null            // mensagem em português, ou null
export function juntarFaixas(faixas: Faixa[]): Faixa[]                   // em ordem, com as encostadas unidas
export function somaDasFaixas(faixas: Faixa[]): number
export function separarArena(faixas: Faixa[], arenaMin: number): { livres: Faixa[]; arena: Horario | null }
export function descontar(livres: Faixa[], ocupados: Horario[], desde?: number): Faixa[]
export function tamanhosPorFaixa(livres: Faixa[], blocoMin: number): number[]   // tamanhosDoDia por faixa
export function encaixar(unidades: Unidade[], livres: Faixa[]): Map<string, Horario | null>
export function agoraOuProximo<T extends { horario: Horario | null; feito: boolean }>(blocos: T[], minuto: number): { tipo: 'agora' | 'proximo'; bloco: T; faltaMin: number } | { tipo: 'acabou'; restam: number } | null
export function minutoDoDia(instante: string, fuso?: string): number
```

Mensagens de `validarFaixas`, nesta ordem de prioridade:

- fim menor ou igual ao começo: "A faixa termina até 24:00. Para passar da meia-noite, ponha o resto no dia seguinte."
- menos de 30 min: "Cada faixa precisa de pelo menos 30 min."
- cruzadas: "20:30–22:00 cruza com 19:00–21:00."
- mais de 4: "Cada dia tem no máximo 4 faixas."
- fora de múltiplos de 5: "Use horários de 5 em 5 minutos."

**O encaixe** (conferido com 200 mil dias sorteados: tudo o que o gerador põe no dia ganha hora):

```
tentar(ordem, respeitaDepois):
  cada faixa tem um cursor no seu começo
  para cada unidade u, na ordem:
    se respeitaDepois e alguma de u.depois (presente no dia) ficou sem hora → u sem hora
    de = máx(u.desde ou 0, fim das unidades de u.depois)
    primeira faixa f em que máx(cursor[f], de) + u.min ≤ mín(fim de f, u.ate ou 1440)
    u começa em máx(cursor[f], de); cursor[f] = fim de u; sem faixa → u sem hora

normais = as que não são extra;  extras vão sempre no fim de cada ordem
maiores = reforços na ordem do dia, depois as demais da maior para a menor (empate: ordem do dia)
1. tentar(normais, sim)
2. tentar(maiores, com cada u.depois puxada para antes de u; sim)
3. tentar(maiores, não)
Vale a primeira tentativa em que todas as normais têm hora; se nenhuma, a que deixa menos minutos de fora (empate: a primeira).
```

- [x] **Passo 1: testes.** Com `SEG: Faixa[] = [[360, 450], [1140, 1260]]` e Arena de 15:
  - EX-130 `somaDasFaixas(SEG)` = 210.
  - EX-131 `tamanhosPorFaixa` = `[60, 30, 60, 45]`; `encaixar` nessa ordem = 360–420, 420–450, 1140–1200, 1200–1245; arena 1245–1260.
  - EX-132 blocos de 120 → `[90, 105]`.
  - EX-134, EX-135, EX-136, EX-143, EX-145, EX-146 e EX-147 com os números do desenho.
  - EX-140 as três faixas, com a mensagem de cada recusa; `juntarFaixas([[1140,1260],[1260,1320]])` = `[[1140,1320]]`.
  - `descontar(SEG, [{ini:360,fim:420}], 1160)` = `[[1160, 1260]]`.
  - `separarArena([[360,450],[1140,1150]], 15)` tira a Arena da primeira (435–450). Com Arena 0, `arena` é null.
  - EX-137 às 600: `{ tipo: 'proximo', faltaMin: 540 }` com o bloco das 19:00. Às 1140 em ponto: `agora`. Às 1290, com 2 por fazer: `{ tipo: 'acabou', restam: 2 }`. Tudo feito: null. Bloco sem hora por fazer conta em `restam`.
  - `minutoDoDia('2026-12-23T22:20:00Z')` = 1160.
- [x] **Passo 2:** `pnpm --filter @pf/core-engine test horarios` → falha por falta do módulo.
- [x] **Passo 3:** implementar.
- [x] **Passo 4:** o mesmo comando → passa. `pnpm typecheck` limpo.
- [x] **Passo 5:** commit `Horários fixos: faixas e hora dos blocos no motor`.

### Tarefa 2: O gerador usa as faixas

**Arquivos:** alterar `packages/core-engine/src/meta.ts` (`EntradaMeta`, `gerarMeta`) e `src/cronograma.ts` (`EntradaCronograma`, `blocosDoPeriodo`, `gerarCronograma`); teste em `packages/core-engine/test/horarios-cronograma.test.ts`.

**Consome:** `Faixa`, `tamanhosPorFaixa`, `encaixar`.
**Produz:** campo opcional `livres?: Record<string, Faixa[]>` em `EntradaMeta`, `EntradaCronograma` e no parâmetro de `blocosDoPeriodo`: data → intervalos já sem Arena, sem o que está ocupado e, hoje, só o que resta. Data ausente = dia sem tempo. Com `livres`, a disponibilidade em minutos é ignorada na capacidade, e `blocoMin` ausente vale 60.

- [x] **Passo 1: testes**
  - EX-131, EX-132 e EX-133 por `gerarCronograma`: conferir os tamanhos dos blocos da segunda e o reforço nela.
  - Reforço de 30 só entra em dia com intervalo contínuo de 30 ou mais: `[[360, 380], [600, 620]]` não serve, e o dia seguinte com `[[360, 420]]` serve.
  - Reforço que vence no dia D às 08:00 com D só à noite: vai para o dia anterior com lugar.
  - `blocosDoPeriodo` com `livres` dá o mesmo total de blocos que `gerarCronograma` sem reforços, limite de matérias nem falta de matéria.
  - Aprofundamento: só de bloco vago; sobras de 20 min em três faixas não viram um de 60.
  - **Sorteio** (gerador com semente fixa, 2.000 casos; de 1 a 4 faixas; blocos de 60, 80, 90, 120, 150 e 180; de 0 a 2 reforços de 15 a 45): todo item com data ganha hora em `encaixar`, com os cards do mesmo `bloco` numa unidade só.
  - Sem `livres`, os testes atuais de `meta`, `blocos` e `cronograma` passam sem edição.
- [x] **Passo 2:** `pnpm --filter @pf/core-engine test horarios-cronograma` → falha.
- [x] **Passo 3: implementar.** Em `gerarMeta`, com `livres`: cada dia guarda uma cópia dos intervalos; o reforço tira a duração do começo do primeiro em que cabe (e termina antes do prazo, no dia em que vence); `tamanhos = tamanhosPorFaixa(restante, blocoMin)`. Os passos 4 a 7 não mudam. O tempo do mentor (`extraMin`) continua por fora.
- [x] **Passo 4:** `pnpm --filter @pf/core-engine test` → tudo passa.
- [x] **Passo 5:** commit `Horários fixos: o cronograma faz blocos que cabem nas faixas`.

### Tarefa 3: Guardar, calcular e trocar

**Arquivos:** criar `packages/database/src/horarios.ts` e `packages/database/test/horarios.test.ts`; alterar `seed.ts` (`CONFIG_PADRAO`), `motor.ts` (`gerarMetaSemanal`, `lerSemana`, `briefingDoMotor`), `planejamento.ts` (`EntradaPlanejamento`, `previaPlanejamento`, `criarPlanejamento`), `calendario.ts`, `web.ts`/`index.ts` (exportações); `packages/core-engine/src/calendario.ts`; `packages/servicos/src/canais.ts` e `tratadores.ts`; testes em `packages/servicos/test/tratadores.test.ts`.

**Produz:**

```ts
// CONFIG_PADRAO
horarios: { ativo: false, faixas: [[], [], [], [], [], [], []] } as Horarios

// packages/database/src/horarios.ts
export type Tempo = Horarios & { minutos: number[] }
export function lerTempo(b): Promise<Tempo>
export function salvarTempo(b, t: Tempo, agora: string): Promise<{ semHorario: number }>   // ligado: minutos = soma das faixas
export function horasDosCards(b, de: string, ate: string, agora: string): Promise<{ cards: Map<string, Horario | null>; arena: Map<string, Horario> } | null>
export function livresDasDatas(b, datas: string[], agora: string, tempo?: Tempo): Promise<Record<string, Faixa[]> | undefined>
export function trocarItens(b, id: string, comId: string, agora: string): Promise<{ ok: true } | { ok: false; mensagem: string }>

// campos novos
ItemSemana.horario?: Horario | null      // ausente = sem horários fixos; null = não coube
EntradaCal.horario?: Horario | null;  EntradaCal.estudado?: Horario
DiaCal.arena?: Horario
EntradaPlanejamento.tempo?: Tempo

// canais
tempoLer(): Resposta<Tempo>
tempoSalvar(t: Tempo): Resposta<{ semHorario: number }>
itensTrocar(id: string, comId: string): Resposta<{ ok: true } | { ok: false; mensagem: string }>
```

**Regras de `horasDosCards`:**

- Devolve null com horários desligados ou plano em Ciclo. Só calcula de hoje em diante; dia passado não entra no mapa.
- Entram os cards com `scheduled_date` no dia, de qualquer situação menos `adiado`, sem as revisões marcadas e sem os do Ciclo. Ordem: `day_order`.
- Cards seguidos com o mesmo `grupo` formam uma unidade. Se ela não couber em nenhuma faixa vazia do dia, as partes viram unidades próprias. Dentro da unidade, cada card começa onde o anterior termina.
- Minutos de um card: `duration_min`. Exceção: estudo concluído com "Terminei" (`parcial = 0`) antes das questões do mesmo grupo conta `concluido_min`, porque a diferença já passou para elas.
- `desde`: só no próprio dia, o maior entre `created_at` e `weekly_metas.gerada_em`, arredondado para cima em 5 min. `gerada_em` não vale para card concluído antes dela.
- `ate`: o prazo do reforço, se vence naquele dia.
- `depois`: o estudo do mesmo tópico e o dos pré-requisitos, se estiverem no dia.
- `extra`: `meta_items.extra`.

**Regras de `livresDasDatas`:** faixas do dia sem a Arena, menos as horas dos cards que ficam depois da limpeza de `gerarMetaSemanal` (sem contar reforços pendentes, extras e revisões marcadas); hoje, `desde` = agora. Na prévia, usa `e.tempo` e não desconta nada além do agora.

- [x] **Passo 1: testes de guardar**
  - EX-130: salvar ligado → `lerDisponibilidade` devolve 210 na segunda.
  - EX-141: desligar com `minutos` = 210 → 210, e as faixas continuam lá.
  - Faixa inválida → recusa com a mensagem de `validarFaixas`, e nada é gravado.
  - Todas as faixas vazias com `ativo` → recusa: "Ponha pelo menos uma faixa."
  - `disponibilidadeSalvar`, usado por fora, desliga os horários.
- [x] **Passo 2: testes de calcular** (blocos de 1h, sem reforços, salvo indicação)
  - EX-131 em `lerSemana` e em `lerCalendario`, com as mesmas horas nos dois.
  - EX-136, EX-142 e EX-145 no banco.
  - Refazer com uma revisão marcada hoje, nascida de um registro: os blocos e as horas são os mesmos que sem ela.
  - EX-138 e registro parcial: concluir às 06:40, desfazer e "Parei no meio" não mudam `horario` de nenhum outro card.
  - Bloco de 2h (teoria 80 e questões 40), teoria terminada em 60 → as questões passam a 60 min, e o bloco seguinte não muda de hora.
  - EX-139: salvar faixas novas → horas novas sem refazer; o dia passado fica igual; `semHorario` conta de hoje até o fim.
  - EX-144: criar às 15:00. Refazer às 19:20 com o bloco das 06:00 feito: nenhum novo antes de 19:20, nenhuma hora sobreposta, e os novos com `day_order` maior que os mantidos.
  - Prévia e criação com o mesmo `tempo`: os blocos por matéria do Resumo são os criados.
  - Ciclo com horários ligados: nenhum card tem `horario`, e `totalSemanalMin` usa a soma.
- [x] **Passo 3: testes de trocar**
  - EX-143 pelas horas depois da troca.
  - Bloco com `grupo` troca inteiro, e a ordem interna fica.
  - Recusas: dias diferentes; card concluído; extra; card do Ciclo ou revisão marcada; hora do outro já passada ("Esse horário já passou.").
  - Trava: trocar a teoria com as questões do mesmo tópico em blocos separados → `ok: false`, com a mensagem de 6.5.
- [x] **Passo 4:** `pnpm --filter @pf/database test horarios` → falha.
- [x] **Passo 5: implementar.** `trocarItens` aproveita a verificação de `moverItem`: separe a parte que confere um dia inteiro na trava numa função usada pelas duas. Para a revisão marcada, chame `recusarMarcada` (`revisoes.ts`) nos dois ids. A troca **não** reagrupa por matéria. Em `montarCalendario`, com `horario` em alguma entrada do dia: ordenar por `horario.ini`, senão `estudado.ini`; sem hora vai para o fim, antes das revisões; `estudado` vem da primeira e da última sessão do dia, e só é preenchido com horários ligados. Em `briefingDoMotor`, com horários: todos os blocos de hoje, na ordem da hora.
- [x] **Passo 6:** canais com zod (`Tempo`: 7 listas de até 4 pares de inteiros de 0 a 1440; 7 minutos de 0 a 1440). `tempoSalvar` e `itensTrocar` chamam `motor.mudou()`. Teste: `tempoSalvar` com 6 dias é recusado.
- [x] **Passo 7:** `pnpm test` e `pnpm typecheck` → passam.
- [x] **Passo 8:** commit `Horários fixos: guardar as faixas, dar hora aos cards e trocar dois de lugar`.

### Tarefa 4: Escolher os horários

**Arquivos:** criar `apps/desktop/src/renderer/src/horarios.ts`, `componentes/tempo-disponivel.tsx` e `apps/desktop/test/horarios.test.ts`; alterar `componentes/novo-planejamento.tsx` e `telas/Configuracoes.tsx`.

**Consome:** `Tempo`, `validarFaixas`, `tamanhosPorFaixa`, `separarArena`, `encaixar`.
**Produz:** `horaTexto(min): string` ("06:00"; 1440 → "24:00"); `lerHora(texto, ehFim): number | null` ("00:00" no fim → 1440); `erroDoTempo(t: Tempo): string | null`; `copiarFaixas(faixas, dia, para: 'uteis' | 'todos')`; `novaFaixa(faixas): Faixa`; `<TempoDisponivel valor={Tempo} onChange />`.

- [x] **Passo 1: testes** de `horaTexto`, `lerHora` ("", "7:3" e "25:00" → null), `copiarFaixas` (cópia, não referência) e `novaFaixa` (dia vazio → 19:00–20:00; depois de 19:00–21:00 → 22:00–23:00; dia cheio até 24:00 → a primeira brecha de 30 min ou mais).
- [x] **Passo 2:** `pnpm --filter @pf/desktop test horarios` → falha; implementar; passa.
- [x] **Passo 3: `TempoDisponivel`** como na prévia: duas opções (`radiogroup`), sete linhas, `input type="time"` com `step=300`, "+ Faixa", ×, "Copiar seg a sex" (dias úteis) ou "Copiar a todos" (fim de semana), total do dia e da semana, erro na linha com `role="alert"`. Cada campo tem nome acessível ("Segunda, faixa 1, começo"). Campo apagado mantém a linha com "Preencha a hora."
- [x] **Passo 4: assistente.** Passo **Horários** entre Período e Blocos, só no modo Por dia. Os passos viram uma lista por modo, e as comparações usam o nome, não o número. Continuar fica desligado com `erroDoTempo`. `tempo` entra em `entradaCom` e, no Por dia, invalida o ajuste do Resumo como o período já faz. O exemplo de Blocos (`ExemploDia`) mostra as horas quando ligado e diz quanto fica livre.
- [x] **Passo 5: Configurações.** O quadro do tempo disponível usa `TempoDisponivel` e `tempoSalvar`. Aviso: "Horários atualizados. De hoje em diante, os blocos já estão nas horas novas." Com `semHorario > 0`: "N blocos ficaram sem horário." e o botão **Refazer cronograma**, com a confirmação que ele já tem. No Ciclo: "As horas aparecem nos planejamentos Por dia. No Ciclo, só a soma é usada."
- [x] **Passo 6:** conferir as duas telas no navegador (`pnpm dev:web`), nos dois temas, nas duas cores e em 375 px. `pnpm typecheck`.
- [x] **Passo 7:** commit `Horários fixos: escolha das faixas no planejamento e em Configurações`.

### Tarefa 5: Ver os horários

**Arquivos:** alterar `telas/Briefing.tsx`, `telas/Semana.tsx`, `componentes/calendario/{dia,semana,entrada,mes}.tsx`, `componentes/painel-bloco.tsx`, `estilos.css`; criar `apps/desktop/src/renderer/src/minuto.ts` (`useMinuto(): number`, que acorda na virada de cada minuto e quando a aba volta a aparecer); completar `horarios.ts` e o teste dele.

**Consome:** `ItemSemana.horario`, `EntradaCal.horario/estudado`, `DiaCal.arena`, `agoraOuProximo`, `itensTrocar`.
**Produz:** `faixaTexto(h: Horario): string` ("06:00–07:00"); `fraseDoAgora(r): { titulo: string; botao: string } | null`; `situacaoDaHora(b, minuto): string`; `linhaDoTempo(dia: DiaCal, minuto: number | null): LinhaTempo[]`, com linhas `bloco`, `livre` (30 min ou mais), `agora`, `arena` e `sem-hora`.

- [x] **Passo 1: testes dos textos**
  - "Agora: Português, até 20:00" (Iniciar); "Próximo: Informática às 19:00, em 25 min" (Adiantar); "Próximo: Português às 19:00, em 9h"; "Os horários de hoje acabaram" (Fazer agora).
  - EX-137: "era às 06:00". Feito: "feito 06:05–06:57". Sem hora: "sem horário".
  - `linhaDoTempo` às 600 na segunda de EX-131: bloco, bloco, agora, livre de 690 min, bloco, bloco, arena. Num dia futuro, sem linha `agora`.
- [x] **Passo 2:** falha; implementar; passa.
- [x] **Passo 3: Hoje.** Quadro do agora acima da lista, hora à esquerda de cada bloco (no celular, só o começo) e situação à direita. **Iniciar Missão** e o botão do quadro abrem o bloco de agora ou o próximo. Sem horários fixos, a tela fica como está.
- [x] **Passo 4: Semana, Dia e Mês.** Semana em lista, com a hora em cada entrada, "11h30 livres" entre faixas e a Arena no fim. Dia como linha do tempo. Mês só na dica do bloco. `descricaoDaEntrada` ganha a hora, para o leitor de tela. "Sem horário: não cabe nas faixas deste dia." nos que não couberam.
- [x] **Passo 5: painel.** "Horário" nos dados do bloco e **Trocar de horário**, com a lista dos blocos possíveis (pendentes, com hora ainda não passada, sem os do tempo do mentor). Recusa da trava aparece como a de Mover. O botão some quando não há com quem trocar.
- [x] **Passo 6:** conferir no navegador Hoje, Semana, Dia e painel, nos dois temas, nas duas cores e em 375 px, com `FUMACA_HORA` ou relógio simulado em 06:20, 10:00, 19:20 e 21:30. Deixar a aba aberta numa virada de hora.
- [x] **Passo 7:** commit `Horários fixos: agora, próximo e linha do tempo`.

### Tarefa 6: Fumaça, SPEC, Ajuda e novidades

**Arquivos:** `apps/web/scripts/fumaca-web.mjs`, `fumaca-toque.mjs`, `SPEC.md`, `docs/decisoes.md`, `apps/desktop/src/renderer/src/ajuda/artigos.ts`, `apps/web/novidades.json`.

- [x] **Passo 1: fumaça da web.** Corrigir a contagem de Continuar na parte `planejamento` (5 → 6). Parte nova `horarios: ['planejamento']`: ligar as faixas no assistente, criar, conferir a hora em Hoje, na Semana e no Dia, trocar dois blocos e conferir as horas, mudar uma faixa em Configurações, desligar e conferir que as horas somem. Contraste nos quatro visuais. A hora do teste é fixada com `FUMACA_HORA`.
- [x] **Passo 2: fumaça do toque.** Parte `horarios`: editor em 375 px sem rolagem lateral, alvos de 44 px, trocar de horário pelo painel.
- [x] **Passo 3: SPEC.** Seções 4.2, 4.4, 6.4 (passos 1 e 2), 6.11, 6.16, 6.20 e 7 (`settings.horarios`), e uma seção nova, **6.31 Horários fixos**, com as regras e EX-130 a EX-147. (6.30 é a do Cronômetro.) Em `docs/decisoes.md`: por que a hora é calculada e não gravada.
- [x] **Passo 4: Ajuda.** Trechos em "O calendário do cronograma", "Blocos e limite de matérias por dia" e "Briefing e Iniciar missão".
- [x] **Passo 5: novidades da web.** Versão seguinte à do topo do arquivo, com três itens: horários fixos, agora e próximo, trocar de horário.
- [x] **Passo 6: completas.** `pnpm test`, `pnpm typecheck`, `pnpm --filter @pf/web fumaca` e `pnpm --filter @pf/web fumaca:toque`, uma de cada vez. Se uma falhar, corrija, repita a parte e, por último, a completa dela.
- [x] **Passo 7:** commit `Horários fixos: SPEC, Ajuda, novidades e fumaça`.

### Fechamento

- [ ] Revisão independente do ramo inteiro contra o desenho e o Foco da revisão. Corrigir o que for confirmado.
- [ ] Parar e mostrar ao usuário. Push, PR e publicação só a pedido.

## Modelo por tarefa

| Tarefa | Modelo · esforço | Por quê |
|---|---|---|
| 1 e 2 | Opus · médio | Regra nova no gerador |
| 3 | Opus · alto | Banco, refazer e trava; é onde um erro custa mais |
| 4 e 5 | Sonnet · alto | Telas com a prévia pronta |
| 6 | Haiku · médio | Roteiro definido |
| Revisão final | Opus · médio | Olhar novo sobre o ramo inteiro |

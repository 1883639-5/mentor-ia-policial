# Cronômetros: três modos, quatro mostradores e tela cheia

Data: 2026-12-23. Situação: **aprovado em 2026-12-23**, com a prévia das telas (`docs/design/previas/cronometros/index.html`). Os itens com ◆ foram propostos no desenho e aprovados junto com ele.

Terceira das seis fases pedidas em 2026-12-22. Mexe nas seções 4.3, 4.18 e 8 do SPEC e cria a 6.30. Só na versão web. **O código começa depois de a fase 2 (revisões) entrar na `main`:** as duas mudam a tela do cronômetro e o que acontece ao concluir.

## 1. Para que serve

Cada pessoa estuda num ritmo. Hoje há um jeito só: o tempo sobe até um alvo, dentro de um anel. O usuário pediu:

> Cronômetro livre, regressivo e Pomodoro (opção de tempo de estudo e tempo de descanso), modelos também como ponteiros, digital, círculo ou o split flap display. Opção de deixar em tela cheia também (relógio preenchendo a tela toda e apenas um botão embaixo para parar ou pausar).

**Objetivos**

- Escolher entre Livre, Regressivo e Pomodoro antes de começar.
- Escolher o mostrador a qualquer momento, em qualquer modo, sem mexer no tempo.
- Deixar só o relógio na tela, no computador, no tablet e no celular.
- O tempo registrado é o que foi estudado: nem descanso, nem pausa, nem relógio esquecido depois do fim.

**Fora desta fase:** descanso longo a cada quatro pomodoros; metas de pomodoros por dia; notificação do sistema com o app fechado; sons à escolha; registro separado para cada pomodoro; cores próprias por mostrador.

**Seria fracasso:** perder tempo contado ao trocar de tela, recarregar ou bloquear o celular; o descanso entrar nas horas de estudo; começar um bloco ficar mais demorado para quem usa como hoje.

## 2. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Um cronômetro só, com modo e mostrador, e a situação calculada pelos instantes guardados (proposto)** | Fechar a aba, recarregar ou bloquear o celular não muda a conta; todo mostrador serve a todo modo; a regra é testável sem tela | A conta sai de três telas e vai para o motor |
| Um cronômetro por modo | Cada um é simples | Repete iniciar, pausar, concluir, cartão flutuante e troca de concurso três vezes |
| Trocar de fase por temporizador (`setTimeout`) | Menos conta | O navegador atrasa ou congela temporizadores em aba escondida e no celular bloqueado: o descanso viraria estudo |

## 3. Os três modos

O modo é escolhido antes de iniciar, junto com a disciplina e o tipo. Depois de iniciar, só muda ao zerar ou concluir. ◆

| | Livre | Regressivo | Pomodoro |
|---|---|---|---|
| Campos | Alvo (min), que pode ficar vazio | Tempo (min) | Estudo (min) e Descanso (min) |
| Padrão | 60, como hoje | 60 | 25 e 5 |
| Limites ◆ | 5 a 240, ou vazio | 5 a 240 | Estudo de 5 a 120; descanso de 1 a 60 |
| O relógio mostra | O tempo estudado, subindo | O que falta, descendo | O que falta da etapa, descendo |
| No fim | Segue contando, com "alvo cumprido · +05:00" | **Para em 00:00** ◆ | Estudo acaba e o descanso começa sozinho |

- **Livre** é o cronômetro de hoje, e continua sendo o padrão. Com o alvo vazio, o mostrador dá uma volta por hora. ◆
- **Regressivo** para no zero, para um relógio esquecido não virar hora de estudo. Aparecem **Concluir bloco**, **+5 min** e **+10 min**. O tempo extra conta a partir do clique. ◆
- **Pomodoro**
  - Quando o estudo acaba, o descanso começa sozinho. Quando o descanso acaba, o relógio **espera a pessoa** tocar em **Voltar ao estudo**: assim, ninguém acumula horas longe da mesa. ◆
  - **Voltar ao estudo** também aparece durante o descanso, para quem quer encurtá-lo. O descanso não pausa. ◆
  - **Concluir bloco** vale a qualquer momento e grava **um registro só**, com a soma dos tempos de estudo. ◆
  - A legenda mostra "2º pomodoro · 49 min estudados".
- **Aberto a partir de um card**, vale o último modo usado. No Livre e no Regressivo, o tempo é o que falta do card (se faltar menos de 5 min, vale o que falta). No Pomodoro, os tempos são os da pessoa, e a legenda mostra o total: "25 de 60 min do bloco". ◆
- Os campos lembram a última escolha.
- O mínimo de 1 minuto para registrar, o destino do tempo (bateria, reforço ou tempo) e a janela de revisões da fase 2 não mudam.

## 4. Os quatro mostradores

São desenhos do mesmo número. Trocar não pausa, não zera e vale no meio do bloco.

| Mostrador | Como é |
|---|---|
| **Círculo** | O anel de hoje. Enche no Livre e esvazia no Regressivo e no Pomodoro |
| **Ponteiros** | Mostrador de 60 minutos, com ponteiro de minutos e de segundos. A fatia pintada vai do zero ao ponteiro de minutos: cresce no Livre e encolhe nos outros. O tempo em números fica numa janela, por causa das horas e de quem não lê ponteiros ◆ |
| **Digital** | Algarismos de sete segmentos, com os apagados visíveis ao fundo, e uma barra fina de progresso |
| **Placas** | O split flap: cada algarismo é uma placa que vira |

- Padrão: Círculo.
- **Cores:** estudo usa a cor escolhida em Configurações; descanso usa o cinza do tema, para a diferença aparecer de longe. O nome da etapa vem sempre escrito. Nenhuma cor nova.
- **Placas** só animam o algarismo que mudou. Com "reduzir movimento" ligado no aparelho, trocam sem girar.
- Leitor de tela: o mostrador é um `timer` com o tempo por extenso no nome, sem anunciar cada segundo. Só o fim de uma etapa é anunciado.
- A escolha do mostrador, do modo e dos tempos fica **neste aparelho** (`localStorage`), igual para todos os concursos: o celular pode usar Placas e o computador, Ponteiros. Sair da conta volta ao padrão. ◆

## 5. Tela cheia

- Botão **Tela cheia** ao lado dos mostradores, ou tecla **F**. ◆ Só existe na tela do cronômetro.
- Fica o relógio, no maior tamanho que couber, a matéria e o tipo em letra pequena no alto, e **um botão embaixo**:

| Situação | O botão |
|---|---|
| Parado | Iniciar |
| Estudando | Pausar |
| Pausado | Continuar |
| Regressivo em 00:00 | Concluir bloco |
| Descanso, ou fim do descanso | Voltar ao estudo |

- **Sair:** `Esc`, o voltar do celular ou o **×** no canto. O × some depois de 3 segundos sem movimento nem toque; volta ao mexer, ao tocar e ao receber o foco do teclado, e fica visível quando o relógio não está contando. ◆
- Concluir antes da hora, zerar e trocar o mostrador ficam fora da tela cheia, para manter um botão só.
- **Espaço** faz o mesmo que o botão, menos concluir: um toque sem querer não encerra o bloco. ◆
- No celular em pé, Digital e Placas empilham minutos sobre segundos, para encher a tela. Deitado, ficam lado a lado.
- Enquanto a tela cheia estiver aberta e o tempo correndo, o app pede ao aparelho para não apagar a tela. Se ele recusar (bateria baixa, por exemplo), nada quebra. ◆
- **Limite conhecido:** pelo que sei, o Safari do iPhone não deixa um site ocupar a tela inteira. Lá o relógio cobre todo o app, e a barra do navegador continua visível; com o app instalado, ela não existe. Conferir num iPhone antes de publicar.

## 6. Sinal de fim

- Um som curto e um aviso na tela quando acaba o regressivo, o estudo ou o descanso. A caixa **Som ao terminar** liga e desliga; vem ligada. ◆
- **Limite conhecido:** com a aba escondida, o navegador pode atrasar o som em até um minuto; com o celular bloqueado, ele pode não tocar. A conta do tempo não é afetada.
- Quem reabre o app depois do fim vê a situação certa, sem som atrasado. ◆

## 7. Fora da tela do cronômetro

- O **cartão flutuante** mostra o modo: "Regressivo", "Pomodoro · estudo" ou "Pomodoro · descanso", com o mesmo número do mostrador. Passa a aparecer também no descanso, no fim do descanso e no fim do regressivo, quando o botão **Pausar** vira **Voltar ao estudo** ou some. ◆
- O tempo no alto da tela segue a mesma conta.
- Trocar de concurso pausa o estudo, como hoje. Um descanso em andamento continua. ◆

## 8. Exemplos que viram teste

A numeração começa em EX-117, depois dos da fase 2.

- **EX-117** Livre, alvo de 60, 75 min corridos → mostra 1:15:00 e "+15:00"; registra 75.
- **EX-118** Livre sem alvo, 75 min corridos → mostra 1:15:00, sem "faltam"; registra 75.
- **EX-119** Regressivo de 60, concluído com 20:00 na tela → registra 40.
- **EX-120** Regressivo de 60 esquecido por 3 horas → mostra 00:00; registra 60.
- **EX-121** Regressivo de 60 encerrado às 9h00; às 9h30, "+10 min" → acaba às 9h40; registra 70.
- **EX-122** Regressivo de 60 iniciado às 8h00, pausado das 8h20 às 8h35 → acaba às 9h15; registra 60.
- **EX-123** Pomodoro 25/5 iniciado às 8h00 → às 8h27, descanso com 03:00 na tela e 25 min estudados.
- **EX-124** O mesmo, às 9h00, sem ninguém tocar → esperando, 25 min estudados.
- **EX-125** Pomodoro 25/5 com dois estudos completos e 10 min do terceiro → um registro de 60 min.
- **EX-126** Descanso de 5 min encurtado aos 2 → o segundo estudo começa na hora, e o descanso não entra no registro.
- **EX-127** App fechado às 8h10 e reaberto às 8h28 → descanso com 02:00 na tela, 25 min estudados.
- **EX-128** Pomodoro 25/5 iniciado às 8h00, pausado das 8h10 às 8h20 → o descanso começa às 8h35.
- **EX-129** Card com 40 min pendentes aberto no Regressivo → começa em 40:00.

## 9. O que muda por dentro

- `core-engine`: arquivo novo `cronometro.ts`, puro, que recebe o cronômetro guardado e o "agora" e devolve a situação (parado, estudando, pausado, encerrado, descansando ou esperando), o tempo estudado, o tempo do mostrador e a fração. As ações (iniciar, pausar, voltar ao estudo, somar minutos) também ficam lá. Teste primeiro.
- `estado.tsx`: o cronômetro guardado ganha modo, tempos e instante do descanso. `decorridoMs` dá lugar à função do motor na tela, no cartão, no alto da tela e na troca de concurso.
- `acumuladoMs` e `correndoDesde` continuam a guardar o tempo de **estudo**: `app-aberto.ts` os lê para não apagar, ao sair da conta, tempo ainda não registrado. No descanso, `acumuladoMs` já precisa ter o estudo feito.
- Telas: os mostradores ficam num componente só, usado na tela do cronômetro e na tela cheia. `Foco.tsx` já tem 256 linhas; a tela cheia nasce em arquivo próprio.
- O voltar do celular passa por `voltar.ts`, como nas outras janelas.
- **Nada muda no banco, nos canais, na nuvem nem nas regras do Firestore.** Não há migração.
- Fumaça: um bloco em cada modo, a troca de mostrador no meio e a tela cheia, no computador e no toque. O relógio do navegador é adiantado pelo Playwright, para a fumaça não esperar 25 minutos.
- SPEC, artigo da Ajuda, `apps/web/novidades.json` e `docs/decisoes.md` acompanham.

## 10. Modelo por etapa

| Etapa | Modelo | Esforço |
|---|---|---|
| Plano e regras no motor (seções 3 e 8) | Opus | médio |
| Mostradores, tela cheia e cartão | Sonnet | alto |
| Fumaça, textos e novidades | Haiku | padrão |

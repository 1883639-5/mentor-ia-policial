# Bizu em tela cheia e Mural: desenho

Data: 2026-12-29. Só web (`window.pf.recursos`); o Windows segue congelado. Prévia: `docs/design/previas/bizu-cheia-e-mural/index.html`.

**Situação:** aprovado pelo usuário em 2026-12-29, com o pausar e retomar dentro do Bizu (A1), já incluído. Nenhum código antes de a sessão do estudo misto terminar as fumaças e o usuário avisar. O plano será escrito sobre o `main` já com o estudo misto. Este desenho foi conferido no ramo `claude/estudo-misto-codigo-1b464e` (e9cf732).

**Por quê:** no tablet, a folha do Bizu perde muito espaço para bordas, páginas e barra. E o usuário quer escolher na hora o que estudar, sem seguir o cronograma à risca.

**Tamanho:** tela cheia, pequena. Mural, média. Os dois sem banco novo, sem migração, sem mexer na nuvem e sem biblioteca nova. Uma versão só, com uma publicação e uma rodada das fumaças completas.

---

# Parte A: Bizu em tela cheia (SPEC 4.8 e 4.18)

## A1. O que muda

- Botão **Tela cheia** no cabeçalho da janela, ao lado de Exportar PDF.
- A folha cobre o app inteiro, inclusive o cartão do cronômetro, e o app pede a tela cheia do navegador, como o cronômetro já faz. No tablet somem também a barra de cima e a de baixo do aparelho.
- **Cabeçalho fino**, numa linha: botão **Páginas**, matéria e assunto, situação do salvamento, tempo do cronômetro, Exportar PDF (escrito só "PDF") e **Sair da tela cheia**. Em telas estreitas, como o tablet em pé, os dois botões ficam só com o ícone, para o assunto caber.
- **Páginas recolhidas.** O botão mostra "Página 2 de 5" e abre a lista por cima da folha, com as mesmas ações de hoje. Escolher uma página fecha a lista.
- **Barra de formatação** sem as palavras "Cor" e "Marca-texto" (o nome continua para leitor de tela), para caber numa linha no tablet deitado. Em pé, pode ocupar duas.
- **Folha:** no toque, usa a largura toda, com margem pequena. No computador, até 1.100 px, porque linha mais longa que isso cansa a leitura.
- **Tempo do cronômetro, com pausar e retomar** (pedido do usuário em 2026-12-29). Fica no cabeçalho do Bizu, na janela e na tela cheia, só com um bloco iniciado.
  - Um botão ao lado do tempo: ⏸ pausa, ▶ retoma de onde parou. Pausar não fecha o Bizu, não sai da tela cheia e não mexe no texto nem no cursor.
  - Faz o mesmo que o botão do cartão flutuante, inclusive no Pomodoro (descanso) e no Regressivo. Com o tempo encerrado, o botão some, como lá.
  - Sem contar, o tempo fica apagado e com o nome da situação ("pausado", "descanso", "tempo encerrado"). Em telas estreitas, o nome fica só para leitor de tela.
  - Zerar e concluir continuam na tela do Cronômetro e no Mural.

## A2. Sair

| Ação | Resultado |
|---|---|
| Botão **Sair da tela cheia** | Volta à janela, no mesmo ponto do texto |
| Esc ou o voltar do aparelho | O mesmo. Só o seguinte fecha o Bizu |
| Menu ou lista de páginas aberta | O primeiro Esc fecha o que está por cima |
| Fechar (×), que continua no cabeçalho | Grava, fecha o Bizu e sai da tela cheia |

- Entrar e sair não recria o editor: cursor, seleção e "desfazer" ficam.
- A escolha é lembrada neste aparelho: quem usa em tela cheia abre o próximo Bizu assim.
- Se o navegador recusar a tela cheia (Safari do iPhone), a folha cobre o app do mesmo jeito.
- Avisos e erros continuam aparecendo por cima da folha.
- Com o Bizu em tela cheia, a janela de recado novo espera, como na tela cheia do cronômetro (6.37).

## A3. Fora

Caneta, fundos de página e expandir por cima de outras telas do app. No celular o botão existe, mas o editor continua como está: a lista segue dizendo que para editar é melhor o computador.

---

# Parte B: Mural (SPEC 4.4, 6.15, 6.17, 6.38)

## B1. O que é

Uma visão a mais do Cronograma, no mesmo seletor: Mês · Semana · Dia · **Mural** · Prioridades. São os **mesmos blocos**, lidos do mesmo lugar. O que muda no Mural muda no calendário, e o contrário. A visão é lembrada por concurso, como as outras.

## B2. Colunas

| Coluna | O que entra | Ordem |
|---|---|---|
| **A fazer** | Blocos pendentes sem tempo registrado: atrasados, hoje, próximos dias e bandeja. Reforços e revisões marcadas também | Atrasados, Hoje, cada dia e, no fim, Bandeja, com o total de cada grupo |
| **Fazendo** | O bloco do cronômetro e os que já têm parte do tempo ("30 de 60 min") | O do cronômetro primeiro |
| **Feito** | Concluídos do cronograma em curso | Por dia de estudo, do mais recente ao mais antigo |

- **Filtro em A fazer:** Hoje, 7 dias (padrão) ou Tudo. Atrasados aparecem sempre; a bandeja, em 7 dias e Tudo. Lembrado no aparelho.
- **No Ciclo:** A fazer são as sessões que faltam na volta, na ordem dela, e Feito são as já feitas na volta. O filtro some. Quando a última fecha a volta, as colunas passam para a volta seguinte, com aviso.
- **"Fazendo" não é guardado.** Sai do cronômetro e do tempo já registrado, então nunca fica desencontrado do calendário.
- Estudo avulso, simulado e Arena não são blocos do cronograma e não aparecem. Se o cronômetro estiver contando um estudo avulso, ele aparece no alto de Fazendo, sem ser arrastável.
- As três colunas têm a altura da tela e rolam por dentro: a coluna de destino está sempre à vista.

## B3. O card

Tipo (com a cor de sempre), matéria, assunto, minutos e o selo **Seu**. Reforço mostra o prazo. Clicar no card abre o **mesmo painel do bloco** do calendário.

| Coluna | Botão no card |
|---|---|
| A fazer | **Começar** |
| Fazendo, com o cronômetro | O tempo correndo, a barra, **Pausar** (ou Continuar) e **Concluir** |
| Fazendo, sem o cronômetro | "30 de 60 min", a barra e **Continuar** |
| Feito | ✓ e o tempo estudado |

Tudo o que se faz arrastando também se faz por botão, no card ou no painel.

**Placar no card (questões).** Pedido do usuário em 2026-12-29. Com o cronômetro num card que termina em bateria (Questões, Teste e reforço com a caixa da bateria marcada), o card mostra **Certas**, **Erradas** e **Branco**, cada um com −, número e +, e o total de questões.
- Dá para tocar no + a cada questão ou digitar o número. O relógio não para, e também dá para mudar com ele pausado.
- Com alguma errada, aparece **Por que errei**, opcional, com os mesmos motivos da tela de bateria.
- O placar fica guardado no aparelho junto com o cronômetro. Fechar o app não perde nada.
- **Concluir** abre a tela de bateria com matéria, assunto, tempo, placar e motivos preenchidos. Ela não some porque ainda faltam os motivos das erradas que ficaram sem classificar, o "revisei antes?" e o gabarito.
- Concluir pela tela do Cronômetro ou pelo cartão flutuante leva o mesmo placar.
- Se o cronômetro estiver em **Teoria + questões** (6.42), o card mostra o resumo das baterias e **+ Bateria**, com a janela que já existe.

## B4. Mover

| De → para | O que acontece |
|---|---|
| A fazer → Fazendo (**Começar**) | O cronômetro começa naquele bloco, no modo que a pessoa usa. A tela continua no Mural |
| Fazendo → Feito (**Concluir**), tempo suficiente | Grava e abre **Estudo gravado** (páginas, observação e revisões), como em Concluir bloco |
| Fazendo → Feito, faltando tempo | Pergunta antes (B5) |
| Fazendo → Feito, em Questões ou Teste | Abre a bateria preenchida, já com o placar do card; salvar conclui o bloco e volta ao Mural. Sair sem salvar deixa o bloco em Fazendo, pausado e com o placar |
| A fazer → Feito, em Questões ou Teste | Abre a mesma tela de bateria, com os minutos previstos e o placar vazio. O card só muda de coluna depois de salvar |
| A fazer → Feito, nos outros tipos | Abre o painel do bloco em **Registrar estudo**, com os minutos previstos. O card só muda de coluna depois de registrar |
| Fazendo → A fazer, só com tempo do cronômetro | Pergunta: **Registrar o tempo** ou **Descartar** |
| Fazendo ou Feito → A fazer, com registro | **Desfazer registro**, com confirmação e os minutos que serão apagados |
| Feito → Fazendo | Não muda. Aviso: "Este bloco já foi feito. Leve para A fazer se quiser refazer." |

- **Soltar em Feito nunca conclui sem horas.** O "Marcar como feito" de hoje só muda a situação do bloco; no Mural sempre há um registro.
- **Bloco com bateria:** desfazer é recusado hoje, porque a bateria se exclui no Histórico. O Mural mostra esse aviso, com o botão **Abrir Histórico**.
- **Adiantar matéria:** qualquer bloco pode começar, de qualquer dia. As horas contam hoje, e o calendário mostra o bloco feito hoje, como já acontece.
- **Trava didática (6.5):** começar questões antes da teoria do mesmo assunto mostra o aviso de sempre, e a pessoa pode seguir.
- **Aprofundamento** ("Você escolhe") não tem matéria: Começar abre o painel, para escolher antes.

## B5. As duas perguntas novas

**Faltou tempo.** Ao concluir com menos do que falta no bloco, além da folga de 6.38 (até 5 min, sem passar de um quarto): "Você estudou 32 de 60 min."
- **Terminei o conteúdo:** o bloco vai para Feito com 32 min (6.15).
- **Continuar depois:** grava os 32 min, e o bloco fica em Fazendo com "32 de 60 min".
- Fechar a pergunta não grava nada, e o relógio segue.

**Já há um estudo em andamento.** Ao começar outro bloco com tempo no cronômetro: "Contabilidade está com 32 min. Esse tempo não passa para Português."
- **Concluir Contabilidade antes:** segue o caminho de Concluir. O outro bloco não começa sozinho.
- **Descartar os 32 min e começar:** zera e começa o novo.
- Fechar a pergunta (×) cancela: nada muda.

Hoje, abrir o cronômetro por outro bloco com o relógio andando passa o tempo já contado para o bloco novo, sem perguntar. **A mesma pergunta passa a valer no botão Cronômetro do painel do bloco**, para as duas portas se comportarem igual.

## B6. Arrastar

- **Computador:** com o mouse. **Tablet:** toque longo no card (cerca de um terço de segundo) e arrastar; toque curto abre, e deslizar rola a coluna. O arrastar que existe hoje no Cronograma não funciona no toque, então o Mural tem o seu.
- A coluna de destino fica destacada, com o que vai acontecer escrito nela: "Solte para começar", "Solte para concluir".
- **Celular:** uma coluna por vez, em abas com a contagem ("A fazer 9 · Fazendo 1 · Feito 6"). Sem arrastar: só os botões.
- Teclado e leitor de tela usam os botões; a mudança de coluna é anunciada.

## B7. Cronômetro

- Enquanto o Mural está aberto, o cartão flutuante do cronômetro não aparece: o card em Fazendo já mostra o tempo, e ele cobriria a coluna Feito.
- O cronômetro passa a lembrar qual card o abriu, também em reforço e revisão marcada (hoje só guarda o de bloco comum). Fica no aparelho, como o resto do cronômetro.
- Pomodoro e Regressivo funcionam no card: descanso e "tempo encerrado" aparecem no lugar do tempo.

## B8. Fora

Criar colunas, cards soltos (lembretes), Post-its, mudar a ordem ou o dia arrastando dentro do Mural (para isso há Mover para, no painel) e limite de cards por coluna.

---

# Caminhos considerados

| Decisão | Escolhido | Descartado |
|---|---|---|
| Fazendo | Sair do cronômetro e do tempo registrado | Coluna gravada no banco: pediria migração e poderia desencontrar do calendário |
| Onde fica | Visão do Cronograma | Tela própria no menu: mais um item, e afastada do calendário que ela espelha |
| Arrastar | Código próprio, por ponteiro, para mouse e toque | `@dnd-kit`: mais uma dependência para três destinos. O arrastar do navegador: não funciona no toque |
| Tela cheia do Bizu | A mesma janela, que cresce | Outra tela: recriaria o editor e perderia cursor e "desfazer" |

# Exemplos que viram testes

Os números finais (EX-…) saem no plano, depois do último do estudo misto.

1. Bloco de Português de 60 min, daqui a dois dias. Começar, 60 min, Concluir → Feito, com 60 min em hoje.
2. O mesmo com 32 min e "Continuar depois" → Fazendo, "32 de 60 min"; na Semana, o bloco segue aberto.
3. O mesmo com 32 min e "Terminei o conteúdo" → Feito com 32 min.
4. 56 de 60 min → conclui sem perguntar. 54 de 60 → pergunta.
5. "Marcar como feito" na tela Hoje → o card aparece em Feito no Mural.
6. Contabilidade com 32 min no relógio; começar Português → pergunta. Descartar → Português começa do zero, e os 32 min não vão para ele.
7. Bloco de Questões: Concluir → bateria preenchida. Salvar → Feito, mesmo com menos tempo que o previsto.
8. Feito com registro de 60 min → A fazer: confirma, apaga os 60 min e o bloco volta ao dia dele.
9. Feito com bateria → A fazer: recusado, com Abrir Histórico.
10. Filtro Hoje: atrasados e hoje. 7 dias: até hoje + 6, e a bandeja. Tudo: até o fim do cronograma.
11. Ciclo: começar a terceira sessão da volta, fora da ordem → Fazendo; concluir → Feito, e a próxima da volta não muda.
12. Reforço concluído com menos tempo → continua em Fazendo com o que falta, no mesmo prazo (reforço não se divide).
13. Questões com 14 certas, 5 erradas e 1 em branco no card, 21 min: Concluir → bateria com 20 questões, 21 min e o placar. Sair sem salvar → o card segue em Fazendo com 14, 5 e 1.
14. Questões de 45 min, de A fazer para Feito → bateria com 45 min e placar vazio. Cancelar → continua em A fazer.
15. Questões com placar; começar outro bloco → a pergunta diz "21 min e 20 questões". Descartar zera os dois.
16. Bizu em tela cheia com 22:17 no relógio: pausar → fica em 22:17, a folha segue aberta com o texto e o cursor no lugar. Retomar → conta a partir de 22:17.

# Para o plano

- `concluir` mora dentro de `Foco.tsx`. Sai para uma peça comum, usada pelo Foco e pelo Mural, sem mudar o Foco.
- A montagem das colunas é regra pura em `core-engine`, teste primeiro.
- "Terminei o conteúdo" usa `blocoRegistrar`; "Continuar depois" usa o caminho atual do cronômetro (6.38). Em reforço, a pergunta não aparece: vale 6.15.
- A bateria vinda do Mural vai com o card ligado, para concluir mesmo com menos tempo.
- O placar do card aproveita o estudo misto (6.42): a lista de baterias guardada no cronômetro, com uma entrada só, e o `placar` que a tela de bateria já recebe. Hoje a lista trava o tipo do estudo e só vai para a bateria em Teoria + questões: rever os dois pontos.
- O SPEC cita `@dnd-kit/core` em 4.4, mas o app usa o arrastar do navegador: corrigir o texto junto.
- Atualizar SPEC, Ajuda, `apps/web/novidades.json` e as duas fumaças, com paradas novas nas partes do Bizu e do Cronograma.
- Conferir no tablet de verdade: tela cheia sem as barras do aparelho, toque longo e o voltar. A fumaça só simula o toque.

**Modelo:** plano em Opus; execução em Sonnet, esforço alto, em sessão nova.

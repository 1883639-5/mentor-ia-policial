# Cronograma livre, baixa automática e alinhamento (etapa 1 de 5)

Data: 2026-12-28. Situação: **desenho e prévia aprovados pelo usuário em 2026-12-28**, com os itens ◆. Prévia em `docs/design/previas/cronograma-livre/index.html`. Plano em `docs/superpowers/plans/2026-12-28-cronograma-livre.md`. Nada implementado. Os itens com ◆ são propostas deste desenho, não pedidos do usuário.

Mudança **média**: banco, regra e telas. Só na versão web. Mexe nas seções 4.3, 4.4, 6.4, 6.5, 6.15, 6.16, 6.17, 7 e 8 do SPEC. O código parte de `main` (web 1.14.0). Atende os pedidos 1, 2 e 9 de 2026-12-28.

## 1. Para que serve

- **Pedido 1.** A pessoa manda no próprio cronograma, mesmo quando foi o Mentor que o montou. Uma usuária, com cronograma livre, não conseguia mudar a ordem do ciclo, excluir nem acrescentar estudos.
- **Pedido 9.** Estudar o que estava previsto conclui o bloco, por qualquer caminho: cronômetro, lançamento manual ou bateria.
- **Pedido 2.** Botões, campos e blocos alinhados no sistema todo.

**Seria fracasso:** o app desfazer sozinho o que a pessoa mudou; um estudo contar duas vezes; um bloco ser concluído sem a pessoa saber qual foi; um assunto contar como visto no edital sem ter sido estudado.

**Fora desta entrega:** mudar a ordem dos blocos dentro do mesmo dia no modo Por dia (mover entre dias já existe, e com horários fixos há "Trocar de horário"); a janela "Detalhes do cronograma atual" (etapa 4); observação e páginas (etapa 2).

## 2. Como é hoje

- No **Ciclo**, o painel do bloco esconde Excluir e Mover (`painel-bloco.tsx`, `!emCiclo`) e `moverItem` recusa as sessões do ciclo (`motor.ts`, `recusarCiclo`). `excluirItem` já aceita sessão do ciclo no banco.
- **Editar** muda duração, tipo e tópico, mas não a matéria. Não há como acrescentar um estudo, em nenhum modo.
- O **cronômetro** grava por `tempoRegistrar`, que não liga o estudo a bloco nenhum. Isso vale mesmo quando ele foi aberto pelo bloco: só o Reforço guarda o vínculo (`cronometro.ts`, `doCard`). O lançamento manual e a bateria avulsa também não ligam.
- As telas usam **nove alturas** de controle (28, 30, 32, 34, 36, 38, 40, 44 e 46 px). Botão tem 36 e campo tem 38, então os dois nunca alinham na mesma linha.

## 3. Cronograma livre

Vale nos dois modos (Por dia e Ciclo) e nos dois conteúdos (Livre e Mentor). Só para bloco que ainda não foi feito. Reforço continua como é, porque nasce de uma bateria e tem prazo.

### 3.1 O que a pessoa pode fazer
| Ação | Por dia | Ciclo |
|---|---|---|
| Trocar a matéria | Editar | Editar ou Editar volta |
| Excluir | painel do bloco (já existe) | painel do bloco ou Editar volta |
| Acrescentar | **Adicionar estudo**, com o dia | **Adicionar estudo**, com a posição |
| Mudar a ordem | Mover para (já existe) | Editar volta, ou Antes e Depois no painel |

- **Trocar a matéria:** o campo Matéria entra em Editar. Ao trocar, o tópico volta para "Sem tópico". Bloco com tempo já registrado não troca de matéria: a tela pede para desfazer o registro antes.
- **Adicionar estudo:** matéria, tipo, tópico (opcional), duração e lugar. Por dia: um dia do cronograma ou a bandeja. Ciclo: próxima sessão, depois de outra, ou fim da volta. ◆ A lista traz todas as matérias, também as que estão em espera no planejamento; escolher uma delas não muda o planejamento.
- **Editar volta:** janela com as sessões que faltam, na ordem. Arrastar ou usar as setas, trocar matéria e duração, excluir e adicionar. Nada vale antes de Salvar. As sessões já feitas aparecem no alto, sem edição.
- **Ajustar ciclo** continua, para mudar quanto cada matéria ocupa.

### 3.2 O que o app não desfaz
- ◆ Bloco adicionado ou com matéria trocada pela pessoa ganha a marca **Seu**. Ele fica quando se usa **Refazer cronograma**, ocupa o tempo do dia dele, e o Mentor distribui só o que resta.
- **Novo planejamento** continua tirando todos os pendentes, inclusive os marcados, e diz quantos saem.
- Bloco excluído não volta sozinho. Só Refazer cronograma ou Novo planejamento montam outros no lugar.
- ◆ No Ciclo, a caixa **Usar esta ordem nas próximas voltas** vem marcada. Com ela, a volta seguinte repete as matérias, a ordem e as durações da pessoa. No conteúdo Mentor, os assuntos continuam escolhidos por ele. **Voltar à ordem do Mentor** desliga, a partir da volta seguinte.
- Ajustar ciclo com uma ordem guardada avisa que ela será refeita, antes de gravar.
- Excluir a última sessão que falta fecha a volta e começa a seguinte, e a confirmação avisa.

### 3.3 Trava didática
◆ Hoje o app **recusa** pôr um tópico antes do pré-requisito (6.5). Quando a mudança é da pessoa, a recusa vira **aviso**, com "Colocar mesmo assim". O Mentor continua respeitando a trava no que ele monta.

### 3.4 Exemplos (viram testes)
- **EX-255** Volta Inf · Cont · Inf · Port, nada feito. Mover Port para o começo → Port · Inf · Cont · Inf, e a próxima sessão é Port.
- **EX-256** A mesma volta com a primeira Inf feita: a ordem nova só mexe nas três que faltam.
- **EX-257** Ordem guardada Port 60 · Inf 60 · Cont 30 → a volta seguinte nasce nessa ordem e com esses tempos, no Livre e no Mentor.
- **EX-258** Excluir a única sessão pendente → a volta fecha e a seguinte é gerada.
- **EX-259** Dia com 2h livres e um bloco Seu de 1h. Refazer cronograma → o bloco fica, e o Mentor põe só 1h nesse dia.
- **EX-260** Trocar Contabilidade por Português num bloco com 20 min registrados → recusado, com a orientação de desfazer o registro.
- **EX-261** Pôr DRE antes de Escrituração: sem confirmar, devolve o aviso; confirmando, grava.

## 4. Baixa automática

### 4.1 Quando
Ao gravar um estudo pelo cronômetro, pelo lançamento manual ou por uma bateria, sem bloco escolhido. Não vale para simulado nem Arena. Reforço e revisão marcada continuam só pelo próprio caminho deles.

Se o cronômetro foi aberto pelo bloco, é aquele bloco que recebe o estudo, enquanto a matéria for a mesma.

### 4.2 Qual bloco
1. Entram os blocos ainda abertos da **mesma matéria**. Por dia: os do dia em que se estudou, inclusive um dia passado. Ciclo: as sessões que faltam na volta, criadas até aquele dia.
2. Entre eles, a preferência é: mesmo tópico, depois mesmo tipo de estudo, depois a ordem.
3. Sem nenhum, o estudo fica avulso, como hoje.

### 4.3 Quanto
- O tempo cobre o bloco → **concluído**. ◆ Faltando 5 minutos ou menos, também conclui.
- O tempo é menor → o bloco continua aberto e mostra "30 de 60 min". O próximo estudo da matéria no dia soma nele.
- O tempo passa → o resto vai para o próximo bloco aberto da mesma matéria no dia. O que ainda sobrar fica no último bloco, e o total estudado não muda. Exceção: uma bateria abate um bloco só, porque o placar não se divide.

### 4.4 Edital
O tópico só conta como visto pelas regras atuais (6.10): bloco de Teoria ou Mapeamento concluído. O cronômetro não pergunta o assunto, então vale o do bloco, e o aviso diz qual é. Se a pessoa informou **outro** tópico, o bloco conclui com o tópico informado, e o previsto continua como não visto.

### 4.5 O aviso
Depois de gravar: "Português: 1h registrada. Bloco de hoje concluído: Crase." com o botão **Não era esse**. Ele desliga o estudo do bloco, que volta a aberto; o estudo fica avulso no Histórico. O mesmo botão aparece no painel do bloco, junto de Desfazer registro.

### 4.6 O que já foi estudado
◆ Na primeira abertura depois da atualização, a mesma regra roda uma vez sobre o cronograma em curso, no modo Por dia, para os estudos que ficaram sem baixa. Uma mensagem diz quantos blocos foram concluídos. No Ciclo não roda, porque as sessões não têm data.

### 4.7 Exemplos (viram testes)
- **EX-262** Hoje: Português 60 (Teoria, Crase). Cronômetro: Português 60, tipo Questões, sem bateria → bloco concluído.
- **EX-263** O mesmo bloco e 30 min → aberto, 30 de 60. Mais 30 à noite → concluído.
- **EX-264** 56 de 60 → concluído. 54 de 60 → aberto.
- **EX-265** Português 40 (Teoria) e 20 (Questões) no dia; estudo de 60 → os dois concluídos; o total do dia é 60, não 120.
- **EX-266** Estudo de Informática num dia só com Português → avulso.
- **EX-267** Estudo lançado hoje com data de ontem → conclui o bloco de ontem.
- **EX-268** Bloco Crase e estudo informado como Regência → bloco concluído com Regência; Crase continua como não vista.
- **EX-269** "Não era esse" → bloco aberto, com 0 min; o estudo continua no Histórico com os 60.
- **EX-270** Cronômetro aberto pelo segundo bloco de Português → a baixa é no segundo, não no primeiro.
- **EX-271** Reforço de Português aberto e nenhum bloco comum → a baixa não mexe no reforço.

## 5. Alinhamento

### 5.1 Regras (entram na seção 8 do SPEC)
1. **Duas alturas** no computador: 38 px (normal) e 32 px (compacta), para botão, campo e seletor. No toque continuam 44.
2. Na mesma linha, todos os controles têm a mesma altura.
3. Botões de uma mesma ação ficam juntos. Nenhum é empurrado sozinho para a direita. Se não couberem, a linha inteira se reorganiza em partes iguais.
4. Texto de botão nunca quebra nem passa da borda.
5. A margem do conteúdo é a mesma em todas as telas.

### 5.2 O que já foi visto
| Tela | Problema | Correção |
|---|---|---|
| Painel do bloco | Excluir cai sozinho para a direita | Editar e Excluir em partes iguais; Favoritar vira estrela ao lado |
| Arena › Cards | "Escolher arquivos" passa da borda do botão; a busca cai sozinha para outra linha | botão abaixo do título, na largura toda; filtro e busca na mesma linha |
| Histórico | dois seletores empilhados à esquerda e Disciplina solta à direita | uma linha para o período e outra para tipo e disciplina |
| Bizus | contorno do foco cortado dentro do campo de busca; botão 2 px menor que os campos | foco no campo inteiro; mesma altura |
| Cronograma | título 8 px fora da margem das outras telas; botões e barra de progresso desencontrados | mesma margem; progresso numa linha e botões noutra |

As outras telas passam pela mesma revisão durante a execução, nos três formatos.

### 5.3 Para não voltar
A fumaça ganha uma conferência em cada tela, no computador, no tablet e no celular: controles da mesma linha com a mesma altura e o mesmo alinhamento, e nenhum texto maior que o botão. Ela falha se uma tela nova sair do padrão.

## 6. Caminhos considerados

**Ordem do ciclo.** (a) Só reordenar a volta atual: mais simples, mas a pessoa teria de refazer a cada volta. (b) Guardar a ordem da pessoa e repetir. (c) Abandonar o ciclo automático no Livre: a pessoa montaria tudo do zero. Escolhido: **b**, com a caixa para desligar. ◆

**Baixa.** (a) Perguntar a cada estudo qual bloco foi: exato, mas é mais um passo, e o pedido é que seja sozinho. (b) Dar baixa sozinho e permitir corrigir. (c) Só colorir o dia como estudado, sem concluir o bloco: o Modo Atraso continuaria cobrando. Escolhido: **b**. ◆

**Alinhamento.** (a) Corrigir tela por tela: volta a desalinhar. (b) Acertar as medidas nos componentes comuns, revisar as telas e conferir na fumaça. Escolhido: **b**. ◆

## 7. Banco e nuvem

- `meta_items.da_pessoa` (sim ou não): bloco adicionado ou com matéria trocada pela pessoa. Entra na regra do que fica protegido ao refazer.
- `planejamentos.volta_pessoa_json`: a ordem guardada da volta (matéria e minutos), ou vazio.
- `settings.baixaRetroativa`: marca que a passada única de 4.6 já rodou.
- Uma migração. Os registros vão inteiros para a nuvem (6.28), então as regras do Firestore não mudam. Backup em arquivo (6.35): o de versão antiga abre, com os campos novos vazios.
- Google Agenda (6.32): as mudanças no cronograma entram na faixa "O cronograma mudou", como hoje.

## 8. O que fica a cargo de quem executa

Nomes de canais e funções; como dividir a sessão entre dois blocos (o Ciclo já faz isso em `registrarBloco`); a ordem das telas na revisão de alinhamento.

## 9. Conferência

Regras de 3.4 e 4.7 escritas teste primeiro. Durante o trabalho, só as partes afetadas da fumaça. Antes de publicar: `pnpm test`, `pnpm typecheck` e as duas fumaças completas. Sai como web 1.15.0.

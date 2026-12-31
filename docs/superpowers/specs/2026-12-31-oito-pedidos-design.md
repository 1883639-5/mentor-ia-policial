# Oito pedidos de 31/12: cronômetro, ciclo e mentor

Pedido do usuário em 2026-12-31. Só na web (SPEC 1). Prévia: `docs/design/previas/oito-pedidos/index.html` e `docs/design/previas/cenas-pixel/cenas-pixel.html`.

## Por quê
Quem estuda só por questões quer anotar bateria por bateria, como já faz em Teoria + questões, e estudar por meta. Quem monta o ciclo quer decidir tempo, Arena e mentor ali, sem ir a Configurações nem esperar o domingo.

## 1. Baterias no estudo de Questões (SPEC 6.42)
- "+ Bateria" aparece em Questões depois de iniciar, também em tela cheia. Lista, correção e remoção são as mesmas de Teoria + questões.
- Ao concluir, o registro chega com a soma das baterias. Continua sendo um lançamento só, do tipo Questões.
- Sem bateria anotada, tudo segue como hoje: os números entram no registro.
- Teste fica fora: é uma bateria única por definição.
- O bloco aberto pelo Mural já guarda baterias pelo placar (6.43). A lista é a mesma: o que se anota num lugar aparece no outro.

## 2. Meta de questões
- Campo "Meta (questões)" ao lado do tempo, em Questões e em Teoria + questões, nos modos Livre e Regressivo. No Pomodoro, a meta vale para o estudo inteiro.
- Quatro combinações: tempo e questões, só tempo, só questões, nenhum.
- O andamento conta as baterias anotadas, com certas, erradas e em branco. Aparece no cronômetro, na tela cheia e na animação ("18 de 30 questões").
- Bater a meta avisa uma vez e não para o relógio. Passar dela mostra "+N".
- Com tempo e questões, mostra o ritmo por questão e o ritmo que a meta pede.
- De 1 a 500. A última escolha fica no aparelho, como o alvo de tempo. Não vai para o histórico.

## 3. Trocar de mentor (muda SPEC 4.14 e 6.23)
Hoje a troca vale no domingo seguinte. Passa a perguntar quando:
- **Agora:** o nível novo vale na hora. As baterias do período atual são conferidas pela regra dele:
  - matéria que passa a pedir reforço ganha um;
  - reforço aberto e não começado recebe questões, duração e prazo do nível novo. O prazo conta de hoje;
  - ao descer de nível, o reforço que a regra nova não abriria é cancelado, se não foi começado;
  - o que já foi feito, a volta do ciclo e as matérias não mudam;
  - a avaliação já feita deste período é refeita. Os números não mudam com o nível (6.23, regra 4), só a cobrança e o tom.
- **Quando o ciclo atual terminar:** vale no primeiro dia depois do fim, ou no planejamento seguinte se a pessoa encerrar antes. Substitui a regra do domingo. A troca pendente aparece no cartão, com "Desfazer".
- Antes de confirmar "Agora", a janela lista o que vai mudar, calculado de verdade.
- Sem planejamento em andamento, troca na hora, sem perguntar.
- Troca já marcada para o domingo por versão anterior continua valendo na data dela.

## 4. Tempo no planejamento (muda SPEC 6.16, 6.17 e 6.31)
- O passo "Tempo" entra em Novo planejamento nos dois modos, Ciclo e Por dia, e substitui o passo "Horários".
- Vem preenchido com o tempo atual. Só grava ao concluir o planejamento; cancelar não muda nada.
- Configurações continua com o mesmo campo, para mudar no meio do ciclo.

## 5. Tempo da Arena
- No passo "Tempo": "Não reservar" ou "Reservar por dia", com os minutos (5 a 120). A mesma escolha fica em Configurações.
- Sem reserva, 4h são 4h de matérias. Os cards seguem na Arena e a meta diária dela não muda.
- Guardado à parte dos minutos (`arenaReserva`), para voltar com o valor antigo. É uma linha em `settings`, sem migração.
- Quem já usa continua reservando, até escolher o contrário.
- Mudar a reserva em Configurações refaz os dias seguintes, como mudar o tempo já faz.

## 6. Ciclo em pizza (SPEC 6.31)
- Só no modo Ciclo: "Cartões" ou "Pizza". A escolha fica no aparelho.
- Uma fatia por sessão, na ordem da volta, do tamanho dos minutos. A cor é da matéria.
- O anel de fora marca as sessões feitas; o contorno marca a próxima. No centro, a porcentagem e o tempo feito.
- Passar o mouse, tocar ou chegar com Tab mostra a sessão. A lista ao lado repete matéria, sessões e horas: nada depende só da cor.
- Oito cores conferidas para daltonismo, nos dois temas. Da nona matéria em diante, a fatia fica cinza com a sigla.

## 7. Animação da PF no Rio Amazonas (SPEC 6.44)
Barco de patrulha chega à margem, atraca, um policial fica de guarda, os demais entram na mata e voltam. Só para os perfis da PF. Prévia própria.

## 8. "Desconhecimento" por cima do botão
Corrigido em `causas-do-erro.tsx`. É ajuste pequeno, já no código.

## Caminhos considerados
- **Meta de questões como novo modo do cronômetro:** descartado. Obrigaria a escolher entre tempo e questões, e o pedido é poder usar os dois.
- **Troca de mentor sempre imediata:** descartado. O pedido é escolher.
- **Arena com 0 minuto em vez de sim ou não:** descartado. Perderia o valor antigo e zeraria a meta diária da Arena.

## Etapas
1. Baterias e meta em Questões, com a animação do Amazonas e o alinhamento.
2. Tempo e Arena no planejamento, com a pizza.
3. Troca de mentor.

Cada etapa sai testada. Publicar e mesclar, só a pedido.

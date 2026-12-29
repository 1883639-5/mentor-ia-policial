# Desafios novos do Coruja (etapa 5, item 7)

Data: 2026-12-29. Só na web. Versão 1.19.0. Amplia a SPEC 6.25. Prévia aprovada: `docs/design/previas/desafios-novos/index.html` (é dela que saem a arte, os textos e a disposição).

## Por que

Hoje há 7 desafios e no máximo um por semana. O pedido: mais desafios com brevê, no máximo 2 por semana, oferecidos quando houver dificuldade ou queda, repetíveis depois de um tempo, e lendários temporários que nunca voltam.

## O que entra e o que não entra

Entra: 12 desafios novos, um segundo desafio na semana (só de queda), repetição com descanso de 4 semanas e 6 lendários de 2027.

Não entra: lendários de 2028 em diante, notificação, mudança nas metas dos 7 atuais, tempo do mentor nos novos.

Não pode acontecer: punição por recusar ou não cumprir; oferta de desafio impossível de cumprir; brevê já ganho sumir ou mudar.

## Caminhos considerados

1. **Tudo numa tabela só (escolhido).** Semana, queda e lendário são linhas de `desafios`, com uma coluna `vaga`. Reaproveita medida, encerramento, comemoração e Conquistas. Custo: rever tudo o que supõe um desafio só.
2. **Lendários calculados à parte**, gravando só o ganho. Mexe menos nos semanais, mas duplica tela, comemoração e histórico.

## Banco (migração 0024)

- Coluna `vaga`: `semana` (padrão, vale para as linhas antigas), `queda` ou `lendario`.
- Sai o índice único de `semana`; entra o único de (`vaga`, `semana`).
- Lendário: `id` fixo `lendario:<nome>-<ano>`, `semana` = data em que abre, `aceito_em` = essa data, `termina_em` = último dia.
- Toda consulta que hoje pega "o da semana", "o em andamento" ou "o anterior" passa a filtrar por `vaga`.

## Vagas e oferta

| Vaga | Candidatos | Quando |
|---|---|---|
| `semana` | os 19 (7 atuais e 12 novos) cuja condição valha | primeira leitura da semana (domingo a sábado), sem outro da mesma vaga em andamento, fora do Modo Atraso |
| `queda` | N1 a N4 | em qualquer leitura da semana em que a condição valha, sem linha `queda` nessa semana nem outra em andamento |
| `lendario` | os 6 da lista | ver abaixo; não conta nos 2 por semana |

- O limite é de 2 **ofertas novas** por semana. Um aceito na semana anterior que ainda corre não impede a oferta da outra vaga.
- O da vaga `semana` é sorteado antes; a `queda` não repete a chave dele.
- No Modo Atraso só existe N1, pela vaga `queda`.
- Cada oferta pode ser aceita, trocada uma vez (dentro dos candidatos da sua vaga) ou recusada.
- Nada é oferecido antes de o primeiro acesso ser concluído.
- **Repetição:** a chave que apareceu numa oferta não volta nas 3 semanas seguintes (volta na 4ª), em qualquer vaga. Substitui o "não repete o último se houver outro". A chave é o tipo; em N2 é tipo e matéria; em N5, tipo e assunto. O desafio trocado não descansa. Sem candidato livre, a semana fica sem desafio.
- **Sorteio:** ponderado como hoje, semente por semana e vaga. Pesos (decisão minha): novos 2, menos N2 (3); na vaga `queda`, N1 4, N2 3, N3 2, N4 2.

## Os 12 novos

Metas em Fácil / Médio / Difícil. Estrelas 1 / 2 / 3, como hoje. Nenhum soma tempo do mentor. "Dia estudado" é o da sequência: 30 min (`MIN_DIA_ESTUDADO`). Tempo e horas contam todo registro, inclusive a Arena, como nas Insígnias. Só vale o feito depois do aceite.

| Cód. / tipo | Aparece quando | Meta e prazo | Como se mede |
|---|---|---|---|
| N1 `retorno` Rota de volta | 4 dias completos sem nenhum registro; antes disso, 4+ dias estudados nos 14 que terminam no último registro | 2 / 3 / 4 dias estudados seguidos, em 7 d | maior sequência dentro do prazo |
| N2 `mira` Zerar a mira | matéria com 10+ questões nos últimos 28 dias e nos 28 anteriores, e acerto 10 pontos ou mais abaixo; vale a maior queda | 30 q 7 d, até 5 pontos abaixo do acerto anterior / 45 q 7 d, o anterior / 60 q 6 d, 5 acima (teto 95%) | como o "Acerto de contas", no formato padrão |
| N3 `marcha` Marcha forçada | os 7 dias até ontem somam 70% ou menos da média semanal dos 28 dias anteriores; pede 35 dias de uso e média de 2h ou mais | 90% / 100% / 115% da média, arredondada a 30 min, em 7 d | minutos estudados; a tela mostra em horas |
| N4 `ordem` Ordem de serviço | 3+ blocos dos 7 dias até ontem não concluídos, e 3+ marcados nos próximos 7; não existe no Ciclo | 60% / 75% / 90% dos blocos dos próximos 7 dias | o total é fixado no aceite; contam os concluídos com data nesses dias; blocos de desafio ficam de fora |
| N5 `pontocego` Ponto cego | 3+ erros do mesmo assunto no caderno nos últimos 28 dias | 15 q 7 d 50% / 20 q 6 d 60% / 30 q 5 d 70% (múltipla escolha +10) | questões registradas naquele assunto; o texto pede para escolher o assunto ao registrar |
| N6 `volume` Volume de fogo | 5h+ em 14 dias, com menos de 25% em questões (bateria, questões ou teste) | 80 / 150 / 250 q em 10 d, qualquer matéria | certas, erradas e brancos somados |
| N7 `varredura` Varredura | 14 dias de uso e 3+ matérias do planejamento ativo sem registro há 14 dias | 2 / 3 / 4 delas, com 30 / 30 / 45 min cada, em 7 d | a lista é gravada na oferta; o texto cita até 3 nomes |
| N8 `ronda` Ronda das revisões | 3+ revisões marcadas com data passada | 3 / 5 / 7 revisões em 7 d, limitado às pendentes que vencem até o fim do prazo | revisões marcadas concluídas |
| N9 `memoria` Memória de serviço | 30+ cards respondidos na Arena em 14 dias com acerto abaixo de 70% | 50 / 100 / 150 cards em 7 d, com 70 / 80 / 85% | a primeira resposta de cada card no dia; card fora da conta não entra |
| N10 `prova` Prova de fogo | 30+ dias desde o último simulado (sem nenhum: 30 dias de uso) e 20%+ do edital Iniciado ou Finalizado | 1 simulado em 14 / 10 / 7 d | simulado lançado depois do aceite |
| N11 `leitura` Marcha de leitura | páginas dos últimos 7 dias 30% ou mais abaixo dos 7 anteriores, que tinham 30+ | 60 / 120 / 200 páginas em 7 d | soma das páginas anotadas (6.39) |
| N12 `bandeira` Fincar bandeira | 3+ assuntos Iniciados há 14 dias ou mais | 1 / 2 / 4 deles Finalizados, em 10 d | a lista é gravada na oferta; situação da 6.40 |

**Acerto em N9** (decisão minha): conta o Certo ou Errado e também a pergunta e resposta, em que "Errei" vale como erro. A Estatística separa as duas; sem a segunda, quem usa baralho do Anki quase nunca veria o desafio.

Matéria extra excluída ou assunto excluído: o desafio dele, oferecido ou aceito, sai como recusado (regra atual da 6.33). Em N7 e N12, basta um item da lista ser excluído. Extras entram nos desafios de matéria; o percentual do edital (N10) as deixa de fora.

## Lendários de 2027

Lista fixa em `core-engine`. Meta única para todo nível, sem aceite, sem troca, sem recusa, sem punição. Brevê com arte própria (escudo, asas, ouro, ano).

| Cód. | Nome | De / até | Meta (todas as partes) |
|---|---|---|---|
| L1 | Alvorada | 10/01 a 23/01 | 10 dias estudados e 20h |
| L2 | Plantão da folia | 06/02 a 10/02 | 5 dias estudados seguidos e 10h |
| L3 | Tiradentes | 01/04 a 21/04 | 21h e 210 questões |
| L4 | Campanha de inverno | 01/07 a 31/07 | 1.000 questões |
| L5 | Sete de setembro | 01/09 a 07/09 | 7 dias seguidos com 1h ou mais |
| L6 | Última guarda | 20/12 a 31/12 | 10 dias estudados e 1 simulado |

- Valem os registros com dia de estudo dentro das datas **e gravados até o fim do último dia**. Lançar depois não ganha o brevê.
- Questões são certas, erradas e brancos de todo registro, simulado incluído. O simulado de L6 tem data dentro do prazo e é lançado até o último dia.
- O que foi registrado antes de o app ser atualizado conta: a medida começa na data de abertura, não no dia em que a pessoa viu o desafio.
- A linha é criada na leitura quando o lendário está aberto, ou quando já fechou e a meta foi cumprida com registros do prazo. Fechado e não cumprido sem linha aparece como "encerrado" só pela data.
- Cumpre assim que todas as partes forem atingidas. Vale também no Modo Atraso.
- **É por concurso**, como os outros desafios (decisão minha): quem estuda para dois cumpre a meta dentro de um deles.
- Um desafio passa a ter uma ou mais metas (`alvo` e `unidade` guardam a primeira).
- O brevê lendário tem dificuldade 3 nos dados, para caber onde os outros cabem; na tela não mostra estrelas de nível.

## Telas

- **Início:** até 3 quadros, na ordem lendário (aberto e não ganho, com o progresso de cada parte), semana e queda ("Segundo desafio da semana · o Coruja viu uma queda"). Cumprido vira a linha "ver o brevê", como hoje.
- **Conquistas > Desafios:** os em andamento, a fileira "Lendários de 2027" (ganho em data, em andamento, encerrado, ainda não abriu) e os cumpridos. O subtítulo passa a falar em até dois por semana.
- **Comemoração:** a janela do brevê entra na fila para cada cumprido ainda não visto, não só o da semana.
- **Perfil e Colegas:** os brevês novos e os lendários aparecem com a arte deles. A ficha ganha o nome do lendário; versão antiga do app ignora o que não conhece. As regras do Firestore não mudam (`numeros` é texto).
- **Ajuda e falas do Coruja:** textos para a queda e o lendário nos três níveis; "o próximo sai no domingo" ajustado.
- Claro e escuro, amarelo e azul, celular e tablet, como o resto.

## Restrições e testes

- Regras puras em `core-engine` (candidatos, sorteio, descanso, medida com várias metas, lista de lendários), teste primeiro, exemplos a partir de EX-323. SPEC 6.25 atualizada.
- Testes do banco: migração sobre um banco com desafios antigos; lendário com leitura antes, durante e depois do prazo; registro lançado depois do prazo.
- Fumaça da web com as partes afetadas durante o trabalho e as duas completas antes de publicar.

## Fica para quem programa

Nomes de funções e arquivos, textos de "porquê" (no tom dos atuais, com os da prévia como modelo), desenho dos ícones quando a prévia não bastar. Um aparelho com a versão antiga que receba o banco novo pela nuvem já está coberto: o app pede para ser atualizado (`decidirConcurso`, "app-antigo").

## Prazo

A Alvorada abre em 10/01/2027 e fecha em 23/01/2027. Publicar depois do dia 10 não tira dias de ninguém, pela regra de medida acima, mas quem não vê o desafio não se prepara para ele. Se o resto atrasar, os lendários vão ao ar antes.

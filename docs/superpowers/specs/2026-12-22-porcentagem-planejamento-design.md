# Porcentagem e sessões no planejamento

Data: 2026-12-22. Situação: **aprovado em 2026-12-22**, desenho e prévia das telas (`docs/design/previas/porcentagem/index.html`); ainda não implementado.

Primeira de seis fases pedidas no mesmo dia (seção 8). Mexe nas seções 4.18, 6.16, 6.17 e 6.20 do SPEC. Só na versão web: o app do Windows está congelado.

## 1. Para que serve

No último passo de **Novo planejamento**, o tempo de cada matéria só pode ser mudado em minutos por volta, e só no Ciclo. Quem tem dificuldade com essa conta não consegue dizer "quero 40% em Informática". No Cronograma, a lista de blocos nem pode ser mudada.

**Objetivos**

- Ver quanto cada matéria ocupa, em %, no Ciclo e no Cronograma.
- Mudar o tempo de uma matéria em %, em sessões (ou blocos) ou em horas, sem fazer conta.
- O que o Resumo mostra é o que o app cria.

**Fora desta fase:** mudar o peso do edital ou o nível da matéria; mostrar % nas outras telas (Painéis, faixa do Ciclo); ajustar o cronograma em andamento sem criar outro.

**Seria fracasso:** a soma não dar 100%; mexer numa matéria e as outras mudarem sem a pessoa entender; o cronograma criado não bater com o Resumo.

## 2. O que foi decidido

O usuário pediu "gerir em porcentagem ou em quantidade de sessões por horas" e apontou as duas telas do Resumo. Em 2026-12-22 aprovou a proposta: seletor de unidade no Ciclo, blocos e % com − e + no Cronograma, soma sempre em 100%.

## 3. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Uma tabela só, com a unidade de edição à escolha (escolhido)** | A pessoa edita do jeito que entende e continua vendo as outras medidas; a mesma peça serve ao Ciclo, ao Cronograma e a "Ajustar a volta" | Precisa de uma regra para quem cede tempo |
| Só mostrar a %, sem editar | Quase nenhum trabalho | Não atende a "gerir em porcentagem" |
| Controles deslizantes por matéria | Visual | Ruins para acertar um valor exato, no toque e no teclado |

## 4. As telas

**Ciclo (passo Resumo) e "Ajustar a volta":** colunas Matéria, %, Sessões e Tempo. O seletor **Editar em: % · Sessões · Horas** decide qual coluna vira campo, com − e +; as outras ficam em texto. O padrão é %, e a escolha é lembrada no aparelho.

**Cronograma (passo Resumo):** colunas Matéria, % e Blocos, com **Editar em: % · Blocos**.

- O campo vale ao sair dele ou com Enter. Tempo aceita `8h30`, `8:30` e `8,5`.
- − e + andam sempre um passo real: meia hora no Ciclo (uma sessão inteira, quando se edita em sessões) e um bloco no Cronograma.
- Se o valor digitado não cair num passo real, uma linha abaixo da tabela diz o que aconteceu: "O tempo anda em meias horas: 37% virou 38% (8h30)".
- A matéria mexida leva "ajustada por você". **Recalcular**, que já existe no Ciclo, desfaz os ajustes nos dois modos.
- No celular, cada matéria ocupa duas linhas, com − e + de 44 px.

## 5. As regras

**Porcentagem mostrada.** Inteira, pelo maior resto: a soma é sempre 100. Empate de resto: a de maior tempo e, persistindo, a que vem antes na lista. Consequência aceita: duas matérias com o mesmo tempo podem aparecer com 1 ponto de diferença.

**Quem cede, quando o total é fixo** (Ciclo em %, Cronograma sempre):

1. A matéria mexida fica com o valor pedido, arredondado para o passo real mais próximo.
2. As já ajustadas continuam como estão.
3. O que resta é dividido entre as não ajustadas, na proporção da prioridade `s(d)`, pelo maior resto, com o mínimo de um passo para cada.
4. Se não sobrar o mínimo para as não ajustadas, ou se não houver nenhuma, os ajustes anteriores são soltos e entram na divisão.
5. O máximo de uma matéria é o total menos um passo para cada uma das outras. Pedido acima disso para no máximo, e a tela diz o porquê: "O máximo aqui é 87%: cada uma das outras matérias fica com pelo menos 30 min".

**Ciclo em sessões ou horas:** só a matéria mexida muda, e o total da volta acompanha, como já é hoje. Uma sessão vale o tamanho do bloco escolhido (6.20). O mínimo continua 30 min.

**Cronograma:**

- O total de blocos vem da disponibilidade e não muda.
- Vale o limite de 2 blocos da mesma matéria por dia. O pedido acima disso para no máximo, com o aviso "Informática já está no máximo: 2 blocos por dia".
- **O Resumo passa a valer para o que é criado.** Hoje ele divide os blocos do período inteiro, mas o cronograma é montado em trechos de 7 dias, e cada trecho arredonda sozinho; num de 20 dias os números podem não bater. Cada trecho passa a dividir os seus blocos pelo que **ainda falta** a cada matéria, e o último fecha a conta. Vale com ou sem ajuste.
- Reforço com prazo, que entra antes, e bloco que não couber no dia (vai para a bandeja) ainda podem tirar blocos do que foi mostrado.
- O ajuste fica guardado no planejamento e vale como **proporção** para os próximos cronogramas, mesmo de outra duração, até criar outro planejamento.

## 6. Exemplos que viram teste

- **EX-102** 480, 330, 150, 150, 120, 60 e 60 min → 36, 25, 11, 11, 9, 4 e 4%: soma 100.
- **EX-103** 13, 8, 3, 3, 3, 2 e 2 blocos → 38, 23, 9, 9, 9, 6 e 6%: soma 100.
- **EX-104** A volta de EX-102 (22h30), Informática em 40% → 9h00. As outras dividem 13h30: 5h00, 2h30, 2h00, 2h00, 1h00 e 1h00. O total continua 22h30.
- **EX-105** Na mesma volta, Informática passa de 4 para 5 sessões de 2h → 10h00; as outras não mudam, e o total vai a 24h30.
- **EX-106** Todas as matérias já ajustadas e uma nova mudança em %: os ajustes anteriores são soltos, e a soma continua 100.
- **EX-107** Cronograma de 20 dias, sem reforços, com 13 blocos de Informática no Resumo: somando os três trechos, são 13 blocos.

## 7. O que muda por dentro

- `packages/core-engine`: regras puras novas (porcentagem, divisão com ajustes), com teste primeiro; `gerarCronograma` passa a distribuir pelo que falta.
- `packages/database`: coluna nova em `planejamentos` para os blocos ajustados, por migração gerada; a prévia e a criação passam a aceitar o ajuste.
- `packages/servicos`: o esquema de `planejamentoPrevia` e `planejamentoCriar` ganha o campo. Nenhum canal novo.
- Telas: uma peça nova, usada em `novo-planejamento.tsx` e em `ciclo-semana.tsx`.
- Ajuda e `apps/web/novidades.json` (1.3.0). Nada muda na nuvem nem nas regras do Firestore.

**Por conta de quem programa:** nomes, divisão em arquivos e como guardar a unidade escolhida.

## 8. As outras fases

Cada uma terá desenho e prévia próprios, nesta ordem: 2. revisões marcadas (24h, 7d, 21d, 60d ou data livre); 3. tipos e visuais de cronômetro; 4. horários fixos; 5. Google Agenda; 6. comunidade.

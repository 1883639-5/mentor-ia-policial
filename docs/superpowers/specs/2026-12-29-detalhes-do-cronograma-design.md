# Detalhes do cronograma atual

Desenho de 2026-12-29 (etapa 4 dos nove pedidos: item 3). Só na web. Tamanho: **média** (tela nova). Prévia: `docs/design/previas/detalhes-do-cronograma/index.html`. Vira a seção 6.41 do SPEC e a web 1.18.0. Desenho e prévia aprovados pelo usuário em 2026-12-29.

## Para quê

Quem já gerou vários cronogramas esquece qual está usando. A janela responde: qual é o modelo, quais matérias entram, quanto cada uma ocupa e quanto já foi estudado.

## Como é hoje

- A linha sob o título mostra período, conteúdo e blocos. No modo Ciclo ela diz "ciclo"; no Por dia **não diz o modo**.
- As matérias e a proporção só aparecem ao abrir "Novo planejamento", que serve para trocar, não para consultar.
- O tempo estudado no cronograma está em Painéis, por tipo de estudo, e não por matéria.

## Abordagens

| | O que é | Ganha | Perde |
|---|---|---|---|
| **A. Janela com uma leitura própria (recomendada)** | Um canal só de leitura monta tudo; a tela só mostra | Números de uma fonte só, testáveis sem tela | Um canal novo |
| B. Montar na tela | A janela junta os canais que já existem | Sem canal novo | Falta o tempo por matéria, e as contas ficam na tela, sem teste |
| C. Quadro fixo no Cronograma | Tudo à vista, sem janela | Nenhum clique | Empurra o calendário para baixo; o pedido foi um botão |

## A tela

- Botão **Detalhes do cronograma** no alto, à direita do título; no celular, na largura toda, logo abaixo do período. Fica fora do grupo de botões que mudam o cronograma.
- A linha sob o título passa a dizer **"por dia"** também.
- A janela só informa: nenhum botão de mudança. Fecha no X, no Esc ou clicando fora. Usa o `Modal` de sempre.

**1. Modelo:** "Por dia" ou "Ciclo", com "Livre" ou "O Mentor escolhe", e uma frase que explica a combinação.

**2. Três números:**
- **Tempo estudado:** tudo o que foi registrado desde o começo do cronograma, dentro ou fora do programado. É o mesmo total de Painéis, "Cronograma atual". Abaixo, a média por dia estudado.
- **Programado já feito** (Por dia): os mesmos "4h30 de 26h15" do alto da tela. No Ciclo, no lugar dele, **Volta N**: tempo e sessões feitos na volta em curso.
- **Dias com estudo:** dias com algum registro, de quantos já passaram contando hoje, e quantos faltam.

**3. Matérias:** nome, proporção, tempo previsto e tempo estudado, da maior para a menor, com total. Embaixo, as que estão **em espera**.

**4. Como foi montado:** período, dia de hoje, criado em, próximo cronograma, blocos, matérias por dia, tempo disponível por semana e, no Por dia, quantidade por dia ou horários fixos; no Ciclo, a ordem da volta (a do Mentor ou a sua).

## Regras

- **Proporção no Por dia:** minutos dos blocos do período inteiro, feitos, pendentes e na bandeja. **No Ciclo:** minutos da volta em curso. Inteira, pelo maior resto, somando 100, como no Resumo (6.16).
- **Reforços e revisões marcadas** ficam fora da proporção: não são escolha do planejamento. Quando existem, uma linha abaixo da tabela diz quanto somam, porque entram no "Programado já feito".
- **Bandeja:** o bloco sem dia entra na proporção, mas não no "Programado já feito", que repete o número do alto da tela. Quando há algum, a mesma linha diz quanto soma.
- **Estudado** conta pelo dia de estudo: cronômetro, registro manual, bloco e bateria. No Ciclo soma todas as voltas do período, por isso pode passar do "Por volta".
- **Outros estudos:** o que foi registrado em matéria em espera, Arena ou simulado ganha uma linha própria, sem proporção, para o total bater com o "Tempo estudado". Sem nada disso, a linha não aparece.
- **Matéria em espera com um bloco "Seu"** (6.16) ganha linha com proporção e sai da lista "Em espera".
- **Matéria extra** aparece com o nome e "fora do edital", como no Resumo.
- **Criado em** é a data do planejamento, que pode ser anterior ao período: o mesmo planejamento gera vários cronogramas seguidos.
- **Sem planejamento criado** (padrão do app): "Por dia · O Mentor escolhe", todas as matérias, e "Criado em" some.
- **Nada estudado ainda:** "0 min", sem a média.

Exemplos (testes antes do código, EX-315 em diante):
- 270, 255, 210, 210, 210, 210 e 210 min → 17, 16, 14, 14, 13, 13 e 13%.
- Ciclo na 2ª volta, matéria com 2h por volta e 3h estudadas no período → "2h00" e "3h00".
- 1h numa matéria em espera → linha "Outros estudos 1h00"; o total da tabela é igual ao "Tempo estudado".
- Reforço de 30 min → não muda a proporção; a linha abaixo da tabela diz "30 min".

## Como é feito

- `packages/core-engine`: função pura que recebe blocos, registros e matérias e devolve a tabela e os três números.
- `packages/database` e `packages/servicos`: canal só de leitura `cronogramaDetalhes`. Sem coluna nem migração.
- Tela: `componentes/detalhes-cronograma.tsx`, aberta por `Semana.tsx`. Some no Windows por um recurso em `window.pf.recursos`, como os outros só da web.
- Também: Ajuda, novidades, SPEC 6.41 e uma parte nova na fumaça da web e do toque.

## Fora desta entrega

- Lista dos cronogramas anteriores.
- Mudar qualquer coisa pela janela.
- Tempo por tipo de estudo, que já está em Painéis.

## Notado, sem mexer

No Ciclo, a barra do alto da tela mostra "4h00 de 4h00 feitas · 100%" com a volta em 38%, porque só conta os blocos já feitos. A janela mostra o número certo da volta. A barra fica para uma correção à parte, se você quiser.

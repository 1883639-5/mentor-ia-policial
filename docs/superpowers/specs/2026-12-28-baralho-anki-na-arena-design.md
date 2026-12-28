# Baralho do Anki na Arena

Data: 2026-12-28. Situação: **desenho aprovado em 2026-12-28**, com a importação aberta a todos os usuários, a pedido dele. Prévia aprovada em 2026-12-28. Plano em `docs/superpowers/plans/2026-12-28-baralho-anki-na-arena.md`. Nada implementado. Os itens com ◆ são propostas deste desenho, não pedidos do usuário.

Mudança **grande**: banco, nuvem, regra e telas. Só na versão web. Mexe nas seções 4.6, 6.9, 6.28, 6.29, 7 e 9.1 do SPEC e cria uma nova. O código parte de `main`.

## 1. Para que serve

Trocar o Anki pela Arena. Cada pessoa importa os baralhos que tem, estuda um assunto, e a Arena passa a trazer os cards daquele assunto, marcar as revisões e mostrar o desempenho neles. O primeiro é o baralho da PF que o usuário já usa.

**Seria fracasso:** gabarito trocado na importação; acerto de card misturado ao de questões; o baralho parar no repositório público ou na conta de outra pessoa; a gravação dos registros ficar lenta por causa das imagens.

**Fora desta entrega:** compartilhar baralho entre pessoas; trazer o progresso do Anki; exportar para o Anki; criar cards com imagem à mão; questões reais de prova (`2026-12-28-banco-de-questoes-design.md`); app do Windows.

## 2. O que o usuário decidiu (2026-12-28)

- **20 cards novos por dia**, para rever os cards com frequência.
- **Estatística da Arena separada** da de questões. Nunca se juntam: os objetivos são diferentes.
- O progresso no Anki **começa do zero**.
- O baralho dele fica **só para ele**.
- **Todos os usuários podem importar** os próprios baralhos. Cada um vê só os seus.
- Opção de tirar o card da fila como **suspenso, errado ou desatualizado**.

## 3. O que há no arquivo

Medido em 2026-12-28 no `.apkg` do usuário, sem IA:

| | |
|---|---|
| Cards | 7.892, um por nota, em 150 assuntos |
| Certo/Errado | 7.356: 3.484 certos e 3.872 errados |
| Múltipla escolha | 275, todas de A a D e com gabarito que aponta para uma alternativa existente |
| Pergunta e resposta | 261; em 11, o verso é só imagem |
| Imagens | em 1.693 cards; falta 1, que aponta para um site externo |
| Mídias | 1.840 arquivos, 50 MB |
| Texto | 3,4 MB (cerca de 1 MB comprimido) |
| Vídeos do YouTube embutidos | 79 cards |
| Enunciados repetidos, comparando também a imagem | 52 grupos, nenhum com gabarito em conflito |
| Histórico de revisões | nenhum |

Uma ligação automática simples, por palavras do nome, achou um tópico do edital com boa semelhança para 103 dos 150 assuntos (5.275 cards). Outros 21 ficaram em dúvida e 26 sem par, entre eles leis citadas só pelo número. O acerto dessas ligações não foi conferido: por isso existe a etapa de conferência (seção 5).

## 4. Caminhos considerados

| | A. Baralho à parte, cards entram conforme o uso ◆ | B. Tudo dentro do banco da pessoa | C. Ler o `.apkg` só no aparelho |
|---|---|---|---|
| Outro aparelho | Baixa da conta | Baixa da conta | Importar de novo em cada um |
| Envio dos registros | Continua leve | Leva 50 MB a cada envio | Continua leve |
| Ponto fraco | Um lugar a mais para guardar e apagar | Passa do limite de partes da nuvem | Apagou os dados do site, perdeu o baralho |

**Escolha proposta: A.** O banco da pessoa recebe só os cards que já apareceram, no máximo 20 por dia. B não cabe: hoje cada conjunto da nuvem aceita até 20 partes de 900 KB, cerca de 18 MB.

## 5. Como o usuário importa

Em **Arena > Cards > Importar baralho do Anki**. Toda pessoa liberada vê o botão. O baralho entra no concurso aberto e fica só na conta de quem importou: nem quem administra vê os dos outros.

1. **Escolher o arquivo.** O app lê o `.apkg` no próprio navegador. Nada vai para IA nem para outro site.
2. **Conferir a leitura.** Totais por matéria e por tipo e a lista do que ficou de fora, com o motivo.
3. **Conferir os assuntos.** Cada assunto do baralho com o tópico do edital sugerido. Os sem par e os em dúvida vêm primeiro.
4. **Importar.** Grava no aparelho e depois envia para a conta, com barra de progresso. Fechou no meio: continua de onde parou ao reabrir.

```
Conferir assuntos                    47 para conferir · 103 sugeridos
Matéria: Legislação Especial ▾

Baralho                       Cards   Tópicos do edital
04 LEI DE EXEMPLO A           80    [ Escolher tópicos ▾ ]   Sem par
06 LEI DE EXEMPLO B           40    [ Escolher tópicos ▾ ]   Sem par
...
                                       [Voltar]  [Importar 7.886 cards]
```

- **Um assunto pode ter vários tópicos.** "Prova", em Penal, corresponde a oito.
- **Assunto sem tópico** pode ser importado, mas só entra na fila se for liberado à mão (regra 3).
- **Baralho sem divisão por matéria**, comum em outros pacotes: a pessoa escolhe a matéria do baralho, ou de cada subbaralho, antes dos assuntos. Vale também matéria extra (6.33).
- **Mais de um baralho por concurso** ◆, até 60 MB no total por conta ◆, somando todos os concursos. Passou disso, o app diz quanto falta liberar.
- **Aviso ao importar** ◆: "Importe só material que você pode usar. Ele fica na sua conta e ninguém mais vê."
- "Comentário com vídeo" é tratado como parte do assunto que está acima dele.
- A ligação pode ser mudada depois, na mesma tela.

## 6. Regras

**Fila**

1. **Assunto estudado libera os cards dele.** Vale qualquer registro com assunto, menos Arena e Simulado, inclusive os feitos antes da importação.
2. **Até 20 novos por dia**, no total. Primeiro os assuntos estudados hoje, um card de cada por vez; se sobrar vaga, os outros assuntos liberados, do estudado mais recentemente para o mais antigo. ◆ Dentro do assunto, segue a ordem do baralho.
3. **Liberar à mão.** Na lista de assuntos, **Liberar** põe na fila um assunto que ele já domina de antes, sem inventar um registro de estudo. ◆
4. **Revisões vencidas vêm antes dos novos**, como hoje. O agendamento continua o FSRS da Arena, com intervalo máximo de 180 dias.
5. **Excluir o registro de estudo** não tira da fila card que já apareceu. ◆
6. **Novos por dia** vira um ajuste em Configurações, com 20 de padrão ◆ (motivo na seção 10).

**Resposta**

7. **Certo/Errado:** como hoje. Errou, volta logo; acertou, a pessoa diz se foi Com dúvida, Certeza ou Fácil.
8. **Múltipla escolha:** tipo novo. O enunciado aparece com as alternativas como vieram, e embaixo os botões A, B, C e D. A nota segue a regra 7. No teclado, as letras.
9. **Pergunta e resposta:** como hoje.
10. **Vídeo** vira o link **Abrir vídeo no YouTube**, em outra aba. ◆ O app não toca vídeo de fora por dentro da página.

**Tirar da fila**

11. No card, durante a revisão e na lista, **Tirar da fila** oferece três motivos e uma anotação opcional:

| Motivo | Respostas já dadas | Volta |
|---|---|---|
| Suspenso | Continuam na estatística | De onde parou |
| Errado | Saem do acerto ◆ | Depois de corrigido, como novo ◆ |
| Desatualizado | Saem do acerto ◆ | Depois de corrigido, como novo ◆ |

12. **Corrigir** permite mudar texto e gabarito. A correção vale sobre o que veio no baralho, mesmo importando de novo.
13. O tempo estudado nunca é descontado.

**Importação**

14. **Gabarito não reconhecido não é adivinhado.** O card entra como pergunta e resposta, com o verso inteiro, e a etapa 2 diz quantos foram.
14a. **Modelos de outros pacotes.** Lacuna (cloze) vira pergunta e resposta, com a lacuna como [...]. ◆ Nota com mais de dois campos usa a frente e o verso que o modelo do Anki mostraria. Imagem com partes tapadas e card sem frente ou sem verso ficam de fora e aparecem na lista. ◆
15. **Repetido** só é pulado quando enunciado, imagem, gabarito e explicação são iguais. ◆ Os demais entram.
16. **Importar de novo** reconhece os cards pelo código do Anki: atualiza o texto, acrescenta os que faltam e mantém o progresso.
17. **O texto é convertido** para um formato próprio, com negrito, itálico, sublinhado, sub e sobrescrito, listas, quebras de linha, cor de destaque e imagem. O HTML original nunca vai para a tela. As cores viram os destaques do tema, para dar contraste no claro e no escuro.
18. **Imagem que falta** aparece como "Imagem não veio no baralho".
19. **Remover o baralho** pede confirmação e apaga os cards e as respostas deles, na conta e no aparelho. O tempo estudado fica. ◆

## 7. Estatística da Arena

Uma aba nova na própria Arena: **Revisão do dia · Cards · Estatística**. Nada dela aparece junto do desempenho em questões.

```
Estatística da Arena                    [7 dias | 30 dias | Tudo]
Respostas 412    Acerto 81,3%    Com dúvida 14,2%    Tempo 1h52

Cards: 7.886 no baralho · 240 vistos · 61 firmes · 3 fora da fila
Próximos 7 dias: 48  52  39  61  44  57  50

Matéria ▾              Vistos    Respostas   Acerto
Direito Constitucional   60/500       118     84,7%
  Direitos sociais       12/60         25     72,0%
```

- **Acerto:** a primeira resposta de cada card no dia. ◆ Repetir o card até acertar não melhora o número.
- **O acerto conta Certo/Errado e múltipla escolha**, que o app corrige. Pergunta e resposta, em que a própria pessoa se avalia, aparece em linha separada. ◆
- **Não há desconto por erro.** É acerto simples, com o nome **Acerto nos cards**, para não parecer o líquido do Cebraspe.
- **Firme:** próximo intervalo de 21 dias ou mais. ◆
- **Menos de 10 respostas no assunto:** mostra "poucas respostas" no lugar da porcentagem. ◆
- **Por assunto do baralho**, não por tópico, porque um assunto pode ter vários tópicos.

**O que as respostas da Arena não alteram:** aproveitamento de questões, reforços, Falso Domínio, nota projetada, porcentagem do edital e avaliação do Coruja. Um teste garante cada um. O tempo de Arena continua contando no dia estudado, e as revisões, nas conquistas e nos desafios de Arena, como hoje.

(Os números das telas são ilustrativos.)

## 8. Exemplos (viram testes; os números EX saem no plano)

- **A** Estudou Atos administrativos hoje, 210 cards no baralho, nenhum novo visto → 20 novos desse assunto.
- **B** Estudou dois assuntos hoje → 10 de cada, alternados.
- **C** Estudou hoje um assunto com 6 cards por ver; ontem, outro com 50 → 6 do de hoje e 14 do de ontem.
- **D** Já viu 8 novos hoje → entram no máximo 12.
- **E** Nada estudado e nada liberado → nenhum novo; a tela diz o que fazer.
- **F** Registro só com a matéria → não libera nada.
- **G** Registrou só "acareação" e o assunto Prova cobre oito tópicos → libera Prova.
- **H** Múltipla escolha, gabarito B, marcou C → Errei, volta no mesmo dia.
- **I** Errou e depois acertou o mesmo card no dia → conta um erro no acerto.
- **J** Card marcado Errado, com 3 respostas → as 3 saem do acerto; o tempo fica.
- **K** Card Suspenso e devolvido → mantém a data de revisão.
- **L** 30 respostas erradas na Arena → reforços, Falso Domínio e nota projetada iguais aos de antes.
- **M** Verso sem gabarito reconhecível → entra como pergunta e resposta e é contado na conferência.
- **N** Importou de novo o mesmo arquivo → nenhum card novo, progresso igual.
- **O** Baralho sem subdivisão → pede a matéria e cria um assunto só.
- **P** Lacuna "A pena é de {{c1::2 a 8}} anos" → frente com [...] e verso "2 a 8".
- **Q** Conta com 40 MB, arquivo de 30 MB → recusa e diz que faltam 10 MB.
- **R** Outra pessoa, mesmo quem administra → não lê o baralho.

## 9. O que muda por dentro

- **Leitura do `.apkg`:** é um zip com um banco SQLite comprimido em zstd. O navegador lê com o SQLite que o app já usa e a biblioteca `fzstd` para o zstd; o zip é lido por código próprio. O banco do Anki usa uma ordenação própria (`unicase`), que precisa ser registrada ou trocada antes da consulta. Arquivo no formato antigo do Anki é recusado com a orientação de exportar de novo. ◆
- **Regras puras em `core-engine`**, teste primeiro: tipo e gabarito, conversão do texto, sugestão de tópico, fila e contas da estatística.
- **No aparelho:** o baralho convertido fica no IndexedDB, sob a chave da conta, fora do banco da pessoa. Baixado uma vez, funciona sem internet. **Sair** e **Apagar meus dados** já limpam o que está sob essa chave.
- **Na nuvem:** `baralhos/{uid}`, com um índice dos baralhos e, para cada um, partes de até 900 KB (perto de 57 no do usuário). A versão nova só vale depois de todas as partes gravadas.
- **Regras do Firestore:** só a própria pessoa, liberada, lê e grava; quem administra não lê os dos outros. O número de partes tem teto na regra. **Apagar meus dados** passa a apagar também o baralho. Quem publica as regras é o usuário, como hoje.
- **No banco da pessoa:** tabelas novas para os baralhos, os assuntos, a ligação aos tópicos e os cards já respondidos, com o tipo, o gabarito de A a E e o código do Anki; na tabela de cards, o motivo e a anotação de saída da fila. O texto do card é copiado na primeira resposta; a imagem fica no baralho.
- **Imagens na tela** usam `data:`, que a política da página já permite.
- **Git:** `*.apkg` e os arquivos extraídos entram no `.gitignore`. Os testes usam um baralho inventado.
- **Backup em arquivo** (desenho à parte): leva os cards vistos e o progresso, não o baralho. Restaurando em conta vazia, importa-se o `.apkg` de novo.

## 10. Quanto tempo isso vai tomar por dia

Vinte novos por dia fazem as revisões crescerem. Simulação com a biblioteca e os parâmetros da Arena, supondo 70% de acerto nos novos e 90% nas revisões:

| Depois de | Respostas por dia |
|---|---|
| 1 semana | cerca de 75 |
| 1 mês | cerca de 125 |
| 3 meses | cerca de 180 |
| 6 meses | cerca de 215 |
| 12 meses | cerca de 265 |

A 15 segundos por card ◆, 125 respostas levam uns 30 minutos, e 215, quase 55. A Arena tem hoje 15 minutos por dia no plano. Os 20 ficam, como decidido, com duas proteções: as revisões vêm antes dos novos, e a aba Estatística avisa quando a média da semana passar do tempo reservado, com atalho para ajustar os minutos ou os novos por dia. ◆ O app não muda nenhum dos dois sozinho.

## 11. Custo

- **IA:** zero, na importação e no uso.
- **Nuvem:** o baralho do usuário ocupa perto de 50 MB, com 57 leituras por aparelho novo. Com todos podendo importar, o espaço é dividido. Cota grátis conferida em 2026-12-28: 1 GiB para o projeto inteiro, junto com os registros de estudo. Por isso o teto é de 60 MB por conta, cerca de 17 contas cheias, e não os 100 MB da primeira versão deste desenho.
- **Construção:** é o gasto real. Não foi medido.

## 12. Relação com o banco de questões

Para a PF, este baralho substitui os cards que a IA criaria naquele desenho. Se os dois forem aprovados, a regra de liberar cards passa a ser a daqui, e o banco fica com as questões de prova e os outros concursos.

## 13. Entregas

| | O que é | Modelo |
|---|---|---|
| 0. Prévia | Importar, revisão com imagem e múltipla escolha, Tirar da fila, Estatística; claro, escuro e celular | Opus, esforço médio |
| 1. Baralho | Leitura, conferência, aparelho e nuvem, com as regras do Firestore | Opus, esforço alto |
| 2. Arena | Fila por assunto, múltipla escolha, imagens, Tirar da fila | Opus nas regras; Sonnet nas telas |
| 3. Estatística | Contas e aba | Sonnet, esforço alto |

As três vão ao ar juntas. A prévia precisa ser aprovada antes do código (SPEC 12.2).

## 14. Pronto quando

1. O arquivo real é importado e os totais batem com a seção 3, descontados os repetidos.
2. O usuário confere 30 cards sorteados, dos três tipos e com imagem, ao lado do Anki, sem diferença de gabarito.
3. Os exemplos da seção 8 passam como testes.
4. A fumaça cobre importar, estudar um assunto, responder os três tipos, tirar da fila, ver a estatística, reabrir sem internet e abrir em outro aparelho.
5. Uma conta não lê o baralho de outra, nem sendo de administrador (`pnpm regras:web`).
5a. Baralhos inventados de outros formatos (sem subdivisão, com lacuna, com três campos) passam pela importação.
6. `pnpm test`, `pnpm typecheck` e as duas fumaças completas passam antes de publicar.

## 15. Riscos que ficam

- **Conteúdo errado ou velho no baralho.** A importação confere se o gabarito é legível, não se está certo. A saída é Tirar da fila.
- **Direitos.** O material é de terceiros, pago e com direitos reservados. Cada baralho fica restrito à conta de quem importou, e o app não o repassa. Cada pessoa responde pelo que importa.
- **Pacotes muito diferentes.** Só o do usuário foi medido. Outros podem ter formatos não previstos; a conferência mostra o que não entrou, sem fingir que deu certo.
- **Espaço no aparelho.** Navegador com pouco espaço pode recusar os 50 MB. O app avisa e não deixa importação pela metade.

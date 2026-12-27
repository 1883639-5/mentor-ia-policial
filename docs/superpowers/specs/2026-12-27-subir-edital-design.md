# Subir edital

Data: 2026-12-27. Situação: **aprovado em 2026-12-27**; ainda não implementado. A prévia das telas (`docs/design/previas/subir-edital/`) também foi aprovada em 2026-12-27. O teste de leitura foi feito no mesmo dia, e os 9 ajustes dele foram aprovados e já estão nas regras abaixo (resultado na seção 10). O plano está em `docs/superpowers/plans/2026-12-27-subir-edital.md` e foi aprovado em 2026-12-27. Os itens com ◆ são propostas deste desenho, aprovadas junto com ele, não pedidos do usuário.

Continua a seção 11 do desenho de Matérias extras (2026-12-26). Mudança **grande**: telas, regras, banco, nuvem e um serviço novo do Google. Mexe nas seções 4.1, 4.8, 5, 6.12, 6.22, 6.27 a 6.29, 6.33, 7 e 9 do SPEC e cria uma nova. Só na versão web.

## 1. Para que serve

Hoje o app só serve a quem presta um dos quatro concursos embutidos. A pessoa vai poder subir o PDF de outro edital; uma IA encontra as matérias, as questões e os assuntos; ela confere, e o app cria o concurso com o planejamento.

**Objetivos**

- Criar um concurso só da pessoa a partir do PDF, sem ninguém transcrever à mão.
- Mostrar de onde veio cada item e o que não bateu com o PDF.
- Usar nele o que o app já tem: planejamento, cronograma, Arena, Painéis e nuvem.

**Fora desta entrega:** levar matérias do edital novo para outro concurso como extras (é a próxima); juntar uma retificação ao concurso já criado; ler datas, etapas e pesos por questão; dossiê para concurso da pessoa; compartilhar o concurso com outras pessoas; app do Windows.

**Seria fracasso:** algo mudar nos quatro concursos do app; um assunto que não está no edital entrar sem aviso; um assunto do edital sumir sem aviso; o app mostrar como dado do edital um número que ele calculou; o projeto passar a exigir cartão.

## 2. O que foi decidido

- **Do usuário, em 2026-12-27:** a IA é o **Gemini dentro do app**, pelo Firebase. Isso muda a ordem combinada em 2026-12-26, que tinha antes uma entrega com a IA fora do app.
- **Do usuário, em 2026-12-27:** só adultos usam o app, o que os termos do Gemini exigem.
- **Do usuário, em 2026-12-27:** os quatro concursos policiais continuam sendo os principais, sem mudança. A página inicial com a escolha deles permanece; só ganha a opção "Outro concurso", e é nela que se sobe um edital.
- **Do projeto, já valia:** plano grátis do Firebase, sem cartão; nada de tópico inventado; nenhuma chave no repositório, que é público.
- **Lidas pelo usuário antes da escolha, sem objeção:** até 5 concursos da pessoa por conta; "não informado" para o que o edital não diz; divisão por igual para montar o plano; testar a leitura nos quatro editais antes das telas. Aprovadas com este documento.

## 3. Caminhos considerados

**Onde a IA roda**

| | IA fora do app | Gemini pelo Firebase (**escolhido**) | Chave paga, do projeto ou da pessoa |
|---|---|---|---|
| Para a pessoa | Anexa o PDF em outro site e cola a resposta | Escolhe o PDF e espera | Igual ao do meio; com chave dela, precisa criá-la e pagar |
| Custo | Zero | Zero, dentro da cota grátis, dividida entre todos | Estimativa de US$ 0,25 a US$ 1,20 por edital de 100 páginas |
| Chave | Não há | Fica no Google | A do projeto exige servidor e cartão; a da pessoa fica no navegador dela |
| Contra | Trabalhoso, e a resposta pode vir cortada | Cota não publicada; regras do Google (seção 9) | Fere a regra de não usar cartão, ou afasta quem só quer estudar |

A recomendação era o primeiro. O usuário preferiu o segundo, que dá menos trabalho à pessoa.

**O que vai para a IA**

- **O texto de cada página, tirado do PDF no aparelho** (recomendado ◆). Não esbarra no limite de tamanho, a página é sempre a certa e a conferência usa o mesmo texto. Risco: tabela de questões pode sair embaralhada; o teste da seção 10 mede isso.
- **O PDF inteiro.** Enxerga tabelas e páginas digitalizadas, mas o pedido tem limite de 20 MB, o que dá uns 14 MB de PDF. Fica só para PDF digitalizado.

**Onde guardar o concurso**

- **No banco do próprio concurso, como os outros** (recomendado ◆). A nuvem já copia o banco inteiro: nada muda nas regras do Firestore.
- **Num documento separado na nuvem.** Exigiria regras novas e uma segunda sincronização.

## 4. As telas

Prévia nos temas claro e escuro, nas duas cores, em computador e celular, antes do código (SPEC 12.2). Aprovada em 2026-12-27. Nela, um assunto já encontrado no PDF mostra só "Corrigir", e "Tirar" aparece dentro dessa correção; nos itens para conferir, os três botões ficam à vista. Onde este texto e a prévia diferirem no visual, vale a prévia.

**Página inicial (escolha do concurso).** Fica como está: os mesmos quatro cartões, na mesma ordem, com os brasões e um deles já marcado. Abaixo deles entra uma opção mais discreta: ◆

```
Qual concurso você vai prestar?
[ PF ]  [ PRF ]  [ PC-PR ]  [ PM-PR ]

Outro concurso: suba o edital e o app monta o plano    >
```

Só quem escolhe "Outro concurso" vê os passos abaixo. Voltar leva à mesma página, com os quatro cartões.

**Seletor de concurso do topo.** Os quatro vêm primeiro, como hoje. Os criados pela pessoa ficam depois, sob "Seus concursos", e "Outro concurso" é a última linha.

**1. Escolher o PDF.** Diz o que vai acontecer, que o arquivo vai para o Google e que deve ser só o edital. Na primeira vez, pede para confirmar 18 anos ou mais.

**2. Escolher o cargo.** Um edital costuma ter vários. A IA lista os que encontrou, com a página. Com um só, o app pula este passo.

**3. Conferir.**

```
Perito Criminal · Polícia Científica            12 itens para conferir
Prova: 100 questões (p. 14) · Múltipla escolha (p. 13)

Matéria                 Questões               Assuntos
Língua Portuguesa       20  p. 14              18  confere
Direito Penal           não informado          31  2 para conferir
  └ o plano usa 15

  ! Crimes contra a fé pública   não encontrei na página 41
      [Está certo]  [Corrigir]  [Tirar]

Sobrou no edital (3 trechos que não viraram assunto)
  "7.4 Perícia em local de crime"  p. 43   [Virar assunto]  [Ignorar]

[Descartar]                                      [Criar concurso]
```

Tudo pode ser corrigido: nome do concurso, formato, blocos, questões, matérias e assuntos. "Criar concurso" só libera quando não resta nada para conferir.

**4. Pronto.** O app abre o concurso novo e segue o primeiro uso de sempre: nível em cada matéria, horas e planejamento.

**Depois de criado**, a tela Edital ganha "Corrigir edital" (a mesma tela de conferência) e "Excluir concurso", só nos concursos da pessoa. O emblema é um brasão neutro do app. ◆

## 5. Como a leitura funciona

1. O app lê o texto do PDF no aparelho, página por página, com a biblioteca que o projeto já usa no Windows (`unpdf`).
2. **Primeiro pedido:** instituição, banca, cargos e, para cada cargo, as páginas do quadro de provas e do conteúdo, a linha que abre o conteúdo dele e a que abre o que vem depois.
3. A pessoa escolhe o cargo.
4. **Segundo pedido:** só essas páginas, com uma de folga antes e depois. O app corta a primeira e a última página do conteúdo nessas duas linhas, quando as encontra, para não levar assunto de outro cargo. As páginas do quadro vão inteiras. Volta o quadro de provas, as matérias e os assuntos.
5. O app confere a resposta com o texto do PDF (seção 6).
6. **Repescagem:** se uma matéria vier sem assunto, ou com 5 ou mais trechos em "Sobrou no edital" ◆, o app pede de novo só essas matérias, uma vez, e fica com a versão que deixar menos sobra.

A IA só copia. Para cada assunto, devolve número, grupo, título e página, com as palavras do edital. Para cada número de questões, devolve a página e o trecho em que ele aparece. Se o edital der pesos diferentes às questões, devolve também esse trecho. O que não achar, devolve vazio. Quem junta "grupo: título" é o app, como nos editais já revisados.

A resposta vem em formato fixo, e o app a trata como dado: um texto malicioso dentro do PDF não consegue acionar nada.

**Resposta cortada ou fora do formato:** o app repete o pedido, uma vez. Se não vier, avisa e não segue com leitura incompleta.

**PDF digitalizado:** se mais de 10% das páginas não têm texto, o app avisa, envia o arquivo (até 14 MB) nos dois pedidos e deixa **toda** matéria para conferir à mão, com um botão que abre o PDF na página. ◆ Acima disso, pede um PDF menor ou com texto.

**Limite:** 300 páginas, a ajustar com o teste de leitura. ◆

**Rascunho:** a leitura e as correções ficam guardadas só neste aparelho até a pessoa criar ou descartar. É um rascunho por vez. O PDF não é guardado, só o texto das páginas usadas, apagado junto com o rascunho. ◆

**Erros que a tela explica:** sem internet; cota do dia esgotada ("Tente de novo amanhã. O que você já leu está guardado."); arquivo que não é PDF, com senha ou grande demais; edital sem conteúdo programático.

## 6. Regras

**Conferência de cada assunto.** O app procura o grupo e o título, separados, no texto da página informada, da anterior e da seguinte. Ignora maiúsculas, acentos, pontuação, espaços e hífen de fim de linha.

- Achou os dois: "confere".
- Não achou: fica para conferir. A pessoa confirma, corrige ou tira.
- Achou, mas no PDF o texto continua logo depois, sem ponto nem numeração: o assunto veio cortado e fica para conferir.

**Item que tem subitens.** Pela numeração, "1.2" é o grupo de "1.2.1", e não um assunto a mais. O app tira o item-pai da lista e põe o texto dele como grupo dos filhos. O pai continua como assunto se trouxer lista própria (ponto e vírgula, ou texto depois de dois-pontos).

**Matéria sem assunto** fica para conferir e impede criar: a pessoa acrescenta assuntos ou tira a matéria.

**Conferência dos números.** O trecho precisa estar na página e conter o número. Se não, fica para conferir.

**O que sobrou.** Nas páginas do conteúdo da matéria, do nome dela até o nome da próxima, o texto que não virou assunto aparece em "Sobrou no edital", a partir de 20 letras, ou de 4 se tiver numeração própria. ◆ Cada assunto cobre um lugar só, na ordem do edital, para um assunto curto não esconder outro. Não contam os nomes de grupo já usados nem as linhas que estão em mais da metade das páginas do PDF, como cabeçalho e rodapé. Cada trecho precisa virar assunto ou ser ignorado; "Ignorar todos" vale por matéria.

**Questões não informadas**

- Matéria sem número: aparece "não informado". O plano divide por igual o que resta do bloco; a sobra vai para as primeiras, na ordem do edital, como na PF. O número calculado aparece sempre como "o plano usa N".
- Prova sem divisão em blocos conta como um bloco só.
- Blocos sem total: o plano divide o total da prova por igual entre as matérias sem número. **Não há nota projetada**, e o simulado confere só o total da prova.
- Prova sem total: todas as matérias pesam igual. Não há nota projetada, nota de corte nem simulado, e cada tela diz o que falta.
- Se a pessoa informar o total depois, em "Corrigir edital", tudo isso passa a funcionar.

**Somas que não fecham** impedem criar, e a mensagem diz a conta: matérias somando mais que o bloco; todas informadas somando menos; matéria sem número quando não resta questão; blocos com soma diferente da prova.

**Formato.** Se o edital não disser, a pessoa escolhe entre Certo ou Errado e Múltipla escolha. ◆

**Nota projetada e prontidão** usam as fórmulas de hoje (6.12). Sem nota projetada ou nota de corte, a prontidão mostra cobertura e constância e diz o que falta para o total, como já faz.

**Lei seca.** O app marca o assunto que cita uma norma com número ("Lei nº 8.112/1990", "Decreto nº…") ou a Constituição. A pessoa pode desmarcar. ◆

**Incidência.** Começa vazia, que conta como média. A pessoa ajusta à mão.

**Corrigir edital.** Renomear mantém o estudo. Matéria ou assunto com estudo, erro, card ou Bizu não pode ser tirado, e a tela diz o motivo.

**Limites:** 5 concursos da pessoa por conta, 40 matérias, 300 assuntos por matéria e 600 letras por assunto (o maior dos editais atuais tem 548). ◆

**Excluir concurso.** A janela lista o que some e pede confirmação. O app abre o concurso usado antes dele ou, se não houver, a escolha de concurso. A exclusão vai para a nuvem como uma mudança comum, para outro aparelho não trazer o concurso de volta. A vaga fica livre.

- A janela avisa que as horas e questões dele deixam de somar nas conquistas (as divisas já ganhas ficam) e que a agenda no Google, se ligada, precisa ser desligada antes.
- A nuvem guarda a versão anterior, como já faz quando um concurso recomeça do zero. "Apagar meus dados" a remove.
- Aparelho cujo último concurso usado foi excluído abre o anterior ou a escolha de concurso, nunca uma vaga vazia.

**Apagar meus dados** passa a incluir os 5 concursos da pessoa e o rascunho.

## 7. Exemplos que viram teste

- **EX-185** Prova de 100; matérias com 40, 30 e uma não informada → a terceira aparece "não informado", e o plano usa 30.
- **EX-186** Bloco de 60 com 8 matérias não informadas → 8, 8, 8, 8, 7, 7, 7 e 7, como na PF.
- **EX-187** Matérias com 40, 30 e 35 numa prova de 100 → "As matérias somam 105 questões, e a prova tem 100"; não cria.
- **EX-188** Prova de 80 sem blocos, 4 matérias sem número → 20 cada, um bloco só, com nota projetada.
- **EX-189** Prova de 120 com blocos I e II sem total → o plano funciona; nota projetada e total da prontidão não aparecem, com o motivo.
- **EX-190** Prova sem total, 5 matérias → peso 0,2 cada; simulado, nota de corte e nota projetada indisponíveis, com o motivo.
- **EX-191** "Agentes públicos" e "conceito" na página 12, com acento e quebra de linha diferentes → "confere", título "Agentes públicos: conceito".
- **EX-192** Título que não está na página informada, na anterior nem na seguinte → fica para conferir, e "Criar concurso" não libera.
- **EX-193** "7.4 Perícia em local de crime" está na página e não veio na resposta → aparece em "Sobrou no edital".
- **EX-194** A resposta diz 40 questões, mas o trecho não está na página → fica para conferir.
- **EX-195** Resposta cortada duas vezes → aviso, e nenhum concurso criado.
- **EX-196** Renomear um assunto com 2h estudadas → as 2h continuam nele. Tirá-lo é recusado.
- **EX-197** Excluir o concurso num aparelho → o outro recebe a exclusão, não o envia de volta e, se ele era o último usado, abre outro; a vaga aceita um novo.
- **EX-198** Apagar meus dados com um concurso da pessoa → não sobra parte dele na nuvem.
- **EX-199** No concurso da pessoa, uma matéria extra com nome que já está no edital dela é recusada.
- **EX-201** "Lei nº 13.060 - Disciplina o uso dos instrumentos de" e, no PDF, segue "menor potencial ofensivo" → fica para conferir, e o resto aparece em "Sobrou no edital".
- **EX-202** "1.2 Aplicação da lei penal" com "1.2.1 Lei penal no tempo" → um assunto só, "Aplicação da lei penal: Lei penal no tempo".
- **EX-203** Matéria com 7 questões e nenhum assunto → pedida de novo; se voltar vazia, fica para conferir e não cria.
- **EX-204** Página que termina o cargo 15 e abre "CARGO 16: AGENTE" → o que vem antes dessa linha não é enviado.
- **EX-205** A mesma lista de Português em 3 das 100 páginas, para 3 cargos → não é tratada como cabeçalho.
- **EX-200** Com e sem concurso da pessoa criado, os quatro do app continuam na página inicial, na mesma ordem, com as mesmas matérias, pesos, assuntos e registros.

## 8. O que muda por dentro

- **`core-engine`:** divisão das questões, conferência com o texto, sobras e somas. Sem PDF e sem rede: recebe o texto pronto. Teste primeiro.
- **Banco:** uma tabela de uma linha com o perfil e o edital da pessoa, por migração gerada. O edital guarda "não informado" como vazio; blocos e matérias recebem o número calculado, porque o motor precisa dele.
- **Abertura:** hoje o edital vem de uma lista fixa no código. Para concurso da pessoa, ele é lido do próprio banco, depois da migração e antes da carga do edital. Os códigos de matéria e assunto são criados uma vez e nunca mudam nem são reaproveitados.
- **Vagas fixas:** `meu-1` a `meu-5` entram na lista de concursos. Assim a nuvem e o "Apagar meus dados" os alcançam pelo nome, e as regras do Firestore já aceitam esses nomes.
- **Lista fixa de concursos:** seletor, tela de dados estragados, tela de conflito da nuvem, página Concurso, emblema e catálogo das extras passam a aceitar os da pessoa. A administração de dossiês continua só com os do app. Vaga vazia não aparece em lugar nenhum.
- **Dois aparelhos, a mesma vaga:** ao criar, o app consulta a nuvem e usa a primeira vaga livre nos dois lados. Se ainda assim houver choque, a tela de conflito de hoje mostra o nome dos dois concursos antes de a pessoa escolher.
- **Textos com número fixo de blocos** ("os três blocos", em Painéis) ganham versão própria para o concurso da pessoa. Nos quatro do app, os textos não mudam.
- **Extras (6.33):** funcionam no concurso da pessoa, comparando com o edital dele. Da entrega das extras aproveitam-se a lista editável de assuntos, os limites e a comparação de nomes.
- **IA:** fica na página, onde já está o login, e só é carregada ao abrir esta tela. Modelo `gemini-3.5-flash-lite`, que não exige cartão; o nome fica num só lugar no código, e trocar exige publicar. ◆
- **Política de segurança da página** (`apps/web/politica.ts`): libera os endereços do Firebase AI Logic, do App Check e do reCAPTCHA, e nada mais.
- **Privacidade:** a tela passa a dizer que o edital enviado vai para o Google, que pode usá-lo para melhorar produtos e mostrá-lo a revisores; e que o site é protegido por reCAPTCHA.
- **Testes:** o Firebase não tem emulador para a IA. Testes e fumaça usam respostas gravadas de um edital inventado para teste; nenhum teste gasta cota.
- Ajuda, `apps/web/novidades.json` e SPEC. No Windows, `window.pf.recursos` esconde tudo.

**No console do Firebase, feito pelo usuário com passo a passo:** ligar o AI Logic com o Gemini Developer API; registrar o site no App Check, com chave do reCAPTCHA Enterprise; exigir login (*authenticated-users mode*); baixar o limite por pessoa de 100 para 5 pedidos por minuto. ◆ Se aparecer *Blaze* ou pedido de cartão, parar.

**Por conta de quem programa:** nomes internos, divisão em arquivos, texto exato do pedido à IA e forma de marcar a vaga excluída.

## 9. Limites e riscos que ficam

- **Cota:** o Google não publica o tamanho da cota grátis; ela aparece no AI Studio, por projeto e por modelo. O teste mediu 250 mil tokens de entrada por minuto, cerca de dois editais por minuto (seção 10). É dividida entre todas as pessoas. Se acabar, a leitura espera; o resto do app não é afetado e não há cobrança.
- **Quem pode gastar a cota:** a tela só aparece para quem tem acesso liberado, mas a trava do Google só confere o login. Alguém com conta ainda não liberada poderia, com esforço, gastar a cota. Não alcança dados de ninguém.
- **Idade:** os termos do Gemini exigem 18 anos e proíbem o uso em app voltado a menores ou que eles provavelmente acessem. A confirmação na tela não basta se menores usarem o app. Em 2026-12-27 o usuário informou que só adultos usam e vão usar o app. Se isso mudar, este caminho precisa ser revisto.
- **Peso por questão:** o app conta questões, não pontos. Se o edital der pesos diferentes, a nota projetada não os considera. Quando a leitura encontra pesos diferentes, a tela avisa e mostra o trecho.
- **Retificação:** corrige-se à mão.
- **A conferir no começo da obra:** se o App Check pode ser ligado só nesta tela, e não na abertura do app; se o reCAPTCHA funciona no app instalado no iPhone; se o botão de abrir o PDF na página funciona no celular (se não, mostra só o número da página).

## 10. Teste de leitura, antes das telas

Um script fora do app lê os PDFs dos quatro editais já revisados e compara com `data/perfis/*/edital.json`. Os PDFs ficam fora do repositório. O usuário cria uma chave grátis do Gemini e a guarda só no computador dele, num arquivo que o git ignora. ◆

**Passa se**, em cada edital: todas as matérias vierem; nenhum número de questões errado passar como certo; pelo menos 98% dos assuntos vierem, e os que faltarem aparecerem em "Sobrou no edital"; nenhum assunto inventado passar pela conferência. ◆

Diferença só na forma de dividir um item em dois não conta como erro, mas é listada para o usuário ver. O teste também anota tempo, tamanho e quanto da cota cada edital gasta, e compara enviar o texto com enviar o PDF.

Se não passar, o usuário decide com os números na mão antes de qualquer tela.

### Resultado (2026-12-27)

Editais oficiais: PF 2025 (131 páginas), PRF 2021 (100), Delegado PC-PR 2026 (108) e Cadete PM-PR 2025 (60). O teste usou a API do Gemini direto, com chave grátis, e não o Firebase.

**Cota grátis medida.** O `gemini-3.8-flash` aceita **20 pedidos por dia e 250 mil tokens de entrada por minuto, no projeto inteiro**. São dois pedidos por edital: no máximo 10 editais por dia, somando todas as pessoas, e menos quando o Google recusa por alta demanda. Foi o que ocorreu no teste: a cota do dia acabou sem nenhuma leitura completa. O `gemini-3.5-flash-lite`, também sem cartão, recebeu cerca de 50 pedidos no mesmo dia sem chegar ao limite diário; o limite dele não foi descoberto. Todos os números abaixo são dele.

| 28 leituras enviando o texto | Resultado |
|---|---|
| Matérias | todas vieram, em todas |
| Números de questões (total, blocos e matérias) | nenhum errado |
| Assuntos | 26 leituras completas ou com até dois assuntos cortados na virada de página; 2 incompletas (127 de 379 itens no Delegado; 75 de 247 no Cadete) |
| Assunto inventado | nenhum |
| Assunto de outro cargo | Arquivologia, na PF, em 3 das 6 leituras sem o corte do ajuste 6 |
| Tempo do segundo pedido | 10 a 41 segundos |

- **Enviar o PDF inteiro foi pior:** em 2 de 4 editais não vieram os números, Arquivologia voltou, e o segundo pedido gastou de 3 a 6 vezes mais. Fica o texto, como já estava.
- **Conferência posta à prova:** de 294 assuntos retirados de propósito, 288 apareceram em "Sobrou no edital" (98%), já com os ajustes 2 e 3 abaixo; antes deles, cerca de 70%. Os 290 adulterados foram todos pegos.
- **Diferença de redação:** os assuntos do app foram resumidos à mão, e a IA copia o edital inteiro. Isso não contou como erro.

**Conclusão:** o modelo leve sozinho não passa, porque às vezes lê pela metade. Com os ajustes abaixo, os defeitos encontrados foram evitados, corrigidos ou mostrados para conferir. Os ajustes foram testados em separado, não todos juntos numa leitura só.

### Ajustes do teste (aprovados em 2026-12-27)

1. **Modelo:** `gemini-3.5-flash-lite` no lugar do `gemini-3.8-flash`.
2. **Cabeçalho e rodapé:** só a linha repetida em mais da metade das páginas. A regra da seção 6 ("várias páginas") apaga conteúdo quando o edital repete a mesma lista para vários cargos, como na PF.
3. **Sobrou no edital:** trecho com numeração própria conta a partir de 4 letras, não 20; e cada assunto cobre um lugar só, na ordem do edital.
4. **Matéria sem nenhum assunto** fica para conferir e impede criar.
5. **Repescagem:** se uma matéria vier vazia ou com muita sobra, o app pede de novo só essas matérias, uma vez. Nos dois casos incompletos do teste, isso trouxe tudo.
6. **Corte no título do cargo:** o primeiro pedido traz também a linha que abre o conteúdo do cargo e a que abre o seguinte; o app corta as páginas ali. Nas duas leituras da PF com o corte, Arquivologia não voltou.
7. **Assunto cortado:** se, no PDF, o texto continua logo depois do assunto, ele fica para conferir.
8. **Página:** a conferência procura também na página anterior à informada.
9. **Item que tem subitens** vira o grupo deles, pela numeração, e não um assunto a mais.

## 11. Pronto quando

1. Teste de leitura aprovado pelo usuário.
2. EX-185 a EX-205 passando, e os exemplos anteriores sem mudança.
3. Fumaça da web, com respostas gravadas: subir, escolher cargo, conferir, corrigir, criar, planejar, registrar estudo, reabrir, corrigir edital e excluir; também com PDF digitalizado, cota esgotada e resposta cortada.
4. Telas novas na fumaça do toque, em celular e tablet.
5. O usuário cria um concurso com um edital de verdade, no site, em computador e celular.

| Etapa | Modelo | Esforço |
|---|---|---|
| Teste de leitura | Opus | alto |
| Prévia das telas | Opus | alto |
| Plano, regras, banco e nuvem | Opus | alto |
| Telas | Sonnet | alto |
| Fumaças, Ajuda e novidades | Haiku | médio |
| Revisão final | Opus | alto |

## 12. As próximas entregas

1. **Levar matérias para o concurso principal:** a mesma leitura, com a pessoa marcando quais matérias entram como extras no concurso aberto.
2. **Datas, etapas e retificação**, se fizerem falta.

## Fontes, lidas em 2026-12-27

- [Modelos e limites](https://firebase.google.com/docs/ai-logic/models), [App Check](https://firebase.google.com/docs/ai-logic/app-check), [exigir login](https://firebase.google.com/docs/ai-logic/auth-mode), [limites por pessoa](https://firebase.google.com/docs/ai-logic/quotas), [arquivos no pedido](https://firebase.google.com/docs/ai-logic/input-file-requirements)
- [Preços do Gemini](https://aistudio.google.com/docs/pricing) e [termos do Gemini](https://aistudio.google.com/docs/terms)
- [Endereços do reCAPTCHA](https://docs.cloud.google.com/recaptcha/docs/faq)

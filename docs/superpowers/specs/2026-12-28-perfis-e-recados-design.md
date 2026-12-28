# Colegas: perfis e recados

Data: 2026-12-28. Situação: **aprovado em 2026-12-28**, sem senha nos recados e com o aviso da seção 5.1, junto com a prévia (`docs/design/previas/perfis-e-recados/index.html`). Vira a seção 6.37 do SPEC. Os itens com ◆ são propostas deste desenho, não pedidos do usuário. O aviso de recado novo (seção 5.1) foi pedido pelo usuário depois da primeira prévia.

Quinto dos oito pedidos de 2026-12-28. Mudança **grande** (tela, regra, nuvem e privacidade). Mexe nas seções 4.15, 4.16, 4.18, 6.28, 6.29, 6.35 e 7 do SPEC e cria uma nova. Só na versão web.

## 1. Para que serve

O pedido: "Usuários podem visitar perfis de outros usuários e deixar um recadinho também. Mas dai os recados só podem ver quem publicou e quem recebeu, terceiros não podem, quase uma espécie de chat, dar a opção de apagar o chat também por inteiro."

**Objetivos**

- Ver o perfil de quem também usa o app: graduação, números, medalhas e brevês.
- Trocar recados a dois, sem que os outros colegas vejam.
- Apagar a conversa inteira, de verdade.

**Fora desta entrega:** grupos; mural público; foto, áudio ou arquivo no recado; aviso do sistema com o app fechado; ranking; "visto por último"; tudo o que é da Comunidade de 2026-12-23 (XP, personagem, Delegacia e chat do dia).

**Seria fracasso:** alguém aparecer sem ter escolhido; um recado ser lido por outro colega; a pessoa achar que apagou e não ter apagado.

## 2. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| Esperar a Comunidade e pôr os recados dentro dela | Uma entrega só | XP, loja e Delegacia vêm antes; o pedido fica parado |
| **Perfis e recados já, numa tela própria (proposto)** | Usa o perfil que está no ar; a ficha serve depois à Delegacia | Mais uma tela no menu |
| Recados com senha própria (criptografados) | Nem quem administra o Firebase lê | Uma senha a mais; quem esquece perde as conversas; em cada aparelho, digitar de novo |

**Quem consegue ler um recado.** As regras da nuvem só entregam a conversa às duas pessoas dela. Nenhum outro colega lê, nem quem administra pelo app. **Resta uma exceção:** quem administra o projeto no Firebase tem como abrir os dados no painel do Google, como já acontece com os registros (6.29). Só a criptografia com senha tiraria essa possibilidade. A proposta é não usar senha e **dizer isso na tela**, antes de a pessoa entrar e na conversa. ◆

## 3. Aparecer para os colegas

- **Desligado até a pessoa escolher.** A tela **Colegas** abre com a explicação e um exemplo de como os outros vão ver o perfil. "Agora não" não cria nada. ◆
- **Só vê quem também aparece.** ◆ Vale na nuvem, não só na tela.
- A pessoa informa um **apelido** (2 a 16 letras) e, se quiser, uma **frase** (até 80). ◆ O nome da conta Google e o nome do Perfil não são usados sozinhos: o do Perfil vem sugerido no campo.
- **Foto:** começa com o bicho. Quem usa foto marca "Mostrar a minha foto"; vai uma cópia reduzida. ◆
- **Concurso em foco:** marcado para aparecer, e dá para desmarcar. ◆

**O que aparece:** apelido, frase, bicho ou foto, concurso em foco, graduação e divisas, horas estudadas, questões feitas, maior sequência, medalhas e os 8 últimos brevês.

**Nunca aparece:** porcentagem de acerto, erros, matérias, anotações, Bizus, avaliação do mentor, e-mail, nome da conta, nem se a pessoa está com o app aberto.

- Os números somam todos os concursos, como no Perfil, e são atualizados quando o app salva na nuvem, no máximo uma vez a cada 10 minutos. ◆
- **Deixar de aparecer**, na própria tela, apaga a ficha **e as conversas da pessoa**, dos dois lados. A janela diz isso e quantas são. ◆

## 4. A tela Colegas

Item novo no menu, **Colegas**, depois de Conquistas; no celular e no tablet, dentro de **Mais**. ◆

- **Lista:** quem aparece, com bicho, apelido, graduação e a marca **Recado novo**. Primeiro quem deixou recado novo, depois a conversa mais recente, depois por apelido. ◆
- **Perfil do colega:** abre ao tocar no nome. No computador, o perfil fica à esquerda e os **Recados** à direita. No celular, **Perfil** e **Recados** são duas abas. ◆
- Sem ninguém: "Nenhum colega apareceu ainda."
- Sem internet: a tela diz que não conseguiu carregar. O resto do app não depende dela. Os recados não ficam guardados no aparelho.

## 5. Recados

- Texto de até **300 letras**. Emoji pode; link aparece como texto. ◆
- Cada recado mostra o dia e a hora. A tela traz os 50 últimos, com **Ver anteriores**. ◆
- **Quando chega:** com a conversa aberta, em até 10 segundos. Fora dela, o app confere ao abrir, ao voltar para a aba e a cada 1 minuto com a página à vista; mostra o aviso (5.1) e põe um número no menu **Colegas** (quantas conversas têm recado novo). ◆ Não há "visto" para quem escreveu.
- Recado que não foi enviado continua no campo, com o aviso. Nunca aparece como enviado sem a resposta do servidor.
- Quem escreveu pode **apagar um recado** seu: some para os dois. ◆
- **Apagar conversa**, por qualquer um dos dois, apaga **tudo, para os dois**, e pede confirmação. Não há como desfazer. ◆ A partir da confirmação, o servidor não entrega mais nenhum daqueles recados. Se a internet cair no meio da limpeza, ela termina quando um dos dois abrir a conversa ou o app.
- Depois de apagada, a conversa pode recomeçar, vazia.
- **Não receber recados de alguém:** a pessoa não consegue mais escrever, e a tela diz a ela "Esta pessoa não está recebendo os seus recados". Dá para voltar atrás. ◆ Ela continua vendo o perfil: para isso não há trava, só deixar de aparecer.

### 5.1 Aviso de recado novo

Pedido do usuário: "Abrir um pop-up quando receber um recado de outra pessoa no canto inferior direito."

- Aparece em **qualquer tela do app**, no canto inferior direito, na mesma pilha dos avisos e **acima do cartão do cronômetro**. No celular e no tablet, acima da barra do pé.
- Mostra o bicho ou a foto, o apelido e o começo do recado (até duas linhas), com **Abrir** e **Fechar**. Abrir leva direto à conversa. ◆
- **Fica 12 segundos** e sai sozinho; com o mouse, o toque ou o foco do teclado nele, espera. O número no menu continua até a conversa ser aberta. ◆
- **Um aviso por vez.** Recado novo da mesma pessoa troca o texto. Com recados de mais de uma pessoa: "3 colegas deixaram recados", e Abrir leva à lista. ◆
- Cada recado avisa **uma vez por aparelho**. O que chegou com o app fechado avisa ao abrir. ◆
- **Não aparece** com a conversa daquela pessoa aberta. Com o **cronômetro em tela cheia**, espera a pessoa sair dela, para não interromper o estudo. ◆
- Não toma o foco nem interrompe o que está sendo digitado; o leitor de tela o anuncia.
- **Dá para desligar** em Seu cartão: "Avisar na tela quando chegar recado". Começa ligado e vale para aquele aparelho. O número no menu continua. ◆
- **Limite:** é um aviso dentro do app. Com a página fechada ou o celular bloqueado, nada aparece.

## 6. Privacidade e administração

- **Apagar meus dados (6.29)** apaga também a ficha, as conversas e a lista de quem a pessoa não recebe, antes do login. Vale para quem está bloqueado.
- **Bloquear ou remover alguém (4.16)** apaga a ficha dessa pessoa na mesma gravação. O colega ainda lê e apaga a conversa, mas não há como escrever.
- **Administração > Pessoas** mostra o apelido ao lado do nome, para saber quem é quem se houver reclamação. Não mostra conversa nenhuma. ◆
- **O que o app guarda** muda: "Outras pessoas que usam o app não veem nada seu" passa a dizer o que os colegas veem, só se a pessoa escolher aparecer. Os recados entram na lista do que é guardado e de quem consegue ver.
- **Backup em arquivo (6.35):** recados e ficha não vão no arquivo. São de duas pessoas, e o arquivo não tem senha.
- **Limites, ditos na Ajuda:** quem recebeu pode ter copiado ou fotografado o recado; dois colegas podem escolher o mesmo apelido.

## 7. O que muda por dentro

- `core-engine`: `colegas.ts` com a montagem da ficha a partir das conquistas, a conferência do apelido e do recado, a ordem da lista e o que é recado novo e o que o aviso mostra. Teste primeiro.
- **Sem mudança no banco de cada concurso.** Apelido, frase e recados ficam só na nuvem.
- **Firestore**, com regras próprias, testadas no emulador:

| Documento | O que tem | Quem lê | Quem grava |
|---|---|---|---|
| `fichas/{uid}` | o que aparece no perfil | quem foi liberado e também tem ficha; quem administra, para ver o apelido | a própria pessoa; quem administra só apaga |
| `conversas/{par}` | as duas pessoas, o caderno atual, quantos recados ele teve e quantos foram tirados, os cadernos que falta limpar, a hora do último e até onde cada um leu; nenhum texto | as duas | as duas |
| `conversas/{par}/cadernos/{n}/recados/{id}` | quem escreveu, o texto e a hora do servidor | as duas, só no caderno atual | quem escreveu |
| `fichas/{uid}/recusados/{outro}` | de quem a pessoa não recebe | a própria pessoa e quem foi recusado | a própria pessoa |

- **O caderno** é o que torna o apagar imediato: apagar a conversa troca o código do caderno (sorteado) numa gravação só, e as regras deixam de entregar o anterior. Os recados velhos são apagados em seguida, pelo nome (0, 1, 2…), sem precisar lê-los.
- `{par}` são os dois identificadores em ordem, então a mesma dupla nunca tem duas conversas.
- **Continua a versão reduzida do Firestore** que o app já usa. A Comunidade previa a completa, para mostrar tudo ao vivo; aqui não precisa.
- A tela é um pedaço à parte do app, baixado só ao abrir. `window.pf.recursos` a esconde no Windows.
- Um índice novo no Firestore (as duas pessoas e a hora do último recado) deixa o app ler só as conversas com novidade.
- As regras novas e o índice são publicados **antes** do site, e só a pedido do usuário.

**Custo.** Continua no plano grátis. Conta feita antes do código, para 10 pessoas com o app aberto 4 horas por dia e 15 minutos de conversa cada uma:

| | Por dia | Limite grátis |
|---|---|---|
| Leituras a mais | cerca de 10 mil | 50 mil |
| Gravações a mais | cerca de 1 mil | 20 mil |

O plano mede de novo no emulador. A cota é a mesma do salvamento na nuvem; por isso o app só confere recados com a página à vista e limita cada pessoa a 200 recados por dia. ◆ Esse limite é do app, não do servidor.

## 8. Exemplos

A seção 6.36 e os exemplos EX-221 a EX-238 são do baralho do Anki, feito em outro ramo ao mesmo tempo.

- **EX-239** Ana não aparece: não vê a lista, e ninguém a vê. O servidor recusa a leitura.
- **EX-240** Ana e Bruno conversam; Carla, liberada e com ficha, pede a conversa dos dois: recusada. Quem administra, pelo app: recusada.
- **EX-241** Bruno apaga a conversa: Ana, com a tela aberta, vê a conversa vazia em até 10 segundos, e o servidor não entrega mais nada do que havia.
- **EX-242** A internet cai depois de confirmar o apagar: nenhum dos dois lê os recados antigos, e a limpeza termina na próxima abertura.
- **EX-243** Recado com 301 letras, vazio ou só com espaços: não é enviado, nem aceito pelo servidor.
- **EX-244** Ana não recebe de Bruno: o recado dele é recusado pelo servidor. Ana volta atrás, e o próximo chega.
- **EX-245** Ana escreve e Bruno ainda não abriu: um a mais no menu dele e nenhum no dela. Ele abre: volta a zero, também no outro aparelho dele.
- **EX-246** Ana apaga os dados dela: ficha e conversas somem também para os colegas.
- **EX-247** Ficha gravada por versão mais nova, com medalha desconhecida: o perfil abre sem ela.
- **EX-248** Chega um recado de Bruno com Ana no Cronograma: o aviso abre em até 1 minuto, sai depois de 12 segundos, e o menu continua com 1.
- **EX-249** Três colegas escrevem entre uma conferência e outra: um aviso só, "3 colegas deixaram recados".
- **EX-250** Ana recarrega a página sem ter aberto a conversa: o mesmo recado não avisa de novo.
- **EX-251** Recado chega com o cronômetro em tela cheia: nada aparece; ao sair dela, o aviso abre.
- **EX-252** Aviso desligado neste aparelho: só o número no menu.

## 9. Pronto quando

- EX-239 a EX-252 passam, com as regras no emulador e três pessoas.
- As duas fumaças completas passam, com paradas novas: aparecer, visitar, recado de ida e volta com o aviso, recusar e apagar a conversa.
- Conferido no site com duas contas de verdade.

## Mudança depois de publicado (2026-12-28, versão 1.13.0)
Pedido do usuário: o app é de uso pessoal e de amigos próximos, então todos os perfis são colegas uns dos outros. Vale acima do que este documento diz sobre escolher aparecer.

- Quem tem acesso liberado **aparece sozinho**, com o apelido do Perfil (ou o primeiro nome da conta Google), o concurso em foco, sem a foto. Um aviso diz isso e onde sair.
- **Quem sai não volta sozinho.** A marca fica em `saidas/{uid}`, que só a própria pessoa lê; some quando ela volta ou apaga os dados.
- O nome da conta deixa de estar entre o que nunca aparece. E-mail continua.
- Exemplos: EX-253 e EX-254 (SPEC 6.37).

# Privacidade na versão web: saber o que é guardado e poder apagar

Data: 2026-12-22. Situação: **aprovado em 2026-12-22** e implementado no mesmo dia (SPEC 6.29); ainda não publicado. Prévia das telas, aprovada no mesmo dia: `docs/design/previas/privacidade/index.html`.

Continua o [desenho do login](2026-12-21-web-etapa-2-login-design.md) e o [da nuvem](2026-12-22-web-etapa-3-nuvem-design.md). Mexe nas seções 4.15, 4.16, 6.27 e 6.28 do SPEC.

## 1. Para que serve

Antes de liberar mais gente, cada pessoa precisa saber o que o app guarda dela e conseguir apagar tudo sozinha. Hoje não há aviso nenhum, apagar só é possível à mão, no console do Firebase, e o Perfil afirma que a foto "fica só no seu computador", o que na web é falso.

**Objetivos**

- Quem vai entrar lê, antes do clique, o que é guardado, onde e quem consegue ver.
- Quem já entrou apaga os próprios dados pela tela, sem pedir a ninguém.
- O que foi apagado não volta por outro aparelho.
- Nenhuma frase do app promete o que ele não cumpre.

**Fora desta etapa:** baixar os próprios dados, criptografar os registros, o administrador apagar os registros de alguém pela tela, qualquer mudança no app do Windows.

**Seria fracasso:** dizer que apagou sem ter apagado; um aparelho reenviar o que foi apagado; o bloqueado escapar do bloqueio apagando a conta; alguém apagar sem querer; apagar os dados de outra pessoa.

## 2. O que foi decidido (2026-12-22)

O usuário aprovou a proposta inteira: resumo na entrada com o texto completo a um clique, **Apagar meus dados** em Configurações › Conta confirmado ao digitar APAGAR, marca com a data, bloqueado que apaga e continua bloqueado, **Remover** como está e a frase da foto corrigida.

## 3. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **A própria pessoa apaga, pelo navegador, com uma marca no servidor (escolhido)** | Funciona no plano grátis; as regras do Firestore garantem que cada um só apaga o que é seu; a marca segura os outros aparelhos | A limpeza tem passos e pode parar no meio: precisa saber retomar |
| Uma função no servidor apaga tudo de uma vez | Uma chamada só, sem passos soltos | O Cloud Functions exige o plano pago, com cartão |
| A pessoa pede, e o administrador apaga no console | Nenhum código | Depende de alguém lembrar, e não atende ao objetivo |

Apagar só os documentos, sem a marca, foi descartado: pela SPEC 6.28, um aparelho com registros que encontra a nuvem vazia envia tudo de novo.

## 4. O que cada um apaga

| Quem | Registros na nuvem e neste aparelho | Cadastro (nome, e-mail, situação) | Login no Firebase |
|---|---|---|---|
| Liberada ou aguardando | Apaga | Apaga | Apaga |
| Bloqueada | Apaga | **Fica** | **Fica** |
| Administrador | Apaga | Não tem | **Fica** |

- **Bloqueada:** apagado o login, a mesma conta Google voltaria com um identificador novo e poderia pedir acesso de novo. Por isso o nome, o e-mail e o login ficam, e a tela diz isso antes de confirmar.
- **Administrador:** o papel é ligado ao identificador. Apagar o login deixaria o app sem quem administre.
- **Aguardando:** quem foi removido e pediu de novo pode ter registros antigos na nuvem. A tela de espera ganha o mesmo botão.
- Quem apagou e quiser voltar entra de novo e pede acesso, como se fosse a primeira vez.

## 5. A marca

Coleção nova, `apagados/{uid}`, com dois campos: `em` (hora do servidor) e `login` (`sai` ou `fica`, pela tabela acima). Não guarda nome, e-mail nem registro.

- **Quem lê:** qualquer um que saiba o identificador, sem login. É preciso: apagado o login, o outro aparelho já não consegue se identificar, e ainda tem a cópia para apagar. O identificador tem 28 caracteres sorteados, e listar é proibido.
- **Quem grava:** só a própria pessoa, com `em` igual à hora do servidor. `sai` é recusado para bloqueada e para administrador.
- **Ninguém apaga** pela tela, nem o administrador.

A vez de gravar, no registro da nuvem, ganha um campo opcional, `depois`: a data da marca que aquele aparelho conhece. Havendo marca, o servidor só deixa tomar a vez com `depois` igual a ela. (Correção da revisão do ramo: solto no registro, o campo era herdado por quem tomasse a vez depois de os registros serem recriados.) Assim, uma aba antiga, um aparelho desligado há meses ou uma versão velha do app não conseguem reenviar.

## 6. A ordem de apagar

1. A pessoa digita APAGAR (maiúsculas ou minúsculas) e confirma a conta na janela do Google. Conta diferente é recusada, e nada muda. O Firebase exige login recente para apagar o login; pedir no começo evita parar no último passo.
2. **De uma vez só** (um lote): grava a marca, apaga `registros/{uid}` e, se `login` é `sai`, apaga `pessoas/{uid}`. Daqui em diante nada mais sobe, de aparelho nenhum: um envio a caminho é recusado pelo servidor.
3. O app fecha o banco e sai da tela.
4. Apaga as partes (`registros/{uid}/partes/*`), todos os concursos e as cópias guardadas, pelo nome (concurso, conjunto e número são conhecidos).
5. Apaga deste aparelho tudo o que é da conta: bancos, preferências, última conferência e o tempo do cronômetro por registrar (ao contrário de Sair, que o preserva).
6. Se `login` é `sai`, apaga o login.

**Se falhar:**

| Onde | O que acontece |
|---|---|
| Sem internet, ou janela do Google fechada | Nada foi apagado. A janela diz isso e deixa tentar de novo |
| Passo 2 recusado | Nada foi apagado. O app continua aberto, e a janela diz isso |
| Passo 2 sem resposta | O app confere a marca. Se não conseguir conferir, diz que não sabe se apagou |
| Passos 4 a 6 | **Falta terminar de apagar**, com "Terminar de apagar". Aparece também ao reabrir o app: login válido com marca `sai` é limpeza por terminar |

"Seus dados foram apagados" só aparece com todos os passos confirmados.

## 7. Os outros aparelhos

- Ao abrir com internet, antes de usar o que está no aparelho, o app lê a marca da conta. Se a data for diferente da que o aparelho conhece, apaga a cópia local e avisa: **Os seus dados foram apagados**.
- Sem ninguém logado, confere a marca de cada conta que tenha cópia neste navegador.
- Com o app aberto, percebe ao renovar a vez (até 3 minutos) ou ao voltar para a aba.
- **Limite, dito no texto:** aparelho que nunca mais abrir o app com internet continua com a cópia. Não há como alcançá-lo.
- Falha de rede nunca é tratada como marca, nem como falta dela: sem resposta, nada é apagado.
- A data conhecida fica junto dos bancos do aparelho e sobrevive a **Sair**. Sem ela, os registros feitos depois de apagar seriam tomados por antigos e apagados na próxima abertura.

## 8. Os textos

O resumo da entrada e o texto completo estão na prévia e valem como estão lá. Os fatos em que se apoiam, conferidos em 2026-12-22:

| Afirmação | Fonte |
|---|---|
| Os registros ficam em São Paulo | O banco do projeto está em `southamerica-east1` |
| O login é processado nos Estados Unidos | [Privacidade do Firebase](https://firebase.google.com/support/privacy) |
| O Google leva até 180 dias para tirar o login dos sistemas e das cópias dele | A mesma página |
| O Google registra o IP: algumas semanas no login, alguns meses na hospedagem | A mesma página |
| Não há como recuperar | A recuperação do banco por data está desligada no projeto |
| O administrador consegue ver os registros | Tem acesso ao console do Firebase, e os registros não são criptografados |

- A página do Google não diz em quanto tempo o Firestore elimina das cópias internas o que foi apagado. O texto não promete prazo.
- O texto completo abre numa janela a partir da entrada, das telas de espera e de bloqueio e de Configurações › Conta. Se ele mudar de sentido, a mudança entra em Atualizações.
- **Foto, no Perfil:** no Windows a frase continua ("A foto fica só no seu computador."). Na web: "A foto fica guardada com os seus registros, na nuvem."
- **Remover, na Administração:** a janela já diz que os registros ficam guardados na nuvem. Ganha só uma frase: "Só a própria pessoa pode apagá-los."
- **Bloqueado que já apagou:** a tela deixa de dizer "Os seus registros continuam guardados" e passa a dizer quando foram apagados.

## 9. Regras do Firestore

| Documento | Muda |
|---|---|
| `apagados/{uid}` | Novo, como na seção 5 |
| `registros/{uid}` | Apagar: a própria pessoa, em qualquer situação, só no mesmo lote que grava a marca. Gravar: havendo marca, exige `vez.depois` igual a ela |
| `registros/{uid}/partes/*` | Apagar: a própria pessoa, só havendo marca e com `registros/{uid}` já apagado. Listar continua proibido |
| `pessoas/{uid}` | Apagar: também a própria pessoa, se não estiver bloqueada, só no mesmo lote que grava a marca `sai`. Criar: recusado com marca `sai` |

As regras novas aceitam a versão do app que está no ar. A ordem é publicar as regras e depois o site; `publicar:web` já para se elas forem diferentes. As duas publicações só acontecem a pedido do usuário.

## 10. Como conferir

- **Regra pura** em `core-engine`, teste primeiro, com exemplos `EX-xx` novos no SPEC: dada a marca (ou a falta de resposta) e o que o aparelho conhece, o resultado é seguir, apagar a cópia daqui ou terminar de apagar.
- **Regras do Firestore** no emulador: ninguém apaga dados de outro; bloqueada não apaga o cadastro nem grava `sai`; aparelho com `depois` velho não grava; partes não saem com o registro ainda de pé.
- **Fumaça da web:** apagar com um segundo aparelho aberto e outro fechado; interromper entre os passos 2 e 6 e retomar; bloqueada apaga e continua bloqueada; administrador apaga e continua administrando; entrar de novo começa do zero.
- **Fumaça do toque:** a janela de confirmação cabe no celular com o teclado aberto.

**Limite do bloqueio, que já existe hoje:** o Firebase deixa qualquer pessoa logada apagar o próprio login por fora do app, com conhecimento técnico. Quem fizer isso volta como pessoa nova e cai em **Aguardando**, com o mesmo e-mail à vista de quem administra. O app não oferece esse caminho, mas não consegue impedi-lo.

## 11. Escolhas minhas, para conferir

- Botão de apagar também na tela **Aguardando liberação**.
- Administrador apaga só os registros.
- A confirmação da conta na janela do Google, além de digitar APAGAR.
- O tempo do cronômetro por registrar também é apagado.
- O texto manda falar com quem administra o app, sem nome nem e-mail. Para abrir o app ao público, será preciso um contato; este texto também não passou por advogado.

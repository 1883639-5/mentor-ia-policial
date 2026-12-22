# Etapa 2 da versão web: login, administração e dossiês

Data: 2026-12-21. Situação: **aprovado em 2026-12-21**. Nada implementado.

Continua o [desenho da etapa 1](2026-12-21-app-no-navegador-design.md). Onde os dois divergirem sobre dossiês (seção 4.4 de lá), vale este.

## 1. Para que serve

Até 10 pessoas vão usar o DelogoCon no navegador, cada uma com a própria conta Google, e o administrador decide quem entra. Esta etapa entrega a porta de entrada, a página de administração e o envio de dossiês.

**Objetivos**

- Entrar com Google; só usa o app quem o administrador liberou.
- O administrador libera, bloqueia e remove pessoas, e publica dossiês, sem mexer em código.
- A incidência dos dossiês deixa os arquivos do site **e** o repositório. No Windows ela chega pelo mesmo arquivo de dossiê.
- Tudo cabe no plano grátis do Firebase (Spark), sem servidor próprio.

**Fora desta etapa:** nuvem dos registros de estudo (etapa 3), endereço no ar e botão "Instalar" (etapa 4), celular (etapa 5), login no Windows, cadastro com senha, vários níveis de administrador, assinatura.

**Seria fracasso:** alguém sem liberação ler um dossiê ou a lista de pessoas; uma conta ver os registros de outra dentro do app; perder um registro de estudo ao sair, ser bloqueado ou trocar de conta.

## 2. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Regras do Firestore (escolhido)** | Grátis, sem servidor; quem decide é o Firebase, não a tela | As regras precisam de testes próprios |
| Servidor próprio (Cloud Functions) | Mais flexível | Exige o plano com cobrança (Blaze) |
| Conferir só na tela | Menos trabalho | Qualquer pessoa burla |

**De onde a incidência sai.** Escolhido em 2026-12-21: do site e do repositório. Tirar só do site deixaria os mesmos dados no `edital.json` aberto.

**Janela de login.** `signInWithPopup`. A alternativa, `signInWithRedirect`, falha em navegadores que bloqueiam armazenamento de terceiros quando o site não está no domínio do Firebase.

## 3. Quem entra

### 3.1 Situações

| Situação | O que a pessoa vê | Como chega aqui |
|---|---|---|
| Sem login | Tela **Entrar**, com "Entrar com Google" | Primeira abertura ou depois de sair |
| `pendente` | **Aguardando liberação**, com o e-mail usado, "Conferir de novo" e "Sair" | Primeiro login: o pedido é criado sozinho |
| `liberada` | O app | O administrador liberou |
| `bloqueada` | **Acesso bloqueado**, com "Conferir de novo" e "Sair" | O administrador bloqueou; entrar de novo não muda nada |
| Removida (sem cadastro) | O app grava, sai da conta e mostra **Entrar**. O pedido só é criado de novo se a pessoa clicar em "Entrar com Google" | O administrador removeu o cadastro |

**Bloquear** impede a volta; **remover** apaga o cadastro, e a pessoa pode pedir de novo. A tela explica essa diferença na confirmação. Desbloquear é usar "Liberar".

### 3.2 Quando o acesso é conferido

- Ao abrir o app e ao voltar a internet; com o app aberto, a cada 1 hora, inclusive ao voltar para a aba depois desse tempo.
- **Sem internet:** quem já foi liberado neste navegador usa por até **7 dias** desde a última conferência. Depois, a tela **Precisa de internet** pede a conexão. Os registros não são apagados.
- Falha de rede nunca é tratada como bloqueio, e bloqueio nunca é tratado como falha de rede.
- Se o bloqueio ou a remoção chegar com o app aberto, o app grava o que estava pendente (o mesmo caminho de ceder a vez a outra aba) e só então troca de tela.

A decisão "abre, espera, bloqueia ou pede internet" é uma regra pura: recebe a situação, a última conferência e o "agora", e é escrita teste primeiro.

### 3.3 Contas no mesmo navegador

- A conta dos bancos deixa de ser `local` e passa a ser o identificador da pessoa no Firebase: `<uid>/<concurso>`. A trava de aba e as preferências do `localStorage` seguem o mesmo prefixo.
- A página faz o login **antes** de o Worker abrir um banco, e informa a conta em `iniciar`. O Worker não conhece o Firebase.
- **Sair** grava, fecha o banco e volta para Entrar. Os dados ficam no navegador e voltam no próximo login da mesma conta.
- Os registros feitos no teste da etapa 1 (`local`) não passam para a conta e não são apagados.

### 3.4 O administrador

- É administrador quem tem um documento em `administradores/<uid>`, criado **à mão no console do Firebase**. Nenhuma tela cria administrador, e nenhum e-mail ou identificador entra no repositório.
- Primeira vez: você entra, vê "Aguardando liberação" com o botão "Copiar meu identificador", cria o documento no console e confere de novo.
- Administrador não precisa estar em `pessoas` como liberado e não pode bloquear nem remover a si mesmo.

## 4. Administração (só na web)

Aparece no menu só para o administrador, com duas abas. O mapa de `recursos` ganha o que as telas precisam saber; nenhuma tela pergunta "é web?".

### 4.1 Pessoas

```
Pessoas                                             3 de 10 liberadas
Aguardando (1)
  Nome        email@exemplo.com   pediu em 21/12     [Liberar] [Bloquear]
Liberadas (3)
  Nome        email@exemplo.com   desde 20/12        [Bloquear] [Remover]
Bloqueadas (1)
  Nome        email@exemplo.com   desde 19/12        [Liberar] [Remover]
```

- Bloquear e Remover pedem confirmação. Remover diz o que apaga (o cadastro) e o que não apaga (os registros no navegador da pessoa).
- O "10" é um aviso, não uma trava: ao passar dele, a tela avisa e deixa seguir.
- Guarda-se só nome, e-mail, situação e datas. A foto do Google não é usada.
- O registro de login continua em Authentication no console do Firebase depois de Remover, porque a página não tem permissão para apagá-lo. O roteiro ensina a apagar lá.

### 4.2 Dossiês

1. **Baixar a lista de tópicos** do concurso: um JSON com identificador, matéria e título de cada tópico, os campos a preencher e a instrução para colar no Gemini.
2. **Escolher o arquivo** preenchido.
3. **Conferir**: tópicos novos, alterados, retirados, sem mudança e sem correspondência no edital; e a mudança nos itens por matéria.
4. **Publicar**. Nada é gravado antes disso.
5. **Retirar do ar**, com confirmação: o concurso volta a funcionar sem dossiê.

Existe um dossiê por concurso. Publicar de novo substitui o anterior; guardar o arquivo antigo fica com o administrador.

## 5. O arquivo de dossiê

```json
{
  "formato": "delogocon-dossie/1",
  "concurso": "pf-agente",
  "editalVersao": "agente-pf-2025-verticalizado",
  "topicos": [
    { "id": "<id do tópico>", "incidencia": "alta", "documento": "Dossiê Exemplo", "pagina": "1", "tema": "Tema exemplo" }
  ],
  "itensPorMateria": { "<id da matéria>": 10 },
  "notaDoPeso": "De onde vêm os itens por matéria."
}
```

| Regra | Se não cumprir |
|---|---|
| `formato` conhecido, `concurso` igual ao escolhido, arquivo de até 900 KB (o limite do Firestore é 1 MiB por documento) | Recusa |
| `incidencia` é `alta`, `media` ou `baixa`; tópico sem dado simplesmente não entra | Recusa e diz qual tópico |
| `id` não se repete | Recusa e diz qual |
| `documento` obrigatório e sem `": "`, que separa documento e tema na fonte; `pagina` e `tema` opcionais | Recusa e diz qual tópico |
| `itensPorMateria`, se vier, cobre todas as matérias e fecha com os itens de cada bloco; exige `notaDoPeso` | Recusa e mostra a diferença |
| `id` que não existe no edital | Avisa, lista e descarta; os outros valem |
| `editalVersao` diferente da atual | Avisa e deixa seguir |

Validar, comparar e aplicar são funções puras em `core-engine`, usadas pela web e pelo Windows.

### 5.1 Como o dossiê chega às telas

- O dossiê aceito fica guardado **dentro do banco do concurso**, com a data de publicação.
- Ao preparar o banco, o app junta edital e dossiê (`aplicarDossie(edital, dossie)`) e passa o resultado ao seed e à página Concurso. Assim, a carga do edital a cada abertura não apaga a incidência.
- O ajuste feito pela pessoa (`incidencia_usuario`) continua valendo mais.
- **Web:** ao abrir e ao trocar de concurso, a página lê o dossiê daquele concurso e o entrega ao Worker se for diferente do guardado. Só remove o guardado quando o servidor confirma que ele não existe; sem internet, vale o guardado.
- **Windows:** botão "Importar dossiê" na página Concurso, com a mesma conferência antes de gravar, e "Retirar dossiê". Não há login nem conexão com o Firebase.

### 5.2 O que sai dos arquivos do projeto

- `incidencia` e `incidenciaFonte` de todos os `edital.json`.
- Os itens por matéria do Bloco I da PF, que também vieram dos dossiês. Sem dossiê, os 60 itens ficam divididos por igual entre as 8 matérias (4 com 8 e 4 com 7), como já se faz na PRF, e a nota da página diz isso. Informática (36) e Contabilidade (24) não mudam: são o bloco inteiro. PC-PR e PM-PR usam o próprio edital e também não mudam.
- Citações de conteúdo dos dossiês (tema, página, contagem) em `docs/`, prévias, SPEC, novidades e testes. Os testes passam a usar um dossiê inventado.

**Antes de remover**, um script gera os três arquivos de dossiê (PF, PC-PR e PM-PR) a partir dos editais atuais, numa pasta fora do repositório escolhida na hora. Um teste confere que edital sem incidência + arquivo gerado = o mesmo resultado de hoje. Todas as fontes atuais seguem o formato "documento, p. X: tema", então a conversão não perde nada.

**Sem dossiê**, o app funciona como a PRF hoje: tópico sem dado conta como incidência média. Os textos que citam dossiê (Concurso, Edital, motivo do bloco, ajuda) dizem que não há dossiê, em vez de prometer um.

## 6. Firebase

### 6.1 Dados

| Documento | Campos | Quem lê | Quem escreve |
|---|---|---|---|
| `pessoas/<uid>` | `nome`, `email`, `situacao`, `pedidoEm`, `decididoEm` | A própria pessoa e o administrador | A pessoa só **cria** o próprio, como `pendente`; o administrador muda a situação e apaga |
| `administradores/<uid>` | nenhum obrigatório | A própria pessoa | Ninguém pelo app |
| `dossies/<concurso>` | o arquivo da seção 5 e `publicadoEm` | Pessoas liberadas e o administrador | O administrador |

Todo o resto é negado. As regras conferem também: e-mail igual ao da conta e verificado, campos permitidos, tamanho dos textos e datas do servidor. O arquivo `firestore.rules` fica no repositório: a segurança não depende de ele ser secreto.

### 6.2 Configuração e ambiente

- As chaves web do Firebase não são segredo, mas ficam num arquivo de ambiente fora do git, com um exemplo no repositório, para que cópias do projeto não apontem para o seu Firebase.
- `pnpm dev:web` usa o **emulador** do Firebase por padrão, com pessoas de teste. Um comando separado usa o projeto real.
- O atalho de login de teste existe só com o emulador e não entra no pacote de produção; um teste confere isso.
- O emulador atual do Firestore pede **Java 25**, mas o `firebase-tools` 15.40.0 aceita o Java 21 deste computador; a versão fica fixa, e o Java 25 deixou de ser necessário por enquanto (ver `docs/decisoes.md`).
- A política de conteúdo da página libera só os endereços que o login e o Firestore usam. O resto continua fechado.

### 6.3 O que fica com você

Um roteiro em `docs/`, com o passo a passo de: criar o projeto no plano Spark, ligar o login Google, criar o Firestore em São Paulo (`southamerica-east1`; **a região não muda depois**), copiar a configuração, publicar as regras e criar o seu documento de administrador.

## 7. Limites que ficam

- O bloqueio protege o que está no Firebase. O código é aberto: alguém pode montar uma cópia do app, mas sem os dossiês.
- Um dossiê já recebido fica no navegador da pessoa, mesmo depois do bloqueio.
- Mudar o relógio do computador engana os 7 dias sem internet.
- Quem usa o mesmo perfil do navegador consegue, com ferramentas técnicas, ler os dados de outra conta. O app separa as contas, mas não as criptografa.
- Limpar os dados do site ainda apaga os registros, até a etapa 3.

## 8. Telas que precisam de prévia

Nos dois temas, antes do código (SPEC 12.2): Entrar; Aguardando liberação; Acesso bloqueado; Precisa de internet; Pessoas; Dossiês com a conferência; conta e "Sair" em Configurações; Importar dossiê no Windows; Concurso e Edital sem dossiê.

## 9. Como saber que está pronto

1. Os testes e as duas fumaças atuais continuam passando, com o dossiê inventado.
2. **Regras do Firestore**, no emulador, para cada linha da tabela 6.1: sem login, pendente, bloqueada, liberada e administrador. Inclui tentar se liberar sozinho, criar cadastro já liberado, usar o e-mail de outra pessoa e virar administrador.
3. Testes da regra de acesso (3.2): 7 dias, falha de rede, bloqueio com o app aberto.
4. Testes do dossiê: cada linha da tabela da seção 5, a comparação, a ida e volta da seção 5.2 e o ajuste da pessoa prevalecendo.
5. Fumaça da web com duas contas: pedir, liberar, usar, sair, entrar com a outra, conferir que os dados não se misturam, bloquear e remover; publicar e retirar um dossiê.
6. Uma busca automática falha se `incidencia` ou `incidenciaFonte` voltar a um `edital.json` ou ao pacote da web.
7. No projeto real, você entra com a sua conta e com uma segunda conta.

## 10. Ordem do trabalho

São duas entregas, cada uma com o próprio PR. A primeira já serve sozinha.

| Entrega | Passo | Modelo |
|---|---|---|
| **A. Dossiê como arquivo** | 1. Regras do dossiê (validar, comparar, aplicar) e guarda no banco | Opus, alto |
| | 2. Gerar os três arquivos e limpar editais, textos e testes | Opus, alto |
| | 3. Prévia e telas: Importar dossiê, Concurso e Edital sem dossiê | Sonnet, alto |
| **B. Login e administração** | 4. Regras do Firestore com testes no emulador | Opus, alto |
| | 5. Prévia das telas de acesso e administração | Sonnet, alto |
| | 6. Login, regra de acesso e contas separadas no Worker | Opus, alto |
| | 7. Telas de acesso, Pessoas e Dossiês | Sonnet, alto |
| | 8. Fumaça, SPEC, ajuda e roteiro do Firebase | Sonnet, médio |
| | 9. Revisão final de segurança | Opus, alto |

O passo 2 só começa depois de você confirmar que guardou os três arquivos gerados. O ramo parte da etapa 1, já com merge na `main`.

## 11. Decisões que tomei e você pode mudar

- Os itens por matéria do Bloco I da PF saem junto com a incidência (5.2).
- Uma versão de dossiê por concurso, sem histórico (4.2).
- 7 dias sem internet e conferência a cada 1 hora com o app aberto (3.2).
- O limite de 10 pessoas avisa, mas não trava (4.1).
- No Windows, o botão de importar fica na página Concurso (5.1).

## 12. Para quem for construir decidir

Nomes internos, onde a cópia do dossiê fica dentro do banco, a divisão de arquivos na web, a biblioteca de testes das regras e como a fumaça entra com as contas do emulador.

## Fontes

Conferidas em 2026-12-21: [planos do Firebase](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), [limites do Firestore](https://firebase.google.com/docs/firestore/quotas), [condições nas regras](https://firebase.google.com/docs/firestore/security/rules-conditions), [login por redirecionamento](https://firebase.google.com/docs/auth/web/redirect-best-practices), [emulador](https://firebase.google.com/docs/emulator-suite/install_and_configure), [chaves web](https://firebase.google.com/docs/projects/api-keys).

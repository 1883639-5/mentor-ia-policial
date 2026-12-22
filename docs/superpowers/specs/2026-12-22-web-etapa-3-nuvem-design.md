# Etapa 3 da versão web: registros de estudo na nuvem

Data: 2026-12-22. Situação: **aprovado em 2026-12-22**. Implementado e conferido no projeto real em 2026-12-22, e no ar desde o mesmo dia. Plano: `docs/superpowers/plans/2026-12-22-web-etapa-3-nuvem.md`.

Continua o [desenho da etapa 1](2026-12-21-app-no-navegador-design.md) e o [da etapa 2](2026-12-21-web-etapa-2-login-design.md). Prévia das telas, aprovada em 2026-12-22: `docs/design/previas/nuvem/index.html`.

## 1. Para que serve

Hoje os registros ficam só no navegador de cada pessoa: limpar os dados do site apaga tudo, e outro computador começa vazio. Com esta etapa, cada pessoa entra com a própria conta Google e continua de onde parou, em qualquer computador.

**Objetivos**

- Tudo o que a pessoa registra sobe sozinho para a conta dela, sem ela precisar lembrar.
- Em um computador novo, entrar basta para ter os registros de volta.
- O app continua funcionando sem internet, pelos mesmos 7 dias da SPEC 6.27.
- Até 10 pessoas, no plano grátis do Firebase (Spark), sem cartão.

**Fora desta etapa:** usar dois computadores ao mesmo tempo, somar registros de dois lados, celular, abrir o site sem internet, nuvem no app do Windows, criptografia dos registros, histórico de versões, apagar pela tela os registros de alguém.

**Seria fracasso:** perder um registro sem avisar; um computador apagar em silêncio o que outro fez; a pessoa achar que está salvo na nuvem quando não está; uma conta ver os registros de outra; gastar dinheiro.

## 2. Decisões do usuário (2026-12-22)

| Pergunta | Decisão |
|---|---|
| App aberto em dois computadores | **Passar a vez**: um por vez, com "Usar aqui" |
| Os dois lados mudaram, por falta de internet | **A pessoa escolhe qual vale**. O outro lado não é somado, mas fica guardado como cópia |
| Remover uma pessoa | **Manter** os registros dela na nuvem. Apagar de vez é à mão, no console do Firebase |
| Como guardar | **Cópia automática** no Firestore |
| Telas | Prévia aprovada |

## 3. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Cópia inteira comprimida no Firestore (escolhido)** | Usa o login e o banco que já existem, e o pacote inteiro que o app já grava | Envia tudo a cada vez |
| Registro por registro no Firestore | Envia só o que mudou e permitiria juntar dois computadores | Obra muito maior: cronograma e reforços são recalculados a cada registro, e juntar dois cálculos é arriscado |
| Google Drive de cada pessoa | Os registros não ficam no projeto do administrador | Mais uma permissão no login, e a autorização vence em cerca de 1 hora |

O Cloud Storage do Firebase, que seria o lugar natural para arquivos, [exige o plano pago](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) desde 03/02/2026.

## 4. Quanto cabe

Medido em 2026-12-22 com bancos simulados sobre as migrações reais e texto inventado:

| Uso de um concurso | Banco | Comprimido |
|---|---|---|
| Recém-criado | 0,4 MB | 34 KB |
| 1 mês | 1,7 MB | 0,4 MB |
| 1 ano normal (1.000 sessões, 1.500 cards, 12 mil respostas) | 7 MB | 1,9 MB |
| 1 ano pesado (2.000 sessões, 4.000 cards, 35 mil respostas) | 18 MB | 5 MB |

[Limites grátis do Firestore](https://firebase.google.com/docs/firestore/quotas), por projeto: 1 GiB guardado, 20 mil gravações e 50 mil leituras por dia, 10 GiB de saída por mês, 1 MiB por documento.

| Conta para 10 pessoas | Estimativa |
|---|---|
| Espaço: 2 concursos cada, ano pesado, até 3 cópias (6.1) | 300 MB de 1 GiB |
| Gravações: 6 h por dia, um envio a cada 3 minutos, ano normal | 6 mil de 20 mil por dia |
| Leituras, já com as que as regras fazem | 15 mil de 50 mil por dia |
| Saída: cada pessoa trocando de computador todo dia | 0,6 GB de 10 GiB por mês |

Se um limite acabar, o Firebase recusa o envio até o dia seguinte. O app continua salvando no computador e avisa ("Não enviou").

## 5. Como funciona para a pessoa

### 5.1 No dia a dia

- Cada registro é salvo primeiro no computador, como hoje. A tela não espera a nuvem.
- O envio sai **20 segundos** depois da última mudança. Com uso contínuo, no máximo a cada **5 minutos**. Entre dois envios passam pelo menos **3 minutos**, para caber no plano grátis. Ao esconder a aba, ao sair da conta e em "Tentar agora", ele sai na hora.
- A barra do topo mostra a situação: **Salvo às 14h32**, **Falta enviar**, **Enviando…**, **Sem internet** ou **Não enviou**. "Salvo" só aparece depois que o servidor confirmou, e se nada mudou desde então.
- Um envio que falha é tentado de novo sozinho: ao voltar a internet, ao voltar para a aba e a cada 3 minutos.

### 5.2 Ao abrir

| Situação | O que acontece |
|---|---|
| A nuvem é mais nova, e nada mudou aqui | Baixa e abre |
| Só este computador mudou | Abre e envia |
| Nada mudou | Abre |
| Os dois mudaram | **Qual dos dois vale?** (5.4) |
| Outro computador em uso | **Aberto em outro computador** (5.3) |
| Computador sem registros, e a nuvem não responde | **Não consegui buscar os seus registros**: não abre vazio |
| Computador com registros, e a nuvem não responde | Abre com o que tem aqui |
| Registros salvos por uma versão mais nova do app | **Há uma versão nova do app**: recarregar |

Todos os concursos são conferidos ao abrir, porque as conquistas somam os números de todos.

**O que conta como mudança.** Só o que a pessoa faz. Abrir o app já mexe no banco (edital, cronograma do período, avisos), e isso sozinho não pode gerar envio nem a pergunta de qual lado vale. Essas mudanças automáticas são salvas no computador e sobem junto com a próxima mudança da pessoa.

### 5.3 A vez

- A vez é da conta inteira, não de um concurso.
- Quem está com o app aberto renova a vez a cada **3 minutos**. Sem sinal por **10 minutos**, ou depois de sair da conta, a vez fica livre e o próximo computador abre direto.
- Com a vez ocupada, o segundo computador mostra onde o app está aberto (como "Chrome no Windows") e a hora do último envio. **Usar aqui** toma a vez.
- O primeiro percebe em até 3 minutos, ao voltar para a aba ou no próximo envio. Ele grava no próprio computador, fecha o app e mostra **O DelogoCon passou para outro computador**, dizendo se algo ficou sem enviar.
- Quem perdeu a vez não consegue mais gravar na nuvem: a regra do Firebase recusa, não só a tela.
- Sem internet, a vez não é conferida. Se isso gerar dois lados diferentes, a pergunta aparece quando a conexão voltar.
- A trava de abas do mesmo navegador continua como é e vem antes da vez.

### 5.4 Qual dos dois vale

- Mostra os dois lados, com a hora da última mudança e **só o que existe em cada um**: sessões e simulados (matéria, tipo, hora), quantidade de flashcards respondidos, erros do caderno e Bizus alterados. Nenhum lado vem marcado.
- O lado não escolhido vira a **cópia guardada** daquele concurso, na nuvem. Há uma só por concurso: a próxima escolha a substitui.
- Em Configurações, no cartão Conta, **Voltar a esta cópia** troca as duas: a atual vira a guardada, e dá para desfazer.
- Se mais de um concurso tiver dois lados, a pergunta aparece uma vez para cada.
- Nada muda até a nuvem confirmar a escolha.

### 5.5 Sair, trocar de conta, bloqueio e remoção

| Caso | O que acontece |
|---|---|
| **Sair** pelo app | Envia o que falta. Só depois da confirmação apaga os registros **deste computador** e libera a vez |
| Sair sem conseguir enviar | Pergunta: cancelar, tentar de novo ou sair mesmo assim. Nesse caso os registros ficam no computador e sobem no próximo login ali |
| Tempo no cronômetro ainda não registrado | Fica no computador, mesmo ao sair |
| Login trocado ou encerrado em outra aba | Grava no computador e fecha, como hoje. Nada é apagado, e o que falta sobe no próximo login daquela conta |
| **Bloqueada** com o app aberto | Grava no computador e fecha. A nuvem já não aceita envio. O que falta sobe se a pessoa for liberada de novo |
| **Removida** | Igual. Os registros da nuvem ficam, e voltam se ela pedir acesso e for liberada com a mesma conta |
| Dados estragados no computador | Ganha **Trazer da nuvem** como botão principal, se houver cópia lá |
| **Começar de novo** nessa tela | O concurso vazio sobe, e o que estava na nuvem vira a cópia guardada |

O administrador não tem, pelo app, nenhum acesso aos registros dos outros, nem para ler nem para apagar.

## 6. Como fica por dentro

### 6.1 Dados no Firestore

`registros/<uid>`, um documento por pessoa:

| Campo | Conteúdo |
|---|---|
| `vez` | `aparelho` (identificador aleatório deste navegador), `nome` ("Chrome no Windows"), `desde`, `vistoEm`; ou nulo |
| `ultimo` | concurso aberto por último, para o computador novo abrir nele |
| `concursos.<id>.atual` | `versao` (1, 2, 3…), `conjunto` (`a`, `b` ou `c`), `partes`, `sha256`, `migracao`, `alteradoEm`, `salvoEm`, `nome` |
| `concursos.<id>.guardada` | os mesmos campos, ou nulo; `guardadaEm` diz desde quando |

`registros/<uid>/partes/<concurso>-<conjunto>-<n>`: `dados` (bytes, até 900 KB) e `aparelho`. São até 20 partes, ou 18 MB comprimidos.

**Por que três conjuntos.** Um é o atual, um é a cópia guardada, e sempre sobra um livre. O envio escreve as partes no conjunto livre e só então troca o documento principal, numa transação que confere a vez e a versão. Se cair no meio, o atual continua inteiro. Nada precisa ser apagado depois, e o espaço não cresce sem limite. O lado não escolhido vira guardada só mudando o apontador, quando já está na nuvem.

**Conferência.** Quem baixa confere o `sha256` e abre o banco antes de trocar o do computador. Se não bater, baixa de novo uma vez; se falhar de novo, vale a linha "a nuvem não responde" de 5.2.

### 6.2 Regras do Firestore

| Documento | Ler | Escrever |
|---|---|---|
| `registros/<uid>` | A própria pessoa, se liberada ou administradora | A mesma, só com os campos acima. Ninguém apaga pelo app |
| `registros/<uid>/partes/<id>` | A mesma, uma a uma, sem listar | A mesma, com `aparelho` igual ao da `vez`, nome no formato e até 900 KB |

### 6.3 No computador

- Junto de cada banco, o navegador guarda o **estado da nuvem**: a versão de onde ele partiu (`base`), se há mudança da pessoa por enviar (`sujo`) e quando foi a última (`alteradoEm`). Banco e estado são gravados na **mesma transação** do IndexedDB.
- `sujo` só volta a falso se nada mudou entre tirar a cópia e a nuvem confirmar.
- O estado também lembra o último pacote enviado (`sha256`). Se o envio valeu e a resposta se perdeu, o app reconhece o próprio pacote na nuvem e não pergunta qual lado vale.
- Banco que já existia antes desta etapa, sem estado, conta como `sujo` e sem `base`: sobe na primeira abertura.

### 6.4 Peças

| Peça | Papel |
|---|---|
| `packages/core-engine/src/nuvem.ts` (novo) | Regras puras: o que fazer com cada concurso, de quem é a vez, quando enviar, qual conjunto usar. Recebe o "agora" |
| `packages/database/src/comparar.ts` (novo) | O que só existe em cada um de dois bancos (5.4) |
| `apps/web/src/worker` | Guarda o estado, comprime (`CompressionStream`), confere, recebe a cópia baixada e apaga os dados da conta ao sair. Continua sem conhecer o Firebase |
| `apps/web/src/acesso/firebase.ts` | Lê e grava `registros`, com prazo em toda operação |
| `apps/web/src/nuvem/` (novo) | Sincronizador: a ordem das coisas ao abrir, ao mudar, ao perder a vez e ao sair. Sem React e sem Firebase |
| Telas | As da prévia. `window.pf.recursos` diz se há nuvem; no Windows nada aparece |

O dossiê publicado continua chegando como hoje, depois da sincronia.

## 7. Limites que ficam

- Registrar algo e fechar o navegador na mesma hora pode não dar tempo de enviar. O registro fica no computador e sobe na próxima abertura ali.
- Fechar a aba não libera a vez na hora: por até 10 minutos, outro computador vê o aviso e usa "Usar aqui".
- Dois navegadores no mesmo computador contam como dois computadores.
- Os registros ficam no projeto do administrador, que pode vê-los pelo console do Firebase. Convém avisar as pessoas.
- O plano grátis não tem cópia de segurança do Firestore. A proteção é a cópia no computador e a da nuvem.
- Relógio do computador errado pode mostrar ou esconder o aviso de outro computador. Não causa perda: quem decide é a versão.
- O tempo correndo no cronômetro fica só no computador, até ser registrado.

## 8. Como saber que está pronto

1. Os testes e as fumaças atuais continuam passando.
2. **Regras puras** (SPEC 6.28, `EX-87` em diante), teste primeiro: cada linha de 5.2, a vez, os prazos do envio e a escolha do conjunto.
3. **Regras do Firestore** no emulador, para sem login, pendente, bloqueada, liberada, administrador e outra pessoa: ler, escrever, gravar parte sem ter a vez, passar de 900 KB.
4. **Sincronizador** com nuvem de mentira: cair entre duas partes, cair antes da troca, mudança durante o envio, perder a vez durante o envio, `sha256` errado, prazo esgotado.
5. **Abrir o app não gera mudança da pessoa:** um teste abre, chama os canais de leitura, roda o motor e confere que `sujo` continua falso.
6. **Fumaça** com dois navegadores separados e a mesma conta: registrar em um e ver no outro; passar a vez; dois lados e escolha; voltar à cópia; sair e conferir que o computador ficou limpo; bloquear.
7. No projeto real: a mesma conta em dois computadores, ou em dois navegadores.

## 9. Ordem do trabalho

| Passo | Modelo e esforço |
|---|---|
| 1. Regras puras e comparação de dois bancos | Opus, alto |
| 2. Regras do Firestore e acesso à nuvem | Opus, alto |
| 3. Estado no Worker | Opus, alto |
| 4. Sincronizador e ligação com o controle de acesso | Opus, alto |
| 5. Telas da prévia | Sonnet, alto |
| 6. Fumaça, SPEC, ajuda e roteiro do Firebase | Sonnet, médio |
| 7. Revisão final: perda de dados e segurança | Opus, alto |

**No ar:** as regras novas do Firestore precisam ser publicadas **antes** do site. É um passo seu, no roteiro.

## 10. Decisões que tomei e você pode mudar

- Os tempos: envio 20 segundos depois da última mudança e no máximo a cada 5 minutos, vez livre após 10 minutos.
- Sair apaga os registros daquele computador.
- Uma cópia guardada por concurso, sem data para vencer.
- Uma vez só para a conta inteira, e não por concurso.

## 11. Para quem for construir decidir

Nomes internos, o formato das mensagens entre página e Worker, a divisão dos arquivos em `apps/web/src/nuvem/` e como a fumaça simula a falta de internet.

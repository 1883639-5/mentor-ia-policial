# Etapa 5 da versão web: celular e tablet

Data: 2026-12-22. Situação: **aprovado em 2026-12-22**, com a prévia, e implementado no mesmo dia (SPEC 4.18). No ar desde 2026-12-22 e provado no Android; falta a prova num iPhone ou iPad.

Fecha a etapa 5 do [desenho da etapa 1](2026-12-21-app-no-navegador-design.md). Prévia das telas: `docs/design/previas/celular/index.html`.

## 1. Para que serve

Quem usa o DelogoCon precisa olhar o cronograma, registrar estudo e acompanhar o rendimento longe do computador, no celular ou no tablet, com a mesma conta e os mesmos registros. Hoje nenhuma tela se ajusta a telas pequenas.

**Fora desta etapa:** lojas de aplicativos, abrir sem internet, notificações, busca nos PDFs, dois aparelhos ao mesmo tempo, redesenhar para o toque as telas que não são do dia a dia (lista na seção 4.3).

**Seria fracasso:** perder registro feito no celular; o computador mudar de aparência; alguém não conseguir entrar pelo celular; um botão pequeno demais para o dedo nas telas do dia a dia.

## 2. Decisões do usuário (2026-12-22)

| Pergunta | Decisão |
|---|---|
| O que se faz no celular | **Uso do dia a dia:** ver o cronograma, registrar e acompanhar o rendimento |
| Aparelhos | Celular **e tablet** |
| Como montar | **Adaptar as telas que já existem** |
| Telas | Prévia aprovada |

## 3. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **A. Adaptar as telas** (escolhido) | Cada novidade sai uma vez para todos os aparelhos | Mexe nas telas do computador, que precisam ser conferidas |
| B. Telas separadas para o celular | O computador fica intocado | Toda mudança futura é feita duas vezes |
| C. App de loja | Ícone e loja conhecidos | Taxa, aprovação e um segundo app para manter |

## 4. Como fica

### 4.1 Três formatos

| Formato | Quando | Navegação |
|---|---|---|
| Celular | Largura menor que 640 px | Barra embaixo: Hoje, Cronograma, **Registrar**, Painéis, Mais |
| Tablet | 640 px ou mais, e o ponteiro principal é o toque | Trilho estreito: Hoje, Cronograma, Cronômetro, Cards, Painéis, Registrar, Mais |
| Computador | 640 px ou mais, com mouse ou trackpad | Como hoje, sem mudança |

- O app do Windows abre com no mínimo 1024 px e fica como está.
- Um tablet com teclado e trackpad conta como computador.
- O celular deitado usa a navegação do tablet, com o trilho rolando.

### 4.2 Telas ajustadas

| Tela | No celular |
|---|---|
| Hoje (Briefing) | Uma coluna: Iniciar missão, avisos do Coruja, blocos de hoje, cards para revisar |
| Cronograma | Abre em **Dia**, com a semana no alto. Mudar um estudo de dia é por **Mover para**, sem arrastar |
| Registrar | Folha com Bateria de questões, Tempo de estudo e Placar de simulado |
| Cronômetro | Relógio grande; abre por Iniciar missão ou pelo tempo no alto |
| Bateria e Simulado | Uma coluna, botões de somar e tirar |
| Cards (Arena) | Card em tela cheia, quatro respostas embaixo; sem o quadro de atalhos |
| Painéis e Avaliações | Todas as abas; números primeiro, depois as matérias |
| Mais | Lista das outras telas |

No tablet deitado, o Cronograma mostra a semana como no computador. Em pé, abre em Dia. Os cartões ficam lado a lado onde couber.

Entram também, mesmo sem estar na prévia, porque são o caminho até essas telas: entrar com Google, aguardando liberação, escolha de concurso, primeiro uso, "Aberto em outro computador" e as janelas abertas por cima (bloco, dia, registro), que no celular ocupam a tela inteira.

### 4.3 As outras telas

Caderno de erros, Histórico, Conquistas, Perfil, Bizus, Edital, Concurso, Configurações, Ajuda, Atualizações e Administração abrem pelo Mais. **O mínimo para elas:** nada cortado nem inalcançável, mesmo que se precise rolar para o lado. O editor do Bizu não é ajustado.

### 4.4 Toque

- Alvos de pelo menos 44 px nas telas ajustadas.
- Nada depende de passar o mouse ou de arrastar. O que hoje só aparece na dica precisa de texto ou de um toque.
- Indicações de teclado (Enter, Ctrl 1) somem.
- As bordas do aparelho (entalhe e barra de gestos) são respeitadas.
- Os quatro temas, com contraste mínimo 4,5:1.

### 4.5 Uso entre aparelhos

- **Um aparelho por vez**, como hoje. Ao passar do computador para o celular, pode aparecer "Aberto em outro computador", com **Usar aqui**. O texto passa a dizer **aparelho**.
- Ao esconder o app (tela bloqueada, outra janela), ele envia o que falta, como a aba já faz hoje.
- O cronômetro conta pela hora do relógio, então a tela apagada não perde tempo. Ele fica no aparelho onde começou: não passa para outro.

### 4.6 Instalar

O cartão e o item de menu vêm da etapa 4. Aqui ganham os casos de celular:

| Aparelho | O que o cartão diz |
|---|---|
| Android, Chrome | Botão **Instalar app**, ou o caminho pelo menu |
| iPhone e iPad | **Compartilhar › Adicionar à Tela de Início** |

Sem isso, o texto da etapa 4 mandaria quem usa iPhone "abrir no Chrome ou no Edge". Entra também o ícone que o iPhone usa (`apple-touch-icon`).

No iPhone, o app instalado guarda os dados separados do Safari: a pessoa **entra de novo** dentro dele, e os registros descem da nuvem. O que foi feito no Safari precisa estar **Salvo** antes.

### 4.7 Publicar

O mesmo `pnpm publicar:web`, no mesmo endereço, só a pedido. A lista de novidades da web ganha a versão **1.1.0**. Sem loja e sem custo novo.

## 5. Restrições e riscos

- **Entrar com Google no iPhone** é o maior risco: o Safari pode bloquear a janela de login, que hoje carrega parte do código só no clique, e o comportamento dentro do app instalado nunca foi testado. É a primeira coisa a provar.
- O Safari pode apagar dados de um site sem uso. A nuvem devolve o que já subiu.
- Não há teste automático que substitua um aparelho de verdade.
- A etapa 4 precisa estar na `main` antes do código: as duas mexem na navegação.
- As telas são compartilhadas com o app do Windows, congelado: a fumaça dele continua rodando e sem falhas.

## 6. Como saber que está pronto

1. Teste da regra que escolhe o formato (seção 4.1), antes do código.
2. Fumaça da web com celular (390 × 844) e tablet (820 × 1180 e 1180 × 820) simulados, com toque: entrar, ver o dia, mover um estudo, registrar bateria, tempo e simulado, revisar um card, abrir os painéis. Sem rolagem para o lado nas telas ajustadas, alvos de 44 px e contraste nos quatro temas.
3. No computador (1280 × 800), as capturas continuam como antes.
4. À mão, em aparelhos de verdade: um Android e um iPhone ou iPad, com entrar, instalar, registrar, bloquear a tela com o cronômetro correndo e passar para o computador.

## 7. Ordem do trabalho

| Passo | Modelo e esforço |
|---|---|
| 1. Prova em aparelho de verdade: entrar e adicionar à tela inicial, no site que já está no ar | Sem código |
| 2. Regra do formato e navegação (barra, trilho, Mais, Registrar) | Sonnet, alto |
| 3. Hoje e Cronograma | Sonnet, alto |
| 4. Cronômetro, Bateria, Simulado e Cards | Sonnet, alto |
| 5. Painéis e Avaliações | Sonnet, alto |
| 6. Entrada, instalação no celular e o mínimo das outras telas | Sonnet, médio |
| 7. Fumaça, Ajuda, README, SPEC e novidades | Sonnet, médio |
| 8. Revisão final | Opus, alto |

No SPEC mudam: a seção 1, que hoje põe "app de celular" fora do escopo; uma seção nova em 4; e as seções 11 e 12.

## 8. Decisões que tomei e você pode mudar

- Os limites da seção 4.1.
- Cronograma no celular abre em Dia; **Mês** mostra pontos por dia e o toque abre o dia; **Semana** empilha os dias. Essas duas visões não estavam na prévia.
- **Prioridades** continua sendo a quarta opção do Cronograma, ao lado de Mês, Semana e Dia, e a **Bandeja** fica abaixo do calendário, também na visão Dia. (Corrigido ao escrever o plano: o texto antigo punha as prioridades abaixo do calendário.)
- O **botão voltar do Android** fecha o que está aberto por cima e, numa tela, volta para Hoje. Sem isso, ele fecharia o app instalado no meio de um registro.
- No celular, busca, tema e perfil saem do alto e vão para o Mais.
- O placar de simulado, que não estava na prévia, segue o desenho da bateria.
- Todas as abas dos Painéis são ajustadas, não só as três da prévia.

## 9. Falta saber

- **Quais aparelhos existem de verdade** (há iPhone ou iPad entre quem vai usar?). Sem um, o iPhone sai como "não testado".

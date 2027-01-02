# DelogoCon — Especificação v2

> O app se chamava **PF Mentor OS** até a versão 0.1.0 e **Mentor-IA Policial** nas versões 0.2.0 a 0.4.0; a partir da 0.5.0 é o **DelogoCon**. Onde o texto diz "PF Mentor", é este app. O identificador `br.pfmentor.os` e a pasta de dados `%APPDATA%\pf-mentor-os` continuam com o nome antigo.

> **Fonte única de verdade do projeto.** Substitui o PDF "PF Mentor OS — Especificação Técnica para Claude Code" (v1).
> Toda regra de negócio está na Seção 6 com fórmula e exemplo numérico. Cada exemplo tem um código `EX-xx`
> e **vira um teste automatizado** no `packages/core-engine`. Se o código e este documento divergirem, o documento manda
> até ser atualizado. Os códigos vão de EX-01 a EX-107; o EX-12 não existe (número pulado na primeira versão e mantido
> assim para não renomear testes), e EX-07b e EX-19b são variações do exemplo de mesmo número.

Data desta versão: 2026-12-14.

---

## 0. O que mudou em relação à v1

| # | v1 | v2 | Motivo |
|---|----|----|--------|
| 1 | "IA 100% via MCP no Claude Code (Haiku)" fazendo relatórios e alertas automáticos | IA **manual**: você abre o Claude Code numa pasta de mentoria e pede o relatório. Todos os alertas são calculados pelo app, sem IA | Um servidor MCP só funciona quando alguém está usando o Claude Code; o app não consegue chamar a IA sozinho |
| 2 | `better-sqlite3` acessado pelo app e pelo servidor MCP | SQLite pelo **`node:sqlite`** (embutido no Node/Electron), e o servidor MCP **fala com a API HTTP local do app**, nunca com o banco | Módulo nativo compilado para o Electron não carrega no Node comum; e o MCP gravando direto no banco ignoraria as regras |
| 3 | Regras "determinísticas" sem fórmula | Seção 6: fórmula, parâmetros e exemplos para cada regra | Sem fórmula, quem programa inventa a regra |
| 4 | 5 skills criadas antes da Fase 1, otimizadas para Haiku | Separação entre **skills de desenvolvimento** (no repositório, criadas quando a fase precisar) e **comandos de mentoria** (numa pasta própria, usados pelo Haiku) | São públicos diferentes: um modelo programa, o outro mentora |
| 5 | Escritório via WebSocket `ws://127.0.0.1:47822` | **Sem integração com o Escritório** (desativada em 2026-12-16; ver 9.6) | O Inspetor Coruja fica só dentro do app |
| 6 | Estudei como "registro principal" via extensão | **Só o PF Mentor** (cronômetro e registro rápido próprios). O Estudei deixa de ser usado; sem extensão nem integração (decisão de 2026-12-14) | O Estudei não exporta CSV; você não estuda pelo celular, então não há perda |
| 7 | Anki bidirecional | Anki **só exportação**, opcional, última fase | Dois agendadores no mesmo card geram conflito |
| 8 | `chokidar` vigiando o Drive continuamente | Varredura ao abrir o app, a cada 30 min e pelo botão "Reindexar" | Monitoramento em disco virtual do Google Drive é instável |
| 9 | GSAP + Motion | Só **Motion** | Duas bibliotecas de animação para o mesmo fim |
| 10 | "Edital: 120 itens" | 120 é o número de **questões** da prova. O edital é uma árvore de disciplinas e tópicos, versionada e editável | Confusão entre questões e tópicos |
| 11 | Haiku gerando flashcards jurídicos | Cards gerados pela IA nascem como **rascunho** com a fonte citada, e o comando de geração usa **Sonnet** | Erro de fundamento legal em card é caro |
| 12 | Sem testes, backup, empacotamento | Seções 11 e 12 | Lacunas de engenharia |
| 13 | Modo Simulado com cronômetro de 4h30, cartão-resposta e gabarito | **Lançamento do placar** do simulado por disciplina (C, E, B). O simulado é feito e corrigido no PDF, fora do app | Decisão de 2026-12-14: gabaritos não entram no sistema |
| 14 | Design definido só por texto | Cada fase começa com uma **prévia visual** das telas, nos temas claro e escuro, aprovada antes do código (12.2) | Decisão de 2026-12-14 |

---

## 1. Produto

App desktop (Windows) de uso pessoal que funciona como **mentor diário** para o concurso de **Agente da Polícia Federal (Cebraspe)**. Ele:

1. monta o **cronograma de estudo** (de 7 a 30 dias) a partir do edital, do seu nível em cada disciplina e das suas horas disponíveis;
2. registra **baterias de questões** e **simulados** com a nota líquida Cebraspe e as 6 causas de erro;
3. gera **reforços com prazo de validade** quando o desempenho fica abaixo da régua;
4. detecta **falso domínio**, ativa o **Modo Atraso** e impede estudar um tópico antes do pré-requisito (**trava didática**);
5. tem uma **Arena de flashcards** com FSRS;
6. indexa os materiais em `<pasta de materiais>` para busca e para a IA;
7. fala com você pelo personagem **Inspetor Coruja**: avaliação do cronograma, recados no Briefing e notificações;
8. permite pedir ao Claude Code (Haiku) os **5 relatórios** da mentoria.

**Versão web:** o mesmo app roda no Chrome e no Edge, com login, os dados guardados no navegador e na nuvem (6.27, 6.28) e, desde a etapa 4, instalável como programa (4.17) e, desde a etapa 5, ajustada ao celular e ao tablet (4.18). Desenhos em `docs/superpowers/specs/`, a partir de `2026-12-21-app-no-navegador-design.md`. **A web é o DelogoCon que evolui.**

**App do Windows: congelado na 0.11.0** (decisão de 2026-12-22). Ele continua funcionando, e só recebe **correção grave**: perda de dados, app que não abre ou falha de segurança. Ela sai de um ramo tirado de `v0.11.0`, para não levar junto o que foi feito só para a web. A pasta `apps/desktop` fica, porque as telas da web moram nela.
**Fora do escopo:** app em loja, integração com o Estudei, gabaritos e correção de simulados dentro do app, OCR de PDFs escaneados (por enquanto), redistribuição de material do Gran.

### 1.1 Glossário

| Termo | Significado |
|---|---|
| Bateria | Conjunto de questões resolvidas de uma vez, de uma disciplina (e opcionalmente de um tópico) |
| C, E, B, N | Certas, Erradas, Em branco, Total (N = C + E + B) |
| L | Nota líquida Cebraspe: L = C − E |
| AL | Aproveitamento líquido: AL = L / N, em % |
| Régua | AL mínimo esperado. Padrão 60% (configurável) |
| Bloco | Uma das 3 partes da prova (I, II, III), com nº de itens próprio |
| Bloco do planejamento | Tempo contínuo de uma matéria, de 1h a 3h, escolhido no planejamento (6.20); acima de 1h, teoria + questões do mesmo tópico |
| Peso (w) | Fração das questões da prova que pertence a uma disciplina (soma de todos os w = 1) |
| Nível (ℓ) | 1 = nunca vi · 2 = teoria incompleta · 3 = sem confiança · 4 = aparar arestas |
| Nível efetivo | Nível que o sistema usa. Começa igual ao declarado; pode ser rebaixado pelo Detector de Falso Domínio |
| Atividade | Card do núcleo do edital (60 min, ou parte de um bloco do planejamento: 6.20) (Teoria, Revisão, Mapeamento, Lei Seca, Questões, Teste) |
| Reforço | Tarefa curta (15–30 min) com prazo, criada por desempenho abaixo da régua |
| Aprofundamento | Tarefa opcional de 30 min, usada para preencher sobras |
| Dia de estudo | Data no fuso `America/Sao_Paulo` |
| Cronograma | Período de 7 a 30 dias corridos, a partir do dia em que é criado, com os cards de cada dia; antes era a "meta da semana" (6.4, 6.16) |
| Trecho | Pedaço de até 7 dias do cronograma, a unidade em que o motor gera os cards (6.4) |
| Semana | De domingo a sábado, em todo o app (o dia da semana continua gravado de 0 = segunda a 6 = domingo) |

---

## 2. Arquitetura

```
┌─────────────────────── DelogoCon (Electron) ────────────────────┐
│ Renderer (React)  ⇄ IPC (contextBridge) ⇄  Main process                  │
│                                            ├─ core-engine (regras, TS)   │
│                                            ├─ database (node:sqlite+FTS5)│
│                                            ├─ indexador do Drive         │
│                                            ├─ API HTTP 127.0.0.1:47821   │◄── pf-mentor-mcp (stdio) ◄── Claude Code (Haiku)
│                                            └─ backup diário              │
└──────────────────────────────────────────────────────────────────────────┘
```

| Camada | Tecnologia | Responsabilidade |
|---|---|---|
| App desktop | Electron (versão estável atual) + electron-vite + React 19 + TypeScript | Interface, IPC seguro, notificações nativas, bandeja |
| Regras | `packages/core-engine` (TypeScript puro, **sem I/O**) | Todas as fórmulas da Seção 6. 100% coberto por testes |
| Banco | SQLite via `node:sqlite` + FTS5 | Dados do app e índice de materiais. Um arquivo por perfil em `%APPDATA%\pf-mentor-os\perfis\<id>\pf-mentor.db`, modo WAL |
| Acesso a dados | Drizzle ORM 0.45 pelo driver `drizzle-orm/sqlite-proxy` executando no `node:sqlite` (decidido na Fase 0; ver `docs/decisoes.md`) | Esquema, migrações (`drizzle-kit generate`), consultas |
| Indexador | `unpdf` para PDF, `mammoth` para `.docx` (validados na Fase 0 com os 258 arquivos reais) | Extrai texto por página e grava no FTS5 |
| API local | `node:http` em `127.0.0.1:47821` | Único caminho de escrita para o servidor MCP |
| IA | `pf-mentor-mcp` (stdio) + Claude Code, usado manualmente na pasta de mentoria | Relatórios, Bizus, rascunhos de flashcards |

**Segundo caminho: o navegador** (com login, 6.27). `apps/web` (Vite + React) roda os mesmos canais de `packages/servicos` num Web Worker, sobre o SQLite WASM (`@sqlite.org/sqlite-wasm`). O banco fica na memória e a cópia inteira vai para o IndexedDB antes de cada resposta à tela; só uma aba grava por vez (Web Locks). Não há pasta, Materiais, backup em pasta nem atualização automática: a tela lê `window.pf.recursos` e esconde o que falta. No lugar de Materiais, o menu e o Ctrl 6 abrem a lista de **Bizus** (4.9). Para instalar (4.17), há o manifesto e os ícones em `apps/web/public`, `instalacao.ts` (o convite do navegador e a situação, lidos por `window.pf`) e `barra-da-janela.ts` (a cor da barra da janela). Não há service worker: abrir sem internet fica fora.

**Por que `node:sqlite`:** é o mesmo que o Escritório de Agentes já usa (em `financas.js`); não precisa recompilar módulo nativo para o Electron.

### 2.1 Pastas e arquivos do usuário

| O quê | Onde (padrão; tudo configurável em Configurações) |
|---|---|
| Banco (um por perfil) | `%APPDATA%\pf-mentor-os\perfis\<id>\pf-mentor.db` |
| Lista de perfis (último usado e criados) | `%APPDATA%\pf-mentor-os\perfis.json` |
| Token da API local | `%APPDATA%\pf-mentor-os\api-token` (gerado no primeiro uso, 32 bytes hex) |
| Logs | `%APPDATA%\pf-mentor-os\logs\` (rotação de 7 dias) |
| Materiais | `<pasta de materiais>` |
| Backups | `<pasta de backup>\` (fora da pasta de materiais) |
| PDFs exportados (Bizu e Caderno de erros, 4.8 e 4.13) | Sem padrão: escolhida na primeira exportação (`settings.pastaExportacao`, por perfil) |
| Pasta de mentoria (Claude Code) | `C:\Users\<você>\PF Mentoria\` (instalada pelo app; Seção 9.3) |

Nenhum caminho é fixo no código: todos vêm da tabela `settings`.

---

## 3. Estrutura do repositório

Raiz do repositório: `<raiz do repositório>\`.

```
PF Mentor/
├── SPEC.md                         # este documento
├── CLAUDE.md                       # regras para o Claude Code que PROGRAMA o app (Seção 10)
├── .claude/skills/                 # skills de desenvolvimento, criadas quando a fase precisar
├── docs/
│   ├── v1/                         # PDF original (histórico)
│   └── design/referencias/         # prints dos templates Tallo/Tendra e afins
├── apps/
│   ├── desktop/                    # Electron: main, preload, renderer, api-local, indexador
│   └── web/                        # o mesmo app no navegador: Worker, ponte, IndexedDB, impressão
├── packages/
│   ├── core-engine/                # regras puras + testes (EX-xx)
│   ├── database/                   # esquema, migrações, repositórios, seed (node:sqlite e SQLite WASM)
│   ├── servicos/                   # canais, tratadores e motor comuns ao Windows e à web
│   └── mcp-server/                 # pf-mentor-mcp (stdio) → API HTTP local
├── mentoria-template/              # CLAUDE.md da mentoria, comandos e .mcp.json (Seção 9.3)
└── data/
    └── perfis/<id>/                # um por concurso: perfil.json, brasao.png e edital.json (Seção 5)
```

Gerenciador: **pnpm workspaces**. Node LTS atual. Testes: **Vitest**.

---

## 4. Funcionalidades por módulo

### 4.1 Onboarding
- Qual concurso (o perfil, `docs/plano-perfis.md`), com o aviso de que o app é independente. Os itens abaixo valem para cada perfil.
- Na web, abaixo dos quatro concursos do app, a opção **Outro concurso** sobe o PDF de um edital (6.34). Os quatro continuam os principais.
- Nível declarado (1–4) por disciplina.
- Minutos disponíveis por dia da semana (a tela mostra de domingo a sábado; a gravação continua de 0 = segunda a 6 = domingo, sem migração). As horas semanais **são a soma** desses minutos.
- Pasta de materiais e pasta de backup. (Na web não há pastas: o começo do uso tem três etapas, sem esta.)
- Régua (padrão 60%).

### 4.2 Briefing Matinal (tela inicial)
Mostra só três coisas, todas calculadas sem IA (regra em 6.11):
1. até 3 blocos obrigatórios de hoje;
2. quantos flashcards vencem hoje na Arena;
3. reforços que expiram em menos de 48 h.

Botão **Iniciar Missão** abre o cronômetro em modo foco no primeiro bloco.
- **Com horários fixos** (6.31, só na web): o quadro lista todos os blocos de hoje em ordem de hora, e não só três, cada um com o seu horário. Acima da lista, uma linha diz o que importa agora ("Agora: Português, até 20:00" ou "Próximo: Informática às 19:00, em 25 min"), com o botão **Iniciar**, **Adiantar** ou **Fazer agora**. O bloco que passou da hora diz "era às 06:00"; o feito mostra a hora em que foi estudado.
- **Revisões de hoje** (6.4): quadro próprio abaixo de Blocos de hoje, só quando há revisão marcada para hoje ou atrasada. As atrasadas vêm primeiro, depois as de hoje e as feitas hoje, com o total em minutos; clicar abre o painel. O subtítulo mostra "4h15 + 35 min de revisões". Divisas, blocos obrigatórios e a fala do Coruja contam só os blocos.

### 4.3 Cronômetro e registro de bateria
- Cronômetro de foco (inicia a partir de um bloco da meta ou avulso).
- **Modos (só na web; regras no 6.30):** **Livre** (padrão: conta para cima, com alvo de 5 a 240 min, que pode ficar vazio), **Regressivo** (5 a 240 min, para no zero) e **Pomodoro** (estudo de 5 a 120 e descanso de 1 a 60; padrões 25 e 5). O modo se escolhe antes de iniciar e só muda ao zerar ou concluir. Aberto por um card, o tempo do Livre e do Regressivo é o que falta dele; no Pomodoro a legenda mostra quanto do bloco já foi.
- **Mostradores:** Círculo (padrão), Ponteiros, Digital, Placas, **Animação** (6.44) e **Bits** (6.47). São desenhos do mesmo número: trocar não pausa nem zera. Modo, mostrador, tempos e som ficam neste aparelho, iguais para todos os concursos.
- **Tela cheia** (botão ou **F**): o relógio, a matéria, o tipo e um botão. Sai com Esc, com o × (some depois de 3 s com o tempo correndo) ou com o voltar do aparelho. O Espaço faz o do botão, menos concluir. O app pede para a tela não apagar enquanto o tempo corre.
- **Sinal de fim:** som curto (caixa **Som ao terminar**, ligada) e aviso quando acaba o regressivo, o estudo ou o descanso. Aba escondida pode atrasar o som em até um minuto; com o celular bloqueado ele pode não tocar. Quem reabre depois não ouve som atrasado.
- **Cartão flutuante:** fora da tela do cronômetro, mostra o modo, o mesmo número do mostrador e a barra, no estudo, no descanso e nos fins. O tempo no alto da tela segue a mesma conta.
- Ao fechar uma bateria: disciplina, tópico (opcional), C, E, B, "revisei antes?" (sim/não), "quando vi o gabarito?" (após cada questão / ao final / não consultei) e **classificação das E erradas** nas 6 causas: Desconhecimento, Esquecimento, Confusão Conceitual, Interpretação, Falta de Atenção, Falta de Tempo. Validação: a soma das causas = E.
- Meta de usabilidade: registrar uma bateria em até 15 segundos (atalhos de teclado, último tópico pré-selecionado).
- Mostra na hora a Calculadora Cebraspe (6.1).
- **Teoria + questões** (6.42, só na web): além dos tipos abaixo, o cronômetro, o lançamento manual, a tela de bateria e o painel do bloco deixam estudar as duas coisas e lançar uma vez só. Os tipos aparecem em grade, com ícone.
- **Tipo de estudo:** o cronômetro pede o tipo (Questões, Teoria, Mapeamento, Lei Seca, Revisão, Teste, Estudo livre ou Reforço; padrão Questões). Questões e Teste marcam "Ao concluir, abrir o registro de bateria"; a pessoa pode mudar a caixa, e o tipo escolhido é o gravado. Aberto a partir de um card, o cronômetro vem com o tipo do card. O lançamento manual oferece os mesmos, menos Questões (padrão Teoria). **Reforço** lista os reforços abertos da matéria e abate o escolhido (6.15); sem reforço aberto, fica desligado.
- **Cor do tipo:** o tipo gravado também dá a cor da entrada no calendário (4.4, Seção 8). O lançamento manual entra no tempo do dia e do cronograma, na data em que aconteceu.
- **Páginas e observação** (6.39, só na web): a janela **Estudo gravado**, o registro manual e a bateria aceitam a anotação. O cronômetro não mostra "Da última vez".
- **Palavra do Coruja:** cartão abaixo de "Sessão de hoje" com uma frase ou um versículo (Bíblia Livre, com a referência; crédito na Ajuda). É uma só o dia inteiro e muda no dia seguinte (fuso de `America/Sao_Paulo`): reabrir a tela ou registrar estudo não troca. Em Configurações › Aparência dá para desligar os versículos.
- **Marcar revisões** (6.4): a bateria, o estudo manual e o registro no painel do bloco têm a peça "Revisar este assunto?"; o cronômetro grava sem formulário e, depois, abre uma janela com a mesma peça e **Agora não**. Destino Bateria não abre a janela: a peça está na própria bateria.

- **Baixa automática** (6.38): o estudo concluído aqui, no lançamento manual ou numa bateria dá baixa no bloco previsto da matéria. O cronômetro aberto por um bloco guarda qual foi (`blocoId`) enquanto a matéria for a mesma.
- **Estudo misto** (6.42): uma baixa para cada parte (questões antes), um aviso só; o painel dos blocos de Teoria e de Questões tem **Fiz teoria e questões**.

- **Concluir** é o mesmo no Cronômetro, na tela cheia e no Mural. Numa revisão marcada, conclui a revisão. Bloco que termina em bateria leva o placar anotado no card (6.43).

### 4.4 Cronograma de estudo e calendário
**Editar o cronograma** (6.16 e 6.17): **Adicionar estudo** no alto; no Ciclo, **Editar volta** ao lado de Ajustar ciclo; no painel do bloco, Editar (com a matéria), Excluir e a estrela de favorito em linha e, no Ciclo, Antes e Depois. O bloco da pessoa leva o selo **Seu**. O que já tem estudo e ainda falta mostra "30 de 60 min" e uma barra.

Prévia aprovada em `docs/design/previas/cronograma`. O que era a "meta da semana" é o **Cronograma de estudo** (menu, título e textos), com duração de **7 a 30 dias** (padrão 7), definida no passo **Período** do assistente de planejamento e mudada depois pelo botão **Duração** (6.16). Os dias depois do fim aparecem vazios, com "o próximo é montado em DD/MM".
- **Três visões:** **Mês**, **Semana** e **Dia**, com Anterior, Próximo e Hoje, mais o **Mural** (6.43, só na web) e a lista por **Prioridades**. A visão escolhida é lembrada por concurso (`localStorage`). A semana vai de domingo a sábado. O Mês mostra os dias com as entradas coloridas por tipo, a matéria abreviada e, no que não couber, "+N"; os dias do cronograma atual têm uma barra que marca o período, e hoje tem borda. A Semana é a grade de 7 colunas; o Dia é a lista na ordem, com matéria, assunto, tipo, previsto, feito e placar.
- **Com horários fixos** (6.31): a Semana mostra a hora em cada bloco, em lista; o Dia vira linha do tempo, com as horas à esquerda, os intervalos livres e a marca de agora; o Mês não mostra hora, por falta de espaço, mas ela aparece na dica do bloco. O painel do bloco tem a hora e **Trocar de horário**.
- **Google Agenda** (6.32), só na web: uma faixa no alto avisa quando a agenda está atrasada, incompleta ou perto do fim do que foi enviado, com o botão que resolve. Em dia ou desligada, não aparece nada.
- **Histórico:** o passado nunca some; vai até o primeiro dia estudado (o mês anterior aparece no Mês). Fica levemente esmaecido, com ✓ no que foi feito, e o clique abre o que foi estudado, inclusive lançamento manual, cronômetro avulso, bateria e simulado fora do programado. Programado e não feito aparece como **não cumprido** (borda tracejada âmbar e texto, nunca vermelho). O esmaecido é feito por cor, com contraste mínimo de 4,5:1.
- **Arrastar** (o do próprio navegador, com mouse; no Mural, o código de 6.43) só de hoje até o fim do cronograma, entre dias e a bandeja lateral, com a trava didática (6.5) valendo no período inteiro. O painel do bloco também move por um campo de data ("Mover para"). Matéria no mesmo dia fica em sequência (6.4).
- **Cores por tipo** (Seção 8): Teoria, Questões, Mapeamento, Lei Seca, Revisão, Teste, Estudo livre, Aprofundamento, Simulado, Arena e **Reforço, o único vermelho**; o nome do tipo vem sempre junto e há legenda. A cor não muda com o destaque escolhido.
- **Páginas e observação** (6.39, só na web): o painel do bloco mostra "Da última vez", aceita a anotação ao registrar e mostra a de cada sessão já registrada.
- **Detalhes do cronograma** (6.41, só na web): o botão no alto abre uma janela só de consulta com o modelo, o tempo estudado, a proporção de cada matéria e como foi montado. A linha sob o título diz também **por dia**.
- **Encerrar e começar outro** vale na hora; o encerrado só é avaliado se durou 7 dias ou mais (6.19).
- Modo Atraso (6.6) ativado automaticamente.
- **Revisões marcadas** (6.4): aparecem no calendário na cor de Revisão, e o dia mostra "+ 40 min de revisões". Arrastar uma delas aceita hoje e qualquer dia futuro, e a navegação vai até a última marcada. O painel tem os minutos, "Revisar de novo?", "Concluir revisão", "Mover para" (até um ano) e "Excluir revisão"; não tem tipo, tópico, "Parei no meio" nem bandeja.

### 4.5 Reforços
Criados pela regra 6.2, com contagem regressiva, alerta carmesim abaixo de 24 h e infração ao expirar.

### 4.6 Arena de flashcards
Regra 6.9. Revisão diária de 10–15 min, modo Certo/Errado Cebraspe, virada 3D (Motion). Fila "Rascunhos" para validar os cards criados pela IA. Na web, três abas (**Revisão do dia · Cards · Estatística**) e o baralho do Anki da própria pessoa (6.36).

### 4.7 Lançamento de simulado
Você faz e corrige o simulado no PDF, fora do app. Depois lança no PF Mentor só o **placar por disciplina**: uma linha por disciplina com C, E e B (umas 10 linhas), mais título, data e, se quiser, o arquivo do simulado e as causas dos erros. O app mostra na hora a nota líquida por bloco e no total. Sem gabarito e sem cartão-resposta. Regra 6.8.

Num concurso da pessoa cujo edital não informa o total da prova (6.34), o lançamento fica fechado e a tela diz por quê; os já lançados continuam na lista.

### 4.8 Bizu e rastreamento do edital
- **Um Bizu por assunto (tópico), com quantas páginas o usuário criar.** Cada página tem título e cresce com o texto, sem limite. É o mesmo Bizu no Edital, na Semana e no painel do bloco. Abrir um assunto sem Bizu não cria nada; excluir a última página apaga o Bizu.
- Página sem título aparece como "Página N", pela posição.
- Conteúdo: texto, título, subtítulo e listas; negrito, itálico, sublinhado; parágrafo e título à esquerda (padrão), centralizado ou justificado (Ctrl+Shift+L, E e J), valendo também no PDF; 4 fontes; tamanho de 12 a 32; 4 cores de texto (padrão, vermelho, azul, verde); 5 de marca-texto. Cor e fonte são guardadas por nome, e cada tema decide o tom. O que o editor não conhece é retirado ao salvar, sem perder o texto.
- Última edição: muda ao salvar, criar, duplicar, excluir ou reordenar páginas.
- **Assunto com Bizu ou com erro anotado não é apagado** quando sai do edital.
- Os Bizus em Markdown (até a 0.5.0) viram a página 1.
- **Janela do editor:** aberta pela lâmpada no Edital, na Semana e no painel do bloco (o painel mostra uma prévia da primeira página com texto). Páginas na lateral: criar, renomear, mover, duplicar e excluir com confirmação.
- **Salvamento automático:** cerca de 1 s depois da última tecla, e ao trocar de página, fechar a janela ou sair do app. Se falhar, o erro aparece, o texto fica na tela e há "Tentar de novo".
- **Bloco sem assunto:** a lâmpada pede o assunto da matéria. O texto antigo daquele bloco, se houver, vira uma página do assunto escolhido.
- Com a janela aberta, os atalhos globais ficam desligados (Ctrl+B é negrito).
- **Materiais › Bizus:** lista com matéria, assunto, títulos das páginas, número de páginas e última edição ("hoje, 14:32", "ontem, 21:10" ou a data), do mais recente ao mais antigo. Filtros por matéria e assunto (o assunto libera depois da matéria), busca no texto, sem acento nem maiúscula, e "Novo Bizu".
- **Tela cheia** (só na web): a folha cobre o app, com cabeçalho fino, páginas recolhidas em "Página 2 de 5" e, no toque, a largura toda. Entrar e sair não recria o editor. Esc ou o voltar do aparelho sai da tela cheia, e só o seguinte fecha o Bizu. A escolha é lembrada no aparelho.
- **Tempo do cronômetro** no cabeçalho do Bizu, com pausar e retomar, na janela e na tela cheia, sem mexer no texto (EX-366, em 6.43).
- **PDF do Bizu:** botão na janela do editor e em cada linha de Materiais › Bizus. Escolhem-se as páginas e se cada uma começa em folha nova. A4, sempre claro, com logo, concurso, matéria, assunto e última edição no alto e "N de M" no rodapé. O título padrão "Página N" não sai no papel.
- **Na web** o PDF sai pela impressão do navegador ("Salvar como PDF"), sem pasta de destino. **Destino:** `<pasta dos PDFs>/<sigla - cargo>/Bizus/<matéria>/<assunto>.pdf`. A pasta é escolhida pelo usuário (`settings.pastaExportacao`, por perfil) e não é criada pelo app: se estiver indisponível, ele avisa. Exportar de novo escreve por cima.
- Árvore do edital com % concluído por tópico e disciplina (6.10). As matérias extras (6.33) aparecem numa seção própria, abaixo das do edital, com assuntos, progresso e exclusão; não entram no % do edital.
- No concurso que a pessoa criou (6.34), a tela traz **Corrigir edital** e **Excluir concurso**, avisa que a lista veio de um edital enviado por ela e mostra "o plano usa N" onde o edital não informa as questões.

### 4.9 Painéis
Desempenho (AL por disciplina e bloco ao longo do tempo, por semana fechada de domingo a sábado), Padrão de Erros (6 causas × disciplina), Benchmark PF (nota projetada × nota de corte de referência, 6.12), Jornada (heatmap anual, 6.13), Favoritas (blocos/cards marcados, com etiquetas, para revisão de véspera). Gráficos com Apache ECharts.

A aba Jornada tem o quadro **Tempo por tipo de estudo**: horas e % por tipo, no cronograma atual, no mês ou desde o começo. Simulado e Arena têm linha própria, e o que não tem tipo aparece como "Sem tipo".

As matérias extras (6.33) ficam num grupo próprio, abaixo dos blocos, e não entram no gráfico por bloco nem no Benchmark.

No gráfico semanal, cada bloco tem traço próprio além da cor (I cheio, II tracejado, III pontilhado), em todos os concursos: duas das cores ficam iguais no tema amarelo.

### 4.10 Avaliação do cronograma
Antes quinzenal; regra em 6.19. O Briefing avisa até a avaliação ser lida e mostra o andamento dos compromissos; **Painéis › Avaliações** guarda o histórico com o tom de cada uma; o `Ctrl+K` abre a mais recente.

### 4.11 Relatórios de IA
Os 5 relatórios (Seção 9.4), gerados no Claude Code e gravados no app pela ferramenta `save_report`. O app lista e exibe; não gera.

---

### 4.12 Concurso
Página **Concurso** (`docs/plano-perfis.md`, Etapa 4; regra 6.22). Resume o concurso do perfil aberto: cargo, banca e forma de correção, itens e duração da prova, matérias com o peso de cada uma por bloco, o que mais cai em cada matéria (pelo dossiê importado, 6.26) e, quando o perfil as tem, etapas, datas e observações do edital, cada uma com a fonte (documento e página). Perfil sem edital mostra só o que o `perfil.json` tem e diz que o edital ainda não entrou; nada é inventado. Sem dossiê, o cartão "O que mais cai" diz que todos os tópicos contam como incidência média. No Windows, é ali que se importa, troca e retira o dossiê; a janela mostra o que muda antes de gravar. Prévias: `docs/design/previas/perfis/p3-concurso.html` e `docs/design/previas/dossie/`.

---

### 4.13 Caderno de erros
Página própria (Ctrl E). Cada erro guarda matéria, tópico do edital (opcional), motivo (não sabia, confundi, li errado, falta de tempo, chute), enunciado ou resumo, resposta certa e anotação (opcionais). Filtros por matéria, tópico (depois da matéria), motivo e ordem; contadores por motivo. Tabela `caderno_erros`, no banco de cada perfil. Não confundir com os Cadernos de Erros em `.docx` de Materiais (6.14). Prévia: `docs/design/previas/caderno-cronometro`.

**PDF:** botão "Exportar PDF" na página. Escolhe-se uma matéria (separada por assunto, na ordem do edital, com os erros sem assunto no fim) ou um assunto dela; o filtro de motivo não vale para o PDF. Cada erro traz motivo, dia, enunciado, resposta certa e anotação, o mais recente primeiro, e não é cortado entre duas folhas quando cabe numa. Cabeçalho e destino como no PDF do Bizu (4.8), em `<pasta dos PDFs>/<sigla - cargo>/Caderno de erros/<matéria>.pdf` ou `<matéria> - <assunto>.pdf`.

### 4.14 Mentor Coruja: três níveis
Prévia aprovada em `docs/design/previas/mentoria`. O Inspetor Coruja tem corpo e expressão (neutro, satisfeito, cobrando, bravo) e aparece sempre que fala: recado do Briefing, resultado da bateria, avaliação do cronograma, desafios e conquistas. A espécie muda com o nível: **Fácil** = suindara, **Médio** = coruja-gavião, **Difícil** = corujão-orelhudo. O nível é da pessoa (vale em todos os concursos), fica em Configurações, começa no Médio, e quem troca diz quando: agora ou quando o planejamento atual terminar (6.23).

### 4.15 Conquistas, desafios e perfil
Na web, os colegas veem uma cópia pequena do perfil de quem aparece em Colegas (6.37). Menu **Conquistas**, com as abas Insígnias (graduação, escada, trilhas com 5 níveis) e Desafios (os em andamento, os lendários do ano e os brevês ganhos; subtítulo "Até dois por semana, e os lendários de data marcada"). **Perfil** no topo à direita: nome, avatar (dez bichos ou uma foto, guardada só neste computador; na web, com os registros, na nuvem), números gerais, insígnias e brevês. O símbolo da graduação fica também na barra do topo do computador, ao lado do avatar. Tudo soma os estudos de todos os concursos. Sem ranking nem outros participantes. A conquista nova abre uma janela no centro; se quatro ou mais saírem de uma vez (primeira abertura com histórico), uma janela só resume todas, com o símbolo da graduação.

**A arte** (prévia em `docs/design/previas/medalhas/`; toda desenhada para o app, sem copiar insígnia oficial):
- **Insígnias são medalhas.** Cada trilha tem a sua fita e o seu ícone; o nível muda o metal (ferro, aço, bronze, prata, ouro), o numeral e os passadores da fita.
- **Desafios são brevês emborrachados.** O tipo define a cor e o ícone; a faixa traz a meta; as estrelas, a dificuldade (6.25). Os **lendários** têm arte própria: escudo, asas, ouro e o ano, sem estrelas de nível. Prévia em `docs/design/previas/desafios-novos/`.
- **Graduações têm símbolo na luva de ombro:** uma divisa (Novato), duas (Vigia), três e o arco (Sentinela), losango (Batedor), uma estrela (Rastreador), três estrelas (Veterano), sol com escudo e três estrelas em ouro (Guardião).
- **O que falta ganhar** aparece apagado, em cinza.
- **Bichos do avatar:** pastor-alemão, onça-pintada, lobo-guará, harpia, capivara, vira-lata caramelo, mico-leão-dourado, tucano-toco, jacaré-do-pantanal e bicho-preguiça.

### 4.16 Administração (só na web)
Menu **Administração**, só para quem administra (`window.pf.recursos.administracao`), carregado quando é aberto. Prévia: `docs/design/previas/acesso/`.

- **Pessoas:** quem aguarda, quem está liberado e quem está bloqueado, com nome, e-mail e data, e o apelido de quem aparece em Colegas (6.37), sem conversa nenhuma. **Liberar**, **Bloquear** e **Remover**; as duas últimas pedem confirmação. Bloquear impede a volta; remover apaga o cadastro, e a pessoa pode pedir de novo. Nenhuma das duas apaga os registros da pessoa, nem no navegador dela nem na nuvem: liberada de novo, eles voltam (6.28). Só a própria pessoa pode apagar os registros (6.29). Acima de 10 liberadas, aviso (não trava). O administrador não aparece na lista.
- **Dossiês:** um por concurso. Baixar a lista de tópicos, escolher o arquivo preenchido, conferir as mudanças (6.26), publicar e retirar do ar (com confirmação). Nada é gravado sem confirmação; publicar de novo substitui.
- Gravação que falha nunca é mostrada como feita: recusa do servidor diz que nada mudou; sem resposta, diz que não se sabe se foi salvo.

### 4.17 Instalar (só na web)
O Chrome e o Edge instalam o app da web como programa: janela própria e ícone no menu Iniciar. É o mesmo site, com a mesma conta e os mesmos registros. Prévia: `docs/design/previas/instalar/`. No Windows (Electron) nada disso aparece.

| Situação | Como o app sabe | Menu | Cartão **Instalar no computador**, em Configurações |
|---|---|---|---|
| Oferecida | O navegador mandou o convite | **Instalar app** | Explica o que muda e traz o botão **Instalar app** |
| Sem convite, Chrome ou Edge | Nenhum convite até agora | — | O caminho pelo menu do navegador, e "se já instalou, abra pelo menu Iniciar" |
| Outro navegador | Nome do navegador | — | "Para instalar, abra este endereço no Chrome ou no Edge" |
| Acabou de instalar, e a aba continua | O navegador avisa que instalou | — | "Instalado. Abra pelo menu Iniciar ou pela área de trabalho" |
| Na janela instalada | A página está em janela própria | — | "Você está no app instalado", e como desinstalar |
| Android, com convite | O navegador mandou o convite | **Instalar app**, no Mais | O botão **Instalar app** |
| Android, sem convite | O navegador se apresenta como Android | — | O caminho pelo menu do navegador: **Instalar app** ou **Adicionar à tela inicial** |
| iPhone e iPad | O navegador se apresenta como iPhone ou iPad; o iPad que se diz Mac é reconhecido pelo toque | — | **Compartilhar** › **Adicionar à Tela de Início**, e entrar de novo no app instalado, depois do **Salvo** |

- No celular e no tablet o cartão se chama **Instalar no aparelho** e fala em ícone na tela inicial. O iPhone usa o ícone próprio (`apple-touch-icon`).

- O item do menu fica acima de **Atualizações**; com a barra recolhida, só o ícone. Cada convite serve uma vez; quem cancela não vê aviso, e o item volta quando o navegador oferecer de novo.
- A aba e a janela instalada são o mesmo navegador: só uma grava por vez ("**O DelogoCon já está aberto em outra aba ou janela**"). Instalar no Chrome e no Edge conta como dois aparelhos.
- A barra da janela tem a cor da barra do app, no tema e na cor escolhidos.
- Numa aba, Ctrl 1 a Ctrl 7 são do navegador; na janela instalada abrem as telas.
- Para abrir ainda precisa de internet. Desinstala-se pelas Configurações do Windows, em Aplicativos, caminho que vale para o Chrome e para o Edge. Antes de desinstalar, esperar o **Salvo**: apagando também os dados do site, o que não subiu se perde.

### 4.18 Celular e tablet (só na web)
O mesmo site, no celular e no tablet, com a mesma conta e os mesmos registros. Desenho: `docs/superpowers/specs/2026-12-22-web-etapa-5-celular-design.md`; plano: `docs/superpowers/plans/2026-12-22-web-etapa-5-celular.md`; prévia: `docs/design/previas/celular/`. No Windows (Electron) e no computador nada muda.

| Formato | Quando | Navegação |
|---|---|---|
| Celular | Largura menor que 640 px | Barra embaixo: Hoje, Cronograma, **Registrar**, Painéis, Mais |
| Tablet | 640 px ou mais, com o toque como ponteiro principal | Trilho do lado: Hoje, Cronograma, Cronômetro, Cards, Painéis, Registrar, Mais |
| Computador | O resto | Como antes |

- A página decide o formato e o escreve em `<html data-formato>`; as telas mudam só por `celular:`, `toque:` ou `useFormato()`. Nenhuma lê a largura por conta própria nem pergunta se é web.
- Um tablet com teclado e trackpad conta como computador. O celular deitado usa a navegação do tablet.

**Telas ajustadas**
- **Hoje:** uma coluna.
- **Planejamento (6.16, 6.17):** no passo Resumo e em **Ajustar a volta**, cada matéria ocupa duas linhas (o nome em cima; o campo com − e + e as outras medidas embaixo).
- **Cronograma:** na primeira vez abre em **Dia** no celular e no tablet em pé, e em **Semana** no tablet deitado; a visão escolhida é lembrada. No celular, a semana fica no alto da visão Dia, o Mês mostra pontos por dia e a Semana empilha os dias. Mudar um estudo de dia é por **Mover para**, sem arrastar.
- **Registrar:** folha com Bateria de questões, Tempo de estudo e Placar de simulado.
- **Cronômetro, Bateria, Simulado, Cards, Painéis e Avaliações:** disposição de toque. O que no computador só aparecia ao passar o mouse vira toque (os números do Padrão de erros e as semanas da Jornada).
- **Janelas** (bloco, dia, registro) ocupam a tela inteira no celular.
- **Entrada** (login, aguardando liberação, escolha de concurso, primeiro uso, "Aberto em outro aparelho"): ajustada.
- **As outras telas** abrem pelo **Mais**, inteiras; o que é largo rola para o lado dentro do próprio quadro. O editor do Bizu não é ajustado (no celular, as páginas ficam acima do texto, para dar para ler), e a lista diz "Para editar, prefira o computador."

**Toque**
- Alvos de 44 px ou mais nas telas ajustadas (na Jornada, cada semana tem 44 px de altura e a largura que couber).
- A página não rola para o lado, de 360 px de largura para cima; nada depende de passar o mouse ou de arrastar; as indicações de teclado somem.
- As bordas do aparelho (entalhe e barra de gestos) são respeitadas, e o texto dos campos tem 16 px, para o iPhone não dar zoom.
- O **voltar** do aparelho fecha o que está aberto por cima; numa tela, volta para Hoje. Se a janela não puder fechar (o Bizu com texto por gravar), ela continua aberta e o voltar seguinte ainda é dela. No computador o histórico não é mexido.

**Tela cheia do cronômetro (4.3):** em pé, Digital e Placas empilham minutos sobre segundos; deitado, ficam lado a lado. Não rola, o botão tem 44 px ou mais e o voltar do aparelho fecha só ela. O Safari do iPhone não deixa o site ocupar a tela inteira: lá o relógio cobre o app (falta conferir num iPhone).

**Entre aparelhos:** um por vez (6.28). Ao esconder o app, ele envia o que falta. O cronômetro conta pela hora do relógio, então a tela apagada não perde tempo; ele fica no aparelho onde começou.

**Instalar:** 4.17.

**Provado num Android de verdade** (2026-12-22, no site publicado): entrar com Google, instalar e entrar no app instalado, registrar até aparecer **Salvo** e bloquear a tela com o cronômetro correndo. **Falta provar** o mesmo num iPhone ou iPad. Os testes automáticos só simulam o toque no Chrome e no Edge do computador.

---
- **Mural e Bizu** (6.43 e 4.8): no tablet o card se arrasta com toque longo; no celular o Mural é em abas e sem arrastar. A tela cheia do Bizu esconde as barras do aparelho quando o navegador deixa; no iPhone, a folha cobre o app do mesmo jeito.


## 5. Edital (`data/perfis/<id>/edital.json`)

Cada concurso é um **perfil** (`docs/plano-perfis.md`), com pasta de dados própria. Um perfil sem `edital.json` não aparece para escolha. Os quatro perfis têm edital (`pf-agente`, `prf`, `pcpr-delegado` e `pmpr-cadete`; fontes em `docs/decisoes.md`); o que segue usa o do PF como exemplo. Ao lado do edital pode haver um `concurso.json` com `etapas`, `datas` e `observacoes` (cada entrada com `fonte`: documento e página), que alimenta a página Concurso (4.12, 6.22); o `perfil.json` aceita `titulo` para o nome do concurso na página.

O edital é **dado, não código**: ao sair um novo edital, edita-se o JSON e cria-se uma nova versão. O seed da Fase 1 é feito a partir do PDF do edital que estiver na pasta de materiais, transcrito e **revisado por você**. O Claude Code não deve inventar tópicos.

Na web, o concurso criado pela pessoa (6.34) não tem pasta em `data/`: o perfil e o edital dele ficam no próprio banco (`concurso_da_pessoa`, Seção 7) e são lidos na abertura, antes da carga do edital.

Distribuição usada como padrão (da v1; **confirmar no próximo edital**): Bloco I = 60 itens (Português, Direito, RLM, Estatística), Bloco II = 36 itens (Informática), Bloco III = 24 itens (Contabilidade). Total 120.

```json
{
  "versao": "agente-pf-2021",
  "itensProva": 120,
  "duracaoMin": 270,
  "blocos": [
    { "id": "I",   "itens": 60, "minimoLiquido": null },
    { "id": "II",  "itens": 36, "minimoLiquido": null },
    { "id": "III", "itens": 24, "minimoLiquido": null }
  ],
  "disciplinas": [
    { "id": "informatica", "nome": "Informática", "bloco": "II", "itensEstimados": 36 },
    { "id": "contabilidade", "nome": "Contabilidade", "bloco": "III", "itensEstimados": 24 }
  ],
  "topicos": [
    { "id": "cont-escrituracao", "disciplina": "contabilidade", "ordem": 3, "titulo": "Escrituração", "preRequisitos": [], "leiSeca": false },
    { "id": "cont-dre", "disciplina": "contabilidade", "ordem": 7, "titulo": "DRE", "preRequisitos": ["cont-escrituracao"], "leiSeca": false },
    { "id": "inf-redes", "disciplina": "informatica", "ordem": 2, "titulo": "Redes de computadores", "preRequisitos": [], "leiSeca": false },
    { "id": "inf-seguranca", "disciplina": "informatica", "ordem": 5, "titulo": "Segurança da informação", "preRequisitos": ["inf-redes"], "leiSeca": false }
  ]
}
```

- **Peso da disciplina:** `w = itensEstimados / itensProva` (ex.: Informática 36/120 = 0,30).
- Para disciplinas do Bloco I, `itensEstimados` é sua estimativa (a soma do bloco deve dar 60). O app valida: Σ itensEstimados = itensProva.
- `minimoLiquido`: nota mínima por bloco, se o edital exigir. `null` = desconhecido.
- O grafo de pré-requisitos deve ser **acíclico** (validado no seed; ciclo = erro).

---

## 6. Regras de negócio (fórmulas e exemplos)

Parâmetros configuráveis ficam em `settings` com os padrões abaixo:

| Parâmetro | Padrão |
|---|---|
| `regua` | 60% (Certo ou Errado) |
| `reguaFalsoDominio` | 70% (Certo ou Errado) |
| `reguaMe` | 70% (múltipla escolha, 6.21) |
| `nMinBateria` | 10 questões |
| `nMinSimuladoDisciplina` | 8 questões |
| `arenaMinDia` | 15 min |
| `fatorNivel` | ℓ1 = 1,5 · ℓ2 = 1,25 · ℓ3 = 1,0 · ℓ4 = 0,6 |
| `pesoAlto` | w ≥ 0,20 |

### 6.1 Calculadora Cebraspe

```
L  = C − E                      nota líquida
AL = (C − E) / N                aproveitamento líquido
TA = C / (C + E)                taxa de acerto nas respondidas
IA = (C + E) / N                índice de agressividade (taxa de resposta)
Rendimento por item respondido = 2·TA − 1
```

Classificação:
- **Agressivo demais**: IA ≥ 0,80 **e** TA < 0,65. Mensagem: "Seus E erros anularam E acertos."
- **Conservador demais**: IA < 0,70 **e** TA ≥ 0,85. Mensagem: "Você deixou pontos na mesa: acerta muito do que responde."
- **Equilibrado**: qualquer outro caso.

Racional: no Cebraspe, responder só compensa em média quando a chance de acerto passa de 50% (cada erro anula um acerto).

| Ex. | N | C | E | B | L | AL | TA | IA | Classificação |
|---|---|---|---|---|---|---|---|---|---|
| **EX-01** | 20 | 14 | 4 | 2 | 10 | 50,0% | 77,8% | 0,90 | Equilibrado |
| **EX-02** | 20 | 10 | 8 | 2 | 2 | 10,0% | 55,6% | 0,90 | Agressivo demais ("8 erros anularam 8 acertos") |
| **EX-03** | 20 | 9 | 1 | 10 | 8 | 40,0% | 90,0% | 0,50 | Conservador demais |

Casos de borda: N = 0 → bateria inválida (não grava). C + E = 0 → TA indefinido; classificação "Conservador demais" se N ≥ `nMinBateria`.

### 6.2 Reforços

**Gatilho:** ao gravar uma bateria com N ≥ `nMinBateria` e `AL < regua`.

```
gap = regua − AL               (em pontos percentuais)
nível base:  gap ≤ 15 → Leve  |  15 < gap ≤ 30 → Médio  |  gap > 30 → Intenso
promoção:    se w(disciplina) ≥ pesoAlto, sobe um nível (Leve→Médio, Médio→Intenso; Intenso fica)
```

| Nível | Duração | Prazo (a partir da criação) | Conteúdo |
|---|---|---|---|
| Leve | 15 min | 96 h | Reler o Bizu do tópico + 10 questões |
| Médio | 20 min | 72 h | Reler o Bizu + mapear os erros da bateria + 15 questões |
| Intenso | 30 min | 48 h | Reler o trecho do material (link para o arquivo) + 20 questões |

- **Alerta carmesim** quando faltam menos de 24 h.
- **Expiração:** ao passar de `expires_at` sem conclusão → status `expirado`, grava um alerta do tipo `infracao` e o tópico entra como **Indispensável** na próxima meta.
- **Um reforço aberto por tópico** (ou por disciplina, se a bateria não tiver tópico). Novo gatilho num tópico com reforço aberto: fica o **maior nível**; `expires_at = min(atual, novo)`; duração = a do maior nível.

Exemplos (régua 60%; pesos: Português 0,15, Contabilidade 0,20, Informática 0,30):

- **EX-04** Português, N=20, C=13, E=3, B=4 → AL = 10/20 = 50% → gap 10 → **Leve**; w = 0,15 < 0,20, sem promoção → 15 min, prazo 96 h. Criado em 14/12 10:00 → expira em 18/12 10:00 → fica carmesim a partir de 17/12 10:00.
- **EX-05** Contabilidade, N=20, C=9, E=5, B=6 → AL = 4/20 = 20% → gap 40 → **Intenso**; promoção não se aplica (já é o máximo) → 30 min, 48 h.
- **EX-06** Informática, N=15, C=9, E=3, B=3 → AL = 6/15 = 40% → gap 20 → Médio → w = 0,30 ≥ 0,20 → **Intenso** → 30 min, 48 h.
- **EX-07** Tópico com Médio aberto que expira em 50 h. (a) Nova bateria gera Leve (96 h) → continua Médio, expira em 50 h. (b) Nova bateria gera Intenso (48 h) → vira Intenso, 30 min, expira em 48 h.
- **EX-07b** Bateria com N = 8 e AL = 0% → **nenhum** reforço (abaixo de `nMinBateria`).

### 6.3 Detector de Falso Domínio

**Gatilho** (avaliado a cada bateria gravada): para a disciplina d com **nível declarado** 3 ou 4, pegue as **duas baterias válidas mais recentes** de d (N ≥ `nMinBateria`). Se **ambas** tiverem `revisei antes = não` **e** AL < `reguaFalsoDominio`:

1. `nivelEfetivo(d) = max(1, nivelEfetivo(d) − 1)`;
2. registra em `level_changes` (de, para, motivo, ids das baterias);
3. cria uma atividade **Mapeamento** (60 min) de d no primeiro dia com espaço da semana atual, prioridade Indispensável;
4. cria um **Reforço Intenso** (30 min, 48 h) em d;
5. grava um alerta `falso_dominio`.

Não dispara de novo para as mesmas duas baterias.

**Recuperação:** se `nivelEfetivo < nivelDeclarado` e as **três** baterias válidas mais recentes de d tiverem AL ≥ `reguaFalsoDominio`, então `nivelEfetivo += 1` (até o declarado).

- **EX-08** Direito Constitucional, declarado 4, efetivo 4. Bateria 1: N=20, C=13, E=4 → AL 45%, sem revisão. Bateria 2: N=15, C=11, E=2 → AL 60%, sem revisão. Ambas < 70% → efetivo **3**, + Mapeamento 60 min + Reforço Intenso.
- **EX-09** Mesmo caso, mas a bateria 2 teve `revisei antes = sim` → **não** dispara.
- **EX-10** Efetivo 3, declarado 4. Últimas três baterias com AL 72%, 80%, 70% → efetivo volta para **4**.

### 6.4 Geração do cronograma

O cronograma tem de 7 a 30 dias (6.16) e é gerado em **trechos de 7 dias** (o último pode ser menor; `trechosDoCronograma`). Cada trecho roda os passos abaixo considerando como já programado o que os anteriores programaram; por isso "1 revisão por matéria" e "1 teste" valem **por trecho**. Os blocos de cada matéria são contados no período inteiro, de hoje ao fim (o passo 4 sobre o total de blocos, ou o ajuste da pessoa, 6.16), e cada trecho divide os seus pelo que **ainda falta** a cada uma, para o último fechar a conta. Reforço com prazo, que entra antes, e bloco que não couber no dia (vai para a bandeja) ainda podem tirar blocos do que foi mostrado no Resumo. Refazer só troca o que é de hoje em diante; card pendente de dia passado fica como histórico "não cumprido". A semana do app vai de domingo a sábado, mas a regra é a mesma para qualquer dia de início. Entradas: minutos por dia (`disp[dia]`), disciplinas com w e ℓ efetivo, reforços abertos, tópicos e grafo.

**Passo 1 — capacidade por dia**
```
cap[dia]   = disp[dia] − arenaMinDia
blocos[dia] = floor(cap[dia] / 60)
sobra[dia]  = cap[dia] − 60 · blocos[dia]
```

Com **horários fixos** (6.31), `disp[dia]` é a soma das faixas, e os blocos inteiros e o menor saem **por faixa**, não pelo dia: bloco não atravessa faixa. No que se monta ou refaz hoje, só conta o tempo que ainda resta das faixas.

**Passo 2 — reforços primeiro.** Em ordem de `expires_at`: coloca no primeiro dia (até o dia em que expira) com `sobra ≥ duração`. Se nenhum dia tiver sobra, retira um bloco do primeiro dia possível (`blocos −= 1; sobra += 60`) e coloca ali.

Com horários fixos, o reforço vai para o começo da primeira faixa em que couber e, no dia em que vence, só serve a que termina antes do prazo (6.31).

**Passo 3 — aprofundamentos.** Cada dia com `sobra ≥ 30` depois do passo 2 ganha 1 aprofundamento opcional de 30 min.

**Passo 4 — distribuir os blocos entre disciplinas** (método do maior resto):
```
n      = Σ blocos[dia]
s(d)   = w(d) · fatorNivel(ℓ(d))
q(d)   = n · s(d) / Σ s
n(d)   = floor(q(d)), e os blocos que sobram vão para os maiores restos (q − floor(q))
```
Empate de resto: maior w primeiro; persistindo, ordem alfabética do id.

**Passo 5 — escolher o tipo de cada bloco** (dentro de cada disciplina, nesta ordem de prioridade):
1. tópico com reforço expirado (infração) → **Questões** daquele tópico;
2. no máximo 1 **Revisão** por disciplina por semana: tópico cuja Teoria foi concluída há ≥ 7 dias e ainda sem revisão (ou com revisão há ≥ 30 dias);
3. tópico já com Teoria/Mapeamento concluídos e sem bateria válida → **Questões**;
4. próximo tópico **liberado** (todos os pré-requisitos com Teoria ou Mapeamento concluídos, ou agendados antes nesta mesma semana), pela `ordem` do edital → **Teoria** se ℓ ≤ 2; **Mapeamento** se ℓ ≥ 3; **Lei Seca** no lugar de Teoria se `leiSeca = true` e ℓ ≥ 2;
5. a partir da 3ª semana de uso, o último bloco da semana da disciplina com mais blocos vira **Teste** (bateria mista de 30+ itens).

**Passo 6 — alocar nos dias.** Percorre os blocos intercalando disciplinas (a de maior n(d) primeiro) e coloca cada um no primeiro dia com bloco livre, respeitando: máximo 2 blocos da mesma disciplina por dia; Teoria/Mapeamento de um tópico antes das Questões dele; pré-requisito antes do dependente (6.5). O que não couber fica na bandeja lateral.

**Passo 7 — matéria em sequência no dia.** Num mesmo dia, os cards de uma matéria ficam juntos (Teoria e depois Questões de Informática, por exemplo); depois de passar para outra matéria, ela não volta. O reforço fica junto dos blocos da mesma matéria, e a matéria com reforço abre o dia. Vale na geração e ao arrastar: o card solto num dia que já tem a matéria entra logo depois dos dela. Continuam os limites de 2 blocos por matéria por dia e de matérias por dia.

- **EX-11** Disponibilidade: seg–sex 150 min, sáb 270, dom 180 (total 1200 min = 20 h). Reforços abertos: Intenso 30 min (expira terça) e Leve 15 min (expira quinta). Disciplinas (exemplo simplificado com 4): Informática w 0,30 ℓ2; Contabilidade w 0,20 ℓ1; Português w 0,15 ℓ3; Direito w 0,35 ℓ3.
  - Passo 1: seg–sex cap 135 → 2 blocos, sobra 15; sáb cap 255 → 4 blocos, sobra 15; dom cap 165 → 2 blocos, sobra 45.
  - Passo 2: Intenso (30) não cabe em sobra até terça → segunda perde 1 bloco (seg: 1 bloco, sobra 75) → Intenso na segunda (sobra 45). Leve (15) → segunda (sobra 30).
  - Passo 3: aprofundamento na segunda (sobra 30) e no domingo (sobra 45).
  - Passo 4: n = 1+2+2+2+2+4+2 = **15**. s: Inf 0,375; Cont 0,300; Port 0,150; Dir 0,350; Σ = 1,175. q: Inf 4,787; Cont 3,830; Port 1,915; Dir 4,468. Pisos 4+3+1+4 = 12; os 3 restantes vão para os maiores restos (Port 0,915; Cont 0,830; Inf 0,787) → **Inf 5, Cont 4, Port 2, Dir 4**.
  - Conferência da segunda (o exemplo é de um trecho que começa na segunda): 15 (Arena) + 60 (bloco) + 30 (Intenso) + 15 (Leve) + 30 (aprofundamento) = 150 ✓.

**Revisões marcadas** (marcadas pela pessoa ao registrar um estudo)

- **Opções:** 24h, 7, 21 e 60 dias e "Outro dia" (de hoje até um ano). Dá para marcar várias; nada vem marcado. A conta parte do dia em que o estudo aconteceu (America/Sao_Paulo); a opção cuja data passou fica desligada ("já passou"), e a que já existe para o assunto, também ("já marcada").
- **Duração:** 5, 10, 15 ou 20 min (padrão 20), igual para as datas daquele registro. **Assunto:** o tópico do registro; sem tópico, a matéria. Estudo e revisões são gravados juntos, ou nada.
- **"Outro dia" aberto** exige uma data que valha: sem ela, o registro não é gravado e a tela diz o motivo.
- **O card:** tipo Revisão, com data própria, fora de qualquer cronograma. Refazer ou encerrar o cronograma, criar outro planejamento e trocar de modo não mexem nele, e matéria fora do planejamento mantém as suas.
- **Tempo:** soma por cima da disponibilidade; não tira bloco nem gasta a capacidade do dia. O que é estudado nela conta no tempo do dia, nos Painéis, na sequência e nas conquistas.
- **Atrasada:** passa para hoje ("atrasada, era 24/12") até ser feita, movida ou excluída; não vira "não cumprido". Fazer uma dá baixa nas atrasadas do mesmo assunto, e o tempo conta uma vez.
- **Fazer:** qualquer registro conclui a revisão, e ela conta como Revisão do tópico (6.10). Mover não passa pela trava didática (6.5) nem pelo limite de matérias por dia. Excluir a revisão não apaga o estudo.
- **Automática:** tópico com revisão marcada pendente não recebe a revisão automática.
- **EX-108** Estudo em 23/12/2026 com 24h, 7, 21 e 60 dias → 24/12, 30/12, 13/01 e 21/02.
- **EX-109** Estudo de 20/12 registrado em 23/12 → 24h (21/12) desligada; 7 dias → 27/12.
- **EX-110** Dia com 4h15 programadas e duas revisões de 20 → "4h15 + 40 min de revisões", com os mesmos blocos de antes.
- **EX-111** Capacidade 300 min, 300 pendentes e três revisões de 20 → Modo Atraso desligado.
- **EX-112** Revisão de 24/12 não feita, em 26/12 → aparece em hoje, "atrasada, era 24/12"; em 24/12 não aparece.
- **EX-113** Atrasada de 24/12 e outra do mesmo tópico em 30/12: registrar 15 min em 30/12 conclui as duas e soma 15 min ao dia.
- **EX-114** Cronograma até 10/01 encerrado e refeito → a revisão de 21/02 continua lá.
- **EX-115** Tópico visto há 8 dias, com revisão marcada pendente → o cronograma não cria a automática dele.
- **EX-116** Excluir o registro que marcou quatro revisões, uma já feita → saem três, e a feita fica.

Com matérias extras (6.33), o cronograma divide o total de blocos entre edital e extras pela fatia, em dois passos; sem extra marcada, a divisão é a de sempre.

### 6.5 Trava didática

Mover (ou criar) um item do tópico t para o dia D, posição p, é **permitido** se, para todo pré-requisito r de t:
- r tem Teoria ou Mapeamento **concluído**; **ou**
- existe um item de Teoria/Mapeamento de r agendado **antes** de (D, p).

E, simetricamente, mover um item de Teoria/Mapeamento de r para depois de um item já agendado de um dependente de r é **bloqueado**.

Ao bloquear: o card volta à posição de origem com animação de "rejeição" e a mensagem: "Trava didática: *DRE* exige *Escrituração* antes. Escrituração está na quarta."

**Quando quem muda é a pessoa** (mover, adicionar, trocar o tópico, começar um bloco pelo Mural ou pelo painel), a trava **avisa** e ela decide: a mensagem vem com **Colocar mesmo assim** e **Escolher outro** (`trava: true` na resposta; `confirmado` no pedido). O que o Mentor monta continua respeitando a trava. Trocar dois blocos de horário (6.31) continua recusado, porque a conta das horas a respeita; **Mover para** serve no lugar.

- **EX-13** Escrituração (Teoria) na quarta; DRE depende de Escrituração. Arrastar DRE (Teoria) para a terça → **bloqueado**. Para a quinta → permitido. Arrastar Escrituração para a sexta, com DRE na quinta → **bloqueado**. Escrituração já concluída na semana anterior → DRE pode ir para qualquer dia.

### 6.6 Modo Atraso

**Ativação** (avaliada ao abrir o app e a cada conclusão/adiamento):
```
pendente   = Σ duração dos itens não concluídos da semana corrente, de domingo a sábado (vencidos + de hoje em diante), somando os atrasados do cronograma
capacidade = Σ (disp[dia] − arenaMinDia) de hoje até sábado (ou o fim do cronograma, se vier antes) − minutos já estudados hoje
Ativa se pendente > capacidade.   Desativa quando pendente ≤ capacidade.
```

**Classificação:**
1. **Indispensável forçado:** todos os reforços; Teoria/Mapeamento de tópicos que são pré-requisito de outro item pendente da semana; itens marcados como infração.
2. **Dispensável forçado:** aprofundamentos.
3. Os demais, ordenados por `P = w · fatorNivel(ℓ) · k(tipo)`, com k: Teoria 1,0 · Questões 1,0 · Mapeamento 0,9 · Lei Seca 0,9 · Revisão 0,7 · Teste 0,6.
4. Percorre em ordem, somando duração a partir do que os forçados já usaram: soma ≤ capacidade → **Indispensável**; soma ≤ 1,3 × capacidade → **Desejável**; resto → **Dispensável**.

Dispensáveis ficam ocultos e voltam como candidatos na próxima meta. Desempate de P: menor `scheduled_date` primeiro.

- **EX-14** Quinta-feira, capacidade restante 300 min. Pendentes (360 min, então o modo ativa): Reforço Intenso Contabilidade 30; Teoria Redes 60 (pré-requisito de Segurança, pendente); Teoria Direito 60 (P = 0,35·1,0·1,0 = 0,350); Questões Contabilidade 60 (0,20·1,5·1,0 = 0,300); Revisão Direito 60 (0,35·1,0·0,7 = 0,245); Questões Português 60 (0,15·1,0·1,0 = 0,150); Aprofundamento 30.
  - Forçados: Reforço + Redes = 90 → Indispensável.
  - Teoria Dir → 150 ≤ 300 → I. Questões Cont → 210 → I. Revisão Dir → 270 → I. Questões Port → 330 ≤ 390 → **Desejável**. Aprofundamento → **Dispensável**.
- Revisão marcada (6.4) pendente não conta como pendência, e o tempo gasto nela não gasta a capacidade do dia (EX-111).
- **Trocar de plano zera o Modo Atraso** (Novo planejamento ou Encerrar e começar outro): o modo e o aviso do cronograma anterior saem, e o que foi estudado hoje antes da troca não gasta a capacidade do novo. Só isso zera: estudos, questões, avaliações, compromissos e os outros avisos ficam. O aviso também sai quando o modo desliga sozinho, e nunca há mais de um.
- **EX-206** Em atraso na quinta, a pessoa cria outro planejamento, ou encerra e começa outro: Modo Atraso desligado e nenhum aviso dele. **EX-207** 90 min estudados de manhã e troca às 10h: o cronograma novo não nasce em atraso; os 30 min lançados depois da troca já gastam a capacidade. **EX-208** A troca mantém os registros e os avisos de infração. **EX-209** A semana volta a caber: o aviso sai; se o modo ligar de novo, há um só, com os números de agora.

### 6.7 Prioridade do Briefing e alertas de tempo

- Reforço "expirando": faltam < 24 h (carmesim). No Briefing aparecem os que faltam < 48 h.
- Notificação nativa do Windows: às 8h (Briefing) e quando um reforço entra nas últimas 24 h (uma vez por reforço).

### 6.8 Simulado

- **Entrada:** título, data, duração em minutos (opcional), arquivo do simulado (opcional) e, para cada disciplina do edital, C, E e B. As causas dos erros são opcionais no simulado (se preenchidas, valem as regras de 4.3).
- **Itens anulados:** você simplesmente não os lança (o N da disciplina fica menor).
- **Validação:** Σ N das disciplinas de um bloco ≤ itens do bloco; Σ N total ≤ `itensProva`. Disciplina com C + E + B = 0 é ignorada.
- **Cálculo:** por disciplina, por bloco e no total: C, E, B, L, AL (fórmulas de 6.1).
- **Gravação:** um `simulados` + uma `study_sessions` por disciplina (`source = simulado`, `simulado_id` preenchido, `revisei antes = não`).
- **Depois de gravar:** cada disciplina com N ≥ `nMinSimuladoDisciplina` passa pelas regras 6.2 e 6.3 como se fosse uma bateria. Os reforços entram na semana seguinte (prazo contado a partir do domingo).

- **EX-19** Placar lançado (uma linha por disciplina do edital): Português 10 C / 3 E / 2 B; Direito Administrativo 5 / 2 / 1; Direito Constitucional 5 / 1 / 2; Direito Penal e Processual Penal 4 / 2 / 2; Legislação Especial 3 / 1 / 1; Direitos Humanos 2 / 1 / 1; Raciocínio Lógico 4 / 1 / 1; Estatística 5 / 1 / 0; Informática 18 / 10 / 8; Contabilidade 10 / 6 / 8.
  - Bloco I (as 8 primeiras): C 38, E 12, B 10, N 60 → L **26**, AL 43,3%.
  - Bloco II (Informática): N 36 → L **8**, AL 22,2%.
  - Bloco III (Contabilidade): N 24 → L **4**, AL 16,7%.
  - Total: L = **38** de 120.
  - Reforços (régua 60%, só disciplinas com N ≥ `nMinSimuladoDisciplina` = 8): Português AL 46,7% → Leve; Direito Administrativo 37,5% → Médio; Direito Constitucional 50% → Leve; Direito Penal 25% → Intenso; Informática 22,2% → gap 37,8 → Intenso; Contabilidade 16,7% → gap 43,3 → Intenso. Legislação Especial, Direitos Humanos, Raciocínio Lógico e Estatística têm N < 8: **sem** reforço.
- **EX-19b** Dois itens de Direito Administrativo anulados: você lança 5 / 1 / 0 (N = 6 em vez de 8) → Bloco I com N 58; a validação aceita (58 ≤ 60).

### 6.9 Arena (FSRS)

- Biblioteca `ts-fsrs`, parâmetros padrão, `request_retention = 0,90`, `maximum_interval = 180` dias, fuzz ligado.
- Limites diários: 20 cards novos (ajuste em Configurações, na web); sessão encerra ao atingir `arenaMinDia` (pode continuar se quiser).
- Fluxo Cebraspe: mostra a afirmativa → você responde **C** ou **E** → o app compara com o gabarito:
  - errou → nota **Again (1)** automaticamente e mostra pegadinha + fundamento;
  - acertou → você escolhe **Com dúvida** (Hard, 2), **Certeza** (Good, 3) ou **Fácil** (Easy, 4).
- **Dois tipos de card:**
  - `cebraspe` — afirmativa + gabarito C/E + pegadinha + fundamento (fluxo acima);
  - `pergunta_resposta` — frente e verso; você revela a resposta e escolhe Errei (1) / Com dúvida (2) / Certeza (3) / Fácil (4).
- **Importação:** CSV de duas colunas `pergunta,resposta` (formato dos arquivos em `A - EXTRA\Flashcards\`) vira cards `pergunta_resposta` já `ativos`, com a disciplina pela pasta. Na web, o baralho `.apkg` é importado direto (6.36).
- Múltipla escolha, imagens, Tirar da fila e Corrigir são dos baralhos importados (6.36).
- Status do card: `rascunho` (criado pela IA, fora da fila) → `ativo` (validado por você) → `suspenso` / `exportado_anki`.
- Cards da IA precisam de `fonte` (documento + página ou trecho). Sem fonte, o app recusa.
- Testes da Arena comparam o `due` calculado com um snapshot do `ts-fsrs` (o intervalo exato é do algoritmo, não desta especificação).

### 6.10 Rastreamento do edital

```
concl(tópico) = 40% se Teoria ou Mapeamento concluído
              + 40% se há ≥ 1 bateria válida no tópico
              + 20% se há Revisão concluída
concl(disciplina) = média simples de concl(tópico)
```
- **EX-15** Disciplina com 5 tópicos: 100%, 80%, 40%, 0%, 0% → **44%**.

As matérias extras (6.33) têm o mesmo cálculo de concl, mas o % do edital não as inclui.

Na web (6.40), os 40% do estudo valem quando o assunto está **Finalizado**, pelo registro ou pela marca da pessoa; assunto excluído fica fora da média.

### 6.11 Briefing Matinal

1. Itens de hoje ordenados: reforços por `expires_at`; depois Indispensáveis por P (6.6); depois o resto por P. Mostra os 3 primeiros que não são aprofundamento.
2. Cards da Arena com `due ≤ fim do dia de hoje`.
3. Reforços com menos de 48 h.
- As revisões marcadas (6.4) vão num quadro à parte (4.2) e não ocupam os três blocos obrigatórios.
- Com horários fixos (6.31), o passo 1 mostra todos os itens de hoje, em ordem de hora.

### 6.12 Nota projetada e Benchmark

```
AL4s(bloco) = Σ(C − E) / Σ N das baterias e simulados do bloco nos últimos 28 dias
Projetada   = Σ_blocos AL4s(bloco) · itens(bloco)
```
Bloco sem dados nos 28 dias → usa a última janela com dados e mostra "dado antigo".
Notas de corte de referência são cadastradas por você (tabela `cut_scores`); o app não as inventa.
Se o bloco tiver `minimoLiquido` e a projeção do bloco ficar abaixo → alerta.

- **EX-17** AL4s: Bloco I 55%, Bloco II 40%, Bloco III 30% → 0,55·60 + 0,40·36 + 0,30·24 = 33 + 14,4 + 7,2 = **54,6** líquidos de 120.

**Índice de Prontidão** (usado no relatório "Pronto para Pós-Edital"):
```
cobertura  = fração dos tópicos com concl ≥ 80%
desempenho = min(1, Projetada / corte de referência)
constância = dias com estudo nas últimas 8 semanas / 56
Prontidão  = 0,4 · cobertura + 0,4 · desempenho + 0,2 · constância
```
- **EX-18** cobertura 0,55; Projetada 54,6 e corte de referência 70 → desempenho 0,78; constância 40/56 = 0,714 → 0,22 + 0,312 + 0,143 = **0,675 (67%)**.

A nota projetada e o Benchmark não contam as matérias extras (6.33). A prontidão (cobertura e constância) também não (EX-181).

No concurso da pessoa sem o total da prova ou de algum bloco (6.34), não há nota projetada. A prontidão mostra cobertura e constância e diz o que falta para o total.

### 6.13 Jornada e sequência

O mapa do ano e o desafio semanal contam a semana de domingo a sábado.

- Dia conta como estudado se a soma das sessões do dia ≥ 30 min (Arena incluída).
- Sequência (streak) = dias estudados consecutivos até hoje (hoje ainda não estudado não quebra a sequência até 23:59).
- Heatmap: valor = minutos do dia.
- **Quadradinhos do Panorama:** um por dia, nos últimos 28, do mais antigo até hoje. Verde com check = dia estudado (cheio na sequência atual, claro fora dela); vermelho com X = menos de 30 min. Hoje tem contorno e, enquanto não chega aos 30 min, fica neutro: só vira X no dia seguinte.
- **EX-212** Com os minutos do EX-16: 12 e 13 em verde cheio, 10 em verde claro, 11 com X e 14 (hoje) neutro. 29 min não conta; 30, sim.
- **EX-16** Minutos: 10/12 = 45, 11/12 = 0, 12/12 = 35, 13/12 = 60, 14/12 (hoje, 10:00) = 0 → sequência **2** (12 e 13).

### 6.14 Indexação de materiais

- Varre a pasta de materiais ao abrir o app, a cada 30 min e pelo botão "Reindexar". Ignora a pasta de backup.
- Roda fora da thread da interface (utility process do Electron), com progresso na tela. Medida na Fase 0: primeira indexação completa de 258 arquivos / 17.110 páginas em 213 s, índice de 64 MB; buscas em 7–21 ms.
- **Cabeçalhos e rodapés:** antes de fatiar, descarta a linha que se repete em mais de 50% das páginas do documento (ex.: `gran.com.br`, `6 de 6`).
- **Caderno de Erros (`.docx`):** além de indexar, separa cada erro em um registro (`error_notebook_entries`) quebrando nas linhas que começam com o padrão `NNN. (BANCA/ÓRGÃO/CARGO/ANO)` (ex.: `004. (QUADRIX/CRO-DF/CONTADOR/2023)`). Cada registro guarda número, banca, órgão, cargo, ano e enunciado, e pode virar rascunho de flashcard com um clique (ou pelo `/forjar-cards`).
- Reprocessa só se mudar `mtime` ou tamanho; confirma pelo SHA-256.
- PDF: extrai por página. Página com menos de 50 caracteres em média → documento marcado `sem_texto` (OCR fora do escopo).
- `.docx`: `mammoth` → texto com títulos.
- `.gdoc` (atalho do Google Docs): não tem conteúdo; marcado `pendente_export` com a instrução "Abra no Google Docs → Arquivo → Fazer download → .docx, e salve na mesma pasta". (Exportação automática pela API do Google fica para depois; o Escritório já tem login Google em `google.js` que pode ser reaproveitado.)
- Recomendação para o Google Drive para computador: marcar a pasta `<pasta de materiais>` como **disponível off-line**.
- Fatias: ~3.000 caracteres, sobreposição de 300, quebrando em título/parágrafo; cada fatia guarda documento, página inicial/final e título.
- FTS5 com `tokenize = "unicode61 remove_diacritics 2"`; ordenação por `bm25`; retorno com `snippet()`.
- Disciplina do documento: mapa pasta → disciplina em `settings` (ex.: `...\PF\Informática\*` → `informatica`).
- Busca para a IA devolve **no máximo 5 fatias** (≈ 15 mil caracteres).

### 6.15 Card aberto e registro do bloco

Clicar num card da Semana abre o **painel do bloco** (lateral): disciplina, tópico, tipo, previsto, "Por que este bloco" (incidência e fonte, tópico novo, prazo do reforço, pré-requisito), Bizu, material, última bateria do tópico, favoritar, editar, mover e excluir.

- **Registrar estudo** no painel: minutos (atalhos 15/30/45/60 e o que falta) e, se foi em outro momento, a data de início. Teoria, Mapeamento, Lei Seca, Revisão e Estudo livre geram uma sessão de tempo ligada ao card (`study_sessions.meta_item_id`). **Questões** e **Teste** abrem o registro de bateria preenchido; salvar a bateria conclui o card (`metaItemId`). "Registrar só o tempo" também existe.
- **Tipo da sessão** (`study_sessions.tipo`): card de reforço grava Reforço; os demais, o tipo informado ou o do card. Bateria sem card conta como Questões. Sessões antigas herdam o tipo do card ligado; bateria antiga conta como Questões.
- **Reforço pelo lançamento manual, cronômetro ou bateria:** é registro parcial, sem trocar o assunto nem a matéria do reforço; reforço expirado é recusado.
- **Terminei o conteúdo**: card concluído com o tempo real; Teoria e Mapeamento contam como visto (6.10); sem sobra, mesmo com menos tempo que o previsto.
- **Parei no meio**: card concluído com o tempo real e `parcial = 1` (o tópico **não** conta como visto). Se `previsto − feito ≥ sobraMinima` (15 min, em `settings`), nasce na bandeja um card de **continuação** (`origem_item_id`) com a diferença, do mesmo tipo e tópico. No Ciclo a sobra continua como a próxima sessão da matéria.
- **Reforço não se divide**: registro parcial acumula `concluido_min`, mantém `duration_min` e o mesmo `expires_at`; o card segue pendente com o que falta.
- **Desfazer registro**: apaga as sessões do card e a sobra (se ainda intacta) e volta o card a pendente.
- **Estorno pelo Histórico**: excluir uma sessão ligada a um card tira os minutos dela do tempo feito (`concluido_min`); editar a duração soma ou tira a diferença. No Ciclo, o que tinha transbordado para outras sessões fica onde está.
  - **Reforço** concluído volta a ficar aberto se não sobrar sessão nele, ou se tinha sido concluído pelo tempo e o que sobrou não cobre mais a duração. O concluído por "Terminei" com menos tempo não reabre enquanto sobrar sessão.
  - **Reforço que reabriria com o prazo vencido** vira `expirado`, com a infração de 6.2. A confirmação da exclusão (e a edição) avisa isso antes.
  - Se já houver outro reforço aberto do mesmo tópico (ou da disciplina, sem tópico), o antigo continua concluído.
  - **Card de atividade** só reabre se não sobrar nenhuma sessão nele. A continuação intacta sai; se ela já foi movida ou registrada, o card continua concluído.
  - Card pendente cujo tempo, depois de editado, passa a cobrir a duração é concluído (reforço, só se a sessão terminou dentro do prazo).
  - Divisa e brevê já ganhos não se perdem; o contador das trilhas acompanha o card.
- **Bateria excluída ou editada e o reforço** (`meta_items.gatilhos_json` guarda o que cada bateria pediu, como se fosse o único pedido): o que ela pediu sai do reforço aberto, que volta a ter o maior nível, a duração dele e o menor prazo dos pedidos que restam, mantendo o tempo registrado; ajuste feito no card pelo usuário fica. Sem pedido nenhum, o reforço sai (na edição, só se os números novos não pedirem outro). O que volta a caber no tempo registrado é concluído. Reforço feito ou expirado não muda. Vale também para excluir simulado. Reforço criado antes desta regra e já fundido não é apagado: fica como está.
- **Editar** (duração, tipo, tópico, material) passa pela trava didática (6.5); **excluir** vale só para card do Mentor que não seja reforço, não esteja concluído e não tenha sessão.
- EX-20: Teoria 60, registra 45 e "Parei no meio" → concluído com 45 e sobra de 15 na bandeja. EX-21: registra 50 → sem sobra (10 < 15). EX-22: Reforço intenso (30 min) registra 20 → pendente com 10 min e o mesmo prazo.
- EX-69: Reforço intenso (30 min) concluído por uma sessão de 30; exclui a sessão no prazo → pendente, com os 30 min e o mesmo prazo. EX-70: o mesmo com o prazo vencido → `expirado`, com infração. EX-71: registros de 20 e de 10; editar o de 20 para 5 → pendente, faltando 15. EX-72: reforço Leve com 5 min feitos; uma segunda bateria o leva a Intenso; excluída essa bateria, volta a Leve, com os 5 min e o prazo de antes.
- **Revisão marcada (6.4):** não se edita; move-se ou exclui-se. Excluir ou desfazer o registro que marcou revisões tira as que ainda não foram feitas, e a confirmação avisa quantas são (EX-116).
- **Corrigir a matéria ou o tópico** de um estudo leva junto as revisões marcadas por ele que ainda esperam; a data que o assunto novo já tem sai (6.4).

### 6.16 Planejamento

- Uma linha ativa em `planejamentos`: modo (`cronograma` ou `ciclo`), conteúdo (`mentor` ou `livre`), disciplinas ativas, ajustes da volta, volta atual e início. Sem linha, vale o comportamento anterior (cronograma, todas as matérias, ordem do edital).
- **Matérias**: o usuário marca as que entram. "Começar com N" sugere as N de maior `s(d) = w(d) · fatorNivel(ℓ(d))`, desempate pelo peso e depois pelo id. As demais ficam em espera: saem da meta e do ciclo e mantêm histórico, nível e reforços.
- **Duração**: de 7 a 30 dias corridos (`diasCronograma`, padrão 7), escolhida no passo **Período** do assistente (atalhos 7, 15, 20 e 30, ou outro valor). O cronograma começa no dia em que é criado (`weekly_metas.week_start`) e termina em `fim`. Ao terminar, na primeira abertura do app, gera-se a avaliação do que fechou (6.19) e depois o próximo, com a mesma duração, a partir de hoje; se a pessoa ficou dias sem abrir, o intervalo fica sem programação. **Mudar a duração** vale a partir do próximo; **Encerrar e começar outro** vale na hora, e o encerrado só é avaliado se durou 7 dias ou mais. O que era a meta semanal em curso na atualização continua até o seu domingo (`legado`).
- **Criar** um planejamento tira os cards pendentes do Mentor do cronograma e do ciclo anterior; concluídos, registros, reforços e continuações ficam. O assistente mostra quantos saem e quantos ficam antes de criar.
- **Tempo disponível** (6.31, só na web): **Quantidade por dia** (padrão) ou **Horários fixos**. O assistente pergunta no passo **Tempo**, entre Período e Blocos, nos dois modos, já com o tempo atual; só grava ao criar o planejamento. Configurações mostra a mesma escolha, para mudar no meio do caminho.
- **Tempo para a Arena** (só na web): no passo Tempo e em Configurações, **Não reservar** ou **Reservar por dia**, de 5 a 120 min. Sem reserva, 4h são 4h de matérias, nenhuma hora é marcada para a Arena, e os minutos guardados continuam como a meta diária dela (`arenaReserva` em `settings`, à parte de `arenaMinDia`; o padrão é reservar). Mudar em Configurações vale na conta a partir de amanhã; os blocos já marcados só mudam em **Refazer**, que o aviso oferece. Onde este documento diz "menos a Arena", vale a reserva escolhida.
- EX-71: um cronograma de 20 dias (de 20/12/2026 a 08/01/2027) vira três trechos, de 7, 7 e 6 dias; o trecho de uma data fora do período não existe.
- EX-23: com 4 de N matérias, são as 4 de maior s(d), e os blocos do 6.4 se distribuem só entre elas.
- **Quanto cada matéria ocupa** (passo **Resumo**, nos dois modos, e **Ajustar a volta**): a porcentagem é inteira, pelo maior resto, e soma sempre 100; no empate de resto vale a de maior tempo e, persistindo, a que vem antes. Por isso duas matérias com o mesmo tempo podem aparecer com 1 ponto de diferença. O tempo se edita em **%**, **Sessões** ou **Horas** no Ciclo e em **%** ou **Blocos** no Cronograma; o padrão é %, e a escolha é lembrada no aparelho. O digitado vale ao sair do campo ou com Enter; − e + andam sempre um passo real. Valor que não cai num passo real é arredondado, e a tela diz o que aconteceu. **Recalcular** desfaz os ajustes.
- **Quem cede, quando o total é fixo** (Ciclo em %, Cronograma sempre): a matéria mexida fica com o pedido, arredondado para o passo real; as já ajustadas continuam como estão; o resto é dividido entre as não ajustadas na proporção de s(d), com o mínimo de um passo para cada; se não sobrar o mínimo para elas, ou não houver nenhuma, os ajustes anteriores são soltos. O máximo de uma matéria é o total menos um passo para cada outra.
- **Blocos no Cronograma:** o total vem da disponibilidade e não muda; uma matéria vai até 2 blocos por dia, e o Resumo já respeita esse máximo: o que passaria dele vai para as outras, na mesma proporção, e, se todas estiverem no máximo, a tela diz quantos blocos ficam sem matéria. Quando os dias com vaga já têm 2 blocos da matéria, um bloco de outra matéria troca de dia para ela entrar. O limite de matérias por dia e os pré-requisitos ainda podem deixar blocos sem lugar; o Resumo faz o mesmo ensaio da criação (sem os reforços) e diz quantos e de quais matérias. O mínimo de um bloco por matéria vale sempre que há blocos para todas. O ajuste fica guardado no planejamento e vale como **proporção** para os próximos cronogramas, mesmo de outra duração, até criar outro planejamento. Mudar o período ou os blocos no assistente desfaz o ajuste.
- EX-102: 480, 330, 150, 150, 120, 60 e 60 min → 36, 25, 11, 11, 9, 4 e 4%. EX-103: 13, 8, 3, 3, 3, 2 e 2 blocos → 38, 23, 9, 9, 9, 6 e 6%.
- EX-106: com todas as matérias já ajustadas e uma nova mudança em %, os ajustes anteriores são soltos, e a soma continua 100. EX-107: num cronograma de 20 dias, sem reforços, 13 blocos de uma matéria no Resumo são 13 blocos somando os três trechos.
- As matérias extras (6.33) entram com a fatia na lista do passo Matérias do assistente e na tabela do Resumo. "Começar com N" não as desmarca, e Novo planejamento sempre as abre marcadas.

- **A pessoa edita o próprio cronograma**, nos dois modos e nos dois conteúdos, em bloco ainda não feito. Reforço não: nasce de uma bateria e tem prazo.
  - **Trocar a matéria**, em Editar: o tópico volta a "Sem tópico". Bloco com tempo registrado recusa, até o registro ser desfeito.
  - **Adicionar estudo:** matéria (também as que estão em espera), tipo, tópico opcional, duração e lugar: um dia ou a bandeja; no Ciclo, próxima sessão, depois de outra ou o fim da volta.
  - **Seu** (`meta_items.da_pessoa`): o bloco adicionado ou com a matéria trocada. **Refazer cronograma** não o tira, desconta o tempo dele do dia e não programa de novo o tópico dele. **Novo planejamento** tira todos os pendentes, também os marcados, e diz quantos.
  - Bloco excluído só volta com Refazer cronograma ou Novo planejamento.
- EX-259: Dia com 2h livres e um bloco Seu de 1h. Refazer cronograma → o bloco fica, e o Mentor põe só 1h nesse dia.
- EX-260: Trocar Contabilidade por Português num bloco com 20 min registrados → recusado, com a orientação de desfazer o registro.
- EX-261: Pôr DRE antes de Escrituração: sem confirmar, devolve o aviso; confirmando, grava.

### 6.17 Modo Ciclo

- O Ciclo continua: o cronograma define o período, a projeção das sessões vai até o último dia e a avaliação segue esse período; a volta continua independente.
- **Volta**: `V = Σ máx(0, disponibilidade − Arena)` dos 7 dias. Cada matéria recebe `arredondar_para_30(V · s / Σ s)`, mínimo 30 min, com ajuste manual por matéria (`voltaMin`).
- **Ajuste (6.16):** em % o total da volta não muda, e as outras matérias cedem; em sessões ou horas só a matéria mexida muda, e o total acompanha. Uma sessão vale o tamanho do bloco (6.20), e o passo é de meia hora (mínimo 30 min).
- EX-104: na volta de EX-102 (22h30), a primeira em 40% fica com 9h, e as outras dividem 13h30 (5h, 2h30, 2h, 2h, 1h e 1h). EX-105: na mesma volta, ela passa de 4 para 5 sessões de 2h → 10h; as outras não mudam, e o total vai a 24h30.
- A volta vira **sessões de até 60 min intercaladas**: a matéria de maior saldo relativo vai primeiro; empate pela ordem de s(d). Cada sessão é uma linha de `meta_items` com `volta` preenchida, sem `meta_id` e sem data enquanto pendente; a ordem é `day_order`.
- **Registrar** abate a sessão clicada e, se o tempo passar dela, as próximas da mesma matéria; "Terminei" fecha a sessão mesmo curta; "Parei no meio" deixa o saldo. Ao concluir, o card ganha a data do dia de estudo. Fechadas todas as sessões, `volta_atual` sobe e a volta seguinte é gerada.
- **Semana em Ciclo**: faixa com o progresso por matéria e a próxima sessão, sequência da volta, **sugestão de hoje** (sessões na ordem até encher a capacidade do dia, depois dos reforços) e **projeção** tracejada nos dias futuros, recalculada a cada registro. A meta da semana só leva reforços; futuros não se arrastam (`moverItem` recusa itens do ciclo).
- Simplificações desta versão: o Ciclo não cria sessões de revisão espaçada próprias (o reforço e a Arena cobrem), e **Ajustar ciclo** refaz as sessões pendentes da volta descontando o que já foi estudado.
- EX-24: V = 1200 min, s = 0,375 / 0,300 / 0,150 / 0,350 → 390 / 300 / 150 / 360. EX-25: sequência Inf · Cont · Inf · Port; registrar Inf 60 → próxima Cont; Cont 45 "Parei" → próxima Cont com 15; Port 60 fora da ordem fecha a de Port e a próxima segue Cont.
- A revisão marcada (6.4) tem data também no Ciclo e não entra nas sessões da volta.
- Com matérias extras (6.33), a volta divide edital e extras pela fatia, e cada matéria arredonda para meia hora. Matéria extra sem assuntos alterna estudo e Questões.

- **Editar volta:** as sessões que faltam, na ordem, para arrastar ou mudar pelas setas, trocar matéria e minutos, excluir e adicionar. Nada vale antes de Salvar; as feitas não se editam. No painel, **Antes** e **Depois** mudam uma sessão de lugar.
- **Usar esta ordem nas próximas voltas** (marcada): `planejamentos.volta_pessoa_json` guarda matérias, ordem e minutos, e cada volta seguinte nasce assim; no conteúdo Mentor, os assuntos continuam escolhidos por ele. **Voltar à ordem do Mentor** desliga a partir da volta seguinte. **Ajustar ciclo** avisa que a ordem guardada será refeita. Matéria que sai do edital ou do planejamento some da ordem.
- Excluir a última sessão que falta fecha a volta e começa a seguinte; a confirmação avisa.
- EX-255: Volta Inf · Cont · Inf · Port, nada feito. Mover Port para o começo → Port · Inf · Cont · Inf, e a próxima sessão é Port.
- EX-256: A mesma volta com a primeira Inf feita: a ordem nova só mexe nas três que faltam.
- EX-257: Ordem guardada Port 60 · Inf 60 · Cont 30 → a volta seguinte nasce nessa ordem e com esses tempos, no Livre e no Mentor.
- EX-258: Excluir a única sessão pendente → a volta fecha e a seguinte é gerada.

### 6.18 Conteúdo: Livre ou Mentor

- **Livre**: blocos do tipo `livre` ("Estudo livre") com disciplina e tempo, sem tópico e sem Teste. Ao registrar, o usuário informa o tipo (teoria, mapeamento, lei seca, questões, revisão) e o tópico, opcional.
- **Mentor**: o próximo tópico segue esta prioridade: 1) **mais cobrado** (incidência alta > média > baixa; sem dado conta como média); 2) **necessário** = ainda não visto antes dos já vistos; 3) **introdutório**: se o tópico está travado por pré-requisito, o pré-requisito entra logo antes; 4) **reforço**: revisão e questões de tópicos já vistos por último, com o último bloco da matéria reservado a elas. Reforço com prazo e tópico em infração continuam na frente. No Ciclo, cada tópico novo vira Teoria e depois Questões; questões de tópicos vistos sem bateria vêm primeiro; tópico com continuação pendente não é repetido.
- **Incidência**: `topics.incidencia` e `incidencia_fonte` vêm do dossiê importado (6.26; ex.: "Dossiê Exemplo, p. 4: tema"); `topics.incidencia_usuario` prevalece e pode ser limpo para voltar ao dossiê. Tópico sem dado conta como média. No motivo do bloco, a incidência que veio da pessoa aparece como "ajustada por você".
- EX-26: Escrituração (alta, não visto), DRE (alta, exige Escrituração), Balanço (média) → Escrituração, DRE, Balanço.

### 6.19 Avaliação do cronograma

- **Quando**: sobre os dias do cronograma que fechou (de 7 a 30; `periodoAAvaliar`), na primeira abertura do app depois do fim. A meta semanal em curso na atualização (`legado`) é avaliada do dia seguinte à última avaliação até o seu fim, no máximo nos últimos 30 dias. Cronograma com menos de 7 dias não é avaliado. A avaliação do último cronograma fechado é gerada na primeira abertura do app; é um retrato (edições posteriores não a mudam), com o botão **Refazer avaliação** para recalcular os mesmos dias.
- **Desempenho**: atividades feitas e previstas, ignoradas, horas × plano (disponibilidade menos a Arena, somada dia a dia), frequência, sequência, acerto líquido e variação, trechos de 7 dias em dia ou com atraso. Períodos de tamanhos diferentes só se comparam por dia ("3h10 por dia, contra 2h40").
- **Assuntos**: acerto < 60% crítico, < 70% atenção, < 80% ajuste fino, ≥ 80% com 20 questões ou mais é destaque; menos de 10 questões é amostra pequena, sem cor. Cada um traz o pior tópico (5 questões ou mais).
- **Padrão de erros**: com 5 erradas ou mais numa matéria e uma causa acima de 40%, a contramedida da causa; o mesmo erro 3 vezes num tópico é apontado.
- **Eficiência**: minutos reais sobre previstos por tipo; acima de 1,3 gera orientação de duração; questões abaixo de 25% do tempo, orientação de 30%.
- **Ritmo**: tópicos vistos por semana nas últimas 4 e previsão do fim da primeira passada contra a data das Configurações (padrão 31/12/2027). No Ciclo, voltas fechadas no cronograma e andamento da atual.
- **Tom** (pelas regras, nunca escolhido): **Alerta** com horas < 70% do plano, acerto caindo 5 pontos ou reforço vencido; **Bronca** no terceiro alerta seguido, com frequência < 50% ou com a maioria de 3 ou mais compromissos sem cumprir; **Reconhecimento** com frequência ≥ 85% e horas ≥ 90%; senão **Ajuste**. O contexto pessoal só entra no texto nos dois tons calmos.
- **Orientações e compromissos**: de 3 a 7 por avaliação, cada uma com um número conferido na seguinte (✓ cumprido, ◐ a partir de 70%, ✕). As de acerto têm **Pôr no cronograma**, assim como qualquer assunto para revisão. Cada compromisso guarda os dias do cronograma em que vale e de horas ou de dias é medido na proporção dos dias que o período teve (`alvoProporcional`). O alvo de horas do próximo cronograma é o ritmo por dia medido + 20%, vezes os dias do próximo, arredondado a 30 min e limitado ao plano dele (EX-74).
- **Texto**: montado no próprio app com um banco de frases, sem IA; o relatório com IA fica para a Fase 5.
- EX-73: um cronograma de 20 dias avalia exatamente os 20, com o plano somado dia a dia. EX-74: 10 h em 10 dias e o próximo de 20 → alvo de **24 h** (nunca acima do plano do próximo).
- EX-27: 13 de 14 dias → frequência 93%, tom conforme as horas × plano. EX-28: Informática 50% em 24 → crítico com o pior tópico; Português 75% em 8 → amostra pequena. EX-29: 7 de 12 erradas por falta de atenção → contramedida de ler o comando. EX-30: mapeamento de 60 levando 95 → 1,6 vez e orientação de parar em 60 min. EX-31: compromisso de 32 h com 27 h → parcial (84%); com 18 h → não cumprido. EX-32: duas avaliações em Alerta → a terceira, ainda em alerta, é Bronca. EX-33: 120 tópicos a 6 por semana, em 15/12/2026 → fecham em maio/2027; a 2 por semana passam de dez/2027 e a orientação pede 2,3 por semana.
- Revisões marcadas (6.4) não entram nas atividades previstas nem no plano de horas; o tempo estudado nelas entra nas horas, como Revisão.

### 6.20 Blocos do planejamento

- O planejamento guarda `bloco_min`, livre de 30 min a 24h, em múltiplos de 5 (atalhos 1h, 1h20, 1h30, 2h, 2h30 e 3h), e `max_materias_dia` ∈ 1..5 ou nulo (sem limite). O assistente pergunta os dois no passo **Blocos** (padrão 1h e 3 matérias). `bloco_min` nulo é o comportamento anterior: blocos de 60, sem bloco menor e sem grupo.
- **Dia**: os reforços entram primeiro na capacidade (disponibilidade − Arena). O resto vira blocos inteiros de `bloco_min`; a sobra ≥ 30 min vira um último bloco menor.
- **Com horários fixos** (6.31), a mesma conta vale para cada faixa: blocos inteiros e, se sobrarem 30 min ou mais, um menor.
- **Bloco** = uma matéria só. Até 60 min, um card. Acima de 60, **teoria ⅔ + questões ⅓ do mesmo tópico**; pendências (questões de tópicos vistos, revisão) se agrupam de 3 em 3 (terços) ou de 2 em 2 (metades); uma pendência sozinha divide o bloco com a teoria do tópico seguinte, e as questões dele abrem o próximo bloco. Estudo livre, Teste e "questões da matéria" (sem tópico) ocupam o bloco sozinhos. Durações arredondadas a 5; parte < 15 min passa o tempo à vizinha. Os cards de um bloco têm o mesmo `meta_items.grupo`.
- **Distribuição**: o número de blocos por matéria segue s(d) (6.4), ou o ajuste do Resumo (6.16); no máximo 2 blocos da mesma matéria por dia; o limite conta matérias distintas do dia, sem os reforços; o que não couber vai à bandeja. Sobra de 30 min ou mais no dia vira aprofundamento.
- **Ciclo**: sessões de até `bloco_min`; a sessão longa se divide em teoria + questões com o mesmo grupo. A sugestão de hoje e a projeção fecham o dia quando a próxima matéria passaria do limite.
- **Registro**: teoria do bloco concluída com "Terminei" antes do previsto passa a sobra às questões pendentes do mesmo grupo; desfazer devolve (mínimo 15).
- EX-34: 210 min com blocos de 2h → 2h + 1h30; 140 → um bloco de 2h (sobra de 20 fica). EX-35: 6 matérias, 5h15 por dia, limite 3 → nenhum dia com mais de 3 matérias. EX-36: bloco de 2h no tópico Escrituração → teoria 80 + questões 40, mesmo grupo. EX-37: blocos de 2h30 e 5h15 livres → 2 blocos (5h).
- **EX-210** Bloco de 30 min, 45 min, 4h ou 24h: aceito. De 25 min, 62 min ou mais de 24h: recusado. **EX-211** Bloco de 4h: num dia de 9h, dois de 4h e um de 1h; num dia de 3h, um bloco com o dia inteiro. Cada um de 4h tem 2h40 de teoria e 1h20 de questões.

### 6.21 Formato de questão

Cada bateria e cada simulado tem um formato: **Certo ou Errado** (`ce`) ou **Múltipla escolha** (`me`). O padrão vem do `formato` do perfil ativo (`data/perfis/<id>/perfil.json`; PF e PRF `ce`, Delegado PC-PR e Cadete PM-PR `me`), e a pessoa pode mudar no registro. Registros de antes desta regra são `ce`.

```
desempenho(ce) = AL = (C − E) / N          aproveitamento líquido (6.1)
desempenho(me) = AC = C / N                acerto; o erro não desconta, o em branco conta no total
régua(ce)      = regua                      padrão 60%
régua(me)      = reguaMe                    padrão 70%, separada, ajustável em Configurações
régua de domínio(ce) = reguaFalsoDominio    padrão 70%
régua de domínio(me) = reguaMe + 10 pontos
```

- **Certo ou Errado:** tudo como antes (6.1 a 6.3, 6.8, 6.12, 6.19). Para quem só usa esse formato, nenhum número muda.
- **Múltipla escolha:** sem calculadora de agressividade (TA, IA e classificação ficam de fora); não se pergunta o número de alternativas.
- **Reforço (6.2):** o gatilho e o gap usam o desempenho e a régua do formato da bateria: `gap = régua(formato) − desempenho`. Faixas de nível e promoção não mudam.
- **Falso domínio e recuperação (6.3):** cada bateria é comparada com a régua de domínio do seu formato.
- **Simulado (6.8):** o formato vale para todas as disciplinas do simulado; as linhas gravadas em `study_sessions` herdam o formato. Por disciplina, bloco e total: AL no `ce`, AC no `me`.
- **Avaliação (6.19):** as faixas dos assuntos ficam relativas à régua do formato: **crítico** abaixo da régua, **atenção** até régua + 10, **ajuste fino** até régua + 20, **destaque** daí para cima (20 questões ou mais). No Cebraspe continuam 60, 70 e 80. O alvo da orientação de acerto é `min(régua de domínio, acerto + 10)`. O acerto geral da quinzena (e a queda de 5 pontos do tom) usa o formato padrão do perfil.
- **Painéis:** desempenho de cada formato em separado; nunca se soma acerto com aproveitamento líquido. O **Benchmark** (6.12) usa só o formato padrão do perfil: no `ce`, líquidos; no `me`, `Projetada = Σ AC4s(bloco) · itens(bloco)` acertos.
- **Arena:** não muda.

- **EX-38** Direito Penal, `me`, N=25, C=18, E=6, B=1 → AC = 18/25 = **72%** ≥ 70% → sem reforço. O mesmo placar em `ce`: AL = 12/25 = 48% → gap 12 → Leve.
- **EX-39** `me`, N=20, C=13, E=0, B=7 → AC = **65%** (o em branco conta no total) → gap 5 → **Leve**.
- **EX-40** `me`, régua 70%, w = 0,15: C=11 de 20 → 55%, gap 15 → **Leve**; C=9 de 20 → 45%, gap 25 → **Médio**; o mesmo com w = 0,30 → **Intenso**; C=7 de 20 → 35%, gap 35 → **Intenso**.
- **EX-41** Réguas separadas: com `regua` 65% e `reguaMe` 75%, uma bateria `me` de 72% gera Leve (gap 3); uma `ce` com AL 62% gera Leve (gap 3); mudar `reguaMe` não muda a bateria `ce`.
- **EX-42** Falso domínio `me`: declarado 4, efetivo 4. Duas baterias sem revisão: 15/20 = 75% e 19/25 = 76% → ambas < 80% → efetivo **3**. Em `ce`, 75% de AL não dispararia (≥ 70%).
- **EX-43** Recuperação `me`: efetivo 3, declarado 4. Três baterias com 80%, 85% e 82% → efetivo **4**. Com 78% numa delas → não recupera.
- **EX-44** Formatos misturados: a mais recente `me` com 76% (< 80%) e a anterior `ce` com AL 65% (< 70%), ambas sem revisão → dispara.
- **EX-45** Avaliação `me` (régua 70%): Penal 65% em 20 → **crítico**; Civil 75% em 20 → **atenção**; Processo Penal 85% em 12 → **ajuste fino**; Constitucional 92% em 24 → **destaque**. Orientação de Penal: alvo min(80, 75) = **75%**.
- **EX-46** Simulado `me`: Português 7/2/1, Direito Penal 5/4/1, Direito Constitucional 4/1/1 (pesos abaixo de 0,20) → total C 16 de N 26 → AC **61,5%**. Reforços (N ≥ 8): Português 70% → nenhum; Direito Penal 50% → gap 20 → **Médio**; Constitucional N = 6 → nenhum.
- **EX-47** Benchmark `me`: um bloco de 80 itens com AC4s 72% → projetada **57,6** acertos de 80.

---

### 6.22 Resumo do concurso
Regra pura em `core-engine` (`resumirConcurso`). Entradas: `perfil.json`, `edital.json` (ou nada), `concurso.json` (opcional) e o dossiê importado (opcional, 6.26). Nenhum dado é criado: o que não está nos arquivos não aparece.

1. **Título** = `titulo` do perfil; sem ele, `cargoCompleto`. A linha de cima é `CONCURSO · <instituição>`.
2. **Banca** só aparece com banca definida. A correção é "Certo ou Errado · erro anula acerto" (`ce`) ou "Múltipla escolha · sem desconto por erro" (`me`).
   No concurso da pessoa (6.34), o que o edital não informa não aparece: duração, banca e total da prova.
3. **Prova** = `itensProva` (rótulo "itens" em `ce`, "questões" em `me`) e "em N blocos". **Duração** = `duracaoMin` em horas e minutos ("4h30"), com o tempo médio por item arredondado ao segundo ("2 min e 15 s").
4. **Conteúdo** = número de disciplinas e de tópicos do edital.
5. **Peso na prova**: as matérias de cada bloco, na ordem do edital, com os itens estimados (ou os do dossiê, se ele os traz). A barra é proporcional à matéria de mais itens da prova inteira.
6. **O que mais cai**: só tópicos com incidência **alta** (a do dossiê importado, não o ajuste feito pelo usuário). Cada matéria agrupa seus tópicos altos pelo tema que está na fonte da incidência ("Dossiê X, p. N: <tema>"), o tema com mais tópicos primeiro. Tópico alto sem fonte entra com o próprio título e sem fonte. As matérias vêm da de mais itens para a de menos; as que não têm tópico alto ficam numa linha à parte.
7. **Etapas, datas e observações** vêm do `concurso.json`, cada entrada com `fonte` obrigatória (o arquivo é recusado sem ela); datas são de calendário (AAAA-MM-DD, sem fuso) e saem em ordem cronológica.

- **EX-48** PF (`ce`, 120 itens, 270 min, 3 blocos, 10 matérias, 195 tópicos): "Agente de Polícia Federal", Cebraspe, "120 itens em 3 blocos", "4h30", "2 min e 15 s por item", "10 matérias · 195 tópicos".
- **EX-49** Peso: Informática (36) tem barra 100%; Contabilidade (24), 24/36; Português (8), 8/36.
- **EX-50** Informática com 3 tópicos altos, 2 do "Tema maior" e 1 do "Tema menor": o tema com 2 vem primeiro. Tópico de incidência média não entra.
- **EX-51** Direito Administrativo sem tópico alto: aparece em "Sem incidência alta no dossiê", sem tema.
- **EX-52** O PF real não tem `concurso.json`: sem etapas, datas nem observações na página.
- **EX-53** Perfil sem edital (hoje só em teste: os quatro perfis têm edital): só título, instituição e banca; sem prova, duração, conteúdo, matérias nem incidência.
- **EX-54** Perfil com `banca: null`: sem o cartão da banca.
- **EX-55** `me` com 100 questões em 270 min: "100 questões em 1 bloco", "2 min e 42 s por questão", "Múltipla escolha · sem desconto por erro".
- **EX-56** Datas "2026-05-10" e "2026-03-02" saem em ordem ("2 de março de 2026", "10 de maio de 2026"), cada uma com a fonte.
- **EX-57** O `concurso.json` vale sem edital; sem `titulo`, o título é o cargo completo ("Delegado de Polícia").
- **EX-58** Tópico alto sem fonte do dossiê: tema = título do tópico, sem fonte.

### 6.23 Níveis de mentoria
`nivelMentor` = `facil` | `medio` (padrão) | `dificil`. **Trocar** (prévia aprovada em `docs/design/previas/oito-pedidos/`) pergunta quando:
- **Agora:** vale na hora, e as baterias do planejamento em andamento passam pela regra do nível novo. Conta a última bateria de cada assunto, se nenhum reforço nasceu dela nem foi feito depois: se ela pede reforço, ele nasce. O reforço aberto e não começado é reavaliado: fica com as questões, a duração e o prazo do nível novo, contado de hoje, ou sai, se a regra nova não o abriria. Reforço começado, estudo feito, volta do ciclo e matérias não mudam. A avaliação que alcança esses dias é refeita. Antes de confirmar, a janela mostra essas mudanças, calculadas pela mesma regra.
- **Quando o planejamento atual terminar:** vale no primeiro dia sem ele, no prazo ou encerrado antes, e o próximo já nasce com o nível novo. O cartão mostra a troca marcada, com **Desfazer**.
- Sem planejamento em andamento, vale na hora, sem perguntar. Troca marcada para um domingo por versão anterior vale na data dela.

A troca marcada fica em `nivelMentorProximo`, e `nivelMentorDesde` guarda `fim` (ou a data, nas antigas).

| | Fácil | Médio | Difícil |
|---|---|---|---|
| Reforço abre (6.2) | AL ≤ régua − 10 p.p. | AL < régua | AL < régua + 5 p.p. (acima da régua é sempre Leve) |
| Questões (Leve/Médio/Intenso) | 10 / 10 / 15 | 10 / 15 / 20 | 20 / 25 / 30 |
| Duração (min) | 15 / 20 / 30 | 15 / 20 / 30 | 25 / 30 / 40 |
| Prazo (h) | 144 / 108 / 72 | 96 / 72 / 48 | 72 / 48 / 36 |
| Tempo somado à semana | 0 | até 60 min | até 120 min |

1. **Tempo do mentor**: reforços e blocos de desafio podem **somar** ao limite semanal da pessoa até o teto do nível, nunca mais de 2 h. Entram nele por prazo, o mais urgente primeiro. O que não cabe no teto ocupa o tempo da própria semana, como em 6.4, sem passar do limite.
2. O reforço somado vai para o dia, dentro do prazo e com disponibilidade, que tiver menos tempo do mentor; não tira bloco nem sobra do dia.
3. O tempo do mentor aparece separado ("25h, mais 1h do mentor"), não conta como pendente no Modo Atraso (6.6) e o que foi estudado nele não gasta a capacidade do dia. Com o Modo Atraso ligado, o mentor não soma nada.
4. O nível muda a cobrança e o tom das falas; a avaliação da quinzena (6.19) continua medida só pelos números.

- **EX-59** Régua 60%, N = 20, peso baixo. AL 55%: Fácil não abre; Médio e Difícil abrem Leve. AL 48%: Fácil abre Leve. AL 62%: só o Difícil abre, Leve, mesmo em matéria de peso alto.
- **EX-385** Fácil para Médio, agora, com uma bateria de 55% sem reforço → abre um Leve, com 96 h contadas da troca.
- **EX-386** Médio para Difícil, agora: reforço Leve aberto passa a 25 min e 72 h contadas da troca; o já começado não muda.
- **EX-387** Médio para Fácil, agora: o reforço nascido de 55% sai; o de 40% fica, com as regras do Fácil e sem tempo somado.
- **EX-388** Bateria de 55% e, depois, outra de 90% no mesmo assunto → nenhum reforço; a de antes do planejamento atual também não conta.
- **EX-389** A prévia da troca não grava nada, e trocar em seguida faz o que ela mostrou.
- **EX-390** Troca no fim, planejamento até 20/12: em 20/12 vale o antigo; em 21/12, o novo. Escolher o nível atual desfaz.
- **EX-391** Encerrar antes, criando outro planejamento → ele já começa com o nível escolhido.
- **EX-392** Sem planejamento em andamento → vale na hora.
- **EX-393** Troca marcada para o domingo 20/12 por versão anterior → no sábado vale o antigo; no domingo, o novo.
- **EX-60** Intenso: Fácil 15 questões, 30 min, 72 h; Médio 20, 30 min, 48 h; Difícil 30, 40 min, 36 h.
- **EX-61** Reforços de 30, 30 e 20 min (nessa ordem de prazo), um bloco de 60 min por dia. Médio: os dois primeiros somam 60 min à semana e o terceiro usa o tempo da semana. Fácil: os três usam o tempo da semana. Difícil: os três somam (80 min).
- **EX-62** Capacidade 300 min, 300 min pendentes e mais 60 do mentor: Modo Atraso desligado.

### 6.24 Conquistas
Oito trilhas com cinco níveis; cada nível vale uma **divisa** (40 no total). Os totais somam todos os concursos e todo o histórico. Divisa ganha não se perde.

| Trilha | Medida | Marcas |
|---|---|---|
| Constância | maior sequência de dias com 30 min ou mais | 3, 7, 15, 30, 60 |
| Horas | horas estudadas | 20, 60, 150, 300, 600 |
| Questões | questões respondidas | 100, 500, 1.500, 4.000, 10.000 |
| Pontaria | baterias válidas na régua do formato | 5, 20, 50, 120, 250 |
| Edital | tópicos com estudo concluído | 10, 30, 70, 120, 200 |
| Reforços | reforços feitos no prazo | 3, 10, 25, 60, 120 |
| Arena | cards revisados | 100, 500, 1.500, 4.000, 10.000 |
| Simulados | simulados lançados | 1, 3, 6, 12, 20 |

**Graduações** por divisas: Novato 0, Vigia 3, Sentinela 7, Batedor 11, Rastreador 18, Veterano 26, Guardião 35.

- **EX-63** 11 dias, 64 h, 1.430 questões, 14 baterias, 22 tópicos, 9 reforços, 420 cards, 0 simulados: 10 divisas, Sentinela, falta 1 para Batedor. A mais perto é Questões (faltam 70 para 1.500).
- **EX-64** Com o nível 2 de Questões já gravado e 1.600 questões: a única divisa nova é Questões 3. Se o histórico for apagado e o total cair, as divisas gravadas ficam.

Na trilha Edital, as matérias extras (6.33) não contam. As outras trilhas contam tudo.

### 6.25 Desafios do Coruja
Por concurso, na semana de domingo a sábado. Cada desafio pode ser aceito, trocado uma vez ou recusado, sem punição. Cumprido rende um brevê, com uma estrela no Fácil, duas no Médio e três no Difícil. Nada é oferecido antes de o primeiro acesso ser concluído.

**Vagas.** Há no máximo duas ofertas novas por semana, uma por vaga; um aceito na semana anterior que ainda corre segura só a vaga dele.

| Vaga | Candidatos | Quando |
|---|---|---|
| Semana | os 19 (os 7 primeiros e os 12 novos) cuja condição valha | primeira leitura da semana, sem outro da vaga em andamento, fora do Modo Atraso |
| Queda | Rota de volta, Zerar a mira, Marcha forçada e Ordem de serviço | em qualquer leitura da semana em que a condição valha; no Modo Atraso, só a Rota de volta |
| Lendário | os seis do ano | pela data; não conta nas duas |

1. **Candidatos**, só os que atacam um ponto fraco ou uma queda. Os sete primeiros olham os últimos 28 dias:

| Desafio | Aparece quando | Fácil / Médio / Difícil | Tempo do mentor |
|---|---|---|---|
| Acerto de contas | matéria com 10+ questões e abaixo da régua | 30 q, 7 d, 50% / 45 q, 5 d, 60% / 60 q, 4 d, 65% | 0 / 40 / 70 min |
| Olho vivo | matéria com 3+ erros por falta de atenção ou interpretação | 25 q, 6 d, 50% / 40 q, 5 d, 60% / 60 q, 4 d, 70% | 0 / 30 / 60 min |
| Plantão da manhã | metade ou mais dos dias com o primeiro estudo depois das 12h (mínimo 3 dias) | 3 dias até 10h / 4 até 9h / 5 até 8h, em 7 d | 0 |
| Sem dever nada | 2+ reforços abertos | 2 / 3 / 4 reforços no prazo, ou os que houver, em 7 d | 0 |
| Semana cheia | menos de 10 dias estudados em 14 | 5 / 6 / 7 dias com 30 min, em 7 d | 0 |
| Baralho em dia | 40+ cards vencidos na Arena | 100 / 200 / 300 cards em 7 d | 0 |
| Terreno novo | há tópicos nunca estudados (sempre serve de reserva) | 3 / 4 / 6 tópicos em 7 d | 0 |

   Na múltipla escolha a marca de acerto sobe 10 pontos.

   Na múltipla escolha a marca de acerto sobe 10 pontos.
2. **Sorteio** ponderado, com semente da semana e da vaga (na queda: Rota de volta 4, Zerar a mira 3, Marcha forçada e Ordem de serviço 2). A da semana é sorteada antes, e a da queda não repete a chave dela. A troca sorteia entre os candidatos da mesma vaga.
   **Descanso:** a chave que apareceu numa oferta não volta nas 3 semanas seguintes (volta na 4ª), em qualquer vaga. A chave é o desafio; no Acerto de contas, Olho vivo e Zerar a mira, desafio e matéria; no Ponto cego, desafio e assunto. O que saiu numa troca não descansa. Sem candidato livre, a vaga fica vazia.
3. **Aceite**: o prazo conta o dia do aceite como o primeiro. O tempo do mentor vira blocos de Questões de até 40 min em dias diferentes desta semana, limitado ao que resta do teto (6.23); menos de 15 min não vira bloco.
4. **Medida**: só vale o que foi feito depois do aceite. Nos de questões, cumpre quando o total e o acerto chegam juntos às marcas. Prazo vencido sem cumprir encerra o desafio sem punição; os blocos pendentes dele saem da semana.

#### Os 12 novos
Metas em Fácil / Médio / Difícil. Nenhum soma tempo do mentor. "Dia estudado" tem 30 min. Tempo e questões contam todo registro, a Arena inclusive. Só vale o feito depois do aceite, com data a partir do dia dele e até o fim do prazo.

| Desafio | Aparece quando | Meta e prazo | Como se mede |
|---|---|---|---|
| Rota de volta | 4 dias completos sem registro antes de hoje, depois de 4+ dias estudados nos 14 que terminam no último registro | 2 / 3 / 4 dias estudados seguidos, em 7 d | maior sequência no prazo |
| Zerar a mira | matéria com 10+ questões nos últimos 28 dias e nos 28 anteriores, e acerto 10 pontos ou mais abaixo (a maior queda) | 30 q 7 d, até 5 pontos abaixo do acerto de antes / 45 q 7 d, o de antes / 60 q 6 d, 5 acima (teto 95%) | como o Acerto de contas, no formato padrão |
| Marcha forçada | os 7 dias até ontem somam 70% ou menos da média semanal dos 28 anteriores; pede 35 dias de uso e média de 2h | 90% / 100% / 115% da média, arredondada a 30 min, em 7 d | tempo estudado |
| Ordem de serviço | 3+ blocos dos 7 dias até ontem não concluídos e 3+ nos próximos 7; não existe no Ciclo | 60% / 75% / 90% dos blocos dos próximos 7 dias | o total é fixado no aceite (com menos de 3 à frente, vale o da oferta); blocos de desafio ficam de fora |
| Ponto cego | 3+ erros do mesmo assunto no caderno nos últimos 28 dias | 15 q 7 d 50% / 20 q 6 d 60% / 30 q 5 d 70% (múltipla escolha +10) | questões registradas no assunto |
| Volume de fogo | 5h+ em 14 dias, com menos de 25% em questões | 80 / 150 / 250 q em 10 d, qualquer matéria | certas, erradas e brancos |
| Varredura | 14 dias de uso e 3+ matérias do planejamento sem registro há 14 dias | 2 / 3 / 4 delas, 30 / 30 / 45 min cada, em 7 d | a lista é fixada na oferta |
| Ronda das revisões | 3+ revisões marcadas com data passada | 3 / 5 / 7 em 7 d, até as pendentes que vencem no prazo | revisões marcadas concluídas |
| Memória de serviço | 30+ cards respondidos em 14 dias com acerto abaixo de 70% | 50 / 100 / 150 cards em 7 d, com 70 / 80 / 85% | a primeira resposta de cada card no dia; card fora da conta não entra; em pergunta e resposta, "Errei" é erro |
| Prova de fogo | 30+ dias sem simulado (sem nenhum: de uso) e 20%+ do edital Iniciado ou Finalizado | 1 simulado em 14 / 10 / 7 d | simulado lançado depois do aceite |
| Marcha de leitura | páginas dos últimos 7 dias 30% ou mais abaixo dos 7 anteriores, que tinham 30+ | 60 / 120 / 200 páginas em 7 d | páginas anotadas (6.39) |
| Fincar bandeira | 3+ assuntos Iniciados há 14 dias ou mais | 1 / 2 / 4 deles Finalizados, em 10 d | a lista é fixada na oferta; no aceite sai o que já foi finalizado (6.40) |

#### Lendários de 2027
Meta única para todo nível, sem aceite, troca, recusa ou punição, também no Modo Atraso, um conjunto por concurso. Passada a data, o brevê não pode mais ser ganho.

| Nome | De / até | Meta (todas as partes) |
|---|---|---|
| Alvorada | 10/01 a 23/01 | 10 dias estudados e 20h |
| Plantão da folia | 06/02 a 10/02 | 5 dias estudados seguidos e 10h |
| Tiradentes | 01/04 a 21/04 | 21h e 210 questões |
| Campanha de inverno | 01/07 a 31/07 | 1.000 questões |
| Sete de setembro | 01/09 a 07/09 | 7 dias seguidos com 1h ou mais |
| Última guarda | 20/12 a 31/12 | 10 dias estudados e 1 simulado |

Valem os registros com dia de estudo dentro das datas **e gravados até o fim do último dia** (o simulado, pela data e pela gravação). Conta desde a abertura, mesmo que o app só o mostre depois: a linha é criada quando o lendário está aberto ou quando já fechou com a meta cumprida.

#### Telas
No Início, nesta ordem: o lendário aberto e não ganho (com o progresso de cada parte), o da semana e o da queda ("Segundo desafio da semana · o Coruja viu uma queda"). Cada cumprido ainda não visto abre a janela do brevê, um depois do outro.

- **EX-65** Contabilidade com 18% em 22 questões, nível Médio: "45 questões de Contabilidade em 5 dias, com 60% líquido", 40 min do mentor.
- **EX-66** Mesma semente e mesmos candidatos dão o mesmo desafio; a troca nunca devolve o que saiu.
- **EX-67** 45 questões com 58%: não cumpriu. 60 questões com 60%: cumpriu.
- **EX-68** 70 min do mentor aceitos na quarta, prazo de 4 dias: dois blocos de 35 min, em dias diferentes. Com 20 min de teto, um bloco de 20. Com 10, nenhum.
- **EX-213** O desafio guarda a dificuldade do nível em que nasceu (Fácil 1, Médio 2, Difícil 3). Trocar o nível do mentor depois não muda as estrelas do brevê.

As matérias extras (6.33) geram "Acerto de contas" e "Olho vivo", como as do edital (`mentoria.ts`: as matérias vêm de todas as não excluídas). Só o "Terreno novo" não as conta (`mentoria.ts`: a contagem de tópicos novos deixa de fora os de `TOPICOS_DAS_EXTRAS`). Desafio oferecido ou aceito para uma extra que é excluída é retirado como recusado, sem punição.
- **EX-323** 5 dias parado, com 6 dias estudados antes: há Rota de volta. Com 3 dias parado, ou só 3 estudados antes, não.
- **EX-324** Contabilidade de 71% para 58%, Médio: 45 questões em 7 dias, com 71%. De 60% para 51% não aparece.
- **EX-325** Média de 14h05 e última semana de 8h30: 14h em 7 dias. Com 10h na semana, ou 34 dias de uso, não.
- **EX-326** 4 blocos atrasados e 11 à frente, Médio: 9 blocos. No Ciclo não existe.
- **EX-327** Cada dificuldade aparece no limite da tabela e não antes dele.
- **EX-328** Nunca se pede mais do que existe: 3 matérias paradas no Difícil pedem 3.
- **EX-329** O oferecido na semana de 03/01 não volta em 24/01; volta em 31/01.
- **EX-330** A vaga da queda só leva os quatro de queda; no Modo Atraso, só a Rota de volta, e a vaga da semana fica vazia.
- **EX-331** Alvorada: 10 dias de 2h cumprem; 10 dias de 1h não (faltam as horas).
- **EX-332** Sete de setembro com 59 min no dia 4: a sequência é de 3.
- **EX-333** A migração põe os desafios antigos na vaga da semana.
- **EX-334** Com queda há duas ofertas na semana, diferentes, e não três.
- **EX-335** Cada desafio novo conta só o feito depois do aceite.
- **EX-336** Alvorada cumprida entre os dias 10 e 19 é ganha, mesmo vista só no dia 19.
- **EX-337** Lançar depois do dia 23 dias de dentro do prazo não ganha.

As matérias extras (6.33) entram nos desafios de matéria, como as do edital (`mentoria.ts`: as matérias vêm de todas as não excluídas). Terreno novo, o percentual do edital da Prova de fogo e Fincar bandeira não contam os assuntos delas. Matéria ou assunto excluído (também o que sai ao corrigir o edital): o desafio dele, oferecido ou aceito, sai como recusado, sem punição; numa lista, basta um item.

### 6.26 Dossiê
O dossiê diz quais tópicos do edital mais caem. É um arquivo que a pessoa importa, um por concurso: **nenhum vem com o app nem fica no repositório**, e os editais embutidos não têm incidência. Regra pura em `core-engine` (`dossie.ts`); o arquivo guardado fica no banco do concurso (tabela `dossie`). Prévia: `docs/design/previas/dossie/`. Exemplo abreviado:

```json
{
  "formato": "delogocon-dossie/1",
  "concurso": "pf-agente",
  "editalVersao": "agente-pf-2025-verticalizado",
  "topicos": [
    { "id": "informatica-1", "incidencia": "alta", "documento": "Dossiê Exemplo", "pagina": "1", "tema": "Tema exemplo" }
  ],
  "itensPorMateria": { "informatica": 36 },
  "notaDoPeso": "De onde vêm os itens por matéria."
}
```

1. **Ler**: até 900 KB em UTF-8. Aceita BOM e o JSON dentro de uma cerca de código, com ou sem texto em volta dela. "Média", maiúsculas e página como número são normalizados. O arquivo com erro é recusado inteiro, com todos os erros de uma vez, e nada muda.
2. **Tópico**: `id`, `incidencia` (`alta`, `media` ou `baixa`) e `documento` são obrigatórios; `pagina` e `tema`, opcionais. Documento e página não podem ter dois-pontos seguidos de espaço, que separam o tema na fonte ("Dossiê Exemplo, p. 1: Tema exemplo"). Tópico repetido é erro; tópico que não existe no edital é listado e fica de fora.
3. **Itens por matéria** (opcional): cobrem todas as matérias, são inteiros de 0 em diante e fecham com os itens de cada bloco; pedem `notaDoPeso`. Sem eles valem os do edital.
4. **Versão do edital** diferente da do app é só um aviso.
5. **Conferir** compara com o dossiê guardado (novos, alterados, retirados, sem mudança e itens por matéria) e não grava. Mudar só a fonte conta como alterado.
6. **Guardar** confere de novo e troca o dossiê inteiro, a incidência e os itens numa transação só. **Retirar** desfaz. Nos dois casos, `incidencia_usuario` não muda.
7. **Ao abrir o concurso**, o dossiê guardado é aplicado sobre o edital do app. O que não serve mais (tópico que sumiu, itens que não fecham, linha estragada) é ignorado: o concurso sempre abre.

- **EX-75** Arquivo válido do concurso aberto: aceito, sem avisos.
- **EX-76** Dossiê de "conc-y" com "conc-x" aberto: "Este dossiê é do concurso "conc-y", e o aberto é "conc-x".".
- **EX-77** Tópico fora do edital: descartado e listado; os outros valem.
- **EX-78** Bloco I de 10 itens com 7 + 4: "Bloco I: os itens somam 11, e o edital tem 10.". Com 7 + 3, aceito.
- **EX-79** Aplicar troca a incidência inteira: o tópico que o dossiê não cita fica sem dado, e o resto do edital não muda.
- **EX-80** Antes a1 alta, a2 alta e b1 média; depois a1 baixa, b1 média e c1 alta: 1 novo, 1 alterado, 1 retirado, 1 sem mudança.

**Na web**, quem traz o dossiê é a publicação do administrador (4.16): a página lê o do concurso aberto ao abrir, ao trocar de concurso e a cada conferência de acesso, e o entrega ao banco se for diferente do guardado. Só remove o guardado quando o servidor confirma que não há dossiê publicado; sem resposta, vale o guardado. O item 7 acima vale igual: publicado que não serve mais é ignorado.

### 6.27 Acesso na web
Na web, só usa o app quem entrou com Google e foi liberado. Regra pura em `core-engine` (`acesso.ts`): recebe a resposta do servidor, a última conferência guardada e o "agora". Desenho: `docs/superpowers/specs/2026-12-21-web-etapa-2-login-design.md`. O Windows não tem login.

| Resposta do servidor | Resultado |
|---|---|
| Liberada, ou administrador em qualquer situação | Abre e renova a conferência |
| Pendente | **Aguardando liberação**; apaga a conferência |
| Bloqueada | **Acesso bloqueado**; apaga a conferência |
| Sem cadastro, ou login recusado | **Entrar**; apaga a conferência |
| Sem resposta (rede) | Abre se a última conferência tem até **7 dias**; senão **Precisa de internet** |

- Falha de rede nunca é tratada como bloqueio, e bloqueio nunca é tratado como falha de rede.
- O acesso é conferido ao abrir, ao voltar a internet e a cada **1 hora** com o app aberto (inclusive ao voltar para a aba).
- Se o bloqueio, a remoção, a saída ou a troca de conta chegar com o app aberto, o app grava o que falta, fecha o banco e só então troca de tela. O texto que não gravar aparece na tela para copiar.
- **Sair** envia o que falta e apaga deste aparelho os registros e as preferências da conta; eles voltam da nuvem ao entrar (6.28). Só apaga o que a nuvem confirmou. Bloqueio, remoção e troca de conta em outra aba fecham o app sem apagar nada.
- Cada conta tem os próprios bancos e preferências (`<uid>/...`). Os da etapa 1 (`local`) não passam para a conta e não são apagados.
- Sem cadastro, o pedido só é criado quando a pessoa clica em "Entrar com Google".
- **Política da página:** o navegador só deixa o app falar com o próprio site, o login e o Firestore do Firebase e, para a agenda (6.32), `https://www.googleapis.com`. Qualquer outro endereço é bloqueado.
- A tela **Entrar** resume o que o app guarda da pessoa e abre o texto completo (6.29).

- **EX-81** Liberada abre e renova a conferência.
- **EX-82** Sem resposta, vale por 7 dias desde a última conferência.
- **EX-83** Bloqueio vale na hora, e ficar sem internet depois não reabre.
- **EX-84** Sem cadastro ou sem login volta para Entrar.
- **EX-85** Administrador abre em qualquer situação.
- **EX-86** Pendente aguarda.

### 6.28 Nuvem dos registros (só na web)
Os registros de cada pessoa sobem para a conta dela no Firestore e descem em outro aparelho. Regra pura em `core-engine` (`nuvem.ts`): recebe o estado deste aparelho, o que está na nuvem e o "agora". Desenho: `docs/superpowers/specs/2026-12-22-web-etapa-3-nuvem-design.md`.

**Ao abrir**, para cada concurso. O aparelho lembra a versão da nuvem de onde partiu (`base`) e se há mudança da pessoa por enviar:

| Situação | Resultado |
|---|---|
| Registros salvos por uma versão mais nova do app | **Há uma versão nova do app** (conferido antes de tudo) |
| A nuvem é mais nova, e nada mudou aqui; ou este aparelho está vazio | Baixa |
| Só este aparelho mudou, ou a nuvem foi apagada à mão, sem marca (6.29) | Envia |
| Nada mudou | Abre |
| Os dois mudaram | **Qual dos dois vale?** |

- Só conta como mudança o que a pessoa faz. O que o app faz sozinho ao abrir sobe junto com a próxima mudança dela.
- Falha de rede nunca é tratada como nuvem vazia: com registros aqui, abre com eles; sem registros, **Não consegui buscar os seus registros**.

**A vez.** A conta fica aberta em um aparelho por vez.

| Situação | A vez |
|---|---|
| Ninguém está com ela, ou é deste aparelho | Livre |
| De outro aparelho, com sinal há até **10 minutos** | Ocupada: **Aberto em outro aparelho**, com "Usar aqui" |
| De outro aparelho, sem sinal há mais de 10 minutos | Livre |

Quem está com o app aberto renova a vez a cada **3 minutos**.

**O envio** sai 20 segundos depois da última mudança, no máximo 5 minutos depois da primeira, com pelo menos 3 minutos entre dois envios.

**As cópias.** Cada concurso tem três conjuntos de partes na nuvem (`a`, `b`, `c`): um é o atual, outro é a cópia guardada, e o envio usa o que sobra. Só depois de tudo gravado o atual é trocado, se a versão ainda for a esperada. O lado não escolhido, ou o que havia antes de carregar um backup (6.35), vira a cópia guardada, uma por concurso; voltar a ela troca as duas.

**Na tela.** A barra do topo diz a situação (**Salvo**, **Falta enviar**, **Enviando…**, **Sem internet**, **Não enviou**), e o cartão **Conta** traz **Tentar agora** e a **Cópia guardada**. "Salvo" só aparece com o servidor confirmando. Quem perde a vez vê **O DelogoCon passou para outro aparelho**, com o que faltava enviar guardado no aparelho. Banco que não abre oferece **Trazer da nuvem**.

**Sair** envia tudo e só então apaga deste aparelho. Sem confirmação em 30 segundos, avisa **Ainda falta enviar**, e **Sair mesmo assim** mantém os registros para subirem na próxima entrada. O tempo ainda por registrar no cronômetro nunca é apagado.

- **EX-87** A nuvem é mais nova e nada mudou aqui: baixa.
- **EX-88** Só este aparelho mudou: envia.
- **EX-89** Nada mudou: nada a fazer.
- **EX-90** Os dois mudaram, ou o banco é de antes da nuvem: a pessoa escolhe.
- **EX-91** Um lado vazio: baixa ou envia; banco recém-criado, sem mudança da pessoa, não sobe.
- **EX-92** Salvo por uma versão mais nova do app: pede para recarregar, em qualquer caso.
- **EX-93** A vez vale por 10 minutos sem sinal; com 10 minutos e 1 milésimo, está livre.
- **EX-94** Mudança única: envia em 20 s. Mudando sem parar: em 5 min. Enviou há 10 s: espera completar 3 min.
- **EX-95** Primeiro envio no conjunto `a`, o segundo no `b`; guardando o anterior, sobra o `c`. Voltar à cópia troca as duas.
- **Revisões marcadas (6.4)** entram na comparação dos dois lados como uma contagem ("3 revisões marcadas"): o app não as refaz sozinho.
- **Matérias extras (6.33)** também entram como contagem: "2 matérias extras" (acrescentadas ou renomeadas), "40 assuntos de matérias extras" (acrescentados ou renomeados) e "1 matéria extra excluída" (a que tinha registro). Renomeada em um lado, conta nos dois, cada um com o seu nome. A excluída sem registro some do banco: aparece só no lado que ainda a tem.
- **Concursos da pessoa (6.34):** vão nas vagas `meu-1` a `meu-5`, com as mesmas regras dos outros. A tela de conflito mostra o nome do concurso de cada lado. Vaga excluída sobe como vazia: o outro aparelho recebe a exclusão e não a desfaz.
- **Baralhos do Anki (6.36):** sobem à parte, em `baralhos/{uid}`, com fila e prazo próprios, para não atrasar o envio do estudo. Não entram na comparação dos dois lados.
- **Lado sem nada a mais:** "Nada a mais deste lado. Mudou só a configuração, ou algo foi excluído." O que foi apagado não deixa marca, então a tela não afirma que mudou só a configuração.

---

### 6.29 Apagar os próprios dados (só na web)
Cada pessoa apaga os próprios registros e a própria conta em **Configurações > Conta**, em **Aguardando liberação** ou em **Acesso bloqueado**. Regra pura em `core-engine` (`marca.ts`). Desenho: `docs/superpowers/specs/2026-12-22-privacidade-design.md`. Prévia: `docs/design/previas/privacidade/`.

Inclui os concursos que ela criou (6.34), com o rascunho da leitura guardado no aparelho. Inclui também a ficha, as conversas (para os dois lados) e a lista de quem ela não recebe (6.37), apagadas antes dos registros e do login. Inclui os baralhos do Anki (6.36), no aparelho e na nuvem: o índice sai no mesmo lote da marca, e as partes em seguida.

| Quem | Registros (nuvem e este aparelho) | Cadastro | Login no Firebase |
|---|---|---|---|
| Liberada ou aguardando | Apaga | Apaga | Apaga |
| Bloqueada | Apaga | **Fica** | **Fica** |
| Administrador | Apaga | Não tem | **Fica** |

- **A marca:** `apagados/<uid>`, com a hora do servidor (`em`) e se o login saiu (`login`: `sai` ou `fica`). Sem nome, e-mail nem registro. Lê-se sem login, só por quem sabe o identificador. Havendo marca, só toma a vez de gravar quem conhece a data dela, mesmo que outro aparelho já tenha recriado os registros.
- **A ordem:** digitar APAGAR e confirmar a conta no Google; num lote só, gravar a marca e apagar o registro principal e o cadastro; fechar o app; apagar as partes na nuvem, a cópia deste aparelho (inclusive o tempo do cronômetro por registrar) e, por fim, o login.
- "Seus dados foram apagados" só aparece com tudo confirmado. Parou no meio: **Falta terminar de apagar**, e o app termina ao reabrir. Sem resposta do servidor, o app confere a marca antes de dizer se apagou, e não diz que nada foi apagado enquanto o pedido puder chegar. Quem sai da conta com a limpeza no meio lê, em **Entrar**, que falta terminar.
- **Outros aparelhos:** ao abrir com internet, e com o app aberto em até 3 minutos ou ao voltar para a aba, apagam a cópia deles.
- Falha de rede nunca é tratada como marca, nem como falta dela.
- **Google Agenda** (6.32): apagar não alcança a agenda no Google. Com ela ligada no concurso aberto, a janela avisa e leva a **Desligar**; a dos outros concursos se desliga em cada um.
- **Limites:** aparelho que nunca mais abrir o app com internet continua com a cópia. O Firebase guarda registros técnicos do login por até 180 dias.

| Marca no servidor | Neste aparelho | O que faz |
|---|---|---|
| Sem resposta, ou nenhuma | Tanto faz | Segue |
| Login apagado, mas ainda válido aqui | Tanto faz | Termina a limpeza |
| Data já conhecida | Tanto faz | Segue: os registros são de depois |
| Data desconhecida | Com registros | Apaga a cópia daqui |
| Data desconhecida | Vazio | Aprende a data |

- **EX-96** Sem resposta, nada é apagado.
- **EX-97** Marca que o aparelho não conhece: apaga a cópia daqui.
- **EX-98** Marca já atendida: os registros feitos depois ficam.
- **EX-99** Aparelho vazio só aprende a data.
- **EX-100** Login ainda válido com marca "sai": falta terminar.
- **EX-101** O login fica para quem está bloqueado e para quem administra.

### 6.30 Cronômetro: situação pelos instantes (só na web)

O que fica guardado são escolhas e instantes. A situação (parado, estudando, pausado, encerrado, descansando ou esperando), o tempo estudado e o número do mostrador saem deles e do "agora"; nenhum temporizador muda o estado. Fechar a aba, recarregar ou bloquear o celular não muda a conta.

- O descanso nunca entra no tempo estudado. No Pomodoro ele começa sozinho quando o estudo acaba, não pausa, e depois dele o relógio **espera a pessoa** tocar em **Voltar ao estudo** (que também encurta um descanso).
- O Regressivo para em 00:00. **+5 min** e **+10 min** contam a partir do clique.
- **Concluir bloco** vale a qualquer momento e grava um registro só, com a soma dos tempos de estudo. Menos de 1 minuto não se registra.
- Um relógio do aparelho atrasado nunca gera tempo negativo.

- **EX-117** Livre, alvo de 60, 75 min corridos: mostra 1:15:00 e "+15:00"; registra 75.
- **EX-118** Livre sem alvo, 75 min: mostra 1:15:00, sem "faltam"; registra 75.
- **EX-119** Regressivo de 60, concluído com 20:00 na tela: registra 40.
- **EX-120** Regressivo de 60 esquecido por 3 horas: mostra 00:00; registra 60.
- **EX-121** Regressivo de 60 encerrado às 9h00; às 9h30, "+10 min": acaba às 9h40; registra 70.
- **EX-122** Regressivo de 60 iniciado às 8h00, pausado das 8h20 às 8h35: acaba às 9h15; registra 60.
- **EX-123** Pomodoro 25/5 iniciado às 8h00: às 8h27, descanso com 03:00 na tela e 25 min estudados.
- **EX-124** O mesmo, às 9h00, sem ninguém tocar: esperando, 25 min estudados.
- **EX-125** Pomodoro 25/5 com dois estudos completos e 10 min do terceiro: um registro de 60 min.
- **EX-126** Descanso de 5 min encurtado aos 2: o segundo estudo começa na hora, e o descanso não entra no registro.
- **EX-127** App fechado às 8h10 e reaberto às 8h28: descanso com 02:00 na tela, 25 min estudados.
- **EX-128** Pomodoro 25/5 iniciado às 8h00, pausado das 8h10 às 8h20: o descanso começa às 8h35.
- **EX-129** Card com 40 min pendentes aberto no Regressivo: começa em 40:00.

### 6.31 Horários fixos (só na web)

Desenho em `docs/superpowers/specs/2026-12-23-horarios-fixos-design.md`.

- É opcional. Em vez de quantos minutos, a pessoa informa **em que horas** estuda em cada dia da semana: de 0 a 4 faixas, com começo e fim de 5 em 5 minutos e pelo menos 30 min cada. Dia sem faixa é dia sem estudo. Faixas do mesmo dia não se cruzam; encostadas, valem como uma. Uma faixa termina até 24:00.
- **O tempo do dia é a soma das faixas**, e é ele que avaliação, Modo Atraso, Painéis, desafios e Ciclo continuam usando. Voltar a Quantidade por dia mantém esses minutos e guarda as faixas.
- **A hora é calculada, nunca gravada:** sai das faixas do dia e da ordem dos blocos. Mover um bloco ou mudar uma faixa acerta as horas sozinho.
- **Como os blocos entram:** bloco não atravessa faixa; cada faixa recebe blocos inteiros e, se sobrarem 30 min ou mais, um menor. A Arena ocupa o fim da última faixa em que couber. Os reforços entram primeiro, no começo da primeira faixa em que couberem, e no dia em que vencem só serve faixa que termine antes do prazo. A ordem do dia manda; só se algum ficasse de fora o app tenta de novo, encaixando os reforços (o que vence antes primeiro) e os maiores, sem tirar a hora de quem a ordem do dia já atendia. Teoria e questões do mesmo bloco ficam juntas, e só se separam se o par não couber em faixa nenhuma. As questões de um assunto não ganham hora antes da teoria dele no mesmo dia, salvo se isso deixasse um bloco de fora. Os blocos do tempo do mentor entram por último e não tiram a hora de outro.
- **Sem horário:** o bloco que não couber continua no dia, no fim da lista, marcado; os outros não mudam de hora.
- **Hoje:** o que é montado, refeito ou posto no dia hoje só usa o tempo que ainda resta das faixas.
- **Quem chega a um dia já montado** (card movido, vindo da bandeja ou criado depois): ninguém perde a hora por causa dele nem vai para uma que já passou, e o que foi feito não sai do lugar; se isso fosse acontecer, ele vai para o fim e, sem espaço, fica sem horário. O reforço que chega passa na frente do que ainda não começou. Matéria que a troca de horário separou não é juntada de novo.
- **No dia:** bloco que passou da hora continua pendente e pode ser feito a qualquer momento; só vira "não cumprido" quando o dia acaba. Terminar antes ou depois não mexe nos seguintes.
- **Trocar de horário:** dois blocos pendentes do mesmo dia trocam de lugar, na ordem das horas. A lista oferece os que cabem um na faixa do outro, sem mudar mais ninguém de faixa, e cuja hora ainda não passou; o que a trava didática (6.5) recusa aparece e explica por quê ao ser escolhido. Teoria e questões do mesmo bloco trocam juntas. A escolha pode separar blocos da mesma matéria.
- **Mudar as faixas** vale na hora, de hoje em diante, sem trocar o dia nem o tamanho dos blocos. Se algum ficar sem horário, a tela diz quantos e oferece **Refazer cronograma**; nada é refeito sem pedido. Dia passado não muda e não mostra hora planejada.
- **Ciclo** não tem hora marcada: só a soma das faixas é usada. **Revisões marcadas** somam por cima e aparecem em "Sem hora marcada". **Aprofundamento** só aparece se uma faixa tiver 30 min ou mais sem bloco.

Nos exemplos, salvo indicação, a segunda tem 06:00–07:30 e 19:00–21:00, a Arena tem 15 min e os blocos têm 1h.

- **EX-130** Segunda → 3h30 disponíveis.
- **EX-131** Segunda sem reforços → 06:00–07:00, 07:00–07:30, 19:00–20:00, 20:00–20:45 e Arena 20:45–21:00.
- **EX-132** Com blocos de 2h → 06:00–07:30 e 19:00–20:45.
- **EX-133** Com um reforço de 30 min → reforço 06:00–06:30, bloco 06:30–07:30; a noite não muda.
- **EX-134** Faixas 18:00–18:45 e 20:00–21:30, sem Arena; blocos de 60, 45 e 30, nesta ordem → 20:00–21:00, 18:00–18:45 e 21:00–21:30.
- **EX-135** Faixas 06:00–07:30 e 19:00–20:00, sem Arena; blocos de 60 e 90, nesta ordem → o de 90 às 06:00 e o de 60 às 19:00, porque na ordem o de 90 ficaria de fora.
- **EX-136** Mais um bloco de 60 na segunda de EX-131 → ele fica sem horário, e os outros quatro mantêm a hora.
- **EX-137** Às 10:00, com o bloco das 06:00 por fazer → "era às 06:00", pendente; o próximo é o das 19:00, em 9h.
- **EX-138** O bloco das 06:00 terminado às 06:40 → o seguinte continua às 07:00.
- **EX-139** Trocar a faixa 06:00–07:30 por 07:00–08:30 → os blocos da manhã passam a 07:00 e 08:00; a segunda passada não muda.
- **EX-140** 19:00–21:00 com 20:30–22:00 → recusado; com 21:00–22:00 → aceito, como uma faixa de 3h; 22:00–01:00 → recusado, com a explicação de dividir em dois dias.
- **EX-141** Voltar a Quantidade por dia → a segunda fica com 210 min.
- **EX-142** Duas revisões marcadas na segunda → as horas dos blocos não mudam; elas aparecem em "Sem hora marcada".
- **EX-143** Trocar o bloco das 19:00 (1h) com o das 20:00 (45 min) → o de 45 às 19:00 e o de 1h às 19:45.
- **EX-144** Cronograma criado na segunda às 15:00 → blocos 19:00–20:00 e 20:00–20:45; nada de manhã.
- **EX-145** Bloco de 60 do tempo do mentor, primeiro na ordem da segunda de EX-131 → ele fica sem horário, e os outros quatro mantêm a hora.
- **EX-146** Reforço de 30 min que vence na segunda às 08:00 → 06:00–06:30; se vence às 06:20, fica sem horário.
- **EX-147** Faixas 06:00–06:45 e 19:00–20:30, sem Arena; teoria de 60 e questões de 30 do mesmo assunto → 19:00–20:00 e 20:00–20:30, e não questões às 06:00.

### 6.32 Google Agenda (só na web)

Desenho em `docs/superpowers/specs/2026-12-23-google-agenda-design.md`; prévia em `docs/design/previas/agenda/`. Regra pura em `core-engine` (`agenda.ts`). As chamadas ao Google saem da página, sem servidor.

- É opcional, por concurso, e precisa de horários fixos (6.31) num planejamento Por dia. O quadro **Google Agenda**, em Configurações, liga, atualiza e desliga.
- **A agenda é só do app:** ele cria **DelogoCon · PF** (a sigla do concurso) na conta com que a pessoa entrou. A permissão é `calendar.app.created`, que só alcança agendas criadas pelo app: os outros compromissos ficam fora do alcance. Nenhuma permissão mais larga é pedida.
- **O que vira evento:** cada bloco com hora (teoria e questões do mesmo bloco, um evento só); a Arena e as revisões marcadas (de dia inteiro, sem lembrete), se incluídas. Bloco sem horário não vai, e o quadro diz quantos. Título "Português · Crase"; na descrição, as partes, os minutos e o endereço do app. Notas, erros e desempenho não vão.
- **Período:** de hoje a 28 dias, sem passar do fim do cronograma. Dia passado não é tocado.
- **Só de ida.** Antes de mudar algo, o app lê na agenda dele os eventos de hoje em diante com a sua marca, compara e só então cria, corrige e retira. Evento mudado ou apagado no Google volta ao lugar. Evento que a pessoa criou nessa agenda não é tocado.
- **A chave de acesso** vale cerca de 1 hora e fica só na memória da página: não vai para o banco, a nuvem, o armazenamento do navegador nem mensagem de erro.
- **A janela do Google só abre num clique.** Com a chave válida, as mudanças do cronograma seguem sozinhas 5 segundos depois. Sem ela, o Cronograma e Configurações avisam que a agenda está atrasada. O aviso também aparece com menos de 7 dias enviados pela frente, salvo no fim do cronograma.
- **Um envio por vez.** Sair, trocar de concurso ou perder a vez para outro aparelho interrompe entre um pedido e outro e esquece a chave.
- **Quando falha:** o que já foi está certo, e **Continuar** parte do que está no Google, sem repetir. Só o "devagar" do Google é repetido sozinho, até 5 vezes. Depois de uma falha, nada é enviado sem outra mudança ou um clique.
- **Registros trocados por outra cópia** (voltar à guardada ou escolher um lado, 6.28): o envio que ela guarda pode não ser o último que o Google recebeu, e a agenda passa a atrasada até a próxima atualização.
- **Agenda excluída no Google:** o app oferece **Criar de novo** ou **Desligar**. O Google ainda responde por alguns minutos como se ela existisse; o app só percebe depois disso.
- **Sem horários fixos** (ou no Ciclo) com a agenda ligada: o app avisa e oferece **Retirar da agenda** os eventos de hoje em diante.
- **Desligar** pergunta: excluir a agenda do Google, com o passado, ou deixar como está. A permissão se retira na Conta Google.

Nos exemplos, hoje é segunda, 04/01, com os horários de EX-131.

- **EX-148** Bloco com teoria de 40 e questões de 20 às 06:00 → um evento, 06:00–07:00, com as duas partes na descrição.
- **EX-149** A segunda inteira, com a Arena → cinco eventos; sem a Arena, quatro.
- **EX-150** Revisão marcada para 06/01 → evento de dia inteiro nesse dia; com a opção desmarcada, nenhum.
- **EX-151** Bloco sem horário → nenhum evento, e "1 bloco ficou sem horário e não foi enviado".
- **EX-152** Cronograma até 30/04 → enviado de 04/01 a 31/01 (28 dias). Cronograma até 15/01 → até 15/01.
- **EX-153** Atualizar duas vezes sem mudar nada → a segunda não cria, corrige nem retira nenhum evento.
- **EX-154** Trocar os blocos das 06:00 e das 19:00 de lugar → dois eventos corrigidos, nenhum criado.
- **EX-155** Refazer que tira 3 blocos e cria 2 → 3 retirados e 2 criados. Um evento da própria pessoa na mesma agenda não muda.
- **EX-156** Atualizar na quarta → os eventos de segunda e terça não mudam.
- **EX-157** Queda depois de 34 de 96 → a próxima atualização cria os 62 que faltam, sem repetir.
- **EX-158** Bloco das 23:00 às 24:00 → termina às 00:00 do dia seguinte.
- **EX-159** Mudança só depois do período enviado → sem aviso de desatualizada.
- **EX-160** Enviado até 31/01 e hoje é 26/01 → "A agenda vai só até 31/1"; se o cronograma também acaba em 31/01, sem aviso.

### 6.33 Matérias extras (só na web)

Desenho em `docs/superpowers/specs/2026-12-26-materias-extras-design.md`; prévia em `docs/design/previas/materias-extras/`. Regras puras em `core-engine` (`extras.ts`); acrescentar, renomear, assuntos e excluir em `database` (`extras.ts`); canais em `servicos`. O catálogo é `data/catalogo-materias.json`, lido por `packages/servicos/src/catalogo.ts`.

- A pessoa acrescenta ao planejamento matérias que o edital aberto não tem, do catálogo (71 nomes) ou digitadas, com assuntos ou sem. Cada extra é uma matéria do banco do concurso presa ao bloco reservado `extras` (0 itens, fora das telas do edital). "É extra" tem uma fonte só: `block_id = 'extras'`.
- **Fatia:** uma só para todas as extras juntas, de 5% a 50%, de 5 em 5, padrão 20%. Fica no planejamento e vale para os próximos cronogramas, até criar outro. Só vale com pelo menos uma matéria do edital e uma extra marcadas.
- **Nome:** de 2 a 80 letras. Não repete, sem contar acento e maiúscula, matéria do edital nem outra extra. Até 20 extras por concurso.
- **No concurso da pessoa (6.34)** a comparação é com o edital dele, e **Corrigir edital** recusa matéria com o nome de uma extra em uso.
- **Assuntos:** até 300 por matéria. O limite de 200 letras vale só para os digitados: o título copiado de um edital entra inteiro. Os assuntos prontos vêm só dos editais que o app traz (`assuntosDe`, `catalogo.ts`), e deles só o título e a lei seca são copiados (`assuntosDaFonte`). Linha vazia ou repetida é ignorada, e a tela diz quantas entraram (EX-183). Os assuntos são copiados ao acrescentar; mudar o edital de origem depois não mexe neles.
- **Matéria que o edital já tem:** ao acrescentar e ao renomear, o serviço (`tratadores.ts`, `exigirForaDoEdital`) recusa um nome que o catálogo marca como coberto pelo edital aberto, com "… já está no seu edital." (na PF, "Direito Penal"). Na janela, os nomes do catálogo que o edital aberto já cobre aparecem desligados, com "já está no seu edital", e um nome digitado que é matéria do edital aparece com "… já está no seu edital." (`adicionar-materias.tsx`). Por último, o banco (`conferirNome`, `database/extras.ts`) recusa qualquer nome igual ao de uma matéria do edital, com "… já está no edital." (EX-179). Na PF, "Direito Processual Penal" fica, porque o edital da PF traz só parte dela.
- **Nível:** de 1 a 4, começando em 1 ("Nunca vi"). Entre as extras, quem tem nível mais baixo recebe mais.
- **Situação (6.40):** o assunto de uma extra também tem Não iniciado, Iniciado e Finalizado. As regras de excluir daqui não mudam.
- **Sem assuntos:** o Mentor alterna estudo e Questões da matéria: o último bloco concluído decide qual vem a seguir, de um cronograma para o próximo e entre os dois modos.
- **Nome excluído de volta:** acrescentar um nome já excluído traz a matéria de volta com o nome antigo, aplica o nível escolhido agora e acrescenta os assuntos novos sem repetir os que já estavam (EX-180).
- **Novo planejamento** sempre abre com as extras marcadas.
- **Por Edital:** acrescentar por ali não muda o cronograma em andamento. A tela avisa que a matéria entra no próximo planejamento e oferece **Novo planejamento**.
- **Porcentagens dos grupos:** a do Edital e a das Extras saem dos totais de cada grupo, então podem diferir em 1 ponto da soma das linhas (6.16).
- **Prontidão (6.12):** cobertura e constância contam só o edital (EX-181); sequência, horas e a divisa Constância contam tudo.

**Divisão do tempo.** `s(d)` das matérias do edital não muda. Com a fatia `φ` e pelo menos uma matéria do edital e uma extra marcadas:

```
S_edital = Σ s(d) das matérias do edital marcadas
s(x)     = S_edital · φ/(1 − φ) · fatorNivel(ℓx) / Σ fatorNivel das extras marcadas
```

- **No Cronograma, em dois passos:** primeiro o total de blocos é dividido entre edital e extras (`φ` do total, arredondado); depois cada grupo divide os seus pelo maior resto. Assim, em geral, acrescentar uma extra não muda o que é do edital. `dividirComFatia` (`core-engine/src/extras.ts`) ainda garante ao menos 1 bloco a cada lado quando há 2 ou mais, e passa para o outro grupo o que não cabe no máximo por matéria; por isso a parte do edital pode mudar nesses casos. O Resumo avisa quando o resultado difere do pedido (`avisoDaFatia`, `contas.ts`). **No Ciclo,** cada matéria arredonda para meia hora (6.17), e a soma das extras pode variar um pouco.
- Sem extra marcada, nada muda em relação a hoje. Só com extras marcadas, a fatia não vale e tudo se divide pelo `fatorNivel`.
- Fora da divisão (Briefing, Modo Atraso, desafios), a extra usa o menor peso entre as matérias do edital, para nunca passar na frente do foco com o mesmo nível e tipo. O reforço segue a régua normal e não sobe de nível por "peso alto" (EX-182).
- Ajustar uma linha no Resumo segue a regra de quem cede (6.16), sem separar edital e extras. **Recalcular** volta à fatia.

**Onde a extra conta e onde não conta**

| Conta | Não conta |
|---|---|
| Cronograma, Ciclo, Google Agenda | Nota projetada, prontidão e nota de corte |
| Cronômetro, registros, revisões e reforços | Placar do simulado |
| Bizu, caderno de erros, Arena | Página Concurso e dossiê |
| Horas, sequência, Padrão de Erros, avaliação do Coruja | % do edital e previsão da primeira passada |
| Divisas de horas, questões, pontaria etc. | Divisa **Edital** (tópicos concluídos) e o desafio de tópicos novos |

**Excluir matéria.** Só extra. A janela mostra o que sai e o que fica antes de confirmar.

1. Saem os blocos pendentes, os reforços abertos e as revisões marcadas dela. Os desafios oferecidos ou aceitos para ela são retirados como recusados, sem punição.
2. Se não houver nada registrado, ela é apagada com os assuntos.
3. Se houver estudo, erro, card ou Bizu, ela só sai das listas e do plano: o que foi feito continua com o nome no Histórico e nos Painéis, e também no caderno de erros e em Bizus, onde houver (a janela de excluir diz só esses lugares). Os cards dela saem da fila da Arena, da lista de Cards e das contagens, e voltam com a matéria (`arena.ts`, `d.excluida = 0`). Um card parcialmente estudado no Cronograma fica como não cumprido, com os seus minutos, e não aceita mais estudo.
4. O tempo que sobra no cronograma fica livre, e a tela oferece **Refazer cronograma**. No Ciclo, as sessões dela que não têm estudo saem da volta; a que foi estudada em parte fecha como concluída, parcial, e não some (`extras.ts`, `parcial = 1`).
5. Se for a única do planejamento em uso, não exclui e diz por quê.
6. Só a matéria com tempo ainda não gravado (cronômetro correndo, pausado ou à espera da bateria) é bloqueada; uma apenas escolhida, sem tempo, pode ser excluída (`excluir-extra.tsx`). Tempo guardado em outro aparelho para uma matéria excluída pode ser movido para outra matéria.

**Excluir assunto.** Assunto com estudo, erro, card ou Bizu não é excluído, e a tela diz o motivo; dá para renomear.

**Edital novo que passa a ter a matéria:** as duas ficam, e a pessoa exclui a extra quando quiser. O app não junta sozinho.

Exemplos (com 15 blocos e as matérias do EX-11, salvo quando dito):

- **EX-174** Mais Administração Pública (nível 1) e Direito Tributário (nível 3), com 20% → Informática 4, Contabilidade 3, Português 1, Direito 4, Administração Pública 2, Direito Tributário 1: as extras ficam com 3 de 15.
- **EX-175** Só Administração Pública de extra, com 20% → 4, 3, 1, 4 e 3: continuam 3 de 15, e as do edital não mudam.
- **EX-176** Nenhuma extra marcada → 5, 4, 2 e 4, como no EX-11.
- **EX-177** Só as duas extras marcadas, 10 blocos → 6 e 4; a fatia não entra na conta.
- **EX-178** Extra com 3 assuntos digitados: fechar e abrir o app mantém os 3. Um assunto do edital que saiu dele continua sendo retirado.
- **EX-179** Na PF, "informatica" é recusada: "Informática já está no edital".
- **EX-180** Excluir extra sem registro: some com os assuntos. Com 2h estudadas: as 2h continuam no Histórico, e acrescentar o mesmo nome a traz de volta.
- **EX-181** Na PF, uma extra com 5 assuntos e baterias: a prontidão continua sobre 195 tópicos, e a nota projetada não muda.
- **EX-182** Bateria fraca numa extra: reforço pela régua normal, sem subir por peso alto.
- **EX-183** Colar 5 linhas, uma vazia e uma repetida: entram 3.
- **EX-184** 32 blocos com 20%: as extras ficam com 6, sejam duas ou três.

### 6.34 Outro concurso: subir um edital (só na web)

Desenho em `docs/superpowers/specs/2026-12-27-subir-edital-design.md`; prévia em `docs/design/previas/subir-edital/`. Regras puras em `core-engine`: contas e validação em `edital-da-pessoa.ts`, conferência da leitura em `leitura.ts`. Banco em `database` (`concurso-da-pessoa.ts`); vagas em `apps/web/src/worker/vagas.ts`; PDF e Gemini em `apps/web/src/edital/`. Telas: `EscolhaConcurso.tsx`, `OutroConcurso.tsx` e `componentes/edital-da-pessoa/`.

Os quatro concursos do app continuam os principais, na mesma página inicial e na mesma ordem. Abaixo deles entra só a opção **Outro concurso**, que também está no seletor do alto. Os concursos que a pessoa já criou aparecem depois dos quatro.

**Quando aparece.** `window.pf.recursos.outroConcurso`, ligado só quando o pacote tem `VITE_RECAPTCHA_ENTERPRISE`. Sem a chave não se sobe edital, mas quem já criou um concurso continua podendo corrigir e excluir.

**Leitura**

1. A pessoa confirma que tem 18 anos ou mais (uma vez por aparelho) e escolhe o PDF. Limites: 300 páginas, e 14 MB se for digitalizado.
2. O app tira o texto do PDF no próprio aparelho, sem as linhas que estão em mais da metade das páginas (cabeçalho e rodapé).
3. Primeiro pedido ao Gemini: instituição, banca, cargos e as páginas de cada um. A pessoa escolhe o cargo.
4. Segundo pedido, só com as páginas do cargo, cortadas na linha que o abre e na que abre o seguinte: blocos, matérias, questões e assuntos, cada um com a página.
5. Matéria vazia ou com muita sobra é pedida de novo, uma vez, e troca de lugar só ela, mesmo que outro bloco tenha uma de mesmo nome. Se o novo pedido falhar, vale a primeira leitura.
6. Resposta cortada é pedida de novo, uma vez. Cortada outra vez, a tela avisa, e nenhum concurso é criado.

O modelo é o `gemini-3.5-flash-lite`, pelo Firebase AI Logic no plano grátis; o nome fica num lugar só (`pedidos.ts`). A leitura é cancelável, desiste depois de 90 s sem receber nada e guarda no aparelho cada passo que deu certo. O rascunho não vai para a nuvem. Digitalizado (PDF sem texto) é enviado inteiro.

**Conferência de cada assunto.** O app procura o grupo e o título, separados, no texto da página informada, da anterior e da seguinte. Ignora maiúsculas, acentos, pontuação, espaços e hífen de fim de linha.

- Achou os dois: confere.
- Não achou: fica para conferir. A pessoa confirma, corrige ou tira.
- Achou, mas no PDF o texto continua logo depois, sem ponto nem numeração: veio cortado e fica para conferir.
- **Número de questões:** o trecho citado precisa estar na página e conter o número. Se não, fica para conferir.
- **Item que tem subitens** ("1.2" de "1.2.1") vira o grupo deles, e não um assunto a mais. Continua como assunto se trouxer lista própria.
- **Matéria sem assunto** impede criar. Depois que a pessoa escreve os assuntos dela, não pede mais nada.
- **Página que não existe no PDF** (0, por exemplo) não vale: fica a do assunto anterior ou a da matéria e, sem ela, nenhuma.
- **Digitalizado:** nada confere sozinho. A pessoa confirma matéria por matéria, com o PDF aberto na página.

**Sobrou no edital.** Nas páginas da matéria, o texto que não virou assunto aparece a partir de 20 letras, ou de 4 se tiver numeração própria. Cada assunto cobre um lugar só, na ordem do edital. Cada trecho vira assunto ou é ignorado; **Ignorar todos** vale por matéria. Isso só alcança o que está entre a primeira e a última matéria achadas: o que vem antes ou depois pode ser de outra parte do edital. Por isso, sem mais nada para conferir, a tela diz as duas páginas e pede para comparar o começo e o fim com o PDF.

**Questões não informadas**

| Falta | O plano usa | Fica indisponível |
|---|---|---|
| Questões de uma matéria | O que resta do bloco, por igual; a sobra vai para as primeiras, na ordem do edital | Nada |
| Total dos blocos | O total da prova, por igual entre as matérias sem número | Nota projetada. O simulado confere só o total da prova |
| Total da prova | O mesmo peso para todas as matérias | Nota projetada, nota de corte e lançamento de simulado |

O número calculado aparece sempre como "o plano usa N", e o edital guarda "não informado". Prova sem divisão conta como um bloco só. Cada tela diz o que falta e leva a **Corrigir edital**.

**Somas que não fecham** impedem criar, e a mensagem mostra a conta.

**Limites:** 5 concursos por conta, 40 matérias, 300 assuntos por matéria e 600 letras por assunto.

**Criar** ocupa a primeira vaga livre (`meu-1` a `meu-5`) no aparelho e na nuvem e abre os níveis das matérias (4.1). O app marca como lei seca o assunto que cita norma com número ou a Constituição; a pessoa pode desmarcar. A incidência começa vazia, que conta como média.

**Corrigir edital.** Os códigos de matéria e assunto nunca mudam nem são reaproveitados: renomear mantém o estudo. Matéria ou assunto com estudo, erro, card ou Bizu não sai, e a tela diz o motivo. Nada muda até **Salvar edital**.

**Excluir concurso.** A janela lista o que some. Com a agenda do Google ligada, é preciso desligá-la antes. As horas e questões dele deixam de somar nas conquistas; as divisas já ganhas ficam. O app abre o concurso usado antes ou, sem outro, a escolha de concurso. A exclusão vai para a nuvem como uma mudança comum, a vaga fica livre, e a nuvem guarda a versão anterior, que "Apagar meus dados" remove.

**Testes.** O Firebase não tem emulador para a IA: os testes e as fumaças usam as respostas gravadas de um edital inventado (`gravado.ts`, `inventado.ts`) e não gastam cota. Para medir com PDFs de verdade: `pnpm --filter @pf/web leitura`.

Exemplos:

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
- **EX-200** Com e sem concurso da pessoa criado, os quatro do app continuam na página inicial, na mesma ordem, com as mesmas matérias, pesos, assuntos e registros.
- **EX-201** "Lei nº 13.060 - Disciplina o uso dos instrumentos de" e, no PDF, segue "menor potencial ofensivo" → fica para conferir, e o resto aparece em "Sobrou no edital".
- **EX-202** "1.2 Aplicação da lei penal" com "1.2.1 Lei penal no tempo" → um assunto só, "Aplicação da lei penal: Lei penal no tempo".
- **EX-203** Matéria com 7 questões e nenhum assunto → pedida de novo; se voltar vazia, fica para conferir e não cria.
- **EX-204** Página que termina o cargo 15 e abre "CARGO 16: AGENTE" → o que vem antes dessa linha não é enviado.
- **EX-205** A mesma lista de Português em 3 das 100 páginas, para 3 cargos → não é tratada como cabeçalho.

### 6.35 Backup em arquivo (só na web)
Em **Configurações**, abaixo de **Conta**: **Baixar backup** guarda todos os concursos num arquivo, e **Carregar backup** os traz de volta. É além da nuvem (6.28). Regra pura em `core-engine` (`backup.ts`). Desenho: `docs/superpowers/specs/2026-12-28-backup-em-arquivo-design.md`. Prévia: `docs/design/previas/backup/`.

- **O arquivo:** `DelogoCon-backup-AAAA-MM-DD.delogocon`, com um cabeçalho (versão do app, data, um código da conta e o resumo de cada concurso) e a cópia comprimida de cada banco, tudo com SHA-256. Vai tudo o que está no banco, inclusive os concursos da pessoa (6.34), a foto e as configurações. Não vão a chave da Google Agenda, o cronômetro em andamento nem o rascunho de edital. **Não tem senha**, e a tela diz isso.
- **Baixar** funciona sem internet. O arquivo pronto é lido e conferido antes de ser entregue; se um concurso não abrir, o backup não é feito. No celular e no tablet, sai pelo Compartilhar quando o aparelho deixa.
- **Carregar** confere o arquivo e mostra, por concurso, o que há agora e o que há no backup. A pessoa marca quais trocar. **Troca, não soma.** Concurso que não está no arquivo, ou desmarcado, fica como está.
- **Desfazer:** antes de trocar, o app guarda na nuvem o que falta; o que havia vira a **Cópia guardada** de cada concurso, no lugar da anterior, e a janela avisa. Por isso precisa de internet.
- **Ou troca tudo, ou nada:** os concursos marcados entram na mesma gravação.
- **Concurso da pessoa** acha o de mesmo cargo e instituição, em qualquer vaga; senão, usa a primeira vaga livre. Vaga ocupada na nuvem e ainda não baixada não conta como livre.
- **Google Agenda (6.32):** vale a ligação de agora, não a do arquivo.
- **Limites:** apagar os dados (6.29) não alcança os arquivos que a pessoa baixou. Recados e ficha de Colegas (6.37) não vão no arquivo. O baralho do Anki (6.36) também não: vão os cards já vistos e o progresso deles; para os demais, importa-se o `.apkg` de novo.

- **EX-214** Um dos bancos não bate com a conferência → "Este arquivo está incompleto", e nenhum concurso é trocado, nem os que estavam bons.
- **EX-215** Arquivo com PF e PRF, app com PF, PRF e PC-PR → a PC-PR fica como está.
- **EX-216** Concurso da pessoa com o mesmo cargo e instituição em outra vaga → troca o que existe. Diferente → primeira vaga livre. Sem vaga → não pode ser marcado.
- **EX-217** Arquivo de versão mais nova do app → não carrega. De versão anterior → carrega.
- **EX-218** Sem internet, ou com envio que falhou → nada muda.
- **EX-219** Dois concursos marcados e a gravação falha → nenhum dos dois é trocado.
- **EX-220** Arquivo de outra conta → avisa e permite.

### 6.36 Baralho do Anki na Arena (só na web)
Cada pessoa importa os próprios baralhos (`.apkg`), e a Arena traz os cards dos assuntos estudados, até 20 novos por dia, com estatística separada da de questões. Regras puras em `core-engine` (`baralho.ts`, `baralho-texto.ts`, `arena-novos.ts`, `arena-estatistica.ts`). Desenho: `docs/superpowers/specs/2026-12-28-baralho-anki-na-arena-design.md`. Prévia: `docs/design/previas/baralho-anki/`.

**Importar.** Em **Arena > Cards > Importar baralho**: a pessoa escolhe o arquivo, confere o que entra e o que fica de fora, confere os assuntos (cada um com os tópicos do edital sugeridos; os sem par e em dúvida primeiro) e importa. O arquivo é lido no navegador; nada vai para IA nem para outro site. O baralho é de um concurso, com o aviso "Importe só material que você pode usar. Ele fica na sua conta e ninguém mais vê."

**Fila**

1. **Assunto estudado libera os cards dele.** Vale qualquer registro com assunto, menos Arena e Simulado, inclusive os feitos antes da importação.
2. **Até 20 novos por dia**, no total (ajuste **Cards novos por dia**, de 0 a 100). Primeiro os assuntos estudados hoje, um card de cada por vez; se sobrar vaga, os outros liberados, do estudado mais recentemente para o mais antigo. Dentro do assunto, a ordem do baralho. Cards próprios, feitos à mão ou por CSV, entram antes e contam no limite.
3. **Liberar à mão:** na lista de assuntos, **Liberar** põe na fila um assunto já dominado, sem criar registro de estudo, e vale como estudo naquele instante para a ordem. Assunto sem matéria fica guardado e fora da fila.
4. **Revisões vencidas vêm antes dos novos.** O agendamento é o FSRS da Arena (6.9).
5. **Excluir o registro de estudo** não tira da fila card que já apareceu.
6. **Minutos por dia** da Arena é ajuste (5 a 120; padrão 15). Ele sai do que sobra para o plano, a partir do dia seguinte.

**Resposta**

7. **Certo/Errado:** como na Arena.
8. **Múltipla escolha:** as alternativas como vieram e os botões A a D (ou E), ou as letras no teclado. A nota segue a regra 7.
9. **Pergunta e resposta:** como na Arena.
10. **Vídeo** vira o link **Abrir vídeo no YouTube**, em outra aba.

**Tirar da fila**

11. No card e na lista, com três motivos e anotação opcional:

| Motivo | Respostas já dadas | Volta |
|---|---|---|
| Suspenso | Continuam na estatística | De onde parou |
| Errado | Saem do acerto | Depois de corrigido, como novo |
| Desatualizado | Saem do acerto | Depois de corrigido, como novo |

12. **Corrigir** muda texto e gabarito. A correção vale sobre o que veio no baralho, mesmo importando de novo. Card de baralho não se edita nem se exclui na lista, e só aparece nela depois de respondido ou tirado da fila.
13. O tempo estudado nunca é descontado.

**Importação**

14. **Gabarito não reconhecido não é adivinhado:** o card entra como pergunta e resposta, com o verso inteiro, e a conferência diz quantos foram. **Outros modelos:** lacuna vira pergunta e resposta, com [...]; nota com mais de dois campos usa a frente e o verso que o modelo do Anki mostraria; imagem com partes tapadas e card sem frente ou sem verso ficam de fora e aparecem na lista.
15. **Repetido** só é pulado quando enunciado, imagem, gabarito e explicação são iguais.
16. **Importar de novo** reconhece os cards pelo código do Anki: atualiza o texto, acrescenta os que faltam e mantém o progresso.
17. **O texto é convertido** para um formato próprio (negrito, itálico, sublinhado, sub e sobrescrito, listas, quebras, destaque e imagem). O HTML original nunca vai para a tela, e as cores viram os destaques do tema.
18. **Imagem que falta** aparece como "Imagem não veio no baralho". Na tela, ela ocupa no máximo 45% da altura, e o toque amplia.
19. **Remover o baralho** pede confirmação e apaga os cards e as respostas dele, na conta e no aparelho. O tempo estudado fica.

**Guardado.** No aparelho, o pacote (texto e imagens) fica no IndexedDB, sob a conta, fora do banco da pessoa; baixado, funciona sem internet. O banco recebe só os assuntos, a ligação ao edital e os cards já respondidos, tirados ou corrigidos. Na nuvem, `baralhos/{uid}` com o índice e até 70 vagas de parte de até 900 KB; **teto de 60 MB por conta**, somando os concursos. Só a própria pessoa lê e grava; dentro do app, nem quem administra vê os dos outros. A importação é uma gravação só (ou entra inteiro, ou nada muda), e o envio continua de onde parou. Em outro aparelho, as revisões funcionam enquanto o baralho chega, e com economia de dados as imagens vêm quando aparecem. **Sair** com o envio pela metade avisa. O baralho nunca toma o espaço dos registros: sem 20 MB de folga no navegador, a importação é recusada, e o que falta baixar espera, com o aviso de falta de espaço.

**Estatística.** Aba própria na Arena (**Revisão do dia · Cards · Estatística**), com 7 dias, 30 dias ou Tudo: respostas, **Acerto nos cards** (a primeira resposta de cada card no dia, em Certo/Errado e múltipla escolha, sem desconto), Com dúvida e tempo; cards no baralho, vistos, firmes (intervalo de 21 dias ou mais) e fora da fila; próximos 7 dias; por matéria e assunto, com "poucas respostas" abaixo de 10. Pergunta e resposta vai em linha separada. Se a média da semana passar dos minutos reservados, avisa e oferece ajustar; o app não muda nada sozinho. **Nada disto aparece junto do desempenho em questões** nem altera aproveitamento, reforços, Falso Domínio, nota projetada, porcentagem do edital ou avaliação do Coruja. O tempo de Arena conta no dia estudado, e as revisões, nas conquistas e desafios de Arena.

- **EX-221** Estudou um assunto hoje, 210 cards no baralho, nenhum visto → 20 dele, na ordem do baralho.
- **EX-222** Estudou dois hoje → 10 de cada, alternados.
- **EX-223** Hoje um assunto com 6 por ver; ontem outro com 50 → 6 do de hoje e 14 do de ontem.
- **EX-224** Já viu 8 novos hoje → entram no máximo 12.
- **EX-225** Nada estudado nem liberado → nenhum novo, e a tela diz o que fazer.
- **EX-226** Registro só com a matéria → não libera.
- **EX-227** Registro em "acareação", assunto que cobre oito tópicos → libera o assunto.
- **EX-228** Múltipla escolha, gabarito B, marcou C → Errei, volta no mesmo dia.
- **EX-229** Errou e depois acertou no mesmo dia → conta um erro no acerto.
- **EX-230** Card marcado Errado, com 3 respostas → as 3 saem do acerto; o tempo fica.
- **EX-231** Suspenso e devolvido → mantém a data de revisão.
- **EX-232** 30 respostas erradas na Arena → reforços, Falso Domínio, aproveitamento, nota projetada, edital e avaliação iguais aos de antes.
- **EX-233** Verso sem gabarito reconhecível → pergunta e resposta, contado na conferência.
- **EX-234** Importou de novo o mesmo arquivo → nenhum card novo, progresso igual.
- **EX-235** Baralho sem subdivisão → um assunto só, sem matéria, que a pessoa escolhe.
- **EX-236** Lacuna "A pena é de {{c1::2 a 8}} anos" → frente com [...] e verso "2 a 8".
- **EX-237** Conta com 40 MB, arquivo de 30 MB → recusa e diz que faltam 10 MB.
- **EX-238** Outra pessoa, mesmo quem administra → não lê o baralho.

### 6.37 Colegas e recados (só na web)
Perfis de quem usa o app e recados a dois. Regras puras em `core-engine` (`colegas.ts`); permissões em `apps/web/firestore.rules`. Desenho: `docs/superpowers/specs/2026-12-28-perfis-e-recados-design.md`; prévia: `docs/design/previas/perfis-e-recados/`.

- **Quem tem acesso aparece sozinho** na primeira vez que abre o app, depois do começo do uso: apelido do Perfil (sem ele, o primeiro nome da conta Google), concurso em foco, sem a foto e sem frase. Um aviso diz isso. Apelido de 2 a 16 letras, frase de até 80. Quem não aparece não vê ninguém, e o servidor recusa a leitura.
- **Quem sai não volta sozinho,** em nenhum aparelho: fica uma marca na nuvem, que some quando a pessoa volta ou apaga os dados.
- **O que aparece:** apelido, frase, bicho (ou a foto, se marcada), concurso em foco (se marcado), graduação, tempo, questões, maior sequência, medalhas e até 8 brevês. **Nunca:** acertos, erros, matérias, anotações, avaliação, e-mail, nome da conta, nem se a pessoa está com o app aberto.
- **A ficha** é uma cópia pequena na nuvem, atualizada no máximo uma vez a cada 10 minutos. O que não for reconhecido nela é ignorado: o desenho nunca recebe texto que não passou por `lerNumeros`.
- **Tela Colegas:** lista (recado novo primeiro, depois a conversa mais recente, depois o apelido) e a visita, com o perfil e os **Recados** lado a lado; no celular e no tablet em pé, duas abas, e o recado só conta como lido com a aba Recados aberta.
- **Recados:** até 300 letras, 50 por vez, com **Ver anteriores**. Só os dois leem; quem administra não os vê pelo app, mas tem como abrir o banco no painel do Firebase, e a tela diz isso. O que não foi enviado continua no campo. Não há "visto".
- **Apagar um recado** seu tira o recado para os dois. **Apagar conversa** apaga tudo, para os dois: a conversa troca de caderno na hora, o servidor deixa de entregar o anterior, e a limpeza que parar no meio termina na próxima abertura.
- **Não receber de alguém:** o servidor recusa os recados dessa pessoa, e a tela diz isso a ela. Dá para voltar atrás.
- **Quando chega:** em até 10 segundos com a conversa aberta; fora dela, ao abrir o app, ao voltar à aba e a cada 1 minuto com a página à vista. O menu mostra quantas conversas têm recado novo.
- **Aviso de recado novo:** no canto inferior direito, em qualquer tela, acima do cartão do cronômetro. Fica 12 segundos, espera com mouse, toque ou foco nele, e não toma o foco. Um por vez, uma vez por aparelho. Não abre com a conversa daquela pessoa aberta e espera o cronômetro sair da tela cheia. Dá para desligar em Seu cartão, por aparelho.
- **Deixar de aparecer** apaga a ficha e as conversas, dos dois lados. Bloquear ou remover (4.16) apaga só a ficha: o colega ainda lê e apaga a conversa.
- **Limites:** nada avisa com o app fechado; recado copiado antes de ser apagado não volta; apelido pode se repetir; recados e ficha não vão no backup (6.35).

- **EX-239** Ana saiu: não vê a lista, e ninguém a vê. O servidor recusa a leitura.
- **EX-240** Ana e Bruno conversam; Carla, liberada e com ficha, pede a conversa dos dois → recusada. Quem administra, pelo app → recusada.
- **EX-241** Bruno apaga a conversa → Ana, com a tela aberta, vê a conversa vazia em até 10 segundos, e o servidor não entrega mais nada do que havia.
- **EX-242** A internet cai depois de confirmar o apagar → nenhum dos dois lê os recados antigos, e a limpeza termina na próxima abertura.
- **EX-243** Recado com 301 letras, vazio ou só com espaços → não é enviado, nem aceito pelo servidor.
- **EX-244** Ana não recebe de Bruno → o recado dele é recusado pelo servidor. Ana volta atrás, e o próximo chega.
- **EX-245** Ana escreve e Bruno ainda não abriu → um a mais no menu dele e nenhum no dela. Ele abre → zero, também no outro aparelho dele.
- **EX-246** Ana apaga os dados dela → ficha e conversas somem também para os colegas.
- **EX-247** Ficha com medalha desconhecida, de versão mais nova → o perfil abre sem ela.
- **EX-248** Recado de Bruno com Ana no Cronograma → o aviso abre em até 1 minuto, sai depois de 12 segundos, e o menu continua com 1.
- **EX-249** Três colegas escrevem entre uma conferência e outra → um aviso só, "3 colegas deixaram recados".
- **EX-250** Ana recarrega a página sem ter aberto a conversa → o mesmo recado não avisa de novo.
- **EX-251** Recado com o cronômetro em tela cheia → nada aparece; ao sair dela, o aviso abre.
- **EX-252** Aviso desligado neste aparelho → só o número no menu.
- **EX-253** Ana, liberada, abre o app pela primeira vez → aparece sem clicar em nada, com o nome do Perfil, e um aviso diz como sair.
- **EX-254** Ana deixa de aparecer e abre o app em outro aparelho → continua fora. Volta só se pedir.

### 6.38 Baixa automática (só na web)
Desenho: `docs/superpowers/specs/2026-12-28-cronograma-livre-design.md`, seção 4. Regra pura em `core-engine` (`baixa.ts`); gravação em `packages/database/src/baixa.ts`.

- **Quando:** ao gravar estudo pelo cronômetro, pelo lançamento manual ou por uma bateria, sem bloco escolhido. Simulado e Arena, não. Reforço e revisão marcada só pelo próprio caminho.
- **Qual bloco:** o que abriu o cronômetro, se a matéria é a mesma. Senão, os abertos da mesma matéria: no modo Por dia, os do dia em que se estudou, também um dia passado; no Ciclo, as sessões que faltam na volta, criadas até aquele dia. Entre eles: mesmo tópico, mesmo tipo, ordem. Bloco de desafio só recebe questões. Sem nenhum, o estudo fica avulso.
- **Quanto:** cobriu o bloco, conclui; faltando até 5 minutos, também, sem passar de um quarto do bloco. Tempo menor deixa o bloco aberto, e o estudo seguinte soma. Tempo maior passa ao próximo bloco aberto da matéria, e a sobra fica no último: o total estudado não muda. Bateria abate um bloco só, porque o placar não se divide.
- **Edital:** vale o tópico do bloco. Se a pessoa informou outro, o bloco conclui com o informado, e o previsto segue como não visto.
- **O aviso** diz o que foi concluído, com **Não era esse**: o estudo fica avulso, com os minutos inteiros, e o bloco volta a aberto. O botão também está no painel do bloco, quando a baixa foi automática.
- **Histórico:** tirar ou encurtar o estudo reabre o bloco concluído pelo tempo que deixou de estar coberto. Corrigir a **matéria** ou o **dia** tira o estudo do bloco e procura o certo.
- **Volta já fechada:** se o bloco reaberto é dela, por qualquer caminho, a volta seguinte sai e a anterior volta; se a seguinte já tem estudo ou edição da pessoa, a sessão entra no começo dela.
- **Se a baixa falhar** depois de o estudo ser gravado, ele fica avulso, sem erro na tela: pedir para registrar de novo dobraria o tempo.
- **O que já estava estudado:** uma vez, na primeira abertura depois da atualização, a regra roda sobre o cronograma em curso, só no modo Por dia. Uma faixa diz quantos blocos concluiu (`settings.baixaRetroativa`).
- EX-262: Hoje: Português 60 (Teoria, Crase). Cronômetro: Português 60, tipo Questões, sem bateria → bloco concluído.
- EX-263: O mesmo bloco e 30 min → aberto, 30 de 60. Mais 30 à noite → concluído.
- EX-264: 56 de 60 → concluído. 54 de 60 → aberto.
- EX-265: Português 40 (Teoria) e 20 (Questões) no dia; estudo de 60 → os dois concluídos; o total do dia é 60, não 120.
- EX-266: Estudo de Informática num dia só com Português → avulso.
- EX-267: Estudo lançado hoje com data de ontem → conclui o bloco de ontem.
- EX-268: Bloco Crase e estudo informado como Regência → bloco concluído com Regência; Crase continua como não vista.
- EX-269: "Não era esse" → bloco aberto, com 0 min; o estudo continua no Histórico com os 60.
- EX-270: Cronômetro aberto pelo segundo bloco de Português → a baixa é no segundo, não no primeiro.
- EX-271: Reforço de Português aberto e nenhum bloco comum → a baixa não mexe no reforço.

### 6.39 Páginas lidas e observação (só na web)
Desenho: `docs/superpowers/specs/2026-12-28-observacao-e-paginas-design.md`. Prévia aprovada em `docs/design/previas/observacao-paginas/`. Regra pura em `core-engine` (`anotacao.ts`); gravação em `packages/database/src/anotacao.ts`. Os números EX-272 a 284 são do estudo misto.

- **Os dois são opcionais.** Observação de até 500 caracteres, aparada. Páginas **De X a Y** (de 1 a 99.999, a quantidade é calculada) ou **Só a quantidade** (de 1 a 9.999).
- **Onde há páginas:** todo registro de tempo, menos no tipo Questões. A observação vale em todos, inclusive na bateria. Simulado e Arena não recebem anotação.
- **Onde se preenche:** janela **Estudo gravado** (com **Salvar** e **Agora não**; sair com algo digitado pede confirmação), registro manual, painel do bloco, revisão marcada e bateria. Numa bateria, há páginas só quando ela vem de um estudo de outro tipo.
- **Da última vez:** no painel do bloco (e no da revisão marcada) e no registro manual, nunca no cronômetro. Vale o registro anotado mais recente do mesmo tópico; sem tópico, o da matéria. O estudo sem tópico que deu baixa num bloco vale como o tópico dele, e o tópico escolhido na janela Estudo gravado vai para o estudo. **Continuar da N** preenche o começo; o app não preenche sozinho.
- **Onde se vê e corrige:** Histórico (segunda linha do registro, soma de páginas do período, **Editar** e CSV) e painel do bloco. Mudar só a anotação de uma bateria não reavalia reforço nem Falso Domínio.
- **Estudo dividido** (6.38): a anotação fica só na primeira parte; **Não era esse**, que junta as partes, a mantém. O estudo que transborda para outra sessão do Ciclo também anota só a primeira.
- **Uma bateria já gravada** ligada a um card mantém a anotação dela.

- EX-285: De 42 a 57 → 16 páginas. De 10 a 10 → 1.
- EX-286: De 57 a 42 → recusado. Só o "De" preenchido → recusado.
- EX-287: Só a quantidade 16 → 16 páginas, sem começo nem fim.
- EX-288: Nada preenchido, ou observação só com espaços → vazio.
- EX-289: Observação com espaços nas pontas é aparada. Com 501 caracteres → recusada.
- EX-290: No tipo Questões as páginas saem e a observação fica.
- EX-291: Estudo de 90 min dividido em dois blocos, 16 páginas → o total do período continua 16.
- EX-292: "Não era esse" no estudo dividido → um registro, com as 16 páginas e a observação.
- EX-293: Anotações em dois tópicos → cada tópico traz a sua; sem tópico, a mais recente da matéria; tópico sem anotação, nenhuma.
- EX-294: Mudar só a observação de uma bateria que gerou reforço → nada é reavaliado.
- EX-295: Só o "De" preenchido ao salvar → o app diz o que falta e não grava o estudo sem as páginas.
- EX-296: Estudo anotado pelo cronômetro dá baixa num bloco do tópico Crase → o "Da última vez" de Crase o mostra.
- EX-297: Tópico escolhido ao anotar vai para o estudo sem tópico; o estudo que já tem um fica com ele.

### 6.40 Situação do assunto e edição dos assuntos (só na web)
Desenho: `docs/superpowers/specs/2026-12-29-assuntos-do-edital-design.md`. Prévia aprovada em `docs/design/previas/assuntos-do-edital/`. Regra pura em `core-engine` (`situacao.ts`); gravação em `packages/database` (`assuntos.ts` e `extras.ts`); colunas `situacao_usuario`, `situacao_em`, `da_pessoa` e `excluido_em` em `topics`, que o recarregar do edital preserva.

**Situação do assunto**, sobre o estudo do conteúdo (bateria e revisão continuam medidas à parte):

- **Automática:** **Finalizado** com Teoria ou Mapeamento concluído; **Iniciado** com qualquer registro no assunto (tempo, questões, bloco); **Não iniciado** sem nada.
- **Marcada pela pessoa:** vale a marca, até ela estudar de novo. Só o que vem **depois** da marca passa na frente dela. Escolher o mesmo valor do automático apaga a marca.
- **Efeito:** Finalizado vale os 40% do estudo (6.10). Para o Mentor, Finalizado marcado vale como teoria concluída no dia da marca: questões já, revisão a partir de 7 dias depois; marcar não cria revisão com data. Iniciado ou Não iniciado marcado num assunto estudado faz a teoria voltar à fila. Uma Lei seca concluída antes da marca não conta.
- Bloco que o Mentor já tinha posto, sem nada feito, de um assunto que passou a Finalizado fica no dia (no Ciclo, na volta), como estudo da matéria, sem o assunto. Bloco que a pessoa pôs não muda.

**Acrescentar, excluir e restaurar** (matéria do edital):

- **Adicionar assuntos**, um por linha, com os limites das extras. O acrescentado aparece com "Acrescentado por você", conta na % e entra na fila.
- **Excluir**, sem confirmação: o assunto do edital, ou o seu com registro, sai da tela, da %, do Mentor e das listas de escolha, fica em **Excluídos** no pé da matéria, com **Restaurar**, e mantém Histórico, erros, Bizu e cards. O acrescentado sem registro é apagado de vez. Os blocos pendentes dele ficam sem o assunto; as revisões marcadas dele saem.
- Excluir aumenta a % do edital, porque o total diminui; a tela avisa junto de Excluídos.
- Título igual ao de um excluído restaura o antigo. Matéria com todos os assuntos excluídos é estudada inteira, como extra sem assunto, no Cronograma e no Ciclo.
- Matéria extra mantém as regras da 6.33: assunto com estudo não é excluído.
- Na tela de conflito da nuvem (6.28), "Só deste lado" conta os assuntos com a situação marcada, os acrescentados e os excluídos.

**Tela Edital:** faixa de quanto está Finalizado, Iniciado e Não iniciado; filtros Todos, Não iniciados, Iniciados, Finalizados e Mais cobrados, só do edital; "N de M finalizados" em cada matéria; colunas Assunto, Situação, Incidência e Feito. No celular, cada assunto vira um bloco, com alvos de 44 px.

- EX-298: Sem registro → Não iniciado.
- EX-299: Só questões → Iniciado.
- EX-300: Teoria concluída → Finalizado, vista no dia dela.
- EX-301: Marcado Finalizado sem registro → 40%, visto no dia da marca.
- EX-302: Marcado Não iniciado depois da teoria → 0% de Estudo.
- EX-303: Marcado Iniciado e teoria concluída depois → Finalizado.
- EX-304: Acrescentado no edital entra no fim, marcado como da pessoa.
- EX-305: Excluir um assunto do edital o guarda; restaurar o traz de volta.
- EX-306: Acrescentado sem registro é apagado de vez.
- EX-307: Acrescentar o título de um excluído restaura o antigo, sem duplicar.
- EX-308: Reabrir o app não apaga o acrescentado, não devolve o excluído nem perde a marca.
- EX-309: Ao excluir, os blocos pendentes perdem o assunto e a revisão marcada sai.
- EX-310: Finalizado marcado conta como visto no dia da marca.
- EX-311: Não iniciado marcado depois da teoria volta à fila.
- EX-312: Assunto excluído sai da fila e não trava o que dependia dele.
- EX-313: Marcar Finalizado deixa o bloco de teoria já programado sem o assunto.
- EX-314: No Ciclo, matéria com todos os assuntos excluídos alterna teoria e questões.

### 6.41 Detalhes do cronograma atual (só na web)
Desenho: `docs/superpowers/specs/2026-12-29-detalhes-do-cronograma-design.md`. Prévia aprovada em `docs/design/previas/detalhes-do-cronograma/`. Conta pura em `core-engine` (`detalhes-cronograma.ts`); leitura em `packages/database`, pelo canal `cronogramaDetalhes`, que não grava nada próprio. Sem coluna nem migração.

No alto do Cronograma, **Detalhes do cronograma** abre uma janela só de consulta: o modelo (**Por dia** ou **Ciclo**, **Livre** ou **O Mentor escolhe**), três números, as matérias e como o cronograma foi montado. A linha sob o título passa a dizer também **por dia**.

- **Tempo estudado:** tudo o que foi registrado desde o começo do cronograma, o mesmo total de Painéis › Cronograma atual, com a média por dia estudado.
- **Programado já feito** (Por dia): o número do alto da tela. No Ciclo, **Volta N**: tempo e sessões feitos na volta em curso.
- **Alto da tela no Ciclo:** o texto e a barra mostram a volta em curso ("Volta 2: 3h00 de 8h00 feitas · 38%"), com as sessões que ainda não têm data, e não só o que está no calendário.
- **Proporção:** no Por dia, os blocos do período inteiro, com os da bandeja; no Ciclo, a volta em curso. Inteira, pelo maior resto, somando 100.
- **Reforços e revisões marcadas** ficam fora da proporção; uma linha diz quanto somam. O que está na bandeja entra na proporção e não no "Programado já feito", e a mesma linha diz quanto é.
- **Outros estudos:** matéria em espera, Arena e simulado, para o total bater. **Em espera** lista as matérias sem linha; a que tem um bloco **Seu** ganha linha.
- **Sem planejamento criado:** "Por dia · O Mentor escolhe", todas as matérias, sem "Criado em".

- EX-315: 270, 255, 210, 210, 210, 210 e 210 min → 17, 16, 14, 14, 13, 13 e 13%.
- EX-316: Ciclo na 2ª volta, matéria com 2h por volta e 3h estudadas no período → "2h00" por volta e "3h00" estudadas.
- EX-317: Estudo em matéria em espera, na Arena e em simulado → "Outros estudos", e o total da tabela é o "Tempo estudado".
- EX-318: Um reforço de 30 min não muda a proporção; a linha abaixo da tabela diz "30 min".
- EX-319: Matéria em espera com um bloco Seu ganha linha com proporção.
- EX-320: Dias com estudo contados até hoje, dias que faltam e média; sem estudo, "0 min" e sem média.
- EX-321: Sem planejamento criado, o padrão do app, com todas as matérias.
- EX-322: Ciclo com 3h00 das 8h00 da volta feitas → o alto mostra "3h00 de 8h00" e 38%, mesmo com todos os blocos do calendário concluídos.

### 6.42 Estudo misto: teoria + questões (só na web)
Desenho: `docs/superpowers/specs/2026-12-28-estudo-misto-design.md` (a seção 10 vale sobre a 8). Prévia aprovada em `docs/design/previas/estudo-misto/`. Regra pura em `core-engine` (`estudo-misto.ts`); gravação em `packages/database/src/estudo-misto.ts`; baixa em `baixa.ts`. Sem coluna nem migração: **Teoria + questões** é escolha de tela, não um tipo de sessão novo.

- **Onde:** no cronômetro, no lançamento manual, na caixa **Teve teoria junto** da tela de bateria e no botão **Fiz teoria e questões** do painel de um bloco de Teoria ou de Questões. Não se liga a um card.
- **Cronômetro:** **+ Bateria** anota certas, erradas e em branco sem parar o relógio; "Por que errei" é opcional ali, e os motivos não passam das erradas. Dá para ver, editar e remover; remover pergunta antes. As baterias ficam neste aparelho junto com o cronômetro. Com alguma anotada, o tipo fica travado; **Zerar** avisa que elas também saem. A caixa "Ao concluir, abrir o registro de bateria" não aparece: o registro abre sempre. Na tela cheia também há **+ Bateria**: a janela abre por cima e a tela cheia continua atrás. O cronômetro aberto depois por um card mantém as baterias e o tipo e muda só a matéria e o bloco.
- **Registro:** tempo total, **em questões** e o que vai para Teoria. A sugestão é um terço do total, de 5 em 5 (nunca mais que o total menos 1); o valor vai de 1 a total menos 1, e o total precisa ser de 2 min ou mais. O placar e os motivos chegam com a soma das baterias; falta classificar as erradas sem motivo. "Revisei o conteúdo antes?" vem em **Sim**. Páginas e observação ficam no registro de Teoria; as revisões marcadas, no de Questões, criadas uma vez.
- **O que se grava:** um registro de **Teoria** (total menos questões) e um de **Questões** (com o placar somado), com a mesma matéria, tópico, início e dia de estudo. Ou os dois, ou nenhum. As baterias do estudo viram **uma só**. No Histórico são duas linhas, editadas e excluídas cada uma por si.
- **Lançar só a teoria:** todo o tempo vai para um registro de Teoria, sem bateria; se já há placar digitado, pede confirmação.
- **Baixa (6.38):** primeiro as questões (preferem o bloco de Questões; abatem um bloco só), depois a teoria (prefere o de Teoria e passa a sobra adiante). Aberto a partir de um bloco, ele recebe a parte do mesmo tipo. No Ciclo, a volta só avança depois das duas partes. Sai **um aviso só**; **Não era esse** desfaz as duas e não junta teoria com questões. As duas baixas valem juntas: se uma falhar, nenhum bloco é abatido e os dois estudos ficam avulsos.
- **Edital:** nada muda em 6.10.

Exemplos:
- **EX-338** 90 min, 30 em questões, placar 24/5/1 → Teoria 60 e Questões 30 com 24/5/1. O total do dia é 90.
- **EX-339** Baterias 8/2/0, 9/1/0 e 7/2/1 → uma bateria de 24/5/1, com 30 questões.
- **EX-340** Sugestão do tempo em questões: 90 → 30 · 50 → 15 · 10 → 5 · 2 → 1.
- **EX-341** Hoje: Teoria 40 e Questões 20. Misto de 60 (40 + 20) → os dois concluídos, total 60.
- **EX-342** Hoje só Teoria 60. Misto de 90 (60 + 30) → bloco concluído com 90.
- **EX-343** Hoje só Questões 30. Misto de 45 (30 + 15) → bloco concluído com 45, e o tópico não conta como visto.
- **EX-344** Hoje: Teoria 60 e Questões 60. Misto de 120 com a sugestão (80 + 40) → os dois concluídos: a teoria passa 20 para o bloco de Questões.
- **EX-345** "Não era esse" no EX-341 → os dois blocos abertos, e o Histórico continua com Teoria 40 e Questões 20.
- **EX-346** Início às 23:40, 60 min → os dois registros no dia em que começou.
- **EX-347** Duas baterias anotadas, app fechado e reaberto → as duas continuam lá.
- **EX-348** Lançar só a teoria com 50 min → um registro de Teoria com 50, sem bateria.
- **EX-349** Falha ao gravar as questões → a teoria também não fica gravada.
- **EX-350** Nível 3, duas baterias mistas seguidas abaixo da régua, com "Revisei antes" em Sim → não rebaixa.

---

### 6.43 Mural (só na web)
Desenho: `docs/superpowers/specs/2026-12-29-bizu-tela-cheia-e-mural-design.md` (Parte B). Prévia aprovada em `docs/design/previas/bizu-cheia-e-mural/`. Regra pura em `core-engine` (`mural.ts`); leitura em `packages/database/src/mural.ts`. Sem coluna nem migração: **Fazendo** não é guardado, sai do cronômetro e do tempo já registrado.

- **Onde:** visão do Cronograma, entre Dia e Prioridades, lembrada por concurso como as outras. São os mesmos blocos do calendário.
- **Colunas:** **A fazer** (pendentes sem tempo, com reforços e revisões marcadas: Atrasados, Hoje, cada dia e Bandeja, com o total de cada grupo), **Fazendo** (o bloco do cronômetro primeiro, e os que já têm parte do tempo) e **Feito** (concluídos do cronograma em curso, por dia de estudo, o mais recente primeiro). As três têm a altura da tela e rolam por dentro.
- **Filtro de A fazer:** Hoje, 7 dias (padrão) ou Tudo, lembrado no aparelho. Atrasados aparecem sempre; a bandeja, em 7 dias e Tudo.
- **No Ciclo:** A fazer são as sessões que faltam na volta, na ordem dela, e Feito as já feitas na volta; o filtro some, e uma volta nova é avisada. O reforço aparece também quando já tem dia no cronograma.
- **Fora:** estudo avulso, simulado e Arena. Se o cronômetro conta um estudo avulso, ele aparece no alto de Fazendo, sem arrastar. O cartão flutuante do cronômetro não aparece no Mural.
- **Card:** tipo, matéria, assunto, minutos, selo **Seu** e, no reforço, o prazo; o toque abre o painel do bloco. Botões: **Começar**; com o relógio, **Pausar** ou **Continuar** e **Concluir**; em parte feito, **Continuar**; o menu ⋯ tem **Voltar para A fazer**.
- **Placar no card:** em bloco que termina em bateria (Questões, Teste e reforço com bateria), **Certas**, **Erradas**, **Branco**, o total e **Por que errei**. Fica no aparelho com o cronômetro e vai preenchido para a tela de bateria, também quando se conclui pelo Cronômetro. Em Teoria + questões (6.42), e em Questões com mais de uma bateria anotada (6.45), o resumo das baterias e **+ Bateria**. No computador os três ficam lado a lado; no celular e no tablet, um por linha. Os motivos que passam das erradas só saem no número final (ao sair do campo, no − e + ou ao concluir), nunca a cada tecla. Com placar anotado, a caixa **Ao concluir, abrir o registro de bateria** não desliga.
- **Bateria não salva:** sair da tela sem salvar guarda o pedido enquanto o relógio não mudar. Continuar, zerar, mudar o placar, o tipo ou a matéria, ou gravar o estudo, descarta o pedido. Salvar só zera o relógio de onde o pedido veio.
- **Revisão marcada com o tipo trocado no Cronômetro:** em **Reforço**, o tempo vai para o reforço e a revisão continua pendente; em **Questões**, **Teste** ou **Teoria + questões**, o estudo é gravado e a revisão conclui.
- **Matéria do card no relógio:** com o bloco iniciado, o painel não deixa trocar a matéria, e diz por quê; o tempo não passa para outra matéria.
- **Mover:**

| De → para | O que acontece |
|---|---|
| A fazer → Fazendo | O cronômetro começa no bloco; a tela continua no Mural |
| Fazendo → Feito | Grava e abre **Estudo gravado**; com pouco tempo, pergunta antes; em Questões e Teste, abre a bateria preenchida |
| A fazer → Feito | Questões e Teste: bateria com os minutos previstos; outros tipos: painel em **Registrar estudo**. O card só muda depois de gravar |
| Fazendo → A fazer, só com o cronômetro | Pergunta **Registrar o tempo** ou **Descartar**; sem tempo nem questão, só zera |
| Fazendo ou Feito → A fazer, com registro | Desfaz o registro, com confirmação e os minutos; com bateria, recusa e oferece **Abrir Histórico** |
| Feito → Fazendo | Não muda, com aviso |

- **Soltar em Feito nunca conclui sem horas.**
- **Faltou tempo:** abaixo do que falta no bloco, além da folga de 6.38, pergunta **Terminei o conteúdo** (conclui com o tempo feito) ou **Continuar depois** (fica em Fazendo). Reforço não pergunta: vale 6.15.
- **Já há um estudo em andamento:** começar outro bloco com tempo no cronômetro pergunta **Concluir antes** ou **Descartar e começar**; fechar não muda nada. A mesma pergunta vale no botão **Cronômetro** do painel do bloco. O tempo de um bloco nunca passa para outro.
- **Trava didática** (6.5): ao começar, avisa e a pessoa decide. Aprofundamento sem matéria abre o painel.
- **Arrastar:** no computador, com o mouse; no tablet, toque longo (330 ms) e arrastar, sendo que deslizar rola a coluna e o toque curto abre o card. A coluna de destino diz o que vai acontecer. **No celular,** uma coluna por vez, em abas com a contagem, só com os botões.

Exemplos:
- **EX-351** Bloco de Português de 60 min, daqui a dois dias. Começar, 60 min, Concluir → Feito, com 60 min em hoje.
- **EX-352** O mesmo com 32 min e "Continuar depois" → Fazendo, "32 de 60 min"; na Semana, o bloco segue aberto.
- **EX-353** O mesmo com 32 min e "Terminei o conteúdo" → Feito com 32 min.
- **EX-354** 56 de 60 min → conclui sem perguntar. 54 de 60 → pergunta.
- **EX-355** "Marcar como feito" na tela Hoje → o card aparece em Feito no Mural.
- **EX-356** Contabilidade com 32 min no relógio; começar Português → pergunta. Descartar → Português começa do zero.
- **EX-357** Bloco de Questões: Concluir → bateria preenchida. Salvar → Feito, mesmo com menos tempo que o previsto.
- **EX-358** Feito com registro de 60 min → A fazer: confirma, apaga os 60 min e o bloco volta ao dia dele.
- **EX-359** Feito com bateria → A fazer: recusado, com Abrir Histórico.
- **EX-360** Filtro Hoje: atrasados e hoje. 7 dias: até hoje + 6, e a bandeja. Tudo: até o fim do cronograma.
- **EX-361** Ciclo: começar a terceira sessão da volta, fora da ordem → Fazendo; concluir → Feito, e a próxima da volta não muda.
- **EX-362** Reforço concluído com menos tempo → continua em Fazendo com o que falta, no mesmo prazo.
- **EX-363** Questões com 14 certas, 5 erradas e 1 em branco no card, 21 min: Concluir → bateria com 20 questões, 21 min e o placar. Sair sem salvar → o card segue em Fazendo com 14, 5 e 1.
- **EX-364** Questões de 45 min, de A fazer para Feito → bateria com 45 min e placar vazio. Cancelar → continua em A fazer.
- **EX-365** Questões com placar; começar outro bloco → a pergunta diz "21 min e 20 questões". Descartar zera os dois.
- **EX-366** Bizu em tela cheia com 22:17 no relógio: pausar → fica em 22:17, a folha segue aberta com o texto e o cursor no lugar. Retomar → conta a partir de 22:17.

---

### 6.44 Animações do cronômetro (só na web)
Cenas em pixel art aprovadas em `docs/design/previas/cenas-pixel/`. No app, `apps/desktop/src/renderer/src/cenas/`: os arquivos `cena-*.js`, `pixel.js` e as miniaturas são gerados por `node scripts/cenas.mjs` (em `apps/web`); não se editam à mão. A lista por força está em `catalogo.ts`.

- **Por força:** o quinto mostrador, **Animação**, só oferece as cenas da força do concurso ativo. PF: COT no estande, Dupla da PF, COT em CQB, PF no aeroporto, NEPOM no Rio Paraná, PF no Rio Amazonas. PM-PR: Patrulha da PMPR, Cadetes no Guatupê, Ponto Base da PMPR, PMPR no estande, Adaptação dos cadetes, Choque da PMPR. PRF: Bloqueio da PRF, Motos da PRF, PRF fiscaliza ônibus. PC-PR: Delegado da PCPR, PCPR no plantão, PCPR no estande. O concurso criado pela pessoa tem a cena neutra: Quarto do concurseiro.
- **Escolha:** cartões com miniatura abaixo dos mostradores. Fica neste aparelho, uma para cada concurso.
- **Dia e noite:** Sol e Lua no canto superior direito. Sem escolha, segue o tema do app.
- **Tela cheia:** a cena ocupa a tela, com o relógio, a matéria e, embaixo dela, as baterias anotadas (quantas, certas, erradas e em branco) desenhados nela, sobre um fundo que clareia de dia e escurece à noite para dar leitura. Com meta de questões (6.45), a linha começa por ela ("18 de 30 questões"). Sem bateria nem meta, mostra o tipo do estudo. Com o tempo correndo ou na pausa, os botões somem depois de 3 s e voltam ao mexer o mouse, tocar ou usar o Tab. No estudo misto e em Questões, **+ Bateria** abre a janela por cima da animação, que continua (6.42).
- **Pausa e descanso:** na pausa de qualquer modo e no descanso do Pomodoro (até a pessoa voltar), quem está na cena para o que fazia e toma um café. Ao continuar, a cena segue do ponto em que estava. No Guatupê não há café: a tropa fica parada em forma. Na adaptação, os cadetes ficam sentados e só os instrutores tomam café.
- **Celular e tablet em pé:** em tela cheia, a cena enche a altura, com o relógio acima das pessoas, e a vista passeia devagar de um lado ao outro. No descanso, ela para no café.
- **Peso:** cada cena só é baixada quando escolhida. Se não baixar, aparece o Digital. Ciclo de 1 minuto ou mais, a 30 quadros por segundo.

Exemplos:
- **EX-367** No concurso da PRF, o seletor mostra só Bloqueio da PRF, Motos da PRF e PRF fiscaliza ônibus.
- **EX-368** COT em CQB escolhido na PF; na PRF aparece o Bloqueio; de volta à PF, o CQB.
- **EX-369** Animação ligada e concurso criado pela pessoa → Quarto do concurseiro.
- **EX-370** App no escuro → cena de noite; toca no Sol → de dia, e o app continua no escuro.
- **EX-371** Animação em tela cheia, teoria + questões correndo → **+ Bateria** abre a janela sobre a cena; ao salvar, a tela cheia continua aberta e o relógio não parou.
- **EX-372** Cena há 10 s, pausa de 30 s → café durante a pausa; ao continuar, a cena segue dos 10 s.
- **EX-373** Celular em pé (390 × 844), tela cheia → a cena ocupa a altura toda; deitado, volta a aparecer inteira.

---

### 6.45 Baterias e meta no tipo Questões (só na web)
Desenho: `docs/superpowers/specs/2026-12-31-oito-pedidos-design.md` (itens 1 e 2). Prévia aprovada em `docs/design/previas/oito-pedidos/`. Regra pura em `core-engine` (`estudo-misto.ts`).

- **Baterias em Questões:** depois de iniciar, **+ Bateria** anota, mostra, edita e remove como em 6.42, também na tela cheia e sem parar o relógio. Ao concluir, vão somadas para **um registro só**, do tipo Questões. Sem nenhuma anotada, é como antes. Teste não anota.
- **Meta (questões):** campo ao lado do tempo, em Questões e em Teoria + questões, de 1 a 500; vazio é sem meta. Vale com ou sem tempo, em qualquer modo; no Pomodoro, para o estudo inteiro. A última escolha fica no aparelho e não vai para o Histórico.
- **Andamento:** contam certas, erradas e em branco das baterias anotadas: "18 de 30 questões", quanto falta, a barra e o ritmo por questão. Com alvo ou tempo, mostra também o ritmo que a meta pede. A tela cheia e a animação mostram a contagem.
- **Meta cumprida:** avisa uma vez, na bateria que chega nela; o relógio não para, e o que passar aparece como "+N".

Exemplos:
- **EX-374** Meta de 30, baterias de 10 e 8 → "18 de 30 questões", faltam 12.
- **EX-375** Meta de 30 e 35 feitas → "Meta cumprida · +5".
- **EX-376** 18 questões em 18 min 36 s, meta de 30 em 30 min → ritmo de 1 min 02 s; a meta pede 1 min.
- **EX-377** Questões com 8/2/0, 9/1/0 e 7/2/1 → um registro de Questões com 24/5/1.

Tempo da Arena (6.16 e 6.31):
- **EX-378** 4h por dia: com 15 min de Arena, 26h15 por semana de matérias; sem reserva, 28h, na prévia, no Ciclo e no Por dia.
- **EX-379** Sem reserva, com 25 min guardados → a meta diária da Arena continua em 25 min.
- **EX-380** Criar com reserva de 40 min → grava a escolha; o próximo planejamento abre com ela.
- **EX-381** Tirar a reserva em Configurações → amanhã tem 15 min a mais para o plano, e os blocos marcados não mudam.
- **EX-382** Horários fixos até 21:00, sem reserva → o último bloco vai até as 21:00 e não há hora da Arena.

---

### 6.46 Ciclo em pizza (só na web)
Desenho: item 6 de `docs/superpowers/specs/2026-12-31-oito-pedidos-design.md`. Prévia aprovada em `docs/design/previas/oito-pedidos/`. Regra pura em `core-engine` (`pizza.ts`). Só no modo Ciclo; no Por dia não aparece.

- **Cartões ou Pizza:** troca no alto do quadro da volta, lembrada no aparelho.
- **Fatia:** uma por sessão, na ordem da volta e no sentido do relógio, do tamanho do tempo dela. O anel de fora marca as feitas, com ✓; a próxima tem contorno.
- **Centro:** quanto da volta já foi feito, em % e em horas. Com o mouse, o toque ou o Tab, mostra a sessão: número, situação, matéria e tempo.
- **Legenda:** cada matéria com a cor, quantas sessões tem e o feito de previsto.
- **Cor:** a da matéria, pela ordem do edital, em oito cores fixas (`--materia-1` a `8`, uma lista por tema). Da nona em diante, cinza com a sigla na fatia.

Exemplos:
- **EX-383** Sessões de 1h, 1h e 2h → fatias de um quarto, um quarto e metade.
- **EX-384** Ciclo com dez matérias → as oito primeiras do edital têm cor; as outras duas, cinza com a sigla.

---

### 6.47 Cronômetro em bits (só na web)
Prévia aprovada em `docs/design/previas/relogio-em-bits/` (alternativa 1, Vigília), sobre a arte "Wallpaper Bits" do usuário. No app: `apps/desktop/src/renderer/src/bits/`. Os pontos dos brasões (`brasoes.json`) são gerados por `dados.cjs`, na pasta da prévia; não se editam à mão.

- **Mostrador Bits**, o sexto: o brasão do concurso ativo em matriz de pontos, chuva de 0 e 1 ao fundo e, embaixo, o relógio na mesma matriz (HH:MM:SS), a matéria e o tipo do estudo. O concurso criado pela pessoa usa o emblema do app.
- **Baterias** (6.42 e 6.45): em tela cheia, no computador e no tablet, as três últimas ficam no canto, com um ponto por questão (cheio = certa, anel = errada, miúdo = em branco) e o placar; no outro canto, o total. A bateria nova entra ponto a ponto e acende o brasão por um instante. Com meta de questões, ela vai ao lado do tipo.
- **Dia e noite:** o mesmo Sol e a mesma Lua da Animação, com a mesma escolha.
- **Pausa e descanso:** na pausa, o relógio escurece, a chuva para e aparece "Pausado". No descanso do Pomodoro e nos fins, a linha do tipo diz "Descanso", "Fim do descanso" ou "Tempo encerrado".
- **Tela cheia:** o desenho ocupa a tela toda, em qualquer proporção, sem faixas; botões, × e bateria por cima são como na Animação (6.44). Em pé, tudo fica empilhado: brasão, relógio, matéria e baterias. Deitado no celular, não há espaço para a lista: fica só o total, sob a matéria.
- **No cartão** da tela do cronômetro: só brasão, relógio, matéria e tipo.
- **Peso:** baixado só quando escolhido; se não baixar, aparece o Digital. 30 quadros por segundo. Quem pede menos movimento vê tudo parado, com o relógio andando.

Exemplos:
- **EX-394** Quatro baterias anotadas → a lista mostra 02, 03 e 04; o total soma as quatro.
- **EX-395** Bateria de 17 certas, 2 erradas e 1 em branco → 17 pontos cheios, 2 anéis, 1 miúdo e "17 C  2 E  1 B"; sem branco, "17 C  2 E".
- **EX-396** Meta de 30 com 18 feitas → "Questões · 18 de 30 questões"; na pausa, "Pausado".
- **EX-397** Concurso criado pela pessoa → emblema do app; PRF → brasão da PRF.

---

## 7. Modelo de dados

Convenções: ids `TEXT` (UUID v7); instantes em UTC como texto ISO 8601 (`2026-12-14T13:00:00Z`); datas de calendário como `YYYY-MM-DD` no fuso de São Paulo; booleanos 0/1; enums como `TEXT` com `CHECK`.

| Tabela | Colunas principais |
|---|---|
| `settings` | `key` PK, `value_json` |
| `dossie` | `id` (sempre 1), `dados_json`, `guardado_em` |
| `edital_versions` | `id`, `versao`, `importado_em`, `ativo` |
| `blocks` | `id` (I/II/III), `itens`, `minimo_liquido` |
| `disciplines` | `id`, `block_id`, `nome`, `itens_estimados`, `nivel_declarado` (1–4), `nivel_efetivo` (1–4), `excluida` (0/1: matéria extra excluída com registro, 6.33) |
| `topics` | `id`, `discipline_id`, `ordem`, `titulo`, `lei_seca`, `concl_pct` (cache) |
| `bizus` | `topic_id` PK (sem cascata: o tópico não some enquanto houver Bizu), `editado_em` |
| `bizu_paginas` | `id`, `topic_id`, `ordem`, `titulo` (vazio = "Página N"), `conteudo_json` (documento do editor, 4.8), `texto` (texto puro, para a busca) |
| `topic_prereqs` | `topic_id`, `prereq_id` (PK composta) |
| `availability` | `weekday` (0=seg … 6=dom), `minutos` |
| `weekly_metas` | `id`, `week_start` (início do cronograma), `fim` (último dia), `legado` (meta de segunda a domingo, de antes dos cronogramas), `gerada_em`, `modo_atraso` |
| `meta_items` | `id`, `meta_id`, `kind` (activity/reinforcement/deepening), `activity_type` (teoria/revisao/mapeamento/lei_seca/questoes/teste/sos), `reinforcement_level` (leve/medio/intenso, nulo se não for reforço), `discipline_id`, `topic_id`, `duration_min`, `scheduled_date`, `day_order`, `priority_delay` (indispensavel/desejavel/dispensavel/nulo), `status` (pendente/concluido/adiado/expirado), `created_at`, `expires_at`, `completed_at`, `material_path`, `bizu_md` (só texto antigo de bloco sem assunto, 4.8), `is_favorite`, `tags_json`, `origem_session_id`; `revisao_marcada` (0/1: revisão marcada pela pessoa, 6.4, sem `meta_id`), `baixa_por` (a revisão feita que deu baixa nesta atrasada) |
| `study_sessions` | `id`, `source` (cronometro/manual/simulado/arena), `discipline_id`, `topic_id`, `meta_item_id`, `simulado_id`, `tipo` (tipo de estudo, 4.3; pode ser nulo), `started_at`, `duration_min`, `correct`, `wrong`, `blank`, `formato` (ce/me, 6.21), `reviewed_before`, `gabarito_timing` (apos_cada/ao_final/nao_consultou), `created_at`, `page_from`, `page_to`, `page_count`, `note` (anotação, 6.39; todas podem ficar vazias) |
| `session_error_causes` | `session_id`, `cause` (desconhecimento/esquecimento/confusao_conceitual/interpretacao/falta_atencao/falta_tempo), `count` |
| `simulados` | `id`, `titulo`, `data`, `duration_min`, `file_path` (opcional), `formato` (ce/me, 6.21), `created_at` (o placar fica em `study_sessions`) |
| `level_changes` | `id`, `discipline_id`, `de`, `para`, `motivo`, `sessions_json`, `created_at` |
| `alerts` | `id`, `tipo` (reforco_expirando/infracao/falso_dominio/modo_atraso/bloco_abaixo_minimo), `ref_id`, `texto`, `created_at`, `ack_at` |
| `arena_cards` | `id`, `tipo` (cebraspe/pergunta_resposta), `discipline_id`, `topic_id`, `frente` (afirmativa ou pergunta), `verso` (resposta; nulo no tipo cebraspe), `gabarito` (C/E; nulo no tipo pergunta_resposta), `pegadinha`, `fundamento`, `fonte_chunk_id`, `fonte_texto`, `status`, `criado_por` (ia/manual/importado), `fsrs_json`, `due_at`, `anki_note_id`, `saida_motivo`, `saida_nota`, `saida_em`, `corrigido_em` |
| `caderno_erros` | `id`, `discipline_id`, `topic_id` (opcional), `motivo` (nao_sabia/confundi/li_errado/falta_tempo/chute), `enunciado`, `resposta_certa`, `anotacao`, `created_at` |
| `error_notebook_entries` | `id`, `document_id`, `numero`, `banca`, `orgao`, `cargo`, `ano`, `enunciado`, `discipline_id`, `card_id` (se já virou card) |
| `arena_reviews` | `id`, `card_id`, `reviewed_at`, `resposta` (C/E ou a letra), `rating` (1–4), `elapsed_ms`, `certa` (nulo em pergunta e resposta), `fora_da_conta` |
| `baralhos` | `id`, `nome`, `importado_em` (6.36) |
| `baralho_assuntos` | `id`, `baralho_id`, `ordem`, `caminho`, `nome`, `discipline_id` (opcional), `total`, `liberado_em` |
| `baralho_assunto_topicos` | `assunto_id`, `topic_id` |
| `baralho_cards` | `card_id` PK (`bk:<baralho>:<código>`), `baralho_id`, `assunto_id`, `codigo`, `tipo`, `letra`, `letras`, `frente_json`, `verso_json` |
| `reports` | `id`, `tipo` (como_estou/o_que_mudou/trajetoria/por_que_erro/pos_edital), `periodo_ini`, `periodo_fim`, `modelo`, `corpo_md`, `metricas_json`, `created_at` |
| `cut_scores` | `id`, `ano`, `cargo`, `nota_liquida`, `obs` |
| `avaliacoes` | `id`, `inicio` (único), `fim`, `tom`, `dados_json` (retrato), `criada_em`, `lida_em` |
| `compromissos` | `id`, `avaliacao_id`, `chave`, `ordem`, `compromisso_json`, `meta_item_id` (card criado) |
| `drive_documents` | `id`, `path` (único), `tipo` (pdf/docx/gdoc), `sha256`, `mtime`, `tamanho`, `discipline_id`, `status` (ok/sem_texto/erro/pendente_export), `paginas`, `indexado_em` |
| `drive_chunks` | `id`, `document_id`, `pagina_ini`, `pagina_fim`, `titulo`, `texto` |
| `drive_chunks_fts` | FTS5 com `content='drive_chunks'` (texto, titulo) |

**Horários fixos** (6.31): `settings.horarios` guarda `{ ativo, faixas }`, sete listas de `[começo, fim]` em minutos, de 0 = segunda a 6 = domingo. Salvar grava também a soma em `availability`, na mesma operação. Sem migração: a hora de cada bloco não é gravada. `settings.horarios_chegadas` guarda, só para o dia de hoje, o instante em que cada card foi posto no dia, para ele não começar antes disso.

**Cronograma livre** (6.16, 6.17 e 6.38): a migração `0021` só acrescenta `meta_items.da_pessoa` e `planejamentos.volta_pessoa_json`; `settings.baixaRetroativa` guarda quantos blocos a primeira passada concluiu, até a pessoa ver.

**Matérias extras** (6.33): as extras são as matérias com `block_id = 'extras'`, presas ao bloco reservado `extras` (`blocks`, com 0 itens e fora das telas do edital); `disciplines.excluida` marca a extra excluída com registro; `planejamentos.fatia_extras` guarda a fatia (de 5 a 50, padrão 20). A migração `0018` só acrescenta as colunas; o bloco `extras` é criado ao acrescentar a primeira extra.

**Google Agenda** (6.32): `settings.agenda` guarda `{ calendario, opcoes, enviado }`: o identificador da agenda no Google (nulo = desligada), a cor, o lembrete e o que incluir, e o último envio (quando, até que dia e um resumo por dia). Sem migração. A chave de acesso não é gravada em lugar nenhum.

**Outro concurso** (6.34, só na web): a tabela `concurso_da_pessoa`, de uma linha, guarda o perfil e o edital conferido em `dados_json`. A migração `0019` só acrescenta a tabela. O número não informado fica nulo ali; `blocks` e `disciplines` recebem o calculado, de que o motor precisa.

**Na nuvem (Firestore, só a web).** O acesso, os dossiês e os registros de estudo de cada pessoa (6.28).

| Documento | Campos | Quem lê | Quem escreve |
|---|---|---|---|
| `pessoas/<uid>` | `nome`, `email`, `situacao` (pendente/liberada/bloqueada), `pedidoEm`, `decididoEm` | A própria pessoa e o administrador | A pessoa só cria o próprio, como pendente, e o apaga ao apagar os dados (6.29), se não estiver bloqueada; o administrador muda a situação e apaga |
| `administradores/<uid>` | nenhum | A própria pessoa | Ninguém pelo app (criado à mão no console) |
| `dossies/<concurso>` | `arquivo` (texto do dossiê, até 900 KB), `publicadoEm` | Liberadas e administrador | Administrador |
| `registros/<uid>` | `vez` (qual computador grava, o último sinal e, só havendo marca, `depois`: a data dela), `ultimo` (o último envio), `concursos` (por concurso: a versão atual e a cópia guardada, cada uma com o conjunto, o tamanho e a conferência) | A própria pessoa, liberada ou administrador | A própria pessoa |
| `registros/<uid>/partes/<concurso>-<a\|b\|c>-<n>` | `dados` (pedaço do banco comprimido, até 921.600 bytes), `aparelho` | A própria pessoa | A própria pessoa, só o computador que está com a vez, e só no conjunto que não é o da cópia atual nem o da guardada |
| `apagados/<uid>` | `em` (hora do servidor), `login` (`sai` ou `fica`) (6.29) | Quem sabe o identificador, mesmo sem login; listar é proibido | A própria pessoa; ninguém apaga |

O banco de cada concurso continua inteiro no navegador; a nuvem guarda uma cópia comprimida dele, em até 20 partes. O administrador do projeto pode ver os documentos pelo console do Firebase.

Validações no banco: `correct + wrong + blank > 0`; Σ `session_error_causes.count` = `wrong`; `nivel_*` entre 1 e 4.

---

## 8. Design system

Direção **Divisa** (a partir da 0.7.0; prévia em `docs/design/previas/redesign/`): grafite, cantos retos, uma única cor de destaque e títulos em caixa alta na fonte Saira. Os valores ficam só em `apps/desktop/src/renderer/src/estilos.css`.

**Cor da interface.** A pessoa escolhe em Configurações › Aparência entre **amarelo queimado** (padrão) e **azul escuro**. Cada cor funciona no tema claro e no escuro. A troca vale na hora e, como o tema, acompanha a pessoa ao trocar de concurso (`settings.cor`; `data-cor` e `data-tema` no `<html>`).

**Alinhamento** (1.15.0):
1. No computador, controle tem **38 px** (`Botao` md, `campoBase`, `Segmentado`) ou **32 px** na linha compacta (`Botao` sm, `campoCompacto`). No toque, 44. Não some outra `h-` a esses campos.
2. Na mesma linha, todos têm a mesma altura e o mesmo centro.
3. Botões de uma mesma ação ficam juntos; nenhum é empurrado sozinho para a direita.
4. Texto de botão fica numa linha e dentro da borda.
5. A margem do conteúdo é a mesma em todas as telas.

As duas fumaças conferem isso em cada captura (`medir-alinhamento.mjs`). Exceção só com `data-altura-livre` e o motivo ao lado.

| Token | Amarelo, escuro | Amarelo, claro | Azul, escuro | Azul, claro | Uso |
|---|---|---|---|---|---|
| `--bg` | `#141312` | `#eae9e6` | `#101315` | `#e6e9eb` | Fundo da janela, com malha de pontos |
| `--sf` | `#211f1c` | `#ffffff` | `#1b2026` | `#ffffff` | Cartões, barra lateral e barra do topo |
| `--sf2` | `#181715` | `#f3f2ef` | `#14181c` | `#f0f2f4` | Campos e blocos dentro de cartões |
| `--gold` | `#c68d35` | `#b0771f` | `#486f9d` | `#1f3a5f` | Cor escolhida: ação principal, item selecionado, progresso |
| `--gold-tx` | `#d6a456` | `#77500f` | `#a3bbd6` | `#1f3a5f` | A cor escolhida em texto e no foco |
| `--al` | `#b5504a` | `#9f3530` | `#ab5543` | `#a3402f` | Tijolo: reforço, prazo, atraso, erro e abaixo da régua |

- **Cores por tipo de estudo** (4.4): `--teoria`, `--questoes`, `--mapeamento`, `--lei` e `--revisao` (escuro `#79a9f2`, `#5fd0e0`, `#cdb4f7`, `#e0b04a`, `#ee86c6`; claro `#1b5cae`, `#0a6475`, `#50259a`, `#7a5200`, `#a02678`), iguais nas duas cores de destaque. Teste e Simulado usam o texto normal; Estudo livre, Arena, Sem tipo, SOS e Aprofundamento, o cinza de apoio; **só o Reforço usa o tijolo `--al`**. Entrada e legenda usam as classes `.tipo-<id>` (cor do texto e da marca em 14% sobre o cartão); o passado esmaecido mistura a cor a 6% do fundo, sem `opacity`. O teste `tipos-estudo.test.ts` mede o contraste (≥ 4,5:1) nos quatro temas.
- **Sem verde, sem neon:** "feito", "certo" e "acima da régua" usam a cor escolhida ou o texto normal, com visto ou palavra ao lado. O nome `--gold` ficou por história: é a cor escolhida, qualquer que seja. `--ok*` e `--fed*` continuam existindo e apontam para ela ou para neutros.
- **Contraste:** todo texto passa de 4,5:1 (WCAG AA) nas duas cores e nos dois temas; o teste de fumaça mede em cada tela que captura.
- Cor nunca é o único sinal: reforço expirando também tem ícone e texto ("expira em 14 h").
- **Casca:** barra lateral recolhível (72 ou 248 px) e barra do topo com o concurso aberto, o tempo do bloco, a busca e o tema.
- O cronômetro mantém o **anel** de progresso, que é o mostrador padrão (4.3). Nos quatro mostradores, o **estudo** usa a cor escolhida (`--gold`) e o **descanso**, o cinza do tema (`--mu`), com o nome da etapa sempre escrito.
- **Stack visual:** Tailwind CSS v4, `cmdk` (paleta `Ctrl+K`), **Motion** (animações), Lucide.
- **Fontes empacotadas localmente** (`@fontsource`), para funcionar off-line: Saira na interface. O texto do Bizu e os PDFs exportados continuam em Inter e Plus Jakarta Sans, mais as fontes à escolha no editor (4.8).
- Bordas de 1 px, alta densidade limpa, sem efeitos de vidro nem gradientes. A linha de apoio vem abaixo do título, nunca uma etiqueta em caixa alta acima dele.
- Respeitar `prefers-reduced-motion`.

---

## 9. IA e MCP

> **Suspensa (2026-12-22).** A fase 5 nunca foi feita, e o desenho abaixo depende da API local do app do Windows, que está congelado. Se voltar, precisa de um desenho para a web.

### 9.1 Princípio
A IA **escreve**; o app **decide**. Nada que mude nível, crie reforço ou altere a meta depende da IA. A IA lê métricas, busca trechos, escreve Bizus, relatórios e **rascunhos** de flashcards.

Na web, a única IA em uso é a leitura do edital (6.34): ela só transcreve o PDF, o app confere no texto e a pessoa decide.

### 9.2 API HTTP local (`127.0.0.1:47821`)
- Escuta só em `127.0.0.1`. Recusa requisição cujo `Host` não seja `127.0.0.1:47821` ou `localhost:47821` (proteção contra DNS rebinding, como no `server.js` do Escritório).
- Exige `Authorization: Bearer <token>` lido de `%APPDATA%\pf-mentor-os\api-token`.
- Sem CORS.
- Toda escrita passa pelo `core-engine` (mesmas validações da interface).
- Se o app estiver fechado, o MCP responde: "Abra o DelogoCon para eu acessar seus dados."

### 9.3 Pasta de mentoria (onde você conversa com o Coruja)
O app tem o botão **Configurações → Instalar mentoria**, que copia `mentoria-template/` para `C:\Users\<você>\PF Mentoria\` e preenche os caminhos absolutos. Fica **fora do repositório** para que o `CLAUDE.md` de desenvolvimento não seja carregado (o Claude Code lê os `CLAUDE.md` das pastas acima).

```
PF Mentoria/
├── CLAUDE.md                 # persona do Inspetor Coruja, regras de tom, como usar as ferramentas
├── .mcp.json                 # pf-mentor-mcp (node <caminho>/packages/mcp-server/dist/index.js)
└── .claude/
    ├── settings.json         # "model": "haiku"
    └── commands/
        ├── como-estou.md
        ├── o-que-mudou.md
        ├── minha-trajetoria.md
        ├── por-que-eu-erro.md
        ├── pronto-pos-edital.md
        ├── bizu.md           # /bizu <tópico>
        └── forjar-cards.md   # frontmatter "model: sonnet"
```

Uso: abrir o Claude Code nessa pasta e digitar, por exemplo, `/como-estou`.

### 9.4 Os 5 relatórios

Cada comando: chama `get_report_inputs(tipo)` → escreve em português, sem inventar números (só os recebidos) → chama `save_report`. Tom do Coruja: direto, analítico, sem elogio vazio, sempre termina com ações.

| Comando | Período | Entradas (`get_report_inputs`) | Formato |
|---|---|---|---|
| `/como-estou` | últimos 7 dias | minutos estudados × meta, % da meta concluída, AL por disciplina, reforços abertos/expirados, sequência | SITUAÇÃO · PONTOS CRÍTICOS · 3 AÇÕES (≤ 200 palavras) |
| `/o-que-mudou` | 7 dias × 7 dias anteriores | Δ AL por disciplina, Δ minutos, mudanças de nível, causas de erro que mais cresceram | MELHOROU · PIOROU · POR QUÊ · AJUSTE (≤ 220) |
| `/minha-trajetoria` | desde o início | série semanal de AL por bloco, nota projetada por semana, % do edital, sequência máxima | LINHA DO TEMPO · TENDÊNCIA · PROJEÇÃO (≤ 250) |
| `/por-que-eu-erro` | 28 dias | 6 causas × disciplina, `gabarito_timing`, efeito de `revisei antes`, IA e TA médios | DIAGNÓSTICO · CAUSA DOMINANTE · CONTRAMEDIDAS (≤ 250) |
| `/pronto-pos-edital` | atual | Índice de Prontidão e componentes, cobertura por disciplina, projeção × corte, blocos abaixo do mínimo | VEREDITO · LACUNAS · PLANO DE 30 DIAS (≤ 300) |

### 9.5 Ferramentas do `pf-mentor-mcp`

| Ferramenta | Faz | Escreve? |
|---|---|---|
| `get_student_snapshot` | Horas da semana, sequência, AL por disciplina, níveis, alertas ativos | não |
| `get_edital_tree(disciplina?)` | Tópicos, pré-requisitos e % de conclusão | não |
| `get_current_meta` | Itens da semana com status e prioridade | não |
| `get_error_patterns(semanas=4)` | 6 causas por disciplina e casos de falso domínio | não |
| `get_report_inputs(tipo)` | Pacote de métricas do relatório (9.4) | não |
| `search_materials(consulta, disciplina?, limite≤5)` | Fatias do índice FTS5 com documento e página | não |
| `save_bizu(topic_id, markdown)` | Acrescenta uma página ao Bizu do assunto | sim |
| `create_card_drafts(cards[])` | Cria cards com status `rascunho`; exige `fonte_chunk_id` | sim |
| `save_report(tipo, markdown)` | Grava o relatório | sim |

Não existem ferramentas para criar reforços, mudar níveis ou reescrever a meta: isso é do `core-engine`.

### 9.6 Inspetor Coruja no Escritório de Agentes (desativado)

Desativado em 2026-12-16, para todas as versões, por decisão do usuário. O app não grava mais o `coruja-status.json`, não aceita `--avaliacao` e não tem opção para religar. Na abertura, apaga o `coruja-status.json` (e o `.tmp`) que uma versão anterior tenha deixado na raiz dos dados, para o Escritório não mostrar dados parados.

O personagem continua dentro do app: avaliação quinzenal (6.19), recados no Briefing e notificações.

### 9.7 Futuro: IA automática (Fase 6)
Botão "Gerar agora" e agendamento semanal no PF Mentor, rodando `claude -p --model haiku --output-format json --mcp-config <...>` como o `claude.js` do Escritório já faz. Fica para depois porque a v2 começa manual.

---

## 10. `CLAUDE.md` do repositório (conteúdo mínimo, criado na Fase 1)

- Ler `SPEC.md` antes de qualquer tarefa; citar a seção que está implementando.
- `packages/core-engine` não importa nada de I/O (sem `fs`, `electron`, banco, data atual: o "agora" é parâmetro).
- Cada regra da Seção 6 é escrita **teste primeiro**; os exemplos `EX-xx` são testes com o mesmo nome.
- Datas: instantes em UTC; dia de estudo em `America/Sao_Paulo`.
- Nenhum caminho fixo no código; tudo via `settings`.
- Interface em português do Brasil.
- Comandos: `pnpm dev`, `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm dist`.

Skills de desenvolvimento: criar **quando a fase precisar**, apontando para as seções do SPEC (sem copiar o conteúdo). Sugestões: `pf-regras` (Fase 2: como adicionar uma regra com teste) e `pf-ui` (Fase 1: tokens, componentes e referências visuais).

---

## 11. Qualidade, segurança e operação

- **Testes:** Vitest no `core-engine` (todos os `EX-xx` + casos de borda) e nos repositórios (banco em memória). Teste de fumaça do Electron (abre, migra, mostra o Briefing) com Playwright.
- **Migrações:** numeradas, executadas ao abrir; backup automático antes de migrar.
- **Backup:** ao abrir, se o último tiver mais de 24 h: `VACUUM INTO` em `<pasta de backup>\pf-mentor-AAAA-MM-DD.db`; mantém os 14 mais recentes. Botão "Restaurar backup".
- **Electron:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` no renderer; IPC com canais nomeados e validação dos dados (zod).
- **Empacotamento:** `electron-builder`, instalador NSIS, atalho no menu Iniciar, ícone próprio, "iniciar com o Windows" opcional.
- **Logs:** arquivo diário com rotação de 7 dias; nunca registrar conteúdo de material nem o token.
- **Web:** testes dos repositórios também no SQLite WASM; teste de fumaça com Playwright no Chrome e no Edge (`pnpm --filter @pf/web fumaca`), e a do toque, com um celular e um tablet (em pé e deitado) simulados (`pnpm --filter @pf/web fumaca:toque`). A política de segurança da página não permite scripts de fora nem chamadas a outro endereço.
- **Quem protege o quê na web:** quem decide é o Firebase, pelas regras de `apps/web/firestore.rules` (testadas no emulador, `pnpm regras:web`); a tela só mostra. O e-mail precisa estar verificado e o login ser do Google. Nenhuma chave, e-mail ou uid fica no repositório. A política de conteúdo libera só os endereços que o login e o Firestore usam. Limites que ficam: o bloqueio protege só o que está no Firebase (o código é aberto); um dossiê já recebido fica no navegador; mudar o relógio engana os 7 dias; quem usa o mesmo perfil do navegador consegue, com ferramentas técnicas, ler os dados de outra conta (o app separa as contas, mas não as criptografa).
- **Limites da nuvem dos registros:** fechar o navegador logo depois de registrar pode não dar tempo de enviar (sobe na próxima abertura ali); fechar a aba não libera a vez na hora (até 10 minutos); dois navegadores no mesmo computador contam como dois aparelhos; os registros ficam no projeto do administrador, que pode vê-los pelo console; o plano grátis não tem cópia de segurança do Firestore, e a proteção é a cópia no computador e a da nuvem; limpar os dados do site apaga só o que ainda não tinha subido; relógio errado pode mostrar ou esconder o aviso de outro computador, sem perda; o tempo correndo no cronômetro fica no computador até ser registrado.
- **Publicação da web:** Firebase Hosting, no projeto do login, com `pnpm publicar:web` (confere as regras do Firestore no ar, testa, constrói, confere o pacote, publica e confere o endereço). Se as regras no ar forem diferentes das de `apps/web/firestore.rules`, ele para antes de tudo e mostra o comando que as publica: o site novo com as regras antigas não salva nada na nuvem. A página não pode ser embutida em outra (`frame-ancestors 'none'`) e vale na hora; os arquivos de cada versão ficam guardados no navegador por 1 dia. Uma aba aberta durante a publicação continua na versão antiga; a parte que ela ainda não tinha carregado avisa para recarregar.
- **Instalar (4.17):** o manifesto e os ícones vêm do próprio site, sem mudar a política de conteúdo. No Hosting, o manifesto vale na hora e os ícones ficam 1 dia, como os outros arquivos. `pnpm publicar:web` recusa pacote sem manifesto ou ícones e confere os dois no endereço publicado; só publica com a versão do topo de `apps/web/novidades.json` datada.
- **Material do Gran:** fica no seu computador; para a IA vão no máximo 5 trechos por consulta.

---

## 12. Roadmap

| Fase | Entrega | Pronto quando |
|---|---|---|
| **0 — Testes de viabilidade** ✅ concluída em 2026-12-14 | Esqueleto electron-vite + React; `node:sqlite` no processo main; FTS5 disponível; Drizzle com `node:sqlite` (sim/não); extrair 1 PDF do Gran e 1 Caderno de Erros `.docx` reais; gerar um `.exe` | Relatório curto com as decisões registrado em `docs/decisoes.md` |
| **1 — MVP útil** ✅ implementada em 2026-12-14 (edital provisório; ver `docs/decisoes.md`) | Monorepo, `CLAUDE.md`, temas claro/escuro, barra lateral recolhível, `Ctrl+K`, seed do edital revisado, onboarding, cronômetro, registro de bateria com 6 causas + Calculadora (6.1), lançamento de simulado (4.7, sem os reforços), Briefing básico, backup | Você consegue registrar o estudo do dia e um simulado e ver a nota líquida; `EX-01…03` passando |
| **2 — Motor da mentoria** ✅ implementada em 2026-12-14 (falta a semana real; ver `docs/decisoes.md`) | Meta semanal (6.4), calendário com trava (6.5), reforços (6.2, inclusive os gerados por simulado), Modo Atraso (6.6), alertas e notificações, status do Coruja | `EX-04…07`, `EX-11`, `EX-13`, `EX-14`, `EX-19` passando; uma semana real planejada pelo app |
| **3 — Arena e Falso Domínio** ✅ implementada em 2026-12-15 (edital 2025 transcrito, com as questões por disciplina da prova de 2025; falta importar os seus CSVs no app; ver `docs/decisoes.md`) | Arena FSRS (6.9) com importação dos CSVs, Falso Domínio (6.3), Bizu, rastreamento do edital (6.10) | `EX-08…10`, `EX-15` passando; seus CSVs de flashcards importados |
| **4 — Painéis e materiais** | Desempenho, Padrão de Erros, Benchmark (6.12), Jornada (6.13), Favoritas; indexador (6.14) com Caderno de Erros | `EX-16…18` passando; busca encontra trechos nos seus PDFs. **Feita em 2026-12-15** (falta medir nos 258 PDFs reais no primeiro uso) |
| **4b — Planejamento** | Card aberto com registro do tempo real (6.15), planejamento por matérias (6.16), Ciclo (6.17), conteúdo Livre ou Mentor com incidência dos dossiês (6.18) | `EX-20…26` passando. **Feita em 2026-12-15** (ver `docs/decisoes.md`) |
| **4c — Avaliação quinzenal** | Avaliação do Coruja (6.19) e telas (4.10) | `EX-27…33` passando. **Feita em 2026-12-15** (ver `docs/decisoes.md`) |
| **5 — IA** | API local (9.2), `pf-mentor-mcp` (9.5), pasta de mentoria (9.3), 5 relatórios (9.4) | `/como-estou` gera e grava um relatório |
| **6 — Opcionais** | Exportação para o Anki, IA automática (9.7), exportação de `.gdoc` pela API do Google | Cada item tem seu próprio critério, definido ao iniciar |

| **Web — etapa 1** | O app no navegador (`docs/superpowers/plans/2026-12-21-web-etapa-1-navegador.md`) | Roteiro da fumaça da web sem falhas no Chrome e no Edge. **Implementada em 2026-12-21**, ainda não publicada |
| **Web — etapa 2** | Dossiê como arquivo; login com Google, liberação de pessoas e publicação de dossiês (4.16, 6.27). Plano do login: `docs/superpowers/plans/2026-12-21-web-etapa-2b-login.md`; roteiro: `docs/roteiro-firebase.md` | `EX-75…86` e as regras do Firestore passando; conferido no projeto real com duas contas |
| **Web — etapa 3** | Registros de estudo na nuvem, um computador por vez (6.28). Desenho: `docs/superpowers/specs/2026-12-22-web-etapa-3-nuvem-design.md`; plano: `docs/superpowers/plans/2026-12-22-web-etapa-3-nuvem.md` | `EX-87…95` e as regras do Firestore passando; fumaça da web com dois computadores no Chrome e no Edge; conferido no projeto real em 2026-12-22, com a mesma conta em dois navegadores. No ar desde 2026-12-22 |
| **Web — no ar** | Site publicado no Firebase Hosting (11). Desenho: `docs/superpowers/specs/2026-12-22-web-publicar-design.md` | No ar desde 2026-12-22. Entrada com Google, bloqueio e remoção conferidos no endereço `.web.app` |
| **Web — etapa 4** | Instalar o app (4.17) e congelar o do Windows na 0.11.0 (1). Desenho: `docs/superpowers/specs/2026-12-22-web-etapa-4-instalar-design.md`; plano: `docs/superpowers/plans/2026-12-22-web-etapa-4-instalar.md` | Fumaça da web no Chrome e no Edge; conferido à mão no endereço publicado. **Implementada em 2026-12-22** e no ar desde o mesmo dia; falta conferir a instalação no Windows pelo endereço publicado |
| **Web — etapa 5** | Celular e tablet (4.18). Desenho: `docs/superpowers/specs/2026-12-22-web-etapa-5-celular-design.md`; plano: `docs/superpowers/plans/2026-12-22-web-etapa-5-celular.md` | `fumaca:toque` no Chrome e no Edge; computador sem mudança; conferido à mão num Android e num iPhone ou iPad. **Implementada em 2026-12-22** e no ar desde o mesmo dia; provada no Android, falta iPhone ou iPad |
| **Web — porcentagem no planejamento** (1ª das seis pedidas em 2026-12-22) | Tempo de cada matéria em %, sessões ou horas (1.3.0) | Na `main` em 2026-12-23 (PR 11) |
| **Web — revisões marcadas** (2ª) | Revisões de 24h, 7, 21, 60 dias ou data livre (1.4.0) | Na `main` em 2026-12-23 (PR 12) |
| **Web — cronômetros** (3ª) | Livre, Regressivo, Pomodoro, quatro mostradores e tela cheia (1.5.0) | Na `main` em 2026-12-23 (PR 13) |
| **Web — horários fixos** (4ª) | Blocos com começo e fim nas faixas de cada dia (1.6.0). Desenho: `docs/superpowers/specs/2026-12-23-horarios-fixos-design.md` | Na `main` em 2026-12-23 (PR 14) |
| **Web — Google Agenda** (5ª) | Cronograma na agenda da pessoa (6.32, 1.7.0). Desenho: `docs/superpowers/specs/2026-12-23-google-agenda-design.md` | `EX-148…160` e as duas fumaças passando. Na `main` (PR 15) e no ar desde 2026-12-26; conferida no computador com o Google de verdade. Falta provar no iPhone com o app instalado |
| **Web — comunidade** (6ª) | XP, personagem e Delegacia. Desenho: `docs/superpowers/specs/2026-12-23-comunidade-design.md` | Desenho aprovado e planos 6a e 6b escritos; código depois da 4ª e da 5ª |
| **Web — matérias extras** (pedida em 2026-12-26, fora das seis) | Matérias além do edital, com fatia própria do tempo e exclusão só delas (6.33, 1.8.0). Desenho: `docs/superpowers/specs/2026-12-26-materias-extras-design.md` | `EX-174…184` e as duas fumaças passando; catálogo de 71 matérias aprovado. Na `main` (PR 17) e no ar desde 2026-12-27. Falta provar no site com conta de verdade |
| **Web — subir edital** (pedida em 2026-12-27, fora das seis) | Outro concurso a partir do PDF do edital, lido pelo Gemini e conferido pela pessoa (6.34, 1.9.0). Desenho: `docs/superpowers/specs/2026-12-27-subir-edital-design.md` | `EX-185…205` e as duas fumaças passando. Falta: ligar o AI Logic e o App Check no console, e ler um edital de verdade no site |

### 12.1 Estudei
Descontinuado em 2026-12-14: o PF Mentor é o único registro de estudo. Não há extensão nem importação.

### 12.2 Prévia de design em cada fase
Antes de escrever o código das telas de uma fase:
1. montar uma **prévia visual** de todas as telas novas da fase, com dados de exemplo realistas, **nos temas claro e escuro**, lado a lado ou com alternância;
2. publicar a prévia para você ver e comentar;
3. só começar o código depois da sua aprovação; ajustes pedidos voltam para a prévia primeiro.

As prévias ficam guardadas em `docs/design/previas/fase-N.html`.

---

## 13. Prompt inicial para o Claude Code

A Fase 0 está concluída (ver `docs/decisoes.md`). Para cada fase seguinte:

```
Leia SPEC.md e docs/decisoes.md. Para a Fase N: primeiro monte a prévia de design (12.2) nos temas
claro e escuro e pare para eu aprovar. Depois da aprovação, implemente a fase escrevendo os testes
EX-xx antes do código, e pare para eu revisar no fim.
```

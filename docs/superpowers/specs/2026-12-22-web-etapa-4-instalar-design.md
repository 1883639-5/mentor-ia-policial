# Etapa 4 da versão web: instalar o app e congelar o do Windows

Data: 2026-12-22. Situação: **aprovado em 2026-12-22**, com a prévia. Implementado em 2026-12-22, ainda não publicado. Plano: `docs/superpowers/plans/2026-12-22-web-etapa-4-instalar.md`.

Fecha a etapa 4 do [desenho da etapa 1](2026-12-21-app-no-navegador-design.md); a publicação já saiu, no [desenho do Hosting](2026-12-22-web-publicar-design.md). Prévia das telas: `docs/design/previas/instalar/index.html`.

## 1. Para que serve

Até 10 pessoas usam o DelogoCon numa aba, no meio das outras. Instalado, ele ganha janela própria e ícone no menu Iniciar, e a pessoa abre como abre qualquer programa. É o mesmo site, com a mesma conta e os mesmos registros.

A etapa também encerra a dúvida sobre os dois apps: a web passa a ser o DelogoCon que evolui.

**Fora desta etapa:** abrir sem internet, notificações na web, busca nos PDFs na web, telas de celular, lojas de aplicativos, domínio próprio.

**Seria fracasso:** oferecer um botão que não faz nada; a janela instalada e a aba brigarem pelos registros; alguém perder registro ao desinstalar; quem usa o app do Windows ficar sem ele.

## 2. Decisões do usuário (2026-12-22)

| Pergunta | Decisão |
|---|---|
| App do Windows | **Congelar.** Sai a 0.11.0, com o que já está pronto e sem a incidência dos dossiês. Depois, só correção grave |
| Abrir sem internet | **Fica para depois.** Se fizer falta no uso, vira etapa própria |
| Onde fica o botão | **Menu e Configurações** |

## 3. Caminhos considerados

**Instalação**

| Caminho | A favor | Contra |
|---|---|---|
| **Botão próprio, com o convite do navegador (escolhido)** | A pessoa acha o botão dentro do app, e a janela de confirmação é a do navegador | Só o Chrome, o Edge e parentes avisam o site; nos outros, o cartão explica |
| Só o manifesto, sem botão | Quase nada a fazer | Depende de a pessoa notar o ícone na barra de endereço |
| `navigator.install()`, a API nova que a [MDN recomenda](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event) | Seria o caminho mais simples | Ainda não está em todos os navegadores que as pessoas usam. Reavaliar quando estiver |

**App do Windows:** manter os dois dobraria testes e lançamentos; aposentar tiraria a busca nos PDFs, que não tem substituto na web. Congelar custa pouco e pode ser desfeito.

O que só o app do Windows faz: Materiais e busca nos PDFs, caderno em `.docx`, ligar e abrir um PDF no bloco e no simulado, backup diário em pasta, PDF exportado direto para uma pasta, notificações do Windows, dossiê importado de arquivo, uso sem internet e sem login. O que só a web faz: login, nuvem dos registros, troca de computador e dossiê publicado.

## 4. Instalar

### 4.1 O que o navegador exige

Pelos [critérios do Chrome](https://web.dev/articles/install-criteria): HTTPS, manifesto com nome, ícones de 192 e 512 px, endereço inicial e janela própria. O convite só vem depois de a pessoa ter clicado na página e passado 30 segundos nela, e nunca se o app já está instalado. Funcionar sem internet **não** é exigido, nem pelo [Edge](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/).

### 4.2 Manifesto e ícones

- `apps/web/public/manifest.webmanifest`: nome e nome curto `DelogoCon`, `lang` `pt-BR`, `id`, `start_url` e `scope` `/`, `display` `standalone`, fundo `#141312`, cor da barra `#211f1c`.
- Ícones em `apps/web/public/icones/`, feitos de `apps/desktop/build/icone.svg`, a marca atual: 192 e 512 px como estão, e um de 512 px com margem maior (`maskable`), para sistemas que recortam em círculo. Os PNGs entram no git, com o comando que os gera.
- O ícone da aba ainda é o da marca antiga. Passa a ser o mesmo SVG.
- **Barra da janela:** acompanha o tema e a cor da interface (`<meta name="theme-color">` com o valor de `--sf`), na hora da troca.

### 4.3 Situações

| Situação | Como o app sabe | Menu | Cartão em Configurações |
|---|---|---|---|
| Oferecida | O navegador mandou o convite | **Instalar app** | Explica o que muda e traz o botão **Instalar app** |
| Sem convite, Chrome ou Edge | Nenhum convite até agora | — | O caminho pelo menu do navegador, e "se já instalou, abra pelo menu Iniciar" |
| Outro navegador | Nome do navegador, como a nuvem já faz | — | "Para instalar, abra este endereço no Chrome ou no Edge" |
| Acabou de instalar, e a aba continua | O navegador avisa que instalou | — | "Instalado. Abra pelo menu Iniciar ou pela área de trabalho" |
| Na janela instalada | A página está em janela própria | — | "Você está no app instalado", e como desinstalar |

- O item do menu fica no pé da barra lateral, acima de Atualizações. Recolhida, sobra o ícone, com o nome na dica.
- Clicar abre a janela de confirmação do navegador. Cada convite serve uma vez só. Se a pessoa cancelar, o item some e volta quando o navegador oferecer de novo; o app não insiste nem mostra aviso.
- O cartão aparece sempre na web, abaixo do cartão Conta. O app não consegue distinguir com segurança "já instalado" de "o navegador ainda não ofereceu", então um texto só atende os dois casos.
- No Windows (Electron) nada disso aparece.

Caminhos pelo menu, conferidos na ajuda do [Chrome](https://support.google.com/chrome/answer/9658361?hl=pt-BR) e do [Edge](https://support.microsoft.com/pt-br/topic/instalar-gerenciar-ou-desinstalar-aplicativos-no-microsoft-edge-0c156575-a94a-45e4-a54f-3a84846f6113):

- Chrome: **Mais (⋮) › Transmitir, salvar e compartilhar › Instalar esta página como um app…**
- Edge: **Configurações e muito mais (…) › Mais ferramentas › Aplicativos › Instale este site como um aplicativo**

### 4.4 A janela instalada e a aba

- As duas são o mesmo navegador: mesma conta, mesmo banco, mesma vez na nuvem. A trava de uma aba por vez vale entre elas sem mudança no código.
- O texto muda para "**O DelogoCon já está aberto em outra aba ou janela**" e "Só uma grava por vez, para nada se perder."
- Instalar no Chrome e também no Edge conta como dois computadores, como já é hoje com dois navegadores.
- **Sem internet**, abrir a janela mostra a página de sem conexão do navegador. O cartão avisa: "Para abrir, ainda precisa de internet."
- **Atalhos:** numa aba, o navegador fica com Ctrl 1 a Ctrl 7 para trocar de aba. Na janela instalada eles devem chegar ao app. A frase do cartão que promete isso só entra se a conferência da primeira tarefa confirmar, no Chrome e no Edge.
- **Desinstalar** pode apagar os dados do site, se a pessoa marcar essa opção. O que já subiu volta da nuvem; o que faltava enviar se perde. O cartão e a Ajuda dizem para esperar o **Salvo** antes.

### 4.5 Peças

| Peça | Papel |
|---|---|
| `apps/web/src/instalacao.ts` (novo) | Guarda o convite, diz a situação e avisa quando ela muda. Recebe a janela por parâmetro, para ter teste. Começa a ouvir antes do login, para não perder o convite |
| `packages/servicos/src/canais.ts` | `instalacaoLer`, `aoMudarInstalacao` e `instalar` em `ApiPf`, no molde de `nuvemLer`. No Windows, `instalacaoLer` devolve nulo |
| `apps/web/src/ponte.ts` | Liga os três |
| `apps/web/src/barra-da-janela.ts` (novo) | Pinta a barra da janela quando o tema ou a cor mudam, também nas telas de entrada |
| `navegacao.tsx` e `Configuracoes.tsx` | O item e o cartão da prévia. Nenhuma tela pergunta "é web?" |
| `apps/web/firebase.json` | Manifesto sem cache; ícones por 1 dia, como os outros arquivos |
| `scripts/pacote.mjs` e `scripts/publicar.mjs` | Recusam pacote sem manifesto ou ícones, e conferem os dois no endereço publicado |

A política de conteúdo da página não muda: manifesto e ícones vêm do próprio site.

## 5. Congelar o app do Windows

- **0.11.0:** a `main` como está, lançada com `pnpm lancar`, a seu pedido. As novidades dizem, em português simples:
  - o dossiê agora é um arquivo que a pessoa importa, e os editais não trazem mais incidência pronta;
  - o DelogoCon continua no navegador, e esta é a última versão do Windows com novidades;
  - o app instalado continua funcionando, e correções graves ainda chegam por ele.
- **Correção grave** é perda de dados, app que não abre ou falha de segurança. Sai de um ramo tirado de `v0.11.0`, para não levar junto o que foi feito só para a web. Hoje o `pnpm lancar` só aceita sair da `main`: isso se ajusta no dia em que houver uma correção, não antes.
- **No código:** a pasta `apps/desktop` fica, porque as telas da web moram nela. `pnpm test` e `pnpm typecheck` continuam cobrindo tudo. A fumaça do Windows passa a ser obrigatória só ao mexer em `src/main` ou `src/preload`, ou ao lançar correção.
- **Novidades da web:** hoje a tela Atualizações da web mostra a versão do Windows. A web ganha a própria lista, `apps/web/novidades.json`, a partir da **1.0.0**, com login, nuvem e instalação. O histórico do Windows deixa de aparecer nela.
- **Textos:** README (a web primeiro, o Windows depois, com a situação dele), Ajuda (artigo **Instalar no computador**, só na web), `CLAUDE.md`, `docs/decisoes.md` e SPEC 1, 2, 4.17 (nova), 11 e 12. O endereço do site não entra no repositório: o README diz para pedi-lo a quem administra.
- **IA (SPEC 9, fase 5):** nunca foi feita, e o desenho dela depende da API local do app do Windows. Fica suspensa; se voltar, precisa de um desenho para a web.

## 6. Como saber que está pronto

1. Testes de `instalacao.ts`: convite chega, é usado, é recusado, chega de novo; instalou; janela própria; outro navegador.
2. Fumaça da web, no Chrome e no Edge: o próprio navegador diz que o site é instalável, sem erros no manifesto; com um convite de mentira, o botão aparece no menu e em Configurações e some depois de usado; telas novas nos quatro temas, com contraste medido.
3. No endereço publicado, à mão, no Chrome e no Edge: instalar; ver o ícone no menu Iniciar; abrir; **entrar com Google na janela instalada**; atalhos; aba e janela ao mesmo tempo; trocar o tema; desinstalar.
4. As fumaças atuais continuam passando, a do Windows inclusive.
5. A 0.10.0 instalada se atualiza sozinha para a 0.11.0.

## 7. Ordem do trabalho

| Passo | Modelo e esforço |
|---|---|
| 1. Prova: manifesto e ícones, instalação de verdade no Chrome e no Edge a partir de `localhost` | Sonnet, médio |
| 2. `instalacao.ts`, canais e ponte, teste primeiro | Sonnet, alto |
| 3. Menu, cartão, aviso de aba e barra da janela | Sonnet, alto |
| 4. Novidades da web, pacote, publicação e cabeçalhos | Sonnet, médio |
| 5. Fumaça, Ajuda, README e SPEC | Sonnet, médio |
| 6. Revisão final | Opus, alto |
| 7. Novidades da 0.11.0 e ensaio do instalador | Haiku, baixo |

Publicar a web e lançar a 0.11.0 são passos separados, só a seu pedido. **A 0.11.0 sai depois da web**, porque as novidades dela apontam para lá.

## 8. Decisões que tomei e você pode mudar

- Os nomes **Instalar app** (menu e botão) e **Instalar no computador** (cartão).
- A web começa a própria contagem em **1.0.0**.
- Nenhum convite que salta na tela: só o item do menu e o cartão.
- No celular, o Chrome também pode oferecer a instalação, com as telas de computador. Não bloqueio; as telas próprias são a etapa 5.

## 9. Ponto em aberto

As versões antigas do Windows, até a 0.10.0, continuam para baixar no GitHub, e o edital da PF dentro delas traz a incidência tirada dos dossiês. Depois da 0.11.0, **recomendo tirar do ar os instaladores antigos**. Isso não limpa o histórico do git, que é público e também a contém; limpar exigiria reescrever o histórico, um trabalho à parte.

# Etapa 1 da versão web: o app no navegador

Data: 2026-12-21. Situação: **aprovado em 2026-12-21**, com a seção 4.4 (dossiês enviados pelo administrador). Nada implementado.

## 1. Para que serve

Até 10 pessoas usam o DelogoCon com a própria conta Google, no computador e no celular, com você decidindo quem entra e sem sair do plano grátis do Firebase. Esta etapa entrega a base: **o app atual abrindo e funcionando dentro do navegador**, sem login e sem nuvem.

| Etapa | Entrega |
|---|---|
| **1. App no navegador (este documento)** | Telas, regras e banco funcionando fora do Windows |
| 2. Login e administração | Entrar com Google; você libera, bloqueia ou remove |
| 3. Nuvem | Salvar e abrir em outro aparelho |
| 4. Publicar e instalar | Endereço no ar e botão "Instalar" |
| 5. Celular e tablet | Prévia de design e telas responsivas (implementada em 2026-12-22; [desenho](2026-12-22-web-etapa-5-celular-design.md), SPEC 4.18) |

**Objetivos**

- Mesmas telas, regras e números do app do Windows, com o mesmo código.
- Dados continuam lá depois de fechar o navegador, e o app não depende de servidor para funcionar.
- O app do Windows continua funcionando como hoje.
- A incidência dos dossiês continua funcionando como hoje. Esta etapa **não publica** nada: a web roda só no seu computador. A publicação para outras pessoas vem na etapa 2, com a incidência saindo dos arquivos do site (seção 4.4).

**Fora desta etapa:** login, nuvem, publicação, instalação, funcionamento sem internet na primeira abertura, layout de celular e notificações do sistema.

**Seria fracasso:** manter duas cópias das regras ou dos canais, ou perder um registro que a tela disse que salvou.

## 2. O que existe hoje

- As telas (React) não usam Windows nem arquivos: tudo passa por `window.pf`, com cerca de 100 canais definidos em `src/shared/canais.ts`.
- Os canais ficam em `src/main/ipc.ts`. Quase todos só validam a entrada e chamam `@pf/database`. Só seis abrem janela ou arquivo: foto, escolher pasta, escolher arquivo, abrir arquivo e os dois PDFs. Outros três dependem de pasta: importar flashcards, indexar materiais e backup.
- `@pf/database` usa do SQLite apenas `prepare`, `exec`, `close` e `isOpen`. Arquivos e pastas aparecem só em `materiais.ts`, `backup.ts` e `perfis.ts`.
- `core-engine` não tem nada a mudar.

**Já testado em 2026-12-21:** o SQLite oficial para navegador (`@sqlite.org/sqlite-wasm`, 3.55.0) tem a busca FTS5 e abriu cópias dos quatro bancos, com integridade ok. Sem os PDFs, cada um tem de 324 a 636 KB. As consultas do app ainda não foram testadas nele; é a primeira tarefa do plano.

## 3. Caminhos considerados

O caminho geral foi escolhido em 2026-12-21: **app atual no navegador**, em vez de refazer os dados direto no Firebase ou só somar login ao programa do Windows. Dentro dele há duas decisões técnicas, que tomei assim:

| Decisão | Escolha | Alternativa descartada |
|---|---|---|
| Onde ficam os canais | Um módulo comum, usado pelo Windows e pela web | Reescrever para a web: menos mexida agora, mas toda mudança futura seria feita duas vezes |
| Onde ficam os dados | Banco na memória, salvo inteiro no armazenamento do navegador (IndexedDB) a cada mudança | Gravar direto em arquivo do navegador (OPFS): salva menos por vez, mas tem mais restrições, e a etapa 3 precisa da cópia inteira de qualquer forma |

## 4. Como fica

```
Telas (React, as mesmas)
   │ window.pf
   ├── Windows: preload ─► processo main ─┐
   └── Web:     ponte ───► Web Worker ────┤
                                          ▼
                         canais comuns (validação + chamadas)
                                          ▼
                          @pf/database + core-engine
                                          ▼
                 Windows: node:sqlite   Web: SQLite WASM
```

### 4.1 Peças

| Peça | Papel |
|---|---|
| `packages/servicos` (novo) | Recebe os canais de `ipc.ts` e o ciclo de `motor.ts`, sem Electron. O que depende do lugar chega por um objeto `Plataforma`: PDF, foto, importação de flashcards, backup, arquivos, notificação e aviso à tela |
| `apps/desktop/src/main` | Fica só com janela, registro dos canais, atualização e a `Plataforma` do Windows |
| `packages/database` | `Banco` passa a depender de uma interface mínima de SQLite. Ganha a entrada `@pf/database/web`, sem `node:*`. Os identificadores usam `crypto.getRandomValues`, que existe nos dois lados |
| `apps/web` (novo) | Projeto Vite com página própria, a ponte `window.pf`, o Worker, a `Plataforma` da web e o armazenamento. Importa as telas de `apps/desktop/src/renderer` |

As telas continuam onde estão, para o diff ficar pequeno. Elas leem `window.pf.recursos` (`materiais`, `pastas`, `abrirArquivo`, `atualizacao`) para saber o que esconder; nenhuma tela pergunta "é web?".

### 4.2 Dados

- Um banco por concurso, como hoje, com chave `<conta>/<concurso>`. Nesta etapa a conta é sempre `local`; na etapa 2 vira o identificador da pessoa. As poucas preferências em `localStorage` ganham o mesmo prefixo.
- **Quando salva:** depois de cada canal que alterou o banco e de cada ciclo do motor. A resposta de um canal que altera dados só volta à tela **depois de salvo**. Se salvar falhar, a tela recebe o erro.
- A cópia nunca é tirada no meio de uma transação.
- **Uma aba por vez:** a segunda aba mostra "O DelogoCon já está aberto em outra aba" e um botão "Usar aqui". Ao usar, a primeira aba salva, para e mostra o mesmo aviso.
- O app pede ao navegador armazenamento persistente. Mesmo assim, limpar os dados do navegador apaga tudo até a etapa 3 existir.
- Banco que não abre: a tela diz isso e oferece abrir outro concurso ou começar de novo naquele. Nada é apagado sem confirmação.
- **Nada é importado do app do Windows**, porque os dados de lá são só de teste.

### 4.3 O que muda para quem usa a web

| Hoje no Windows | Na web, nesta etapa |
|---|---|
| Pastas no começo do uso | A etapa das pastas some; restam concurso, nível e horas, e régua |
| Pastas e backup em Configurações | Somem |
| Materiais e busca nos PDFs | Some; no lugar, o menu, o `Ctrl+K` e o `Ctrl 6` abrem a lista de Bizus |
| Caderno de Erros em `.docx` | Some junto com Materiais; o **Caderno de erros** próprio continua |
| Ligar um PDF ao bloco ou ao simulado | Some |
| Importar flashcards de uma pasta | Botão que abre a escolha de arquivos `.csv` e `.json`; para `.csv`, a pessoa escolhe a matéria |
| Exportar PDF | Abre a impressão do navegador, com "Salvar como PDF". O rodapé fica mais simples |
| Foto do perfil | Escolha de arquivo, com o mesmo recorte quadrado |
| Trocar de concurso | Igual |
| Notificações do Windows | Não há; os avisos continuam no Briefing |
| Atualização | Mostra só as novidades; recarregar a página já traz a versão nova |

### 4.4 Dossiês: decisão de 2026-12-21 (vale a partir da etapa 2)

**Princípio:** o DelogoCon não distribui material de curso. Cada pessoa assina o seu curso (Gran, Estratégia, Caveira...) à parte. O app só mede o progresso. O dossiê é feito por você fora do app (no Gemini) e enviado pela página de administrador; o app lê o dossiê pronto e atualiza a página Concurso.

- **Etapa 1:** nada muda. A incidência dos editais continua embutida e a web não é publicada.
- **Etapa 2, página "Dossiês" do administrador:**
  1. O app exporta a lista de tópicos do concurso (identificador e título), para você colar no pedido ao Gemini. Assim cada linha do dossiê aponta para um tópico exato, sem adivinhar por título.
  2. O Gemini devolve um arquivo JSON num formato fixo: por tópico, incidência (alta, média ou baixa), documento, página e tema; e, se quiser, os itens por matéria.
  3. Você envia o arquivo. O app valida, mostra **o que vai mudar** (tópicos novos, alterados, sem correspondência) e só grava depois do seu "Publicar".
  4. O dossiê fica no Firebase, uma versão por concurso, e **só quem você liberou consegue ler**. A página Concurso, a tela Edital e o modo Mentor leem dali.
- **Por que JSON e não ler o PDF do dossiê:** ler PDF no navegador é frágil e erra sem avisar. O Gemini já escreve em formato fixo, e o app recusa o que estiver fora dele.
- **Nos arquivos do site:** `incidencia` e `incidenciaFonte` saem dos editais antes de publicar, porque qualquer pessoa pode baixar esses arquivos. Sem dossiê enviado, o modo Mentor trata todo tópico como incidência média, como já faz na PRF.
- **Atualizar um concurso:** sai edital novo, você gera outro dossiê, envia, confere a diferença e publica. Nada é reescrito à mão no código.
- **Textos:** a frase fixa "Itens por matéria estimados pelos dossiês", em Concurso, passa a depender da origem de cada concurso (no Cadete vem do item 8.1.1 do edital).

### 4.5 Segurança

- A página mantém uma política de conteúdo restrita: só código do próprio site, com a permissão extra que o SQLite exige (`'wasm-unsafe-eval'`). Nesta etapa, nenhuma chamada a outro endereço.
- O app do Windows mantém `contextIsolation`, `sandbox` e a validação de toda entrada.

## 5. Como saber que está pronto

1. Os testes atuais passam. Os de `packages/database` rodam **duas vezes**: no SQLite do Windows e no do navegador. Ficam de fora da segunda rodada só os de arquivos e pastas.
2. Testes novos: salvar e reabrir, falha ao salvar, cópia fora de transação, troca de concurso e troca de aba.
3. Uma fumaça da web, com Playwright no Chrome: começo do uso, planejamento, cronômetro, bateria, flashcard, caderno de erros, exportar PDF, trocar de concurso, recarregar e conferir que tudo continua lá, nos dois temas.
4. A fumaça do Windows continua passando.
5. Você usa a versão web no seu computador por alguns dias.

## 6. Ordem do trabalho

1. **Prova:** rodar os testes do banco no SQLite de navegador. Se algo sério falhar, paro e volto aqui antes de continuar.
2. **Prévia de design** das telas que mudam, nos dois temas (SPEC 12.2): começo do uso, Configurações, importar flashcards, aviso de outra aba e erro ao abrir. Você aprova antes do código das telas.
3. Canais comuns, com o Windows funcionando igual.
4. Projeto web: Worker, armazenamento e ponte.
5. Telas que mudam, PDF, foto e flashcards.
6. Fumaça da web e textos (SPEC 1, 2, 4 e 11, `docs/decisoes.md` e ajuda).

**Modelos:** Opus com esforço alto nos itens 1, 3 e 4; Sonnet com esforço alto nos itens 2, 5 e 6. Uma sessão nova para o plano e o código, partindo deste documento.

## 7. Decisões que tomei e você pode mudar

- O app do Windows continua existindo. Se ele será aposentado se decide na etapa 4. **Decidido em 2026-12-22:** congelado na 0.11.0 (`2026-12-22-web-etapa-4-instalar-design.md`, seção 5).
- Os brasões oficiais continuam, conforme a sua decisão anterior.
- Chrome e Edge atuais são os navegadores testados nesta etapa; Safari e celular ficam para a 4 e a 5.

## 8. Para quem for construir decidir

Nomes internos, formato das mensagens da ponte, divisão dos arquivos em `packages/servicos` e como parametrizar os testes do banco para os dois SQLite.

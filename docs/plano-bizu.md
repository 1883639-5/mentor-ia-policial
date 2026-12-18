# Plano — Bizu como material de estudo, e PDFs para o Drive

Status: **aprovado em 2026-12-18**. Etapa 1 pronta; etapas 2 a 6 por fazer. Prévias em `docs/design/previas/bizu/` (b1 a b5, claro e escuro) e PDFs de exemplo em `docs/design/previas/bizu/pdf/`. Seções do SPEC: 4.8 (Bizu), 4.9 (Materiais), 4.13 (Caderno de erros). Versão prevista: 0.6.0.

## Para quê
Montar o material de cada assunto dentro do DelogoCon, sem outro editor de texto, e ler esse material e os erros em PDF, pelo Drive, longe do computador.

## Como é hoje
- A lâmpada abre uma caixa de texto em Markdown, sem páginas, fontes ou cores, e só grava ao clicar em Salvar.
- O Bizu fica no tópico (`topics.bizu_md`) ou, em bloco sem tópico, no próprio bloco (`meta_items.bizu_md`).
- Nos quatro perfis deste computador não há nenhum Bizu escrito (conferido em 2026-12-17).
- O Google Drive para computador está instalado, com a pasta `G:\Meu Drive`. Salvar o PDF ali basta: o Drive envia sozinho.

## Como fica

### Páginas
Caminhos considerados:
1. **Você cria as páginas (escolhido).** Cada página tem título e cresce com o texto, sem limite. Funciona como divisória de fichário: "Conceito", "Pegadinhas", "Remédios".
2. Páginas automáticas em A4, como no Word. O texto muda de página a cada edição, as páginas não têm nome e fica difícil achar um tema.
3. Uma página só, com títulos. Mais simples, mas não atende ao pedido de várias páginas.

A quebra em folhas A4 acontece sozinha só no PDF.

### Editor (b1, b2)
- A lâmpada abre a janela no Edital, na Semana e no painel do bloco. É um Bizu por assunto, o mesmo nos três lugares.
- Páginas na lateral: criar, renomear, arrastar, duplicar e excluir (com confirmação).
- Quatro fontes: Inter, Source Serif, JetBrains Mono e Patrick Hand. Todas vão no instalador e funcionam sem internet.
- Tamanho de 12 a 32; Texto, Título e Subtítulo; negrito, itálico, sublinhado; listas; limpar formatação; desfazer e refazer.
- Quatro cores de texto (padrão, vermelho, azul, verde) e cinco de marca-texto (amarelo, verde, azul, rosa, laranja). O banco guarda o nome da cor, não o código, para ela se ajustar ao claro, ao escuro e ao PDF. Pior contraste medido: ver `contraste.cjs`.
- Salva sozinho cerca de 1 segundo depois da última tecla, e ao trocar de página, ao fechar a janela e ao sair do app. Se falhar, mostra o erro e mantém o texto na tela.
- Texto colado de outro lugar entra só com a formatação que o editor tem.
- Bloco da Semana sem assunto: a lâmpada pede primeiro o assunto da matéria.

### Materiais, aba Bizus (b3)
Lista com matéria, assunto, páginas e última edição. Filtros por matéria e assunto (o assunto libera depois da matéria, como no Caderno de erros) e busca no texto. Botões Abrir e PDF em cada linha, e Novo Bizu.

### PDF do Bizu (b4, `pdf/exemplo-bizu.pdf`)
- Cabeçalho com logo, concurso, matéria, assunto e última edição; rodapé com o número da folha. Sempre em fundo claro, A4.
- Escolha das páginas, e a opção de começar cada uma em folha nova.
- Pasta escolhida uma vez e lembrada por perfil (também em Configurações). Subpastas: `<concurso>\Bizus\<matéria>\<assunto>.pdf`.
- Exportar de novo substitui o arquivo, sem cópias repetidas no Drive. Se o PDF estiver aberto e travado, o app avisa e não perde nada.

### PDF do Caderno de erros (b5, `pdf/exemplo-caderno-de-erros.pdf`)
Por matéria inteira (separado por assunto) ou um assunto só. Traz motivo, data, enunciado, resposta certa e anotação. Um erro não é cortado entre duas folhas. Arquivo em `<concurso>\Caderno de erros\`.

## Decisões técnicas
- **Editor:** TipTap 3 (licença MIT, compatível com React 19). Fazer o editor à mão custaria mais e falharia em colar, desfazer e listas.
- **Banco:** tabela `bizus` (tópico, última edição) e `bizu_paginas` (ordem, título, conteúdo em JSON, texto puro para a busca). O conteúdo é validado no main com zod: só os tipos de bloco, fontes, tamanhos e cores da lista.
- **PDF:** `printToPDF` do próprio Electron, numa janela oculta sem JavaScript, com HTML montado no main a partir do JSON validado e com todo texto escapado. Sem biblioteca nova. A prova já foi feita com os dois exemplos.
- **Migração:** todo Bizu antigo em Markdown vira a página 1 (`converterBizusAntigos`). As colunas antigas ficam, sem uso, como segurança. A função está pronta e testada, mas só é ligada na abertura do app na etapa 2, junto com o editor novo: antes disso, o editor antigo ainda grava em Markdown. Bizu antigo de bloco sem assunto (`meta_items.bizu_md`) vira página quando o usuário escolher o assunto.
- **Proteção de dados:** hoje, quando um assunto sai do edital, o app apaga o tópico se nada mais o usa, e o Bizu não conta como uso. Com material grande isso seria perda. Um tópico com Bizu ou com erro anotado não será mais apagado. Teste primeiro.

## Etapas
| # | O que | Pronto quando | Modelo · esforço |
|---|---|---|---|
| 1 | Banco: tabelas, migração, conversão, proteção no edital, repositório | testes novos e antigos passam; cópia do seu banco real migra sem perda | Opus 5.5 · médio |
| 2 | Janela do editor com páginas, no Edital, na Semana e no painel do bloco | escrever, fechar e reabrir mantém tudo, nos dois temas | Sonnet 5.5 · alto |
| 3 | Aba Bizus em Materiais | filtros e busca funcionam | Sonnet 5.5 · médio |
| 4 | PDF do Bizu e pasta dos PDFs | PDF aberto e conferido, com acentos e nome de arquivo longo | Sonnet 5.5 · alto |
| 5 | PDF do Caderno de erros | por matéria e por assunto | Sonnet 5.5 · médio |
| 6 | Revisão, Ajuda, SPEC, decisões, novidades 0.6.0 | typecheck, testes e fumaça passam | Opus 5.5 · médio |

As etapas 2 a 5 dependem da 1; a 5 usa a base da 4.

## Fora desta versão
- Imagens e tabelas dentro do Bizu.
- Editar pelo celular: o PDF é só para leitura.
- Enviar direto pela internet ao Google (login e permissões). A pasta do Drive já resolve.
- Atualizar o PDF sozinho a cada edição. É possível depois, como opção.

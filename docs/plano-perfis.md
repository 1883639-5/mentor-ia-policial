# Plano: perfis por concurso, Mentor-IA Policial e atualizações

Junta o pedido novo com o plano anterior (distribuir o app e abrir para outros editais). As decisões do usuário estão no fim e já estão aplicadas no texto.

## O pedido
1. Quatro perfis: **PF (Agente)**, **PRF**, **Delegado PC-PR** e **Cadete PM-PR**, montados a partir de dossiês que você sobe.
2. O perfil aparece no canto superior esquerdo, com a marca da instituição.
3. O programa passa a se chamar **Mentor-IA Policial**.
4. Uma página que resume o edital e os dossiês do concurso escolhido.
5. Atualização automática pelo GitHub Releases.
6. Uma página de Atualizações, com as versões e o que mudou em cada uma.

## Como fica o plano anterior
- **Distribuição** (instalador, atualização automática, aviso do Windows): entra inteira, agora com o GitHub Releases.
- **Edital escolhido pela pessoa**: vira **perfis prontos**, montados por você a partir dos dossiês. É mais confiável que cada pessoa importar o próprio edital.
- **Importar qualquer edital com IA**: fica para depois. Os perfis cobrem os três concursos que você quer agora.
- **Outras bancas (múltipla escolha)**: passa a ser necessário se o Delegado PC-PR não for Cebraspe (veja o conflito 1).

## O que é viável, o que precisa de ajuste e o que é melhor descartar

| Item | Situação | Comentário |
|---|---|---|
| Perfis PF e PRF | Viável | Os dois são Cebraspe (certo ou errado). O motor serve como está; muda só o edital. |
| Perfil Cadete PM-PR | Viável | Múltipla escolha, como o Delegado: usa o mesmo formato de questão. Precisa do edital oficial e dos dossiês. |
| Perfil Delegado PC-PR | Viável com trabalho extra | Entra junto com o **formato de questão** escolhido em cada bateria e simulado (conflito 1). As provas discursiva, oral e de títulos ficam de fora. |
| Seletor de perfil no topo esquerdo | Viável | Cada perfil tem o próprio histórico, plano, reforços e Arena. |
| Nome Mentor-IA Policial | Viável | O nome promete IA e o app não usa IA hoje (conflito 4). |
| Brasões oficiais das instituições | Viável, com risco aceito pelo usuário | Veja o conflito 2. |
| Página do concurso (resumo do edital e dos dossiês) | Viável | Os dados vêm do edital oficial e dos dossiês, nunca inventados. O resumo é escrito com palavras nossas, sem copiar o texto dos dossiês. |
| Atualização automática pelo GitHub Releases | Viável | Repositório inteiro público, depois de uma revisão de dados pessoais (conflito 3). |
| Página de Atualizações | Viável | Lê o mesmo arquivo de novidades usado nas notas de cada versão. |
| Um banco só com todos os perfis misturados | **Descartar** | Teria que mudar toda tabela e toda consulta. Uma pasta de dados por perfil faz o mesmo com bem menos risco. |
| Versão para Mac | Depois | Precisa de um Mac para compilar e de conta de desenvolvedor da Apple (US$ 99 por ano). |

## Conflitos com o que já existe

1. **Formato de questão (decidido).** O app inteiro foi feito para o Cebraspe: nota líquida C − E, calculadora de agressividade, Certo ou Errado na Arena, "em branco" e os painéis. Agora cada bateria e cada simulado escolhe o formato ao ser lançado: **Certo ou Errado** ou **Múltipla escolha**. O perfil define o padrão (PF e PRF: Certo ou Errado; Delegado PC-PR e Cadete PM-PR: Múltipla escolha). As regras:
   - **Certo ou Errado**: como hoje. O desempenho é o líquido (C − E) ÷ total, a régua padrão é 60%, e a calculadora de agressividade e o "em branco" continuam.
   - **Múltipla escolha**: o desempenho é o acerto (certas ÷ total), sem desconto por erro, com **régua própria** (padrão 70%) nas Configurações. Não há calculadora de agressividade.
   - **As regras usam a régua do formato da bateria**: o nível do reforço sai da distância até essa régua. Falso domínio e recuperação passam a ser "régua + 10" (no Cebraspe, 70% como hoje). As faixas da avaliação passam a ser "abaixo da régua", "até régua + 10" e "até régua + 20" (no Cebraspe, 60, 70 e 80 como hoje). Nada muda para quem só usa Certo ou Errado.
   - Os painéis mostram o desempenho de cada formato separado. O Benchmark usa o formato da prova do perfil.
   - A Arena continua com Certo ou Errado e pergunta e resposta. Não há flashcard de múltipla escolha.
   - Vira a regra **6.21** da SPEC, escrita teste primeiro.
2. **Brasões oficiais (decidido: usar).** Os distintivos da PF e da PRF carregam as Armas Nacionais, que a Lei 5.700/1971 regula. Os da PC-PR e da PM-PR são símbolos do Estado. O usuário aceitou o risco de o app público parecer oficial e de um pedido de retirada. Para reduzir esse risco:
   - a frase "App independente, sem vínculo com a PF, a PRF, a PC-PR ou a PM-PR" aparece no primeiro uso e na página Atualizações;
   - cada brasão é um arquivo do perfil (`data/perfis/<id>/brasao.png`), então trocar por um emblema próprio é só substituir o arquivo, sem mudar código;
   - as imagens são as que o usuário enviou. A da PC-PR é recortada para mostrar só o distintivo.
3. **Repositório público (decidido).** Um repositório só, público, com o código e os lançamentos. Antes da primeira publicação:
   - uma revisão tira dados pessoais dos arquivos e do histórico do git (e-mail, caminhos da sua máquina, falas pessoais nos documentos de decisão);
   - os PDFs de editais e dossiês nunca entram no git: só o resumo do edital com palavras nossas e a fonte (a incidência também não entra desde a web 2A, SPEC 6.26);
   - o `.gitignore` ganha a pasta de PDFs.
4. **"IA" no nome (decidido: Mentor-IA Policial).** O app hoje funciona sem IA, e a Ajuda diz isso. O nome antecipa a Fase 5.
5. **Nome novo e instalação atual.** Se o identificador interno do app (`br.pfmentor.os`) mudar, o Windows instala um segundo programa ao lado do antigo. Plano: manter o identificador interno e trocar só o nome visível, o atalho e o ícone. A pasta de dados (`%APPDATA%\pf-mentor-os`) é fixa no código, então nada se perde.
6. **Seus dados atuais.** Na primeira abertura da versão nova, o banco atual vira o perfil **PF · Agente**, depois de um backup automático.
7. **Coruja no Escritório (decidido em 2026-12-16: desativado).** Sai de todas as versões, sem opção em Configurações, junto com o artigo da Ajuda. O app apaga o `coruja-status.json` antigo na abertura. O Inspetor Coruja continua dentro do app.
8. **Textos que citam a PF.** Primeiro uso, Edital, Painéis, Simulados, a barra lateral e a Ajuda citam PF, Agente ou Cebraspe. Eles passam a ler o perfil. A Ajuda ganha trechos por banca.

## Prévias (aprovadas em 2026-12-15)
Em `docs/design/previas/perfis/`, em claro e escuro:
- p1: perfil no topo, com o seletor aberto;
- p2: "Qual concurso?" no primeiro uso;
- p3: página Concurso, com os dados reais do edital da PF;
- p4: Atualizações, com uma versão pronta para instalar;
- p5: bateria em múltipla escolha.

Os brasões recortados ficam em `brasoes/`. O formato de questão não pede o número de alternativas, porque a régua por formato usa só o acerto.

## Como funciona

### Perfis
- `data/perfis/<id>/`, com três arquivos:
  - `perfil.json`: nome, cargo, banca, modo de correção, cores e emblema;
  - `edital.json`: o formato atual;
  - `concurso.json`: o resumo do edital e dos dossiês.
- Cada perfil tem o próprio banco em `%APPDATA%\pf-mentor-os\perfis\<id>\`. O último perfil usado fica gravado numa lista em `%APPDATA%\pf-mentor-os\perfis.json`.
- **Trocar de perfil** fecha o banco atual, abre o do outro perfil e recarrega a janela. No primeiro uso de um perfil, entra o passo a passo normal: níveis, tempo, pastas e régua.
- O primeiro uso do app ganha um passo novo: **Qual concurso?**

### Como entram os dossiês
Você coloca os PDFs (o edital oficial e os dossiês) numa pasta. Numa sessão comigo, eu leio tudo e monto os arquivos do perfil: matérias, tópicos, itens por bloco, incidência por tópico com a fonte e o resumo. Você revisa antes de ir para uma versão. Segue valendo a regra de não inventar tópicos: tudo sai do edital oficial.

### Página do concurso
Nome sugerido: **Concurso**. Ela mostra:
- cargo, banca, etapas, número de itens e duração;
- matérias com peso e itens;
- o que mais cai em cada matéria, pelos dossiês;
- datas e observações do edital, cada uma com a fonte (documento e página).

### Atualizações
- `electron-updater` procura versão nova ao abrir o app e a cada 6 horas. Baixa em segundo plano e avisa: "Versão 0.2.0 pronta: reiniciar agora ou depois". Antes de instalar, faz o backup do banco.
- A página **Atualizações** mostra:
  - a versão atual e o botão **Procurar agora**;
  - o andamento do download;
  - a lista de versões com Novidades, Melhorias e Correções.
- Uma fonte só: `novidades.json`. O script de lançamento usa esse arquivo para a página e para as notas da versão no GitHub.
- `pnpm lancar` sobe a versão, gera o instalador e publica no repositório, com o login do GitHub CLI (`gh`). Nenhuma chave fica no código.
- Sem assinatura digital, o Windows ainda mostra o aviso na **primeira** instalação. As atualizações seguintes não mostram.

## Etapas e esforço

Escala: 1 = a sessão de blocos e Ajuda.

**Todas as etapas estão feitas** (o plano fechou em 2026-12-17, com a versão 0.4.0 publicada).

| Etapa | O que entrega | Esforço | Situação |
|---|---|---|---|
| 0 | Prévias em claro e escuro: perfil no topo, "Qual concurso?", Concurso e Atualizações | ¼ | Feita em 2026-12-15 |
| 1 | Perfis: pasta por perfil, migração dos seus dados, troca de perfil, primeiro uso | ¾ | Feita em 2026-12-15 |
| 2 | Nome, emblemas e textos lidos do perfil (Ajuda incluída); Coruja no Escritório desativado | ½ | Feita em 2026-12-16 (versão 0.2.0) |
| 3 | Atualização automática, página de Atualizações e script de lançamento | ½ | Feita em 2026-12-16 (versão 0.1.0) |
| 4 | Página Concurso | ½ | Feita em 2026-12-17 (versão 0.4.0) |
| 5 | Conteúdo dos perfis PRF, Delegado PC-PR e Cadete PM-PR (a partir dos seus PDFs) | ¾ a 1¼, conforme o tamanho dos dossiês | Feita em 2026-12-17 (versão 0.4.0) |
| 6 | Formato de questão (regra 6.21): bateria, simulado, regras, painéis e Ajuda | 1 | Feita em 2026-12-17 (versão 0.3.0) |
| 7 | Revisão de dados pessoais, fumaça, SPEC e decisões; atualização testada de verdade (0.2.0 → 0.4.0) | ½ | Feita em 2026-12-17 |

**Total:** cerca de 4½ a 5 sessões como a de hoje.

**Ordem:** 0 → 1 → 3 (o app já se atualiza sozinho) → 2 → 6 → 4 → 5 → 7.

Para a etapa 5, você coloca numa pasta, para cada concurso (PRF, Delegado PC-PR e Cadete PM-PR), o **edital oficial em PDF** e os **dossiês**. Sem o edital oficial não há tópicos: a regra de não inventar continua.

## Pendências de conteúdo (não são código)
- **PF sem `concurso.json`**: a página Concurso do PF ainda não mostra etapas, datas e observações. Falta ler o edital do PF e preencher o arquivo, com a fonte (documento e página) de cada entrada.
- **PRF com o edital de 2021**: é o último edital publicado. Quando sair um novo, o `edital.json` da PRF precisa ser refeito a partir dele.
- **Incidência dos dossiês**: o que "mais cai" em cada perfil saiu do app na web 2A (2026-12-21): agora entra por um dossiê importado (SPEC 6.26), e você ajusta tópico a tópico na tela Edital.

## Fora desta entrega
- Importar um edital qualquer com IA.
- Provas discursiva, oral e de títulos.
- Versão para Mac.
- Assinatura digital do instalador.
- Relatório com IA (Fase 5).

## Decisões do usuário (2026-12-15)
- **Brasões**: os oficiais, com o risco aceito e o aviso de app independente.
- **Formato de questão**: múltipla escolha ou Certo ou Errado, escolhido em cada bateria e simulado; o padrão vem do perfil.
- **Régua da múltipla escolha**: régua por formato (acerto, padrão 70%).
- **GitHub**: repositório inteiro público, depois de uma revisão de dados pessoais.
- **Nome**: Mentor-IA Policial.
- **Quarto perfil**: Cadete da PM-PR, em múltipla escolha.
- **Coruja no Escritório (2026-12-16)**: desativado para todas as versões, sem opção para religar. O personagem (avaliação quinzenal, recados e notificações) continua.

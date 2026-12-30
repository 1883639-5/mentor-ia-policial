# Decisões técnicas

Data: 2026-12-14. Testes de viabilidade da Seção 12 do `SPEC.md`.

## Fase 0 — testes de viabilidade

### Resultado em uma linha
Todas as escolhas técnicas do SPEC v2 funcionam, inclusive no `.exe` empacotado. Nenhum bloqueio para a Fase 1.

### 1. Ambiente

| Item | Versão |
|---|---|
| Node (máquina) | 26.14.0 |
| pnpm | 12.29.0 (instalado globalmente com `npm i -g pnpm`; o Node 26 não traz mais o corepack) |
| Electron | 45.7.0, com Node 24.23.0 e Chrome 156 embutidos |
| SQLite embutido no Electron | 3.54.1 |
| electron-vite / Vite | 6.0.0 / 8.4.3 |
| React | 19.3.1 |
| TypeScript | 7.0.2 |
| electron-builder | 26.18.0 |
| Drizzle ORM | 0.45.4 |

**pnpm 12 — duas armadilhas resolvidas:**
- Configurações do pnpm agora ficam no `pnpm-workspace.yaml`, não no `.npmrc` (o `node-linker=hoisted` no `.npmrc` era ignorado). Usamos `nodeLinker: hoisted`.
- Scripts de instalação são bloqueados por padrão e a chave é `allowBuilds` (mapa `pacote: true/false`). `electron-winstaller` fica negado (só serve ao Squirrel; usamos NSIS).
- Na primeira instalação o binário do Electron não foi baixado; foi preciso rodar `node node_modules/electron/install.js` uma vez. Se acontecer de novo numa máquina limpa, é esse o comando.

### 2. Banco de dados — decidido: `node:sqlite` + Drizzle via `sqlite-proxy`

Verificado dentro do processo main do Electron, em desenvolvimento **e** no `.exe` empacotado (modo `--diagnostico-json=<arquivo>`):

| Verificação | Resultado |
|---|---|
| `node:sqlite` abre o banco em `%APPDATA%\pf-mentor-os\` com `journal_mode = wal` | OK |
| SQLite compilado com `ENABLE_FTS5` | OK |
| FTS5 com `unicode61 remove_diacritics 2`: "anulacao" encontra "anulação", "patrimonio" encontra "patrimônio" | OK |
| Drizzle ORM 0.45 sobre `node:sqlite` usando o driver `drizzle-orm/sqlite-proxy` (insert e select tipados) | OK |
| Backup com `VACUUM INTO` e reabertura da cópia em modo leitura | OK |

**Drizzle:** nenhuma versão (nem a 0.45 estável nem a 1.0-rc) tem driver próprio para `node:sqlite`. O driver `sqlite-proxy` resolve: recebe `(sql, params, método)` e nós executamos com `node:sqlite` usando `setReturnArrays(true)`. Migrações: `drizzle-kit generate` (dialeto sqlite) gera os `.sql`; o migrador do `sqlite-proxy` aplica. **Decisão: Drizzle 0.45 + sqlite-proxy.** Se um driver oficial para `node:sqlite` sair estável, a troca fica restrita ao arquivo de conexão.

Observação: a chamada ao banco pelo proxy é `async`, mas o `node:sqlite` é síncrono por baixo; é só a interface do Drizzle.

### 3. Materiais — decidido: `unpdf` + `mammoth`, sem OCR

Varredura completa de `<pasta de materiais>` (646 MB), extraindo, fatiando (3.000 caracteres, sobreposição de 300) e indexando em FTS5:

| Medida | Valor |
|---|---|
| Arquivos | 258 (257 PDF, 1 `.docx`) |
| Lidos com sucesso | 258 (0 erros) |
| PDFs escaneados (sem texto) | **0** — OCR continua fora do escopo sem prejuízo |
| Páginas isoladas sem texto | 62 páginas em 28 PDFs (capas/imagens) |
| Páginas / fatias | 17.110 / 18.491 |
| Tempo da primeira indexação completa | 213 s (o maior: `Vade-mecum-PF.pdf`, 1.676 páginas, 13 s) |
| Tamanho do índice | 64 MB |
| Tempo de busca (top 3) | 7 a 21 ms |

Buscas de teste devolveram os documentos certos, com página: "equação fundamental do patrimônio", "anulação ato administrativo", "firewall", "inquérito policial", "crase".

**Consequências para o indexador (Fase 4):**
- A primeira indexação leva ~3,5 min: roda em segundo plano (utility process ou worker), com progresso na tela, sem travar a interface. As seguintes só processam o que mudou.
- Remover cabeçalhos/rodapés repetidos antes de fatiar (ex.: `gran.com.br`, `6 de 6`): linha que se repete em mais de 50% das páginas de um documento é descartada.
- Não há arquivos `.gdoc` na pasta hoje; a regra de `pendente_export` fica, mas não é urgente.

### 4. Achados nos materiais que mudam o SPEC

1. **Os simulados trazem o gabarito em texto** (ex.: `pf-1-simulado...pdf`, página 15: linhas `Item 1 2 3…` / `Gabarito E C E…`). O Modo Simulado pode **ler o gabarito do próprio PDF** em vez de pedir para digitar. → SPEC 6.8 atualizado.
2. **O Caderno de Erros segue um padrão:** blocos que começam com `NNN. (BANCA/ÓRGÃO/CARGO/ANO)` seguidos do enunciado. Dá para separar cada erro como um registro e oferecê-lo como candidato a flashcard. Não tem títulos nem tabelas (o `mammoth` encontrou 0). → SPEC 6.14 atualizado.
3. **Já existem flashcards na pasta:** `A - EXTRA\Flashcards\POLÍCIA FEDERAL.apkg` (baralho do Anki) e CSVs no formato `pergunta,resposta` (`INFORMATICA\Redes e Internet I.csv`, `II.csv`). São cards de pergunta e resposta, não afirmativas Certo/Errado. → a Arena passa a ter dois tipos de card e uma importação de CSV (SPEC 6.9 e 7).

### 5. Empacotamento — decidido: electron-builder, instalador NSIS

- `pnpm dist` gera `apps/desktop/release/PF-Mentor-OS-Setup-0.0.1.exe` (117 MB) e `release/win-unpacked/`.
- O `app.asar` tem 11 MB e só leva `drizzle-orm` como dependência (o resto vai no bundle do Vite).
- Sem certificado de assinatura: o Windows SmartScreen vai avisar na instalação ("Editor desconhecido"). Aceitável para uso pessoal.
- Pendências para a Fase 1: ícone próprio (`build/icon.ico`), campo `author` no `package.json`.

### 6. Pendências e observações

- O bundle do renderer tem 568 KB: revisar na Fase 1 (é só React por enquanto; deve cair com a configuração de produção e divisão de código).
- O código da Fase 0: `src/main/diagnostico.ts` saiu na Fase 1 (o teste de fumaça o substitui); `scripts/spike-extracao.mjs` fica até a Fase 4 criar o indexador.
- `TypeScript 7` funcionou com `tsc --noEmit`; se alguma ferramenta futura (ex.: ESLint) não suportar, fixar a 6.x.

### 7. Como repetir os testes

```powershell
pnpm install
pnpm --filter @pf/desktop build
node apps\desktop\scripts\spike-extracao.mjs "<pasta de materiais>" extracao.json
pnpm dist
```

---

## Fase 1 — MVP útil (2026-12-14)

### Resultado em uma linha
Monorepo com `core-engine` (regras puras), `database` (esquema, migrações, seed, repositórios, backup) e o app com onboarding, Briefing básico, cronômetro, registro de bateria com Calculadora Cebraspe, lançamento de simulado, Edital e Configurações, nos temas claro e escuro. 43 testes de unidade e o teste de fumaça passando.

### 1. Edital provisório (pendente de revisão sua)
- `data/edital-pf-agente.json` está marcado como **provisório**: blocos I/II/III com 60/36/24 itens e as 10 disciplinas das pastas de materiais. **Sem tópicos** (não há PDF do edital na pasta; SPEC 5 proíbe inventar).
- A divisão dos 60 itens do Bloco I entre as 8 disciplinas é um chute para fechar a soma (Português 12, D. Adm 8, D. Const 8, D. Penal 10, Leg. Especial 6, DH 4, RLM 6, Estatística 6). Esses números ainda não entram em nenhuma regra da Fase 1, mas entram na meta semanal (Fase 2): **confirmar antes da Fase 2**.
- O seed é idempotente: rodar de novo com o JSON corrigido atualiza nomes e itens sem apagar níveis nem registros.

### 2. Como os pacotes do workspace entram no app
- `@pf/core-engine` e `@pf/database` são TypeScript sem build próprio. No app ficam em `devDependencies`: o electron-vite só externaliza `dependencies`, então eles entram no bundle do processo main. `drizzle-orm` e `zod` ficam em `dependencies` e vão no `app.asar`.
- As migrações SQL entram no bundle por `import.meta.glob(..., { query: ?raw })`; o mesmo código roda no Vitest e no Electron.

### 3. Banco
- Migrador próprio (tabela `_migracoes`), cada migração numa transação. Se o banco já tem dados e há migração pendente, faz antes uma cópia com `VACUUM INTO` em `%APPDATA%\pf-mentor-os\antes-de-migrar\`.
- Transações: o driver `sqlite-proxy` é assíncrono, então `Banco.transacao` enfileira as transações (uma por vez) com `begin immediate`.
- Simulado: uma sessão por disciplina, com a duração dividida proporcionalmente ao N (maiores restos), para que os minutos do simulado contem na sequência sem inflar o total.
- O cronômetro grava sessão sem placar (C/E/B nulos) quando você não abre o registro de bateria. Quando abre, a bateria herda o início e a duração do cronômetro, sem contar o tempo duas vezes.

### 4. Interface
- **Componentes:** escritos à mão com Tailwind v4 e os tokens de `estilos.css`, sem shadcn/ui por enquanto (as telas da Fase 1 só pedem botão, segmentado, cartão e tabela). `cmdk` na paleta, `motion` nos avisos, `lucide-react` nos ícones, fontes do `@fontsource` empacotadas.
- **Contraste:** todos os pares de texto dos dois temas medidos ≥ 4,5:1 (prévia da Fase 1). O botão dourado usa texto `#0B0E14` nos dois temas (5,06:1 no claro).
- **Bundle do renderer:** 1,14 MB, a maior parte do `motion`. Para um app local não pesa na abertura; se pesar, trocar `motion` por CSS nos avisos ou usar `LazyMotion`.
- **IPC:** todos os canais em `src/shared/canais.ts`; o main valida a entrada com `zod` e responde `{ ok, valor }` ou `{ ok: false, erro }` com mensagem em português.
- **Atalhos:** Ctrl K (paleta), Ctrl 1 (Briefing), Ctrl 2 (cronômetro), Ctrl B (bateria), Ctrl S (simulados), Ctrl Shift L (tema), Ctrl Enter (salvar), Espaço (pausar o cronômetro), Enter no Briefing (iniciar missão).

### 5. O que a Fase 1 mostra mas ainda não calcula
- No Briefing, os blocos obrigatórios, a Arena e os reforços aparecem com um aviso do que vem depois (Fases 2 e 3). Os números que aparecem são reais: sequência, estudo de hoje, nota projetada (6.12, janela de 28 dias com "dado antigo") e progresso da semana.
- O recado do Inspetor Coruja segue regras fixas sobre o dia (sem IA).

### 6. Teste de fumaça
`pnpm --filter @pf/desktop fumaca` gera o app e abre o Electron com Playwright numa pasta de dados temporária (`--dados=<pasta>`). Ele faz o onboarding, registra o EX-01 e o simulado EX-19 pela interface, confere a nota líquida, o backup, o atalho de tema e a ausência de erros no console. As capturas das 11 telas nos dois temas ficam em `docs/design/capturas/fase-1/`.

## Fase 2 — motor da mentoria (2026-12-14)

### Resultado em uma linha
As regras de 6.2 e 6.4 a 6.7, mais o status do Coruja (9.6), estão prontas e testadas no `core-engine` e no banco, e já rodam no app real: a meta da semana é gerada e o `coruja-status.json` é gravado. As telas seguem a prévia aprovada em `docs/design/previas/fase-2/`: Semana (calendário, bandeja e Prioridades), Briefing com o motor e o aviso de reforço na Bateria e nos Simulados. Falta o último critério de pronto: uma semana real planejada pelo app, que depende do seu uso.

### 1. Regras: escolhas onde o SPEC deixava margem
- **Sem tópicos no edital** (o caso de hoje): os blocos de cada disciplina alternam estudo e Questões. O estudo é Teoria se ℓ ≤ 2 e Mapeamento se ℓ ≥ 3. Sem tópicos, a trava didática nunca bloqueia.
- **Tipo do bloco com tópicos:** Lei seca ganha de Teoria/Mapeamento quando o tópico é de lei seca e ℓ ≥ 2. Um tópico só é escolhido se os pré-requisitos estão concluídos ou agendados na mesma semana. Isso vale também entre disciplinas: a alocação adia o bloco até o pré-requisito ter dia.
- **Teste:** a partir da 3ª semana de uso, o último bloco da disciplina com mais blocos vira Teste (um por semana).
- **Reforço sem folga:** se nenhum dia até o prazo tem sobra para o reforço, ele toma um bloco do primeiro dia possível. Ele nunca vai para a bandeja enquanto houver um bloco a tomar.
- **Reforços:**
  - Os reforços do simulado ficam sem meta, aparecendo na bandeja, até a geração da semana seguinte, porque o prazo deles conta da segunda 00:00.
  - Apagar a bateria ou o simulado apaga o reforço pendente que ela gerou.
  - Reforço não pode ser adiado.
- **Modo Atraso:**
  - Sempre Indispensáveis: os reforços, a teoria que é pré-requisito de outro item pendente e as questões de infração.
  - O aprofundamento é sempre Dispensável.
  - O resto entra pela prioridade P até a capacidade (Indispensável) e até 1,3 × a capacidade (Desejável).
  - O modo é reavaliado a cada mudança e a cada 15 min.
- **Briefing:**
  - O dia aparece nesta ordem: reforços pelo prazo, depois os Indispensáveis por P, depois o resto por P.
  - O Briefing mostra no máximo 3 itens e não inclui o aprofundamento.
  - O reforço aparece no Briefing quando faltam ≤ 48 h.

### 2. Banco
- Tabelas novas: `weekly_metas`, `meta_items` (reforço é um item com `kind = reinforcement` e `meta_id` opcional) e `alerts`. A migração `0001` só cria tabelas, então os dados existentes não mudam.
- **Regerar a semana** apaga só os blocos e aprofundamentos pendentes. Ficam os concluídos e os reforços.
- **Parâmetros em `settings`:** `nMinBateria`, `nMinSimuladoDisciplina`, `arenaMinDia`, `pesoAlto`, `reguaFalsoDominio` e `inicioUso`. `inicioUso` é gravado ao concluir o onboarding e conta as semanas de uso.

### 3. Processo principal
- O motor roda ao abrir o app e a cada 15 min, e também depois de cada bateria, simulado, movimento, conclusão ou "ciente". A cada vez ele:
  - gera a meta, se a semana mudou;
  - vence os reforços expirados (infração);
  - cria o alerta das últimas 24 h, uma vez por reforço;
  - grava `coruja-status.json` de forma atômica (`.tmp` + `rename`);
  - avisa a janela pelo evento `motor:mudou`.
- **Notificações do Windows:**
  - Briefing às 8h, uma vez por dia e só se o app não estiver em primeiro plano.
  - Reforço nas últimas 24 h.
  - Infração.

### 4. Correção no SPEC
O EX-19 dizia que Raciocínio Lógico gerava reforço Leve. Isso estava errado: lá o N é 6, abaixo de `nMinSimuladoDisciplina` = 8. A linha agora lista os seis reforços certos e as quatro disciplinas sem reforço.

### 5. Telas
- **Semana (Ctrl 3):** mudar o dia arrastando (drag and drop nativo do HTML, sem `@dnd-kit`) ou pelo menu "…" de cada cartão, que também serve para quem usa o teclado. A trava recusa com um aviso e a mensagem da regra. Marcar como feito e desfazer ficam no cartão.
- **Prioridades:** mostra a classificação do Modo Atraso. O botão "Mandar dispensáveis para a bandeja" adia de uma vez todos os Dispensáveis, menos os reforços.
- **Fusão de reforços:** se uma bateria baixa se junta a um reforço que estava sem dia (por exemplo, o do simulado) ou agendado depois do novo prazo, o reforço passa para hoje.
- **Tokens novos:** `--sobre-al` (texto branco sobre o carmesim; 4,7:1 no escuro, 6,2:1 no claro) e `--neutro-bg` (chip de Revisão e de Teste).
- **Concluir um bloco é manual** (o ✓ no Briefing ou na Semana). Registrar uma bateria ainda não marca o bloco do dia como feito.
- **Teste de fumaça:** agora passa também pelos reforços do simulado, pela bateria que gera reforço, por mover um bloco pelo menu, pelo Modo Atraso e pelo Briefing. As capturas da Fase 2 ficam em `docs/design/capturas/fase-2/`.

## Fase 3 — Arena e Falso Domínio (2026-12-15)

### Resultado em uma linha
A Arena FSRS (6.9), o Falso Domínio (6.3), o rastreamento do edital (6.10) e o Bizu (4.8) estão prontos e testados (EX-08, EX-09, EX-10 e EX-15 passam), e as telas seguem a prévia aprovada em `docs/design/previas/fase-3/`. Os dois CSVs de Redes foram importados em teste com o banco em memória (79 + 77 cards, 1 repetido, 0 linhas ignoradas). Falta a transcrição dos tópicos do edital oficial: sem ela, a conclusão por tópico e o Bizu por tópico ainda não têm o que mostrar.

### 1. Arena (6.9)
- **ts-fsrs 6.0.1** (FSRS-7), retenção 0,90, intervalo máximo de 180 dias, fuzz ligado e determinístico (semente = id do card). O FSRS-7 tem passos de aprendizado: um card novo respondido com "Errei" volta em 1 minuto, então ele pode reaparecer na mesma sessão.
- **Notas:** Certo ou Errado respondido errado vale "Errei" sem perguntar nada; respondido certo pede a confiança (Com dúvida, Certeza ou Fácil). Pergunta e resposta usa as quatro notas.
- **Fila do dia:** revisões vencidas até o fim do dia de estudo, depois os novos por ordem de criação, no máximo 20 por dia.
- **Tempo da Arena** entra como uma linha de `study_sessions` com `source = 'arena'` por disciplina e dia, com no máximo 2 min por revisão (para não contar o tempo de um card esquecido aberto). Conta para o dia estudado e a sequência, mas **não entra na capacidade do Modo Atraso**, porque a capacidade já desconta 15 min de Arena por dia.
- **Importação de CSV:** a disciplina vem do nome da pasta do arquivo (sem acento e sem diferenciar maiúsculas); arquivo na raiz da pasta de flashcards fica sem disciplina e não é importado. Cartões repetidos (mesma frente na disciplina) são pulados. Os ids seguem a ordem dos arquivos e das linhas.
- **Cards da IA** entram como rascunho e exigem fonte (SPEC 9.7). Os criados por você entram ativos.
- A pasta dos CSVs é `pastaFlashcards` nas Configurações; vazia, vale `<materiais>/A - EXTRA/Flashcards`.

### 2. Falso Domínio (6.3)
- Só baterias com N ≥ `nMinBateria` contam. Rebaixa em 1 nível (nunca abaixo de 1) quando a disciplina é declarada 3 ou 4 e as duas baterias válidas mais recentes ficaram abaixo da régua sem revisão prévia. Recupera em 1 com três baterias seguidas na régua ou acima. O mesmo grupo de baterias não dispara duas vezes.
- **Mapeamento de 60 min:** a meta semanal fica com todos os dias quase cheios, então a regra do SPEC nunca achava dia livre. Escolha: o Mapeamento ocupa o primeiro dia a partir de hoje em que cabe, contando o aprofundamento como espaço livre; se não houver, toma o lugar do primeiro bloco da mesma disciplina que seja do mesmo tamanho ou maior (esse bloco vai para a bandeja); se também não houver, o Mapeamento fica na bandeja. Ele é Indispensável no Modo Atraso e sobrevive a "Regerar semana".
- Além do Mapeamento entram um Reforço Intenso e um alerta para o Coruja.
- **Apagar a bateria** que causou a mudança desfaz tudo: nível, histórico e o Mapeamento pendente.

### 3. Edital (6.10) e Bizu (4.8)
- Conclusão do tópico: 40% Teoria ou Mapeamento concluído, 40% bateria com N ≥ `nMinBateria` no tópico, 20% Revisão concluída. A disciplina é a média dos tópicos; sem tópicos aparece "sem tópicos".
- **Bateria com tópico:** o campo Tópico da Bateria passa a funcionar quando a disciplina tiver tópicos.
- **Bizu** é Markdown simples (títulos, listas, negrito, itálico, código; sem HTML). Fica no tópico; num bloco da Semana com tópico, o menu grava no tópico, e sem tópico grava no próprio bloco.

### 4. Banco
Migração `0002`: tabelas `level_changes`, `arena_cards` e `arena_reviews`, e as colunas `disciplines.pasta` e `topics.bizu_md`. Não altera dados existentes.

### 5. Telas
- **Arena (Ctrl 4):** Revisar (C/E, Espaço, 1 a 4, Enter) e Cards (biblioteca, importação e card novo). Os botões de nota mostram quando o card volta. Ao bater 15 min aparece o aviso de encerrar ou continuar.
- **Bateria:** aviso de Falso Domínio (ou de nível recuperado) com o que foi gerado.
- **Briefing:** card da Arena e histórico de nível.
- **Edital:** conclusão por disciplina e tópico, com o editor de Bizu ao lado.
- **Teste de fumaça:** agora importa CSVs, responde cards, dispara o Falso Domínio pela interface e salva um Bizu. Capturas em `docs/design/capturas/fase-3/`.

### 6. Edital transcrito (2026-12-15)
- `data/edital-pf-agente.json` traz os **195 tópicos** do edital de Agente da PF **2025**, transcritos do edital verticalizado da Focus Concursos. Cada subitem virou um tópico; quando o subitem sozinho fica vago ("Conceito"), o título leva o item pai ("Agentes públicos: conceito"). O campo `numero` guarda a numeração do edital.
- **Informática** repete matérias na lista de 2025 (por exemplo 1 e 18.1, Internet e intranet; 12 e 23.1, Python). Itens repetidos viraram um tópico só, com os dois números em `numero`; quando um dos dois era mais completo, ficou o texto mais completo (4.1 dentro de 20.1, 4.2 dentro de 20.2, 9.2 com 21.3, 11 com 18.3, 11.1 com 18.4; 9.7, 16.1 e 22.3 juntos).
- **Legislação Especial:** os cinco atos sem número no fim da lista (CPF, Carteira de Identidade, Serviço de identificação, RIC e Convenção sobre o Crime Cibernético) entraram como tópicos `s/n 1` a `s/n 5`.
- **Questões por disciplina:** o edital só diz os itens de cada bloco. Na web 2A (2026-12-21) o Bloco I passou a ser dividido por igual entre as 8 matérias; antes havia uma estimativa que saiu do projeto.
- **Lei seca** marcada nos tópicos de lei, tratados e normas (Legislação Especial, Direitos Humanos, Lei 8.112, crimes do Código Penal, Constitucional, Lei 6.404 e NBC TSP).
- **Pré-requisitos:** nenhum (o edital não traz).
- **Troca de edital:** o seed agora tira os tópicos que saíram do edital. Os blocos pendentes perdem o tópico; um tópico que já tem bateria, bloco feito ou card fica no banco, para não perder histórico.
- Os testes do motor usam um edital fixo próprio (`packages/database/test/edital-teste.json`), para não quebrarem quando o edital real mudar; o edital real tem testes próprios (tópicos válidos, semana gerada com tópicos).

### 7. Cards da IA em arquivo JSON (2026-12-15)
- **Formato:** `{ disciplina, fonte?, cards: [{ tipo, frente, verso?, gabarito?, pegadinha?, fundamento?, topico?, pagina?, fonte? }] }`. A pasta de flashcards agora lê `.csv` (disciplina pelo nome da pasta) e `.json` (disciplina dentro do arquivo). `topico` é o número do edital (`"9.4 e 21.1"`); o id vem de `idDoTopico` (disciplina + número sem pontuação), que passou a ser a regra dos ids do edital.
- **Regra do SPEC 9.7:** card da IA sem fonte (documento e página) é recusado, e **entra sempre como rascunho**. Só vai para a fila da Arena depois que o usuário valida na aba Rascunhos (há "Validar os N" para validar a lista toda depois de conferir).
- Card inválido vira erro com o número dele e os outros seguem; tópico que não existe no edital vira aviso e o card fica sem tópico; reimportar não duplica (chave da frente normalizada).
- **Piloto:** `Flashcards/IA/informatica-piloto.json`, 43 cards (38 Certo/Errado, 5 pergunta/resposta; 19 Certos e 19 Errados), cada um com o documento e a página de origem. Conferir com os PDFs de aula antes de validar.

## Fase 4 — Painéis e materiais (2026-12-15)

### Resultado em uma linha
Os painéis (4.9: Benchmark, Desempenho, Padrão de Erros, Jornada e Favoritas), a Prontidão (6.12), a Jornada (6.13) e a indexação dos materiais com busca e Caderno de Erros (6.14) estão prontos e testados (EX-16, EX-17 e EX-18 passam); as telas seguem a prévia aprovada em `docs/design/previas/fase-4/`. A medição da busca nos seus 258 PDFs reais fica para o primeiro uso: o teste de fumaça usa PDFs e .docx gerados.

### 1. Regras (core-engine, sem I/O)
- **Prontidão (6.12):** `0,4 × cobertura + 0,4 × desempenho + 0,2 × constância`. Cobertura = tópicos com conclusão ≥ 80% ÷ tópicos do edital. Desempenho = nota projetada ÷ nota de corte (máx. 1). Constância = dias estudados nas últimas 8 semanas ÷ 56. **Sem nota de corte cadastrada ou sem projeção completa, a prontidão total é vazia ("—")**: o app não inventa a nota de corte; você cadastra do resultado oficial e a de maior ano vale.
- **Jornada (6.13):** dia estudado = 30 min ou mais (sessões, baterias, simulados e Arena); maior sequência (empate fica com a mais recente); calor do dia em cinco faixas (0 / <30 / <90 / <180 / 180+); série semanal e variação em pontos percentuais.
- **Padrão de Erros:** causa principal, maior concentração (maior fatia de uma causa dentro de uma disciplina, com pelo menos 5 erros) e a causa que mais subiu contra os 28 dias anteriores.
- **Indexação (6.14):** `removerRepetidas` tira cabeçalho e rodapé (linha em mais de 50% das páginas, só a partir de 4 páginas); `paginasSemTexto` detecta PDF só de imagem; `fatiar` corta em fatias de ~3.000 caracteres com 300 de sobreposição e título; `consultaFts` monta a consulta (termos entre aspas, prefixo na última palavra); `separarCaderno` lê o cabeçalho real `004. (QUADRIX/CRO-DF/CONTADOR/2023)`, com ou sem espaço depois do ponto.

### 2. Banco
- Migração `0003`: `cut_scores`, `drive_documents`, `drive_chunks`, `error_notebook_entries`. Migração `0004` (escrita à mão): tabela virtual FTS5 `drive_chunks_fts` (`unicode61 remove_diacritics 2`, conteúdo externo) e gatilhos de inserção e exclusão. Não há gatilho de atualização: o indexador apaga e reinsere as fatias do documento.
- Favoritas e etiquetas usam as colunas `meta_items.is_favorite` e `tags_json` que já existiam; o item da Semana agora traz `favorita`.

### 3. Indexador (processo separado)
- Roda num `utilityProcess` (`indexador-worker`, segunda entrada do build do main) com a própria conexão ao banco, para a interface não travar. Extração: `unpdf` por página para PDF e `mammoth` para .docx (o documento inteiro conta como uma "página").
- **Quando roda:** ao abrir o app, a cada 30 min e pelo botão "Reindexar" (com barra de progresso). No teste de fumaça (`--dados=`) não roda sozinho.
- **O que pula:** a pasta de backup configurada, `~$*`, `desktop.ini` e arquivos ocultos. Arquivo com mesmo tamanho e data não é relido; se só a data mudou, o SHA-256 confirma antes de reprocessar. Arquivo apagado sai do índice e da busca. Documento com erro é tentado de novo na próxima varredura.
- **O que precisa de você** (aparece na tela, nada é adivinhado): `.gdoc` (exportar como .docx ou .pdf), PDF só de imagem (fazer OCR) e arquivos com erro de leitura.
- A disciplina de cada documento vem da primeira pasta do caminho (`disciplines.pasta`).

### 4. Caderno de Erros
- Vale para `.docx` cujo caminho contém "Caderno de Erros". Cada questão numerada vira uma linha (banca, órgão, cargo, ano e o texto da correção).
- **Virar rascunho** cria um card `pergunta_resposta` em rascunho: a frente é genérica ("Revise o erro nº N… Escreva aqui a pergunta") e o verso é o texto do erro, com a fonte "Caderno de Erros, arquivo, nº N". O texto do caderno é correção, não uma pergunta de Certo ou Errado, então a pergunta você escreve ao validar. Reindexar preserva o vínculo com o card.

### 5. Telas
- **Painéis (Ctrl 5)** com as abas Benchmark (nota projetada, corte de referência, Prontidão e cadastro de notas de corte), Desempenho (linhas semanais por bloco e tabela por disciplina), Padrão de Erros (mapa de calor causas × disciplina), Jornada (calor de 12 meses) e Favoritas (etiquetas). Gráficos em SVG puro, só com tokens de tema.
- **Materiais (Ctrl 6):** busca com trecho marcado, filtro por disciplina, "Abrir arquivo", caixa "Precisam de você" e o Caderno de Erros.
- **Semana:** o menu do bloco ganhou "Favoritar".
- **Teste de fumaça:** gera uma pasta de materiais (PDF, .docx de Caderno, .gdoc e pasta de backup), reindexa pela interface, busca, vira rascunho, favorita, cadastra um corte e captura as sete telas nos dois temas em `docs/design/capturas/fase-4/`.

## Histórico, edição de baterias e animações (2026-12-15)
Prévia aprovada em `docs/design/previas/historico-animacoes/`; capturas em `docs/design/capturas/historico/`.

- **Histórico (SPEC 4.10)** — tela `Ctrl 7`. Filtros: período (semana, mês, ano, intervalo, com ‹ ›), disciplina e tipo (baterias, estudo, simulados). Resumo de questões, acerto líquido, tempo e registros; lista agrupada por dia (fuso São Paulo) com total do dia. Exporta CSV. Registros da Arena não entram.
- **Simulado na lista** — uma linha por simulado (as linhas por disciplina ficam agrupadas). Com filtro de disciplina, mostra só a linha dela. "Abrir" leva à tela Simulados, onde ele se corrige; não se edita pelo Histórico.
- **Edição de bateria/tempo** — disciplina, tópico, duração, data e hora e, na bateria, placar e causas (soma das causas = erradas). Tempo puro não tem placar.
- **Efeitos de salvar** — o reforço pendente que a bateria gerou é refeito com os números novos; reforço já feito permanece. Um Falso Domínio que ela tenha disparado é desfeito e reavaliado (na disciplina antiga e na nova, se mudou). O modal mostra "o que muda ao salvar" (acerto líquido, reforço, questões) antes de gravar.
- **Exclusão** — confirmação na própria linha, avisando que o reforço e o Falso Domínio da bateria saem junto.
- **Animações** — tempos nomeados em `estilos.css` (classes `an-*`): rápido 120 ms (hover, saída), base 180–220 ms (troca de tela, lista com atraso de 35 ms até 8 itens, modal), ênfase 600–700 ms (nota projetada contando, barras, anel, linhas e mapa de calor), mola 320 ms (avisos), brilho de 500 ms ao concluir bloco e ao acertar na Arena. `prefers-reduced-motion` desliga tudo.
- **Verificação** — core-engine 141 e database 85 testes; fumaça cobre filtros, edição, exclusão e o reforço que sai.

## Registro manual de estudo (2026-12-15)
Para o que é estudado fora do computador (tablet, papel, aula) e lançado depois.
- **Tempo** — botão "Registrar estudo manual" no Histórico e "Lançar estudo manual" no Cronômetro: disciplina, tópico opcional, data e hora de início, duração (atalhos de 30 min a 2 h). Grava como sessão de tempo com origem `manual`, no dia de estudo correto (São Paulo).
- **Bateria** — a tela Registrar bateria ganhou "Quando estudei (início)"; sem mexer nele vale "agora". O reforço e o Falso Domínio seguem as regras de sempre, ordenados pela data informada.
- **Data no futuro** — recusada (folga de 5 min para diferença de relógio); o campo de data também limita ao momento atual.

## Planejamento, Ciclo e card aberto (2026-12-15)
Prévia aprovada em `docs/design/previas/planejamento/`; capturas em `docs/design/capturas/planejamento/`. Regras em SPEC 6.15–6.18; plano completo em `docs/plano-planejamento.md`.

- **Incidência** — cada tópico pode ter incidência alta, média ou baixa, com a fonte; sem dado, conta como média. O ajuste do usuário (`incidencia_usuario`) prevalece e é editado na tela Edital. Desde a web 2A, a incidência vem só do dossiê importado (SPEC 6.26).
- **Tipo `livre`** — bloco de estudo sem tópico. É um novo tipo de atividade porque a restrição `atividade_tem_tipo` do banco exige tipo para toda atividade.
- **Migração 0005** — `planejamentos`; `meta_items` ganha `origem_item_id`, `concluido_min`, `parcial` e `volta`; `topics` ganha `incidencia`, `incidencia_fonte` e `incidencia_usuario`.
- **Sessão do Ciclo = `meta_items`** com `volta` preenchida e sem `meta_id`; assim cartão, painel, registro e histórico usam o mesmo caminho do cronograma.
- **Questões pelo calendário** — o registro de bateria recebe `metaItemId` e conclui o card; se a conclusão falhar, a bateria fica salva e a interface avisa.
- **Ciclo estourando uma sessão** — o tempo que passa da sessão clicada cria uma `study_session` por card afetado.
- **Reforço leve/médio/intenso** — 15, 20 e 30 min.
- **Verificação** — core-engine 203 e database 136 testes; fumaça com 59 verificações cobre card aberto, "parei no meio", assistente de 4 passos, Ciclo, registro no Ciclo e incidência no Edital, nos dois temas.
- **Fora desta entrega** — o redesenho visual (Impeccable) segue pausado; `apps/desktop/PRODUCT.md` e `.impeccable/` ficaram da primeira rodada.

## Avaliação quinzenal e Coruja no Escritório (2026-12-15)
Prévia aprovada em `docs/design/previas/avaliacao/`; capturas em `docs/design/capturas/avaliacao/` (só na máquina; ficam fora do git). Regra em SPEC 6.19; plano em `docs/plano-avaliacao.md`.

- **Decisões do usuário** — quinzenal; tom escolhido pelas regras; sem previsão de prova (expectativa 2028, com um "extensivão" futuro); mentor também no Escritório.
- **Migração 0006** — `avaliacoes` e `compromissos`; configurações `fimPrimeiraPassada` e `contextoPessoal`.
- **Retrato** — os números e o texto ficam gravados em `dados_json`; "Refazer" recalcula os mesmos dias e mantém o "já li" e os cards criados.
- **Tempo real por tipo** — o das sessões ligadas ao card; bateria sem card conta como Questões e o resto como Estudo livre.
- **Coruja** — `coruja.js`; o agente ocupa a sexta mesa das estações (d5), por pedido do usuário, e não a sala de finanças. O Escritório só lê o arquivo; abre o app apenas se o caminho gravado for um `PF Mentor OS.exe` existente. O Escritório não tem git: cópia dos arquivos anteriores ficou só na pasta temporária da sessão.
- **Pedido de abertura** — `--avaliacao` é guardado no processo principal e buscado pela janela quando ela está pronta.
- **Fora desta entrega** — relatório escrito por IA (Fase 5) e o extensivão.

## Blocos do planejamento e Ajuda (2026-12-15)
Prévia aprovada em `docs/design/previas/blocos-ajuda/`; capturas em `docs/design/capturas/blocos-ajuda/`. Regra em SPEC 6.20; plano em `docs/plano-blocos-ajuda.md`.

- **Decisões do usuário** — bloco longo = teoria + questões do mesmo tópico; sobra do dia vira bloco menor; Ajuda como tela com busca (sem botões "?" nem tour).
- **Migração 0007** — `planejamentos.bloco_min`, `planejamentos.max_materias_dia` e `meta_items.grupo`. Planejamentos antigos ficam com nulo e geram a semana como antes.
- **Distribuição por número de blocos** — o plano dizia "por tempo"; como os blocos do dia têm tamanhos diferentes só no último, dividir pela contagem dá o mesmo resultado na prática e mantém o código do 6.4.
- **Matéria sem tópicos no Ciclo** — as sessões viram "questões da matéria" do tamanho do bloco inteiro, sem a divisão teoria + questões.
- **Quadro do bloco na Semana** — moldura com "Bloco · matéria" e a duração em volta dos cards existentes, em vez dos cards aninhados da prévia: os cards continuam arrastáveis e abrem o mesmo painel.
- **Ajuda** — 30 artigos em `renderer/src/ajuda/artigos.ts`, escritos para qualquer candidato (sem dados pessoais), com os números da SPEC. O Markdown ganhou tabelas e o destaque "> ". F1 abre a tela; o Ctrl+K lista os artigos; Ctrl+F foca a busca (sem acento).

## Perfis por concurso — Etapa 1 (2026-12-15)
Plano em `docs/plano-perfis.md`; prévias aprovadas em `docs/design/previas/perfis/` (p1 e p2); capturas em `docs/design/capturas/perfis/`.

- **Perfis embutidos** — `data/perfis/<id>/` com `perfil.json`, `brasao.png` e, só no PF, `edital.json`. Sem edital o perfil não aparece: no app instalado há só o PF até a Etapa 5. `perfil.json` ganhou `ordem` e `cargoCompleto` ("Policial Rodoviário Federal" no primeiro uso, "Policial" na barra). `banca` fica nula no PC-PR e no PM-PR até o edital chegar.
- **Pasta por perfil** — `perfis/<id>/pf-mentor.db` e `perfis.json` na raiz dos dados. Logs, `coruja-status.json` (do perfil ativo) e o armazenamento do Electron continuam na raiz.
- **Migração dos dados antigos** — `vacuum into` num arquivo `.parcial` (leva junto o que está no WAL), `integrity_check`, e só então o nome final. Os originais não são apagados: vão para `antes-de-perfis/`, que é o backup. Interrompida, a migração recomeça na abertura seguinte. Se a versão anterior do app rodar depois e criar outro banco na raiz, ele vai para `antes-de-perfis-2/` sem substituir o perfil.
- **Troca de perfil** — o banco do outro perfil é aberto (e migrado) antes de qualquer coisa ser fechada; se falhar, o atual segue em uso. Depois o app para o IPC, o motor e o indexador, fecha o banco, religa tudo no novo e recarrega a janela. Tema e barra recolhida acompanham a pessoa; o resto é de cada perfil. No último perfil que não abrir, o app entra no PF.
- **Backup** — o PF continua direto na pasta escolhida; os outros perfis usam uma subpasta com o id, para a limpeza dos 14 mais recentes não misturar os bancos.
- **Cronômetro** — um por perfil; ao trocar, o que estiver correndo é pausado.
- **Primeiro uso** — "Qual concurso?" é o passo 1 de **4** (a prévia dizia 5; o app tem concurso, pastas, diagnóstico e régua). Quem troca pela barra lateral já entra no passo das pastas.
- **Barra lateral** — itens de 36 px e espaços menores para caber em 800 px de altura com o seletor; abaixo disso ela rola.
- **Teste** — `--editais-teste=<pasta>` (só com `--dados=` e fora do instalador) empresta um edital a quem não tem, para a fumaça trocar de perfil.
- **Para as próximas etapas** — o nome "PF Mentor OS", "Cebraspe" e "Agente" continuam nos textos (Etapa 2); a meta, a calculadora e a Ajuda ainda são Certo ou Errado (Etapa 6).
- **Revisão da Etapa 1** — quatro correções:
  - Se a versão anterior do app for aberta depois da migração, ela cria um banco novo na raiz. Esse banco continua indo para `antes-de-perfis-N` sem ser misturado ao perfil, mas agora, se tiver estudos, simulados ou revisões da Arena, o app avisa na abertura, diz quantos registros ficaram fora e oferece abrir a pasta.
  - Ao fechar, o app espera o ciclo do motor terminar (até 3 s) antes de fechar o banco.
  - Se a troca de perfil falhar, o cronômetro volta a correr como estava.
  - Só o perfil PF grava o `coruja-status.json`: o Coruja do Escritório continua falando do PF quando outro perfil está aberto.

## Limpeza e atualizações — Etapa 3 de perfis (2026-12-16)
- **Limpeza antes de publicar** (adiantada da Etapa 7): o histórico foi reescrito sem caminhos da máquina, contexto familiar e o PDF da v1; os autores usam o e-mail noreply do GitHub. As capturas (`docs/design/capturas/`) ficam só na máquina, porque Configurações mostra o caminho do usuário.
- **Regras** — `packages/core-engine/src/atualizacoes.ts`: versões, lista de novidades, preparação do lançamento e fases da atualização, teste primeiro.
- **App** — `electron-updater` procura ao abrir e a cada 6 h, só no app instalado. Backup antes de instalar; sem backup, não instala nem ao fechar. "Depois" instala quando o app fechar.
- **Novidades** — uma fonte só, `apps/desktop/novidades.json`. A lista vai dentro do app e, em JSON, nas notas do `latest.yml`, para o app mostrar o que muda antes de atualizar.
- **Lançamento** — `pnpm lancar` publica com `gh release create`, usando o login do GitHub CLI. Substitui a chave em variável de ambiente prevista no plano. `--ensaio` só gera o instalador.
- **Conferido** — o app empacotado baixou uma versão falsa de um servidor local e ficou "pronta". A instalação em si só será testada com a primeira atualização publicada.

## Perfis, Etapa 2: nome, textos do perfil e fim do Coruja no Escritório (2026-12-16)

- **Coruja no Escritório desativado** em todas as versões, sem opção em Configurações. Saíram o `coruja-status.json`, o `--avaliacao` e o artigo da Ajuda. O app apaga o arquivo antigo a cada abertura (e não só na primeira), para valer também se uma versão anterior for aberta de novo.
- **Nome** — Mentor-IA Policial em tudo o que aparece: janela, barra lateral, notificações, atalhos, instalador e executável. `appId` e `%APPDATA%\pf-mentor-os` não mudam. O app instalado passa a declarar o `appId` como identidade no Windows, para a notificação sair com o nome do atalho. O ícone não mudou: o escudo com a estrela não é de nenhuma corporação.
- **Atualização por cima** — ensaiada com dois instaladores de teste (identificador próprio): o antigo instalado e o novo aplicado em silêncio, como o atualizador faz. Ficou uma entrada só em "Aplicativos instalados", os atalhos antigos foram trocados pelos novos e nenhum atalho ficou órfão. Consequências:
  - a pasta de instalação continua com o nome antigo em quem já tinha o app;
  - um atalho fixado na barra de tarefas se perde (o executável muda de nome);
  - a primeira atualização baixa o instalador inteiro, porque o nome do arquivo mudou;
  - rodar o instalador à mão por cima de uma instalação antiga cria uma subpasta com o nome novo dentro da antiga (o app atualizado sozinho não passa por essa tela).
- **Textos do concurso** — a Ajuda é montada a partir do perfil aberto; nomes dos blocos e a nota da tela Edital viraram campos do `perfil.json` (`blocos`, `notaDoEdital`). `apps/desktop` ganhou testes próprios (`vitest`) para esses textos.

## Perfis, Etapa 6: formato de questão (SPEC 6.21, 2026-12-17)

- **Regra** — `packages/core-engine/src/formato.ts`: `desempenho`, `pontos`, `reguaDoFormato` e `reguaDeDominio`, com os exemplos EX-38 a EX-47 em `test/formato.test.ts` (core) e os mesmos casos de ponta a ponta em `packages/database/test/formato.test.ts`. As funções antigas ganharam um `formato` opcional; sem ele, tudo é Certo ou Errado e os testes de antes passaram sem mudança.
- **`AL` continua sendo o nome do desempenho** em `ResultadoBateria`, `Agregado` e nos painéis: na múltipla escolha ele guarda o acerto (C ÷ N), e `L` guarda os acertos. Renomear em todo o código custaria mais que o comentário no tipo. Na múltipla escolha `TA`, `IA` e a classificação ficam nulos.
- **Régua de domínio no Certo ou Errado** — continua `reguaFalsoDominio` (70%), e não "régua + 10": quem mudou a régua para 65% não vê o falso domínio mudar. Na múltipla escolha é `reguaMe + 10`.
- **Faixas da avaliação no Certo ou Errado** — continuam fixas em 60, 70 e 80, como antes, mesmo com outra régua; só a múltipla escolha recebe `regua` na linha da matéria. O alvo da orientação de acerto segue o mesmo critério (70 no Certo ou Errado, régua + 10 na múltipla escolha).
- **Banco** — migração `0008`: `formato` (`ce`/`me`, padrão `ce`, com `CHECK`) em `study_sessions` e `simulados`; as linhas do simulado herdam o formato dele, para as consultas não precisarem de junção. Sessões só de tempo ficam `ce` e não entram em nada que use o placar. Settings ganham `reguaMe` (0,7) e `formatoPadrao`, que o app copia do `perfil.json` a cada abertura do perfil (`abrirGerenciadorDePerfis({ formatos })`): assim o pacote do banco não lê arquivos de perfil.
- **Sem formato na entrada**, a bateria e o simulado usam o padrão do perfil (útil para a API e testes); a tela sempre manda o formato escolhido.
- **Matéria com os dois formatos na mesma quinzena** — vira duas linhas na avaliação, com "(Certo ou Errado)" e "(múltipla escolha)" no nome, cada uma com causas e erros repetidos do seu formato. A chave do assunto passou a ser `al:<disciplina>` no Certo ou Errado (a de antes, então avaliações gravadas continuam abrindo) e `al:<disciplina>:me` na múltipla escolha (`chaveDoAssunto`). O acerto geral e o tom usam só o formato padrão do perfil.
- **Painéis** — Desempenho recebe o formato (padrão do perfil) e devolve a lista de formatos com dados; o seletor só aparece quando há os dois. Benchmark, Briefing e a projeção usam só o formato padrão. Padrão de Erros e Jornada não dependem do formato.
- **Histórico** — o resumo tem `porFormato`; `al` passou a ser só o do Certo ou Errado (antes misturaria). A edição de uma bateria pode trocar o formato; a prévia "O que muda ao salvar" mostra o formato antes e depois.
- **Primeiro uso** — num perfil de múltipla escolha, o passo "Qual é a sua régua?" ajusta a régua dela (padrão 70%); a de Certo ou Errado fica em 60%.
- **Fumaça** — ganhou a PC-PR (múltipla escolha): primeiro uso com a régua dela, EX-38, EX-39 com reforço Leve, simulado, Configurações, Benchmark, Desempenho e Histórico com os dois formatos; capturas em `docs/design/capturas/formato/`. A verificação antiga "nenhum dia passa de 2 matérias" (planejamento) falha em 17/12/2026 também no commit da 0.2.0, sem esta etapa: o sábado 19/12 sai com 3 matérias. Corrigido na seção "Limite de matérias por dia com cards mantidos", abaixo.
- **Fora desta etapa** — a Arena não muda; a nota de corte do Benchmark continua um número só (no perfil de múltipla escolha ela é lida como acertos).

## Limite de matérias por dia com cards mantidos (2026-12-17)
Bug: na fumaça, rodada numa quinta-feira, o sábado saía com 3 matérias apesar do limite de 2 (SPEC 6.20). Não vinha da Etapa 6 nem do dia da semana em si: o Mapeamento de falso domínio (`origem_session_id`, "indispensável") criado antes do planejamento sobrevive à regeração da meta, e `gerarMeta` não sabia dele, então distribuía blocos de duas outras matérias no mesmo dia. Aparece quando há Mapeamento pendente na semana ao criar o planejamento, o que a fumaça faz nesse ponto.

- **Regra** — o limite conta as matérias distintas do dia, incluindo as dos cards pendentes que a regeração mantém (pendentes, com data, com origem em sessão, sem ser continuação). Continuações (`origem_item_id`) continuam fora da conta, como a fumaça já assumia; reforços também.
- **Código** — `EntradaMeta.fixos` (`{ data, disciplinaId }[]`) no core; `gerarMetaSemanal` preenche com os cards que vai manter. Os fixos não ocupam bloco (o tempo deles já era ignorado antes); só entram no limite. Matéria que já tem card fixo no dia continua podendo receber os blocos dela sem estourar o limite.
- **Testes** — `blocos.test.ts` (quinta-feira e `fixos`) e `planejamento.test.ts` (quinta-feira com um Mapeamento por dia restante).
- **Fora desta correção** — `lugarDoMapeamento` (falso domínio) ainda escolhe o dia sem olhar o limite: o Mapeamento é indispensável e pode levar o dia a mais matérias que o limite; os blocos comuns é que cedem a vez na regeração.

## Perfis, Etapa 5: conteúdo da PRF, do Delegado PC-PR e do Cadete PM-PR (2026-12-17)
Os PDFs ficam fora do repositório, numa pasta local por concurso (`prf`, `delegado-pcpr`, `cadete-pmpr`). O texto foi extraído com `unpdf` (como em `scripts/spike-extracao.mjs`) e os tópicos transcritos à mão, sem inventar nada fora do edital. O usuário aprovou o resumo de cada um antes da gravação. Na PC-PR, os tópicos saem de um script (`scratchpad`, fora do repositório) que corta o Anexo I pela numeração e confere que ela anda em ordem, sem saltos.

- **Fontes**
  - **PRF** — Edital nº 1 – PRF, de 18 de janeiro de 2021 (Cebraspe), item 24.2 (conteúdo), item 8.1 (itens por bloco), item 8.2 (duração) e item 9.12 (mínimos).
  - **Cadete PM-PR** — Edital nº 01 – Cadete PMPR-2025 (Instituto AOCP), publicado em 16/04/2025: Anexo IV (conteúdo), item 8.1.1 (questões por disciplina) e item 9.2 (duração).
  - **Delegado PC-PR** — Edital nº 01/2026 da Polícia Civil do Paraná (FGV Conhecimento, com a FUNDASEG), assinado em 03/07/2026: Anexo I (conteúdo de Delegado), item 9.5 (questões por disciplina), item 9.1 (prova das 13h às 18h) e item 9.17 (50 pontos para aprovação). A cópia da pasta de PDFs tinha só a página 26 (itens 9.4 a 9.6); valeu o edital inteiro (106 páginas), achado em outra pasta local. Uma cópia sem data de assinatura difere só no item 6.6 (sem "sindicância; processo administrativo disciplinar"); valeu a assinada. O edital verticalizado da pasta (appmeututor.com) é de outro edital e não foi usado.
- **Transcrição** — a mesma do PF: cada subitem vira tópico; item que é só título de grupo ("3. Das penas") não vira tópico, e o subitem leva o nome do grupo quando fica vago. `numero` guarda os números do edital, com os saltos dele (Legislação Institucional do Cadete não tem 5 nem 9). Item repetido vira um tópico só (Informática do Cadete: 3 = 1.1).
- **PRF** — 14 matérias, 199 tópicos, 120 itens Certo ou Errado em 4 h 30 (com a discursiva). Blocos I 55, II 30 (só Legislação de Trânsito) e III 35, com `minimoLiquido` 15, 10 e 10 (o edital também pede 50 no conjunto, que não tem campo). O edital não diz os itens por disciplina: os de cada bloco foram divididos por igual (I: 8 cada e 7 para Língua Estrangeira; III: 6 cada e 5 para Direitos Humanos, as de menor conteúdo). Língua Estrangeira tem os tópicos de inglês e de espanhol (o candidato escolhe um).
- **Cadete PM-PR** — 13 matérias, 237 tópicos, 80 questões de 5 alternativas em 5 h. Bloco I = Conhecimentos Básicos (27), II = Específicos (53), sem mínimo por bloco (a aprovação é 40 de 80 no total). Os itens por disciplina são os do quadro do edital. Direitos Humanos está dentro de "Direito Constitucional e Direitos Humanos", como no edital.
- **Delegado PC-PR** — 8 matérias, 314 tópicos, 100 questões de 5 alternativas em 5 h, num bloco só (`minimoLiquido` 50). Item com subitens vira título de grupo e entra no título do subitem ("Concurso de Pessoas: Teorias").
- **Perfis** — `perfil.json` do Cadete ganhou a banca (Instituto AOCP), os nomes dos blocos e a nota do Edital; o da PRF, os nomes dos blocos (Gerais, Trânsito, Direito) e a nota; o da PC-PR, a banca (FGV), o bloco (Prova objetiva) e a nota. Formato e régua não mudam (o mínimo do edital é aprovação, não a régua de estudo).
- **Banca e nota líquida** — com a banca preenchida na PC-PR (FGV) e no Cadete (Instituto AOCP), a calculadora passaria a se chamar "Calculadora FGV" e a Ajuda diria "A conta do FGV", mas a nota líquida é do Cebraspe. `bancaDoCertoOuErrado` (`textos.ts`) só devolve a banca de perfil de Certo ou Errado; a calculadora, a Ajuda e a legenda "C/E" dos Cards usam ela. A apresentação do concurso ("banca FGV") continua mostrando a banca de qualquer perfil.
- **Testes** — `perfis.test.ts` troca "só o PF tem edital" por: quais perfis têm edital, coerência de blocos, disciplinas e tópicos de cada edital embutido, banca e nomes de blocos no perfil, e o seed de cada edital num banco novo. A fumaça abre a PRF e o Cadete com os editais reais (Edital, Benchmark e Planejamento, nos dois temas) e confere que o PF continua com o dele; a PC-PR também usa o edital real (o simulado e a bateria de Certo ou Errado passaram de Português para Direito Penal; o EX-38/EX-39 roda em Direitos Humanos, de peso baixo, porque em Direito Penal, com 20 das 100 questões, o peso alto promove o reforço Leve a Médio, como manda a regra). A pasta `--editais-teste` fica vazia.

## Perfis, Etapa 4: página Concurso (SPEC 4.12 e 6.22, 2026-12-17)
- **O que é** — item **Concurso** na barra lateral (entre Simulados e Edital, sem atalho de teclado) e na paleta. Segue a prévia `p3-concurso`: cartões (banca, prova, duração, conteúdo), "Peso na prova" por bloco e "O que mais cai". A regra é pura (`resumirConcurso`, core-engine, testes EX-48 a EX-58) e só lê o perfil aberto: canal novo `concurso:ler`, fora do banco do perfil.
- **Dados novos, opcionais e sem valor inventado** — (1) `perfil.json` ganhou `titulo` ("Agente de Polícia Federal"; o `cargoCompleto` do PF é só "Agente", e a prévia aprovada mostra o nome inteiro; sem `titulo` vale o `cargoCompleto`). (2) `concurso.json`, ao lado do edital (já previsto no plano), com `etapas`, `datas` e `observacoes`. Toda entrada tem `fonte` obrigatória (documento e página) e o arquivo é recusado sem ela ou com data que não existe (`apps/desktop/src/shared/concurso.ts`, com teste).
- **O PF não tem `concurso.json` ainda** — o `edital.json` não traz etapas, datas ou observações com página, e o PDF do edital não entra no git. A página mostra essas seções só quando o arquivo existe; no PF elas não aparecem. Preencher é trabalho de leitura do edital oficial (junto com a Etapa 5, ou numa passada só do PF).
- **Perfil sem edital** — mostra título, instituição e banca (se houver) e diz que o edital ainda não entrou. Hoje esse caso só é alcançável por teste: perfil sem edital não abre no app instalado.
- **Escolhas de conteúdo** — as matérias aparecem uma a uma (a prévia juntava Administrativo e Constitucional numa linha só); a barra é proporcional à matéria de mais itens da prova inteira (como na prévia). "O que mais cai" usa a incidência **alta do dossiê**, não o ajuste do usuário em Edital; agrupa pelo tema que a própria fonte traz ("Dossiê Exemplo, p. 1: Tema exemplo") e mostra os 3 temas com mais tópicos, com "+N temas" para o resto. As matérias sem tópico alto ficam numa linha à parte, em vez de uma linha vazia.
- **Teste de fumaça** — confere a página no PF (dados reais) e no PRF de teste, que ganhou um `concurso.json` de mentira só na pasta temporária (`--editais-teste` aceita `<id>.concurso.json`, como já aceitava `<id>.json` para o edital). Capturas nos dois temas em `10-concurso-pf` e `11-concurso-prf`.

## Teste real da atualização: 0.2.0 → 0.4.0 (2026-12-17)
O app instalado na 0.2.0 atualizou pelo GitHub Releases até a 0.4.0, com os dados do usuário preservados (os 2 estudos continuam no perfil PF). O que o log mostrou:
- **Backup bloqueia a instalação** — a primeira tentativa (0.3.0) baixou, mas o backup falhou porque a pasta de backup não estava acessível. O app não instalou e desligou a instalação ao fechar (`autoInstallOnAppQuit = false`), como previsto.
- **Download diferencial falhou, o completo funcionou** — na 0.4.0 o `electron-updater` baixou só os blocos mudados (cerca de 4,9 MB de 125 MB), mas o sha512 não bateu (o blockmap antigo foi lido do cache local, que tinha o instalador da 0.3.0). Ele mesmo voltou ao download completo, que passou na conferência. Não é preciso mudar nada: a queda para o download completo é o comportamento do `electron-updater`.
- **Dois backups** — um no clique em "Reiniciar e atualizar" e outro no `before-quit`, que vê a versão ainda "pronta" e faz o backup de novo (o segundo ganha o sufixo `-2`). Não perde dado; só duplica o arquivo do dia.
- **Instalação silenciosa** — `quitAndInstall(true, true)`: o instalador roda com `/S --force-run`, sem telas, e abre o app de novo. A instalação partiu do clique no botão ("Install on explicit quitAndInstall" no log, 3,5 s depois do fim do download); o código não instala sozinho depois de baixar. Sem o clique, a versão baixada só é instalada quando o app é fechado.
- **Migração com cópia antes** — na abertura da 0.4.0, a cópia do banco foi feita antes de aplicar a migração `0008` no perfil PF. Os perfis PC-PR e PM-PR, abertos pela primeira vez, receberam as migrações 0000 a 0008 num banco novo.

## Nome DelogoCon e logo novo (0.5.0, 2026-12-17)
- **Nome** — o app passa a se chamar **DelogoCon** (sobrenome do autor + "Con" de Concurso). Muda o `productName`, o nome do instalador (`DelogoCon-Setup-<versão>.exe`), o atalho, o título da janela, as notificações, a Ajuda, a SPEC e o README. `NOME_DO_APP` (`textos.ts`) é a fonte do texto.
- **O que não muda** — o `appId` (`br.pfmentor.os`, é por ele que o instalador reconhece a instalação anterior), a pasta de dados `%APPDATA%\pf-mentor-os` e o nome do repositório (`mentor-ia-policial`). Renomear o repositório fica para depois da 0.5.0: o app instalado procura as atualizações pelo nome atual, e o GitHub redireciona o nome antigo, mas vale testar a atualização antes e depois.
- **Logo** — opção B das quatro mostradas: um D claro com um visto dourado sobre fundo escuro (`docs/design/previas/marca/opcao-b-aprovado.svg`, copiado para `apps/desktop/build/icone.svg`). Entra no ícone do instalador e do app, e na barra lateral (`componentes/logo.tsx`) junto do nome em duas cores. O logo é da marca e não muda com o tema.
- **Atualização** — o executável passa de `Mentor-IA Policial.exe` para `DelogoCon.exe`; quem fixou o app na barra de tarefas fixa de novo.

## Caderno de erros do app (0.5.0, 2026-12-17)
- **O que é** — página própria na barra lateral (Ctrl E), seguindo a prévia `docs/design/previas/caderno-cronometro` (c2 lista, c3 novo erro), com dois ajustes pedidos depois: **sem "minha resposta"** (só a resposta certa) e **filtro por tópico**, que só libera depois de escolher a matéria.
- **Dados** — tabela nova `caderno_erros` (migração 0009), no banco de cada perfil: matéria (obrigatória), tópico (opcional; se o tópico some do edital, o erro fica sem tópico), motivo (não sabia, confundi, li errado, falta de tempo, chute), enunciado (obrigatório), resposta certa e anotação (opcionais, até 4.000 caracteres cada). O tópico precisa ser da matéria escolhida.
- **Contadores** — contam por motivo com o filtro de matéria e tópico, mas sem o de motivo, para mostrar a distribuição; clicar num contador filtra o motivo. "Nos últimos 7 dias" conta pelos 7 dias antes de agora, não pela semana do calendário.
- **Os .docx de Materiais** — o Caderno de Erros em .docx (SPEC 6.14, `error_notebook_entries`) continua igual, só a aba de Materiais passou a se chamar **Cadernos .docx** para não confundir com a página nova.
- **Fora desta entrega** (não pedidos): revisão espaçada dos erros e "anotar erro" a partir da bateria.
- **Correção junto: modal preso em tela curta** — a animação de entrada das telas (`an-tela`, com `transform` e `fill both`) fazia o `position: fixed` dos modais se prender ao tamanho do conteúdo: numa tela curta, como o caderno vazio, a janela saía cortada. O `Modal` agora vai para o `body` por portal (`componentes/modal.tsx`), o que vale para todos os modais do app.

## Página do GitHub (README, 2026-12-17)
- **O que tem** — capa (`docs/imagens/capa.png`, feita só com o logo e o nome, sem brasões), o aviso de que o app não está concluído, os quatro concursos, as funcionalidades com capturas, como instalar (com o aviso azul do Windows), primeiros passos, atualizações, dados e a parte para quem programa.
- **Capturas** — vêm do teste de fumaça (dados de teste, tema escuro; uma no claro) e ficam em `docs/imagens/`, fora de `docs/design/capturas/`, que continua só na máquina. Foram escolhidas e vistas uma a uma: sem caminhos, nomes ou e-mails. Ficaram de fora as que mostram textos de teste ("Simulado de fumaça") ou gráficos vazios.
- **Limite da página** — o GitHub não aceita estilo nem animação no README; a identidade vem da capa e das imagens. Um site próprio (GitHub Pages) fica para depois, se quiser.
- **Manutenção** — as capturas envelhecem quando uma tela muda; refazê-las é copiar de novo as da fumaça para `docs/imagens/`.
- **Avaliação no README** — a captura da avaliação (`docs/imagens/avaliacao.png`) mostra o Coruja, o tom (Bronca), os compromissos da quinzena anterior medidos e o tom das últimas avaliações. A fumaça espera 4,5 s antes dessa captura para os avisos de "Feito" não aparecerem na imagem. Os compromissos da quinzena anterior são montados pela própria fumaça, com dados de teste.

## Bizu com páginas: banco (0.6.0, etapa 1 de 6, 2026-12-18)
- **Plano e prévias aprovados** — `docs/plano-bizu.md` e `docs/design/previas/bizu/`.
- **Documento** — `packages/core-engine/src/bizu.ts`: JSON do editor reduzido ao que o app conhece. `normalizarDoc` abre os blocos desconhecidos em vez de recusar o documento: recusar faria o salvamento falhar e o usuário perder texto.
- **Banco** — migração `0010`: `bizus` (assunto, última edição) e `bizu_paginas` (ordem, título, JSON, texto puro para a busca). Repositório em `packages/database/src/bizu.ts`.
- **Busca** — em memória, sem acento e sem maiúscula, todas as palavras. Uma página de 3.000 parágrafos salva em cerca de 10 ms e é achada em cerca de 5 ms; FTS5 fica para quando isso pesar.
- **Falha corrigida na troca de edital** — um assunto que saía do edital era apagado mesmo tendo Bizu, e o erro anotado ficava sem assunto. Os dois casos agora seguram o assunto, com teste.
- **Prova** — migração aplicada em cópias dos 4 bancos reais: mesmas contagens antes e depois, `integrity_check` ok e nenhuma chave estrangeira quebrada.
- **Número do bloco repetido entre semanas (corrigido)** — no Cronograma, cada semana gerada numerava os blocos a partir do zero, e a sobra de uma teoria podia ir para as questões de outro bloco com o mesmo número. Agora o número é único no banco, como já era no Ciclo. A fumaça achou o caso por rodar numa sexta-feira.

## Bizu com páginas: janela do editor (0.6.0, etapa 2 de 6, 2026-12-18)
- **Editor** — TipTap 3.35.2 (MIT). O que ele sabe fazer está em `componentes/bizu/extensoes.ts`, com teste de ida e volta contra o documento do core: nada se perde entre a tela e o banco. `trailingNode` fica desligado, porque acrescenta um parágrafo sozinho e abrir a página contaria como edição.
- **Uma instância do editor por página**, para o "desfazer" não levar o texto de uma página para outra.
- **A janela fica fora das telas** (estado do app, desenhada no `App`): a Semana pode se atualizar, e o card sumir, sem perder o que está sendo escrito.
- **Salvamento** — `salvamento.ts`, sem React: espera a pausa, uma gravação por vez, lê o texto só na hora de gravar e guarda o que falhou.
- **Sair do app com texto por gravar** — o main agora fecha as janelas antes de fechar o banco. Na ordem antiga, "Arquivo › Sair" fechava o banco primeiro e o app ficava sem gravar e sem sair; a fumaça reproduziu o caso.
- **Atalhos globais desligados com a janela aberta** (`data-bizu-aberto`): Ctrl+B trocava de tela em vez de negritar.
- **Lista numerada** guarda o número em que começa.
- **Saiu** o editor em Markdown e os canais `bizu:item`, `bizu:ler` e `bizu:salvar`. A coluna `topics.bizu_md` continua, sem uso, como segurança.
- **Edital** perdeu a coluna lateral do Bizu: a lâmpada abre a janela.
- **Fontes novas no instalador:** Source Serif 4 e Patrick Hand (`@fontsource`).

## Bizu com páginas: aba Bizus em Materiais (0.6.0, etapa 3 de 6, 2026-12-18)
- **Aba nova** entre Busca e Cadernos .docx (`telas/Bizus.tsx`), como a prévia b3. O botão **PDF** de cada linha entra na etapa 4, com a exportação.
- **Filtros** só mostram matérias com assuntos no edital. A busca roda a cada tecla, no banco local.
- **Cabeçalho de Materiais:** a contagem de arquivos e o "Reindexar" somem nesta aba, porque não valem para os Bizus.

## Bizu com páginas: PDF do Bizu (0.6.0, etapa 4 de 6, 2026-12-18)
- **printToPDF do próprio Electron**, numa janela escondida e isolada. Sem biblioteca nova. O HTML é montado no main (`pdf-html.ts`, puro e testado), com CSP que bloqueia qualquer carga de fora.
- **Fontes embutidas** como `data:` (`?inline`), só o alfabeto latino. Um símbolo fora dele (≠, →) usa a fonte do Windows.
- **Escreve por cima do arquivo**, sem apagar e renomear: assim o Drive mantém o mesmo arquivo, e o link compartilhado continua valendo.
- **Nomes:** caracteres que o Windows recusa viram espaço; corte em 100. Um teste garante que nenhum assunto dos editais atuais cai no mesmo arquivo que outro da mesma matéria.
- **Pasta por perfil**, como as outras pastas. O nome do concurso no caminho separa os PDFs quando a pasta escolhida é a mesma.

## Bizu com páginas: PDF do caderno de erros (0.6.0, etapa 5 de 6, 2026-12-18)
- **Mesmo caminho do PDF do Bizu** (cabeçalho, fontes, gravação). A pasta e o botão "Trocar pasta" viraram um só componente (`salvar-em.tsx`), usado nas duas janelas.
- **A janela não herda o filtro de motivo** da tela: o PDF leva todos os erros da matéria ou do assunto. Só matérias e assuntos com erro aparecem nas listas.
- **Arquivo por recorte:** a matéria inteira e um assunto dela são arquivos diferentes, para um não apagar o outro.

## Bizu com páginas: revisão e fechamento (0.6.0, etapa 6 de 6, 2026-12-18)
- **Revisão** — lidos o documento do Bizu, o repositório, a migração, o salvamento, a janela do editor, a exportação em PDF e a ordem de fechamento do app. Nenhum defeito achado; o código das etapas 1 a 5 não mudou.
- **SPEC** — a seção 7 ganhou as tabelas `bizus`, `bizu_paginas` e `caderno_erros` (esta faltava desde a 0.5.0), e a 2.1, a pasta dos PDFs exportados.
- **Ajuda** — o artigo de Materiais passou a citar a aba Bizus e a apontar para o artigo do Bizu.
- **Novidades** — a 0.6.0 está no topo de `novidades.json`, sem data: o `pnpm lancar` põe a do dia. A versão do `package.json` continua 0.5.0 até lá.

## Redesign Divisa (0.7.0, 2026-12-19)

- **Escolha** — três direções em prévia (Divisa, Viatura, Inquérito); o usuário ficou com a Divisa, descartou o verde-oliva e pediu amarelo queimado e azul escuro à escolha em Configurações. Na aprovação, pediu para **manter o anel** do cronômetro (a prévia trocava por divisas).
- **Tokens com os nomes antigos** — `--gold` passou a ser "a cor escolhida" em vez de ganhar outro nome: as telas já usam essas classes, e renomear tudo só aumentaria a mudança.
- **Cor como o tema** — é preferência da pessoa, não do concurso: `GerenciadorDePerfis.trocar` copia `tema`, `cor` e `barraRecolhida`.
- **Bizu e PDFs** — seguem em Inter e Plus Jakarta Sans, para o editor continuar igual ao PDF que sai dele.
- **Fumaça** — mede o contraste de todo texto visível nas duas cores e nos dois temas, em cada captura, e confere a troca de cor. A checagem do bloco de 2h passou a procurar um bloco inteiro: à tarde, o bloco de hoje sai menor (só cabe o que resta do dia) e a checagem antiga falhava sem haver defeito.

## Mentoria (SPEC 4.14, 4.15, 6.23 a 6.25)
- **Tempo do mentor separado** — reforços e desafios do mentor entram como `extra` nos itens da semana, até o teto do nível. Não contam como atraso nem como capacidade do usuário.
- **Nível vale na segunda** — a troca não mexe na semana em andamento.
- **Conquistas somam os concursos** — a medida é lida de cada banco de perfil; as divisas gravadas acompanham a troca de perfil.
- **Arte em SVG de texto** — mascote, insígnias, brasões e avatares são desenhados no código, sem imagens externas. A foto do usuário é recortada a 240 px e guardada no banco, como data URL.

## Tipo de estudo e palavra do Coruja (etapa A, 0.9.0, 2026-12-19)

Desenho em `docs/superpowers/specs/2026-12-19-cronograma-calendario-design.md` (seções 6 e 9), plano em `docs/superpowers/plans/`, prévia em `docs/design/previas/tipo-e-animo/`. A semana ainda começa na segunda; domingo, cronograma de 7 a 30 dias e calendário são a etapa B.

- **Coluna na sessão** — `study_sessions.tipo`, gravada por quem cria a sessão. A migração 0012 preenche o passado: card ligado, depois placar (Questões). Simulado e Arena ficam nulos e têm linha própria pelo `source`.
- **Cronômetro de um card** — vem com o tipo do card (reforço leva o próprio card), também pela "Iniciar missão".
- **Reforço** — registro parcial pelo mesmo caminho do card (6.15), inclusive quando vem pela bateria: só conclui se o tempo cobrir o que falta. Reforço vencido é recusado, mesmo antes de a verificação de prazos marcá-lo, e o tempo continua no cronômetro.
- **Versículos** — Bíblia Livre (eBible `porbr2018`, CC BY 3.0 Brasil), copiados das páginas e conferidos um a um. Ficam com a pontuação da fonte; saíram só notas, referências cruzadas e os espaços em volta das palavras em itálico, e Mateus 22:37-39 ganhou o fecha-aspas. A escolha de desligá-los é da pessoa e acompanha a troca de concurso.

## Cronograma de estudo e calendário (etapa B, 0.10.0, 2026-12-20)

Desenho em `docs/superpowers/specs/2026-12-19-cronograma-calendario-design.md`, plano em `docs/superpowers/plans/2026-12-20-etapa-b-cronograma-calendario.md`, prévia aprovada em `docs/design/previas/cronograma/`. SPEC 1.1, 4.3, 4.4, 4.9, 4.10, 6.4 a 6.6, 6.8, 6.13, 6.16 a 6.20, 6.23, 7 e 8.

- **Nomes internos ficam.** `weekly_metas`, `lerSemana`, `metaRegerar`, a tela `semana` e o canal de IPC mantêm o nome; só os textos visíveis mudaram para "Cronograma". Trocar nomes internos pediria migração e mexeria em canais e testes sem ganho para a pessoa.
- **Semana de domingo a sábado sem migrar a disponibilidade.** O índice gravado segue 0 = segunda … 6 = domingo; a tela ordena com `paraOrdemDaTela` e grava com `paraIndice` (testes no core). A meta semanal em curso na atualização ganhou `legado = 1` e continua até o seu fim.
- **Cronograma em trechos de 7 dias.** O motor semanal é reaproveitado por trecho, e cada trecho vê o que os anteriores programaram. "1 revisão por matéria" e "1 teste" passaram a valer por trecho; é a escolha que não muda o resultado de quem fica nos 7 dias padrão.
- **Matéria em sequência no dia.** Vale na geração e ao arrastar; o reforço fica junto da matéria e a matéria com reforço abre o dia.
- **Avaliação por dias do cronograma.** Alvos de horas e de dias são proporcionais aos dias do período; horas de períodos diferentes só se comparam por dia (`comparacaoPorDia`). Cronograma com menos de 7 dias encerrado antes da hora não é avaliado.
- **Cores por tipo.** Cinco tokens novos por tema (teoria, questões, mapeamento, lei seca, revisão), iguais nas duas cores de destaque; só o reforço é vermelho. O passado esmaecido é `color-mix` sobre o fundo, nunca `opacity` (que derrubaria o contraste). `apps/desktop/test/tipos-estudo.test.ts` lê o `estilos.css` e mede ≥ 4,5:1 nos quatro temas (55 testes).
- **Numeração dos exemplos.** O plano chamava os exemplos novos de EX-38 a EX-42, mas esses números já eram da múltipla escolha (6.21). Os do cronograma ficaram **EX-70 a EX-74** (70 a 72 no motor, 73 e 74 na avaliação), com os testes renomeados.
- **Calendário.** Três visões e a lista de Prioridades; a visão escolhida é lembrada por concurso. O Mês usa a grade de 6 semanas (`gradeDoMes`) e o canal `calendarioLer(de, ate)` devolve no máximo 42 dias. O histórico vai até o primeiro dia estudado. Arrastar só de hoje até o fim do cronograma; o painel do bloco move por um campo de data.
- **Fumaça com relógio fixo.** O teste de fumaça fixa o dia em 16/12/2026 (quarta) e não depende do dia da semana em que roda. As capturas novas ficam em `docs/design/capturas/cronograma/`.

## Versão web: o app abrindo no navegador (etapa 1, tarefa 5, 2026-12-21)

Desenho em `docs/superpowers/specs/2026-12-21-app-no-navegador-design.md`, plano em `docs/superpowers/plans/2026-12-21-web-etapa-1-navegador.md`.

- **Uma fila só.** Chamada, ciclo do relógio, troca de concurso e encerramento passam pela mesma fila em `sessao.ts`, cada um com a sua gravação. É o que garante que `salvar()` e `trocar()` nunca se sobreponham.
- **Sem espaço para abrir.** `iniciar()` rejeita com a mensagem, em vez de ganhar uma fase em `EstadoInicial`: não há o que escolher, só tentar de novo. A página mostra o motivo e "Recarregue a página para tentar de novo.", no mesmo jeito do erro de `ProvedorPerfis`.
- **Gravação que falha não vira laço.** O banco reaberto liga um motor sem ciclo inicial (`cicloInicial: false`): com ele, cada falha geraria outra gravação na hora, e outra falha.
- **Trocar para concurso estragado responde ok.** Ele já ficou como o último escolhido; a página recarrega e abre no aviso dele.
- **CSP e Worker.** A política do `index.html` não vale dentro do Worker, que segue os cabeçalhos do próprio arquivo. Ao publicar (etapa 4), a mesma política precisa ir também como cabeçalho HTTP.

## Versão web: uma aba por vez e concurso estragado (etapa 1, tarefa 6, 2026-12-21)

- **Duas travas.** A Web Lock diz de quem é a vez. O IndexedDB guarda `<conta>/dono`, e cada gravação confere o dono na mesma transação: uma aba congelada pode voltar a rodar, com um ciclo do motor já na fila, antes de saber que perdeu a vez.
- **Ceder a vez.** A página grava o que falta (`pendencias.ts`), tira o app da tela, espera a ponte ficar ociosa e fecha o banco. Conferido no navegador com texto ainda em "Salvando…": aparece na outra aba. Leva cerca de 0,2 s; com a dona travada, a outra toma a vez em 3 s.
- **Dados estragados.** A tela é carregada à parte, porque traz os editais (192 KB) e quase ninguém vai vê-la. "Tentar de novo", "Abrir outro concurso" e "Começar de novo" recarregam a página. A cópia estragada só é apagada depois da confirmação.

## Versão web: fumaça e medições (etapa 1, tarefa 10, 2026-12-21)
- **Fumaça.** `pnpm --filter @pf/web fumaca` constrói, abre num Chrome (ou `CANAL=msedge`) e percorre treze paradas: começo do uso, bateria, CSV e Arena, Bizu escondido antes da pausa de 1 s, lista de Bizus, desistir de sair com texto por gravar, PDF pela impressão (o `print` é trocado por um registro do HTML), troca de concurso, recarga, segunda aba, ceder a vez sem conseguir gravar, bytes estragados e console limpo. Passou nos dois navegadores. Capturas em `docs/design/capturas/web/`.
- **Medições** (Chrome, máquina de desenvolvimento): abrir sem dados ~550 ms; abrir com dados ~345 ms; registrar um tempo, já com a gravação no IndexedDB, 3 ms de mediana. A cópia de um concurso guardada ocupa ~0,69 MB.
- **Pacote.** JavaScript principal 1,27 MB (397 KB comprimido), Worker 0,85 MB e `sqlite3.wasm` 0,91 MB. A tela de dados estragados vai à parte.
- **Testes.** O contrato do banco roda nos dois motores (`node:sqlite` e SQLite WASM). Ao fim da tarefa: core-engine 384, database 637, servicos 23, desktop 129, web 81.
- **Favicon.** Sem `<link rel="icon">` o navegador pedia `/favicon.ico` e tomava 404, que a fumaça conta como erro; o ícone do app entrou embutido no `index.html`.
- **Atalhos.** O Playwright não passa pelos atalhos do próprio navegador: Ctrl 1 a 7, B, E, S, K e F1 precisam ser conferidos à mão no Chrome.

## Versão web: correções da revisão do ramo (2026-12-21)
- **Fechar a janela é só do Windows.** O `window.close()` depois de gravar o Bizu fecharia a aba de quem desistiu de sair; virou o recurso `fechaJanela`. Na web, o texto é gravado e quem decide é o aviso do navegador.
- **Texto que não gravou não some.** Se a aba perde a vez e o Bizu não pôde ser gravado, o aviso de outra aba mostra o texto para copiar. Segurar a vez não adiantaria: a outra aba a toma em 3 s.
- **Lista de Bizus na web.** Só a pasta de materiais não existe ali; a lista ocupa o lugar de Materiais no menu, no Ctrl K e no Ctrl 6.
- **Ajuda.** `artigosDaAjuda` recebe os recursos: os trechos de pastas, backup e Materiais mudam na web, e Configurações diz que não há cópia de segurança.
- **Importação de cards.** Só `.csv` e `.json`; o `accept` do seletor é uma sugestão que a pessoa pode ignorar.

## Versão web: dossiê como arquivo (etapa 2, entrega A, 2026-12-21)
Desenho em `docs/superpowers/specs/2026-12-21-web-etapa-2-login-design.md` (seções 5 a 5.2); regra em SPEC 6.26.
- **A incidência saiu do app e do repositório.** Os editais ficam só com o que o edital oficial diz; a incidência entra pelo arquivo que a pessoa importa. Um teste recusa `incidencia`, `incidenciaFonte` e a palavra "dossiê" em qualquer `edital.json`, e a fumaça da web procura a incidência no pacote.
- **Tabela própria, e não `settings`.** As telas recebem `settings` inteira a cada leitura da configuração; um dossiê de centenas de KB iria junto. A tabela `dossie` tem uma linha só (migração 0015).
- **`semear` separado de `aplicarSeed`.** `b.transacao` é uma fila: uma transação dentro de outra espera para sempre. Guardar o dossiê precisa gravar o arquivo e a incidência juntos, então usa `semear` dentro da própria transação; `aplicarSeed` só a embrulha.
- **O arquivo é guardado inteiro**, não só a incidência: quando o edital do app muda, o dossiê é aplicado de novo sobre ele na abertura.
- **Peso do Bloco I da PF.** O edital diz 60 itens para 8 matérias e nada mais. Sem dossiê, ficam 8 para as quatro primeiras e 7 para as outras, como já se fazia na PRF. O dossiê pode trazer os itens por matéria, que precisam fechar com cada bloco.
- **Conferir antes de gravar.** `dossie:conferir` não muda nada; `dossie:guardar` recebe o texto de novo e confere outra vez, para a tela não ser a única barreira.
- **Escolher o arquivo é do Windows** (`dossie:escolher`, com o tamanho conferido antes de ler). Na web os outros três canais existem, mas nenhuma tela os chama ainda: o dossiê chega com o login (entrega B).
- **Janelas só com botões.** `Modal` passou a focar a própria caixa quando não há campo; antes, o Tab seguia na página de trás.

## Versão web: login e administração (etapa 2, entrega B, 2026-12-21 e 22)
Desenho em `docs/superpowers/specs/2026-12-21-web-etapa-2-login-design.md`; regras em SPEC 4.16 e 6.27.

- **`firebase-tools` preso na 15.40.0.** É o que aceita o Java 21 deste computador; a 16 recusa menos que o 25. A 15 avisa que o suporte vai acabar. Quando for preciso a 16, instalar o Java 25 antes de atualizar.
- **Firestore Lite.** Só leituras e gravações avulsas, sem escuta em tempo real nem cache: pacote menor, e a conferência é de hora em hora.
- **Dossiê guardado como texto** (`arquivo`) no documento, não como campos: a mesma validação do arquivo vale na web e no Windows, e o limite de 900 KB fica dentro do 1 MiB do Firestore.
- **Um Worker por conta.** Sair ou trocar de conta encerra o Worker, e com ele a trava de aba e o banco: nenhum Worker vê duas contas.
- **"Sem resposta" é tudo o que não é leitura concluída.** Sem rede, o Firestore Lite devolve `unknown`, não `unavailable`; só uma leitura que terminou conta como resposta, para rede ruim nunca virar bloqueio.
- **Toda operação da nuvem tem prazo** (8 s para ler e pedir acesso, 30 s para o administrador gravar); sem isso, rede parada travava a fila de conferências.
- **Fumaça com emulador.** Constrói `dist-emulador` (navegação) e `dist-conferencia` (produção com chaves inventadas, para conferir que não leva marca do emulador). `dist` não é tocado.

## Versão web no ar: Firebase Hosting (2026-12-22)

Desenho em `docs/superpowers/specs/2026-12-22-web-publicar-design.md`; SPEC 11. Feita antes da nuvem dos registros, a pedido do usuário.

- **Firebase Hosting, e não GitHub Pages:** o Pages não aceita cabeçalhos próprios, e o `frame-ancestors` não funciona em `<meta>`.
- **Cabeçalhos só na página e em `/assets/`.** Os endereços `/__/auth/`, que o login do Google embute, ficam de fora. Sem `Cross-Origin-Opener-Policy`, que cortaria a conversa com a janela do Google.
- **O simulador do Hosting não aplica cabeçalhos no Windows:** ele lê o endereço com barra invertida (`glob-slasher`). Por isso as regras têm teste próprio, e o `publicar:web` confere os cabeçalhos no endereço de verdade. A regra `regex` precisa casar com o endereço inteiro: `^/assets/` sozinho não valeu no ar.
- **Arquivos guardados por 1 dia, e não por 1 ano:** o Hosting manda o mesmo cabeçalho quando o arquivo não existe (404). Com 1 ano, a aba antiga que pedisse um arquivo já retirado guardaria a falta, e a parte continuaria sem abrir naquele navegador depois de voltar a versão. Passado o dia, o navegador só pergunta se o arquivo mudou.
- **Voltar versão é pelo console.** O `firebase-tools` não tem comando de reverter o Hosting.
- **Trava das regras (2026-12-22):** o site da etapa 3 foi ao ar com as regras da etapa 2, e a nuvem recusou todos os envios. O `publicar:web` agora lê as regras publicadas, com o login do `firebase-tools`, e para se forem diferentes. Ele não as publica sozinho: mudar quem lê e grava o quê é um passo à parte. O `firebase` não tem comando para mostrar as regras, então a leitura usa funções internas dele; a versão está presa.
- **Parte que não carrega vira aviso** (`carregar-depois.tsx`): com o `lazy` puro, uma versão nova no ar derrubava a página inteira de quem abrisse a Administração numa aba antiga.

## Versão web: registros na nuvem (etapa 3, 2026-12-22)

Desenho em `docs/superpowers/specs/2026-12-22-web-etapa-3-nuvem-design.md`; regras em SPEC 6.28.

- **O banco inteiro sobe comprimido**, e não registro por registro: as regras de negócio continuam uma só, em cima do SQLite. O custo é não somar os dois lados quando os dois mudam.
- **Medições do tamanho** (bancos simulados sobre as migrações reais): concurso recém-criado, 0,4 MB (34 KB comprimido); 1 mês, 1,7 MB (0,4 MB); 1 ano normal, 7 MB (1,9 MB); 1 ano pesado, 18 MB (5 MB). Para 10 pessoas: 300 MB de 1 GiB, 6 mil de 20 mil gravações e 15 mil de 50 mil leituras por dia.
- **No emulador:** parte de 921.600 bytes grava em cerca de 0,1 s e volta inteira; com 1 byte a mais é recusada. Gravar parte sem a vez dá `permission-denied`. `runTransaction` do Firestore Lite funciona com `serverTimestamp()` dentro de um mapa.
- **Gravação atrasada (revisão final):** passar do prazo de 30 segundos não cancela o pedido, e uma parte antiga podia cair por cima da nova e deixar na nuvem uma cópia que não abre. Agora cada gravação dos registros espera a anterior terminar, e as regras recusam parte no conjunto da cópia atual ou da guardada. Reproduzido no emulador com um servidor que segura a primeira gravação.
- **Três conjuntos de partes** (`a`, `b`, `c`): o envio grava no que sobra e só então a transação troca o documento principal. Uma queda no meio não estraga a cópia atual nem a guardada.
- **A vez é solta com uma tentativa só.** Repetir ao sair prendia a saída; uma falha passageira deixa a vez presa até 10 minutos, e "Usar aqui" resolve.
- **Os botões das páginas da nuvem perguntam ao servidor** mesmo que ele não tenha respondido ao abrir; sem isso, "Tentar de novo" nunca tentaria.
- **A fumaça usa esconder a aba para enviar na hora**, em vez de esperar os 20 segundos ou os 3 minutos, e dois contextos do Playwright como dois computadores. Sem rede é recusar a porta 8080.

## Versão web: instalar o app (etapa 4)

Desenho em `docs/superpowers/specs/2026-12-22-web-etapa-4-instalar-design.md`.

- **Prova em `localhost` (2026-12-22):** com o perfil normal (não anônimo), o Chrome e o Edge não apontam erro no manifesto nem impedimento de instalação (`Page.getInstallabilityErrors` vazio). O usuário instalou e desinstalou nos dois e disse que deu tudo certo, sem detalhar cada ponto.
- **Atalhos:** com esse retorno, o cartão e a Ajuda dizem que Ctrl 1 a Ctrl 7 funcionam na janela instalada.
- **Não anotado na prova:** se a aba vira a janela ou fica ao lado (o cartão atende os dois casos). Conferir na publicação.
- **Desinstalar pelas Configurações do Windows:** o texto da prévia mandava usar o menu ⋮ da janela, mas no Edge ele é "…", e a ajuda da Microsoft não mostra "desinstalar" nele. Trocado em 2026-12-22, a pedido do usuário.
- **App do Windows congelado na 0.11.0:** manter os dois dobraria testes e lançamentos; aposentar tiraria a busca nos PDFs, que não tem substituto na web. Correção grave sai de um ramo de `v0.11.0`; o `pnpm lancar` hoje só sai da `main` e se ajusta quando houver uma.
- **Botão próprio, com o convite do navegador** (`beforeinstallprompt`): o `navigator.install()` ainda não está em todos os navegadores usados; reavaliar quando estiver.
- **Sem service worker:** abrir sem internet ficou para depois; o Chrome e o Edge não o exigem para instalar.
- **IA (SPEC 9, fase 5) suspensa:** o desenho depende da API local do app do Windows.

## Versão web: celular e tablet (etapa 5, 2026-12-22)

Desenho em `docs/superpowers/specs/2026-12-22-web-etapa-5-celular-design.md`; regras no SPEC 4.18.

- **Prova em Android de verdade (2026-12-22, no site publicado):** o usuário disse que funcionou no Chrome e em outro navegador, que não nomeou: login com Google no navegador, instalar e entrar no app instalado, registrar até aparecer **Salvo**, e o cronômetro contando com a tela bloqueada. O menu dizia **Instalar app**.
- **Não anotado na prova:** o modelo do aparelho, o nome do outro navegador, o voltar com um bloco aberto e o **Usar aqui** ao passar para o computador.
- **iPhone e iPad: não testado.** A Ajuda e o README dizem isso.
- **O login não mudou:** a etapa foi feita antes da prova, sem mexer em `politica.ts` nem na janela do Google, e a prova no Android mostrou que não precisava. O texto do Android continua com os dois nomes ("Instalar app" ou "Adicionar à tela inicial"), porque o menu muda de um navegador para outro.
- **Publicação (2026-12-22):** o site no ar ainda era anterior à etapa 4, então as versões 1.0.0 e 1.1.0 estrearam juntas.
- **Alvo de 44 px:** regra única na camada base para botões e campos dentro de `main` e das janelas, no toque; controles pequenos (caixa de marcar) podem esticar.
- **Fumaça sem cronograma vencido:** não há canal para criar um cronograma no passado; a fumaça do toque atrasa o relógio do Worker em 10 dias no primeiro carregamento para nascer uma avaliação.
- **Semanas da Jornada:** viram botões com 44 px de altura; a largura é a que couber.
- **Cronograma na visão Dia:** não tem a caixa de marcar nem o "Novo estudo" da prévia, que o computador também não tem ali; legenda, cartão da Arena e coruja do desafio somem no celular.
- **Revisão final:** a fumaça do toque passou a medir também a 360 px e o texto que passa do botão ou do cartão, e não só da tela. Achou, entre outros, os contadores de Editar bateria uns sobre os outros e o texto do Bizu com largura zero no celular. Abaixo de 360 px nada é garantido.
- **Aviso da trava no toque:** vai para o `body`, acima do card; dentro da tela, a animação de entrada prende o `fixed` e o aviso ficava fora da vista.
- **Computador sem mudança:** as capturas do app do Windows antes e depois só diferem em horário, avisos na tela, pasta temporária, frase sorteada, intervalo dos cards e posição de rolagem.

## Versão web: privacidade (2026-12-22)

Desenho em `docs/superpowers/specs/2026-12-22-privacidade-design.md`; regras no SPEC 6.29.

- **Marca com data, em `apagados/{uid}`:** gravada no mesmo lote que apaga o registro principal. As regras do Firestore recusam dali em diante quem não traz a data dela, e por isso um aparelho com cópia antiga não devolve o que foi apagado, mesmo com uma versão velha do app. A data vai dentro da `vez`, que é trocada inteira por quem a toma: solta no registro, como estava no desenho, um aparelho antigo a herdava de quem recriou os registros e devolvia tudo com **Usar aqui**. A revisão do ramo achou isso.
- **A marca se lê sem login:** quem apagou os dados perdeu o login, e o outro aparelho precisa saber disso para apagar a cópia dele. Ela só tem a data e se o login também saiu, e só se acha sabendo o uid. A leitura usa um segundo aplicativo do Firebase sem login: com um login que já não existe, o Firestore recusaria até o que é público.
- **`dono` e `marca` ficam no aparelho:** `dono` é um número sorteado que diz qual aba assumiu por último, e sem ele uma aba antiga ainda aberta voltaria a gravar; `marca` guarda a data já conhecida, para o aparelho não apagar de novo o que a pessoa registrar depois. Nenhum dos dois tem nome, e-mail ou registro.
- **As partes se apagam pelo nome, sem listar:** a regra que deixasse listar abriria uma leitura a mais. Os nomes são previsíveis (concurso, lado e número), e apagar o que não existe é aceito. Um lote só, com 240 exclusões, passou no emulador. A primeira vai sozinha: a recusa de um lote cheio traz uma explicação por exclusão, chega ilegível, e o app a tomava por falta de internet.
- **Confirmar a conta antes de apagar:** o Google exige login recente para apagar a conta, e a janela dele só abre dentro de um clique. Se a confirmação vencer no meio, o clique seguinte em **Terminar de apagar** a pede de novo.
- **Sem resposta não é "não apagou":** se o lote sai e a resposta não chega, o app diz que não sabe e confere de novo. "Seus dados foram apagados" só aparece com tudo confirmado.
- **Situação relida antes de marcar:** quem foi bloqueado há pouco não pode apagar o cadastro, porque isso desfaria o bloqueio.

## Versão web: porcentagem no planejamento (2026-12-23)

Desenho em `docs/superpowers/specs/2026-12-22-porcentagem-planejamento-design.md`; regras no SPEC 6.16 e 6.17.

- **Os trechos de 7 dias passaram a dividir pelo que falta.** Antes cada trecho dividia os seus blocos por s(d) e arredondava sozinho: num cronograma de 20 dias a soma podia não bater com o Resumo. Agora a conta é feita uma vez no período inteiro, e cada trecho recebe o que ainda falta a cada matéria. Vale com ou sem ajuste.
- **O ajuste é guardado como proporção** (`planejamentos.blocos_json`, com os blocos pedidos para aquele período): o próximo cronograma pode ter outra duração ou outra disponibilidade, e quantidades fixas não caberiam nele.
- **As contas são em passos inteiros** (meia hora no Ciclo, um bloco no Cronograma): a tela nunca mostra um valor que o app não consiga criar.


## Versão web: revisões marcadas (2026-12-23)

Desenho em `docs/superpowers/specs/2026-12-23-revisoes-design.md`; regras no SPEC 6.4.

- **A revisão é um card sem cronograma** (`meta_items` com `meta_id` nulo e `revisao_marcada = 1`). Assim ela usa o calendário, a cor, o painel e o registro que já existem, e refazer, encerrar ou trocar de modo não a levam junto. O preço: toda regra que soma ou move cards (Modo Atraso, limite do dia, avaliação, "não cumprido") precisa separá-la, e isso está num filtro por `revisao_marcada`.
- **`baixa_por` guarda qual revisão deu baixa na atrasada.** Fazer uma revisão conclui as atrasadas do mesmo assunto com zero minuto; desfazer o registro precisa devolver exatamente essas, e não outra concluída no mesmo instante.
- **`b.transacao` não aninha.** Estudo e revisões são gravados juntos: quem insere as revisões (`inserirRevisoes`) roda dentro da transação de quem registra o estudo e não abre a própria.

## Versão web: cronômetros (2026-12-23)

Desenho em `docs/superpowers/specs/2026-12-23-cronometros-design.md`; regras no SPEC 6.30.

- **A situação é calculada pelos instantes guardados** (`core-engine/src/cronometro.ts`), e não trocada por temporizador: o navegador congela temporizadores em aba escondida e no celular bloqueado, e o descanso viraria estudo.
- **O regressivo para no zero,** para um relógio esquecido não virar hora de estudo.
- **O descanso termina esperando a pessoa,** pela mesma razão: ninguém acumula horas longe da mesa.
- **Modo, mostrador, tempos e som são deste aparelho** (`localStorage`); o cronômetro em si continua um por concurso. Nada muda no banco nem na nuvem.
- **Mudar o modo com um card aberto mantém o tempo do card;** só o campo editado à mão vale por cima.

## Versão web: horários fixos (2026-12-23)

Desenho em `docs/superpowers/specs/2026-12-23-horarios-fixos-design.md`; regras no SPEC 6.31.

- **A hora é calculada, não gravada.** Ela sai das faixas do dia e da ordem dos blocos, em uma função só (`horasDosCards`). Gravada, teria de ser refeita a cada arrasto, registro, troca de faixa e "Refazer", e haveria duas versões da mesma hora quando uma dessas escapasse. O preço: dia passado não mostra a hora que estava planejada, porque as faixas podem ter mudado desde então.
- **As faixas ficam em `settings`, sem migração,** e a soma delas é gravada em `availability`. Assim avaliação, Modo Atraso, Painéis, desafios e Ciclo continuam como estavam.
- **A troca de horário segue a ordem das horas, e não a `day_order`.** As duas podem divergir: um bloco curto ocupa o vão antes de um que vinha na frente. Trocar pela `day_order` recusava trocas que, na tela, cabiam.
- **O instante em que um card é posto no dia de hoje é guardado** (`settings.horarios_chegadas`). Sem ele, um card movido para hoje às 15h ganharia hora de manhã, e a reordenação das horas poderia levar um pendente para antes de agora. A hora continua calculada.
- **A Semana ficou em lista.** A grade de horas foi comparada na prévia: gasta a tela com as horas vazias do meio do dia.

## Versão web: Google Agenda, ensaio (2026-12-23)

Desenho em `docs/superpowers/specs/2026-12-23-google-agenda-design.md`; preparo do console em `docs/roteiro-google-agenda.md`. Medido no computador, contra o Google de verdade, com a permissão `calendar.app.created`:

- **O console:** a permissão é **não sensível**, o app está em produção, nenhum aviso de app não verificado e o login não mudou.
- **A janela do Firebase entrega a chave da agenda** sem trocar a pessoa nem derrubar o login. Na segunda vez fechou sozinha (3,2 s e 2,8 s abertas).
- **A permissão estreita basta** para criar a agenda, criar, listar pela marca, corrigir e retirar eventos e excluir a agenda. A agenda pessoal responde 404. Retirar de novo responde 410.
- **API desligada no projeto** responde 403 `accessNotConfigured`: não é falta de permissão da pessoa.
- **Agenda excluída ainda aceita tudo por alguns minutos.** Excluída pelo app, ler, listar, corrigir e criar seguiram em 200 por 2 minutos; minutos depois, `GET /calendars/{id}` respondeu 404. Listar não basta para saber se ela existe.
- **`GET /users/me/calendarList/{id}` responde 401** com esta permissão, embora a documentação o liste. Não é usado.

A conferência do fim está na seção seguinte.

## Versão web: Google Agenda (2026-12-26)

Regras no SPEC 6.32.

- **Sem servidor.** A página fala direto com o Google, com a chave de 1 hora que a janela do Firebase entrega. Enviar com o app fechado exigiria guardar uma chave permanente de cada pessoa num servidor nosso, e plano pago. O preço: passada 1 hora, atualizar pede um clique.
- **A permissão estreita** (`calendar.app.created`) dispensa a verificação do Google e, se algo vazar ou falhar, não alcança os compromissos da pessoa. O preço: o app não avisa de conflito com eles.
- **Pedido que caiu não é repetido.** Sem resposta, não se sabe se o evento foi criado, e repetir poderia duplicá-lo. O envio para, e o seguinte lê a agenda e completa. Só a recusa por excesso de pedidos é repetida, porque nela o Google garante que não fez nada.
- **A comparação é por conteúdo primeiro, e pela chave do bloco depois.** Refazer troca a chave de todos os blocos; só por ela, tudo seria apagado e recriado.
- **A situação compara até o dia enviado,** e não até o fim do cronograma de agora: num cronograma encurtado, o que sobrou no Google também é diferença.
- **`window.pf.agenda` é um objeto opcional.** O Windows não o tem, e o preload congelado não mudou.
- **Nas fumaças, o Google é de mentira** (`apps/web/scripts/agenda-de-mentira.mjs`, porta 9198), com falhas ligáveis. Nenhum teste fala com o Google.

**Conferência com o Google de verdade (2026-12-26).** Feita pelo usuário no computador, com o app local no projeto real. Passaram: ligar; trocar dois blocos e ver a troca seguir sozinha; atualizar duas vezes; revisão com um assunto de 280 caracteres; um evento da própria pessoa, com título de 548, que continuou igual; agenda excluída à mão e criada de novo; permissão retirada, negada e dada outra vez; desligar excluindo a agenda.

- **O título de 548 caracteres foi posto à mão no Google,** e não enviado pelo app. O maior que o app mandou tem 280.
- **Falta o iPhone com o app instalado.** Se a janela do Google não responder ali, o app não tem prazo para desistir, e só recarregar resolve.

## Versão web: Matérias extras (2026-12-26)

Regras no SPEC 6.33; desenho em `docs/superpowers/specs/2026-12-26-materias-extras-design.md`.

- **Uma fatia para todas as extras juntas**, e não um peso por extra. Acrescentar a quinta não tira tempo do foco, e a pessoa vê uma conta só. O preço: é uma regra a mais para entender.
- **Sem catálogo pronto na internet.** Não encontramos base pública de matérias de concurso com assuntos revisados. O catálogo é um arquivo do repositório só com os nomes; os assuntos vêm dos editais que o app já tem, copiados, e nada é inventado.
- **Bloco reservado `extras` (0 itens) no banco do concurso,** em vez de um concurso à parte. Cronômetro, revisões, Bizu, erros, Arena e nuvem seguem sem mudança. O preço: cada conta que é só do edital precisa deixar as extras de fora.
- **A carga do edital apaga, a cada abertura, os assuntos que não são dele.** Por isso `semear` e o dossiê ignoram os das extras; sem isso, um assunto digitado sumiria ao reabrir o app.
- **Medidas de conta são só pelo bloco.** `medidasDoBanco` lê também bancos de outros concursos, que podem não ter a migração nova. Lá vale só `block_id = 'extras'`, coluna que sempre existiu.
- **Excluir não apaga o que foi estudado.** Sem registro, a matéria some; com registro, só sai das listas e do plano, e o Histórico continua com o nome.
- **Não dá para voltar a uma versão web anterior a esta** depois que alguém tiver extras. A carga do edital de antes (`seed.ts`) apaga, ao abrir, todo assunto fora do edital que não tenha registro, e os das extras são assim. Nada barra a abertura: o migrador (`migrador.ts`) só aplica o que falta e não recusa um banco com migração que ele não conhece; o aviso "Há uma versão nova do app" (6.28) olha só a cópia da nuvem. Problema nesta versão se corrige com outra mais nova.

## Versão web: subir edital (2026-12-27)

Regras no SPEC 6.34; desenho em `docs/superpowers/specs/2026-12-27-subir-edital-design.md`, com o teste de leitura na seção 10.

- **Gemini dentro do app, pelo Firebase AI Logic,** e não uma IA por fora com copiar e colar. Dá menos trabalho para a pessoa. O preço: uma cota grátis dividida entre todas, e o edital vai para o Google.
- **`gemini-3.5-flash-lite`, e não o `gemini-3.8-flash`.** Na chave grátis, o maior só aceita 20 pedidos por dia no projeto inteiro.
- **A leitura nunca vale sozinha.** O app compara cada assunto e cada número com o texto do PDF e mostra o que sobrou. Sem isso, um assunto que a IA pulasse sumiria sem aviso.
- **O concurso da pessoa é um banco comum, numa vaga de nome fixo** (`meu-1` a `meu-5`). Nuvem, regras do Firestore e "Apagar meus dados" já alcançam os bancos pelo nome.
- **O edital fica no próprio banco** (migração `0019`), e a carga do edital lê de lá. Os códigos de matéria e assunto não mudam nem voltam a ser usados: renomear mantém o estudo.
- **Não publicar pacote anterior à 1.9.0** depois que alguém criar um concurso: a versão antiga não conhece as vagas nem a tabela. Problema nesta versão se corrige com uma versão nova.
- **App Check só nesta tela.** O reCAPTCHA só é carregado para subir edital; quem não usa não o vê. Depois de ligado, os pedidos seguintes ao Firestore e ao login também levam o atestado, até recarregar.
- **Sem a chave do reCAPTCHA no pacote, a opção não aparece.** O site pode ser publicado antes de o console estar pronto.
- **As fumaças não chamam a IA:** o Firebase não tem emulador para ela. As respostas de um edital inventado estão em `gravado.ts`; o PDF é montado na hora. O texto do edital fica à parte, em `inventado.ts`, porque a fumaça o lê direto pelo Node.
- **A fumaça acha o worker dos canais pelo pacote,** e agora há dois. A busca pula o do PDF; sem isso, o relógio atrasado ia para o worker errado.
- **Traço próprio para cada bloco no gráfico semanal, em todos os concursos.** A animação da linha escondia o tracejado, e no tema amarelo os blocos I e III ficavam iguais. A linha deixou de se desenhar aos poucos.
- **Falta conferir no Firebase de verdade:** a leitura pelo AI Logic, o reCAPTCHA no app instalado no iPhone e o botão de abrir o PDF no celular.

## Versão web: Colegas e recados (2026-12-28)
Desenho em `docs/superpowers/specs/2026-12-28-perfis-e-recados-design.md`; plano em `docs/superpowers/plans/2026-12-28-perfis-e-recados.md`.

- **Sem criptografia própria,** por escolha do usuário: seria preciso uma senha a mais, e esquecê-la perderia os recados. As telas dizem que quem administra o Firebase tem como abrir os dados.
- **Apagar é trocar de caderno.** O servidor não apaga uma coleção de uma vez; trocar o caderno numa gravação só tira o acesso na hora, e os recados antigos são limpos depois, por qualquer um dos dois.
- **Duas gravações ao mesmo tempo na mesma conversa** voltam como recusa, e não como conflito, porque as regras já veem o dado novo. O módulo relê a conversa e, se ela mudou, tenta de novo (até 5 vezes).
- **A foto na ficha é uma cópia de 128 px.** A lista traz a de todos os colegas de uma vez; a original pode ter 200 KB.
- **O nome do brevê é conferido na leitura.** Ele entra no desenho em SVG, e a ficha vem de outra pessoa.
- **Publicar:** as regras **e o índice** (`firebase deploy --only firestore`) antes do site. O índice leva alguns minutos para ficar pronto, e o `publicar:web` para se ele faltar.
- **Falta conferir no Firebase de verdade,** com duas contas: o índice, o recado de ida e volta e o aviso no celular.

## Versão web: baralho do Anki na Arena (2026-12-28)
Desenho em `docs/superpowers/specs/2026-12-28-baralho-anki-na-arena-design.md`; plano em `docs/superpowers/plans/2026-12-28-baralho-anki-na-arena.md`; SPEC 6.36.

- **Cota conferida** (firebase.google.com/docs/firestore/quotas, 2026-12-28): 1 GiB guardado, 20.000 gravações e 50.000 leituras por dia, para o projeto inteiro. O aperto é o espaço, dividido com os registros de estudo. Por isso o **teto é de 60 MB por conta** (cerca de 17 contas cheias), com 70 vagas numeradas de até 900 KB: a regra garante o teto por construção.
- **`fzstd` 0.1.1** (MIT, sem dependências) só em `apps/web`. O zip é lido com código próprio e `DecompressionStream`.
- **O banco do Anki vem em modo WAL** e não abre em memória: os bytes 18 e 19 do cabeçalho são trocados por 1 antes de abrir. A ordenação `unicase` é registrada antes da primeira consulta.
- **A migração 0020 só acrescenta.** Refazer `arena_cards` apagaria as respostas em cascata. Múltipla escolha é gravada lá como `pergunta_resposta`; o tipo certo está em `baralho_cards`.
- **O card só entra no banco quando é respondido, tirado da fila ou corrigido.** Assim, o novo que ninguém respondeu não toma o lugar do assunto do dia seguinte.
- **O pacote fica fora do banco**, no IndexedDB, porque cada `chamar` grava o banco inteiro. Na nuvem, fila e prazo próprios.
- **Publicar:** primeiro as regras do Firestore, depois o site.

## Versão web: cronograma livre e baixa automática (2026-12-28)
Desenho em `docs/superpowers/specs/2026-12-28-cronograma-livre-design.md`; plano em `docs/superpowers/plans/2026-12-28-cronograma-livre.md`; SPEC 6.16, 6.17, 6.38 e 8.

- **A ordem da volta fica no planejamento,** como lista de matéria e minutos, e não nas sessões: cada volta nova nasce dela, e trocar de planejamento a descarta.
- **A baixa roda depois do estudo gravado, em outra transação.** Se falhar, o estudo já está salvo e fica avulso.
- **O tempo dividido entre blocos vira uma sessão por bloco,** somando o que foi estudado. "Não era esse" junta tudo de novo num estudo avulso.
- **A trava vira aviso só para a pessoa.** O Mentor e a troca de horário entre dois blocos continuam a respeitá-la.
- **A tolerância de 5 minutos não passa de um quarto do bloco:** sem isso, 1 minuto concluiria um bloco de 5.
- **Nenhum edital publicado traz pré-requisito.** A trava só aparece com pré-requisito cadastrado; a fumaça confere a tela com resposta simulada, e a regra está nos testes do banco (EX-261).
- **Alinhamento medido pela fumaça.** `h-8` somado a `campoBase` não valia, porque o CSS ficava com os 38 px; por isso existe `campoCompacto`.
- **Publicar:** só o site. As regras do Firestore não mudam.

## Versão web: páginas lidas e observação (2026-12-28)
Desenho em `docs/superpowers/specs/2026-12-28-observacao-e-paginas-design.md`; plano em `docs/superpowers/plans/2026-12-28-observacao-e-paginas.md`; SPEC 6.39.

- **Quatro colunas em `study_sessions`** (migração 0022), sem tabela nova: a anotação nasce presa ao estudo e vai junto no backup e na nuvem.
- **A baixa copia a sessão** para cada bloco que recebe o estudo; as cópias saem sem anotação, senão as páginas contam em dobro.
- **Salvar uma bateria no Histórico reavalia reforço e Falso Domínio.** Mudar só a anotação grava as quatro colunas e não reavalia nada.
- **O Histórico não muda o tipo** de um estudo: um registro do tipo Questões não mostra páginas, e não há o que apagar.
- **A janela Estudo gravado continua com Agora não;** o botão Marcar revisões virou Salvar. Sair dela com algo digitado pede confirmação: um Esc por engano perderia o texto.
- **"Da última vez" não aparece no cronômetro** (decisão do usuário): nem a linha na tela, nem o botão na janela Estudo gravado. O painel da revisão marcada é painel do bloco e mostra.
- **O estudo do cronômetro não grava o assunto sozinho.** Para o "Da última vez", o estudo sem tópico vale o do bloco em que deu baixa; o assunto escolhido na janela Estudo gravado é gravado nele.
- **No CSV, observação que começa por = + - @ ganha um espaço na frente:** sem ele, a planilha lê "- refazer" como fórmula.
- **Publicar:** só o site. As regras do Firestore não mudam.

## Versão web: situação do assunto e edição dos assuntos (2026-12-29)
Desenho em `docs/superpowers/specs/2026-12-29-assuntos-do-edital-design.md`; plano em `docs/superpowers/plans/2026-12-29-assuntos-do-edital.md`; SPEC 6.40.

- **A situação é calculada na leitura;** o banco guarda só a marca e o instante dela (migração 0023). Comparar o instante, e não o dia, faz o estudo feito depois da marca no mesmo dia contar.
- **Excluir não apaga** assunto do edital: o arquivo do edital o devolveria na próxima abertura. A coluna `excluido_em` é preservada pelo recarregar.
- **O acrescentado numa matéria do edital** recebe ordem a partir de 100000: o recarregar renumera os do edital, e um edital corrigido passaria os dele para depois.
- **Instante de um bloco concluído** sem `completed_at`: vale o da criação.
- **Matéria com todos os assuntos excluídos** continua a alternância também no Cronograma, como a extra sem assunto. A matéria do edital que nunca teve assunto não muda.
- **A tela Edital perdeu** a contagem por incidência e o parágrafo que ensinava o ajuste, como na prévia aprovada; o filtro Mais cobrados conta as altas e os botões têm dica.
- **Publicar:** só o site. As regras do Firestore não mudam.

## Detalhes do cronograma atual (2026-12-29, SPEC 6.41)

Desenho em `docs/superpowers/specs/2026-12-29-detalhes-do-cronograma-design.md`; plano em `docs/superpowers/plans/2026-12-29-detalhes-do-cronograma.md`.

- **Arena e simulado em "Outros estudos"**, mesmo quando são de uma matéria do cronograma: não são tempo estudado daquele plano, e assim o total continua igual ao de Painéis.
- **Uma leitura própria** (`cronogramaDetalhes`) em vez de juntar canais na tela: a conta fica testável sem tela.
- **`@pf/database` tem duas entradas** (`index.ts` e `web.ts`): a leitura nova precisa estar nas duas.

## Mural e Bizu em tela cheia (2026-12-30, SPEC 6.43 e 4.8)

Desenho em `docs/superpowers/specs/2026-12-29-bizu-tela-cheia-e-mural-design.md`; plano em `docs/superpowers/plans/2026-12-29-bizu-cheia-e-mural.md`.

- **"Fazendo" é derivado** (cronômetro + tempo registrado), não uma coluna no banco: sem migração, e o Mural nunca desencontra do calendário.
- **Arrastar próprio, por ponteiro** (`componentes/mural/arrastar.ts`): o arrastar do navegador não funciona no toque, e três destinos não pedem dependência. O `touchmove` não passivo é registrado quando o Mural abre, porque registrado depois do toque o navegador já não deixa segurar a rolagem.
- **O pedido de bateria do cronômetro é conferido num lugar só** (`estado.tsx`, `marcaDoRelogio`): ele cai quando o relógio de que saiu muda, em vez de cada botão lembrar de limpá-lo.
- **Tela cheia do Bizu é a mesma janela, que cresce:** outra tela recriaria o editor e perderia cursor e "desfazer".

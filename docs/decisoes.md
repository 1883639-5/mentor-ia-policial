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

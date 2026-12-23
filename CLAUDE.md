# DelogoCon — regras para quem programa

App desktop (Electron) de mentoria para concursos policiais, com um perfil por concurso (PF, PRF, PC-PR Delegado e PM-PR Cadete); antes se chamava PF Mentor OS e Mentor-IA Policial. Há também a versão web (`apps/web`), que é a que evolui. **Leia `SPEC.md` antes de qualquer tarefa** e cite a seção que está implementando. Decisões técnicas e medições estão em `docs/decisoes.md`.

## Estrutura
- `packages/core-engine`: regras de negócio puras (Seção 6 do SPEC). Sem I/O: nada de `fs`, `electron`, banco ou `Date.now()`; o "agora" e o fuso chegam por parâmetro.
- `packages/database`: esquema Drizzle (`src/schema.ts`), migrações em `migrations/` (geradas com `pnpm --filter @pf/database migracao:gerar`), migrador próprio, seed e repositórios. Conexão: `node:sqlite` + driver `drizzle-orm/sqlite-proxy`.
- `packages/servicos`: canais, tratadores e motor comuns ao Windows e à web (sem Electron nem navegador).
- `apps/web`: o mesmo app no navegador (Vite). `src/worker` roda os canais sobre o SQLite WASM; `src/ponte.ts` é o `window.pf`. As telas são as de `apps/desktop/src/renderer` e leem `window.pf.recursos` para esconder o que é só do Windows.
- `apps/desktop`: Electron. `src/main` (janela, IPC, backup), `src/preload` (ponte tipada), `src/renderer` (React + Tailwind v4).
- `data/perfis/<id>/`: um concurso por pasta (`perfil.json`, `brasao.png`, `edital.json`). Edital é dado. Não invente tópicos: o seed vem do edital oficial revisado pelo usuário.

## App do Windows: congelado na 0.11.0 (SPEC 1)
- Novidade só na web. O Windows só recebe correção grave (perda de dados, app que não abre, falha de segurança), num ramo tirado de `v0.11.0`.
- `apps/desktop` fica: as telas da web moram nela. `pnpm test` e `pnpm typecheck` continuam cobrindo tudo.
- A fumaça do Windows é obrigatória só ao mexer em `src/main` ou `src/preload`, ou ao lançar correção.
- As versões da web ficam em `apps/web/novidades.json` (as do Windows, em `apps/desktop/novidades.json`).

## Tamanho da mudança (decisão do usuário, 2026-12-23)
Diga no começo qual é o caso. Isto vale acima do roteiro de qualquer plugin ou skill (Superpowers e outros).
- **Pequena** (texto, cor, ajuste de tela, correção pontual): sem documento de desenho, prévia, plano nem revisão por subagente. Leia só a seção afetada do SPEC, faça o código, rode os testes do que mudou e o `pnpm typecheck`, e confira só a tela alterada: no navegador ou com a parte dela na fumaça (`PARTES`). Regra da Seção 6 continua teste primeiro.
- **Média ou grande** (tela nova, regra nova, banco, nuvem, login, fase): desenho, prévia e plano como antes. Durante o trabalho, só as partes afetadas da fumaça; as duas completas, uma vez, no fim. Se uma falhar, corrija, repita só a parte que falhou e, por último, a completa dela.
- **Antes de publicar:** `pnpm test`, `pnpm typecheck` e as duas fumaças completas, sempre, sobre o código que vai ao ar. Fumaça parcial não vale.
- Se a pequena crescer (mexe em banco, nuvem, login ou várias telas), avise e trate como média.

## Regras
- Cada regra da Seção 6 é escrita **teste primeiro**. Os exemplos `EX-xx` do SPEC são testes com o mesmo nome no `describe`/`it`.
- Instantes em UTC (ISO 8601); "dia de estudo" e datas de calendário em `America/Sao_Paulo`.
- Nenhum caminho fixo no código: tudo vem da tabela `settings`.
- Interface em português do Brasil. Números com vírgula decimal (`54,6`).
- Cores só pelos tokens de tema (`apps/desktop/src/renderer/src/estilos.css`); os dois temas (claro e escuro) precisam funcionar em toda tela nova. Contraste mínimo 4,5:1.
- Na web, diferença de celular e tablet só por `celular:`, `toque:` ou `useFormato()` (SPEC 4.18). Nenhuma classe do computador muda por causa deles, e nenhuma tela lê a largura por conta própria.
- Antes de codificar as telas de uma fase, a prévia de design da fase (SPEC 12.2) precisa estar aprovada. Prévias em `docs/design/previas/`.
- Electron: `contextIsolation`, `sandbox`, sem `nodeIntegration`; o renderer só fala com o main pelos canais de `src/shared/canais.ts`.

## Comandos
- `pnpm install` — se o binário do Electron não vier, `node node_modules/electron/install.js`.
- `pnpm test` — testes de todos os pacotes.
- `pnpm typecheck`
- `pnpm dev` — app em modo desenvolvimento.
- `pnpm dist` — instalador em `apps/desktop/release/`.
- `pnpm lancar` — publica no GitHub Releases a versão do topo de `apps/desktop/novidades.json` (`--ensaio` só gera o instalador). Escreva as novidades antes; não mude a versão à mão.
- `pnpm dev:web` — o app no navegador (porta 5174), com o emulador do Firebase e pessoas de teste (Java 21); `pnpm dev:web:projeto` usa o projeto de `apps/web/.env.local`; `pnpm build:web` gera o pacote.
- `pnpm publicar:web` — publica a versão web no Firebase Hosting do projeto de `apps/web/.env.local` (`--ensaio` faz tudo menos publicar). Exige tudo commitado e só roda a pedido do usuário; não publica as regras do Firestore, e para se as que estão no ar forem diferentes das do repositório.
- `pnpm regras:web` — testes de `apps/web/firestore.rules` no emulador. Não rode junto com a fumaça da web nem com `dev:web`: as portas são as mesmas.
- `pnpm --filter @pf/web fumaca` — fumaça da web com Playwright e o emulador, com três pessoas de teste (Chrome; `CANAL=msedge` para o Edge).
- `pnpm --filter @pf/web fumaca:toque` — fumaça do toque: celular e tablet (em pé e deitado) simulados (Chrome; `CANAL=msedge` para o Edge). Mesmas portas da `fumaca`.
- Fumaça por partes: `PARTES=instalar,abas pnpm --filter @pf/web fumaca` roda só essas partes e as de que elas dependem; no toque, também `APARELHO=celular` (ou `tablet em pé`, `tablet deitado`). As partes estão no alto de cada script (`definirPartes`); parada nova entra numa delas. No PowerShell: `$env:PARTES='instalar'` antes e `Remove-Item Env:PARTES` depois.
- `pnpm --filter @pf/desktop fumaca` — teste de fumaça com Playwright (abre o app, captura as telas nos dois temas).

# Plano: oito pedidos de 31/12

Desenho aprovado: `docs/superpowers/specs/2026-12-31-oito-pedidos-design.md`. Prévia aprovada: `docs/design/previas/oito-pedidos/` e cena `cena-amazonas.js`. Só na web. Sem publicar, sem push. Regra pura sempre com o teste antes.

## Etapa 1: Questões e Amazonas
1. `core-engine/estudo-misto.ts`: `andamentoDaMeta` e `ritmoPorQuestao` (EX-374 a EX-376), com teste antes.
2. `preferencias-cronometro.ts` e `cronometro.ts`: `metaQuestoes` (1 a 500, vazio = sem meta); `anotaBaterias(c)` = Teoria + questões ou Questões. Testes em `cronometro.test.ts` e `preferencias-cronometro.test.ts`.
3. Telas: `escolha-do-cronometro.tsx` (campo), `Foco.tsx` (+ Bateria, resumo, barra da meta), `tela-cheia.tsx`, `cena-do-cronometro.tsx` e `catalogo.ts` (linha da meta), `placar-no-card.tsx` (duas ou mais baterias mostram a lista, para o placar do card não juntar tudo).
4. Cena: `catalogo.ts`, `node scripts/cenas.mjs`, teste do catálogo e fumaça.
5. SPEC 4.3, 6.42, 6.44 e 6.45 (nova).

## Etapa 2: tempo, Arena e pizza
1. `arenaReserva` em `settings` (padrão ligado); `arenaReservada(cfg)` é o único lugar que decide os minutos do plano: `parametrosDe` e `horarios.ts`. A meta diária da Arena continua em `arenaMinDia`.
2. `EntradaPlanejamento.arena?: { reserva, minutos }`, usado na prévia sem gravar e gravado ao criar. Testes no `database`.
3. `novo-planejamento.tsx`: passo Tempo nos dois modos; `ajustes-da-arena.tsx`: a mesma escolha.
4. `core-engine/pizza.ts`: fatias, ângulos e resumo por matéria, com teste antes. Tela em `ciclo-semana.tsx`, escolha guardada no aparelho.

## Etapa 3: mentor
1. `trocarMentor(b, nivel, 'agora' | 'fim')` e `previaDaTroca` em `packages/database/src/troca-de-mentor.ts`; a pendente vira no começo do cronograma seguinte. Testes antes.
2. Canais `mentorPrevia` e `mentorEscolher(nivel, quando)`; janela em `Configuracoes.tsx`.

## Fim
`pnpm test`, `pnpm typecheck` e as duas fumaças completas. A do Windows não: `src/main` e `src/preload` só mudam se um canal novo exigir.

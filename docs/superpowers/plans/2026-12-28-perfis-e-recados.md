# Colegas (perfis e recados): plano

> **Para quem executa:** uma tarefa por vez, teste primeiro, commit no fim de cada uma. Sem publicar e sem enviar ao GitHub até o usuário pedir.

**Objetivo:** visitar o perfil de quem escolheu aparecer, trocar recados a dois, ser avisado no canto da tela e apagar a conversa inteira.

**Arquitetura:** regra pura em `core-engine/colegas.ts`; o Firestore num módulo só (`acesso/colegas-firebase.ts`), atrás do tipo `NuvemDeColegas`; quem confere de tempos em tempos e guarda o estado é `colegas/colegas.ts`, na página, sem React nem Firebase; as telas falam com `window.pf.colegas`. Nada passa pelo Worker nem pelo banco do concurso.

**Desenho:** `docs/superpowers/specs/2026-12-28-perfis-e-recados-design.md`. SPEC: nova 6.37; mexe em 4.15, 4.16, 4.18, 6.29 e 6.35.

## Regras gerais

- Só web. `Recursos.colegas` esconde tudo no Windows.
- Apelido de 2 a 16 letras; frase até 80; recado de 1 a 300, sem contar espaços das pontas; 8 brevês; 50 recados por vez; 200 por dia.
- Confere a cada 60 s com a página à vista; a conversa aberta, a cada 10 s; o aviso fica 12 s.
- Nunca vão para a ficha: acerto, erro, matéria, e-mail, nome da conta, estar com o app aberto.
- SPEC 6.36 e EX-221 a EX-238 são do ramo `baralho-anki`. Aqui, 6.37 e EX-239 a EX-252.

## Pontos de atenção

1. **`conquistasConferir` entrega as medalhas novas uma vez só.** A ficha usa o que `useConquistas` já leu; não chama o canal por fora.
2. **Os dois escrevem ao mesmo tempo:** a gravação é uma transação; nenhum recado cai por cima do outro.
3. **Apagar os dados com o login mantido (administrador):** outro aparelho que só ficou sabendo da marca não pode apagar uma ficha feita depois dela.
4. **Recado apagado por quem escreveu antes de ser lido:** o número no menu não pode ficar preso.
5. **Conversa apagada enquanto a outra pessoa escreve:** o recado vai para o caderno novo, ou é recusado; nunca para o velho.

## Tarefa 1: regras puras

`packages/core-engine/src/colegas.ts`, `test/colegas.test.ts`.

- `conferirApelido(texto): { apelido: string } | { erro: string }`, `conferirRecado(texto): { texto: string } | { erro: string }`
- `type NumerosDaFicha = { divisas; minutos; questoes; sequencia; medalhas: Partial<Record<IdTrilha, number>>; breves: BreveDaFicha[] }`, `montarNumeros(...)`, `lerNumeros(json: string): NumerosDaFicha` (ignora o que não conhece)
- `parDe(a, b): string`; `temRecadoNovo(conversa, eu): boolean`; `ordenarColegas(lista)`
- Testes: EX-243, EX-245 (parte pura), EX-247, EX-249 (texto), a matéria do desafio não vai na ficha, a ordem da lista.

## Tarefa 2: regras do Firestore

`apps/web/firestore.rules`, `firestore.indexes.json`, `firebase.json`, `src/acesso/colegas-firebase.ts`, `test-regras/colegas-firebase.test.ts`.

- `type NuvemDeColegas`: `minhaFicha`, `aparecer`, `atualizar`, `fichas`, `ficha`, `conversas(desde?)`, `conversa(outro)`, `recados(outro, caderno, antesDe?)`, `escrever`, `ler`, `tirar`, `apagarConversa`, `recusei`, `recusar`, `apagarTudo`.
- `conversas/{par}`: `pessoas, caderno, quantos, tirados, velhos, ultimoEm, ultimoDe, lido`.
- Testes no emulador, três pessoas: EX-239, EX-240, EX-241, EX-242, EX-243, EX-244, EX-246 e os pontos 2 e 5; cada campo da ficha e do recado fora do limite é recusado; ninguém grava em nome de outro.
- `decidir('bloqueada')` e `remover` apagam a ficha no mesmo lote; `marcar` também.

## Tarefa 3: quem confere e guarda o estado

`apps/web/src/colegas/colegas.ts`, `test/colegas.test.ts`, `ponte.ts`, `main.tsx`, `controle.ts`, `packages/servicos/src/canais.ts`.

- `criarColegas({ uid, nuvem, memoria, agora, visivel, esperar }): { api: Colegas; voltou(): void; encerrar(): void }`
- Testes com a nuvem falsa e relógio falso: EX-248, EX-249, EX-250, EX-252, EX-245 no outro aparelho; sem ficha não confere nada; página escondida não confere; ponto 4.
- `controle.ts`: depois das partes, `apagarTudo`; ponto 3.

## Tarefa 4: telas

`telas/Colegas.tsx`, `componentes/colegas/*`, `colegas-textos.ts`, `itens.ts`, `itens-toque.ts`, `avisos.tsx`, `App.tsx`.

- Iguais à prévia aprovada. EX-251 (tela cheia) fica na tela: o aviso só começa a contar quando aparece.
- As medalhas, brevês, graduação e bichos são os componentes que já existem.

## Tarefa 5: em volta

- `Privacidade.tsx` e textos, Administração > Pessoas (apelido), SPEC, Ajuda, novidades 1.12.0 sem data, `publicar.mjs` passa a mandar publicar regras **e** índice.
- Paradas `colegas` nas duas fumaças: aparecer, visitar, recado de ida e volta com o aviso, recusar, apagar a conversa.

## Tarefa 6: conferência

`pnpm test`, `pnpm typecheck`, `pnpm regras:web` e as duas fumaças completas. Commits locais.

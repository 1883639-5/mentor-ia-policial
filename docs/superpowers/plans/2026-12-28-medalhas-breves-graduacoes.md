# Medalhas, brevês, graduações e bichos: plano

SPEC 4.15, 6.24 e 6.25. Prévia aprovada em 2026-12-28: `docs/design/previas/medalhas/`.

**Tamanho:** médio (várias telas, sem banco, nuvem nem login). Só na web; o Windows segue na 0.11.0.

## Decisões
- A arte da prévia vai para o app como está. Mudou depois de aprovada, volta para a prévia.
- O brevê sai do **tipo** do desafio (ícone e cor), do alvo e da unidade (texto da faixa). `selo`, `icone` e `tecido` saem de `Desafio`: brevês já ganhos também recebem a arte nova.
- `Desafio.dificuldade` (1, 2 ou 3) guarda o nível do mentor quando o desafio nasceu. Trocar o nível depois não muda as estrelas (EX-213).
- A lista de bichos fica num lugar só (`BICHOS_AVATAR`, no `core-engine`), usada pelo banco, pela validação e pela tela.
- Na tela, "patente" vira "graduação" e "brasão" do desafio vira "brevê". Os nomes no código ficam.

## Passos
1. EX-213 (teste primeiro) e `BICHOS_AVATAR`.
2. `arte/insignias.ts` (medalha, brevê e graduação) e `arte/avatares.ts` (os dez bichos), com teste de cobertura: toda trilha, todo tipo, toda graduação e todo bicho têm desenho, sem `id` repetido.
3. Telas: Conquistas, Perfil, cartão do desafio, janela da conquista e barra do topo.
4. SPEC, Ajuda, novidades e uma parada em cada fumaça.
5. Testes, tipos e as duas fumaças completas.

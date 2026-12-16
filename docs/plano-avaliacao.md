# Plano — Avaliação do ciclo (a mentoria do Coruja)

> A integração com o Escritório de Agentes descrita aqui foi desativada em 2026-12-16 (SPEC 9.6). O resto continua valendo.

Pedido de 2026-12-15: ao fim de cada ciclo ou semana, uma avaliação aprofundada no estilo do Guruja, com conselhos, dicas e bronca quando for preciso. Este é o diferencial do produto.

## O que o Guruja faz, e como o PF Mentor faria

| Parte da avaliação do Guruja | Dado no PF Mentor | Situação |
|---|---|---|
| Atividades concluídas, horas, frequência, dias seguidos | `meta_items` concluídos, `study_sessions`, Jornada (6.13) | já existe |
| "Nenhuma atividade ignorada" | cards excluídos, mandados para a bandeja, reforços expirados | já existe, falta contar |
| Aproveitamento geral e por disciplina | acerto líquido (AL) das baterias | já existe |
| Semáforo de revisão (🔴 50%, 🟠 69%, 🟡 76%) com o tópico | AL por disciplina e por tópico | já existe |
| Tempo por tipo (teoria, mapeamento, revisão, questões) | sessão ligada ao card (`meta_item_id`, 6.15) | já existe desde o card aberto |
| "Evite anotações excessivas, mapeamentos longos" | previsto × real de cada card (novo no 6.15) | dá para fazer **melhor**: o app sabe que o mapeamento de 60 min levou 95 |
| "Falta de atenção apareceu com frequência em TI" | as 6 causas de erro por disciplina | já existe |
| "Refaça os erros que se repetirem" | Caderno de Erros + causa repetida no mesmo tópico | já existe |
| Acerto passou de 71,4% para 84,4%, "amostra pequena" | AL do período × período anterior, com número de questões | já existe, falta a regra da amostra |
| Ritmo 1,9 atividade/dia contra 2,3 necessários; previsão de conclusão | tópicos do edital não vistos ÷ ritmo recente | falta: data-alvo e cálculo |
| Meta 3 em dia, meta 4 com dois dias de atraso | metas semanais e Modo Atraso (6.6) | já existe, falta contar atraso |
| "Conclua os três reforços pendentes" | reforços abertos e prazos | já existe |
| "Conciliando trabalho e família" | não existe | falta: campo "Seu contexto" |
| Orientações para a próxima quinzena | não existe | **novo**: ações com alvo medido |

Conclusão: tudo o que o Guruja escreve sai de números que o app já tem ou consegue calcular. O que falta é a camada de mentor: juntar, comparar, escolher o tom, escrever e **cobrar**.

## Onde o PF Mentor pode ir além do Guruja

1. **Cobrança das orientações.** Cada orientação vira um compromisso com alvo numérico ("16 atividades", "32 h", "AL de Informática ≥ 65%"). A avaliação seguinte abre conferindo: cumpriu, cumpriu em parte, não cumpriu. É isso que transforma conselho em mentoria.
2. **Orientação que vira card.** "Revisar Informática, Aula 00" pode entrar na semana seguinte com um clique, já com o tópico.
3. **Eficiência medida, não suposta.** O app compara o previsto com o real por tipo de atividade e aponta onde o tempo escapa ("seus mapeamentos levaram 1,6× o previsto").
4. **Bronca com motivo.** O tom endurece por regra, com o número que justifica: nunca bronca genérica.

## Regra nova: SPEC 6.19 Avaliação do ciclo (teste primeiro)

### Quando gera (decidido: quinzenal)
- **Uma avaliação completa a cada 14 dias**, gerada na primeira abertura do app depois que a quinzena fecha (quinzenas de segunda a domingo, contadas a partir do início do planejamento ativo).
- **Ciclo:** a quinzena é a unidade da avaliação; as voltas fechadas dentro dela aparecem como um item ("2 voltas fechadas, a 3ª com 60%").
- Entre uma avaliação e outra, o Coruja não escreve texto novo: o Briefing e o Escritório mostram só os alertas de sempre e o andamento dos compromissos.
- Gerar de novo à mão: botão "Refazer avaliação" (recalcula a mesma quinzena).

### O que entra (seções)
1. **Desempenho do período:** atividades concluídas, horas, frequência (dias estudados ÷ dias com disponibilidade), dias seguidos, AL geral com número de questões, atividades ignoradas.
2. **Compromissos da avaliação anterior:** cada um com ✅, ◐ ou ❌ e o número real.
3. **Assuntos que precisam de revisão:** semáforo por disciplina, apontando o pior tópico de cada uma.
   - 🔴 AL < 60%
   - 🟠 60% ≤ AL < 70%
   - 🟡 70% ≤ AL < 80%
   - Destaques: AL ≥ 80% com pelo menos 20 questões.
   - Disciplina com menos de 10 questões no período aparece como "amostra pequena" e não leva cor.
4. **Padrão de erros:** a causa dominante por disciplina, quando passa de 40% das erradas com pelo menos 5 erradas. Cada causa tem a sua contramedida (falta de atenção → "leia o comando e justifique a alternativa antes de marcar"; não sabia → teoria do tópico; confundiu → quadro comparativo; e assim por diante). Erro repetido no mesmo tópico → "refaça no Caderno de Erros".
5. **Eficiência:** minutos por tipo de atividade e a razão real ÷ previsto. Acima de 1,3× aponta excesso ("mapeamentos mais objetivos"); questões abaixo de 25% do tempo aponta pouca prática.
6. **Ritmo e previsão** (decidido: sem data da prova; expectativa de prova em 2028):
   - Ritmo: tópicos vistos por semana nas últimas 4 semanas, e a tendência (subindo, estável, caindo).
   - Previsão: "no ritmo atual, a primeira passada pelo edital fecha em <mês/ano>". Se cair depois de dezembro de 2027, aponta quantos tópicos por semana faltam para fechar até lá, deixando 2028 para revisão.
   - Metas: quantas fecharam em dia e quantas com atraso, e de quantos dias.
7. **Orientações para o próximo período:** de 3 a 7 ações, escolhidas por regra e por prioridade, cada uma com alvo medido. As que dão card têm o botão "Pôr na semana".
8. **Fechamento:** uma mensagem do Coruja no tom do período.

### Tom (decidido: ligado pelas regras, sem opção de desligar)
| Tom | Quando | Exemplo |
|---|---|---|
| **Reconhecimento** | frequência ≥ 85%, horas ≥ 90% do plano, nenhum reforço expirado | "Regularidade de quem passa. Agora é converter em acerto." |
| **Ajuste** | caso padrão | "Constância boa; o tempo está escapando nos mapeamentos." |
| **Alerta** | horas < 70% do plano, ou AL geral caiu 5 pontos ou mais com amostra válida, ou um reforço expirou | "Você estudou 18 h de 32. Assim a prova chega antes do edital." |
| **Bronca** | duas avaliações seguidas em Alerta, ou frequência < 50%, ou compromissos não cumpridos em sua maioria | "Pela segunda semana você deixou Informática de lado com AL de 50%. Não é falta de tempo: foram 4 h de Mapeamento a mais que o previsto. Amanhã começa por questões de Informática." |

Regras do Coruja (já no SPEC 9.4): sem elogio vazio, sem inventar números, sempre termina com ações. Bronca é sobre o comportamento, nunca sobre a pessoa, e vem junto com o caminho de saída.

### Exemplos (viram testes)
- EX-27: quinzena com 14 dias, 13 estudados, 28 atividades, 45,6 h → frequência 93%, tom Reconhecimento ou Ajuste, conforme as horas × plano.
- EX-28: Informática AL 50% em 24 questões → 🔴, com o pior tópico; Português AL 75% em 8 questões → "amostra pequena", sem cor.
- EX-29: em TI, 7 de 12 erradas por falta de atenção → padrão de erro com a contramedida de leitura do comando.
- EX-30: mapeamento previsto 60, real 95 em 3 cards → razão 1,58 → orientação "mapeamentos mais objetivos: pare em 60 min".
- EX-31: compromisso "32 h na semana" com 27 h feitas → ◐ (84%); com 18 h → ❌.
- EX-32: duas avaliações seguidas em Alerta → a terceira começa em Bronca.
- EX-33: 120 tópicos não vistos, ritmo de 6 por semana, hoje 15/12/2026 → primeira passada fecha em maio de 2027; com ritmo de 2 por semana → fecha depois de dezembro de 2027 e a orientação pede 2,3 por semana.

## Banco (migração nova)
- `avaliacoes`: id, tipo (semanal ou completa), período (início e fim), modo (ciclo ou cronograma), volta, tom, `dados_json` (o retrato dos números naquele momento), `texto_md`, criado_em e lido_em. É um **retrato**: editar uma bateria depois não reescreve a avaliação antiga.
- `compromissos`: id, avaliacao_id, tipo (horas, atividades, AL da disciplina, reforços, card), alvo, disciplina e tópico opcionais, resultado (cumprido, parcial, não cumprido), valor real e card criado.
- `settings`: `fimPrimeiraPassada` (padrão 2027-12-31, ajustável) e `contextoPessoal` (texto livre: "trabalho de dia, estudo à noite", usado no tom e no fechamento).

## Texto: motor local agora, IA depois
- **Agora (sem IA):** o core-engine escolhe as seções, os números, o tom e as frases a partir de um banco de frases com variações. Assim o texto não fica repetitivo. É determinístico, testável e funciona offline, o que respeita a decisão "IA manual".
- **Fase 5 (opcional):** o comando `/avaliacao` na pasta de mentoria recebe o mesmo `dados_json` pelo MCP e reescreve o texto em prosa mais solta (Haiku), sem inventar números, e grava de volta. A avaliação do app continua valendo sozinha.

## Telas
- **Briefing:** um aviso "Sua avaliação da semana 14–20 dez está pronta" até ser lida, com o tom indicado.
- **Avaliação** (tela nova, em Painéis › Avaliações e no Ctrl K): o texto em seções, cada número com o seu detalhe ao clicar, a lista de compromissos com "Pôr na semana", e o histórico das avaliações com a linha do tom ao longo do tempo.
- **Configurações:** fim desejado da primeira passada (padrão dez/2027) e "Seu contexto".
- Prévia de design (claro e escuro) aprovada antes de codificar, como sempre.

## Coruja no Escritório de Agentes (SPEC 9.6, entra nesta entrega)
O PF Mentor já grava `coruja-status.json`; falta o lado do Escritório (`<pasta do Escritório de Agentes>`), no mesmo padrão do Fábio:
- `coruja.js` no servidor, lendo o arquivo a cada 60 s (só leitura);
- o Coruja no `ELENCO` (`js/personagens.js`), com uma mesa própria, e as animações dos estados do 9.6;
- balão com **Ciente** e **Abrir PF Mentor**.

O contrato ganha (`schemaVersion: 2`, compatível com o 1):
- `avaliacao`: período, tom, as 3 primeiras orientações, se já foi lida e o caminho para abrir;
- `compromissos`: andamento de cada um no meio da quinzena ("16 h de 32").

Estado novo: `evaluating` (o Coruja na mesa com a prancheta), usado quando sai uma avaliação. Com avaliação não lida, o balão mostra o tom e a primeira orientação.

## Mais tarde (registrado, fora desta entrega)
- **Extensivão (perto da prova, 2028):** juntar tudo o que foi estudado e montar a revisão final focada nas lacunas. Usa os retratos das avaliações e o histórico por tópico guardados agora.

## Etapas
| # | Etapa | Modelo · esforço |
|---|---|---|
| 1 | Prévia de design: aviso no Briefing, tela Avaliação (semanal e completa), compromissos, histórico | Opus · alto |
| 2 | Regras 6.19 no core-engine, teste primeiro (EX-27 a 33): métricas, semáforo, padrão de erros, eficiência, ritmo, tom e orientações | Sonnet · alto |
| 3 | Banco de frases do Coruja (variações por tom e seção) | Opus · médio |
| 4 | Migração, retrato, gatilho de geração e IPC | Sonnet · alto |
| 5 | Telas | Sonnet · alto |
| 6 | Coruja no Escritório: contrato v2 no PF Mentor, `coruja.js`, personagem, mesa e balão | Sonnet · alto |
| 7 | Fumaça, SPEC, decisões e instalador | Sonnet · médio |
| 8 | Revisão final | Opus · alto |

## Decisões (2026-12-15)
1. Frequência: **quinzenal**.
2. Bronca: **ligada pelas regras**.
3. Data da prova: **não há**; expectativa em 2028. A previsão mira fechar a primeira passada até dez/2027.
4. O Coruja entra no **Escritório de Agentes** nesta entrega.

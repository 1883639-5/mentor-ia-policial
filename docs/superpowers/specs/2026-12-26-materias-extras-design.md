# Matérias extras

Data: 2026-12-26. Situação: **aprovado em 2026-12-26**, junto com a prévia das telas (`docs/design/previas/materias-extras/index.html`); ainda não implementado. Os itens com ◆ são propostas deste desenho, não pedidos do usuário.

Primeira de três entregas pedidas em 2026-12-26; as outras são subir um edital (seção 11). Mudança **grande**: tela, regra e banco. Mexe nas seções 4.8, 4.9, 6.4, 6.10, 6.12, 6.16, 6.17, 6.24, 6.25 e 7 do SPEC e cria uma nova. Só na versão web.

## 1. Para que serve

O foco da pessoa é um concurso, mas ela quer estudar também algumas matérias de outro concurso possível. Hoje o planejamento só aceita as matérias do edital aberto.

**Objetivos**

- Acrescentar ao plano matérias que o edital não tem, escolhidas de um catálogo ou digitadas.
- Dar assuntos a elas, ou deixá-las sem.
- Excluir as que foram acrescentadas, e só elas.
- Estudar as extras sem perder a proteção do concurso principal.

**Fora desta entrega:** subir edital; nota projetada ou simulado do segundo concurso; importar cronograma; pré-requisitos entre assuntos digitados; mudar a ordem dos assuntos.

**Seria fracasso:** uma extra mudar a nota projetada, o simulado ou o % do edital; um assunto digitado sumir ao reabrir o app; excluir uma extra apagar horas já estudadas.

## 2. O que foi decidido

Em 2026-12-26 o usuário aprovou começar pelas matérias extras. Do pedido dele: as extras podem ser excluídas e as do edital não; o catálogo é opcional; os assuntos podem ser digitados ou ficar em branco; o foco continua sendo um concurso.

A proposta que ele leu antes de escolher já trazia: catálogo próprio, porque não foi encontrada uma base pública pronta; as extras dividindo 20% do tempo, com ajuste; fora da nota projetada, do simulado e do % do edital; histórico mantido ao excluir.

## 3. Caminhos considerados

**Como dividir o tempo**

| Caminho | A favor | Contra |
|---|---|---|
| **Uma fatia para todas as extras juntas (escolhido)** | O foco fica protegido: acrescentar a 5ª extra não tira mais tempo dele | A pessoa precisa entender a fatia |
| Um peso para cada extra, como se fosse do edital | Usa a conta atual sem mudança | Cada extra nova tira mais tempo do foco, sem aviso |
| Tempo separado, fora da disponibilidade | O foco não perde nada | Conta com horas que a pessoa não disse ter |

**Onde guardar**

| Caminho | A favor | Contra |
|---|---|---|
| **No banco do concurso aberto, marcadas como extras (escolhido)** | Cronômetro, revisões, Bizu, erros, Arena e nuvem funcionam sem mudança | Cada conta que é só do edital precisa deixá-las de fora |
| Num concurso à parte | O edital fica intocado | O cronograma é de um concurso só; não daria para misturar no mesmo dia |

## 4. O catálogo

Um arquivo no repositório (`data/catalogo-materias.json`), com **só os nomes**, separados por área. A lista proposta está no fim (anexo) e **precisa da sua revisão**.

- **Assuntos prontos** só onde já existe edital revisado: a matéria aponta para os editais do app que a têm, e a pessoa escolhe de qual quer os assuntos. Exemplo: Direito Processual Penal, da PRF (16), do PC-PR (57) ou do PM-PR (28). Nenhum assunto é inventado.
- Matéria que já está no edital aberto aparece desligada, com "já está no seu edital".
- Matéria que não está na lista: a pessoa digita o nome e acrescenta.
- Os assuntos são **copiados** ao acrescentar. Mudar o edital de origem depois não mexe neles. ◆

## 5. As telas

**Novo planejamento › Matérias.** Abaixo da lista do edital entra o quadro **Matérias extras**, com as já acrescentadas, a caixa para marcar e **Adicionar matérias**. Com uma extra marcada aparece **Tempo para as extras**, de 5% a 50%, de 5 em 5, começando em 20%. ◆ "Começar com N" continua sugerindo só matérias do edital e não desmarca as extras. ◆

**Adicionar matérias** (janela). Busca sem acento nem maiúscula, lista por área e escolha de várias de uma vez. Ao marcar uma, a linha abre com:

- **Assuntos:** "Sem assuntos" (padrão) ou os de um dos editais que a têm;
- **Seu nível:** de 1 a 4, começando em 1, "Nunca vi". ◆

Busca sem resultado oferece **Adicionar "o que foi digitado"**. No assistente, a matéria nova já volta marcada. ◆

**Novo planejamento › Resumo.** A mesma tabela de hoje, com a etiqueta **extra** e, abaixo do total, quanto ficou para o edital e para as extras. Dá para ajustar qualquer linha, como já é.

**Edital.** Depois da lista do edital entra **Matérias extras**, com nível, progresso e, ao abrir:

- os assuntos, iguais aos do edital (incidência ajustável, Estudo, Bateria, Revisão, Bizu), mais renomear e excluir;
- **Adicionar assuntos:** um por linha, para colar uma lista inteira;
- **Excluir matéria**.

Acrescentar por aqui não muda o cronograma em andamento. A tela avisa que a matéria entra no próximo planejamento e oferece **Novo planejamento**. ◆

**Painéis › Desempenho.** As extras ficam num grupo próprio, abaixo dos blocos, e não entram no gráfico por bloco. É a mesma tabela de hoje; não está na prévia.

No celular valem as regras de sempre (4.18): janela em tela inteira e alvos de 44 px.

## 6. As regras

**Divisão do tempo.** `s(d)` das matérias do edital não muda. Com a fatia `φ` e pelo menos uma matéria do edital e uma extra marcadas:

```
S_edital = Σ s(d) das matérias do edital marcadas
s(x)     = S_edital · φ/(1 − φ) · fatorNivel(ℓx) / Σ fatorNivel das extras marcadas
```

- **No Cronograma, em dois passos:** primeiro o total de blocos é dividido entre edital e extras (`φ` do total, arredondado); depois cada grupo divide os seus pelo maior resto. Assim, acrescentar uma extra não muda o que é do edital. Arredondar matéria por matéria mudaria.
- **No Ciclo,** cada matéria arredonda para meia hora, como hoje, e a soma das extras pode variar um pouco.
- Entre as extras, quem tem nível mais baixo recebe mais.
- Só com extras marcadas, a fatia não vale: dividem tudo pelo `fatorNivel`. Sem extra marcada, nada muda em relação a hoje.
- O que já existe continua: 2 blocos por matéria por dia, limite de matérias por dia e mínimos. O Resumo mostra o resultado real e, se ele não for igual ao pedido, diz por quê.
- Ajustar uma linha no Resumo segue a regra atual de quem cede (6.16), sem separar edital e extras. **Recalcular** volta à fatia.
- A fatia fica guardada no planejamento e vale para os próximos cronogramas, até criar outro.

**Prioridade fora da divisão** (Briefing, Modo Atraso, desafios). A extra usa o menor peso entre as matérias do edital, para nunca passar na frente do foco com o mesmo nível e tipo. ◆ O reforço segue a régua normal, mas não sobe de nível por "peso alto". ◆

**Onde a extra conta e onde não conta**

| Conta | Não conta |
|---|---|
| Cronograma, Ciclo, Google Agenda | Nota projetada, prontidão e nota de corte |
| Cronômetro, registros, revisões e reforços | Placar do simulado |
| Bizu, caderno de erros, Arena | Página Concurso e dossiê |
| Horas, sequência, Padrão de Erros, avaliação do Coruja | % do edital e previsão da primeira passada |
| Divisas de horas, questões, pontaria etc. | Divisa **Edital** (tópicos concluídos) e o desafio de tópicos novos ◆ |

**Sem assuntos**, o Mentor alterna estudo e Questões da matéria, regra que já existe para matéria sem tópicos.

**Nome.** De 2 a 80 letras. Não repete matéria do edital nem outra extra, sem contar acento e maiúscula. Assunto: até 200 letras; linha vazia ou repetida é ignorada, e a tela diz quantas entraram. Até 20 extras por concurso e 300 assuntos por matéria. ◆

**Excluir matéria.** Só extra. A janela mostra o que sai e o que fica antes de confirmar.

1. Saem os blocos pendentes, os reforços abertos e as revisões marcadas dela.
2. Se não houver nada registrado, ela é apagada com os assuntos.
3. Se houver estudo, erro, card ou Bizu, ela só sai das listas e do plano: o que foi feito continua no Histórico, nos Painéis, no caderno e em Materiais, com o nome. Os cards dela saem da fila da Arena. Acrescentar uma matéria com o mesmo nome traz tudo de volta. ◆
4. O tempo que sobra no cronograma fica livre, e a tela oferece **Refazer cronograma**. No Ciclo, as sessões dela saem da volta. ◆
5. Se for a única do planejamento em uso, não exclui e diz por quê. ◆

**Excluir assunto.** Assunto com estudo, erro, card ou Bizu não é excluído, e a tela diz o motivo; dá para renomear.

**Edital novo que passa a ter a matéria:** as duas ficam, e a pessoa exclui a extra quando quiser. O app não junta sozinho. ◆

## 7. Exemplos que viram teste

Os EX-161 a EX-173 já são da Comunidade. Os quatro primeiros partem do EX-11 (15 blocos; Informática 0,30 nível 2, Contabilidade 0,20 nível 1, Português 0,15 nível 3, Direito 0,35 nível 3).

- **EX-174** Mais Administração Pública (nível 1) e Direito Tributário (nível 3), com 20% → Informática 4, Contabilidade 3, Português 1, Direito 4, Administração Pública 2, Direito Tributário 1: as extras ficam com 3 de 15.
- **EX-175** Só Administração Pública de extra, com 20% → 4, 3, 1, 4 e 3: continuam 3 de 15, e as do edital não mudam.
- **EX-176** Nenhuma extra marcada → 5, 4, 2 e 4, como no EX-11.
- **EX-177** Só as duas extras marcadas, 10 blocos → 6 e 4; a fatia não entra na conta.
- **EX-178** Extra com 3 assuntos digitados: fechar e abrir o app mantém os 3. Um assunto do edital que saiu dele continua sendo retirado.
- **EX-179** Na PF, "informatica" é recusada: "Informática já está no edital".
- **EX-180** Excluir extra sem registro: some com os assuntos. Com 2h estudadas: as 2h continuam no Histórico, e acrescentar o mesmo nome a traz de volta.
- **EX-181** Na PF, uma extra com 5 assuntos e baterias: a prontidão continua sobre 195 tópicos, e a nota projetada não muda.
- **EX-182** Bateria fraca numa extra: reforço pela régua normal, sem subir por peso alto.
- **EX-183** Colar 5 linhas, uma vazia e uma repetida: entram 3.
- **EX-184** 32 blocos com 20%: as extras ficam com 6, sejam duas ou três.

## 8. O que muda por dentro

- `core-engine`: a divisão com a fatia, com teste primeiro. Cronograma, Ciclo e prévia usam a mesma função.
- `database`: marca de extra e de excluída na matéria, e a fatia no planejamento, por migração gerada. Hoje a matéria exige um bloco do edital; a saída sugerida é um bloco reservado com 0 itens, que não aparece nas telas. ◆
- **A carga do edital apaga, a cada abertura, os assuntos que não são dele.** Ela precisa ignorar os das extras, e também ao publicar ou retirar um dossiê.
- A lista de matérias que as telas recebem passa a dizer quais são extras. O placar do simulado, o começo do app e os blocos do Edital filtram; as outras telas usam todas.
- `servicos`: canais novos para acrescentar, renomear e excluir matéria e assuntos.
- Nuvem: tudo vai dentro do banco do concurso, sem documento novo nem regra nova do Firestore. Aparelho com o app antigo já pede para recarregar (6.28).
- Windows: `window.pf.recursos` esconde.
- Ajuda e `apps/web/novidades.json`.

**Por conta de quem programa:** nomes internos, divisão em arquivos e formato do catálogo.

## 9. Limites que ficam

- As extras são do concurso aberto. Quem usa dois concursos no app acrescenta em cada um.
- O app não calcula nota nem chance de aprovação no segundo concurso. Isso vem com a entrega de subir edital.
- Assunto digitado não tem incidência até a pessoa ajustar: conta como média.

## 10. Pronto quando

1. EX-174 a EX-184 passando, e os exemplos anteriores sem mudança.
2. Fumaça da web: acrescentar do catálogo e digitada, com e sem assuntos; criar um planejamento em cada modo; registrar estudo; excluir com e sem histórico; reabrir o app.
3. As telas novas na fumaça do toque, em celular e tablet.
4. Catálogo revisado pelo usuário.

| Etapa | Modelo | Esforço |
|---|---|---|
| Plano, regras e banco | Opus | alto |
| Catálogo e telas | Sonnet | alto |
| Fumaças, Ajuda e novidades | Haiku | médio |
| Revisão final | Opus | alto |

## 11. As próximas entregas

Cada uma terá desenho e prévia próprios.

1. **Teste de leitura:** a IA lê os quatro editais já revisados, e o resultado é comparado com o que está no app.
2. **Subir edital, com a IA fora do app:** cria um concurso só da pessoa ou traz matérias dele como extras.
3. **IA dentro do app.**

## Anexo: catálogo proposto

Com * as que têm assuntos em algum edital do app. As específicas de um órgão levam o nome dele.

- **Básicas:** Língua Portuguesa*, Redação Oficial, Redação Discursiva, Raciocínio Lógico*, Matemática, Matemática Financeira, Estatística*, Informática*, Inglês*, Espanhol, Língua Estrangeira (PRF)*, Atualidades, Ética e Cidadania*, História do Brasil, Geografia do Brasil, Geopolítica*, Física*.
- **Direito:** Constitucional*, Administrativo*, Penal*, Processual Penal*, Civil*, Processual Civil, Tributário, Financeiro, do Trabalho, Processual do Trabalho, Previdenciário, Eleitoral, Empresarial, Ambiental, do Consumidor, Internacional, Penal Militar*, Processual Penal Militar*, Direitos Humanos*, Estatuto da Criança e do Adolescente*.
- **Segurança pública:** Legislação Especial*, Legislação Penal Extravagante*, Legislação de Trânsito*, Ciências Forenses*, Criminologia, Medicina Legal, Execução Penal, Legislação Estadual e Institucional (PC-PR)*, Legislação Institucional (PM-PR)*.
- **Gestão e controle:** Administração Geral, Administração Pública, Administração Financeira e Orçamentária (AFO), Gestão de Pessoas, Gestão de Projetos, Administração de Materiais, Arquivologia, Licitações e Contratos, Políticas Públicas, Controle Externo, Auditoria, Economia.
- **Contabilidade:** Contabilidade Geral*, Contabilidade Pública, Contabilidade de Custos, Análise das Demonstrações Contábeis.
- **Tecnologia:** Banco de Dados, Redes de Computadores, Segurança da Informação, Engenharia de Software, Ciência de Dados, Governança de TI.
- **Saúde e educação:** Saúde Pública e SUS, Conhecimentos Pedagógicos, Legislação Educacional.

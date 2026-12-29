# Situação do assunto e edição dos assuntos da matéria

Desenho de 2026-12-29 (etapa 3 dos nove pedidos: itens 6 e 8). Só na web. Tamanho: **média**. Prévia: `docs/design/previas/assuntos-do-edital/index.html`. Vira a seção 6.40 do SPEC e a web 1.17.0.

## Para quê

A pessoa manda no próprio edital: diz o que já estudou (inclusive fora do app), acrescenta o que o professor cobra e não está escrito, e tira o que não quer estudar. O Mentor passa a respeitar isso.

## Como é hoje

- Cada assunto mostra três marcas medidas pelo app: Estudo (40%), Bateria (40%) e Revisão (20%) (SPEC 6.10). Não há como dizer "já estudei".
- Só matéria extra aceita acrescentar, renomear e excluir assunto (6.33). Matéria do edital, não.
- O edital é recarregado a cada abertura: assunto que não está no arquivo e não tem registro é apagado, e o que está no arquivo volta. Por isso acrescentar e excluir precisam ficar gravados à parte.

## Abordagens

| | O que é | Ganha | Perde |
|---|---|---|---|
| **A. Automática com ajuste (recomendada)** | O app calcula a situação pelo que foi registrado; a pessoa pode marcar outra | Ninguém marca à mão o que o app já sabe; mesmo jeito da Incidência | Uma regra a mais para explicar |
| B. Só manual | Todo assunto começa "Não iniciado" e a pessoa marca | Simples | Contradiz as marcas: estudado e "Não iniciado" |
| C. Só rótulo | Manual, sem efeito no Mentor nem na % | Mais barata | Marcar "Finalizado" não poupa nenhum bloco de teoria |

## Situação do assunto

Três valores, sobre o **estudo do conteúdo**. Bateria e Revisão continuam medidas à parte.

**Automática:**
- **Finalizado:** há Teoria ou Mapeamento concluído (a marca "Estudo" de hoje).
- **Iniciado:** não finalizado, mas há algum registro no assunto (tempo, questões, bloco começado).
- **Não iniciado:** nada registrado.

**Marcada pela pessoa:** vale a marca, até ela estudar o assunto de novo. O que vem **depois** da marca conta: marcado "Iniciado" e depois concluída a teoria, vira "Finalizado". Escolher o mesmo valor que o automático limpa a marca.

**Efeito da situação:**

| Situação | Marca "Estudo" (40%) | Fila do Mentor |
|---|---|---|
| Finalizado | feita | não recebe mais Teoria, Mapeamento nem Lei seca; Questões e Revisão continuam |
| Iniciado ou Não iniciado | pendente | recebe teoria como hoje (marcar "Não iniciado" num já estudado = estudar de novo) |

- Bloco do Mentor já programado, sem nada feito, e que virou desnecessário: fica no dia, como estudo da matéria, sem o assunto. Bloco que a pessoa mesma pôs não muda.
- Para o Mentor, "Finalizado" marcado à mão vale como teoria concluída no dia da marca: questões já, e revisão a partir de 7 dias depois. Marcar não cria revisão com data; quem quiser usa "Marcar revisão".
- Só com "Finalizado" o assunto fica em 40%: a marca não basta para contar na prontidão (80%).
- Exemplos (testes antes do código): sem registro → Não iniciado; só questões → Iniciado; teoria concluída → Finalizado; marcado Finalizado sem registro → 40% e fora da fila de teoria; marcado Não iniciado após teoria → 0% de Estudo e volta à fila; marcado Iniciado e teoria concluída depois → Finalizado.

## Acrescentar e excluir assuntos

**Acrescentar** (matéria do edital): "Adicionar assuntos", um por linha, igual às extras, com os mesmos limites de tamanho e quantidade. Aparece com "Acrescentado por você", conta na % e entra na fila como qualquer outro.

**Excluir:** lixeira em cada linha, sem janela de confirmação, porque dá para desfazer.
- Assunto do edital, ou seu com registro: sai da tela, da %, do Mentor e das listas de escolha. Fica em **"Excluídos (n)"** no pé da matéria, com **Restaurar**. Histórico, erros, Bizu e cards continuam.
- Assunto seu sem registro: apagado de vez, sem passar por "Excluídos".
- Blocos pendentes dele: ficam como estudo da matéria, sem o assunto; revisões marcadas dele saem.
- Matéria com todos os assuntos excluídos é estudada inteira, como extra sem assunto.

**Consequência:** excluir assunto aumenta a % do edital e a prontidão, porque o total diminui. A tela avisa isso junto de "Excluídos".

## Telas

Só a tela **Edital** muda (edital e matérias extras). Ver a prévia.
- No alto, uma faixa mostra quanto do edital está Finalizado, Iniciado e Não iniciado. Embaixo dela, o filtro com as contagens: Todos, Não iniciados, Iniciados, Finalizados e Mais cobrados ("Não vistos" sai).
- A matéria mostra "4 de 25 finalizados" ao lado do nome.
- Os assuntos ficam em colunas com título: Assunto, Situação, Incidência e Feito, mais Bizu e lixeira. Situação é um seletor de três botões, igual ao da Incidência. Estudo, Bateria e Revisão descem para baixo do nome.
- Assunto marcado à mão diz "Você marcou · pelo app: iniciado".
- No celular, cada assunto vira um bloco: nome e %, situação na largura toda, depois incidência, Bizu e lixeira, com alvos de 44 px.
- Nas extras entram as mesmas colunas. Renomear e Excluir viram ícones, para alinhar com o edital; as regras delas não mudam (assunto com estudo não é excluído).

## Fora desta etapa

Renomear assunto de matéria do edital; marcar vários de uma vez; situação no cronograma ou no cronômetro; qualquer mudança no app do Windows.

## Com quem implementa

- Colunas novas em `topics` (marca, instante da marca, acrescentado pela pessoa, excluído em), que o recarregar do edital preserva; migração 0023.
- Pré-requisito excluído não trava o assunto seguinte.
- No concurso criado a partir de um edital seu, vale o mesmo; "Corrigir edital" continua como é e não mostra o que foi acrescentado pela tela Edital.

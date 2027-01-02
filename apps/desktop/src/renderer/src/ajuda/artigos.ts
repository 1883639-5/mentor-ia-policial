// Conteúdo da tela Ajuda (plano em docs/plano-blocos-ajuda.md). Escrito para qualquer pessoa que estude para um concurso
// policial: sem dados pessoais; o que muda com o concurso vem do perfil; os números vêm das regras da SPEC (Seção 6).
// Markdown enxuto: títulos (##), listas, **negrito** e "> " para um destaque.
import type { Perfil } from '@pf/database'
import type { Recursos } from '../../../shared/canais'
import { CAMINHOS, DESINSTALAR, NOME_DO_APP, bancaDoCertoOuErrado, nomeDaCalculadora } from '../textos'

export type GrupoAjuda = 'Começando' | 'Planejar' | 'Estudar e registrar' | 'Acompanhar' | 'Sistema'

/** `requer`: o recurso do app (window.pf.recursos) sem o qual o artigo não faz sentido; sem ele, some da lista e da busca. */
export type ArtigoAjuda = { id: string; grupo: GrupoAjuda; titulo: string; texto: string; veja?: string[]; requer?: 'materiais' | 'pastas' | 'abrirArquivo' | 'atualizacao' | 'conta' | 'administracao' | 'agenda' | 'extras' | 'outroConcurso' | 'baralhoAnki' }

export const GRUPOS_AJUDA: GrupoAjuda[] = ['Começando', 'Planejar', 'Estudar e registrar', 'Acompanhar', 'Sistema']

/** Alguns textos mudam sem pastas ou sem Materiais (web); quem some por inteiro usa `requer`. */
export function artigosDaAjuda(perfil: Perfil, recursos: Pick<Recursos, 'pastas' | 'materiais' | 'importarDossie' | 'assuntos' | 'detalhesCronograma' | 'mural' | 'bizuCheia'>): ArtigoAjuda[] {
  const { pastas, materiais, importarDossie, assuntos, detalhesCronograma, mural, bizuCheia } = recursos
  const concurso = `**${perfil.instituicao} · ${perfil.cargo}**${perfil.banca ? ` (banca ${perfil.banca})` : ''}`
  const calculadora = nomeDaCalculadora(perfil).replace('Calculadora', 'calculadora')
  const bancaCE = bancaDoCertoOuErrado(perfil)
  const naBanca = bancaCE ? `No ${bancaCE}` : 'Com a nota líquida'
  const daConta = bancaCE ? `do ${bancaCE}` : 'da nota líquida'
  // SPEC 6.21: o formato padrão das questões vem do perfil
  const formatoPadrao = perfil.formato === 'me' ? 'Múltipla escolha' : 'Certo ou Errado'
  return [
  // ───────────── Começando ─────────────
  {
    id: 'o-que-e',
    grupo: 'Começando',
    titulo: `O que é o ${NOME_DO_APP}`,
    texto: `O ${NOME_DO_APP} é um mentor de estudos para concursos policiais. O perfil aberto é ${concurso}. Ele monta o seu plano, acompanha o que você estuda e cobra o combinado, sem depender de internet nem de IA.

## O que ele faz por você
- Monta o **cronograma de estudo** (de 7 a 30 dias) a partir do edital, do seu nível em cada matéria e das horas que você tem.
- Registra **baterias de questões** e **simulados** com a nota líquida ${daConta} (cada erro anula um acerto).
- Cria **reforços com prazo** quando o desempenho fica abaixo da régua.
- Percebe o **falso domínio**: quando você acha que sabe uma matéria, mas as questões mostram o contrário.
- Revisa o conteúdo com **flashcards** na Arena.
- A cada cronograma que termina, faz uma **avaliação** com orientações, compromissos e, se for o caso, uma bronca.

## Como pensar no sistema
Você só precisa fazer duas coisas: **estudar o que está no plano** e **registrar o que fez**. O resto (prioridades, reforços, níveis, avaliação) o Mentor calcula a partir dos seus registros. Quanto mais fiel o registro, melhor o conselho.

> Todas as regras são fixas e explicadas nesta Ajuda. Nenhum número é inventado: se o Mentor diz que você precisa de mais questões, é porque os seus registros mostram isso.`,
    veja: ['primeiro-uso', 'um-dia']
  },
  {
    id: 'primeiro-uso',
    grupo: 'Começando',
    titulo: 'Primeiro uso',
    texto: `Na primeira abertura, você escolhe o **concurso** e depois o app pede ${pastas ? 'quatro' : 'três'} coisas. Todas elas podem ser mudadas em Configurações, e o concurso se troca na barra do topo.

## 1. Seu nível em cada matéria
De 1 a 4:
- **1 · Nunca vi** a matéria.
- **2 · Teoria incompleta**: já estudei uma parte.
- **3 · Sem confiança**: vi tudo, mas erro muito.
- **4 · Aparar arestas**: domino, falta lapidar.

O nível muda o peso da matéria no plano: quanto mais baixo, mais tempo ela recebe. Ele também decide o tipo de estudo: nível 1 e 2 começam pela **Teoria**; nível 3 e 4 vão direto ao **Mapeamento** (revisar o conteúdo já visto).

## 2. Tempo disponível por dia
Minutos de domingo a sábado. A soma é o seu tempo semanal. Desse tempo, 15 minutos por dia ficam reservados para a Arena de flashcards. Você pode mudar ou tirar essa reserva no passo **Tempo** do novo planejamento ou em Configurações.

${pastas ? `## 3. Pastas
A pasta dos seus materiais (PDFs e documentos), para a busca, e a pasta de backup.

## 4` : '## 3'}. Régua
O aproveitamento mínimo que você aceita nas questões. O padrão é **60%**. Abaixo dela, o Mentor cria um reforço.`,
    veja: ['cronograma-ou-ciclo', 'configuracoes']
  },
  {
    id: 'um-dia',
    grupo: 'Começando',
    titulo: 'Um dia de estudo, do início ao fim',
    texto: `## 1. Abra o Briefing
O Briefing é a tela inicial. Ele mostra até 3 blocos de hoje, os flashcards que vencem e os reforços que expiram em menos de 48 h.

## 2. Clique em Iniciar missão
O cronômetro abre no primeiro bloco do dia. Estude até o fim do tempo ou pare quando terminar o conteúdo.

## 3. Registre
- Bloco de **teoria, mapeamento, lei seca ou revisão**: registre o tempo e diga se terminou o conteúdo ou parou no meio.
- Bloco de **questões**: lance a bateria (certas, erradas, em branco e a causa de cada erro). O card é concluído junto.

## 4. Faça a Arena
Os flashcards do dia levam de 10 a 15 minutos.

## 5. Siga para o próximo bloco
Repita até o fim do tempo do dia. O que ficar para trás o Mentor reorganiza: se o cronograma apertar, ele entra no Modo Atraso e diz o que é indispensável.

> Estudou fora do app? Use **Registrar só o tempo** ou lance a bateria depois, com a data em que você estudou.`,
    veja: ['briefing', 'bateria', 'registrar-tempo']
  },

  // ───────────── Planejar ─────────────
  {
    id: 'cronograma-ou-ciclo',
    grupo: 'Planejar',
    titulo: 'Cronograma ou Ciclo',
    texto: `Em **Cronograma › Novo planejamento** você escolhe como o Mentor organiza o estudo.
${detalhesCronograma ? `
## Qual estou usando?
No alto do **Cronograma**, **Detalhes do cronograma** mostra o modelo em uso, as matérias, a proporção de cada uma, quanto você já estudou e como o cronograma foi montado. A janela só informa: nada muda por ela.
` : ''}
## Por dia
Cada bloco tem **dia marcado**, e o cronograma dura de **7 a 30 dias**, que você escolhe no passo **Período**. Ao terminar, o Coruja avalia o que fechou e o próximo começa com a mesma duração. Você pode arrastar os cards para outro dia, respeitando a trava didática. É bom para quem tem rotina fixa.

## Ciclo
Não há datas: há uma **sequência de sessões** que você segue na ordem. Uma volta do ciclo equivale a mais ou menos uma semana do seu tempo. Faltou um dia? Nada atrasa: você continua de onde parou. É bom para quem tem horários que mudam.

No Ciclo, cada matéria recebe na volta um tempo proporcional à prioridade dela, arredondado em meias horas (mínimo de 30 min). Você pode mudar o tempo de cada matéria no Resumo e em **Ajustar ciclo**; o que já foi estudado na volta é descontado.

## Os passos do assistente
1. **Modo**: Por dia ou Ciclo.
2. **Matérias**: quais entram agora. O Mentor sugere as de maior prioridade; as outras ficam em espera, sem perder histórico.
3. **Conteúdo**: o Mentor escolhe o assunto ou você estuda livre.
4. **Período**: quantos dias dura o cronograma, de 7 a 30 (atalhos de 7, 15, 20 e 30), e quando ele termina.
5. **Tempo**: quanto você tem em cada dia, ou em que horas estuda, e se um tempo fica reservado para a Arena. Sem reserva, 4 horas são 4 horas de matérias. Só muda quando você cria o planejamento.
6. **Blocos**: a duração de cada bloco e o máximo de matérias por dia.
7. **Resumo**: quanto cada matéria recebe, em % e em tempo (ou blocos), antes de criar. Você pode mudar.

## Mudar quanto cada matéria recebe
Escolha em **Editar em** como prefere ajustar: **%**, **Sessões** ou **Horas** no Ciclo; **%** ou **Blocos** no modo Por dia. Digite o valor ou use **−** e **+**.

- Em **%** (e sempre no modo Por dia), o total não muda: o que uma matéria ganha sai das outras, e as que você já ajustou ficam como estão enquanto der.
- Em **Sessões** ou **Horas**, no Ciclo, só a matéria mexida muda, e a volta cresce ou encolhe junto.
- O tempo anda em meias horas e o modo Por dia em blocos inteiros. Se o valor digitado não couber, o app mostra no que ele virou.
- **Recalcular** desfaz os ajustes.

No modo Por dia, uma matéria vai até 2 blocos por dia, e o ajuste continua valendo, na mesma proporção, para os próximos cronogramas, até você criar outro planejamento. Um reforço com prazo pode tirar um bloco do que foi mostrado. Se os limites do dia não deixarem encaixar tudo, o Resumo diz quantos blocos não cabem, e de quais matérias.

> Criar um planejamento novo tira os cards pendentes do plano anterior, também os que você pôs. O que você já registrou, os reforços e as continuações ficam.`,
    veja: ['como-monta', 'blocos', 'mentor-ou-livre', 'calendario']
  },
  {
    id: 'calendario',
    grupo: 'Planejar',
    titulo: 'O calendário do cronograma',
    texto: `Em **Cronograma** você vê tudo o que está programado em três visões: **Mês**, **Semana** (de domingo a sábado) e **Dia**. Os botões **Anterior**, **Hoje** e **Próximo** andam pelo calendário, e **Prioridades** mostra a mesma lista por urgência. O app lembra a visão que você usou por último.
${mural ? `
## Mural
A visão **Mural** mostra os mesmos blocos em três colunas: **A fazer**, **Fazendo** e **Feito**. O que muda nele muda no calendário, e o contrário.

- **Começar** liga o cronômetro naquele bloco, de qualquer dia, sem sair do Mural. No computador, arraste o card; no tablet, segure o dedo nele e arraste.
- Em bloco de **questões**, anote **Certas**, **Erradas** e **Branco** no próprio card enquanto o tempo corre.
- **Concluir** grava o tempo. Se faltar tempo, o app pergunta se você terminou o conteúdo ou quer continuar depois.
- Em **A fazer**, escolha mostrar **Hoje**, **7 dias** ou **Tudo**. No celular, as colunas viram abas, e os botões fazem tudo.
- Levar um card de volta para **A fazer** apaga o registro, depois de confirmar. Com bateria, exclua antes no Histórico.
` : ''}
## Cores
Cada tipo de estudo tem a sua cor, sempre com o nome ao lado: Teoria, Questões, Mapeamento, Lei Seca, Revisão, Teste, Estudo livre e Aprofundamento. O **vermelho é só do Reforço**. A legenda fica acima do calendário.

## O passado fica
Os dias que já passaram aparecem esmaecidos, com ✓ no que foi feito. Clique num dia passado para ver o que você estudou nele, inclusive o que lançou à mão, o cronômetro avulso, baterias e simulados fora do programado. O que estava programado e não foi feito aparece como **não cumprido** (borda tracejada), e ainda dá para remarcar um card pendente para hoje ou para um dia à frente.

## Mover cards
Arraste um card para outro dia, de hoje até o fim do cronograma, ou use o campo de data **Mover para** no painel do bloco. A trava didática avisa em qualquer dia do período. Num mesmo dia, as matérias ficam em sequência: o card solto num dia que já tem a matéria entra logo depois dos blocos dela.

## Horários fixos
Se você escolheu **Horários fixos** (no novo planejamento ou em Configurações), cada bloco tem começo e fim. A **Semana** mostra a hora de cada um, o **Dia** vira uma linha do tempo, com os intervalos livres e a marca de agora, e no **Mês** a hora aparece ao passar o ponteiro sobre o bloco. Para mudar a ordem do dia, abra um bloco e use **Trocar de horário**: os dois trocam de lugar.

## Revisões marcadas
Ao salvar uma bateria, lançar um estudo ou registrar um bloco (o cronômetro pergunta depois de gravar), dá para marcar revisões de 24h, 7, 21 e 60 dias, ou num dia que você escolher. Elas aparecem no calendário e no quadro **Revisões de hoje**, e somam por cima do tempo do dia: não tiram bloco nem mudam com um cronograma novo. A que você não fizer passa para hoje, marcada como **atrasada**, até ser feita, movida ou excluída.

## Duração
O botão **Duração** muda o tamanho do próximo cronograma (7 a 30 dias) ou **encerra o atual e começa outro** na hora. O encerrado só é avaliado pelo Coruja se durou 7 dias ou mais. Depois do último dia, o calendário mostra "o próximo é montado em" e a data.`,
    veja: ['cronograma-ou-ciclo', 'como-monta', 'avaliacao']
  },
  {
    id: 'editar-cronograma',
    grupo: 'Planejar',
    titulo: 'Mudar o cronograma do seu jeito',
    texto: `O cronograma é seu, mesmo quando foi o Mentor que montou. Vale no modo Por dia e no Ciclo, para o que ainda não foi feito.

## Trocar a matéria
Abra o bloco e use **Editar**: a matéria, o tipo, o tópico e a duração mudam ali. Se o bloco já tem tempo registrado, desfaça o registro antes de trocar a matéria.

## Adicionar um estudo
**Adicionar estudo**, no alto do Cronograma, põe um bloco no dia que você escolher ou na bandeja. No Ciclo, você escolhe a posição na volta. Todas as matérias aparecem, também as que estão em espera.

## Ver a volta em pizza, no Ciclo
No alto do Cronograma, troque **Cartões** por **Pizza**. Cada fatia é uma sessão da volta, na ordem, com o tamanho do tempo dela e a cor da matéria. O anel de fora marca as feitas, e a fatia com contorno é a próxima. Passe o mouse, toque ou use o Tab para ver cada sessão.

## Editar a volta, no Ciclo
**Editar volta** mostra as sessões que faltam, na ordem. Arraste ou use as setas, troque a matéria e os minutos, exclua e adicione. Nada muda antes de **Salvar**.

- **Usar esta ordem nas próximas voltas** repete as matérias, a ordem e os tempos. No conteúdo Mentor, ele continua escolhendo os assuntos.
- **Voltar à ordem do Mentor** vale a partir da volta seguinte.
- **Ajustar ciclo** refaz a ordem que você guardou, e avisa antes.
- No painel de uma sessão, **Antes** e **Depois** mudam só ela de lugar.

## O selo Seu
O bloco que você adicionou, ou em que trocou a matéria, leva o selo **Seu**. **Refazer cronograma** não tira esses blocos: o Mentor preenche só o tempo que sobra. **Novo planejamento** tira.`,
    veja: ['calendario', 'cronograma-ou-ciclo', 'baixa']
  },
  {
    id: 'como-monta',
    grupo: 'Planejar',
    titulo: 'Como o Mentor monta o cronograma',
    texto: `Quando um cronograma começa (ou quando você pede **Refazer cronograma**), o Mentor calcula os dias sozinho, sem IA, seguindo sempre a mesma ordem. Ele trabalha em **trechos de 7 dias**: cada trecho já enxerga o que os anteriores programaram. Só muda o que é de hoje em diante; o que ficou para trás em dia passado continua no calendário como **não cumprido**.

## 1. Tempo de cada dia
A disponibilidade do dia, menos o tempo reservado para a Arena, se você reserva.

## 2. Reforços primeiro
Reforços com prazo entram antes de vencer, do mais urgente ao mais folgado.

## 3. Blocos
O resto do dia vira blocos do tamanho escolhido no planejamento. Se sobrar 30 minutos ou mais, a sobra vira um bloco menor.

## 4. Quanto cada matéria recebe
A prioridade da matéria é o **peso dela na prova** (a fração das questões) vezes o **fator do seu nível**: 1,5 no nível 1; 1,25 no nível 2; 1,0 no nível 3; 0,6 no nível 4. Os blocos são divididos nessa proporção. Quanto mais cobrada e mais fraca a matéria, mais blocos.

## 5. O que estudar em cada bloco
Na ordem de prioridade:
1. tópico com reforço vencido (infração): **questões** dele;
2. no máximo uma **revisão** por matéria em cada trecho de 7 dias, de um tópico estudado há 7 dias ou mais;
3. tópico já estudado e ainda sem bateria: **questões**;
4. o próximo tópico **liberado** (com os pré-requisitos já vistos): teoria, mapeamento ou lei seca, conforme o seu nível;
5. a partir da 3ª semana, o último bloco da matéria com mais blocos vira um **Teste** (bateria mista de 30 itens ou mais).

## 6. Distribuir nos dias
Intercalando as matérias, com no máximo 2 blocos da mesma matéria por dia e respeitando o seu limite de matérias por dia. O pré-requisito vem antes do tópico que depende dele. O que não couber fica na **bandeja**.

> Por que teoria e depois questões? A teoria sozinha dá a sensação de que você sabe. As questões mostram o que ficou, e a bateria registrada alimenta os reforços e a avaliação.`,
    veja: ['blocos', 'teoria-questoes', 'reforcos']
  },
  {
    id: 'blocos',
    grupo: 'Planejar',
    titulo: 'Blocos e limite de matérias por dia',
    texto: `No passo **Blocos** do novo planejamento você define duas coisas.

## Duração do bloco
Escolha um dos atalhos (de 1h a 3h) ou digite **outra duração**, de 30 min a 24h, de 5 em 5 minutos. Um bloco é sempre **uma matéria só**. Se ele for maior que o seu dia, ocupa o dia inteiro.
- Bloco de **até 1h**: um card só (teoria **ou** questões).
- Bloco **acima de 1h**: a teoria e as questões do **mesmo tópico**, na proporção de 2/3 e 1/3. Um bloco de 2h tem 1h20 de teoria e 40 min de questões.

Se o tempo do dia não fecha em blocos inteiros, a sobra de 30 min ou mais vira um último bloco menor. Exemplo: 3h30 livres com blocos de 2h viram um bloco de 2h e outro de 1h30.

## Com horários fixos
No passo **Tempo** do novo planejamento, ou em Configurações, você pode dizer **em que horas** estuda em cada dia, em até 4 faixas. O tempo do dia passa a ser a soma das faixas, e cada bloco cabe inteiro numa delas: a conta da sobra vale para cada faixa. A hora sai das faixas e da ordem dos blocos, então mover um bloco ou mudar uma faixa acerta as horas sozinho. O bloco que não couber fica no dia, marcado como **sem horário**. No **Ciclo** não há hora marcada.

## Máximo de matérias por dia
De 1 a 5, ou sem limite. O padrão é 3. Estudar muitas matérias no mesmo dia espalha a atenção; com o limite, cada dia fica mais focado. Reforços não contam no limite.

## E se eu quiser 5 horas de uma matéria no dia?
Cada matéria tem no máximo **2 blocos por dia**. Com blocos de 2h30, isso dá 5h da mesma matéria. Para mais tempo, aumente o bloco.

## Teoria que acaba antes
Se você terminar a teoria antes do previsto e marcar **Terminei o conteúdo**, o tempo que sobrou passa para as questões do mesmo bloco.

> No calendário, os cards do mesmo bloco aparecem em seguida, um depois do outro, com a mesma matéria e as cores dos seus tipos.`,
    veja: ['cronograma-ou-ciclo', 'teoria-questoes']
  },
  {
    id: 'mentor-ou-livre',
    grupo: 'Planejar',
    titulo: 'O Mentor escolhe ou Livre',
    texto: `## O Mentor escolhe
Cada bloco já vem com o tópico, nesta ordem de prioridade:
1. **Mais cobrado**: a incidência do tópico nas provas (alta, média ou baixa), que vem do dossiê importado ou do seu ajuste. Tópico sem dado conta como média.
2. **Necessário**: ainda não visto vem antes do já visto.
3. **Introdutório**: se um tópico depende de outro, o pré-requisito entra logo antes.
4. **Reforço**: revisões e questões de tópicos já vistos, no último bloco da matéria na semana.

Reforços com prazo e tópicos em infração continuam na frente.

A incidência pode ser ajustada na tela **Edital**. O seu ajuste vale mais que o dossiê. Para limpar o ajuste, clique de novo na opção marcada.

## Livre
Os blocos têm só a matéria e o tempo. Você decide o assunto na hora e, ao registrar, informa o tipo (teoria, mapeamento, lei seca, questões ou revisão) e, se quiser, o tópico. Não há Teste da semana.`,
    veja: ['como-monta', 'edital']
  },
  {
    id: 'teoria-questoes',
    grupo: 'Planejar',
    titulo: 'Teoria, questões, revisão e teste',
    texto: `## Tipos de bloco
- **Teoria**: primeiro contato com o tópico (níveis 1 e 2).
- **Mapeamento**: revisar e esquematizar o que você já viu (níveis 3 e 4).
- **Lei Seca**: leitura da lei, no lugar da teoria, nos tópicos marcados como lei seca (a partir do nível 2).
- **Questões**: bateria de questões do tópico. Conta no placar.
- **Revisão**: retomar um tópico estudado há 7 dias ou mais. No máximo uma por matéria por semana; a seguinte só 30 dias depois.
- **Teste**: bateria mista da matéria (30 itens ou mais), a partir da 3ª semana de uso.
- **Estudo livre**: só no conteúdo Livre.

## Quando um tópico conta como visto
O progresso do tópico no edital soma:
- **40%** quando a teoria ou o mapeamento é concluído;
- **40%** quando há uma bateria válida (10 questões ou mais);
- **20%** quando há uma revisão concluída.

Marcar **Parei no meio** não conta o tópico como visto: nasce um card de continuação com o que faltou (se faltar 15 min ou mais).

## Trava didática
O Mentor nunca põe um tópico antes do pré-requisito dele. Se você arrastar a teoria de DRE para antes da de Escrituração, o app avisa e explica por quê, e você decide: **Colocar mesmo assim** ou **Escolher outro**.`,
    veja: ['como-monta', 'bateria']
  },
  {
    id: 'mentor',
    grupo: 'Acompanhar',
    titulo: 'Mentor, conquistas e desafios',
    texto: `## Os três níveis
- **Suindara (Fácil):** cobra pouco e não soma tempo à sua semana.
- **Coruja-gavião (Médio):** abre reforço sempre que o acerto fica abaixo da régua e soma até 1 hora por semana.
- **Corujão-orelhudo (Difícil):** exige mais, com prazos curtos, e soma até 2 horas por semana.

A troca é feita em Configurações, e você escolhe quando ela vale:
- **Agora:** o mentor novo assume na hora e reavalia as baterias do planejamento em andamento. Podem surgir reforços, e os que você não começou mudam de tamanho e de prazo. A janela mostra o que vai mudar antes de você confirmar.
- **Quando o planejamento atual terminar:** o próximo já começa com o mentor novo. Até lá, dá para desfazer.

O que você já estudou, a volta do ciclo e as matérias não mudam. Em Modo Atraso o mentor não soma nada.

## Conquistas
São oito insígnias com cinco níveis cada. Cada nível é uma divisa, e as divisas definem a sua graduação, de Novato a Guardião, com um símbolo para cada uma. As insígnias são medalhas: o metal vai do ferro ao ouro. Contam o estudo de todos os concursos.

## Desafios do Coruja
No domingo sai um desafio, sorteado entre os que atacam seus pontos fracos. Se o Coruja perceber uma queda (dias parado, acerto, horas ou blocos do plano), oferece um segundo na mesma semana. Você pode aceitar, trocar uma vez ou deixar passar. Recusar ou falhar não tira nada. Cumprido, rende um brevê, com uma a três estrelas pela dificuldade. O mesmo desafio só volta depois de 4 semanas.

Em Modo Atraso não sai desafio, fora a **Rota de volta**, para quem ficou parado.

## Lendários de 2027
Têm data marcada, a mesma meta em qualquer nível e não voltam. Não precisam ser aceitos: contam desde o primeiro dia da data, e vale o que for registrado até o último.

| Lendário | Datas | Meta |
|---|---|---|
| Alvorada | 10 a 23 de janeiro | 10 dias estudados e 20 horas |
| Plantão da folia | 6 a 10 de fevereiro | 5 dias seguidos e 10 horas |
| Tiradentes | 1 a 21 de abril | 21 horas e 210 questões |
| Campanha de inverno | 1 a 31 de julho | 1.000 questões |
| Sete de setembro | 1 a 7 de setembro | 7 dias seguidos com 1 hora ou mais |
| Última guarda | 20 a 31 de dezembro | 10 dias estudados e 1 simulado |`,
    veja: ['reforcos']
  },
  {
    id: 'reforcos',
    grupo: 'Planejar',
    titulo: 'Reforços e prazos',
    texto: `Um reforço é uma tarefa curta, com prazo, criada quando uma bateria de 10 questões ou mais fica abaixo da régua.

## Cada formato tem a sua régua
- **Certo ou Errado**: a régua é de aproveitamento líquido (certas − erradas, sobre o total). Padrão: 60%.
- **Múltipla escolha**: a régua é de acerto (certas sobre o total; o erro não desconta e o em branco conta no total). Padrão: 70%.

As duas ficam em Configurações e não se misturam: a bateria é comparada com a régua do formato dela.

## O nível depende da distância até a régua
| Distância | Nível | Duração | Prazo |
|---|---|---|---|
| até 15 pontos | Leve | 15 min | 96 h |
| de 15 a 30 pontos | Médio | 20 min | 72 h |
| mais de 30 pontos | Intenso | 30 min | 48 h |

Em matéria de peso alto (20% da prova ou mais), o reforço sobe um nível.

## O que fazer no reforço
- **Leve**: reler o Bizu do tópico e fazer 10 questões.
- **Médio**: reler o Bizu, mapear os erros da bateria e fazer 15 questões.
- **Intenso**: reler o trecho do material e fazer 20 questões.

## Prazo
- Faltando menos de 24 h, o reforço fica em vermelho.
- Venceu sem fazer: vira **infração**, e as questões daquele tópico entram como indispensáveis na próxima semana.
- Há no máximo um reforço aberto por tópico; uma bateria ruim nova mantém o nível mais alto e o prazo mais curto.

O reforço não se divide: se você fizer só parte, ele continua pendente com o que falta e o mesmo prazo.`,
    veja: ['falso-dominio', 'bateria']
  },
  {
    id: 'modo-atraso',
    grupo: 'Planejar',
    titulo: 'Modo Atraso e bandeja',
    texto: `## Modo Atraso
O Mentor compara o que falta da semana (de domingo a sábado) com o tempo que você ainda tem até sábado ou até o fim do cronograma. Se não couber, ele entra no **Modo Atraso** e classifica cada card:
- **Indispensável**: reforços, pré-requisitos de outros cards e infrações, e o que for mais importante até o seu tempo acabar;
- **Desejável**: o que caberia com 30% a mais de tempo;
- **Dispensável**: aprofundamentos e o resto. Ficam ocultos e voltam como candidatos na semana seguinte.

A importância de cada card é o peso da matéria vezes o fator do nível vezes o tipo (teoria e questões valem mais que revisão e teste). O modo desliga sozinho quando a semana volta a caber. Ele também **zera quando você troca de planejamento** ou encerra o cronograma e começa outro: a cobrança recomeça do zero, e o seu histórico fica como está.

## Bandeja
É onde ficam os cards que não couberam em nenhum dia e as continuações de "Parei no meio". Arraste um card da bandeja para um dia quando tiver tempo.

## Aprofundamento
Um card opcional para o tempo que sobra no dia: você escolhe a matéria.`,
    veja: ['como-monta']
  },

  // ───────────── Estudar e registrar ─────────────
  {
    id: 'briefing',
    grupo: 'Estudar e registrar',
    titulo: 'Briefing e Iniciar missão',
    texto: `O Briefing é a ordem do dia. Ele mostra só o essencial:
1. até **3 blocos** de hoje: reforços primeiro, depois os indispensáveis e o resto por importância;
2. quantos **flashcards** vencem hoje na Arena;
3. os **reforços** que expiram em menos de 48 h.

Também aparecem os avisos do Inspetor Coruja, a avaliação do cronograma quando fica pronta e o andamento dos compromissos.

Com **horários fixos**, o Briefing lista todos os blocos de hoje em ordem de hora e diz qual é o de agora ou a que horas começa o próximo. O bloco que passou da hora continua pendente, com "era às", e pode ser feito a qualquer momento do dia.

**Iniciar missão** (Enter) abre o cronômetro no primeiro bloco.

No Windows, o app avisa às 8h com o Briefing e quando um reforço entra nas últimas 24 h.`,
    veja: ['um-dia', 'cronometro']
  },
  {
    id: 'cronometro',
    grupo: 'Estudar e registrar',
    titulo: 'Cronômetro',
    texto: `O cronômetro de foco (Ctrl 2) mede o tempo de um bloco do cronograma ou de um estudo avulso.

- Ao terminar um bloco de teoria, mapeamento, lei seca ou revisão, registre o tempo e escolha **Terminei o conteúdo** ou **Parei no meio**.
- Em **Questões** e **Teste**, o fim do cronômetro abre o registro da bateria já preenchido com a matéria e o tempo. A caixa **Ao concluir, abrir o registro de bateria** pode ser marcada ou desmarcada à mão.
- Na versão web há três modos, escolhidos antes de iniciar: **Livre** (conta para cima, com um alvo que pode ficar vazio), **Regressivo** (desce e para no zero; depois dá para somar **+5 min** ou **+10 min**) e **Pomodoro** (estudo e descanso; o descanso começa sozinho, não conta como estudo, e o relógio espera você tocar em **Voltar ao estudo**). **Concluir bloco** grava um registro só, com o tempo de estudo.
- O relógio tem seis mostradores: **Círculo**, **Ponteiros**, **Digital**, **Placas**, **Animação** e **Bits**. Trocar não pausa nem zera, e a escolha fica neste aparelho.
- **Bits** mostra o brasão do seu concurso e o relógio feitos de pontos, com a matéria e as baterias. Em tela cheia, cada ponto da bateria é uma questão: cheio é certa, anel é errada e miúdo é em branco.
- **Animação** põe o relógio sobre uma cena em pixel art da força do seu concurso; o concurso que você criou tem a do quarto de estudos. Na pausa e no descanso do Pomodoro, a cena também para. Escolha a cena nos cartões abaixo do relógio e a luz no **Sol** ou na **Lua**. Em tela cheia, os botões somem sozinhos: mexa o mouse ou toque na tela para eles voltarem.
- **Tela cheia** (ou a tecla **F**) deixa só o relógio e um botão. Sai com Esc, com o × ou com o voltar do celular. O Espaço pausa e continua, mas não conclui. No Safari do iPhone, a barra do navegador continua à vista.
- **Som ao terminar** toca um sinal curto no fim de cada etapa. Com a aba escondida ele pode atrasar até um minuto, e com o celular bloqueado pode não tocar. A conta do tempo não muda.
- Se você for para outra tela, um cartão aparece no canto inferior direito com o modo, o tempo e **Voltar ao Foco**. No Foco ele não aparece, e pausado também não.

## Tipo de estudo
Escolha o que vai estudar: Questões, Teoria, Mapeamento, Lei Seca, Revisão, Teste, Estudo livre ou **Reforço**. O tipo vai junto com o tempo e aparece em **Painéis › Jornada**. Aberto a partir de um card, o cronômetro já vem com o tipo dele.

Com **Reforço**, escolha qual dos reforços abertos da matéria recebe o tempo. Ele só é concluído quando o tempo cobre o que faltava, e o prazo não muda.

## Teoria + questões
Na versão web, para quando você alterna teoria e questões no mesmo estudo. Escolha **Teoria + questões** no tipo e, a cada bateria, toque em **+ Bateria** para anotar certas, erradas e em branco. O relógio não para, e as baterias ficam guardadas neste aparelho. **Ver** mostra a lista, para editar ou remover. Com uma bateria anotada, o tipo fica travado.

Ao concluir, o registro já vem com o tempo e o placar somado. Confira quanto foi **em questões** (vem um terço do total) e salve: saem dois registros, um de Teoria e um de Questões, cada parte dá baixa no seu bloco, e as baterias viram uma só. Se não fez questões, use **Lançar só a teoria**.

Também dá para lançar assim pelo **lançamento manual**, pela tela de bateria (caixa **Teve teoria junto**) e pelo painel de um bloco (**Fiz teoria e questões**).

## Palavra do Coruja
Abaixo da sessão de hoje, o Coruja deixa uma frase de ânimo ou um versículo. É uma só o dia inteiro e muda no dia seguinte. Para ficar só com as frases, desligue os versículos em **Configurações › Aparência**.

Versículos: Bíblia Livre, © Diego Santos, Mario Sérgio e Marco Teles, 2018. Licença Creative Commons Atribuição 3.0 Brasil. http://sites.google.com/site/biblialivre/

## Terminei ou parei no meio?
- **Terminei o conteúdo**: o card é concluído com o tempo real, mesmo que menor que o previsto, e o tópico conta como visto. Num bloco de teoria e questões, o tempo que sobrou da teoria passa para as questões.
- **Parei no meio**: o card é concluído com o tempo real, mas o tópico não conta como visto. Se faltaram 15 min ou mais, nasce um card de continuação na bandeja.`,
    veja: ['bateria', 'registrar-tempo']
  },
  {
    id: 'caderno-erros',
    grupo: 'Estudar e registrar',
    titulo: 'Caderno de erros',
    texto: `O **Caderno de erros** (Ctrl E) guarda as questões que você errou, para rever antes da prova.

## O que anotar
- **Matéria** e **tópico do edital** (o tópico é opcional).
- **Por que errei**: não sabia, confundi, li errado, falta de tempo ou chute.
- **Enunciado**, ou um resumo dele, a **resposta certa** e uma **anotação** sua (as duas últimas são opcionais).

## Encontrar os erros
- Filtre por **matéria** e, depois de escolher a matéria, por **tópico**. Dá para filtrar também pelo motivo e trocar a ordem.
- Os contadores mostram quantos erros há de cada motivo com a matéria e o tópico escolhidos. Clique num contador para ver só aquele motivo.
- O lápis edita um erro; a lixeira exclui.

## PDF para rever fora do computador
O botão **Exportar PDF** gera o caderno de uma **matéria** inteira, separado por assunto, ou de **um assunto** só, com motivo, data, resposta certa e anotação. ${pastas ? 'O arquivo vai para *concurso › Caderno de erros*, dentro da pasta escolhida (do **Google Drive**, para abrir no celular). Exportar de novo troca a versão antiga; o PDF' : 'O navegador abre a impressão: em Destino, escolha **Salvar como PDF**. O arquivo'} não se atualiza sozinho.

Cada concurso tem o próprio caderno.${materiais ? ' Os Cadernos de Erros em .docx que você guarda na pasta de materiais continuam em **Materiais**, na aba **Cadernos .docx**.' : ''}`,
    veja: ['bateria', 'materiais']
  },
  {
    id: 'bateria',
    grupo: 'Estudar e registrar',
    titulo: `Bateria de questões e ${calculadora}`,
    texto: `Uma bateria é um conjunto de questões de uma matéria (e, se quiser, de um tópico) resolvidas de uma vez. Registre em **Registrar bateria** (Ctrl B).

## O que informar
- matéria e tópico;
- o **formato das questões**: Certo ou Errado ou Múltipla escolha. O padrão vem do concurso (aqui, ${formatoPadrao}); mude quando a bateria for de outra banca;
- **C** certas, **E** erradas e **B** em branco;
- se você revisou antes;
- quando viu o gabarito (após cada questão, ao final ou não consultou);
- a **causa de cada erro** (a soma das causas é igual ao número de erradas).

## A conta ${daConta}
- **Nota líquida** = certas − erradas. Cada erro anula um acerto.
- **Aproveitamento líquido (AL)** = nota líquida ÷ total de questões.
- **Taxa de acerto** = certas ÷ respondidas.
- **Agressividade** = respondidas ÷ total.

A calculadora classifica o seu jeito de responder:
- **Agressivo demais**: responde 80% ou mais e acerta menos de 65% do que responde. Os erros estão anulando os acertos.
- **Conservador demais**: responde menos de 70% e acerta 85% ou mais do que responde. Você está deixando pontos na mesa.
- **Equilibrado**: os outros casos.

> ${naBanca}, responder só compensa quando a sua chance de acerto passa de 50%.

## Na múltipla escolha
- **Acerto** = certas ÷ total. O erro não desconta, e o em branco conta no total.
- Não há calculadora de agressividade nem pergunta sobre o número de alternativas.
- O resultado aparece contra a **régua da múltipla escolha** (padrão 70%, em Configurações).

Bateria com 10 questões ou mais é **válida**: conta para o edital, os reforços e o falso domínio.`,
    veja: ['causas', 'reforcos', 'falso-dominio']
  },
  {
    id: 'causas',
    grupo: 'Estudar e registrar',
    titulo: 'As 6 causas de erro',
    texto: `Toda questão errada tem uma causa. Classificar o erro é o que permite ao Mentor dar o remédio certo.

| Causa | O que é | Remédio |
|---|---|---|
| Desconhecimento | Você nunca viu aquilo | Voltar à teoria do tópico antes da próxima bateria |
| Esquecimento | Já viu, mas não lembrou | Revisão espaçada e flashcards |
| Confusão conceitual | Misturou dois conceitos parecidos | Montar um quadro comparando os dois |
| Interpretação | Entendeu errado o que a questão pedia | Ler o enunciado duas vezes e reescrever o comando |
| Falta de atenção | Sabia, mas errou por descuido | Sublinhar o comando (CERTO, ERRADO, EXCETO) antes de marcar |
| Falta de tempo | Chutou ou correu | Treinar com tempo e deixar em branco o que não sabe |

Os painéis e a avaliação do cronograma mostram a causa que domina cada matéria.`,
    veja: ['bateria', 'paineis', 'avaliacao']
  },
  {
    id: 'baixa',
    grupo: 'Estudar e registrar',
    titulo: 'Quando o bloco se conclui sozinho',
    texto: `Ao gravar um estudo pelo cronômetro, pelo **Registrar estudo manual** ou por uma bateria, o app procura o bloco previsto da mesma matéria naquele dia e dá baixa nele. No Ciclo, vale a próxima sessão da matéria na volta.

- **O tempo cobriu o bloco:** ele fica concluído. Faltando até 5 minutos, também.
- **O tempo foi menor:** o bloco continua aberto e mostra quanto falta, como "30 de 60 min". O próximo estudo da matéria soma nele.
- **O tempo passou:** o resto vai para o próximo bloco da matéria no dia. A bateria abate um bloco só.
- **Nenhum bloco da matéria:** o estudo fica avulso, no Histórico.

O cronômetro aberto por um bloco dá baixa naquele bloco. Simulado e Arena não dão baixa, e o reforço só se conclui pelo caminho dele.

## Não era esse
O aviso depois de gravar diz qual bloco foi concluído. Se não era ele, use **Não era esse**: o bloco volta a aberto, e o estudo fica no Histórico com todos os minutos. O botão também está no painel do bloco.`,
    veja: ['cronometro', 'registrar-tempo', 'editar-cronograma']
  },
  {
    id: 'registrar-tempo',
    grupo: 'Estudar e registrar',
    titulo: 'Registrar só o tempo e estudo fora do app',
    texto: `- No card aberto do Cronograma, **Registrar estudo** grava minutos (atalhos de 15, 30, 45 e 60 ou o que falta) e, se foi em outro momento, a data de início.
- **Registrar só o tempo** serve para um bloco de questões em que você não quer lançar o placar.
- Estudou algo fora do plano? Use **Registrar estudo manual**, no Cronômetro ou no Histórico, e diga o tipo: Teoria, Mapeamento, Lei Seca, Revisão, Teste, Estudo livre ou Reforço (abate um reforço aberto da matéria). Questões entram pela bateria.
- Uma bateria pode ser lançada depois, com a data em que você a fez.

## Errou um registro?
- **Desfazer registro** no card apaga as sessões dele e o devolve a pendente.
- Excluir uma sessão no **Histórico**, ou mudar a duração dela, tira ou soma o tempo no card. Um reforço que deixa de estar coberto volta a ficar aberto; se o prazo já venceu, vira expirado, e o app avisa antes.
- Baterias se editam ou se excluem no **Histórico** (Ctrl 7).`,
    veja: ['anotacao', 'cronometro', 'edital']
  },
  {
    id: 'anotacao',
    grupo: 'Estudar e registrar',
    titulo: 'Páginas lidas e observação',
    texto: `Ao registrar um estudo você pode anotar **até onde leu** e uma **observação**. Os dois campos são opcionais.

- **Páginas lidas:** informe **De X a Y** (42 a 57 são 16 páginas) ou **Só a quantidade**. Não aparecem no tipo Questões.
- **Observação:** até 500 caracteres. Vale para todo estudo, inclusive a bateria.

## Onde preencher
- **Cronômetro:** na janela **Estudo gravado**, que abre ao concluir o bloco. Escreva e toque em **Salvar**.
- **Registrar estudo manual**, painel do bloco, revisão marcada e **bateria:** os campos ficam no próprio formulário.

## Da última vez
No painel do bloco e no registro manual, o app mostra a anotação anterior do mesmo tópico (sem tópico, a da matéria). **Continuar da 58** preenche o começo das páginas; o app nunca preenche sozinho.

## Onde ver e corrigir
No **Histórico**, cada registro mostra as páginas e a observação, e **Editar** muda os dois. O quadro **Tempo** soma as páginas do período, e **Exportar CSV** leva as colunas.

Quando um estudo é dividido entre dois blocos, a anotação fica só na primeira parte, para as páginas não contarem duas vezes.`,
    veja: ['registrar-tempo', 'cronometro', 'baixa']
  },
  {
    id: 'bizu',
    grupo: 'Estudar e registrar',
    titulo: 'Bizu e favoritas',
    texto: `O **Bizu** é o seu material de um tópico: o resumo, a pegadinha, a regra que você sempre esquece. Os reforços pedem para reler o Bizu, então vale escrever logo depois da teoria.

## Onde abrir
A **lâmpada** abre o Bizu no **Edital**, no menu **…** de um card do **Cronograma** e no painel do bloco. É um Bizu por tópico, o mesmo nos três lugares. Se o bloco não tiver tópico, o app pede um antes.

## Páginas
Cada Bizu tem quantas **páginas** você quiser, e cada uma cresce com o texto. Na lista à esquerda você cria, renomeia (duplo clique), arrasta, duplica e exclui.

## Formatação
Título e subtítulo, 4 fontes, tamanho de 12 a 32, negrito (Ctrl B), itálico (Ctrl I), sublinhado (Ctrl U), 4 cores, 5 marca-textos, listas e alinhamento (à esquerda, centralizado ou justificado). **Ctrl Z** desfaz na página aberta.

## Salvar
Não há botão: o texto **salva sozinho** enquanto você escreve, e o aviso **Salvo** aparece no alto. Se não der para salvar, o app mostra o motivo e mantém o texto na tela.

${bizuCheia ? `## Tela cheia e cronômetro
O botão **Tela cheia**, no alto da janela do Bizu, faz a folha cobrir o app; as páginas ficam recolhidas no botão **Página 1 de …**. **Sair da tela cheia**, Esc ou o voltar do aparelho volta à janela. A escolha é lembrada neste aparelho.

Com um bloco iniciado, o tempo do cronômetro aparece no alto do Bizu, com o botão de **pausar** e **retomar**, sem sair do texto.

` : ''}## Todos os Bizus num lugar
${materiais ? 'Em **Materiais › Bizus**' : 'No menu **Bizus** (Ctrl 6)'} ficam todos, do editado há menos tempo ao mais antigo, com filtro por matéria e assunto, busca no texto e o botão **Novo Bizu**.

## PDF para estudar fora do computador
O botão **Exportar PDF**, na janela do Bizu e em ${materiais ? '**Materiais › Bizus**' : '**Bizus**'}, gera o material com o cabeçalho (concurso, matéria, assunto e última edição). ${pastas
        ? `Você escolhe as páginas e a pasta. Se a pasta for do **Google Drive**, o PDF aparece no celular.

Ele vai para *concurso › Bizus › matéria*, dentro da pasta escolhida. Exportar de novo troca a versão antiga pela nova.`
        : `Você escolhe as páginas e o navegador abre a impressão: em Destino, escolha **Salvar como PDF**.`} O PDF **não se atualiza sozinho** quando você edita o Bizu.

## Favoritas
Marque um card com a **estrela** para guardá-lo em **Painéis › Favoritas**, com etiquetas. Use para montar a revisão de véspera.`,
    veja: ['reforcos', 'paineis']
  },
  {
    id: 'arena',
    grupo: 'Estudar e registrar',
    titulo: 'Arena de flashcards',
    texto: `A Arena (Ctrl 4) é a revisão diária de flashcards, de 10 a 15 minutos. O agendamento usa o algoritmo FSRS: cada card volta no momento em que você está para esquecê-lo, buscando 90% de lembrança, com intervalo máximo de 180 dias. Entram até 20 cards novos por dia.

## Dois tipos de card
- **Certo ou Errado**: uma afirmativa que você julga **Certo** ou **Errado**. Se errar, o app mostra a pegadinha e o fundamento e o card volta logo. Se acertar, você diz se foi com dúvida, com certeza ou fácil.
- **Pergunta e resposta**: você pensa, revela a resposta e diz como foi.

## De onde vêm os cards
- você cria;
- importação de CSV com duas colunas (pergunta e resposta);
- um erro do Caderno de Erros vira rascunho com um clique;
- a IA pode criar rascunhos, sempre com a fonte. Rascunhos só entram na fila depois que você os valida.`,
    veja: ['materiais', 'baralho-anki']
  },
  {
    id: 'baralho-anki',
    requer: 'baralhoAnki',
    grupo: 'Estudar e registrar',
    titulo: 'Trazer o seu baralho do Anki',
    texto: `A Arena recebe os baralhos que você já tem no Anki. Os cards ficam só na sua conta, e nada deles vai para IA.

## Exportar no Anki
No computador, abra o Anki, clique em **Arquivo** e **Exportar**, escolha **Pacote de baralho do Anki (.apkg)**, marque **Incluir mídia** e **não** marque **Oferecer suporte a versões antigas**. O progresso do Anki não vem: aqui os cards começam do zero.

## Importar
Em **Arena**, na aba **Cards**, clique em **Importar baralho**. O app mostra o que entra e o que fica de fora, e pede para conferir a que tópicos do edital cada assunto se liga. Assunto sem tópico também entra, mas só vai para a fila quando você clicar em **Liberar**. Importar o mesmo baralho de novo atualiza o texto e mantém o progresso. A conta guarda até 60 MB de baralhos.

## Como os cards entram
Quando você registra estudo num assunto, os cards dele entram na fila: até 20 novos por dia, depois das revisões vencidas. Um card só aparece na lista depois de respondido ou tirado da fila, e não se edita nem se exclui: use **Corrigir** ou **Tirar da fila**.

## Tirar da fila
- **Suspenso**: não quero ver agora. As respostas continuam na estatística, e ele volta de onde parou.
- **Errado**: o gabarito ou a explicação está errado. As respostas saem do acerto.
- **Desatualizado**: a lei ou o entendimento mudou. As respostas saem do acerto.

**Corrigir** muda o texto e o gabarito, e a correção vale mesmo importando de novo. O card tirado como **Errado** ou **Desatualizado** só volta depois de corrigido, e volta como novo.

## Estatística
A aba **Estatística** mostra o seu acerto nos cards. Ela é separada do desempenho em questões, e uma não altera a outra. Em **Configurações**, no cartão **Arena**, você ajusta os **Cards novos por dia** e os **Minutos por dia**, e escolhe se esse tempo é reservado no plano. Sem reserva, os minutos continuam como a sua meta diária na Arena.

## Remover
**Remover** apaga os cards e as respostas deles, na conta e no aparelho. O tempo estudado fica.`,
    veja: ['arena', 'conta-e-acesso']
  },
  {
    id: 'simulados',
    grupo: 'Estudar e registrar',
    titulo: 'Simulados',
    texto: `Você faz e corrige o simulado fora do app. Em **Simulados** (Ctrl S), lança só o **placar por matéria**: certas, erradas e em branco, mais título, data e, se quiser, o arquivo e as causas dos erros.

- Escolha o **formato** do simulado (Certo ou Errado ou Múltipla escolha); ele vale para todas as matérias. O padrão vem do concurso.
- Questões anuladas: não lance (o total da matéria fica menor).
- O app mostra na hora, por bloco da prova e no total, a nota líquida (Certo ou Errado) ou os acertos e o acerto (múltipla escolha).
- Cada matéria com 8 questões ou mais passa pelas mesmas regras de uma bateria, com a régua do formato do simulado: pode gerar reforço e falso domínio. Os reforços de simulado entram na semana seguinte.`,
    veja: ['bateria', 'reforcos']
  },

  // ───────────── Acompanhar ─────────────
  {
    id: 'avaliacao',
    grupo: 'Acompanhar',
    titulo: 'Avaliação do cronograma',
    texto: `Quando o cronograma termina (7 a 30 dias), o Inspetor Coruja avalia os dias que fecharam. Um cronograma encerrado antes só é avaliado se durou 7 dias ou mais. A avaliação fica pronta na primeira abertura do app depois do fechamento, e o Briefing avisa até você ler. O histórico fica em **Painéis › Avaliações**.

## O que ela traz
1. **Desempenho**: atividades feitas, horas contra o plano, frequência, sequência e acerto no formato do concurso (líquido no Certo ou Errado, acerto na múltipla escolha).
2. **Compromissos** do cronograma anterior: cumprido, em parte (70% ou mais) ou não cumprido, com o número real.
3. **Assuntos para revisão**, pela régua do formato: crítico abaixo da régua, atenção até régua + 10, ajuste fino até régua + 20. No Certo ou Errado (régua 60%), isso dá 60, 70 e 80%; na múltipla escolha (régua 70%), 70, 80 e 90%. Uma matéria com baterias nos dois formatos aparece uma vez em cada. Menos de 10 questões é amostra pequena.
4. **Padrão de erros**: a causa que domina cada matéria e a contramedida.
5. **Eficiência**: tempo real contra o previsto por tipo de estudo, e quanto do tempo foi em questões (o ideal é 30% ou mais).
6. **Ritmo**: tópicos vistos a cada 7 dias e quando a primeira passada pelo edital termina nesse ritmo.
7. **Orientações**: de 3 a 7, cada uma com um número que será conferido. As de acerto têm **Pôr no cronograma**.
8. **Recado do Coruja**.

## O tom
O tom sai das regras, nunca do humor:
- **Reconhecimento**: frequência de 85% ou mais e 90% ou mais das horas do plano.
- **Ajuste**: o caso comum.
- **Alerta**: horas abaixo de 70% do plano, acerto caindo 5 pontos ou reforço vencido.
- **Bronca**: terceiro alerta seguido, estudo em menos da metade dos dias ou a maioria dos compromissos sem cumprir.

Em Configurações › Mentoria você define a data-alvo da primeira passada e um contexto pessoal, que entra no texto nos tons calmos.`,
    veja: ['causas', 'paineis']
  },
  {
    id: 'paineis',
    grupo: 'Acompanhar',
    titulo: 'Painéis',
    texto: `Em **Painéis** (Ctrl 5):
- **Benchmark**: a nota projetada (o acerto das últimas 4 semanas em cada bloco da prova, vezes as questões do bloco) contra as notas de corte que você cadastra. Usa só o formato do concurso: líquidos no Certo ou Errado, acertos na múltipla escolha.
- **Desempenho**: o acerto por matéria e por bloco ao longo do tempo. Cada formato aparece em separado (escolha qual ver no alto do painel); acerto líquido e acerto nunca se somam.
- **Padrão de Erros**: as 6 causas por matéria.
- **Jornada**: o mapa de calor do ano. Um dia conta como estudado com 30 min ou mais (Arena incluída). A sequência são os dias seguidos; hoje só quebra a sequência depois das 23h59. No Hoje, os **quadradinhos do Panorama** mostram os últimos 28 dias: verde com check é dia estudado (mais forte na sequência atual) e vermelho com X é dia que não chegou a 30 min. Hoje fica sem marca até contar.
- **Favoritas**: os cards marcados com estrela.
- **Avaliações**: o histórico das avaliações dos cronogramas.`,
    veja: ['avaliacao', 'causas']
  },
  {
    id: 'falso-dominio',
    grupo: 'Acompanhar',
    titulo: 'Falso domínio e níveis',
    texto: `Falso domínio é achar que sabe uma matéria que as questões mostram que você não sabe.

## Quando dispara
Numa matéria que você declarou nível 3 ou 4, as **duas últimas baterias válidas** foram feitas **sem revisar antes** e ficaram abaixo da **régua de domínio**:
- Certo ou Errado: **70%** de aproveitamento líquido;
- Múltipla escolha: a régua dela **+ 10 pontos** (80% com a régua padrão de 70%).

Cada bateria é comparada com a régua do próprio formato.

## O que acontece
- o nível usado pelo Mentor cai um ponto;
- entra um Mapeamento de 60 min da matéria na semana, como indispensável;
- entra um Reforço Intenso (30 min, 48 h);
- o Coruja dá o alerta.

## Como recupera
Quando as **três últimas baterias válidas** ficam na régua de domínio ou acima (70% no Certo ou Errado, régua + 10 na múltipla escolha), o nível sobe um ponto, até voltar ao que você declarou.`,
    veja: ['reforcos', 'bateria']
  },
  {
    id: 'edital',
    grupo: 'Acompanhar',
    titulo: 'Edital, incidência e Histórico',
    texto: `## Concurso
A página **Concurso**, na barra lateral, resume o concurso do perfil aberto: banca, itens e duração da prova, o peso de cada matéria e o que mais cai segundo o dossiê importado, com a fonte de cada dado. Concurso sem edital no app mostra só o que já existe.

## Dossiê
O **dossiê** é um arquivo que diz quais tópicos do edital mais caem. O app usa essa incidência para escolher a ordem dos tópicos. Sem dossiê, todos contam como média, a não ser os que você ajustar.${importarDossie ? '\n\nEm **Concurso**, use **Importar dossiê** e escolha o arquivo. O app mostra o que muda antes de gravar e recusa o arquivo de outro concurso. **Retirar dossiê** desfaz a importação. Os seus ajustes em Edital continuam nos dois casos.' : ''}

## Edital
A árvore do edital mostra o progresso de cada tópico e de cada matéria (a média dos tópicos), o seu nível e o Bizu. É também onde você ajusta a **incidência** de um tópico (alta, média ou baixa).
${assuntos ? `
### Situação do assunto
Cada assunto está **Não iniciado**, **Iniciado** ou **Finalizado**. O app marca sozinho pelo que você registra, e você pode mudar: a sua marca vale até você estudar o assunto de novo. **Finalizado** vale os 40% do estudo e o Mentor para de programar teoria dele; bateria e revisão continuam. No alto da tela, os filtros mostram só os assuntos de uma situação.

### Acrescentar e excluir assuntos
No pé de cada matéria, **Adicionar assuntos** recebe um assunto por linha. A lixeira tira um assunto da matéria: ele sai da porcentagem, do Mentor e das listas, e fica em **excluídos**, no pé, com **Restaurar**. O que você já registrou continua no Histórico. Um assunto que você mesmo acrescentou e nunca estudou é apagado de vez.
` : ''}
## Histórico
O **Histórico** (Ctrl 7) lista tudo o que você registrou, com filtros. Uma bateria pode ser editada ou excluída ali.`,
    veja: ['mentor-ou-livre', 'registrar-tempo']
  },
  {
    id: 'materiais',
    requer: 'materiais',
    grupo: 'Acompanhar',
    titulo: 'Materiais, busca e Caderno de Erros',
    texto: `Em **Materiais** (Ctrl 6), o app indexa os PDFs e documentos da sua pasta de materiais e permite buscar qualquer termo, com o documento e a página.

- A indexação roda ao abrir o app, a cada 30 min e pelo botão **Reindexar**, sem travar a tela.
- PDF escaneado (sem texto) aparece marcado: a busca não o alcança.
- Atalhos do Google Docs precisam ser baixados como .docx na mesma pasta.
- Os **Cadernos de Erros em .docx** (aba **Cadernos .docx**) são separados em uma entrada por questão, e cada uma pode virar rascunho de flashcard. Para anotar erros direto no app, use o **Caderno de erros** (Ctrl E).
- A aba **Bizus** reúne o material que você escreveu no app, com filtros, busca e PDF.`,
    veja: ['bizu', 'arena']
  },

  // ───────────── Sistema ─────────────
  {
    id: 'configuracoes',
    grupo: 'Sistema',
    titulo: pastas ? 'Configurações e backup' : 'Configurações e seus dados',
    texto: `Em **Configurações**:
${pastas ? `- **Pastas**: a de materiais, a de backup, a dos flashcards e a dos PDFs exportados.
- **Backup**: uma cópia do banco de dados na pasta de backup. Guarde essa pasta num lugar sincronizado.
` : ''}- **Aparência**: a cor da interface (amarelo queimado ou azul escuro) e o tema claro ou escuro (Ctrl Shift L). Valem para todos os concursos
- **Réguas**: a de Certo ou Errado (aproveitamento líquido, padrão 60%) e a da múltipla escolha (acerto, padrão 70%).
- **Mentoria**: a data-alvo da primeira passada pelo edital e o seu contexto pessoal, para a avaliação do cronograma.
- **Tempo disponível por dia**: os minutos de domingo a sábado, usados sempre que o cronograma é gerado.${pastas ? '' : `

## Onde ficam os seus dados
O que você registra fica neste navegador e sobe sozinho para a sua conta, na nuvem. Em outro aparelho, basta entrar com a mesma conta. A situação aparece na barra do topo: enquanto não disser **Salvo**, o que é novo está só aqui. Veja **Conta e acesso**.`}`,
    veja: ['primeiro-uso']
  },
  {
    id: 'google-agenda',
    requer: 'agenda',
    grupo: 'Sistema',
    titulo: 'Google Agenda',
    texto: `Os blocos do cronograma podem ir para o seu Google Agenda, com hora e lembrete. Para isso, eles precisam ter hora: escolha **Horários fixos** e use um planejamento **Por dia**.

## Ligar
Em **Configurações**, no quadro **Google Agenda**, clique em **Ligar ao Google Agenda**, escolha a cor, o lembrete e o que incluir, e depois **Continuar com o Google**. Use a mesma conta com que você entrou no app e, se a janela mostrar a opção da agenda, marque-a. O app cria uma agenda só dele, **DelogoCon**, com a sigla do concurso. Cada concurso tem a sua.

## O que vai
- Os blocos com hora dos próximos 28 dias, até o fim do cronograma: matéria, assunto, horário e duração.
- A **Arena** e as **revisões marcadas**, se você quiser. As revisões vão como evento de dia inteiro.
- Bloco sem horário não vai. O quadro diz quantos ficaram de fora.

O app não vê os seus outros compromissos e não manda notas, erros nem desempenho.

## Atualizar
Por cerca de 1 hora depois de ligar ou atualizar, as mudanças do cronograma seguem sozinhas. Depois disso, o Google pede um novo acesso, e a janela dele só abre com um clique seu: quando a agenda ficar atrasada, o **Cronograma** avisa, e **Atualizar agenda** resolve.

Se a internet cair no meio, clique em **Continuar**: o app completa o que falta, sem repetir.

## O caminho é só de ida
Um bloco mudado ou apagado no Google volta ao lugar na próxima atualização. Para mudar um horário, mude no app. Os dias passados ficam como estavam, e um evento que você mesmo criar nessa agenda não é mexido.

## Desligar
**Desligar** pergunta se você quer excluir a agenda do Google ou deixá-la como está. Para retirar também a permissão, abra a sua Conta Google › Segurança › Conexões com apps de terceiros.

> Se você excluir a agenda direto no Google, o app pode levar alguns minutos para perceber. Depois, ele oferece **Criar de novo**.`,
    veja: ['configuracoes', 'conta-e-acesso']
  },
  {
    id: 'materias-extras',
    requer: 'extras',
    grupo: 'Planejar',
    titulo: 'Matérias extras',
    texto: `Matérias extras são as que o edital do seu concurso não tem, mas você quer estudar também. Elas dividem entre si uma parte do tempo do planejamento, e o resto continua com o edital.

## Acrescentar
No **Novo planejamento › Matérias**, clique em **Adicionar matérias**. Busque no catálogo, sem se preocupar com acento ou maiúscula, ou digite o nome e clique em **Adicionar “o que foi digitado”**. Para cada uma, escolha os assuntos de um dos editais que já a têm, ou deixe **Sem assuntos**, e o seu nível, de 1 a 4. Se a matéria já está no seu edital, ela aparece desligada.

## Tempo para as extras
Com uma extra e uma matéria do edital marcadas, aparece **Tempo para as extras**, de 5% a 50%, começando em 20%. Esse é o total de todas as extras juntas, e não de cada uma. Com nenhuma extra marcada, o planejamento continua igual. As extras não entram na nota projetada, no simulado nem no % do edital.

## Assuntos
Em **Edital**, dentro de uma matéria extra, clique em **Adicionar assuntos** e cole uma lista inteira, um assunto por linha. Linhas vazias e repetidas são ignoradas, e a tela diz quantas entraram. Também dá para renomear, excluir, marcar a situação e ajustar a incidência de cada assunto. Assunto de extra com estudo registrado não é excluído.

## Sem assuntos
Uma matéria extra sem assuntos alterna estudo e Questões, do mesmo jeito que as outras sem assuntos.

## Excluir
Só as extras podem ser excluídas. Antes de confirmar, a janela mostra o que sai. Se não há nenhum registro, a matéria some com os assuntos. Se você já estudou, errou, criou cards ou escreveu um Bizu dela, ela só sai do plano e das listas: o que foi feito continua com o nome no **Histórico** e nos **Painéis**, e também no caderno de erros e em **Bizus**, quando houver. Acrescentar a mesma matéria de novo a traz de volta. Não dá para excluir uma matéria com tempo do cronômetro ainda não gravado (correndo, pausado ou à espera da bateria), nem a única do planejamento em uso.`,
    veja: ['cronograma-ou-ciclo', 'edital']
  },
  {
    id: 'outro-concurso',
    requer: 'outroConcurso',
    grupo: 'Planejar',
    titulo: 'Outro concurso: subir um edital',
    texto: `Se o seu concurso não está entre os do app, suba o PDF do edital. O app lê as matérias, os assuntos e as questões, você confere, e o concurso passa a funcionar como os outros: cronograma, revisões, Bizu, simulados e painéis. Dá para ter até 5 concursos seus.

## Subir o edital
Clique no nome do concurso, na barra do topo, e em **Outro concurso**. Confirme que tem 18 anos ou mais, escolha o PDF e o seu cargo. A leitura pode levar alguns minutos: deixe a tela aberta. Se você sair, o que já foi lido fica guardado neste aparelho.

O texto vai para o Gemini, do Google, que pode usá-lo para melhorar os produtos dele e mostrá-lo a revisores. **Envie só o edital, nunca documentos seus.**

## Conferir
O app procura no PDF cada assunto e cada número que a leitura trouxe. O que ele achou aparece como conferido. O resto fica para você:
- **Assunto não encontrado ou cortado**: diga que está certo, corrija ou tire.
- **Sobrou no edital**: um trecho que não virou assunto. Vire assunto ou ignore.
- **Número não encontrado**: confirme ou corrija as questões.

**Criar concurso** só libera quando não falta conferir nada e as somas fecham. Se o PDF for uma imagem, sem texto, o app não consegue comparar: você abre a página e confere matéria por matéria.

## Quando o edital não informa as questões
- **De uma matéria**: aparece "não informado", e o plano divide por igual o que resta do bloco.
- **De cada bloco**: o plano funciona, mas não há nota projetada.
- **Da prova inteira**: todas as matérias pesam igual, e não há nota projetada, nota de corte nem simulado.

Se a informação sair depois, coloque em **Corrigir edital**.

## Corrigir ou excluir
Em **Edital**, use **Corrigir edital**: mudar o nome de um assunto mantém o que você já estudou nele. Matéria ou assunto com estudo, erro, card ou Bizu não pode ser tirado. **Excluir concurso** tira o concurso e os registros dele de todos os seus aparelhos.

> A leitura pode errar. Confira no edital oficial antes de decidir o que estudar.`,
    veja: ['edital', 'materias-extras', 'simulados']
  },
  {
    id: 'conta-e-acesso',
    requer: 'conta',
    grupo: 'Sistema',
    titulo: 'Conta e acesso',
    texto: `No navegador, você entra com a sua conta Google, e o administrador precisa liberar o seu acesso. Na primeira vez aparece **Aguardando liberação**: depois que o administrador liberar, clique em **Conferir de novo**.

## Sair
Em **Configurações**, na parte **Conta**, clique em **Sair**. O app envia o que falta e apaga os seus registros deste aparelho; eles continuam na nuvem e voltam quando você entrar com a mesma conta. Se não der para enviar, aparece **Ainda falta enviar**: **Sair mesmo assim** deixa os registros neste aparelho, e eles sobem na próxima vez que você entrar aqui. Em aparelho emprestado, espere a internet.

## Os seus registros na nuvem
O que você registra sobe sozinho, pouco depois. A barra do topo diz como está: **Salvo**, **Falta enviar**, **Enviando…**, **Sem internet** ou **Não enviou**. Em **Configurações**, na parte **Conta**, **Tentar agora** envia na hora. Antes de trocar de aparelho, espere aparecer **Salvo**.

## Um aparelho por vez
Só um aparelho grava por vez, para nada se perder. Ao abrir em outro, aparece **O DelogoCon está aberto em outro aparelho**, e **Usar aqui** traz o app para este. O que ficou para trás avisa que o app passou para outro aparelho.

## Qual dos dois vale?
Se os dois aparelhos mudaram sem um receber o que o outro fez (por exemplo, sem internet), o app mostra o que só existe em cada lado e pede para você escolher. Os lados não são somados. O lado não escolhido vira a **Cópia guardada**, em **Configurações**, na parte **Conta**: **Voltar a esta cópia** troca os dois. Há uma cópia guardada por concurso, e a próxima escolha a substitui.

Se os dados de um concurso não abrirem neste aparelho, **Trazer da nuvem** baixa a cópia da sua conta.

## Backup em arquivo
Em **Configurações**, na parte **Backup em arquivo**, **Baixar backup** guarda todos os seus concursos num arquivo: questões, tempo, cronograma, avaliações do mentor, conquistas, Bizus e cards. **Carregar backup** mostra o que há agora e o que há no arquivo, e troca os concursos que você marcar. Carregar troca, não soma: o que você tem agora vira a **Cópia guardada** de cada concurso, e dá para desfazer em **Conta**. Baixar funciona sem internet; carregar precisa dela.

## Sem internet
Para abrir a página é preciso internet. Com ela já aberta, o app continua funcionando se a internet cair, e quem já foi liberado neste navegador usa por até **7 dias** sem conseguir conferir o acesso. Depois aparece **Precisa de internet**: conecte-se e clique em **Conferir de novo**. Nada é apagado.

## Duas contas no mesmo navegador
Cada conta tem os próprios registros, e uma não vê os da outra dentro do app (só o cartão de **Colegas**, de quem não saiu). Para trocar, saia e entre com a outra.

## Limites
- O app separa as contas, mas não as protege com senha própria: quem usa o mesmo perfil do navegador e entende de ferramentas técnicas consegue ler os dados de outra conta.
- Um dossiê que já chegou ao navegador continua nele, mesmo depois de um bloqueio.
- O administrador pode ver os seus registros pelo console do Firebase, onde eles ficam guardados.
- Limpar os dados do site apaga o que ainda não tinha subido para a nuvem. O tempo correndo no cronômetro fica só no aparelho até ser registrado.
- O arquivo de backup não tem senha: quem o abrir no DelogoCon vê os seus registros. **Apagar meus dados** não alcança os arquivos que você baixou.`,
    veja: ['celular', 'instalar', 'configuracoes']
  },
  {
    id: 'colegas',
    requer: 'conta',
    grupo: 'Acompanhar',
    titulo: 'Colegas e recados',
    texto: `Em **Colegas** ficam os perfis de quem também usa o app. Dá para visitar cada um e deixar recados. Não precisa adicionar ninguém.

## Aparecer
Você aparece sozinho assim que o seu acesso é liberado e você abre o app, com o nome do **Perfil** como apelido (sem ele, o primeiro nome da sua conta Google). Um aviso diz isso. Só quem aparece vê os outros.

- **O que aparece:** apelido, frase, bicho (ou a sua foto, se você marcar), graduação, tempo estudado, questões, maior sequência, medalhas e brevês. O concurso em foco aparece se você deixar marcado.
- **O que nunca aparece:** acertos, erros, matérias, anotações, e-mail, nome da conta e se você está com o app aberto.

Em **Seu cartão** você muda tudo isso ou deixa de aparecer. **Deixar de aparecer** apaga também as suas conversas, para os dois lados, e você não volta sozinho. Para voltar, abra **Colegas** e use **Aparecer**.

## Recados
Cada recado tem até 300 letras, e só é lido por quem escreveu e por quem recebeu. Quem administra o app não vê os recados pelas telas, mas tem como abrir os dados no painel do Firebase.

- **Apagar**, embaixo de um recado seu, tira o recado para os dois.
- **Opções > Apagar conversa** apaga tudo, para os dois. Não dá para desfazer.
- **Opções > Não receber de…** impede a pessoa de escrever para você. A tela diz isso a ela quando ela tentar. Dá para voltar atrás no mesmo lugar.

## Aviso de recado novo
Quando chega um recado, um aviso abre no canto de baixo, em qualquer tela, por 12 segundos. O número no menu continua até você abrir a conversa. Com o cronômetro em tela cheia, o aviso espera você sair dela. Para desligar o aviso neste aparelho, use **Seu cartão**.

## Limites
- O aviso só aparece com o app aberto. O recado pode levar até 1 minuto para chegar.
- Quem recebeu um recado pode ter copiado ou fotografado antes de você apagar.
- Dois colegas podem escolher o mesmo apelido.
- Recados e cartão não vão no backup em arquivo.`,
    veja: ['conta-e-acesso', 'configuracoes']
  },
  {
    id: 'celular',
    requer: 'conta',
    grupo: 'Sistema',
    titulo: 'No celular e no tablet',
    texto: `No celular e no tablet, o ${NOME_DO_APP} abre no mesmo endereço, pelo navegador, com a mesma conta e os mesmos registros. As telas se ajustam sozinhas. Para abrir, precisa de internet.

## No celular
- A barra de baixo tem **Hoje**, **Cronograma**, **Registrar**, **Painéis** e **Mais**. As outras telas, a busca e o tema ficam em **Mais**.
- **Registrar** junta a bateria de questões, o tempo de estudo e o placar de simulado.
- Na primeira vez, o cronograma abre em **Dia**, com a semana no alto. Para mudar um estudo de dia, toque nele e use **Mover para**.

## No tablet
A barra fica do lado e traz também **Cronômetro** e **Cards**. Com o tablet deitado, o cronograma abre na semana. Um tablet com teclado e trackpad conta como computador.

## Instalar
- **Android:** toque em **Instalar app**, quando aparecer, ou abra o menu do navegador e toque em **Instalar app** ou em **Adicionar à tela inicial**.
- **iPhone e iPad:** toque em **Compartilhar** e depois em **Adicionar à Tela de Início**. No app instalado, entre de novo com a sua conta: os registros descem da nuvem. Antes, espere aparecer **Salvo** no alto.

> No iPhone e no iPad, o ${NOME_DO_APP} ainda não foi testado em um aparelho de verdade.

## Um aparelho por vez
Ao passar do computador para o celular, pode aparecer **O DelogoCon está aberto em outro aparelho**: **Usar aqui** traz o app para este. Antes de trocar, espere aparecer **Salvo**.

## Cronômetro
O cronômetro conta pela hora do relógio, então a tela apagada não perde tempo. Ele fica no aparelho onde começou e não passa para outro.`,
    veja: ['conta-e-acesso', 'instalar']
  },
  {
    id: 'instalar',
    requer: 'conta',
    grupo: 'Sistema',
    titulo: 'Instalar no computador',
    texto: `Instalado, o ${NOME_DO_APP} ganha janela própria e ícone no menu Iniciar. É o mesmo app, com a mesma conta e os mesmos registros, e na janela instalada Ctrl 1 a Ctrl 7 abrem as telas. No celular e no tablet, veja **No celular e no tablet**.

## Como instalar
- Quando o navegador oferece, clique em **Instalar app**, no pé do menu, ou em **Configurações**, na parte **Instalar no computador**, e confirme na janela do navegador.
- Sem o botão, instale pelo menu do Chrome: ${CAMINHOS.Chrome.join(' › ')}
- Ou pelo menu do Edge: ${CAMINHOS.Edge.join(' › ')}
- Em outro navegador, abra este endereço no Chrome ou no Edge e entre com a mesma conta.

## Bom saber
- Para abrir, ainda precisa de internet.
- A aba e a janela instalada não gravam ao mesmo tempo. Ao abrir a segunda, **Usar aqui** traz o app para ela.
- Instalar no Chrome e também no Edge conta como dois aparelhos.

## Desinstalar
${DESINSTALAR} Antes, espere aparecer **Salvo** na barra do topo. Se você escolher apagar também os dados do site, o que não tinha subido se perde.`,
    veja: ['celular', 'conta-e-acesso', 'atalhos']
  },
  {
    id: 'administracao',
    requer: 'administracao',
    grupo: 'Sistema',
    titulo: 'Administração',
    texto: `O menu **Administração** aparece só para quem administra. Tem duas abas.

## Pessoas
- **Liberar** deixa a pessoa usar o app. Quem pediu acesso aparece em **Aguardando**. Se a pessoa aparece em **Colegas**, o apelido dela vem embaixo do e-mail.
- **Bloquear** impede a volta: a pessoa não usa o app e não consegue pedir de novo. Para desfazer, use **Liberar**.
- **Remover** apaga o cadastro: a pessoa pode pedir acesso de novo.

Nos dois casos, os registros da pessoa não são apagados, nem no navegador dela nem na nuvem: liberada de novo, eles voltam. O app avisa quando passam de 10 liberadas, mas não trava. O login de quem foi removido continua guardado no console do Firebase, em **Authentication**, e só se apaga lá.

## Dossiês
Há um dossiê por concurso, e publicar de novo substitui o anterior. Guarde o arquivo com você.

1. Escolha o concurso e clique em **Baixar lista de tópicos**.
2. Preencha o arquivo (a instrução para o Gemini vai dentro dele).
3. Clique em **Escolher arquivo**, confira o que muda e clique em **Publicar**.

**Retirar do ar** faz o concurso voltar a funcionar sem dossiê. Quem usa o app recebe a mudança ao abrir e nas conferências de hora em hora.`,
    veja: ['conta-e-acesso', 'edital']
  },
  {
    id: 'atalhos',
    grupo: 'Sistema',
    titulo: 'Atalhos de teclado',
    texto: `| Atalho | O que faz |
|---|---|
| Ctrl K | Busca e comandos (inclui os artigos desta Ajuda) |
| F1 | Abre esta Ajuda |
| Ctrl 1 | Briefing |
| Ctrl 2 | Cronômetro |
| Ctrl 3 | Cronograma |
| Ctrl 4 | Arena |
| Ctrl 5 | Painéis |
| Ctrl 6 | ${materiais ? 'Materiais' : 'Bizus'} |
| Ctrl 7 | Histórico |
| Ctrl B | Registrar bateria |
| Ctrl S | Simulados |
| Ctrl Shift L | Tema claro ou escuro |
| Enter | Iniciar missão, no Briefing |
| Esc | Fecha janelas e painéis |${pastas ? '' : `

Numa aba, Ctrl 1 a Ctrl 7 trocam de aba do navegador. No app instalado, eles abrem as telas.`}`,
    veja: []
  },
  {
    id: 'atualizacoes',
    requer: 'atualizacao',
    grupo: 'Sistema',
    titulo: 'Atualizações do app',
    texto: `O app instalado procura versão nova ao abrir e a cada 6 horas, e baixa em segundo plano.

Quando a versão fica pronta, aparece um aviso em **Atualizações**, na barra lateral:

- **Reiniciar e atualizar** faz um backup, fecha o app, instala e abre de novo.
- **Depois** deixa a instalação para quando você fechar o app.

A página também mostra o que mudou em cada versão. Seus dados não são apagados pela atualização.`,
    veja: []
  },
  {
    id: 'glossario',
    grupo: 'Sistema',
    titulo: 'Glossário',
    texto: `| Termo | Significado |
|---|---|
| Acerto | Na múltipla escolha: certas ÷ total de questões, em %; o erro não desconta |
| Acerto líquido (AL) | Nota líquida ÷ total de questões, em % (Certo ou Errado) |
| Aprofundamento | Tempo opcional que sobra no dia; você escolhe a matéria |
| Bandeja | Cards sem dia: não couberam no cronograma ou são continuações |
| Bateria | Questões de uma matéria resolvidas de uma vez; válida com 10 ou mais |
| Bloco (do plano) | Tempo contínuo de uma matéria, de 1h a 3h |
| Bloco (da prova) | Uma das partes da prova, com número de itens próprio |
| Card | Uma tarefa do cronograma: um tipo de estudo, um tópico e um tempo |
| Continuação | Card com o que faltou de um "Parei no meio" |
| Formato | Certo ou Errado ou Múltipla escolha; escolhido em cada bateria e simulado, com o padrão do concurso |
| Infração | Reforço que venceu sem ser feito |
| Nível | 1 nunca vi · 2 teoria incompleta · 3 sem confiança · 4 aparar arestas |
| Nota líquida | Certas − erradas |
| Peso | Fração das questões da prova que é da matéria |
| Régua | Desempenho mínimo aceito numa bateria: 60% de acerto líquido no Certo ou Errado, 70% de acerto na múltipla escolha (padrões) |
| Reforço | Tarefa curta com prazo, criada por desempenho abaixo da régua |
| Sessão | Um passo da sequência do Ciclo |
| Volta | Uma passada completa pela sequência do Ciclo |`,
    veja: []
  }
  ]
}

/** Os artigos que valem para o app em uso, sem os que pedem um recurso que ele não tem. */
export function artigosDisponiveis(artigos: ArtigoAjuda[], recursos: Partial<Record<NonNullable<ArtigoAjuda['requer']>, unknown>>): ArtigoAjuda[] {
  const ok = artigos.filter((a) => !a.requer || recursos[a.requer])
  const ids = new Set(ok.map((a) => a.id))
  return ok.map((a) => (a.veja ? { ...a, veja: a.veja.filter((id) => ids.has(id)) } : a))
}

/** Texto sem acento e em minúsculas, para a busca. */
export const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

// O que as telas da privacidade dizem (SPEC 6.29; prévia privacidade). Sem React, para os testes.
import type { SituacaoAgenda } from '@pf/core-engine'
import type { QuemApaga } from '../acesso/controle'

/** O que a pessoa tem em Colegas (SPEC 6.37). */
const DE_COLEGAS = 'O seu cartão em Colegas e as suas conversas, também para os colegas'
const REGISTROS = 'Os seus registros de todos os concursos e os baralhos que você importou, na nuvem e neste aparelho'

/** O que a janela "Apagar meus dados?" lista. */
export const oQueSome: Record<QuemApaga, { some: string[]; fica: string | null; nota: string | null }> = {
  comum: {
    some: [REGISTROS, DE_COLEGAS, 'O seu cadastro (nome e e-mail) e o login no app'],
    fica: null,
    nota: 'Para voltar a usar, você entra de novo e espera a liberação, começando do zero.'
  },
  bloqueada: { some: [REGISTROS, DE_COLEGAS], fica: 'O seu nome, o seu e-mail e o bloqueio. Apagar os registros não libera o acesso.', nota: null },
  admin: { some: [REGISTROS, DE_COLEGAS], fica: 'O seu login e a administração do app. As outras pessoas não são afetadas.', nota: null }
}

/** Depois de "Google Agenda, se você ligar:" (SPEC 6.32). */
export const sobreAAgenda =
  'a matéria, o assunto e o horário dos seus blocos vão para uma agenda que o app cria na sua conta Google. O app só alcança essa agenda: não vê os seus outros compromissos. Ele guarda as suas escolhas (cor, lembrete e o que incluir), o endereço da agenda e um resumo do último envio. A chave que o Google dá para isso vale cerca de 1 hora e não é gravada.'

/** Depois de "Outro concurso, se você subir um edital:" (SPEC 6.34). */
export const sobreOEdital =
  'o texto do edital (ou o arquivo inteiro, se ele for uma imagem) vai para o Gemini, do Google, que pode usá-lo para melhorar os produtos dele e mostrá-lo a revisores. Envie só o edital, nunca documentos seus. O PDF não fica guardado no app: ficam o edital que você conferiu e, neste aparelho, a leitura que ainda não virou concurso. Essa tela é protegida pelo reCAPTCHA, também do Google, que confere se quem está usando é uma pessoa.'

/** Depois de "Colegas:" (SPEC 6.37). */
export const sobreColegas =
  'o seu cartão (apelido, frase, bicho ou foto, concurso em foco, graduação, números gerais, medalhas e brevês) e os recados que você troca. Você aparece assim que o acesso é liberado, com o nome do Perfil ou o primeiro nome da conta, e pode sair em Colegas. Se sair, fica só a marca de que saiu.'

/** Depois de "Baralho do Anki, se você importar:" (SPEC 6.36). */
export const sobreOBaralho =
  'os cards, as imagens e os nomes dos assuntos do arquivo ficam na sua conta e neste aparelho. Ninguém mais os lê dentro do app, nem quem o administra. Nada dele vai para IA nem para outro site.'

/** Apagar os dados não alcança o Google. A situação é a do concurso aberto; as dos outros, o app só saberia abrindo cada um. */
export const avisoDaAgendaAoApagar = (situacao: SituacaoAgenda | null): { titulo: string; texto: string } | null =>
  !situacao || situacao === 'desligada' || situacao === 'sem-hora'
    ? null
    : { titulo: 'A agenda DelogoCon continua no seu Google', texto: 'Para excluí-la, use Desligar antes, em Configurações. Se você ligou a agenda em outro concurso, desligue lá também.' }

export const confirma = (digitado: string): boolean => digitado.trim().toUpperCase() === 'APAGAR'

/** "22/12/2026" */
export const diaDe = (iso: string): string =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso))

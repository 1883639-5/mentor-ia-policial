// SPEC 4.16 — o que as telas da administração mostram. Sem React: os textos são os da prévia aprovada (docs/design/previas/acesso).
import { ErroDaNuvem, type Cadastro } from '../../acesso/nuvem'

export const PESSOAS_PREVISTAS = 10

/** Quem aguarda vem do pedido mais antigo; os outros, por nome. `eu` fica de fora: ninguém se bloqueia nem se remove. */
export function separarPessoas(lista: Cadastro[], eu: string): { aguardando: Cadastro[]; liberadas: Cadastro[]; bloqueadas: Cadastro[] } {
  const das = (situacao: Cadastro['situacao'], ordem: (a: Cadastro, b: Cadastro) => number): Cadastro[] => lista.filter((p) => p.uid !== eu && p.situacao === situacao).sort(ordem)
  const porNome = (a: Cadastro, b: Cadastro): number => a.nome.localeCompare(b.nome, 'pt-BR')
  return {
    aguardando: das('pendente', (a, b) => a.pedidoEm.localeCompare(b.pedidoEm)),
    liberadas: das('liberada', porNome),
    bloqueadas: das('bloqueada', porNome)
  }
}

export function resumoDeLiberadas(n: number): { texto: string; aviso: string | null } {
  return {
    texto: `${n} de ${PESSOAS_PREVISTAS} liberadas`,
    aviso: n > PESSOAS_PREVISTAS ? `Passou das ${PESSOAS_PREVISTAS} pessoas previstas. Você pode continuar liberando.` : null
  }
}

const noFuso = (formato: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...formato })
const CURTA = noFuso({ day: '2-digit', month: '2-digit' })
const COMPLETA = noFuso({ day: '2-digit', month: '2-digit', year: 'numeric' })
/** "21/12" */
export const dia = (iso: string): string => CURTA.format(new Date(iso))
/** "21/12/2026" */
export const diaComAno = (iso: string): string => COMPLETA.format(new Date(iso))

export type Acao = 'bloquear' | 'remover'

/** O que a janela de confirmação diz: o que se apaga, o que não se apaga e como desfazer. */
export function confirmacao(acao: Acao, { nome, situacao }: Cadastro): { titulo: string; texto: string; botao: string } {
  const voltam = 'Os registros de estudo ficam guardados na nuvem e voltam se você liberar a pessoa. Só a própria pessoa pode apagá-los.'
  if (acao === 'bloquear')
    return {
      titulo: `Bloquear ${nome}?`,
      texto: situacao === 'pendente' ? `${nome} não vai poder usar o app nem pedir de novo. Para desfazer, use Liberar.` : `${nome} deixa de usar o app e não consegue pedir de novo. Os registros de estudo ficam guardados. Para desfazer, use Liberar.`,
      botao: 'Bloquear'
    }
  return {
    titulo: `Remover ${nome}?`,
    texto:
      situacao === 'bloqueada'
        ? `Apaga o cadastro de ${nome} e desfaz o bloqueio: a pessoa pode pedir acesso de novo. ${voltam}`
        : `Apaga o cadastro de ${nome}, que pode pedir acesso de novo. ${voltam} Para impedir a volta, use Bloquear.`,
    botao: 'Remover'
  }
}

/**
 * O aviso de uma gravação que falhou. `semRede`: o navegador já estava sem internet antes de enviar.
 * Fora disso, só a recusa do servidor garante que nada mudou.
 */
export function falhaDaNuvem(e: unknown, semRede: boolean): { tipo: 'erro' | 'sem-resposta'; texto: string } {
  if (semRede) return { tipo: 'erro', texto: 'Não consegui falar com o servidor. Nada foi mudado.' }
  if (e instanceof ErroDaNuvem && e.codigo === 'recusado') return { tipo: 'erro', texto: 'O servidor recusou o pedido. Nada foi mudado.' }
  return { tipo: 'sem-resposta', texto: 'Não sei se foi salvo. Atualize para conferir.' }
}

export const topicosComIncidencia = (n: number): string => `${n} ${n === 1 ? 'tópico' : 'tópicos'} com incidência`
export const avisoDePublicado = (n: number): string => `Dossiê publicado: ${topicosComIncidencia(n)}.`

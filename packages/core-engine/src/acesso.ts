// Quem pode abrir o app na web (desenho da etapa 2, seção 3.2). Regra pura: a página consulta o servidor e guarda a última conferência.
// Falha de rede nunca é tratada como bloqueio, e bloqueio nunca é tratado como falha de rede.

/** Quem já foi liberado neste navegador usa sem internet por este prazo, contado da última conferência. */
export const DIAS_SEM_INTERNET = 7
/** Com o app aberto, o acesso é conferido de novo a cada 1 hora. */
export const CONFERIR_A_CADA_MS = 3_600_000

export type SituacaoDaPessoa = 'pendente' | 'liberada' | 'bloqueada'
export type Consulta =
  | { tipo: 'resposta'; administrador: boolean; /** null = sem cadastro */ situacao: SituacaoDaPessoa | null; /** quando o administrador decidiu */ decididoEm?: string | null }
  | { tipo: 'sem-resposta' }
  /** o Firebase recusou o login guardado */
  | { tipo: 'sem-login' }
/** `em` é o instante (ISO, UTC) da última consulta que liberou o acesso. */
export type UltimaConferencia = { em: string; administrador: boolean }
export type DecisaoDeAcesso = 'abrir' | 'aguardar' | 'bloquear' | 'entrar' | 'pedir-internet'

/** Para qualquer lado: relógio atrasado além do prazo também não vale (dentro dele, engana: limite aceito no desenho, seção 7). Data estragada vira NaN, que não cabe em prazo nenhum. */
const distancia = (a: string, b: string): number => Math.abs(Date.parse(a) - Date.parse(b))

/** `ultima` na saída é o que deve ficar guardado; null manda apagar. */
export function decidirAcesso(
  consulta: Consulta,
  ultima: UltimaConferencia | null,
  agora: string
): { decisao: DecisaoDeAcesso; administrador: boolean; ultima: UltimaConferencia | null } {
  if (consulta.tipo === 'sem-resposta') {
    const noPrazo = ultima !== null && distancia(ultima.em, agora) <= DIAS_SEM_INTERNET * 86_400_000
    return { decisao: noPrazo ? 'abrir' : 'pedir-internet', administrador: ultima?.administrador ?? false, ultima }
  }
  const fechar = (decisao: DecisaoDeAcesso) => ({ decisao, administrador: false, ultima: null })
  if (consulta.tipo === 'sem-login') return fechar('entrar')
  const { administrador, situacao } = consulta
  if (administrador || situacao === 'liberada') return { decisao: 'abrir', administrador, ultima: { em: agora, administrador } }
  if (situacao === 'bloqueada') return fechar('bloquear')
  return fechar(situacao === 'pendente' ? 'aguardar' : 'entrar')
}

/** Já é hora de consultar o servidor de novo? `tentadaEm` é a última tentativa, com ou sem resposta. */
export function horaDeConferir(tentadaEm: string | null, agora: string): boolean {
  return tentadaEm === null || !(distancia(tentadaEm, agora) < CONFERIR_A_CADA_MS)
}

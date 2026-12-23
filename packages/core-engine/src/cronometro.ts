// Cronômetro (SPEC 6.30): o estado guardado tem só escolhas e instantes. A situação e o tempo saem
// dele e do "agora", então fechar a aba ou bloquear o celular não muda a conta.

export type ModoCronometro = 'livre' | 'regressivo' | 'pomodoro'
export type SituacaoCronometro = 'parado' | 'estudando' | 'pausado' | 'encerrado' | 'descansando' | 'esperando'

export type RelogioGuardado = {
  modo: ModoCronometro
  /** Livre; null = sem alvo */
  alvoMin: number | null
  /** Regressivo, já com os minutos somados */
  tempoMin: number
  estudoMin: number
  descansoMin: number
  /** todo o estudo já fechado (nunca o descanso) */
  acumuladoMs: number
  /** Pomodoro: a parte de acumuladoMs que é da etapa atual */
  etapaMs: number
  correndoDesde: number | null
  descansoDesde: number | null
  rodada: number
  /** null = parado */
  iniciadaEm: string | null
}

export type LeituraCronometro = {
  situacao: SituacaoCronometro
  estudadoMs: number
  /** Livre arredonda para baixo; os outros, para cima */
  mostradorSeg: number
  /** 0 a 1. Livre: estudado/alvo (sem alvo, a fração da hora). Outros: o que falta/total */
  fracao: number
  rodada: number
  /** em 'encerrado' e 'esperando', quando acabou; em 'descansando', quando o descanso começou */
  desde: number | null
}

const MIN = 60_000
const HORA = 60 * MIN

/** o relógio do aparelho pode ser atrasado no meio do bloco: nunca há tempo negativo */
const passou = (desde: number | null, agora: number): number => (desde === null ? 0 : Math.max(0, agora - desde))

/** Início do descanso, gravado ou já alcançado pela etapa que corre. */
function inicioDoDescanso(c: RelogioGuardado, agora: number): number | null {
  if (c.modo !== 'pomodoro') return null
  if (c.descansoDesde !== null) return c.descansoDesde
  if (c.correndoDesde === null) return null
  const falta = c.estudoMin * MIN - c.etapaMs
  return passou(c.correndoDesde, agora) >= falta ? c.correndoDesde + falta : null
}

/** Grava o descanso que começou sozinho; sem ele, devolve o mesmo objeto. */
function fecharEtapa<T extends RelogioGuardado>(c: T, agora: number): T {
  const inicio = inicioDoDescanso(c, agora)
  if (inicio === null || c.correndoDesde === null) return c
  const estudo = c.estudoMin * MIN
  return { ...c, acumuladoMs: c.acumuladoMs + estudo - c.etapaMs, etapaMs: estudo, correndoDesde: null, descansoDesde: inicio }
}

export function lerCronometro(c: RelogioGuardado, agora: number): LeituraCronometro {
  const corre = passou(c.correndoDesde, agora)
  let estudadoMs = c.acumuladoMs + corre
  let situacao: SituacaoCronometro = c.iniciadaEm === null ? 'parado' : c.correndoDesde !== null ? 'estudando' : 'pausado'
  let desde: number | null = null
  let restanteMs = 0
  let totalMs = 0

  if (c.modo === 'regressivo') {
    totalMs = c.tempoMin * MIN
    if (situacao !== 'parado' && estudadoMs >= totalMs) {
      situacao = 'encerrado'
      desde = c.correndoDesde === null ? null : c.correndoDesde + totalMs - c.acumuladoMs
    }
    estudadoMs = Math.min(estudadoMs, totalMs)
    restanteMs = totalMs - estudadoMs
  } else if (c.modo === 'pomodoro') {
    const inicio = situacao === 'parado' ? null : inicioDoDescanso(c, agora)
    if (inicio === null) {
      totalMs = c.estudoMin * MIN
      restanteMs = Math.max(0, totalMs - c.etapaMs - corre)
    } else {
      estudadoMs = fecharEtapa(c, agora).acumuladoMs
      totalMs = c.descansoMin * MIN
      const descansado = passou(inicio, agora)
      situacao = descansado >= totalMs ? 'esperando' : 'descansando'
      desde = situacao === 'esperando' ? inicio + totalMs : inicio
      restanteMs = Math.max(0, totalMs - descansado)
    }
  }

  const fracao =
    c.modo === 'livre'
      ? c.alvoMin === null
        ? (estudadoMs % HORA) / HORA
        : Math.min(1, estudadoMs / (c.alvoMin * MIN))
      : restanteMs / totalMs
  const mostradorSeg = c.modo === 'livre' ? Math.floor(estudadoMs / 1000) : Math.ceil(restanteMs / 1000)

  return { situacao, estudadoMs, mostradorSeg, fracao, rodada: c.rodada, desde }
}

/** Para o estudo que corre; se a etapa do Pomodoro já acabou, grava o descanso em vez de pausar. */
export function pausarEstudo<T extends RelogioGuardado>(c: T, agora: number): T {
  const fechado = fecharEtapa(c, agora)
  if (fechado !== c || lerCronometro(c, agora).situacao !== 'estudando') return fechado
  const corre = passou(c.correndoDesde, agora)
  return { ...c, acumuladoMs: c.acumuladoMs + corre, etapaMs: c.etapaMs + corre, correndoDesde: null }
}

/** O botão principal: iniciar, pausar, continuar ou voltar ao estudo. */
export function acionar<T extends RelogioGuardado>(c: T, agora: number): T {
  switch (lerCronometro(c, agora).situacao) {
    case 'parado':
      return { ...c, iniciadaEm: new Date(agora).toISOString(), correndoDesde: agora }
    case 'estudando':
      return pausarEstudo(c, agora)
    case 'pausado':
      return { ...c, correndoDesde: agora }
    case 'descansando':
    case 'esperando':
      return { ...fecharEtapa(c, agora), etapaMs: 0, descansoDesde: null, correndoDesde: agora, rodada: c.rodada + 1 }
    case 'encerrado':
      return c
  }
}

/** Depois do 00:00: o tempo extra conta a partir do clique. */
export function somarMinutos<T extends RelogioGuardado>(c: T, minutos: number, agora: number): T {
  if (lerCronometro(c, agora).situacao !== 'encerrado') return c
  return { ...c, acumuladoMs: c.tempoMin * MIN, tempoMin: c.tempoMin + minutos, correndoDesde: agora }
}

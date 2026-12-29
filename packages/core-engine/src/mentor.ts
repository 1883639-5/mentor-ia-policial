// SPEC 6.23 — níveis de mentoria e as falas do Inspetor Coruja.

export const NIVEIS_MENTOR = ['facil', 'medio', 'dificil'] as const
export type NivelMentor = (typeof NIVEIS_MENTOR)[number]
export type Especie = 'suindara' | 'gaviao' | 'orelhudo'
export type Expressao = 'neutro' | 'satisfeito' | 'cobrando' | 'bravo'

export const MENTORES: Record<NivelMentor, { nome: string; especie: Especie; nomeEspecie: string; tom: string; extraMin: number; margemPp: number }> = {
  // margemPp: quanto abaixo (negativo) ou acima (positivo) da régua o reforço abre
  facil: { nome: 'Fácil', especie: 'suindara', nomeEspecie: 'Suindara', tom: 'Orienta com paciência.', extraMin: 0, margemPp: -10 },
  medio: { nome: 'Médio', especie: 'gaviao', nomeEspecie: 'Coruja-gavião', tom: 'Cobra sem rodeio.', extraMin: 60, margemPp: 0 },
  dificil: { nome: 'Difícil', especie: 'orelhudo', nomeEspecie: 'Corujão-orelhudo', tom: 'Severo. Dá bronca.', extraMin: 120, margemPp: 5 }
}


const I: Record<NivelMentor, 0 | 1 | 2> = { facil: 0, medio: 1, dificil: 2 }
/** Uma versão por nível: [fácil, médio, difícil]. */
export const porNivel = <T>(nivel: NivelMentor, v: readonly [T, T, T]): T => v[I[nivel]]

export type Fala = { expressao: Expressao; texto: string }

/** Fala do Briefing conforme o andamento dos blocos do dia. */
export function falaDoDia(e: { nivel: NivelMentor; feitos: number; total: number; primeiro: string | null }): Fala {
  const { nivel, feitos, total } = e
  const resta = total - feitos
  if (total > 0 && resta === 0) return { expressao: 'satisfeito', texto: porNivel(nivel, ['Dia completo. Descanse, amanhã tem mais.', 'Missão cumprida. Amanhã no mesmo horário.', 'Cumpriu o combinado. Quero ver repetir amanhã.']) }
  if (feitos > 0) {
    const faltam = resta === 1 ? 'Falta 1 bloco' : `Faltam ${resta} blocos`
    return { expressao: 'neutro', texto: porNivel(nivel, [`Bom andamento. ${faltam}: faça uma pausa curta e siga.`, `Começou bem. ${faltam}.`, `${faltam}. Ainda não acabou, volte para a mesa.`]) }
  }
  const blocos = total === 1 ? '1 bloco' : `${total} blocos`
  const por = e.primeiro ?? 'o primeiro da lista'
  return { expressao: 'cobrando', texto: porNivel(nivel, [`${total === 1 ? 'É' : 'São'} ${blocos} hoje. Comece por ${por}, sem pressa.`, `${blocos} hoje. ${por} vem antes.`, `${blocos} hoje e nenhum feito. ${por} primeiro, agora.`]) }
}

/** Fala sobre o resultado de uma bateria: desempenho e régua em fração. */
export function falaDaBateria(nivel: NivelMentor, disciplina: string, desempenho: number, regua: number, reforco: boolean): Fala {
  // abaixo da régua, o arredondamento não pode mostrar o número dela
  const arredondado = Math.round(desempenho * 100)
  const pct = `${desempenho < regua && arredondado >= Math.round(regua * 100) ? arredondado - 1 : arredondado}%`
  if (desempenho >= regua && !reforco) return { expressao: 'satisfeito', texto: porNivel(nivel, [`${pct} em ${disciplina}. Muito bem, continue.`, `${pct} em ${disciplina}. Na régua.`, `${pct} em ${disciplina}. É o mínimo. Agora mantenha.`]) }
  if (desempenho >= regua) return { expressao: 'cobrando', texto: `${pct} em ${disciplina}. Passou raspando, e raspando não basta. Reforço aberto.` }
  if (desempenho < regua - 0.3) return { expressao: 'bravo', texto: porNivel(nivel, [`${pct} em ${disciplina}. Vamos reler o Bizu e tentar de novo.`, `${pct} em ${disciplina} não passa em prova nenhuma.`, `${pct} em ${disciplina}. Isso é chute, não é estudo.`]) }
  return { expressao: 'cobrando', texto: porNivel(nivel, [`${pct} em ${disciplina}. Falta pouco para a régua.`, `${pct} em ${disciplina}. Abaixo da régua.`, `${pct} em ${disciplina}. Abaixo da régua não serve.`]) }
}

/** O que o Coruja diz depois de salvar uma bateria (SPEC 4.14); null quando o aviso de reforço ou de falso domínio já está na tela. */
export function comentarioDaBateria(e: { nivel: NivelMentor; disciplina: string; desempenho: number; regua: number; reforco: boolean; rebaixou: boolean }): Fala | null {
  return e.reforco || e.rebaixou ? null : falaDaBateria(e.nivel, e.disciplina, e.desempenho, e.regua, false)
}

/** Acréscimo do mentor ao recado de um reforço nas últimas horas. */
export const falaReforcoVencendo = (nivel: NivelMentor, aviso: string): Fala => ({ expressao: nivel === 'dificil' ? 'bravo' : 'cobrando', texto: `${aviso} ${porNivel(nivel, ['Faça antes dos outros blocos.', 'Ele vem antes de tudo.', 'Resolva isso antes de abrir qualquer outra coisa.'])}` })

export type MomentoDesafio = 'oferta' | 'aceito' | 'cumprido' | 'recusado' | 'falhou' | 'queda' | 'lendario'
export function falaDoDesafio(nivel: NivelMentor, m: MomentoDesafio): Fala {
  const t: Record<MomentoDesafio, [Expressao, readonly [string, string, string]]> = {
    oferta: ['neutro', ['Tenho um desafio para você.', 'Desafio da semana. Topa?', 'Desafio da semana. Quero ver se aguenta.']],
    aceito: ['cobrando', ['Um pouco por dia e você chega lá.', 'Aceitou, agora cumpra.', 'Aceitou. Não quero desculpa.']],
    cumprido: ['satisfeito', ['Parabéns, você conseguiu.', 'Cumprido. O brasão é seu.', 'Cumpriu. O brasão é merecido.']],
    recusado: ['neutro', ['Sem problema. Na próxima semana tem outro.', 'Certo. Semana que vem tem outro.', 'Anotado. Semana que vem eu volto.']],
    falhou: ['cobrando', ['Não deu desta vez. Na próxima semana tem outro.', 'O prazo passou. Semana que vem tem outro.', 'O prazo passou e você não cumpriu. Semana que vem eu cobro de novo.']],
    queda: ['cobrando', ['Vi uma queda. Que tal recuperar?', 'Percebi uma queda. Topa buscar de volta?', 'Você caiu. Recupere.']],
    lendario: ['neutro', ['Uma chance que não volta. Vamos juntos.', 'Lendário aberto. É agora ou nunca.', 'Lendário aberto. Perdeu, não volta.']]
  }
  return { expressao: t[m][0], texto: porNivel(nivel, t[m][1]) }
}

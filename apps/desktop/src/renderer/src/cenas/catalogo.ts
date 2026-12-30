// SPEC 6.44: quais animações do cronômetro são de cada força. Sem React, para testar.
import type { SituacaoCronometro } from '@pf/core-engine'
import type { Mostrador, PreferenciasCronometro } from '../preferencias-cronometro'

/** `id` é o arquivo da cena: `cena-<id>.js` e as miniaturas. */
export type CenaDoCatalogo = { id: string; nome: string }

/** Pelo concurso. Cena nova entra aqui, na força dela; a primeira é a que aparece antes de a pessoa escolher. */
const POR_CONCURSO: Record<string, CenaDoCatalogo[]> = {
  'pf-agente': [
    { id: 'cot', nome: 'COT no estande' },
    { id: 'pf', nome: 'Dupla da PF' },
    { id: 'cqb', nome: 'COT em CQB' },
    { id: 'aeroporto', nome: 'PF no aeroporto' }
  ],
  'pmpr-cadete': [
    { id: 'pmpr', nome: 'Patrulha da PMPR' },
    { id: 'guatupe', nome: 'Cadetes no Guatupê' },
    { id: 'pontobase', nome: 'Ponto Base da PMPR' }
  ],
  prf: [
    { id: 'prf', nome: 'Bloqueio da PRF' },
    { id: 'motos', nome: 'Motos da PRF' }
  ],
  'pcpr-delegado': [
    { id: 'pcpr', nome: 'Delegado da PCPR' },
    { id: 'bo', nome: 'PCPR no plantão' }
  ]
}

/** O concurso criado pela pessoa não é de uma força: não tem animação. */
export const cenasDoConcurso = (concurso: string): CenaDoCatalogo[] => (Object.hasOwn(POR_CONCURSO, concurso) ? POR_CONCURSO[concurso]! : [])

export function cenaEscolhida(concurso: string, cenas: PreferenciasCronometro['cenas']): CenaDoCatalogo | undefined {
  const lista = cenasDoConcurso(concurso)
  return lista.find((c) => c.id === cenas[concurso]) ?? lista[0]
}

/** O mostrador vale para todos os concursos do aparelho: onde não há animação, aparece o Círculo e a escolha fica. */
export const mostradorDoConcurso = (m: Mostrador, concurso: string): Mostrador => (m === 'animacao' && cenasDoConcurso(concurso).length === 0 ? 'circulo' : m)

/** Enquanto a pessoa não toca no Sol ou na Lua, a cena segue o tema do app. */
export const cenaDeDia = (tema: PreferenciasCronometro['cenaTema'], temaDoApp: 'claro' | 'escuro'): boolean => (tema === 'app' ? temaDoApp === 'claro' : tema === 'dia')

const MAIOR_ROTULO = 60
/** A linha sob o relógio da cena, só com o que a fonte de pixels sabe desenhar. */
export function rotuloDaCena(situacao: SituacaoCronometro, materia: string, tipo: string): string {
  if (situacao === 'descansando') return 'DESCANSO'
  if (situacao === 'esperando') return 'FIM DO DESCANSO'
  if (situacao === 'encerrado') return 'TEMPO ENCERRADO'
  const texto = (s: string): string => s.toLocaleUpperCase('pt-BR').replace(/[^\p{L}0-9 ·,+-]/gu, ' ').replace(/\s+/g, ' ').trim()
  const comeco = texto(materia)
  // não cabendo tudo, sai primeiro a contagem das baterias ("Teoria + questões · 2 baterias, 20 questões")
  const inteiro = texto(tipo)
  const fim = comeco.length + 3 + inteiro.length > MAIOR_ROTULO ? inteiro.split(' · ')[0]! : inteiro
  const sobra = MAIOR_ROTULO - fim.length - 3
  return `${comeco.length > sobra ? comeco.slice(0, sobra).trimEnd() : comeco} · ${fim}`
}

// SPEC 6.44: quais animações do cronômetro são de cada força. Sem React, para testar.
import { somarBaterias, type BateriaAnotada, type SituacaoCronometro } from '@pf/core-engine'
import type { PreferenciasCronometro } from '../preferencias-cronometro'

/** `id` é o arquivo da cena: `cena-<id>.js` e as miniaturas. */
export type CenaDoCatalogo = { id: string; nome: string }

/** Pelo concurso. Cena nova entra aqui, na força dela; a primeira é a que aparece antes de a pessoa escolher. */
const POR_CONCURSO: Record<string, CenaDoCatalogo[]> = {
  'pf-agente': [
    { id: 'cot', nome: 'COT no estande' },
    { id: 'pf', nome: 'Dupla da PF' },
    { id: 'cqb', nome: 'COT em CQB' },
    { id: 'aeroporto', nome: 'PF no aeroporto' },
    { id: 'nepom', nome: 'NEPOM no Rio Paraná' },
    { id: 'amazonas', nome: 'PF no Rio Amazonas' }
  ],
  'pmpr-cadete': [
    { id: 'pmpr', nome: 'Patrulha da PMPR' },
    { id: 'guatupe', nome: 'Cadetes no Guatupê' },
    { id: 'pontobase', nome: 'Ponto Base da PMPR' },
    { id: 'apmg', nome: 'PMPR no estande' },
    { id: 'adaptacao', nome: 'Adaptação dos cadetes' },
    { id: 'choque', nome: 'Choque da PMPR' }
  ],
  prf: [
    { id: 'prf', nome: 'Bloqueio da PRF' },
    { id: 'motos', nome: 'Motos da PRF' },
    { id: 'onibus', nome: 'PRF fiscaliza ônibus' }
  ],
  'pcpr-delegado': [
    { id: 'pcpr', nome: 'Delegado da PCPR' },
    { id: 'bo', nome: 'PCPR no plantão' },
    { id: 'tiro', nome: 'PCPR no estande' }
  ]
}

/** O concurso criado pela pessoa não é de uma força: fica com a cena neutra. */
const NEUTRAS: CenaDoCatalogo[] = [{ id: 'quarto', nome: 'Quarto do concurseiro' }]

export const cenasDoConcurso = (concurso: string): CenaDoCatalogo[] => (Object.hasOwn(POR_CONCURSO, concurso) ? POR_CONCURSO[concurso]! : NEUTRAS)

export function cenaEscolhida(concurso: string, cenas: PreferenciasCronometro['cenas']): CenaDoCatalogo {
  const lista = cenasDoConcurso(concurso)
  return lista.find((c) => c.id === cenas[concurso]) ?? lista[0]!
}

/** Na pausa de qualquer modo e no descanso do Pomodoro, a cena para para o café. */
export const noDescanso = (s: SituacaoCronometro): boolean => s === 'pausado' || s === 'descansando' || s === 'esperando'

/** Enquanto a pessoa não toca no Sol ou na Lua, a cena segue o tema do app. */
export const cenaDeDia = (tema: PreferenciasCronometro['cenaTema'], temaDoApp: 'claro' | 'escuro'): boolean => (tema === 'app' ? temaDoApp === 'claro' : tema === 'dia')

const AVISOS: Partial<Record<SituacaoCronometro, string>> = { descansando: 'Descanso', esperando: 'Fim do descanso', encerrado: 'Tempo encerrado' }
/** As linhas sob o relógio da cena, só com o que a fonte de pixels sabe desenhar. Sem bateria nem meta, a segunda mostra o tipo do estudo. */
export function estudoDaCena(situacao: SituacaoCronometro, materia: string, tipo: string, baterias: BateriaAnotada[], meta?: string): { materia: string; baterias: string } {
  const texto = (s: string): string => s.toLocaleUpperCase('pt-BR').replace(/[^\p{L}0-9 ·,+-]/gu, ' ').replace(/\s+/g, ' ').trim()
  const contar = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`
  const s = somarBaterias(baterias)
  const placar = baterias.length
    ? [contar(baterias.length, 'bateria', 'baterias'), contar(s.certas, 'certa', 'certas'), contar(s.erradas, 'errada', 'erradas'), ...(s.brancos ? [`${s.brancos} em branco`] : [])]
    : []
  const aviso = AVISOS[situacao]
  const linha = [...(aviso ? [aviso] : []), ...(meta ? [meta] : []), ...placar]
  return { materia: texto(materia), baterias: texto(linha.length ? linha.join(' · ') : tipo) }
}

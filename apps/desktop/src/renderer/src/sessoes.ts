import { NOMES_LINHA, linhaDoTipo } from '@pf/core-engine'
import type { SessaoListada } from '../../shared/canais'

export type RegistroDoDia = { id: string; iniciadaEm: string; titulo: string; detalhe: string; duracaoMin: number }

/** Junta as linhas de um mesmo simulado num registro só; baterias e tempo ficam como estão. */
export function registrosDoDia(sessoes: SessaoListada[]): RegistroDoDia[] {
  const r: RegistroDoDia[] = []
  const simulados = new Map<string, RegistroDoDia & { c: number; e: number; n: number }>()
  for (const s of sessoes) {
    if (s.simuladoId) {
      const atual = simulados.get(s.simuladoId)
      const c = s.certas ?? 0
      const e = s.erradas ?? 0
      const n = c + e + (s.brancos ?? 0)
      if (atual) {
        atual.c += c
        atual.e += e
        atual.n += n
        atual.duracaoMin += s.duracaoMin
      } else {
        const novo = { id: s.simuladoId, iniciadaEm: s.iniciadaEm, titulo: s.simuladoTitulo ?? 'Simulado', detalhe: '', duracaoMin: s.duracaoMin, c, e, n }
        simulados.set(s.simuladoId, novo)
        r.push(novo)
      }
      continue
    }
    const linha = linhaDoTipo({ source: s.source, tipo: s.tipo, temPlacar: s.certas !== null })
    r.push({
      id: s.id,
      iniciadaEm: s.iniciadaEm,
      titulo: s.disciplina,
      detalhe: s.certas !== null ? `${linha === 'questoes' ? 'Bateria' : NOMES_LINHA[linha]} ${s.certas} C · ${s.erradas} E · ${s.brancos} B` : linha === 'sem_tipo' ? 'Cronômetro' : NOMES_LINHA[linha],
      duracaoMin: s.duracaoMin
    })
  }
  for (const s of simulados.values()) s.detalhe = `Simulado · L ${s.c - s.e} em ${s.n}`
  return r
}

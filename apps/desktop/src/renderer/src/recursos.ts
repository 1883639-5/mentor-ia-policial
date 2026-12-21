// Versão web, tarefa 7 — o que existe só no app do Windows. Nenhuma tela pergunta "é web?": lê daqui.
import type { Recursos } from '../../shared/canais'

export const recursos = (): Recursos => window.pf.recursos

/** Chaves do localStorage: no Windows como sempre, na web com o prefixo do concurso/armazém local. */
export const chaveLocal = (nome: string): string => recursos().prefixoLocal + nome

export type EtapaDoComeco = 'Concurso' | 'Pastas' | 'Diagnóstico' | 'Régua e revisão'

export function etapasDoComeco(r: Recursos): EtapaDoComeco[] {
  return r.pastas ? ['Concurso', 'Pastas', 'Diagnóstico', 'Régua e revisão'] : ['Concurso', 'Diagnóstico', 'Régua e revisão']
}

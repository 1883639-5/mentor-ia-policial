// Canais IPC entre renderer e main (CLAUDE.md: o renderer só fala com o main por aqui).
import type {
  Bloco,
  Config,
  Disciplina,
  EntradaBateria,
  EntradaSimulado,
  ResumoBriefing,
  SessaoListada,
  SimuladoListado
} from '@pf/database'
import type { ResultadoBateria, ResultadoSimulado } from '@pf/core-engine'

export const CANAIS = {
  configLer: 'config:ler',
  configSalvar: 'config:salvar',
  editalLer: 'edital:ler',
  onboardingConcluir: 'onboarding:concluir',
  disponibilidadeLer: 'disponibilidade:ler',
  disponibilidadeSalvar: 'disponibilidade:salvar',
  niveisSalvar: 'niveis:salvar',
  bateriaRegistrar: 'bateria:registrar',
  tempoRegistrar: 'tempo:registrar',
  sessaoExcluir: 'sessao:excluir',
  ultimaDisciplina: 'sessao:ultima-disciplina',
  simuladoLancar: 'simulado:lancar',
  simuladoListar: 'simulado:listar',
  simuladoExcluir: 'simulado:excluir',
  briefing: 'briefing:resumo',
  backupAgora: 'backup:agora',
  escolherPasta: 'sistema:escolher-pasta',
  escolherArquivo: 'sistema:escolher-arquivo',
  abrirArquivo: 'sistema:abrir-arquivo'
} as const

export type Onboarding = {
  pastaMateriais: string
  pastaBackup: string
  regua: number
  niveis: Record<string, number>
  disponibilidade: number[]
}

export type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: string }

/** API exposta em window.pf pelo preload. */
export type ApiPf = {
  configLer(): Promise<Resposta<Config>>
  configSalvar(parcial: Partial<Config>): Promise<Resposta<Config>>
  editalLer(): Promise<Resposta<{ blocos: Bloco[]; disciplinas: Disciplina[] }>>
  onboardingConcluir(dados: Onboarding): Promise<Resposta<Config>>
  disponibilidadeLer(): Promise<Resposta<number[]>>
  disponibilidadeSalvar(minutos: number[]): Promise<Resposta<null>>
  niveisSalvar(niveis: Record<string, number>): Promise<Resposta<null>>
  bateriaRegistrar(e: EntradaBateria): Promise<Resposta<{ id: string; resultado: ResultadoBateria }>>
  tempoRegistrar(e: { disciplinaId: string; duracaoMin: number; iniciadaEm: string }): Promise<Resposta<{ id: string }>>
  sessaoExcluir(id: string): Promise<Resposta<null>>
  ultimaDisciplina(): Promise<Resposta<string | null>>
  simuladoLancar(e: EntradaSimulado): Promise<Resposta<{ id: string; resultado: ResultadoSimulado }>>
  simuladoListar(): Promise<Resposta<SimuladoListado[]>>
  simuladoExcluir(id: string): Promise<Resposta<null>>
  briefing(): Promise<Resposta<ResumoBriefing>>
  backupAgora(): Promise<Resposta<{ arquivo: string }>>
  escolherPasta(titulo: string): Promise<Resposta<string | null>>
  escolherArquivo(titulo: string): Promise<Resposta<string | null>>
  abrirArquivo(caminho: string): Promise<Resposta<null>>
  /** Ajusta a moldura nativa da janela ao tema. */
  temaMudou(tema: 'escuro' | 'claro'): void
}

export type { Bloco, Config, Disciplina, EntradaBateria, EntradaSimulado, ResumoBriefing, SessaoListada, SimuladoListado, ResultadoBateria, ResultadoSimulado }

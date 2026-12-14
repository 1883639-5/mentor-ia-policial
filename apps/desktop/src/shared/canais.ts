// Canais IPC entre renderer e main (CLAUDE.md: o renderer só fala com o main por aqui).
import type {
  Bloco,
  Config,
  Disciplina,
  EntradaBateria,
  EntradaSimulado,
  Alerta,
  Briefing2,
  ItemSemana,
  ReforcoCriado,
  ResumoBriefing,
  SessaoListada,
  Semana,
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
  abrirArquivo: 'sistema:abrir-arquivo',
  // Fase 2 — motor da mentoria
  semanaLer: 'semana:ler',
  metaRegerar: 'semana:regerar',
  itemMover: 'item:mover',
  itemConcluir: 'item:concluir',
  itemAdiar: 'item:adiar',
  briefingMotor: 'briefing:motor',
  alertasListar: 'alertas:listar',
  alertaCiente: 'alertas:ciente',
  dispensaveisAdiar: 'semana:adiar-dispensaveis'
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
  bateriaRegistrar(e: EntradaBateria): Promise<Resposta<{ id: string; resultado: ResultadoBateria; reforco: ReforcoCriado | null }>>
  tempoRegistrar(e: { disciplinaId: string; duracaoMin: number; iniciadaEm: string }): Promise<Resposta<{ id: string }>>
  sessaoExcluir(id: string): Promise<Resposta<null>>
  ultimaDisciplina(): Promise<Resposta<string | null>>
  simuladoLancar(e: EntradaSimulado): Promise<Resposta<{ id: string; resultado: ResultadoSimulado; reforcos: ReforcoCriado[] }>>
  simuladoListar(): Promise<Resposta<SimuladoListado[]>>
  simuladoExcluir(id: string): Promise<Resposta<null>>
  briefing(): Promise<Resposta<ResumoBriefing>>
  backupAgora(): Promise<Resposta<{ arquivo: string }>>
  escolherPasta(titulo: string): Promise<Resposta<string | null>>
  escolherArquivo(titulo: string): Promise<Resposta<string | null>>
  abrirArquivo(caminho: string): Promise<Resposta<null>>
  semanaLer(): Promise<Resposta<Semana>>
  metaRegerar(): Promise<Resposta<Semana>>
  /** data null devolve o item para a bandeja. Recusa com a mensagem da trava didática. */
  itemMover(id: string, data: string | null, ordem: number): Promise<Resposta<{ ok: true } | { ok: false; mensagem: string }>>
  itemConcluir(id: string, concluido: boolean): Promise<Resposta<null>>
  itemAdiar(id: string): Promise<Resposta<null>>
  briefingMotor(): Promise<Resposta<Briefing2>>
  alertasListar(): Promise<Resposta<Alerta[]>>
  alertaCiente(id: string): Promise<Resposta<null>>
  dispensaveisAdiar(): Promise<Resposta<number>>
  /** Chamado quando o motor muda algo (prazo, meta, alerta). Devolve a função que cancela. */
  aoMudarMotor(fn: () => void): () => void
  /** Ajusta a moldura nativa da janela ao tema. */
  temaMudou(tema: 'escuro' | 'claro'): void
}

export type { Alerta, Briefing2, ItemSemana, ReforcoCriado, Semana, Bloco, Config, Disciplina, EntradaBateria, EntradaSimulado, ResumoBriefing, SessaoListada, SimuladoListado, ResultadoBateria, ResultadoSimulado }

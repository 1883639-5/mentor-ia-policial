// Handlers IPC com validação zod (SPEC 11). Toda resposta é { ok, valor } ou { ok: false, erro }.
import { BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import {
  adiarDispensaveis,
  adiarItem,
  briefingDoMotor,
  concluirItem,
  gerarMetaSemanal,
  lerSemana,
  listarAlertas,
  marcarCiente,
  moverItem,
  reforcoDaBateria,
  reforcosDoSimuladoGravado,
  excluirSessao,
  excluirSimulado,
  lancarSimulado,
  lerConfig,
  lerDisponibilidade,
  listarBlocos,
  listarDisciplinas,
  listarSimulados,
  registrarBateria,
  registrarTempo,
  resumoBriefing,
  salvarConfig,
  salvarDisponibilidade,
  salvarNiveis,
  ultimaDisciplina,
  type Banco
} from '@pf/database'
import { diaDeEstudo } from '@pf/core-engine'
import { CANAIS } from '../shared/canais'
import { backupDiario } from './backup'
import type { Motor } from './motor'

const inteiro = z.number().int().min(0).max(10_000)
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const instante = z.iso.datetime()
const causas = z.partialRecord(z.enum(['desconhecimento', 'esquecimento', 'confusao_conceitual', 'interpretacao', 'falta_atencao', 'falta_tempo']), inteiro)

const esquemas = {
  config: z
    .object({
      pastaMateriais: z.string(),
      pastaBackup: z.string(),
      regua: z.number().min(0.3).max(0.95),
      tema: z.enum(['escuro', 'claro']),
      barraRecolhida: z.boolean()
    })
    .partial()
    .strict(),
  onboarding: z.object({
    pastaMateriais: z.string(),
    pastaBackup: z.string().min(1, 'Escolha a pasta de backup.'),
    regua: z.number().min(0.3).max(0.95),
    niveis: z.record(z.string(), z.number().int().min(1).max(4)),
    disponibilidade: z.array(z.number().int().min(0).max(1440)).length(7)
  }),
  bateria: z.object({
    disciplinaId: z.string().min(1),
    topicoId: z.string().nullable().optional(),
    certas: inteiro,
    erradas: inteiro,
    brancos: inteiro,
    revisouAntes: z.boolean(),
    gabarito: z.enum(['apos_cada', 'ao_final', 'nao_consultou']),
    causas,
    duracaoMin: z.number().int().min(0).max(1440),
    iniciadaEm: instante.optional(),
    source: z.enum(['cronometro', 'manual']).optional()
  }),
  tempo: z.object({ disciplinaId: z.string().min(1), duracaoMin: z.number().int().min(1).max(1440), iniciadaEm: instante }),
  simulado: z.object({
    titulo: z.string().max(200),
    data: dia,
    duracaoMin: z.number().int().min(0).max(1440).nullable().optional(),
    arquivo: z.string().nullable().optional(),
    linhas: z.array(z.object({ disciplinaId: z.string(), certas: inteiro, erradas: inteiro, brancos: inteiro, causas: causas.optional() })).max(50)
  }),
  id: z.string().min(1),
  minutos: z.array(z.number().int().min(0).max(1440)).length(7),
  niveis: z.record(z.string(), z.number().int().min(1).max(4)),
  texto: z.string().max(200)
}

function mensagem(e: unknown): string {
  if (e instanceof z.ZodError) return e.issues.map((i) => i.message).join(' ')
  return e instanceof Error ? e.message : String(e)
}

function lidar(canal: string, fn: (e: IpcMainInvokeEvent, ...args: unknown[]) => unknown): void {
  ipcMain.handle(canal, async (evento, ...args) => {
    try {
      const valor = await fn(evento, ...args)
      return { ok: true, valor: valor === undefined ? null : valor }
    } catch (e) {
      return { ok: false, erro: mensagem(e) }
    }
  })
}

export function registrarIpc(b: Banco, motor: Motor): void {
  const agora = (): string => new Date().toISOString()

  lidar(CANAIS.configLer, () => lerConfig(b))
  lidar(CANAIS.configSalvar, (_e, p) => salvarConfig(b, esquemas.config.parse(p)))
  lidar(CANAIS.editalLer, async () => ({ blocos: await listarBlocos(b), disciplinas: await listarDisciplinas(b) }))
  lidar(CANAIS.onboardingConcluir, async (_e, p) => {
    const d = esquemas.onboarding.parse(p)
    await salvarNiveis(b, d.niveis)
    await salvarDisponibilidade(b, d.disponibilidade)
    await salvarConfig(b, { pastaMateriais: d.pastaMateriais, pastaBackup: d.pastaBackup, regua: d.regua, onboardingConcluido: true, inicioUso: diaDeEstudo(agora()) })
    await backupDiario(b, agora())
    await motor.mudou('building_meta')
    return lerConfig(b)
  })
  lidar(CANAIS.disponibilidadeLer, () => lerDisponibilidade(b))
  lidar(CANAIS.disponibilidadeSalvar, async (_e, m) => {
    await salvarDisponibilidade(b, esquemas.minutos.parse(m))
    await motor.mudou()
  })
  lidar(CANAIS.niveisSalvar, (_e, n) => salvarNiveis(b, esquemas.niveis.parse(n)))
  lidar(CANAIS.bateriaRegistrar, async (_e, p) => {
    const t = agora()
    const s = await registrarBateria(b, esquemas.bateria.parse(p), t)
    const reforco = await reforcoDaBateria(b, s.id, t)
    await motor.mudou(reforco ? 'alert_reinforcement' : 'auditing_metrics')
    return { ...s, reforco }
  })
  lidar(CANAIS.tempoRegistrar, (_e, p) => registrarTempo(b, esquemas.tempo.parse(p), agora()))
  lidar(CANAIS.sessaoExcluir, (_e, id) => excluirSessao(b, esquemas.id.parse(id)))
  lidar(CANAIS.ultimaDisciplina, () => ultimaDisciplina(b))
  lidar(CANAIS.simuladoLancar, async (_e, p) => {
    const t = agora()
    const s = await lancarSimulado(b, esquemas.simulado.parse(p), t)
    const reforcos = await reforcosDoSimuladoGravado(b, s.id, t)
    await motor.mudou('auditing_metrics')
    return { ...s, reforcos }
  })
  lidar(CANAIS.simuladoListar, () => listarSimulados(b))
  lidar(CANAIS.simuladoExcluir, (_e, id) => excluirSimulado(b, esquemas.id.parse(id)))
  lidar(CANAIS.briefing, () => resumoBriefing(b, agora()))
  lidar(CANAIS.semanaLer, () => lerSemana(b, agora()))
  lidar(CANAIS.metaRegerar, async () => {
    await gerarMetaSemanal(b, agora(), true)
    await motor.mudou('building_meta')
    return lerSemana(b, agora())
  })
  lidar(CANAIS.itemMover, async (_e, id, data, ordem) => {
    const r = await moverItem(b, esquemas.id.parse(id), dia.nullable().parse(data), z.number().int().min(0).max(999).parse(ordem), agora())
    if (r.ok) await motor.mudou()
    return r
  })
  lidar(CANAIS.itemConcluir, async (_e, id, feito) => {
    await concluirItem(b, esquemas.id.parse(id), agora(), z.boolean().parse(feito))
    await motor.mudou()
  })
  lidar(CANAIS.itemAdiar, async (_e, id) => {
    await adiarItem(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.dispensaveisAdiar, async () => {
    const n = await adiarDispensaveis(b, agora())
    await motor.mudou()
    return n
  })
  lidar(CANAIS.briefingMotor, () => briefingDoMotor(b, agora()))
  lidar(CANAIS.alertasListar, () => listarAlertas(b))
  lidar(CANAIS.alertaCiente, async (_e, id) => {
    await marcarCiente(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.backupAgora, async () => {
    const r = await backupDiario(b, agora(), true)
    if (!r) throw new Error('Configure a pasta de backup em Configurações.')
    return { arquivo: r }
  })
  lidar(CANAIS.escolherPasta, async (e, t) => {
    const janela = BrowserWindow.fromWebContents(e.sender)
    const r = await dialog.showOpenDialog(janela!, { title: esquemas.texto.parse(t), properties: ['openDirectory', 'createDirectory'] })
    return r.canceled ? null : (r.filePaths[0] ?? null)
  })
  lidar(CANAIS.escolherArquivo, async (e, t) => {
    const janela = BrowserWindow.fromWebContents(e.sender)
    const cfg = await lerConfig(b)
    const r = await dialog.showOpenDialog(janela!, {
      title: esquemas.texto.parse(t),
      defaultPath: cfg.pastaMateriais || undefined,
      properties: ['openFile'],
      filters: [{ name: 'Documentos', extensions: ['pdf', 'docx'] }]
    })
    return r.canceled ? null : (r.filePaths[0] ?? null)
  })
  lidar(CANAIS.abrirArquivo, async (_e, caminho) => {
    const erro = await shell.openPath(z.string().min(1).parse(caminho))
    if (erro) throw new Error(erro)
  })
}

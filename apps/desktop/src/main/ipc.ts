// Handlers IPC com validação zod (SPEC 11). Toda resposta é { ok, valor } ou { ok: false, erro }.
import { BrowserWindow, dialog, ipcMain, nativeImage, shell, type IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import {
  adiarDispensaveis,
  adiarItem,
  lerAvaliacao,
  listarAvaliacoes,
  marcarAvaliacaoLida,
  porNaSemana,
  refazerAvaliacao,
  resumoMentor,
  ajustarCiclo,
  briefingDoMotor,
  criarPlanejamento,
  definirIncidencia,
  desfazerRegistroBloco,
  detalheDoBloco,
  editarItem,
  excluirItem,
  lerPlanejamento,
  definirDuracaoCronograma,
  encerrarEComecar,
  lerCalendario,
  lerSemanaCompleta,
  previaPlanejamento,
  ligarBateria,
  registrarBloco,
  concluirItem,
  gerarMetaSemanal,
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
  abrirBizu,
  adotarBizuDoBloco,
  bizuAntigoDoBloco,
  criarPagina,
  duplicarPagina,
  excluirPagina,
  listarBizus,
  errosPorAssunto,
  type Perfil,
  ordenarPaginas,
  salvarPagina,
  criarCard,
  editarCard,
  excluirCard,
  falsoDominioDaBateria,
  filaArena,
  listarCards,
  listarMudancasNivel,
  mudarStatusCard,
  progressoEdital,
  responderCard,
  resumoArena,
  buscarMateriais,
  editarSessao,
  listarHistorico,
  preverEdicao,
  preverEstorno,
  criarRascunhoDoCaderno,
  definirEtiquetas,
  estadoDoIndice,
  excluirNotaCorte,
  listarCaderno,
  listarErros,
  registrarErro,
  editarErro,
  excluirErro,
  MOTIVOS_ERRO,
  listarFavoritas,
  listarNotasCorte,
  marcarFavorita,
  painelBenchmark,
  painelDesempenho,
  painelErros,
  painelJornada,
  painelTipos,
  listarReforcosAbertos,
  salvarNotaCorte,
  escolherNivel,
  conferirConquistas,
  lerDesafios,
  aceitarDesafio,
  trocarDesafio,
  recusarDesafio,
  celebrarDesafio,
  type Medidas,
  type Banco
} from '@pf/database'
import { NIVEIS_MENTOR, TIPOS_SESSAO, diaDeEstudo } from '@pf/core-engine'
import { CANAIS } from '../shared/canais'
import { backupDiario } from './backup'
import { importarFlashcards, pastaDosFlashcards } from './flashcards'
import type { Indexador } from './indexador'
import type { Motor } from './motor'
import { exportarBizu, exportarCaderno } from './exportar'

const inteiro = z.number().int().min(0).max(10_000)
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const instante = z.iso.datetime()
const formato = z.enum(['ce', 'me'])
const causas = z.partialRecord(z.enum(['desconhecimento', 'esquecimento', 'confusao_conceitual', 'interpretacao', 'falta_atencao', 'falta_tempo']), inteiro)

const esquemas = {
  config: z
    .object({
      pastaMateriais: z.string(),
      pastaBackup: z.string(),
      regua: z.number().min(0.3).max(0.95),
      reguaMe: z.number().min(0.3).max(0.95),
      tema: z.enum(['escuro', 'claro']),
      cor: z.enum(['amarelo', 'azul']),
      versiculos: z.boolean(),
      nome: z.string().trim().max(30),
      avatar: z.enum(['pastor', 'onca', 'lobo', 'harpia', 'capivara', 'foto']),
      barraRecolhida: z.boolean(),
      pastaFlashcards: z.string(),
      pastaExportacao: z.string(),
      fimPrimeiraPassada: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
      contextoPessoal: z.string().max(1000)
    })
    .partial()
    .strict(),
  onboarding: z.object({
    pastaMateriais: z.string(),
    pastaBackup: z.string().min(1, 'Escolha a pasta de backup.'),
    regua: z.number().min(0.3).max(0.95),
    reguaMe: z.number().min(0.3).max(0.95).optional(),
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
    source: z.enum(['cronometro', 'manual']).optional(),
    formato: formato.optional(),
    tipo: z.enum(TIPOS_SESSAO).optional(),
    metaItemId: z.string().min(1).nullable().optional()
  }),
  planejamento: z
    .object({
      modo: z.enum(['cronograma', 'ciclo']),
      conteudo: z.enum(['mentor', 'livre']),
      disciplinas: z.array(z.string().min(1)).min(1).max(40),
      voltaMin: z.record(z.string(), z.number().int().min(30).max(10080)).optional(),
      blocoMin: z.number().int().min(60).max(180).nullable().optional(),
      maxMateriasDia: z.number().int().min(1).max(5).nullable().optional(),
      // a faixa (7 a 30) é conferida no banco, com a mensagem para a pessoa
      dias: z.number().optional()
    })
    .strict(),
  voltaMin: z.record(z.string(), z.number().int().min(30).max(10080)),
  bloco: z
    .object({
      itemId: z.string().min(1),
      minutos: z.number().int().min(1).max(1440),
      terminou: z.boolean(),
      iniciadaEm: instante.optional(),
      source: z.enum(['cronometro', 'manual']).optional(),
      disciplinaId: z.string().min(1).optional(),
      topicoId: z.string().min(1).nullable().optional(),
      tipo: z.enum(['teoria', 'revisao', 'mapeamento', 'lei_seca', 'questoes', 'teste', 'sos', 'livre']).optional()
    })
    .strict(),
  alteracaoItem: z
    .object({
      duracaoMin: z.number().int().min(1).max(1440),
      topicoId: z.string().min(1).nullable(),
      tipo: z.enum(['teoria', 'revisao', 'mapeamento', 'lei_seca', 'questoes', 'teste', 'sos', 'livre']),
      materialPath: z.string().max(1000).nullable()
    })
    .partial()
    .strict(),
  incidencia: z.enum(['alta', 'media', 'baixa']).nullable(),
  tempo: z.object({ disciplinaId: z.string().min(1), topicoId: z.string().min(1).nullable().optional(), duracaoMin: z.number().int().min(1).max(1440), iniciadaEm: instante, source: z.enum(['cronometro', 'manual']).optional(), tipo: z.enum(TIPOS_SESSAO).optional() }),
  tiposPeriodo: z.enum(['cronograma', 'mes', 'tudo']),
  simulado: z.object({
    titulo: z.string().max(200),
    data: dia,
    duracaoMin: z.number().int().min(0).max(1440).nullable().optional(),
    arquivo: z.string().nullable().optional(),
    formato: formato.optional(),
    linhas: z.array(z.object({ disciplinaId: z.string(), certas: inteiro, erradas: inteiro, brancos: inteiro, causas: causas.optional() })).max(50)
  }),
  id: z.string().min(1),
  duracaoNova: z.number().int().min(0).max(1440).nullable(),
  erro: z
    .object({
      disciplinaId: z.string().min(1),
      topicoId: z.string().nullable().optional(),
      motivo: z.enum(MOTIVOS_ERRO),
      enunciado: z.string().max(4000),
      respostaCerta: z.string().max(4000).nullable().optional(),
      anotacao: z.string().max(4000).nullable().optional()
    })
    .strict(),
  filtroErros: z
    .object({ disciplinaId: z.string().min(1).optional(), topicoId: z.string().min(1).optional(), motivo: z.enum(MOTIVOS_ERRO).optional(), ordem: z.enum(['recentes', 'antigos']).optional() })
    .strict(),
  minutos: z.array(z.number().int().min(0).max(1440)).length(7),
  niveis: z.record(z.string(), z.number().int().min(1).max(4)),
  texto: z.string().max(200),
  card: z
    .object({
      tipo: z.enum(['cebraspe', 'pergunta_resposta']),
      disciplinaId: z.string().min(1),
      topicoId: z.string().nullable().optional(),
      frente: z.string().max(4000),
      verso: z.string().max(8000).nullable().optional(),
      gabarito: z.enum(['C', 'E']).nullable().optional(),
      pegadinha: z.string().max(4000).nullable().optional(),
      fundamento: z.string().max(8000).nullable().optional(),
      fonteTexto: z.string().max(2000).nullable().optional()
    })
    .strict(),
  resposta: z.object({
    cardId: z.string().min(1),
    resposta: z.enum(['C', 'E']).optional(),
    confianca: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
    elapsedMs: z.number().int().min(0).max(86_400_000)
  }),
  filtroCards: z.object({ status: z.enum(['rascunho', 'ativo', 'suspenso', 'exportado_anki']).optional(), disciplinaId: z.string().optional(), busca: z.string().max(200).optional() }),
  bizuPagina: z.object({ titulo: z.string().max(200), conteudo: z.unknown() }).strict(),
  bizuNova: z.object({ titulo: z.string().max(200).optional() }).strict(),
  bizuOrdem: z.array(z.string().min(1)).max(1000),
  bizuExportar: z.object({ paginas: z.array(z.string().min(1)).min(1, 'Escolha ao menos uma página.').max(1000), folhaNova: z.boolean() }).strict(),
  bizuFiltro: z.object({ disciplinaId: z.string().optional(), topicoId: z.string().optional(), texto: z.string().max(200).optional() }).strict(),
  notaCorte: z.object({ ano: z.number().int(), cargo: z.string().min(1).max(100), notaLiquida: z.number(), obs: z.string().max(500).nullable().optional() }).strict(),
  etiquetas: z.array(z.string().max(40)).max(20),
  busca: z.string().max(200),
  filtroHistorico: z.object({ de: dia, ate: dia, disciplinaId: z.string().min(1).optional(), tipo: z.enum(['bateria', 'tempo', 'simulado']).optional() }).strict(),
  alteracaoSessao: z
    .object({
      disciplinaId: z.string().min(1),
      topicoId: z.string().min(1).nullable(),
      iniciadaEm: instante,
      duracaoMin: z.number().int().min(0).max(1440),
      certas: inteiro,
      erradas: inteiro,
      brancos: inteiro,
      revisouAntes: z.boolean(),
      gabarito: z.enum(['apos_cada', 'ao_final', 'nao_consultou']),
      causas,
      formato
    })
    .partial()
    .strict()
}

function mensagem(e: unknown): string {
  if (e instanceof z.ZodError) return e.issues.map((i) => i.message).join(' ')
  return e instanceof Error ? e.message : String(e)
}

/**
 * Registra os canais do perfil ativo (trocando os do anterior). Devolve a função que encerra: recusa chamadas novas
 * e espera as que estão em andamento, para o banco poder ser fechado.
 */
export function registrarIpc(b: Banco, motor: Motor, indexador: Indexador, pastaDeBackup: (base: string) => string, perfil: Perfil, medidas: () => Medidas[]): () => Promise<void> {
  const agora = (): string => new Date().toISOString()
  const emAndamento = new Set<Promise<unknown>>()
  let encerrado = false

  function lidar(canal: string, fn: (e: IpcMainInvokeEvent, ...args: unknown[]) => unknown): void {
    const responder = async (evento: IpcMainInvokeEvent, args: unknown[]) => {
      try {
        const valor = await fn(evento, ...args)
        return { ok: true, valor: valor === undefined ? null : valor }
      } catch (e) {
        return { ok: false, erro: mensagem(e) }
      }
    }
    ipcMain.removeHandler(canal)
    ipcMain.handle(canal, (evento, ...args) => {
      if (encerrado) return { ok: false, erro: 'Trocando de perfil.' }
      const p = responder(evento, args)
      emAndamento.add(p)
      void p.finally(() => emAndamento.delete(p))
      return p
    })
  }

  lidar(CANAIS.configLer, () => lerConfig(b))
  lidar(CANAIS.configSalvar, (_e, p) => salvarConfig(b, esquemas.config.parse(p)))
  lidar(CANAIS.editalLer, async () => ({ blocos: await listarBlocos(b), disciplinas: await listarDisciplinas(b) }))
  lidar(CANAIS.onboardingConcluir, async (_e, p) => {
    const d = esquemas.onboarding.parse(p)
    await salvarNiveis(b, d.niveis)
    await salvarDisponibilidade(b, d.disponibilidade)
    await salvarConfig(b, { pastaMateriais: d.pastaMateriais, pastaBackup: d.pastaBackup, regua: d.regua, ...(d.reguaMe !== undefined ? { reguaMe: d.reguaMe } : {}), onboardingConcluido: true, inicioUso: diaDeEstudo(agora()) })
    await backupDiario(b, agora(), false, pastaDeBackup)
    await motor.mudou()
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
    const { metaItemId, ...entrada } = esquemas.bateria.parse(p)
    const s = await registrarBateria(b, entrada, t)
    const blocoErro = metaItemId ? await ligarBateria(b, { itemId: metaItemId, minutos: Math.max(1, entrada.duracaoMin), sessaoId: s.id }, t) : undefined
    const reforco = await reforcoDaBateria(b, s.id, t)
    const falsoDominio = await falsoDominioDaBateria(b, s.id, t)
    await motor.mudou()
    return { ...s, reforco: falsoDominio?.reforco ?? reforco, falsoDominio, blocoErro }
  })
  lidar(CANAIS.tempoRegistrar, (_e, p) => registrarTempo(b, esquemas.tempo.parse(p), agora()))
  lidar(CANAIS.sessaoExcluir, async (_e, id) => {
    await excluirSessao(b, esquemas.id.parse(id), agora())
    // o card ligado pode ter voltado a ficar pendente ou expirado (6.15)
    await motor.mudou()
  })
  lidar(CANAIS.ultimaDisciplina, () => ultimaDisciplina(b))
  lidar(CANAIS.simuladoLancar, async (_e, p) => {
    const t = agora()
    const s = await lancarSimulado(b, esquemas.simulado.parse(p), t)
    const reforcos = await reforcosDoSimuladoGravado(b, s.id, t)
    await motor.mudou()
    return { ...s, reforcos }
  })
  lidar(CANAIS.simuladoListar, () => listarSimulados(b))
  lidar(CANAIS.simuladoExcluir, async (_e, id) => {
    await excluirSimulado(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.briefing, () => resumoBriefing(b, agora()))
  lidar(CANAIS.semanaLer, () => lerSemanaCompleta(b, agora()))
  lidar(CANAIS.calendarioLer, (_e, de, ate) => lerCalendario(b, dia.parse(de), dia.parse(ate), agora()))
  lidar(CANAIS.metaRegerar, async () => {
    await gerarMetaSemanal(b, agora(), true)
    await motor.mudou()
    return lerSemanaCompleta(b, agora())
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
  lidar(CANAIS.mentorResumo, () => resumoMentor(b, agora()))
  lidar(CANAIS.mentorEscolher, async (_e, nivel) => {
    await escolherNivel(b, z.enum(NIVEIS_MENTOR).parse(nivel), agora())
    return lerConfig(b)
  })
  lidar(CANAIS.conquistasConferir, () => conferirConquistas(b, medidas(), agora()))
  lidar(CANAIS.desafiosLer, () => lerDesafios(b, agora()))
  lidar(CANAIS.desafioAceitar, async (_e, id) => {
    await aceitarDesafio(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.desafioTrocar, (_e, id) => trocarDesafio(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.desafioRecusar, (_e, id) => recusarDesafio(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.desafioCelebrar, (_e, id) => celebrarDesafio(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.fotoEscolher, async (e) => {
    const janela = BrowserWindow.fromWebContents(e.sender)
    const r = await dialog.showOpenDialog(janela!, { title: 'Escolher sua foto', properties: ['openFile'], filters: [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg'] }] })
    if (r.canceled || !r.filePaths[0]) return lerConfig(b)
    const imagem = nativeImage.createFromPath(r.filePaths[0])
    if (imagem.isEmpty()) throw new Error('Não consegui abrir essa imagem. Use um arquivo PNG ou JPG.')
    // recorte quadrado no centro, pequeno o bastante para caber no banco
    const { width, height } = imagem.getSize()
    const lado = Math.min(width, height)
    const foto = imagem.crop({ x: Math.floor((width - lado) / 2), y: Math.floor((height - lado) / 2), width: lado, height: lado }).resize({ width: 240, height: 240, quality: 'best' })
    return salvarConfig(b, { avatar: 'foto', fotoAvatar: `data:image/jpeg;base64,${foto.toJPEG(85).toString('base64')}` })
  })
  lidar(CANAIS.avaliacaoLer, (_e, id) => lerAvaliacao(b, id === undefined ? undefined : esquemas.id.parse(id)))
  lidar(CANAIS.avaliacaoListar, () => listarAvaliacoes(b))
  lidar(CANAIS.avaliacaoLida, async (_e, id) => {
    marcarAvaliacaoLida(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.avaliacaoRefazer, async (_e, id) => {
    await refazerAvaliacao(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.avaliacaoPorNaSemana, async (_e, id, chave) => {
    const r = await porNaSemana(b, esquemas.id.parse(id), esquemas.id.parse(chave), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.planejamentoLer, () => lerPlanejamento(b, agora()))
  lidar(CANAIS.planejamentoPrevia, (_e, e) => previaPlanejamento(b, esquemas.planejamento.parse(e), agora()))
  lidar(CANAIS.cronogramaDuracao, (_e, dias) => definirDuracaoCronograma(b, z.number().parse(dias)))
  lidar(CANAIS.cronogramaEncerrar, async (_e, dias) => {
    await encerrarEComecar(b, z.number().parse(dias), agora())
    await motor.mudou()
    return lerSemanaCompleta(b, agora())
  })
  lidar(CANAIS.planejamentoCriar, async (_e, e) => {
    const r = await criarPlanejamento(b, esquemas.planejamento.parse(e), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.cicloAjustar, async (_e, v) => {
    await ajustarCiclo(b, esquemas.voltaMin.parse(v), agora())
    await motor.mudou()
  })
  lidar(CANAIS.blocoRegistrar, async (_e, e) => {
    const r = await registrarBloco(b, esquemas.bloco.parse(e), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.blocoDesfazer, async (_e, id) => {
    await desfazerRegistroBloco(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.blocoDetalhe, (_e, id) => detalheDoBloco(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.itemEditar, async (_e, id, alt) => {
    const r = await editarItem(b, esquemas.id.parse(id), esquemas.alteracaoItem.parse(alt), agora())
    if (r.ok) await motor.mudou()
    return r
  })
  lidar(CANAIS.itemExcluir, async (_e, id) => {
    await excluirItem(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.incidenciaDefinir, async (_e, id, nivel) => {
    await definirIncidencia(b, esquemas.id.parse(id), esquemas.incidencia.parse(nivel))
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
  // ---------- Fase 3 ----------
  lidar(CANAIS.arenaResumo, () => resumoArena(b, agora()))
  lidar(CANAIS.arenaFila, () => filaArena(b, agora()))
  lidar(CANAIS.arenaResponder, (_e, p) => responderCard(b, esquemas.resposta.parse(p), agora()))
  lidar(CANAIS.cardsListar, (_e, f) => listarCards(b, esquemas.filtroCards.parse(f ?? {})))
  lidar(CANAIS.cardCriar, (_e, p) => criarCard(b, { ...esquemas.card.parse(p), criadoPor: 'manual' }, agora()))
  lidar(CANAIS.cardEditar, (_e, id, alt) => editarCard(b, esquemas.id.parse(id), esquemas.card.partial().omit({ tipo: true }).parse(alt)))
  lidar(CANAIS.cardStatus, (_e, id, s) => mudarStatusCard(b, esquemas.id.parse(id), z.enum(['ativo', 'suspenso']).parse(s)))
  lidar(CANAIS.cardExcluir, (_e, id) => excluirCard(b, esquemas.id.parse(id)))
  lidar(CANAIS.flashcardsImportar, async () => {
    await motor.mudou()
    const r = await importarFlashcards(b, agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.flashcardsPasta, () => pastaDosFlashcards(b))
  lidar(CANAIS.editalProgresso, () => progressoEdital(b))
  lidar(CANAIS.mudancasNivel, () => listarMudancasNivel(b))
  lidar(CANAIS.bizuListar, (_e, f) => listarBizus(b, esquemas.bizuFiltro.parse(f)))
  lidar(CANAIS.bizuExportarPdf, async (_e, id, o) => {
    const bizu = await abrirBizu(b, esquemas.id.parse(id))
    return exportarBizu(bizu, esquemas.bizuExportar.parse(o), perfil, (await lerConfig(b)).pastaExportacao)
  })
  lidar(CANAIS.bizuAbrir, (_e, id) => abrirBizu(b, esquemas.id.parse(id)))
  lidar(CANAIS.bizuPaginaCriar, (_e, id, d) => criarPagina(b, esquemas.id.parse(id), esquemas.bizuNova.parse(d), agora()))
  lidar(CANAIS.bizuPaginaSalvar, (_e, id, d) => salvarPagina(b, esquemas.id.parse(id), esquemas.bizuPagina.parse(d) as { titulo: string; conteudo: unknown }, agora()))
  lidar(CANAIS.bizuPaginaDuplicar, (_e, id) => duplicarPagina(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.bizuPaginaExcluir, (_e, id) => excluirPagina(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.bizuPaginasOrdenar, (_e, id, ids) => ordenarPaginas(b, esquemas.id.parse(id), esquemas.bizuOrdem.parse(ids), agora()))
  lidar(CANAIS.bizuAntigoDoBloco, (_e, id) => bizuAntigoDoBloco(b, esquemas.id.parse(id)))
  lidar(CANAIS.bizuAdotarDoBloco, (_e, id, topico) => adotarBizuDoBloco(b, esquemas.id.parse(id), esquemas.id.parse(topico), agora()))
  lidar(CANAIS.painelBenchmark, () => painelBenchmark(b, agora()))
  lidar(CANAIS.painelDesempenho, (_e, f) => painelDesempenho(b, agora(), f === undefined || f === null ? undefined : formato.parse(f)))
  lidar(CANAIS.painelErros, () => painelErros(b, agora()))
  lidar(CANAIS.painelJornada, () => painelJornada(b, agora()))
  lidar(CANAIS.painelTipos, (_e, p) => painelTipos(b, esquemas.tiposPeriodo.parse(p), agora()))
  lidar(CANAIS.reforcosAbertos, () => listarReforcosAbertos(b, agora()))
  lidar(CANAIS.notasCorteListar, () => listarNotasCorte(b))
  lidar(CANAIS.notaCorteSalvar, (_e, p) => salvarNotaCorte(b, esquemas.notaCorte.parse(p), agora()))
  lidar(CANAIS.notaCorteExcluir, (_e, id) => excluirNotaCorte(b, esquemas.id.parse(id)))
  lidar(CANAIS.favoritasListar, (_e, t) => listarFavoritas(b, t === undefined ? undefined : z.string().max(40).parse(t)))
  lidar(CANAIS.favoritaMarcar, (_e, id, v) => marcarFavorita(b, esquemas.id.parse(id), z.boolean().parse(v)))
  lidar(CANAIS.favoritaEtiquetas, (_e, id, ets) => definirEtiquetas(b, esquemas.id.parse(id), esquemas.etiquetas.parse(ets)))
  lidar(CANAIS.materiaisBuscar, (_e, t, d) => buscarMateriais(b, esquemas.busca.parse(t), { disciplinaId: d === undefined ? undefined : esquemas.id.parse(d) }))
  lidar(CANAIS.materiaisEstado, async () => ({ indice: await estadoDoIndice(b), indexador: indexador.estado() }))
  lidar(CANAIS.materiaisReindexar, () => indexador.iniciar())
  lidar(CANAIS.cadernoListar, (_e, d) => listarCaderno(b, { disciplinaId: d === undefined ? undefined : esquemas.id.parse(d) }))
  lidar(CANAIS.cadernoRascunho, (_e, id) => criarRascunhoDoCaderno(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.errosExportarPdf, async (_e, d, t) => {
    const topicoId = t === null ? null : esquemas.id.parse(t)
    const erros = await errosPorAssunto(b, esquemas.id.parse(d), topicoId)
    return exportarCaderno(erros, topicoId !== null, perfil, (await lerConfig(b)).pastaExportacao, agora())
  })
  lidar(CANAIS.errosListar, (_e, f) => listarErros(b, esquemas.filtroErros.parse(f ?? {}), agora()))
  lidar(CANAIS.erroRegistrar, (_e, d) => registrarErro(b, esquemas.erro.parse(d), agora()))
  lidar(CANAIS.erroEditar, async (_e, id, d) => (await editarErro(b, esquemas.id.parse(id), esquemas.erro.parse(d)), null))
  lidar(CANAIS.erroExcluir, async (_e, id) => (await excluirErro(b, esquemas.id.parse(id)), null))
  lidar(CANAIS.historicoListar, (_e, f) => listarHistorico(b, esquemas.filtroHistorico.parse(f)))
  lidar(CANAIS.sessaoPrever, (_e, id, alt) => preverEdicao(b, esquemas.id.parse(id), esquemas.alteracaoSessao.parse(alt)))
  lidar(CANAIS.sessaoPreverEstorno, (_e, id, min) => preverEstorno(b, esquemas.id.parse(id), esquemas.duracaoNova.parse(min), agora()))
  lidar(CANAIS.sessaoEditar, async (_e, id, alt) => {
    const t = agora()
    const r = await editarSessao(b, esquemas.id.parse(id), esquemas.alteracaoSessao.parse(alt), t)
    await motor.mudou()
    return r
  })
  lidar(CANAIS.backupAgora, async () => {
    const r = await backupDiario(b, agora(), true, pastaDeBackup)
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

  return async () => {
    encerrado = true
    await Promise.allSettled([...emAndamento])
  }
}

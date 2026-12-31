// Os canais comuns ao Windows e à web, com validação zod (SPEC 11). Toda resposta é { ok, valor } ou { ok: false, erro }.
import { z } from 'zod'
import { BICHOS_AVATAR, blocoValido, lerDossie } from '@pf/core-engine'
import {
  adiarDispensaveis,
  adiarItem,
  lerAvaliacao,
  listarAvaliacoes,
  marcarAvaliacaoLida,
  porNaSemana,
  refazerAvaliacao,
  resumoMentor,
  adicionarEstudo,
  ajustarCiclo,
  baixarEstudo,
  baixarEstudoMisto,
  desfazerBaixaDoEstudo,
  salvarVolta,
  briefingDoMotor,
  criarPlanejamento,
  definirIncidencia,
  type Edital,
  guardarDossie,
  lerDossieGuardado,
  retirarDossie,
  desfazerRegistroBloco,
  detalheDoBloco,
  editarItem,
  excluirItem,
  lerPlanejamento,
  definirDuracaoCronograma,
  encerrarEComecar,
  gravarAgenda,
  lerAgenda,
  lerCalendario,
  lerSemanaCompleta,
  lerDetalhesCronograma,
  lerMural,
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
  lerTempo,
  listarBlocos,
  listarDisciplinas,
  listarSimulados,
  registrarBateria,
  registrarEstudoMisto,
  registrarTempo,
  anotarSessao,
  ultimaAnotacao,
  resumoBriefing,
  salvarConfig,
  salvarDisponibilidade,
  salvarTempo,
  trocarItens,
  trocaveisCom,
  salvarNiveis,
  ultimaDisciplina,
  abrirBizu,
  adotarBizuDoBloco,
  bizuAntigoDoBloco,
  criarPagina,
  duplicarPagina,
  excluirPagina,
  listarBizus,
  ordenarPaginas,
  salvarPagina,
  criarCard,
  editarCard,
  excluirCard,
  falsoDominioDaBateria,
  filaArena,
  tirarDaFila,
  devolverCard,
  corrigirCard,
  estatisticaDaArena,
  lerBaralhos,
  ligarAssunto,
  liberarAssunto,
  MOTIVOS_DE_SAIDA,
  type Pacotes,
  listarCards,
  listarMudancasNivel,
  mudarStatusCard,
  progressoEdital,
  responderCard,
  resumoArena,
  editarSessao,
  listarHistorico,
  preverEdicao,
  preverEstorno,
  marcarRevisoes,
  revisoesDoAssunto,
  definirEtiquetas,
  excluirNotaCorte,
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
  previaDaTroca,
  trocarMentor,
  conferirConquistas,
  lerDesafios,
  aceitarDesafio,
  trocarDesafio,
  recusarDesafio,
  celebrarDesafio,
  acrescentarExtras,
  renomearExtra,
  lerExclusaoExtra,
  excluirExtra,
  acrescentarAssuntos,
  renomearAssunto,
  excluirAssunto,
  restaurarAssunto,
  definirSituacao,
  type Baixa,
  type Medidas,
  type Banco,
  type Config
} from '@pf/database/web'
import { NIVEIS_MENTOR, SITUACOES, TIPOS_SESSAO, diaDeEstudo } from '@pf/core-engine'
import { CANAIS, type Canal, type Resposta, type Tratador, type Tratadores } from './canais'
import { assuntosDaFonte, exigirForaDoEdital, lerCatalogo } from './catalogo'
import { conferirDossie } from './dossie'
import type { Motor } from './motor'

// as mensagens que o zod monta sozinho também aparecem na tela
z.config(z.locales.pt())

const inteiro = z.number().int().min(0).max(10_000)
const TIPO_ATIVIDADE = z.enum(['teoria', 'revisao', 'mapeamento', 'lei_seca', 'questoes', 'teste', 'sos', 'livre'])
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const instante = z.iso.datetime()
const formato = z.enum(['ce', 'me'])
const causas = z.partialRecord(z.enum(['desconhecimento', 'esquecimento', 'confusao_conceitual', 'interpretacao', 'falta_atencao', 'falta_tempo']), inteiro)
// 6.39: os limites são da regra; aqui só a forma
const paginaInformada = z.number().int().nullable()
const anotacao = z.object({ paginaDe: paginaInformada, paginaAte: paginaInformada, paginas: paginaInformada, observacao: z.string().max(2000).nullable() }).partial().strict()

const minutosDaSemana = z.array(z.number().int().min(0).max(1440)).length(7)
const minutoDoDia = z.number().int().min(0).max(1440)
/** 6.31: a forma; a ordem, o tamanho e os cruzamentos são conferidos no banco, com a mensagem para a pessoa */
const tempoDisponivel = z.object({ ativo: z.boolean(), faixas: z.array(z.array(z.tuple([minutoDoDia, minutoDoDia])).max(4)).length(7), minutos: minutosDaSemana }).strict()

/** 6.32: campo desconhecido é recusado, para nada como uma chave de acesso chegar ao banco */
const agenda = z
  .object({
    calendario: z.string().min(1).max(300).nullable(),
    opcoes: z.object({ cor: z.number().int().min(1).max(11).nullable(), lembrete: z.literal([0, 5, 10, 15, 30]), arena: z.boolean(), revisoes: z.boolean() }).strict(),
    enviado: z.object({ em: instante, ate: dia, dias: z.record(dia, z.string().max(20)) }).strict().nullable()
  })
  .partial()
  .strict()

const revisoes = z.object({ datas: z.array(dia).max(5), minutos: z.number().int() }).strict()

export const esquemas = {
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
      avatar: z.enum([...BICHOS_AVATAR, 'foto']),
      barraRecolhida: z.boolean(),
      pastaFlashcards: z.string(),
      pastaExportacao: z.string(),
      fimPrimeiraPassada: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
      contextoPessoal: z.string().max(1000),
      // 6.36: zero novos por dia deixa só as revisões
      novosPorDia: z.number().int().min(0).max(100),
      arenaMinDia: z.number().int().min(5).max(120),
      arenaReserva: z.boolean()
    })
    .partial()
    .strict(),
  onboarding: z.object({
    pastaMateriais: z.string(),
    pastaBackup: z.string().min(1, 'Escolha a pasta de backup.'),
    regua: z.number().min(0.3).max(0.95),
    reguaMe: z.number().min(0.3).max(0.95).optional(),
    niveis: z.record(z.string(), z.number().int().min(1).max(4)),
    disponibilidade: minutosDaSemana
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
    metaItemId: z.string().min(1).nullable().optional(),
    blocoId: z.string().min(1).nullable().optional(),
    revisoes: revisoes.optional(),
    anotacao: anotacao.optional(),
    /** 6.42: com ele, o registro é misto e `duracaoMin` é o tempo em questões */
    teoriaMin: z.number().int().min(1).max(1439).optional()
  }),
  planejamento: z
    .object({
      modo: z.enum(['cronograma', 'ciclo']),
      conteudo: z.enum(['mentor', 'livre']),
      disciplinas: z.array(z.string().min(1)).min(1).max(40),
      voltaMin: z.record(z.string(), z.number().int().min(30).max(10080)).optional(),
      blocos: z.record(z.string(), z.number().int().min(0).max(300)).optional(),
      blocoMin: z.number().int().refine(blocoValido).nullable().optional(),
      maxMateriasDia: z.number().int().min(1).max(5).nullable().optional(),
      // a faixa (7 a 30) é conferida no banco, com a mensagem para a pessoa
      dias: z.number().optional(),
      tempo: tempoDisponivel.optional(),
      // a faixa (5 a 120) é conferida no banco, com a mensagem para a pessoa
      arena: z.object({ reserva: z.boolean(), minutos: z.number() }).strict().optional(),
      // a faixa (5 a 50, de 5 em 5) é conferida no banco, com a mensagem para a pessoa
      fatiaExtras: z.number().optional()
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
      tipo: z.enum(['teoria', 'revisao', 'mapeamento', 'lei_seca', 'questoes', 'teste', 'sos', 'livre']).optional(),
      revisoes: revisoes.optional(),
      anotacao: anotacao.optional()
    })
    .strict(),
  sessaoIds: z.array(z.string().min(1)).min(1).max(50),
  novoEstudo: z
    .object({
      disciplinaId: z.string().min(1),
      topicoId: z.string().min(1).nullable(),
      tipo: TIPO_ATIVIDADE,
      duracaoMin: z.number().int(),
      lugar: z.discriminatedUnion('em', [z.object({ em: z.literal('dia'), data: dia }), z.object({ em: z.literal('bandeja') }), z.object({ em: z.literal('volta'), depoisDe: z.string().min(1).nullable() })]),
      confirmado: z.boolean().optional()
    })
    .strict(),
  volta: z
    .object({
      volta: z.number().int(),
      sessoes: z.array(z.object({ ids: z.array(z.string().min(1)).max(10), disciplinaId: z.string().min(1), minutos: z.number() }).strict()).max(500),
      excluidos: z.array(z.string().min(1)).max(1000),
      repetir: z.boolean().optional()
    })
    .strict(),
  alteracaoItem: z
    .object({
      disciplinaId: z.string().min(1),
      confirmado: z.boolean(),
      duracaoMin: z.number().int().min(1).max(1440),
      topicoId: z.string().min(1).nullable(),
      tipo: TIPO_ATIVIDADE,
      materialPath: z.string().max(1000).nullable()
    })
    .partial()
    .strict(),
  incidencia: z.enum(['alta', 'media', 'baixa']).nullable(),
  // nome, nível e quantidade de matérias são conferidos no banco, com a mensagem para a pessoa
  extras: z.array(z.object({ nome: z.string().max(200), nivel: z.number(), fonte: z.string().min(1).nullable() }).strict()).min(1).max(100),
  nomeDeExtra: z.string().max(200),
  /** uma lista de assuntos colada, um por linha */
  listaDeAssuntos: z.string().max(100_000),
  tituloDeAssunto: z.string().max(1000),
  tempo: z.object({ disciplinaId: z.string().min(1), topicoId: z.string().min(1).nullable().optional(), duracaoMin: z.number().int().min(1).max(1440), iniciadaEm: instante, source: z.enum(['cronometro', 'manual']).optional(), tipo: z.enum(TIPOS_SESSAO).optional(), revisoes: revisoes.optional(), anotacao: anotacao.optional(), blocoId: z.string().min(1).nullable().optional() }),
  marcarRevisoes: z.object({ sessaoId: z.string().min(1), topicoId: z.string().min(1).nullable().optional(), pedido: revisoes }).strict(),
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
  minutos: minutosDaSemana,
  tempoDisponivel,
  agenda,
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
    // Certo e Errado, ou a letra da múltipla escolha: qual vale para o card quem confere é o banco
    resposta: z.enum(['A', 'B', 'C', 'D', 'E']).optional(),
    confianca: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
    elapsedMs: z.number().int().min(0).max(86_400_000)
  }),
  saida: z.object({ motivo: z.enum(MOTIVOS_DE_SAIDA), nota: z.string().max(500).optional() }).strict(),
  correcao: z.object({ frente: z.string().max(50_000), verso: z.string().max(50_000), gabarito: z.enum(['A', 'B', 'C', 'D', 'E']).nullable() }).strict(),
  periodoDaArena: z.literal([7, 30]).nullable(),
  ligacao: z.object({ disciplinaId: z.string().min(1).nullable(), topicos: z.array(z.string().min(1)).max(100) }).strict(),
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
      formato,
      anotacao
    })
    .partial()
    .strict()
}

function mensagem(e: unknown): string {
  if (e instanceof z.ZodError) return e.issues.map((i) => i.message).join(' ')
  return e instanceof Error ? e.message : String(e)
}

/** Executa um tratador e embrulha o resultado para a tela. */
export async function responder(fn: () => unknown): Promise<Resposta<unknown>> {
  try {
    const valor = await fn()
    return { ok: true, valor: valor === undefined ? null : valor }
  } catch (e) {
    return { ok: false, erro: mensagem(e) }
  }
}

const TAMANHO_DA_FOTO = 200 * 1024

/** Guarda a foto já recortada pelo app (240 × 240). Só JPEG: um SVG poderia trazer código. */
export async function salvarFoto(b: Banco, dataUrl: unknown): Promise<Config> {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/jpeg;base64,')) throw new Error('Não consegui usar essa imagem. Escolha um arquivo PNG ou JPG.')
  if (dataUrl.length > TAMANHO_DA_FOTO) throw new Error('A foto passou de 200 KB. Escolha uma imagem menor.')
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(dataUrl.slice(dataUrl.indexOf(',') + 1))) throw new Error('Não consegui usar essa imagem. Escolha um arquivo PNG ou JPG.')
  return salvarConfig(b, { avatar: 'foto', fotoAvatar: dataUrl })
}

export type OpcoesDosTratadores = {
  b: Banco
  motor: Motor
  /** números de todos os concursos da pessoa, para as conquistas */
  medidas(): Medidas[] | Promise<Medidas[]>
  /** o concurso aberto; o dossiê importado é conferido com o edital dele (6.26) */
  concurso: { id: string; edital: Edital; sigla?: string }
  exigePastaDeBackup: boolean
  /** 6.36: o texto dos baralhos que estão neste aparelho, do concurso aberto */
  pacotes?(): Promise<Pacotes>
  /** roda com o começo do uso já gravado, antes do ciclo do motor (no Windows, o primeiro backup) */
  depoisDoOnboarding?(): Promise<void>
  agora?(): string
}

/** Todos os canais que funcionam igual nos dois apps, para o banco dado. */
/** O estudo já está gravado: se a baixa falhar, ele fica avulso, e a tela não manda registrar de novo. */
async function darBaixaSemFalhar(baixar: () => Promise<Baixa | null>): Promise<Baixa | null> {
  try {
    return await baixar()
  } catch (erro) {
    console.error('baixa automática:', erro)
    return null
  }
}

export function criarTratadores({ b, motor, medidas, concurso, exigePastaDeBackup, pacotes = async () => new Map(), depoisDoOnboarding, agora = () => new Date().toISOString() }: OpcoesDosTratadores): Tratadores {
  const t: Tratadores = {}
  const lidar = (canal: Canal, fn: Tratador): void => {
    t[canal] = fn
  }

  lidar(CANAIS.configLer, () => lerConfig(b))
  lidar(CANAIS.configSalvar, (p) => salvarConfig(b, esquemas.config.parse(p)))
  lidar(CANAIS.editalLer, async () => ({ blocos: await listarBlocos(b), disciplinas: await listarDisciplinas(b) }))
  lidar(CANAIS.onboardingConcluir, async (p) => {
    const d = (exigePastaDeBackup ? esquemas.onboarding : esquemas.onboarding.extend({ pastaBackup: z.string() })).parse(p)
    await salvarNiveis(b, d.niveis)
    await salvarDisponibilidade(b, d.disponibilidade)
    await salvarConfig(b, { pastaMateriais: d.pastaMateriais, pastaBackup: d.pastaBackup, regua: d.regua, ...(d.reguaMe !== undefined ? { reguaMe: d.reguaMe } : {}), onboardingConcluido: true, inicioUso: diaDeEstudo(agora()) })
    await depoisDoOnboarding?.()
    await motor.mudou()
    return lerConfig(b)
  })
  lidar(CANAIS.disponibilidadeLer, () => lerDisponibilidade(b))
  lidar(CANAIS.disponibilidadeSalvar, async (m) => {
    await salvarDisponibilidade(b, esquemas.minutos.parse(m))
    await motor.mudou()
  })
  lidar(CANAIS.tempoLer, () => lerTempo(b))
  lidar(CANAIS.tempoSalvar, async (t) => {
    const r = await salvarTempo(b, esquemas.tempoDisponivel.parse(t), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.niveisSalvar, (n) => salvarNiveis(b, esquemas.niveis.parse(n)))
  lidar(CANAIS.bateriaRegistrar, async (p) => {
    const t = agora()
    const { metaItemId, blocoId, teoriaMin, ...entrada } = esquemas.bateria.parse(p)
    if (teoriaMin && metaItemId) throw new Error('Teoria + questões não se liga a um card.')
    const misto = teoriaMin ? await registrarEstudoMisto(b, { ...entrada, teoriaMin }, t) : null
    const s = misto ?? (await registrarBateria(b, entrada, t))
    const blocoErro = metaItemId ? await ligarBateria(b, { itemId: metaItemId, minutos: Math.max(1, entrada.duracaoMin), sessaoId: s.id }, t) : undefined
    const baixa = metaItemId
      ? null
      : await darBaixaSemFalhar(() => (misto ? baixarEstudoMisto(b, { questoesId: misto.id, teoriaId: misto.teoriaId }, t, blocoId ?? null) : baixarEstudo(b, s.id, t, blocoId ?? null)))
    const reforco = await reforcoDaBateria(b, s.id, t)
    const falsoDominio = await falsoDominioDaBateria(b, s.id, t)
    await motor.mudou()
    return { ...s, reforco: falsoDominio?.reforco ?? reforco, falsoDominio, blocoErro, baixa }
  })
  lidar(CANAIS.tempoRegistrar, async (p) => {
    const { blocoId, ...entrada } = esquemas.tempo.parse(p)
    const t = agora()
    const s = await registrarTempo(b, entrada, t)
    const baixa = await darBaixaSemFalhar(() => baixarEstudo(b, s.id, t, blocoId ?? null))
    // 6.4: com revisões marcadas, o calendário e Hoje mudaram
    if (entrada.revisoes || baixa) await motor.mudou()
    return { ...s, baixa }
  })
  lidar(CANAIS.revisoesMarcar, async (e) => {
    const r = await marcarRevisoes(b, esquemas.marcarRevisoes.parse(e), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.sessaoAnotar, async (id, a, topicoId) => {
    const r = anotarSessao(b, esquemas.id.parse(id), anotacao.parse(a), esquemas.id.nullish().parse(topicoId))
    await motor.mudou()
    return r
  })
  lidar(CANAIS.anotacaoUltima, (disciplinaId, topicoId) => ultimaAnotacao(b, { disciplinaId: esquemas.id.parse(disciplinaId), topicoId: esquemas.id.nullable().parse(topicoId) }))
  lidar(CANAIS.revisoesDoAssunto, (disciplinaId, topicoId) => revisoesDoAssunto(b, { disciplinaId: esquemas.id.parse(disciplinaId), topicoId: esquemas.id.nullable().parse(topicoId) }))
  lidar(CANAIS.sessaoExcluir, async (id) => {
    await excluirSessao(b, esquemas.id.parse(id), agora())
    // o card ligado pode ter voltado a ficar pendente ou expirado (6.15)
    await motor.mudou()
  })
  lidar(CANAIS.ultimaDisciplina, () => ultimaDisciplina(b))
  lidar(CANAIS.simuladoLancar, async (p) => {
    const t = agora()
    const s = await lancarSimulado(b, esquemas.simulado.parse(p), t)
    const reforcos = await reforcosDoSimuladoGravado(b, s.id, t)
    await motor.mudou()
    return { ...s, reforcos }
  })
  lidar(CANAIS.simuladoListar, () => listarSimulados(b))
  lidar(CANAIS.simuladoExcluir, async (id) => {
    await excluirSimulado(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.briefing, () => resumoBriefing(b, agora()))
  lidar(CANAIS.semanaLer, () => lerSemanaCompleta(b, agora()))
  lidar(CANAIS.calendarioLer, (de, ate) => lerCalendario(b, dia.parse(de), dia.parse(ate), agora()))
  lidar(CANAIS.agendaLer, async (endereco) => ({ ...(await lerAgenda(b, z.url().max(200).parse(endereco), agora())), sigla: concurso.sigla ?? '' }))
  lidar(CANAIS.agendaGravar, (m) => gravarAgenda(b, esquemas.agenda.parse(m)))
  lidar(CANAIS.metaRegerar, async () => {
    await gerarMetaSemanal(b, agora(), true)
    await motor.mudou()
    return lerSemanaCompleta(b, agora())
  })
  lidar(CANAIS.itemMover, async (id, data, ordem, confirmado) => {
    const r = await moverItem(b, esquemas.id.parse(id), dia.nullable().parse(data), z.number().int().min(0).max(999).parse(ordem), agora(), z.boolean().optional().parse(confirmado))
    if (r.ok) await motor.mudou()
    return r
  })
  lidar(CANAIS.itensTrocar, async (id, comId) => {
    const r = await trocarItens(b, esquemas.id.parse(id), esquemas.id.parse(comId), agora())
    if (r.ok) await motor.mudou()
    return r
  })
  lidar(CANAIS.itensTrocaveis, (id) => trocaveisCom(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.itemConcluir, async (id, feito) => {
    await concluirItem(b, esquemas.id.parse(id), agora(), z.boolean().parse(feito))
    await motor.mudou()
  })
  lidar(CANAIS.mentorResumo, () => resumoMentor(b, agora()))
  lidar(CANAIS.mentorEscolher, async (nivel, quando) => {
    await trocarMentor(b, z.enum(NIVEIS_MENTOR).parse(nivel), z.enum(['agora', 'fim']).parse(quando), agora())
    await motor.mudou()
    return lerConfig(b)
  })
  lidar(CANAIS.mentorPrevia, (nivel) => previaDaTroca(b, z.enum(NIVEIS_MENTOR).parse(nivel), agora()))
  lidar(CANAIS.conquistasConferir, async () => conferirConquistas(b, await medidas(), agora()))
  lidar(CANAIS.desafiosLer, () => lerDesafios(b, agora()))
  lidar(CANAIS.desafioAceitar, async (id) => {
    await aceitarDesafio(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.desafioTrocar, (id) => trocarDesafio(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.desafioRecusar, (id) => recusarDesafio(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.desafioCelebrar, (id) => celebrarDesafio(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.avaliacaoLer, (id) => lerAvaliacao(b, id === undefined ? undefined : esquemas.id.parse(id)))
  lidar(CANAIS.avaliacaoListar, () => listarAvaliacoes(b))
  lidar(CANAIS.avaliacaoLida, async (id) => {
    marcarAvaliacaoLida(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.avaliacaoRefazer, async (id) => {
    await refazerAvaliacao(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.avaliacaoPorNaSemana, async (id, chave) => {
    const r = await porNaSemana(b, esquemas.id.parse(id), esquemas.id.parse(chave), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.planejamentoLer, () => lerPlanejamento(b, agora()))
  lidar(CANAIS.planejamentoPrevia, (e) => previaPlanejamento(b, esquemas.planejamento.parse(e), agora()))
  lidar(CANAIS.cronogramaDuracao, (dias) => definirDuracaoCronograma(b, z.number().parse(dias)))
  lidar(CANAIS.cronogramaEncerrar, async (dias) => {
    await encerrarEComecar(b, z.number().parse(dias), agora())
    await motor.mudou()
    return lerSemanaCompleta(b, agora())
  })
  lidar(CANAIS.planejamentoCriar, async (e) => {
    const r = await criarPlanejamento(b, esquemas.planejamento.parse(e), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.cronogramaDetalhes, () => lerDetalhesCronograma(b, agora()))
  lidar(CANAIS.muralLer, () => lerMural(b, agora()))
  lidar(CANAIS.cicloAjustar, async (v) => {
    await ajustarCiclo(b, esquemas.voltaMin.parse(v), agora())
    await motor.mudou()
  })
  lidar(CANAIS.blocoRegistrar, async (e) => {
    const r = await registrarBloco(b, esquemas.bloco.parse(e), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.blocoDesfazer, async (id) => {
    await desfazerRegistroBloco(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.blocoDetalhe, (id) => detalheDoBloco(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.itemEditar, async (id, alt) => {
    const r = await editarItem(b, esquemas.id.parse(id), esquemas.alteracaoItem.parse(alt), agora())
    if (r.ok) await motor.mudou()
    return r
  })
  lidar(CANAIS.itemExcluir, async (id) => {
    await excluirItem(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  lidar(CANAIS.estudoAdicionar, async (e) => {
    const r = await adicionarEstudo(b, esquemas.novoEstudo.parse(e), agora())
    if (r.ok) await motor.mudou()
    return r
  })
  lidar(CANAIS.voltaSalvar, async (e) => {
    const r = await salvarVolta(b, esquemas.volta.parse(e), agora())
    if (r.ok) await motor.mudou()
    return r
  })
  lidar(CANAIS.baixaDesfazer, async (ids) => {
    await desfazerBaixaDoEstudo(b, esquemas.sessaoIds.parse(ids), agora())
    await motor.mudou()
  })
  lidar(CANAIS.baixaRetroativaVista, async () => {
    await salvarConfig(b, { baixaRetroativa: -1 })
  })
  lidar(CANAIS.incidenciaDefinir, async (id, nivel) => {
    await definirIncidencia(b, esquemas.id.parse(id), esquemas.incidencia.parse(nivel))
    await motor.mudou()
  })
  lidar(CANAIS.catalogoLer, () => lerCatalogo(concurso.edital))
  lidar(CANAIS.extrasAcrescentar, async (lista) => {
    // nomes e assuntos são conferidos todos antes de gravar: uma recusa não deixa nada pela metade
    const novas = esquemas.extras.parse(lista).map(({ nome, nivel, fonte }) => {
      exigirForaDoEdital(concurso.edital, nome)
      return { nome, nivel, assuntos: fonte ? assuntosDaFonte(nome, fonte) : [] }
    })
    const ids = await acrescentarExtras(b, novas, agora())
    await motor.mudou()
    return ids
  })
  lidar(CANAIS.extraRenomear, async (id, nome) => {
    const novo = esquemas.nomeDeExtra.parse(nome)
    exigirForaDoEdital(concurso.edital, novo)
    await renomearExtra(b, esquemas.id.parse(id), novo)
    await motor.mudou()
  })
  lidar(CANAIS.extraExclusao, (id) => lerExclusaoExtra(b, esquemas.id.parse(id)))
  lidar(CANAIS.extraExcluir, async (id) => {
    const r = await excluirExtra(b, esquemas.id.parse(id), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.assuntosAcrescentar, async (id, texto) => {
    // lista colada de outro lugar costuma vir com marcadores
    const linhas = esquemas.listaDeAssuntos
      .parse(texto)
      .split(/\r?\n/)
      .map((l) => l.replace(/^[\s•-]+/, ''))
    const r = await acrescentarAssuntos(b, esquemas.id.parse(id), linhas, agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.assuntoRenomear, async (id, titulo) => {
    await renomearAssunto(b, esquemas.id.parse(id), esquemas.tituloDeAssunto.parse(titulo))
    await motor.mudou()
  })
  lidar(CANAIS.assuntoExcluir, async (id) => {
    const r = await excluirAssunto(b, esquemas.id.parse(id), agora())
    await motor.mudou()
    return r
  })
  lidar(CANAIS.situacaoDefinir, async (id, situacao) => {
    await definirSituacao(b, esquemas.id.parse(id), z.enum(SITUACOES).parse(situacao), agora())
    await motor.mudou()
  })
  lidar(CANAIS.assuntoRestaurar, async (id) => {
    await restaurarAssunto(b, esquemas.id.parse(id))
    await motor.mudou()
  })
  lidar(CANAIS.dossieConferir, (texto) => conferirDossie(z.string().parse(texto), concurso, lerDossieGuardado(b)?.dossie ?? null))
  lidar(CANAIS.dossieGuardar, async (texto) => {
    const r = lerDossie(z.string().parse(texto), concurso.id, concurso.edital)
    if (!r.ok) throw new Error(r.erros.join(' '))
    await guardarDossie(b, concurso.edital, r.dossie, agora())
    await motor.mudou()
  })
  lidar(CANAIS.dossieRetirar, async () => {
    await retirarDossie(b, concurso.edital)
    await motor.mudou()
  })
  lidar(CANAIS.itemAdiar, async (id) => {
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
  lidar(CANAIS.alertaCiente, async (id) => {
    await marcarCiente(b, esquemas.id.parse(id), agora())
    await motor.mudou()
  })
  // ---------- Fase 3 ----------
  lidar(CANAIS.arenaResumo, () => resumoArena(b, agora()))
  lidar(CANAIS.arenaFila, async () => filaArena(b, agora(), await pacotes()))
  lidar(CANAIS.arenaResponder, async (p) => responderCard(b, esquemas.resposta.parse(p), agora(), await pacotes()))
  lidar(CANAIS.arenaTirar, async (id, s) => tirarDaFila(b, esquemas.id.parse(id), esquemas.saida.parse(s), agora(), await pacotes()))
  lidar(CANAIS.arenaDevolver, (id) => devolverCard(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.arenaEstatistica, (periodo) => estatisticaDaArena(b, esquemas.periodoDaArena.parse(periodo), agora()))
  lidar(CANAIS.cardCorrigir, async (id, c) => corrigirCard(b, esquemas.id.parse(id), esquemas.correcao.parse(c), agora(), await pacotes()))
  lidar(CANAIS.baralhosLer, () => lerBaralhos(b))
  lidar(CANAIS.baralhoLigar, (id, l) => ligarAssunto(b, esquemas.id.parse(id), esquemas.ligacao.parse(l)))
  lidar(CANAIS.baralhoLiberar, (id) => liberarAssunto(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.cardsListar, async (f) => listarCards(b, esquemas.filtroCards.parse(f ?? {}), await pacotes()))
  lidar(CANAIS.cardCriar, (p) => criarCard(b, { ...esquemas.card.parse(p), criadoPor: 'manual' }, agora()))
  lidar(CANAIS.cardEditar, (id, alt) => editarCard(b, esquemas.id.parse(id), esquemas.card.partial().omit({ tipo: true }).parse(alt)))
  lidar(CANAIS.cardStatus, (id, s) => mudarStatusCard(b, esquemas.id.parse(id), z.enum(['ativo', 'suspenso']).parse(s)))
  lidar(CANAIS.cardExcluir, (id) => excluirCard(b, esquemas.id.parse(id)))
  lidar(CANAIS.editalProgresso, () => progressoEdital(b))
  lidar(CANAIS.mudancasNivel, () => listarMudancasNivel(b))
  lidar(CANAIS.bizuListar, (f) => listarBizus(b, esquemas.bizuFiltro.parse(f)))
  lidar(CANAIS.bizuAbrir, (id) => abrirBizu(b, esquemas.id.parse(id)))
  lidar(CANAIS.bizuPaginaCriar, (id, d) => criarPagina(b, esquemas.id.parse(id), esquemas.bizuNova.parse(d), agora()))
  lidar(CANAIS.bizuPaginaSalvar, (id, d) => salvarPagina(b, esquemas.id.parse(id), esquemas.bizuPagina.parse(d) as { titulo: string; conteudo: unknown }, agora()))
  lidar(CANAIS.bizuPaginaDuplicar, (id) => duplicarPagina(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.bizuPaginaExcluir, (id) => excluirPagina(b, esquemas.id.parse(id), agora()))
  lidar(CANAIS.bizuPaginasOrdenar, (id, ids) => ordenarPaginas(b, esquemas.id.parse(id), esquemas.bizuOrdem.parse(ids), agora()))
  lidar(CANAIS.bizuAntigoDoBloco, (id) => bizuAntigoDoBloco(b, esquemas.id.parse(id)))
  lidar(CANAIS.bizuAdotarDoBloco, (id, topico) => adotarBizuDoBloco(b, esquemas.id.parse(id), esquemas.id.parse(topico), agora()))
  lidar(CANAIS.painelBenchmark, () => painelBenchmark(b, agora()))
  lidar(CANAIS.painelDesempenho, (f) => painelDesempenho(b, agora(), f === undefined || f === null ? undefined : formato.parse(f)))
  lidar(CANAIS.painelErros, () => painelErros(b, agora()))
  lidar(CANAIS.painelJornada, () => painelJornada(b, agora()))
  lidar(CANAIS.painelTipos, (p) => painelTipos(b, esquemas.tiposPeriodo.parse(p), agora()))
  lidar(CANAIS.reforcosAbertos, () => listarReforcosAbertos(b, agora()))
  lidar(CANAIS.notasCorteListar, () => listarNotasCorte(b))
  lidar(CANAIS.notaCorteSalvar, (p) => salvarNotaCorte(b, esquemas.notaCorte.parse(p), agora()))
  lidar(CANAIS.notaCorteExcluir, (id) => excluirNotaCorte(b, esquemas.id.parse(id)))
  lidar(CANAIS.favoritasListar, (t) => listarFavoritas(b, t === undefined ? undefined : z.string().max(40).parse(t)))
  lidar(CANAIS.favoritaMarcar, (id, v) => marcarFavorita(b, esquemas.id.parse(id), z.boolean().parse(v)))
  lidar(CANAIS.favoritaEtiquetas, (id, ets) => definirEtiquetas(b, esquemas.id.parse(id), esquemas.etiquetas.parse(ets)))
  lidar(CANAIS.errosListar, (f) => listarErros(b, esquemas.filtroErros.parse(f ?? {}), agora()))
  lidar(CANAIS.erroRegistrar, (d) => registrarErro(b, esquemas.erro.parse(d), agora()))
  lidar(CANAIS.erroEditar, async (id, d) => (await editarErro(b, esquemas.id.parse(id), esquemas.erro.parse(d)), null))
  lidar(CANAIS.erroExcluir, async (id) => (await excluirErro(b, esquemas.id.parse(id)), null))
  lidar(CANAIS.historicoListar, (f) => listarHistorico(b, esquemas.filtroHistorico.parse(f)))
  lidar(CANAIS.sessaoPrever, (id, alt) => preverEdicao(b, esquemas.id.parse(id), esquemas.alteracaoSessao.parse(alt)))
  lidar(CANAIS.sessaoPreverEstorno, (id, min) => preverEstorno(b, esquemas.id.parse(id), esquemas.duracaoNova.parse(min), agora()))
  lidar(CANAIS.sessaoEditar, async (id, alt) => {
    const t = agora()
    const r = await editarSessao(b, esquemas.id.parse(id), esquemas.alteracaoSessao.parse(alt), t)
    await motor.mudou()
    return r
  })

  return t
}

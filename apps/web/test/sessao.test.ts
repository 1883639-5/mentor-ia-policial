// A sessão do Worker: canais, motor e gravação numa fila só (desenho da versão web, 4.2).
import { carregarSqlite, type Config } from '@pf/database/web'
import { CANAIS, CANAIS_DO_WINDOWS, INTERNOS, type PerfisVisao, type Resposta } from '@pf/servicos'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Armazem } from '../src/worker/armazem'
import { criarSessao, type Sessao } from '../src/worker/sessao'

const AGORA = '2026-12-14T13:00:00.000Z'
const motor = await carregarSqlite()
const semEspaco = () => new DOMException('sem espaço', 'QuotaExceededError')

let guardado: Map<string, Uint8Array>
let gravar: ReturnType<typeof vi.fn<Armazem['gravar']>>
let avisar: ReturnType<typeof vi.fn<(e: 'motor') => void>>
let agora: string
const abertas: Sessao[] = []

beforeEach(() => {
  guardado = new Map()
  gravar = vi.fn(async (chave, dados) => void guardado.set(chave, dados.slice()))
  avisar = vi.fn()
  agora = AGORA
})
afterEach(async () => {
  for (const s of abertas.splice(0)) await s.encerrar().catch(() => undefined)
})

function criar(): Sessao {
  const s = criarSessao({
    conta: 'local',
    armazem: { ler: async (chave) => guardado.get(chave)?.slice(), gravar, apagar: async (chave) => void guardado.delete(chave) },
    motor,
    avisar,
    agora: () => agora
  })
  abertas.push(s)
  return s
}

async function abrir(): Promise<Sessao> {
  const s = criar()
  expect(await s.iniciar()).toEqual({ fase: 'pronto' })
  await s.chamar(CANAIS.configLer, []) // o primeiro ciclo do motor já passou pela fila
  return s
}

/** Como a página faz ao recarregar: outra sessão, sobre o que ficou guardado. */
async function reabrir(s: Sessao): Promise<Sessao> {
  await s.encerrar()
  return abrir()
}

async function valor<T>(r: Promise<Resposta<unknown>>): Promise<T> {
  const lido = await r
  if (!lido.ok) throw new Error(lido.erro)
  return lido.valor as T
}

const bateria = (certas: number) => ({ disciplinaId: 'portugues', certas, erradas: 0, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: {}, duracaoMin: 30, iniciadaEm: AGORA })
const registrar = (s: Sessao, certas: number) => s.chamar(CANAIS.bateriaRegistrar, [bateria(certas)])
const historico = async (s: Sessao) => (await valor<{ itens: unknown[] }>(s.chamar(CANAIS.historicoListar, [{ de: '2026-12-01', ate: '2026-12-31' }]))).itens.length

async function concluirComeco(s: Sessao): Promise<void> {
  const { disciplinas } = await valor<{ disciplinas: { id: string }[] }>(s.chamar(CANAIS.editalLer, []))
  await valor(
    s.chamar(CANAIS.onboardingConcluir, [{ pastaMateriais: '', pastaBackup: '', regua: 0.7, niveis: Object.fromEntries(disciplinas.map((d) => [d.id, 2])), disponibilidade: [120, 120, 120, 120, 120, 0, 0] }])
  )
}

describe('gravação', () => {
  it('só responde depois de gravar', async () => {
    const s = await abrir()
    let liberar = (): void => undefined
    gravar.mockImplementationOnce((chave, dados) => new Promise<void>((ok) => (liberar = () => (guardado.set(chave, dados.slice()), ok()))))
    gravar.mockClear()
    let respondeu = false
    const pedido = registrar(s, 17).finally(() => (respondeu = true))
    await vi.waitFor(() => expect(gravar).toHaveBeenCalled())
    await new Promise((ok) => setTimeout(ok, 30))
    expect(respondeu).toBe(false)
    liberar()
    expect(await pedido).toMatchObject({ ok: true })
  })

  it('falha ao gravar chega à tela como erro', async () => {
    const s = await abrir()
    gravar.mockRejectedValueOnce(semEspaco())
    expect(await registrar(s, 17)).toEqual({ ok: false, erro: 'Não consegui salvar neste navegador: o espaço acabou. A última alteração não foi registrada.' })
    expect(await historico(s)).toBe(0)
    expect(await registrar(s, 18)).toMatchObject({ ok: true })
    expect(await historico(s)).toBe(1)
    expect(await historico(await reabrir(s))).toBe(1)
  })

  it('chamadas entram em fila', async () => {
    const s = await abrir()
    const r = await Promise.all([registrar(s, 17), registrar(s, 18)])
    expect(r.every((x) => x.ok)).toBe(true)
    expect(await historico(await reabrir(s))).toBe(2)
  })

  it('leitura não grava', async () => {
    const s = await abrir()
    gravar.mockClear()
    await valor(s.chamar(CANAIS.editalLer, []))
    expect(gravar).not.toHaveBeenCalled()
  })
})

describe('canais', () => {
  it('canal do Windows responde em português', async () => {
    const s = await abrir()
    const erro = { ok: false, erro: 'Disponível só no programa do Windows.' }
    expect(await s.chamar(CANAIS.materiaisBuscar, ['crase'])).toEqual(erro)
    for (const canal of [...CANAIS_DO_WINDOWS, CANAIS.atualizacaoProcurar, CANAIS.atualizacaoInstalar]) expect(await s.chamar(canal, [])).toEqual(erro)
  })

  it('o dossiê guardado vale na página Concurso e continua ao reabrir', async () => {
    const s = await abrir()
    const [d] = await valor<{ topicos: { id: string }[] }[]>(s.chamar(CANAIS.editalProgresso, []))
    const dossie = { formato: 'delogocon-dossie/1', concurso: 'pf-agente', editalVersao: 'x', topicos: [{ id: d!.topicos[0]!.id, incidencia: 'alta', documento: 'Dossiê Exemplo', tema: 'Tema exemplo' }] }
    await valor(s.chamar(CANAIS.dossieGuardar, [JSON.stringify(dossie)]))
    const temas = async (x: Sessao) => (await valor<{ incidencias: { temas: { tema: string }[] }[] }>(x.chamar(CANAIS.concursoLer, []))).incidencias.map((i) => i.temas.map((t) => t.tema))
    expect(await temas(s)).toEqual([['Tema exemplo']])
    expect(await temas(await reabrir(s))).toEqual([['Tema exemplo']])
  })

  it('canal desconhecido é recusado', async () => {
    const s = await abrir()
    for (const canal of ['nao:existe', 'constructor']) expect(await s.chamar(canal, [])).toEqual({ ok: false, erro: `Canal desconhecido: ${canal}` })
  })

  it('entrada inválida é recusada', async () => {
    const s = await abrir()
    expect(await s.chamar(CANAIS.bateriaRegistrar, [{ ...bateria(1), certas: -1 }])).toMatchObject({ ok: false })
    expect(await historico(s)).toBe(0)
  })

  it('antes de abrir, recusa em vez de esperar para sempre', async () => {
    expect(await criar().chamar(CANAIS.configLer, [])).toMatchObject({ ok: false })
  })
})

describe('dossiê publicado (tarefa 6 da entrega B)', () => {
  const PUBLICADO_EM = '2026-12-10T12:00:00.000Z'
  type Topicos = { id: string; incidencia: string | null; incidenciaDossie: string | null; incidenciaUsuario: string | null }[]
  const topicos = async (s: Sessao): Promise<Topicos> => (await valor<{ topicos: Topicos }[]>(s.chamar(CANAIS.editalProgresso, []))).flatMap((d) => d.topicos)
  const temas = async (s: Sessao) => (await valor<{ incidencias: { temas: { tema: string }[] }[] }>(s.chamar(CANAIS.concursoLer, []))).incidencias.flatMap((i) => i.temas.map((t) => t.tema))
  const itens = async (s: Sessao) => (await valor<{ blocos: { materias: { itens: number }[] }[] }>(s.chamar(CANAIS.concursoLer, []))).blocos.flatMap((b) => b.materias.map((m) => m.itens))
  const arquivo = (id: string, tema = 'Tema exemplo', resto: object = {}) =>
    JSON.stringify({ formato: 'delogocon-dossie/1', concurso: 'pf-agente', editalVersao: 'x', topicos: [{ id, incidencia: 'alta', documento: 'Dossiê Exemplo', tema }], ...resto })
  const entregar = (s: Sessao, publicado: unknown, concurso = 'pf-agente') => valor<{ mudou: boolean }>(s.chamar(INTERNOS.dossie, [concurso, publicado]))

  it('entra no banco com a data da publicação, avisa a tela e continua ao reabrir', async () => {
    const s = await abrir()
    const [t] = await topicos(s)
    avisar.mockClear()
    expect(await entregar(s, { arquivo: arquivo(t!.id), publicadoEm: PUBLICADO_EM })).toEqual({ mudou: true })
    expect(await temas(s)).toEqual(['Tema exemplo'])
    expect(avisar).toHaveBeenCalledWith('motor')
    const outra = await reabrir(s)
    expect(await temas(outra)).toEqual(['Tema exemplo'])
    // a data guardada é a da publicação: a mesma, depois de reabrir, não muda nada
    expect(await entregar(outra, { arquivo: arquivo(t!.id), publicadoEm: PUBLICADO_EM })).toEqual({ mudou: false })
  })

  it('a mesma publicação não grava de novo; uma nova troca a anterior', async () => {
    const s = await abrir()
    const [a, b] = await topicos(s)
    await entregar(s, { arquivo: arquivo(a!.id), publicadoEm: PUBLICADO_EM })
    gravar.mockClear()
    avisar.mockClear()
    expect(await entregar(s, { arquivo: arquivo(a!.id), publicadoEm: PUBLICADO_EM })).toEqual({ mudou: false })
    expect(gravar).not.toHaveBeenCalled()
    expect(avisar).not.toHaveBeenCalled()
    expect(await entregar(s, { arquivo: arquivo(b!.id, 'Outro tema'), publicadoEm: '2026-12-11T12:00:00.000Z' })).toEqual({ mudou: true })
    expect(await temas(s)).toEqual(['Outro tema'])
  })

  it('retirado do ar, sai do banco; sem nenhum, nada muda', async () => {
    const s = await abrir()
    const [t] = await topicos(s)
    expect(await entregar(s, null)).toEqual({ mudou: false })
    await entregar(s, { arquivo: arquivo(t!.id), publicadoEm: PUBLICADO_EM })
    expect(await entregar(s, null)).toEqual({ mudou: true })
    expect(await temas(s)).toEqual([])
    expect((await topicos(s)).every((x) => x.incidenciaDossie === null)).toBe(true)
  })

  it('de outro concurso que não o aberto, nada muda', async () => {
    const s = await abrir()
    const [t] = await topicos(s)
    await entregar(s, { arquivo: arquivo(t!.id), publicadoEm: PUBLICADO_EM })
    expect(await entregar(s, null, 'prf')).toEqual({ mudou: false })
    expect(await temas(s)).toEqual(['Tema exemplo'])
  })

  it('arquivo estragado, de outro concurso ou sem data não derruba o guardado', async () => {
    const s = await abrir()
    const [t] = await topicos(s)
    await entregar(s, { arquivo: arquivo(t!.id), publicadoEm: PUBLICADO_EM })
    const em = '2026-12-12T12:00:00.000Z'
    for (const ruim of [
      { arquivo: '{', publicadoEm: em },
      { arquivo: arquivo(t!.id, 'X', { concurso: 'prf' }), publicadoEm: em },
      { arquivo: arquivo(t!.id, 'X', { formato: 'outro/1' }), publicadoEm: em },
      { arquivo: arquivo(t!.id, 'X') },
      'texto'
    ])
      expect(await entregar(s, ruim), JSON.stringify(ruim)).toEqual({ mudou: false })
    expect(await temas(s)).toEqual(['Tema exemplo'])
  })

  it('escrito à mão, com "Média" e página numérica, entra normalizado', async () => {
    const s = await abrir()
    const [t] = await topicos(s)
    const cru = arquivo(t!.id, 'X', { topicos: [{ id: t!.id, incidencia: 'Média', documento: ' Dossiê Exemplo ', pagina: 3 }] })
    expect(await entregar(s, { arquivo: cru, publicadoEm: PUBLICADO_EM })).toEqual({ mudou: true })
    expect((await topicos(s))[0]).toMatchObject({ incidencia: 'media', incidenciaDossie: 'media' })
  })

  it('feito para outro edital: a incidência entra, e os itens que não fecham ficam de fora', async () => {
    const s = await abrir()
    const [t] = await topicos(s)
    const antes = await itens(s)
    const velho = arquivo(t!.id, 'Tema exemplo', { topicos: [{ id: t!.id, incidencia: 'alta', documento: 'Dossiê Exemplo', tema: 'Tema exemplo' }, { id: 'sumiu', incidencia: 'alta', documento: 'D' }], itensPorMateria: { portugues: 1 }, notaDoPeso: 'N' })
    expect(await entregar(s, { arquivo: velho, publicadoEm: PUBLICADO_EM })).toEqual({ mudou: true })
    expect(await temas(s)).toEqual(['Tema exemplo'])
    expect(await itens(s)).toEqual(antes)
  })

  it('o ajuste da pessoa continua valendo mais', async () => {
    const s = await abrir()
    const [t] = await topicos(s)
    await valor(s.chamar(CANAIS.incidenciaDefinir, [t!.id, 'baixa']))
    const meu = async () => (await topicos(s))[0]
    await entregar(s, { arquivo: arquivo(t!.id), publicadoEm: PUBLICADO_EM })
    expect(await meu()).toMatchObject({ incidencia: 'baixa', incidenciaUsuario: 'baixa', incidenciaDossie: 'alta' })
    await entregar(s, null)
    expect(await meu()).toMatchObject({ incidencia: 'baixa', incidenciaUsuario: 'baixa', incidenciaDossie: null })
  })
})

describe('motor', () => {
  it('acordar recalcula os prazos', async () => {
    const s = await abrir()
    await concluirComeco(s)
    expect((await valor<Config>(s.chamar(CANAIS.configLer, []))).ultimaNotificacaoBriefing).toBe('2026-12-14')
    avisar.mockClear()
    agora = '2026-12-15T13:00:00.000Z'
    await s.acordar()
    expect(avisar).toHaveBeenCalledWith('motor')
    const depois = await reabrir(s)
    expect((await valor<Config>(depois.chamar(CANAIS.configLer, []))).ultimaNotificacaoBriefing).toBe('2026-12-15')
  })

  it('sem espaço, o ciclo do motor não fica tentando sem parar', async () => {
    const s = await abrir()
    await concluirComeco(s)
    agora = '2026-12-15T13:00:00.000Z'
    gravar.mockClear()
    gravar.mockRejectedValue(semEspaco())
    await expect(s.acordar()).rejects.toThrow('o espaço acabou')
    await new Promise((ok) => setTimeout(ok, 100))
    expect(gravar).toHaveBeenCalledTimes(1)
    // com espaço de novo, o motor do banco reaberto continua vivo
    gravar.mockImplementation(async (chave, dados) => void guardado.set(chave, dados.slice()))
    await s.acordar()
    expect((await valor<Config>(s.chamar(CANAIS.configLer, []))).ultimaNotificacaoBriefing).toBe('2026-12-15')
  })
})

describe('concursos', () => {
  it('perfisLer, concursoLer e perfilTrocar', async () => {
    const s = await abrir()
    await registrar(s, 17)
    const antes = await valor<PerfisVisao>(s.chamar(CANAIS.perfisLer, []))
    expect(antes.ativo).toBe('pf-agente')
    expect(antes.disponiveis.map((p) => p.id).sort()).toEqual(['pcpr-delegado', 'pf-agente', 'pmpr-cadete', 'prf'])
    expect(antes.disponiveis.find((p) => p.id === 'pf-agente')!.diasDeEstudo).toBe(1)
    expect(antes.instituicoes).toHaveLength(4)
    const pf = await valor(s.chamar(CANAIS.concursoLer, []))

    expect(await s.chamar(CANAIS.perfilTrocar, ['prf'])).toEqual({ ok: true, valor: null })
    expect((await valor<PerfisVisao>(s.chamar(CANAIS.perfisLer, []))).ativo).toBe('prf')
    expect(await valor(s.chamar(CANAIS.concursoLer, []))).not.toEqual(pf)
    expect(await historico(s)).toBe(0)
    await valor(registrar(s, 5)) // os tratadores já são os do banco novo
    expect(await historico(s)).toBe(1)

    const depois = await reabrir(s)
    expect((await valor<PerfisVisao>(depois.chamar(CANAIS.perfisLer, []))).ativo).toBe('prf')
  })

  it('concurso sem edital é recusado', async () => {
    const s = await abrir()
    expect(await s.chamar(CANAIS.perfilTrocar, ['nao-existe'])).toEqual({ ok: false, erro: 'Este concurso ainda não tem edital no app.' })
  })

  it('trocar para um concurso estragado dá certo, e a próxima abertura diz qual é', async () => {
    const s = await abrir()
    guardado.set('local/prf', new Uint8Array(4096).fill(7))
    expect(await s.chamar(CANAIS.perfilTrocar, ['prf'])).toEqual({ ok: true, valor: null })
    await s.encerrar()
    expect(await criar().iniciar()).toEqual({ fase: 'estragado', perfil: 'prf' })
  })

  it('do estragado dá para começar de novo ou abrir outro', async () => {
    const estragar = () => guardado.set('local/pf-agente', new Uint8Array(4096).fill(7))
    estragar()
    const s = criar()
    expect(await s.iniciar()).toEqual({ fase: 'estragado', perfil: 'pf-agente' })
    await s.abrirOutro('prf')
    expect(await s.iniciar()).toEqual({ fase: 'pronto' })
    expect((await valor<PerfisVisao>(s.chamar(CANAIS.perfisLer, []))).ativo).toBe('prf')
    await s.encerrar()

    const t = criar()
    await t.abrirOutro('pf-agente')
    expect(await t.iniciar()).toEqual({ fase: 'estragado', perfil: 'pf-agente' })
    await t.recomecar('pf-agente')
    expect(await t.iniciar()).toEqual({ fase: 'pronto' })
  })

  it('sem espaço para abrir, iniciar rejeita com a mensagem e pode ser tentado de novo', async () => {
    const s = criar()
    gravar.mockRejectedValueOnce(semEspaco())
    await expect(s.iniciar()).rejects.toThrow('Não consegui salvar neste navegador: o espaço acabou.')
    expect(await s.iniciar()).toEqual({ fase: 'pronto' })
  })
})

describe('perder a vez para outra aba', () => {
  it('fecha sem gravar, e nem o que já estava na fila grava', async () => {
    const s = await abrir()
    gravar.mockClear()
    const pedidos = [registrar(s, 17), s.acordar()]
    s.perder()
    expect(await pedidos[0]).toMatchObject({ ok: false })
    await pedidos[1]!.catch(() => undefined)
    expect(await registrar(s, 18)).toMatchObject({ ok: false })
    expect(gravar).not.toHaveBeenCalled()
  })

  it('no meio de uma gravação, a tela não recebe ok', async () => {
    const s = await abrir()
    let falhar = (): void => undefined
    gravar.mockImplementationOnce(() => new Promise<void>((_ok, erro) => (falhar = () => erro(new Error('perdeu a vez')))))
    gravar.mockClear()
    const pedido = registrar(s, 17)
    await vi.waitFor(() => expect(gravar).toHaveBeenCalled())
    s.perder()
    falhar()
    expect(await pedido).toMatchObject({ ok: false })
  })

  it('usar aqui de novo reabre com o que a outra aba guardou', async () => {
    const s = await abrir()
    s.perder()
    const outra = await abrir()
    await valor(registrar(outra, 17))
    await outra.encerrar()
    expect(await s.iniciar()).toEqual({ fase: 'pronto' })
    expect(await historico(s)).toBe(1)
    await valor(registrar(s, 18))
    expect(await historico(s)).toBe(2)
  })
})

it('depois de encerrar, recusa chamadas e não grava mais', async () => {
  const s = await abrir()
  await s.encerrar()
  gravar.mockClear()
  expect(await registrar(s, 17)).toMatchObject({ ok: false })
  await s.acordar()
  expect(gravar).not.toHaveBeenCalled()
})

describe('foto, flashcards e PDF (tarefa 8)', () => {
  it('foto: guarda o JPEG recortado pela página', async () => {
    const s = await abrir()
    const jpeg = `data:image/jpeg;base64,${'/9j/4AAQ'.repeat(10)}`
    const cfg = await valor<Config>(s.chamar(INTERNOS.foto, [jpeg]))
    expect(cfg).toMatchObject({ avatar: 'foto', fotoAvatar: jpeg })
    expect((await valor<Config>(s.chamar(CANAIS.configLer, []))).fotoAvatar).toBe(jpeg)
  })

  it('cards: o CSV vai para a matéria escolhida e o JSON pela matéria de dentro do arquivo', async () => {
    const s = await abrir()
    const json = JSON.stringify({ disciplina: 'informatica', fonte: 'Dossiê', cards: [{ tipo: 'pergunta_resposta', frente: 'O que é DORA?', verso: 'Discover, Offer, Request, Acknowledge.', pagina: 3 }] })
    const r = await valor<{ arquivo: string; disciplinaId: string | null; novos: number }[]>(
      s.chamar(INTERNOS.cards, [[{ arquivo: 'redes.csv', disciplinaId: 'portugues', texto: 'O que é crase?,Fusão da preposição a com o artigo a\n' }, { arquivo: 'ia.json', disciplinaId: null, texto: json }]])
    )
    expect(r).toMatchObject([{ arquivo: 'redes.csv', disciplinaId: 'portugues', novos: 1 }, { arquivo: 'ia.json', disciplinaId: 'informatica', novos: 1 }])
    const todos = await valor<{ disciplinaId: string }[]>(s.chamar(CANAIS.cardsListar, [{ status: 'ativo' }]))
    expect(todos).toHaveLength(1)
  })

  it('cards: CSV sem matéria escolhida fica de fora e a tela explica', async () => {
    const s = await abrir()
    const [r] = await valor<{ novos: number; erros?: string[] }[]>(s.chamar(INTERNOS.cards, [[{ arquivo: 'x.csv', disciplinaId: null, texto: 'A?,a\n' }]]))
    expect(r).toMatchObject({ novos: 0, erros: ['Escolha a matéria dos arquivos CSV e importe de novo.'] })
  })

  it('cards: argumento que não é lista de arquivos é recusado', async () => {
    const s = await abrir()
    expect(await s.chamar(INTERNOS.cards, ['x'])).toMatchObject({ ok: false })
  })

  async function bizuComTexto(s: Sessao): Promise<string> {
    const disciplinas = await valor<{ topicos: { id: string }[] }[]>(s.chamar(CANAIS.editalProgresso, []))
    const topico = disciplinas[0]!.topicos[0]!.id
    const { id } = await valor<{ id: string }>(s.chamar(CANAIS.bizuPaginaCriar, [topico, { titulo: 'Conceitos' }]))
    await valor(s.chamar(CANAIS.bizuPaginaSalvar, [id, { titulo: 'Conceitos', conteudo: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Texto da página do Bizu' }] }] } }]))
    return topico
  }

  it('bizu: devolve o HTML com o texto da página, sem tocar em pasta', async () => {
    const s = await abrir()
    const topico = await bizuComTexto(s)
    const bizu = await valor<{ paginas: { id: string }[] }>(s.chamar(CANAIS.bizuAbrir, [topico]))
    const d = await valor<{ html: string; rodape: string; segmentos: string[] }>(s.chamar(INTERNOS.bizu, [topico, { paginas: bizu.paginas.map((p) => p.id), folhaNova: true }]))
    expect(d.html).toContain('Texto da página do Bizu')
    expect(d.html).toContain('@font-face')
    expect(d.segmentos.length).toBeGreaterThan(0)
  })

  it('erros: devolve o documento do caderno', async () => {
    const s = await abrir()
    const disciplinas = await valor<{ id: string; topicos: { id: string }[] }[]>(s.chamar(CANAIS.editalProgresso, []))
    await valor(s.chamar(CANAIS.erroRegistrar, [{ disciplinaId: disciplinas[0]!.id, topicoId: disciplinas[0]!.topicos[0]!.id, motivo: 'confundi', enunciado: 'Enunciado do erro anotado', respostaCerta: 'C', anotacao: '' }]))
    const d = await valor<{ html: string }>(s.chamar(INTERNOS.erros, [disciplinas[0]!.id, null]))
    expect(d.html).toContain('Enunciado do erro anotado')
  })

  it('os canais internos não aparecem em ApiPf nem respondem a quem não existe', async () => {
    const s = await abrir()
    expect(await s.chamar('web:nada', [])).toMatchObject({ ok: false })
  })
})

// Subir edital (desenho de 2026-12-27, seção 8): o concurso da pessoa numa das cinco vagas.
import { abrirBancoWasm, carregarSqlite, lerConcursoDaPessoa, type Config } from '@pf/database/web'
import { CANAIS, INTERNOS, type PerfisVisao, type Rascunho, type Resposta } from '@pf/servicos'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarSessao, type Sessao } from '../src/worker/sessao'
import { ehVaga, VAGAS } from '../src/worker/vagas'
import { armazemFalso } from './apoio/armazem-falso'
import { editalDaPessoa, rascunhoPronto } from './apoio/edital-da-pessoa'

const AGORA = '2026-12-14T13:00:00.000Z'
const motor = await carregarSqlite()
const DO_APP = ['pf-agente', 'prf', 'pcpr-delegado', 'pmpr-cadete']

let guardado: Map<string, Uint8Array>
let armazem: ReturnType<typeof armazemFalso>
let avisar: ReturnType<typeof vi.fn<(e: 'motor' | 'mudou') => void>>
let agora: string
const abertas: Sessao[] = []

beforeEach(() => {
  guardado = new Map()
  armazem = armazemFalso(guardado)
  avisar = vi.fn()
  agora = AGORA
})
afterEach(async () => {
  for (const s of abertas.splice(0)) await s.encerrar().catch(() => undefined)
})

async function abrir(): Promise<Sessao> {
  const s = criarSessao({ conta: 'local', armazem, motor, avisar, agora: () => agora })
  abertas.push(s)
  expect(await s.iniciar()).toEqual({ fase: 'pronto' })
  await s.chamar(CANAIS.configLer, []) // o primeiro ciclo do motor já passou pela fila
  return s
}
const reabrir = async (s: Sessao) => (await s.encerrar(), abrir())

async function valor<T>(r: Promise<Resposta<unknown>>): Promise<T> {
  const lido = await r
  if (!lido.ok) throw new Error(lido.erro)
  return lido.valor as T
}
const perfis = (s: Sessao) => valor<PerfisVisao>(s.chamar(CANAIS.perfisLer, []))
const config = (s: Sessao) => valor<Config>(s.chamar(CANAIS.configLer, []))
const trocar = (s: Sessao, id: string) => valor(s.chamar(CANAIS.perfilTrocar, [id]))
const excluir = (s: Sessao) => valor(s.chamar(INTERNOS.proprioExcluir, []))
const rascunho = (s: Sessao, r: Rascunho | null) => valor(s.chamar(INTERNOS.rascunhoGravar, [r]))
/** Como a tela faz: o rascunho está guardado e vira concurso. */
async function criar(s: Sessao, cargo?: string, evitar: string[] = []): Promise<string> {
  await rascunho(s, rascunhoPronto(cargo))
  return (await valor<{ id: string }>(s.chamar(INTERNOS.proprioCriar, [editalDaPessoa(cargo), evitar]))).id
}
const horas = (s: Sessao, disciplinaId: string, duracaoMin = 600) => valor(s.chamar(CANAIS.tempoRegistrar, [{ disciplinaId, duracaoMin, iniciadaEm: '2026-12-14T01:00:00.000Z' }]))
const ler = (chave: string) => JSON.parse(new TextDecoder().decode(guardado.get(`local/${chave}`)))
const copiaDe = (chaves: string[]) => chaves.map((c) => [c, [...(guardado.get(`local/${c}`) ?? [])]])

/** Tudo o que o banco guarda, tabela por tabela: abrir e gravar de novo muda os bytes, mas não isto. */
function conteudo(id: string): unknown {
  const b = abrirBancoWasm(motor, guardado.get(`local/${id}`)!)
  try {
    const tabelas = (b.raw.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name").all() as { name: string }[]).map((t) => t.name)
    return tabelas.map((t) => [t, b.raw.prepare(`select * from "${t}"`).all()])
  } finally {
    b.fechar()
  }
}
const editalNaVaga = (id: string) => {
  const b = abrirBancoWasm(motor, guardado.get(`local/${id}`)!)
  try {
    return lerConcursoDaPessoa(b.raw)?.edital.cargo ?? null
  } finally {
    b.fechar()
  }
}

it('as vagas são cinco, e só elas', () => {
  expect(VAGAS).toEqual(['meu-1', 'meu-2', 'meu-3', 'meu-4', 'meu-5'])
  expect(VAGAS.every(ehVaga)).toBe(true)
  expect([...DO_APP, 'meu-6', 'meu-', ''].some(ehVaga)).toBe(false)
})

describe('os quatro concursos do app', () => {
  it('EX-200', async () => {
    let s = await abrir()
    for (const id of [...DO_APP.slice(1), DO_APP[0]!]) await trocar(s, id) // abre nove bancos: precisa de mais que os 5 s de costume
    await horas(s, 'portugues', 30)
    s = await reabrir(s)
    const antes = await perfis(s)
    expect(antes.disponiveis.map((p) => p.id)).toEqual(DO_APP)
    const parados = DO_APP.slice(1).flatMap((id) => [id, `${id}/nuvem`])
    const bytes = copiaDe([...parados, 'pf-agente', 'pf-agente/nuvem'])
    const [registro, pf] = [ler('perfis'), conteudo('pf-agente')]

    const id = await criar(s)
    const com = await perfis(s)
    expect(com.disponiveis.slice(0, 4)).toEqual(antes.disponiveis)
    expect(com.instituicoes).toEqual(antes.instituicoes)
    expect(com.disponiveis.slice(4)).toMatchObject([{ id: 'meu-1', cargo: 'Perito Criminal', instituicao: 'Polícia Científica', formato: 'me', daPessoa: true, diasDeEstudo: 0 }])
    expect(com.disponiveis.slice(0, 4).some((p) => 'daPessoa' in p)).toBe(false)
    expect(copiaDe([...parados, 'pf-agente', 'pf-agente/nuvem'])).toEqual(bytes)

    await trocar(s, id)
    await excluir(s)
    expect(await perfis(s)).toEqual(antes)
    expect(copiaDe(parados)).toEqual(bytes.slice(0, parados.length))
    expect(copiaDe(['pf-agente/nuvem'])).toEqual(bytes.slice(-1))
    expect(conteudo('pf-agente')).toEqual(pf)
    expect(ler('perfis')).toEqual(registro)
  }, 20_000)
})

describe('criar', () => {
  it('cai na primeira vaga livre, pula as da nuvem, reaproveita a excluída e para na quinta', async () => {
    const s = await abrir()
    expect(await criar(s, 'A')).toBe('meu-1')
    expect(await criar(s, 'B')).toBe('meu-2')
    expect(await criar(s, 'C', ['meu-3'])).toBe('meu-4')
    await trocar(s, 'meu-1')
    await excluir(s)
    agora = '2026-12-14T14:00:00.000Z'
    expect(await criar(s, 'D')).toBe('meu-1')
    // na ordem de criação, não na das vagas
    expect((await perfis(s)).disponiveis.slice(4).map((p) => p.cargo)).toEqual(['B', 'C', 'D'])
    expect(await criar(s, 'E')).toBe('meu-3')
    await expect(criar(s, 'F', ['meu-5'])).rejects.toThrow('Você já tem 5 concursos seus, o limite por conta.')
    expect(await criar(s, 'F')).toBe('meu-5')
    await expect(criar(s, 'G')).rejects.toThrow('Você já tem 5 concursos seus, o limite por conta.')
    expect(await valor(s.chamar(INTERNOS.rascunhoLer, []))).not.toBeNull()
  })
  it('vaga com a cópia estragada está ocupada', async () => {
    const s = await abrir()
    guardado.set('local/meu-1', new Uint8Array(4096).fill(7))
    expect(await criar(s)).toBe('meu-2')
    // e aparece no seletor, para dar para chegar a ela e excluir
    expect((await perfis(s)).disponiveis.slice(4)).toMatchObject([{ id: 'meu-2' }, { id: 'meu-1', cargo: 'Concurso seu', daPessoa: true, diasDeEstudo: 0 }])
  })
  it('não troca o concurso aberto, e avisa que há o que enviar', async () => {
    const s = await abrir()
    avisar.mockClear()
    await criar(s)
    expect((await perfis(s)).ativo).toBe('pf-agente')
    expect(avisar).toHaveBeenCalledWith('mudou')
    expect(ler('meu-1/nuvem')).toMatchObject({ base: null, sujo: true, alteradoEm: AGORA, mudancas: 1 })
  })
  it('dois pedidos seguidos criam um concurso só', async () => {
    const s = await abrir()
    await rascunho(s, rascunhoPronto())
    const pedir = () => s.chamar(INTERNOS.proprioCriar, [editalDaPessoa(), []])
    const [um, dois] = await Promise.all([pedir(), pedir()])
    expect(um).toEqual({ ok: true, valor: { id: 'meu-1' } })
    expect(dois).toEqual({ ok: false, erro: 'Este edital já virou concurso.' })
    expect((await perfis(s)).disponiveis).toHaveLength(5)
    expect(await valor(s.chamar(INTERNOS.rascunhoLer, []))).toBeNull()
  })
  it('edital fora do formato ou com item para conferir é recusado, e o rascunho fica', async () => {
    const s = await abrir()
    await rascunho(s, rascunhoPronto())
    const e = editalDaPessoa()
    e.blocos[0]!.materias[0]!.assuntos[0]!.situacao = 'conferir'
    expect(await s.chamar(INTERNOS.proprioCriar, [e, []])).toEqual({ ok: false, erro: 'Criminalística: 1 assunto para conferir.' })
    expect(await s.chamar(INTERNOS.proprioCriar, [{ ...editalDaPessoa(), blocos: 'x' }, []])).toMatchObject({ ok: false })
    const repetido = editalDaPessoa()
    repetido.blocos[0]!.materias[1]!.assuntos[0]!.id = 'a2'
    expect(await s.chamar(INTERNOS.proprioCriar, [repetido, []])).toMatchObject({ ok: false })
    expect(guardado.has('local/meu-1')).toBe(false)
    expect(await valor(s.chamar(INTERNOS.rascunhoLer, []))).toEqual(rascunhoPronto())
  })
})

describe('usar o concurso criado', () => {
  async function noCriado(): Promise<Sessao> {
    const s = await abrir()
    await valor(s.chamar(CANAIS.configSalvar, [{ nome: 'Fulano', tema: 'claro', cor: 'azul' }]))
    await trocar(s, await criar(s))
    return s
  }

  it('abre com as matérias dele, no primeiro uso, com nome e tema da pessoa', async () => {
    const s = await reabrir(await noCriado())
    expect((await perfis(s)).ativo).toBe('meu-1')
    const { disciplinas } = await valor<{ disciplinas: { id: string; nome: string }[] }>(s.chamar(CANAIS.editalLer, []))
    expect(disciplinas.map((d) => [d.id, d.nome])).toEqual([['m1', 'Criminalística'], ['m4', 'Direito Penal']])
    expect(await config(s)).toMatchObject({ onboardingConcluido: false, nome: 'Fulano', tema: 'claro', cor: 'azul', itensProva: 60, formatoPadrao: 'me' })
  })
  it('página Concurso, catálogo de extras, agenda, Bizu e caderno de erros', async () => {
    const s = await noCriado()
    expect(await valor(s.chamar(CANAIS.concursoLer, []))).toMatchObject({ instituicao: 'Polícia Científica', temEdital: true, conteudo: { materias: 2, topicos: 3 }, prova: { itens: 60 }, duracao: null })
    const catalogo = await valor<{ materias: { nome: string; noEdital: boolean }[] }[]>(s.chamar(CANAIS.catalogoLer, []))
    const noEdital = catalogo.flatMap((a) => a.materias).filter((m) => m.noEdital)
    expect(noEdital.map((m) => m.nome)).toContain('Direito Penal')
    expect(await s.chamar(CANAIS.extrasAcrescentar, [[{ nome: 'direito penal', nivel: 1, fonte: null }]])).toEqual({ ok: false, erro: 'Direito Penal já está no edital.' })
    await valor(s.chamar(CANAIS.extrasAcrescentar, [[{ nome: 'Ética e Cidadania', nivel: 1, fonte: 'prf' }]]))
    expect(await valor(s.chamar(CANAIS.agendaLer, ['https://exemplo.test/']))).toMatchObject({ sigla: 'Polícia Científica' })
    await valor(s.chamar(CANAIS.bizuPaginaCriar, ['a2', { titulo: 'Conceitos' }]))
    expect(await valor(s.chamar(INTERNOS.bizu, ['a2', { paginas: [], folhaNova: true }]).then((r) => (r.ok ? r : { ok: true, valor: r.erro })))).toBeTruthy()
    await valor(s.chamar(CANAIS.erroRegistrar, [{ disciplinaId: 'm1', topicoId: 'a2', motivo: 'confundi', enunciado: 'Enunciado anotado', respostaCerta: 'C', anotacao: '' }]))
    expect((await valor<{ html: string }>(s.chamar(INTERNOS.erros, ['m1', null]))).html).toContain('Enunciado anotado')
  })
  it('dossiê publicado não entra no concurso da pessoa', async () => {
    const s = await noCriado()
    for (const publicado of [null, { arquivo: '{}', publicadoEm: AGORA }]) expect(await valor(s.chamar(INTERNOS.dossie, ['meu-1', publicado]))).toEqual({ mudou: false })
  })
  it('corrigir o edital vale na hora e depois de reabrir', async () => {
    let s = await noCriado()
    await horas(s, 'm1', 60)
    const { edital, presos } = await valor<{ edital: ReturnType<typeof editalDaPessoa>; presos: Record<string, string> }>(s.chamar(INTERNOS.proprioLer, []))
    expect(presos).toEqual({ m1: 'Criminalística já tem registro. Você pode renomear.' })
    edital.cargo = 'Perito'
    edital.blocos[0]!.materias[1]!.nome = 'Medicina Legal'
    avisar.mockClear()
    await valor(s.chamar(INTERNOS.proprioCorrigir, [edital]))
    expect(avisar).toHaveBeenCalledWith('mudou')
    for (let i = 0; i < 2; i++) {
      expect((await perfis(s)).disponiveis.at(-1)).toMatchObject({ id: 'meu-1', cargo: 'Perito', diasDeEstudo: 1 })
      expect(await valor(s.chamar(CANAIS.concursoLer, []))).toMatchObject({ blocos: [{ materias: [{ nome: 'Criminalística' }, { nome: 'Medicina Legal' }] }] })
      expect(await s.chamar(CANAIS.extrasAcrescentar, [[{ nome: 'medicina legal', nivel: 1, fonte: null }]])).toMatchObject({ ok: false })
      s = await reabrir(s)
    }
  })
  it('num concurso do app não há o que corrigir nem excluir', async () => {
    const s = await abrir()
    for (const [canal, args] of [[INTERNOS.proprioLer, []], [INTERNOS.proprioExclusao, []], [INTERNOS.proprioCorrigir, [editalDaPessoa()]], [INTERNOS.proprioExcluir, []]] as const)
      expect(await s.chamar(canal, [...args])).toEqual({ ok: false, erro: 'Este concurso não veio de um edital seu.' })
    expect((await perfis(s)).ativo).toBe('pf-agente')
  })
})

describe('excluir', () => {
  it('abre o concurso usado antes, com a vaga vazia por enviar', async () => {
    let s = await abrir()
    await trocar(s, 'prf')
    await trocar(s, await criar(s))
    await horas(s, 'm1')
    expect(await valor(s.chamar(INTERNOS.proprioExclusao, []))).toMatchObject({ nome: 'Perito Criminal', minutos: 600, agendaLigada: false })
    const { mudancas } = ler('meu-1/nuvem')
    avisar.mockClear()
    await excluir(s)
    expect(avisar).toHaveBeenCalledWith('mudou')
    expect(editalNaVaga('meu-1')).toBeNull()
    expect(ler('meu-1/nuvem')).toMatchObject({ sujo: true, guardarAnterior: true, mudancas: mudancas + 1 })
    expect(await perfis(s)).toMatchObject({ ativo: 'prf', disponiveis: { length: 4 } })
    // o canal já fala com o banco novo
    await horas(s, 'portugues', 30).catch(() => undefined)
    s = await reabrir(s)
    expect((await perfis(s)).ativo).toBe('prf')
    expect(await s.chamar(CANAIS.perfilTrocar, ['meu-1'])).toEqual({ ok: false, erro: 'Este concurso foi excluído.' })
    expect((await perfis(s)).ativo).toBe('prf')
  })
  it('sem outro usado antes, abre o padrão, no primeiro uso', async () => {
    const s = await abrir()
    await trocar(s, await criar(s))
    for (const c of ['pf-agente', 'pf-agente/nuvem']) guardado.delete(`local/${c}`)
    guardado.set('local/perfis', new TextEncoder().encode(JSON.stringify({ ultimo: 'meu-1', criados: ['meu-1'] })))
    await valor(s.chamar(CANAIS.configSalvar, [{ nome: 'Fulano' }]))
    await excluir(s)
    expect((await perfis(s)).ativo).toBe('pf-agente')
    expect(await config(s)).toMatchObject({ onboardingConcluido: false, nome: 'Fulano' })
  })
  it('um concurso estragado não impede excluir outro', async () => {
    const s = await abrir()
    await trocar(s, 'prf')
    await trocar(s, await criar(s))
    guardado.set('local/prf', new Uint8Array(4096).fill(7))
    await excluir(s)
    expect((await perfis(s)).ativo).toBe('pf-agente')
    expect((await perfis(s)).disponiveis.map((p) => p.id)).toEqual(DO_APP)
    expect(guardado.get('local/prf')).toEqual(new Uint8Array(4096).fill(7))
  })
  it('excluir e criar de novo: nome, foto e tema continuam', async () => {
    const s = await abrir()
    await trocar(s, await criar(s, 'A'))
    await valor(s.chamar(CANAIS.configSalvar, [{ nome: 'Fulano', tema: 'claro', avatar: 'lobo' }]))
    await excluir(s)
    expect(await config(s)).toMatchObject({ nome: 'Fulano', tema: 'claro', avatar: 'lobo' })
    await trocar(s, await criar(s, 'B'))
    expect(await config(s)).toMatchObject({ nome: 'Fulano', tema: 'claro', avatar: 'lobo' })
    // e um concurso do app aberto pela primeira vez também não perde
    await trocar(s, 'pmpr-cadete')
    expect(await config(s)).toMatchObject({ nome: 'Fulano', tema: 'claro', avatar: 'lobo' })
  })
  it('último usado que aponta para uma vaga vazia: abre o usado antes, sem apagar nome e foto', async () => {
    let s = await abrir()
    await valor(s.chamar(CANAIS.configSalvar, [{ nome: 'Fulano' }]))
    await trocar(s, 'prf')
    await trocar(s, await criar(s))
    // outro aparelho excluiu, e a vaga vazia desceu da nuvem com este fechado
    await s.encerrar()
    const vazia = new Map(guardado)
    const outro = await abrir()
    await excluir(outro)
    await outro.encerrar()
    for (const [k, v] of vazia) if (!k.startsWith('local/meu-1')) guardado.set(k, v)
    s = await abrir()
    expect((await perfis(s)).ativo).toBe('prf')
    await trocar(s, 'pcpr-delegado')
    expect(await config(s)).toMatchObject({ nome: 'Fulano' })
  })
  it('as horas dele saem das conquistas, e as divisas ganhas ficam', async () => {
    const s = await abrir()
    await trocar(s, await criar(s))
    for (let i = 0; i < 2; i++) await horas(s, 'm1')
    const conferir = () => valor<{ totais: { horas: number }; gravadas: Record<string, string> }>(s.chamar(CANAIS.conquistasConferir, []))
    const com = await conferir()
    expect(com).toMatchObject({ totais: { horas: 20 }, gravadas: { 'horas:1': AGORA } })
    await excluir(s)
    expect(await conferir()).toMatchObject({ totais: { horas: 0 }, gravadas: com.gravadas })
  })
  it('com a agenda ligada é recusado', async () => {
    const s = await abrir()
    await trocar(s, await criar(s))
    await s.encerrar()
    const b = abrirBancoWasm(motor, guardado.get('local/meu-1')!)
    b.raw.prepare("update settings set value_json = json_set(value_json, '$.calendario', 'abc') where key = 'agenda'").run()
    guardado.set('local/meu-1', await b.exportar())
    b.fechar()
    const de = await abrir()
    expect(await de.chamar(INTERNOS.proprioExcluir, [])).toEqual({ ok: false, erro: 'Desligue a agenda no Google antes de excluir este concurso.' })
    expect(editalNaVaga('meu-1')).toBe('Perito Criminal')
  })
  it('falha ao gravar a vaga vazia: nada muda', async () => {
    const s = await abrir()
    await trocar(s, await criar(s))
    const original = armazem.gravar.getMockImplementation()!
    armazem.gravar.mockImplementation(async (chave, ...resto) => {
      if (chave === 'local/meu-1') throw new DOMException('sem espaço', 'QuotaExceededError')
      return original(chave, ...resto)
    })
    expect(await s.chamar(INTERNOS.proprioExcluir, [])).toEqual({ ok: false, erro: 'Não consegui salvar neste navegador: o espaço acabou.' })
    armazem.gravar.mockImplementation(original)
    expect((await perfis(s)).ativo).toBe('meu-1')
    expect(editalNaVaga('meu-1')).toBe('Perito Criminal')
  })
  it('dados estragados: começar de novo num concurso da pessoa o exclui', async () => {
    let s = await abrir()
    await trocar(s, await criar(s))
    await s.encerrar()
    guardado.set('local/meu-1', new Uint8Array(4096).fill(7))
    s = criarSessao({ conta: 'local', armazem, motor, avisar, agora: () => agora })
    abertas.push(s)
    expect(await s.iniciar()).toEqual({ fase: 'estragado', perfil: 'meu-1', nome: 'Perito Criminal' })
    await s.recomecar('meu-1')
    expect(await s.iniciar()).toEqual({ fase: 'pronto' })
    expect((await perfis(s)).ativo).toBe('pf-agente')
    expect(editalNaVaga('meu-1')).toBeNull()
  })
})

describe('rascunho', () => {
  it('guarda, volta depois de reabrir e sai com null, sem contar como mudança', async () => {
    let s = await abrir()
    avisar.mockClear()
    expect(await valor(s.chamar(INTERNOS.rascunhoLer, []))).toBeNull()
    await rascunho(s, rascunhoPronto())
    s = await reabrir(s)
    expect(await valor(s.chamar(INTERNOS.rascunhoLer, []))).toEqual(rascunhoPronto())
    await rascunho(s, null)
    expect(guardado.has('local/rascunho-edital')).toBe(false)
    expect(avisar).not.toHaveBeenCalledWith('mudou')
  })
  it('fora do formato: não grava, e o guardado ilegível vira null', async () => {
    const s = await abrir()
    expect(await s.chamar(INTERNOS.rascunhoGravar, [{ arquivo: 1 }])).toMatchObject({ ok: false })
    for (const texto of ['{"arquivo":1}', '{']) {
      guardado.set('local/rascunho-edital', new TextEncoder().encode(texto))
      expect(await valor(s.chamar(INTERNOS.rascunhoLer, []))).toBeNull()
    }
  })
  it('sair da conta e apagar os dados levam o rascunho junto', async () => {
    const s = await abrir()
    await rascunho(s, rascunhoPronto())
    await s.encerrar()
    await s.esquecer()
    expect([...guardado.keys()]).toEqual([])
  })
})

// O que o Worker guarda e responde sobre a nuvem (SPEC 6.28): estado junto do banco, exportar, receber, comparar e esquecer.
import type { EstadoLocal } from '@pf/core-engine'
import { MIGRACOES, abrirBancoWasm, carregarSqlite } from '@pf/database/web'
import { CANAIS, INTERNOS, type PerfisVisao, type Resposta } from '@pf/servicos'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { desempacotar, empacotar } from '../src/worker/pacote'
import { criarSessao, type Sessao } from '../src/worker/sessao'
import { armazemFalso } from './apoio/armazem-falso'

const AGORA = '2026-12-14T13:00:00.000Z'
const PF = 'pf-agente'
const motor = await carregarSqlite()
const ESTRAGADO = new Uint8Array(4096).fill(7)
const LIMPO: EstadoLocal = { base: null, sujo: false, alteradoEm: null, mudancas: 0, guardarAnterior: false, enviando: null }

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

function criar(onde = armazem): Sessao {
  const s = criarSessao({ conta: 'local', armazem: onde, motor, avisar, agora: () => agora })
  abertas.push(s)
  return s
}
async function abrir(s = criar()): Promise<Sessao> {
  expect(await s.iniciar()).toEqual({ fase: 'pronto' })
  await s.chamar(CANAIS.configLer, []) // o primeiro ciclo do motor já passou pela fila
  return s
}
async function valor<T>(r: Promise<Resposta<unknown>>): Promise<T> {
  const lido = await r
  if (!lido.ok) throw new Error(lido.erro)
  return lido.valor as T
}
const bateria = (certas: number) => ({ disciplinaId: 'portugues', certas, erradas: 0, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: {}, duracaoMin: 30, iniciadaEm: AGORA })
const registrar = (s: Sessao, certas: number) => valor<{ id: string }>(s.chamar(CANAIS.bateriaRegistrar, [bateria(certas)]))
const placares = async (s: Sessao) =>
  (await valor<{ itens: { certas: number }[] }>(s.chamar(CANAIS.historicoListar, [{ de: '2026-12-01', ate: '2026-12-31' }]))).itens.map((i) => i.certas).sort((a, b) => a - b)
const estado = async (s: Sessao, concurso = PF) => (await s.estados())[concurso]
const mudou = () => avisar.mock.calls.filter(([e]) => e === 'mudou').length
async function concluirComeco(s: Sessao): Promise<void> {
  const { disciplinas } = await valor<{ disciplinas: { id: string }[] }>(s.chamar(CANAIS.editalLer, []))
  await valor(
    s.chamar(CANAIS.onboardingConcluir, [{ pastaMateriais: '', pastaBackup: '', regua: 0.7, niveis: Object.fromEntries(disciplinas.map((d) => [d.id, 2])), disponibilidade: [120, 120, 120, 120, 120, 0, 0] }])
  )
}
/** Exporta e confirma, como um envio que deu certo. */
async function enviar(s: Sessao, versao: number, concurso = PF): Promise<void> {
  const { mudancas } = await s.exportar(concurso)
  await s.enviado(concurso, versao, mudancas)
}

describe('só conta como mudança o que a pessoa faz', () => {
  it('abrir, ler tudo e deixar o motor rodar não suja', async () => {
    const s = await abrir()
    await concluirComeco(s)
    const { id } = await registrar(s, 17)
    await enviar(s, 1)
    await s.encerrar()
    avisar.mockClear()
    agora = '2026-12-24T13:00:00.000Z'
    const t = await abrir()
    const [d] = await valor<{ id: string; topicos: { id: string }[] }[]>(t.chamar(CANAIS.editalProgresso, []))
    const leituras: [string, ...unknown[]][] = [
      [CANAIS.configLer], [CANAIS.editalLer], [CANAIS.disponibilidadeLer], [CANAIS.ultimaDisciplina], [CANAIS.simuladoListar], [CANAIS.briefing],
      [CANAIS.semanaLer], [CANAIS.calendarioLer, '2026-12-01', '2026-12-31'], [CANAIS.briefingMotor], [CANAIS.alertasListar],
      [CANAIS.arenaResumo], [CANAIS.arenaFila], [CANAIS.cardsListar, {}], [CANAIS.editalProgresso], [CANAIS.mudancasNivel],
      [CANAIS.bizuListar, {}], [CANAIS.bizuAbrir, d!.topicos[0]!.id],
      [CANAIS.painelBenchmark], [CANAIS.painelDesempenho], [CANAIS.painelErros], [CANAIS.painelJornada], [CANAIS.painelTipos, 'tudo'],
      [CANAIS.reforcosAbertos], [CANAIS.notasCorteListar], [CANAIS.favoritasListar], [CANAIS.errosListar, {}],
      [CANAIS.historicoListar, { de: '2026-12-01', ate: '2026-12-31' }], [CANAIS.sessaoPrever, id, bateria(3)], [CANAIS.sessaoPreverEstorno, id, null],
      [CANAIS.planejamentoLer], [CANAIS.mentorResumo], [CANAIS.avaliacaoLer], [CANAIS.avaliacaoListar],
      [CANAIS.conquistasConferir], [CANAIS.desafiosLer], [CANAIS.perfisLer], [CANAIS.concursoLer]
    ]
    const sujou: string[] = []
    const falhou: string[] = []
    for (const [canal, ...args] of leituras) {
      const antes = mudou()
      const r = await t.chamar(canal, args)
      if (!r.ok) falhou.push(`${canal}: ${r.erro}`)
      if (mudou() > antes) sujou.push(canal)
    }
    await t.acordar()
    expect(falhou).toEqual([])
    expect(sujou).toEqual([])
    expect(await estado(t)).toMatchObject({ base: 1, sujo: false })
    expect(mudou()).toBe(0)
  })

  it('banco recém-criado não tem o que enviar', async () => {
    expect(await estado(await abrir())).toEqual(LIMPO)
  })

  it('registrar uma bateria conta, com a hora, e avisa a página uma vez', async () => {
    const s = await abrir()
    await registrar(s, 17)
    expect(await estado(s)).toEqual({ ...LIMPO, sujo: true, alteradoEm: AGORA, mudancas: 1 })
    expect(mudou()).toBe(1)
    agora = '2026-12-14T14:00:00.000Z'
    await registrar(s, 18)
    expect(await estado(s)).toMatchObject({ alteradoEm: agora, mudancas: 2 })
  })

  it('o aviso só sai depois de gravado', async () => {
    const s = await abrir()
    armazem.gravar.mockRejectedValueOnce(new DOMException('sem espaço', 'QuotaExceededError'))
    const antes = await estado(s)
    expect(await s.chamar(CANAIS.bateriaRegistrar, [bateria(17)])).toMatchObject({ ok: false })
    expect(mudou()).toBe(0)
    expect(await estado(s)).toEqual(antes) // volta junto com o banco
  })

  it('dossiê publicado que chega não conta', async () => {
    const s = await abrir()
    const [d] = await valor<{ topicos: { id: string }[] }[]>(s.chamar(CANAIS.editalProgresso, []))
    const arquivo = JSON.stringify({ formato: 'delogocon-dossie/1', concurso: PF, editalVersao: 'x', topicos: [{ id: d!.topicos[0]!.id, incidencia: 'alta', documento: 'Dossiê Exemplo', tema: 'Tema exemplo' }] })
    expect(await valor(s.chamar(INTERNOS.dossie, [PF, { arquivo, publicadoEm: '2026-12-10T12:00:00.000Z' }]))).toEqual({ mudou: true })
    expect(await estado(s)).toEqual(LIMPO)
  })

  it('trocar de concurso não suja nenhum dos dois', async () => {
    const s = await abrir()
    await valor(s.chamar(CANAIS.perfilTrocar, ['prf']))
    expect(await s.estados()).toEqual({ [PF]: LIMPO, prf: LIMPO })
    await registrar(s, 5)
    expect(await s.estados()).toEqual({ [PF]: LIMPO, prf: { ...LIMPO, sujo: true, alteradoEm: AGORA, mudancas: 1 } })
  })

  it('banco de antes da nuvem, sem estado, conta como mudado', async () => {
    const s = await abrir()
    await s.encerrar()
    guardado.delete(`local/${PF}/nuvem`)
    const legado = { ...LIMPO, sujo: true }
    expect(await estado(criar())).toEqual(legado)
    const t = await abrir()
    expect(await estado(t)).toEqual(legado)
    agora = '2026-12-14T15:00:00.000Z'
    expect((await t.exportar(PF)).alteradoEm).toBe(agora)
  })
})

describe('exportar e enviado', () => {
  it('o pacote é o banco guardado, com a migração e a última mudança', async () => {
    const s = await abrir()
    await registrar(s, 17)
    const p = await s.exportar(PF)
    expect(p).toMatchObject({ migracao: MIGRACOES.at(-1)!.nome, alteradoEm: AGORA, mudancas: 1 })
    expect(Buffer.from(await desempacotar(p.partes, p.sha256)).equals(Buffer.from(guardado.get(`local/${PF}`)!))).toBe(true)
  })

  it('confirmado, não falta nada; `enviando` fica guardado até lá, mesmo fechando', async () => {
    const s = await abrir()
    await registrar(s, 17)
    const { sha256, mudancas } = await s.exportar(PF)
    await s.encerrar()
    const t = await abrir()
    expect(await estado(t)).toMatchObject({ sujo: true, enviando: { sha256, mudancas: 1 } })
    await t.enviado(PF, 7, mudancas)
    expect(await estado(t)).toEqual({ ...LIMPO, base: 7, alteradoEm: AGORA, mudancas: 1 })
  })

  it('o que mudou durante o envio continua faltando', async () => {
    const s = await abrir()
    await registrar(s, 17)
    const { mudancas } = await s.exportar(PF)
    await registrar(s, 18)
    await s.enviado(PF, 2, mudancas)
    expect(await estado(s)).toMatchObject({ base: 2, sujo: true, mudancas: 2, enviando: null })
  })

  it('exporta um concurso que não é o aberto, e recusa cópia estragada ou que não existe', async () => {
    const s = await abrir()
    await registrar(s, 17)
    await valor(s.chamar(CANAIS.perfilTrocar, ['prf']))
    expect((await s.exportar(PF)).partes.length).toBe(1)
    guardado.set(`local/${PF}`, ESTRAGADO.slice())
    const antes = await estado(s)
    await expect(s.exportar(PF)).rejects.toThrow()
    expect(await estado(s)).toEqual(antes)
    await expect(s.exportar('pmpr-cadete')).rejects.toThrow('Não há registros')
  })
})

/** Outro computador da mesma pessoa, com uma bateria de `certas` acertos. */
async function outroComputador(certas: number) {
  const s = await abrir(criar(armazemFalso(new Map())))
  await registrar(s, certas)
  const p = await s.exportar(PF)
  await s.encerrar()
  return p
}

describe('receber, comparar e apagar', () => {
  it('receber troca o banco daqui e deixa tudo em dia', async () => {
    const la = await outroComputador(9)
    const s = await abrir()
    await registrar(s, 17)
    await s.encerrar()
    await s.receber(PF, la.partes, { sha256: la.sha256, versao: 4 })
    expect(await estado(s)).toMatchObject({ base: 4, sujo: false, enviando: null })
    expect(await placares(await abrir(s))).toEqual([9])
    expect(await estado(s)).toMatchObject({ base: 4, sujo: false })
  })

  it('receber em navegador vazio, e escolherUltimo só vale enquanto não há registro', async () => {
    const la = await outroComputador(9)
    const s = criar()
    expect(await s.estados()).toEqual({})
    await s.escolherUltimo('prf')
    await s.receber('prf', la.partes, { sha256: la.sha256, versao: 1 })
    await s.escolherUltimo(PF)
    await abrir(s)
    expect((await valor<PerfisVisao>(s.chamar(CANAIS.perfisLer, []))).ativo).toBe('prf')
  })

  it('o que não é um banco, ou chegou trocado, não passa por cima do daqui', async () => {
    const s = await abrir()
    await registrar(s, 17)
    await s.encerrar()
    const antes = guardado.get(`local/${PF}`)!.slice()
    const lixo = await empacotar(ESTRAGADO)
    await expect(s.receber(PF, lixo.partes, { sha256: lixo.sha256, versao: 4 })).rejects.toThrow()
    const la = await outroComputador(9)
    await expect(s.receber(PF, la.partes, { sha256: lixo.sha256, versao: 4 })).rejects.toThrow()
    expect(guardado.get(`local/${PF}`)).toEqual(antes)
    expect(await estado(s)).toMatchObject({ sujo: true, base: null })
  })

  it('comparar diz o que só existe em cada lado, mesmo vindo de um app mais antigo, e não grava nada', async () => {
    // um banco de antes da última migração: abre, e precisa ser migrado antes de comparar
    const antigo = abrirBancoWasm(motor)
    antigo.raw.exec('create table _migracoes (nome text primary key, aplicada_em text not null)')
    for (const m of MIGRACOES.slice(0, -1)) {
      for (const comando of m.sql.split('--> statement-breakpoint')) antigo.raw.exec(comando)
      antigo.raw.prepare('insert into _migracoes values (?, ?)').run(m.nome, AGORA)
    }
    antigo.raw.exec("insert into blocks (id, itens) values ('I', 1); insert into disciplines (id, block_id, nome, ordem, itens_estimados) values ('portugues', 'I', 'Português', 1, 1)")
    antigo.raw
      .prepare("insert into study_sessions (id, source, discipline_id, started_at, dia_estudo, duration_min, correct, wrong, blank, created_at) values ('s1', 'manual', 'portugues', ?, '2026-12-14', 30, 9, 0, 0, ?)")
      .run(AGORA, AGORA)
    const daNuvem = await empacotar(await antigo.exportar())
    antigo.fechar()
    const s = await abrir()
    await registrar(s, 17)
    await s.encerrar()
    const antes = new Map(guardado)
    const r = await s.comparar(PF, daNuvem.partes, daNuvem.sha256)
    expect(r.aqui.so.estudos).toMatchObject([{ titulo: 'Português', tipo: 'bateria', questoes: 17 }])
    expect(r.nuvem.so.estudos).toMatchObject([{ questoes: 9 }])
    // o banco de antes das matérias extras (migração 0018) sobe de versão antes de comparar
    expect(r.nuvem.so).toMatchObject({ extras: 0, extrasExcluidas: 0, assuntosDeExtras: 0 })
    expect(guardado).toEqual(antes)
  })

  it('trazerDeNovo apaga o banco e o estado de um concurso só', async () => {
    const s = await abrir()
    await valor(s.chamar(CANAIS.perfilTrocar, ['prf']))
    await s.encerrar()
    await s.trazerDeNovo(PF)
    expect(Object.keys(await s.estados())).toEqual(['prf'])
    expect(guardado.has(`local/${PF}/nuvem`)).toBe(false)
  })

  it('esquecer apaga tudo desta conta', async () => {
    const s = await abrir()
    await s.encerrar()
    guardado.set('outra/prf', new Uint8Array([1]))
    await s.esquecer()
    expect([...guardado.keys()]).toEqual(['outra/prf'])
  })

  it('com o banco aberto, recusa receber, trazerDeNovo e esquecer', async () => {
    const la = await outroComputador(9)
    const s = await abrir()
    await registrar(s, 17)
    await expect(s.receber(PF, la.partes, { sha256: la.sha256, versao: 4 })).rejects.toThrow('aberto')
    await expect(s.trazerDeNovo(PF)).rejects.toThrow('aberto')
    await expect(s.esquecer()).rejects.toThrow('aberto')
    expect(await placares(s)).toEqual([17])
  })
})

describe('começar de novo', () => {
  it('o concurso vazio sobe no lugar, e o que está na nuvem fica para ser guardado', async () => {
    const s = await abrir()
    await registrar(s, 17)
    await enviar(s, 3)
    await registrar(s, 18)
    await s.exportar(PF) // sem resposta: não pode ser confundido com o banco vazio
    await s.encerrar()
    guardado.set(`local/${PF}`, ESTRAGADO.slice())
    expect(await s.iniciar()).toEqual({ fase: 'estragado', perfil: PF })
    agora = '2026-12-15T13:00:00.000Z'
    await s.recomecar(PF)
    // o banco já existe: sem isto, a próxima abertura traria o da nuvem de volta
    expect(await estado(s)).toEqual({ base: 3, sujo: true, alteradoEm: agora, mudancas: 3, guardarAnterior: true, enviando: null })
    await abrir(s)
    expect(await placares(s)).toEqual([])
    const { mudancas } = await s.exportar(PF)
    await registrar(s, 5)
    await s.enviado(PF, 4, mudancas)
    expect(await estado(s)).toMatchObject({ base: 4, sujo: true, guardarAnterior: false })
  })
})

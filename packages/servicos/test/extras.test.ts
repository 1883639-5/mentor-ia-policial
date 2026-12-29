// Os canais das matérias extras (desenho de 2026-12-26).
import { aplicarSeed, listarDisciplinas, type Banco } from '@pf/database'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CANAIS, type Canal } from '../src/canais'
import { EDITAIS } from '../src/perfis'
import { criarTratadores, responder } from '../src/tratadores'
import { bancoDeTeste, EDITAL_DE_TESTE, motorParado } from './apoio'

const AGORA = '2026-12-21T15:00:00.000Z'

let b: Banco
let motor: ReturnType<typeof motorParado>
let chamar: (canal: Canal, ...args: unknown[]) => ReturnType<typeof responder>

beforeEach(async () => {
  b = await bancoDeTeste()
  motor = motorParado()
  const t = criarTratadores({ b, motor, medidas: () => [], exigePastaDeBackup: false, concurso: { id: 'pf-agente', edital: EDITAL_DE_TESTE }, agora: () => AGORA })
  chamar = (canal, ...args) => responder(() => t[canal]!(...args))
})
afterEach(() => b.fechar())

async function acrescentar(nome: string, fonte: string | null = null): Promise<string> {
  const r = await chamar(CANAIS.extrasAcrescentar, [{ nome, nivel: 1, fonte }])
  if (!r.ok) throw new Error(r.erro)
  return (r.valor as string[])[0]!
}

const assuntos = (disciplinaId: string) =>
  b.raw.prepare('select id, titulo, lei_seca as leiSeca, incidencia, incidencia_fonte as fonte from topics where discipline_id = ? order by ordem').all(disciplinaId) as {
    id: string
    titulo: string
    leiSeca: number
    incidencia: string | null
    fonte: string | null
  }[]

const materias = async (): Promise<string[]> => (await listarDisciplinas(b)).map((d) => d.nome)

describe('catálogo', () => {
  it('o canal devolve o catálogo visto pelo concurso aberto', async () => {
    const r = await chamar(CANAIS.catalogoLer)
    const todas = (r.ok ? (r.valor as { materias: { nome: string; noEdital: boolean }[] }[]) : []).flatMap((a) => a.materias)
    expect(todas).toHaveLength(71)
    expect(todas.find((m) => m.nome === 'Informática')!.noEdital).toBe(true)
    expect(todas.find((m) => m.nome === 'Física')!.noEdital).toBe(false)
  })
})

describe('acrescentar', () => {
  it('com fonte, copia os títulos, inteiros e na ordem, e não a incidência', async () => {
    const id = await acrescentar('Legislação de Trânsito', 'prf')
    const doEdital = EDITAIS.prf!.topicos.filter((t) => t.disciplina === 'legislacao-transito')
    expect(doEdital.some((t) => t.titulo.length > 200)).toBe(true)
    expect(assuntos(id).map(({ titulo, leiSeca, incidencia, fonte }) => ({ titulo, leiSeca: !!leiSeca, incidencia, fonte }))).toEqual(
      doEdital.map((t) => ({ titulo: t.titulo, leiSeca: t.leiSeca ?? false, incidencia: null, fonte: null }))
    )
  })

  it('sem fonte, a matéria entra sem assuntos', async () => {
    const id = await acrescentar('Física')
    expect(assuntos(id)).toEqual([])
    expect(await materias()).toContain('Física')
  })

  it('fonte que não existe é erro, e nada é gravado', async () => {
    const antes = await materias()
    const r = await chamar(CANAIS.extrasAcrescentar, [
      { nome: 'Economia', nivel: 1, fonte: null },
      { nome: 'Física', nivel: 1, fonte: 'nao-existe' }
    ])
    expect(r).toEqual({ ok: false, erro: 'Não há assuntos prontos de Física nesse edital.' })
    expect(await materias()).toEqual(antes)
    expect(motor.mudancas).toBe(0)
  })

  it('as recusas do banco chegam à tela', async () => {
    expect(await chamar(CANAIS.extrasAcrescentar, [{ nome: 'informatica', nivel: 1, fonte: null }])).toEqual({ ok: false, erro: 'Informática já está no edital.' })
    expect(await chamar(CANAIS.extrasAcrescentar, [{ nome: 'Economia', nivel: 9, fonte: null }])).toEqual({ ok: false, erro: 'O nível deve ser de 1 a 4.' })
    expect((await chamar(CANAIS.extrasAcrescentar, [])).ok).toBe(false)
  })
})

describe('o que o edital aberto tem com outro nome', () => {
  // a PF chama de "Português", "Contabilidade" e "Direito Penal e Processual Penal"
  it.each([
    ['direito  penal', 'Direito Penal'],
    ['Contabilidade Geral', 'Contabilidade Geral'],
    ['Lingua Portuguesa', 'Língua Portuguesa']
  ])('%s é recusada pelo nome do catálogo, e nada é gravado', async (digitado, nome) => {
    const antes = await materias()
    const r = await chamar(CANAIS.extrasAcrescentar, [
      { nome: 'Economia', nivel: 1, fonte: null },
      { nome: digitado, nivel: 1, fonte: null }
    ])
    expect(r).toEqual({ ok: false, erro: `${nome} já está no seu edital.` })
    expect(await materias()).toEqual(antes)
    expect(motor.mudancas).toBe(0)
  })

  it('renomear uma extra para um desses nomes também é recusado', async () => {
    const id = await acrescentar('Economia')
    expect(await chamar(CANAIS.extraRenomear, id, 'Direito Penal')).toEqual({ ok: false, erro: 'Direito Penal já está no seu edital.' })
    expect(await materias()).toContain('Economia')
    expect(motor.mudancas).toBe(1)
  })
})

describe('assuntos', () => {
  it('parte o texto por linha e tira espaços e marcadores do começo', async () => {
    const id = await acrescentar('Economia')
    const r = await chamar(CANAIS.assuntosAcrescentar, id, '  - Oferta e demanda\r\n• Inflação\n\n-Juros\n\t•  Câmbio  \ninflação\nPIB - produto interno bruto')
    expect(r).toEqual({ ok: true, valor: { entraram: 5, repetidos: 1 } })
    expect(assuntos(id).map((a) => a.titulo)).toEqual(['Oferta e demanda', 'Inflação', 'Juros', 'Câmbio', 'PIB - produto interno bruto'])
  })
})

describe('o motor', () => {
  it('cada canal que grava avisa o motor uma vez; os de leitura, nenhuma', async () => {
    const avisos = async (canal: Canal, ...args: unknown[]): Promise<number> => {
      const antes = motor.mudancas
      const r = await chamar(canal, ...args)
      expect(r).toMatchObject({ ok: true })
      return motor.mudancas - antes
    }
    expect(await avisos(CANAIS.catalogoLer)).toBe(0)
    expect(await avisos(CANAIS.extrasAcrescentar, [{ nome: 'Economia', nivel: 2, fonte: null }])).toBe(1)
    const id = (await listarDisciplinas(b)).find((d) => d.nome === 'Economia')!.id
    expect(await avisos(CANAIS.extraRenomear, id, 'Economia Brasileira')).toBe(1)
    expect(await avisos(CANAIS.assuntosAcrescentar, id, 'Juros\nCâmbio')).toBe(1)
    const [juros, cambio] = assuntos(id)
    expect(await avisos(CANAIS.assuntoRenomear, juros!.id, 'Taxa de juros')).toBe(1)
    expect(await avisos(CANAIS.assuntoExcluir, cambio!.id)).toBe(1)
    expect(assuntos(id).map((a) => a.titulo)).toEqual(['Taxa de juros'])
    expect(await avisos(CANAIS.extraExclusao, id)).toBe(0)
    expect(await chamar(CANAIS.extraExclusao, id)).toMatchObject({ ok: true, valor: { nome: 'Economia Brasileira', apaga: true, assuntos: 1 } })
    expect(await avisos(CANAIS.extraExcluir, id)).toBe(1)
    expect(await materias()).not.toContain('Economia Brasileira')
  })

  it('excluir devolve quantos blocos saíram', async () => {
    const id = await acrescentar('Economia')
    expect(await chamar(CANAIS.extraExcluir, id)).toEqual({ ok: true, valor: { blocos: 0 } })
  })
})

describe('planejamento', () => {
  const entrada = async (fatiaExtras: number) => ({ modo: 'cronograma', conteudo: 'mentor', disciplinas: ['informatica', await acrescentar('Economia')], fatiaExtras })

  it('aceita a fatia das extras', async () => {
    expect(await chamar(CANAIS.planejamentoPrevia, await entrada(30))).toMatchObject({ ok: true })
  })

  it('a faixa da fatia é conferida no banco, com a mensagem para a pessoa', async () => {
    expect(await chamar(CANAIS.planejamentoPrevia, await entrada(7))).toEqual({ ok: false, erro: 'O tempo para as extras vai de 5% a 50%, de 5 em 5.' })
  })
})

describe('situação e assuntos do edital (6.40)', () => {
  beforeEach(async () => {
    const disciplina = EDITAL_DE_TESTE.disciplinas[0]!.id
    await aplicarSeed(b, { ...EDITAL_DE_TESTE, topicos: [
      { id: 't-1', disciplina, numero: '1', titulo: 'Primeiro' },
      { id: 't-2', disciplina, numero: '2', titulo: 'Segundo' }
    ] })
  })
  const doEdital = async () => {
    const r = await chamar(CANAIS.editalProgresso)
    if (!r.ok) throw new Error(r.erro)
    return (r.valor as { id: string; topicos: { id: string; situacao: string }[] }[]).find((d) => d.topicos.length)!
  }

  it('marca a situação e o progresso muda', async () => {
    const [primeiro] = (await doEdital()).topicos
    expect(await chamar(CANAIS.situacaoDefinir, primeiro!.id, 'finalizado')).toMatchObject({ ok: true })
    expect((await doEdital()).topicos[0]).toMatchObject({ situacao: 'finalizado' })
    expect(motor.mudancas).toBe(1)
  })

  it('situação que não existe é recusada, e nada é gravado', async () => {
    const [primeiro] = (await doEdital()).topicos
    expect((await chamar(CANAIS.situacaoDefinir, primeiro!.id, 'x')).ok).toBe(false)
    expect((await doEdital()).topicos[0]).toMatchObject({ situacao: 'nao_iniciado' })
    expect(motor.mudancas).toBe(0)
  })

  it('assunto do edital é guardado, e restaurado', async () => {
    const [primeiro] = (await doEdital()).topicos
    expect(await chamar(CANAIS.assuntoExcluir, primeiro!.id)).toEqual({ ok: true, valor: { guardado: true } })
    expect((await doEdital()).topicos.map((t) => t.id)).not.toContain(primeiro!.id)
    expect(await chamar(CANAIS.assuntoRestaurar, primeiro!.id)).toMatchObject({ ok: true })
    expect((await doEdital()).topicos.map((t) => t.id)).toContain(primeiro!.id)
    expect(motor.mudancas).toBe(2)
  })
})

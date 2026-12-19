// Caderno de erros do app (prévia docs/design/previas/caderno-cronometro c2/c3): registro manual de cada erro.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import { abrirBanco, aplicarSeed, editarErro, errosPorAssunto, excluirErro, listarErros, migrar, registrarErro, type Banco, type Edital } from '../src/index'

let b: Banco
const AGORA = '2026-12-17T13:00:00.000Z'
const dias = (n: number) => new Date(Date.parse(AGORA) - n * 86_400_000).toISOString()

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  const ins = b.raw.prepare('insert into topics (id, discipline_id, ordem, titulo) values (?, ?, ?, ?)')
  ins.run('pt-crase', 'portugues', 1, 'Crase')
  ins.run('pt-regencia', 'portugues', 2, 'Regência')
  ins.run('adm-atos', 'direito-administrativo', 1, 'Atos administrativos')
})
afterEach(() => b.fechar())

const erro = (p: Partial<Parameters<typeof registrarErro>[1]> = {}) => ({
  disciplinaId: 'portugues',
  topicoId: 'pt-crase',
  motivo: 'confundi' as const,
  enunciado: 'Há crase antes de palavra masculina.',
  respostaCerta: 'E',
  anotacao: 'Só com "à moda de" subentendido.',
  ...p
})

describe('caderno de erros', () => {
  it('grava o erro com matéria, tópico, motivo, enunciado, resposta certa e anotação', async () => {
    const e = await registrarErro(b, erro(), AGORA)
    const { itens } = await listarErros(b, {}, AGORA)
    expect(itens).toEqual([
      {
        id: e.id,
        disciplinaId: 'portugues',
        disciplina: 'Português',
        topicoId: 'pt-crase',
        topico: 'Crase',
        motivo: 'confundi',
        enunciado: 'Há crase antes de palavra masculina.',
        respostaCerta: 'E',
        anotacao: 'Só com "à moda de" subentendido.',
        criadoEm: AGORA
      }
    ])
  })

  it('aceita erro sem tópico, sem resposta certa e sem anotação; tira os espaços das pontas', async () => {
    await registrarErro(b, erro({ topicoId: null, respostaCerta: '  ', anotacao: null, enunciado: '  Texto.  ' }), AGORA)
    const [e] = (await listarErros(b, {}, AGORA)).itens
    expect(e).toMatchObject({ topicoId: null, topico: null, respostaCerta: null, anotacao: null, enunciado: 'Texto.' })
  })

  it('recusa enunciado vazio, matéria que não existe e tópico de outra matéria', async () => {
    await expect(registrarErro(b, erro({ enunciado: '   ' }), AGORA)).rejects.toThrow('enunciado')
    await expect(registrarErro(b, erro({ disciplinaId: 'nao-existe', topicoId: null }), AGORA)).rejects.toThrow('Matéria')
    await expect(registrarErro(b, erro({ topicoId: 'adm-atos' }), AGORA)).rejects.toThrow('tópico')
  })

  it('filtra por matéria, por tópico e por motivo; os contadores seguem matéria e tópico, mas não o motivo', async () => {
    await registrarErro(b, erro({ motivo: 'confundi' }), dias(1))
    await registrarErro(b, erro({ motivo: 'nao_sabia' }), dias(2))
    await registrarErro(b, erro({ topicoId: 'pt-regencia', motivo: 'li_errado' }), dias(3))
    await registrarErro(b, erro({ disciplinaId: 'direito-administrativo', topicoId: 'adm-atos', motivo: 'chute' }), dias(10))

    const portugues = await listarErros(b, { disciplinaId: 'portugues' }, AGORA)
    expect(portugues.itens).toHaveLength(3)
    expect(portugues.porMotivo).toEqual({ nao_sabia: 1, confundi: 1, li_errado: 1, falta_tempo: 0, chute: 0 })

    const crase = await listarErros(b, { disciplinaId: 'portugues', topicoId: 'pt-crase' }, AGORA)
    expect(crase.itens.map((e) => e.motivo)).toEqual(['confundi', 'nao_sabia'])

    const soConfundi = await listarErros(b, { topicoId: 'pt-crase', motivo: 'confundi' }, AGORA)
    expect(soConfundi.itens).toHaveLength(1)
    expect(soConfundi.porMotivo.nao_sabia).toBe(1)
  })

  it('ordena dos mais recentes para os mais antigos (ou o contrário) e conta os dos últimos 7 dias', async () => {
    await registrarErro(b, erro({ enunciado: 'antigo' }), dias(10))
    await registrarErro(b, erro({ enunciado: 'recente' }), dias(1))
    const r = await listarErros(b, {}, AGORA)
    expect(r.itens.map((e) => e.enunciado)).toEqual(['recente', 'antigo'])
    expect(r.total).toBe(2)
    expect(r.ultimos7Dias).toBe(1)
    expect((await listarErros(b, { ordem: 'antigos' }, AGORA)).itens.map((e) => e.enunciado)).toEqual(['antigo', 'recente'])
  })

  it('edita e exclui um erro', async () => {
    const e = await registrarErro(b, erro(), AGORA)
    await editarErro(b, e.id, erro({ motivo: 'falta_tempo', anotacao: 'nova' }))
    expect((await listarErros(b, {}, AGORA)).itens[0]).toMatchObject({ motivo: 'falta_tempo', anotacao: 'nova', criadoEm: AGORA })
    await excluirErro(b, e.id)
    expect((await listarErros(b, {}, AGORA)).itens).toEqual([])
    await expect(excluirErro(b, e.id)).rejects.toThrow('não encontrado')
  })
})

describe('caderno de erros em PDF: agrupamento por assunto', () => {
  beforeEach(async () => {
    await registrarErro(b, erro({ topicoId: 'pt-regencia', enunciado: 'regência' }), dias(1))
    await registrarErro(b, erro({ enunciado: 'crase antiga' }), dias(5))
    await registrarErro(b, erro({ topicoId: null, enunciado: 'solto' }), dias(0))
    await registrarErro(b, erro({ enunciado: 'crase nova' }), dias(2))
    await registrarErro(b, erro({ disciplinaId: 'direito-administrativo', topicoId: 'adm-atos', enunciado: 'outra matéria' }), dias(0))
  })

  it('a matéria inteira, na ordem do edital, o mais recente primeiro, e os sem assunto no fim', async () => {
    const r = await errosPorAssunto(b, 'portugues')
    expect(r.materia).toBe('Português')
    expect(r.grupos.map((g) => [g.assunto, g.erros.map((e) => e.enunciado)])).toEqual([
      ['Crase', ['crase nova', 'crase antiga']],
      ['Regência', ['regência']],
      [null, ['solto']]
    ])
  })

  it('um assunto só', async () => {
    const r = await errosPorAssunto(b, 'portugues', 'pt-regencia')
    expect(r.grupos.map((g) => g.assunto)).toEqual(['Regência'])
  })

  it('sem erros, não há o que exportar', async () => {
    await expect(errosPorAssunto(b, 'portugues', 'adm-atos')).rejects.toThrow(/Nenhum erro/)
  })
})

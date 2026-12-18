// SPEC 4.8: Bizu com páginas (docs/plano-bizu.md, etapa 1).
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DOC_VAZIO, type DocBizu } from '@pf/core-engine'
import edital from './edital-teste.json'
import {
  abrirBanco,
  abrirBizu,
  adotarBizuDoBloco,
  aplicarSeed,
  bizuAntigoDoBloco,
  marcarFavorita,
  gerarMetaSemanal,
  listarFavoritas,
  converterBizusAntigos,
  criarPagina,
  duplicarPagina,
  excluirPagina,
  listarBizus,
  listarErros,
  migrar,
  ordenarPaginas,
  progressoEdital,
  registrarErro,
  salvarPagina,
  type Banco,
  type Edital
} from '../src/index'

let b: Banco
const AGORA = '2026-12-18T13:00:00.000Z'
const mais = (min: number) => new Date(Date.parse(AGORA) + min * 60_000).toISOString()
const doc = (texto: string): DocBizu => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }] })
const titulos = async (topicoId: string) => (await abrirBizu(b, topicoId)).paginas.map((p) => p.titulo)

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

describe('Bizu com páginas', () => {
  it('assunto sem Bizu abre sem páginas e não cria nada', async () => {
    expect(await abrirBizu(b, 'pt-crase')).toEqual({ topicoId: 'pt-crase', topico: 'Crase', disciplinaId: 'portugues', disciplina: 'Português', editadoEm: null, paginas: [] })
    expect(await listarBizus(b, {})).toEqual([])
    await expect(abrirBizu(b, 'nao-existe')).rejects.toThrow('Assunto não encontrado')
  })

  it('cria páginas em ordem, com título padrão numerado', async () => {
    await criarPagina(b, 'pt-crase', {}, AGORA)
    await criarPagina(b, 'pt-crase', { titulo: '  Casos proibidos ' }, mais(1))
    const r = await abrirBizu(b, 'pt-crase')
    expect(r.paginas.map(({ titulo, conteudo }) => ({ titulo, conteudo }))).toEqual([
      { titulo: 'Página 1', conteudo: DOC_VAZIO },
      { titulo: 'Casos proibidos', conteudo: DOC_VAZIO }
    ])
    expect(r.editadoEm).toBe(mais(1))
  })

  it('salva título e conteúdo e atualiza a última edição', async () => {
    const { id } = await criarPagina(b, 'pt-crase', {}, AGORA)
    await salvarPagina(b, id, { titulo: 'Regra geral', conteudo: doc('Crase é fusão de a + a.') }, mais(5))
    const r = await abrirBizu(b, 'pt-crase')
    expect(r.paginas).toEqual([{ id, titulo: 'Regra geral', conteudo: doc('Crase é fusão de a + a.') }])
    expect(r.editadoEm).toBe(mais(5))
  })

  it('guarda só o que o editor conhece', async () => {
    const { id } = await criarPagina(b, 'pt-crase', {}, AGORA)
    await salvarPagina(b, id, { titulo: 'x', conteudo: { type: 'doc', content: [{ type: 'iframe', attrs: { src: 'http://x' }, content: [{ type: 'text', text: 'texto' }] }] } }, AGORA)
    expect((await abrirBizu(b, 'pt-crase')).paginas[0]!.conteudo).toEqual(doc('texto'))
  })

  it('título em branco volta ao número da página', async () => {
    const { id } = await criarPagina(b, 'pt-crase', { titulo: 'Antes' }, AGORA)
    await salvarPagina(b, id, { titulo: '   ', conteudo: DOC_VAZIO }, AGORA)
    expect(await titulos('pt-crase')).toEqual(['Página 1'])
  })

  it('recusa salvar página que não existe ou conteúdo inválido, sem tocar no que está gravado', async () => {
    const { id } = await criarPagina(b, 'pt-crase', {}, AGORA)
    await salvarPagina(b, id, { titulo: 'A', conteudo: doc('meu texto') }, AGORA)
    await expect(salvarPagina(b, 'nao-existe', { titulo: 'B', conteudo: DOC_VAZIO }, AGORA)).rejects.toThrow('Página não encontrada')
    await expect(salvarPagina(b, id, { titulo: 'B', conteudo: 'quebrado' }, AGORA)).rejects.toThrow('Bizu')
    expect((await abrirBizu(b, 'pt-crase')).paginas[0]).toEqual({ id, titulo: 'A', conteudo: doc('meu texto') })
  })

  it('duplica a página logo depois da original', async () => {
    const a = await criarPagina(b, 'pt-crase', { titulo: 'A' }, AGORA)
    await criarPagina(b, 'pt-crase', { titulo: 'B' }, AGORA)
    await salvarPagina(b, a.id, { titulo: 'A', conteudo: doc('texto de A') }, AGORA)
    const copia = await duplicarPagina(b, a.id, AGORA)
    const r = await abrirBizu(b, 'pt-crase')
    expect(r.paginas.map((p) => p.titulo)).toEqual(['A', 'A (cópia)', 'B'])
    expect(r.paginas[1]).toEqual({ id: copia.id, titulo: 'A (cópia)', conteudo: doc('texto de A') })
  })

  it('reordena, e recusa lista que não bate com as páginas do assunto', async () => {
    const ids: string[] = []
    for (const titulo of ['A', 'B', 'C']) ids.push((await criarPagina(b, 'pt-crase', { titulo }, AGORA)).id)
    const outra = await criarPagina(b, 'pt-regencia', { titulo: 'Z' }, AGORA)
    await ordenarPaginas(b, 'pt-crase', [ids[2]!, ids[0]!, ids[1]!], mais(2))
    expect(await titulos('pt-crase')).toEqual(['C', 'A', 'B'])
    for (const errada of [[ids[0]!], [ids[0]!, ids[1]!, outra.id], [ids[0]!, ids[0]!, ids[1]!]]) await expect(ordenarPaginas(b, 'pt-crase', errada, AGORA)).rejects.toThrow('páginas')
    expect(await titulos('pt-crase')).toEqual(['C', 'A', 'B'])
  })

  it('excluir a última página apaga o Bizu do assunto', async () => {
    const a = await criarPagina(b, 'pt-crase', { titulo: 'A' }, AGORA)
    const c = await criarPagina(b, 'pt-crase', { titulo: 'C' }, AGORA)
    await excluirPagina(b, a.id, AGORA)
    expect(await titulos('pt-crase')).toEqual(['C'])
    await excluirPagina(b, c.id, AGORA)
    expect((await abrirBizu(b, 'pt-crase')).editadoEm).toBeNull()
    expect(await listarBizus(b, {})).toEqual([])
    await expect(excluirPagina(b, c.id, AGORA)).rejects.toThrow('Página não encontrada')
  })

  it('a lâmpada do Edital acende para o assunto com Bizu', async () => {
    const aceso = async () => (await progressoEdital(b)).find((d) => d.id === 'portugues')!.topicos.map((t) => t.temBizu)
    expect(await aceso()).toEqual([false, false])
    await criarPagina(b, 'pt-crase', {}, AGORA)
    expect(await aceso()).toEqual([true, false])
  })
})

describe('lista de Bizus (Materiais)', () => {
  beforeEach(async () => {
    const a = await criarPagina(b, 'pt-crase', { titulo: 'Regra geral' }, AGORA)
    await salvarPagina(b, a.id, { titulo: 'Regra geral', conteudo: doc('Fusão de preposição e artigo.') }, AGORA)
    await criarPagina(b, 'pt-crase', { titulo: 'Casos proibidos' }, mais(1))
    await criarPagina(b, 'pt-regencia', { titulo: 'Verbos' }, mais(3))
    await criarPagina(b, 'adm-atos', { titulo: 'Atributos' }, mais(2))
  })

  it('traz matéria, assunto, páginas e última edição, do mais recente ao mais antigo', async () => {
    const l = await listarBizus(b, {})
    expect(l.map((x) => x.topico)).toEqual(['Regência', 'Atos administrativos', 'Crase'])
    expect(l[2]).toEqual({ topicoId: 'pt-crase', topico: 'Crase', disciplinaId: 'portugues', disciplina: 'Português', editadoEm: mais(1), paginas: ['Regra geral', 'Casos proibidos'] })
  })

  it('filtra por matéria e por assunto', async () => {
    expect((await listarBizus(b, { disciplinaId: 'portugues' })).map((x) => x.topicoId)).toEqual(['pt-regencia', 'pt-crase'])
    expect((await listarBizus(b, { disciplinaId: 'portugues', topicoId: 'pt-crase' })).map((x) => x.topicoId)).toEqual(['pt-crase'])
  })

  it('busca no texto, no título da página e no assunto, sem ligar para acento e maiúscula', async () => {
    const busca = async (texto: string) => (await listarBizus(b, { texto })).map((x) => x.topicoId)
    expect(await busca('FUSAO preposicao')).toEqual(['pt-crase'])
    expect(await busca('atributos')).toEqual(['adm-atos'])
    expect(await busca('regencia')).toEqual(['pt-regencia'])
    expect(await busca('inexistente')).toEqual([])
    expect(await busca('100%')).toEqual([])
  })
})

describe('Bizus antigos em Markdown', () => {
  it('viram a página 1, uma vez só, e o texto antigo fica guardado', async () => {
    b.raw.prepare("update topics set bizu_md = '# Dica\nantes de *masculino* não' where id = 'pt-crase'").run()
    b.raw.prepare("update topics set bizu_md = '  ' where id = 'pt-regencia'").run()
    expect(await converterBizusAntigos(b, AGORA)).toBe(1)
    const r = await abrirBizu(b, 'pt-crase')
    expect(r.paginas).toHaveLength(1)
    expect(r.paginas[0]!.titulo).toBe('Página 1')
    expect(r.paginas[0]!.conteudo.content[0]).toEqual({ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Dica' }] })
    expect(await converterBizusAntigos(b, mais(1))).toBe(0)
    expect((await abrirBizu(b, 'pt-crase')).paginas).toHaveLength(1)
    expect(b.raw.prepare("select bizu_md as md from topics where id = 'pt-crase'").get()).toEqual({ md: '# Dica\nantes de *masculino* não' })
  })

  it('Bizu excluído não volta na próxima conversão', async () => {
    b.raw.prepare("update topics set bizu_md = 'velho' where id = 'pt-crase'").run()
    await converterBizusAntigos(b, AGORA)
    await excluirPagina(b, (await abrirBizu(b, 'pt-crase')).paginas[0]!.id, AGORA)
    expect(await converterBizusAntigos(b, AGORA)).toBe(0)
    expect((await abrirBizu(b, 'pt-crase')).paginas).toEqual([])
  })
})

describe('troca de edital', () => {
  // O edital de teste não tem tópicos: aplicar de novo tira do edital os três tópicos criados acima.
  const restantes = () => (b.raw.prepare('select id from topics order by id').all() as { id: string }[]).map((r) => r.id)

  it('não apaga o assunto com Bizu que saiu do edital', async () => {
    const { id } = await criarPagina(b, 'pt-crase', {}, AGORA)
    await salvarPagina(b, id, { titulo: 'A', conteudo: doc('horas de trabalho') }, AGORA)
    await aplicarSeed(b, edital as Edital)
    expect(restantes()).toEqual(['pt-crase'])
    expect((await abrirBizu(b, 'pt-crase')).paginas[0]!.conteudo).toEqual(doc('horas de trabalho'))
  })

  it('não apaga o assunto com Bizu antigo ainda não convertido', async () => {
    b.raw.prepare("update topics set bizu_md = 'velho' where id = 'pt-regencia'").run()
    await aplicarSeed(b, edital as Edital)
    expect(restantes()).toEqual(['pt-regencia'])
  })

  it('o erro anotado não perde o assunto', async () => {
    await registrarErro(b, { disciplinaId: 'portugues', topicoId: 'pt-crase', motivo: 'confundi', enunciado: 'x' }, AGORA)
    await aplicarSeed(b, edital as Edital)
    expect((await listarErros(b, {}, AGORA)).itens[0]!.topico).toBe('Crase')
  })
})

describe('Bizu antigo guardado no bloco', () => {
  const bloco = async (id: string, topicoId: string | null, md: string | null) => {
    const meta = await gerarMetaSemanal(b, AGORA)
    b.raw
      .prepare("insert into meta_items (id, meta_id, kind, activity_type, discipline_id, topic_id, duration_min, scheduled_date, bizu_md, created_at) values (?, ?, 'activity', 'teoria', 'portugues', ?, 60, '2026-12-18', ?, ?)")
      .run(id, meta.id, topicoId, md, AGORA)
  }
  const doBloco = (id: string) => (b.raw.prepare('select bizu_md as md from meta_items where id = ?').get(id) as { md: string | null }).md

  it('em bloco com assunto, a conversão leva o texto para o assunto', async () => {
    await bloco('com', 'pt-crase', 'do bloco')
    expect(await converterBizusAntigos(b, AGORA)).toBe(1)
    expect((await abrirBizu(b, 'pt-crase')).paginas.map((p) => p.conteudo)).toEqual([doc('do bloco')])
    expect(doBloco('com')).toBeNull()
  })

  it('em bloco sem assunto, o texto espera a escolha do assunto e vira página, uma vez só', async () => {
    await bloco('sem', null, 'regra solta')
    expect(await converterBizusAntigos(b, AGORA)).toBe(0)
    expect(await bizuAntigoDoBloco(b, 'sem')).toBe('regra solta')
    await criarPagina(b, 'pt-crase', { titulo: 'Já existia' }, AGORA)
    await adotarBizuDoBloco(b, 'sem', 'pt-crase', mais(1))
    await adotarBizuDoBloco(b, 'sem', 'pt-crase', mais(2))
    const r = await abrirBizu(b, 'pt-crase')
    expect(r.paginas.map((p) => p.titulo)).toEqual(['Já existia', 'Página 2'])
    expect(r.paginas[1]!.conteudo).toEqual(doc('regra solta'))
    expect(await bizuAntigoDoBloco(b, 'sem')).toBe('')
  })

  it('não leva o texto para o assunto de outra matéria', async () => {
    await bloco('sem', null, 'regra solta')
    await expect(adotarBizuDoBloco(b, 'sem', 'adm-atos', AGORA)).rejects.toThrow('outra matéria')
    expect(doBloco('sem')).toBe('regra solta')
  })

  it('Favoritas mostram o Bizu do assunto; sem assunto, o texto antigo do bloco', async () => {
    await bloco('com', 'pt-crase', null)
    await bloco('sem', null, 'regra solta')
    await marcarFavorita(b, 'com', true)
    await marcarFavorita(b, 'sem', true)
    const { id } = await criarPagina(b, 'pt-crase', {}, AGORA)
    await salvarPagina(b, id, { titulo: '', conteudo: doc('antes de masculino, não') }, AGORA)
    const textos = Object.fromEntries((await listarFavoritas(b)).map((f) => [f.id, f.bizu]))
    expect(textos).toEqual({ com: 'antes de masculino, não', sem: 'regra solta' })
  })
})

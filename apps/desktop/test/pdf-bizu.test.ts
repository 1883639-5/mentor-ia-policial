// SPEC 4.8 — exportação do Bizu em PDF: nomes, HTML do documento e gravação na pasta.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { DocBizu } from '@pf/core-engine'
import { gravarPdf } from '../src/main/pdf-arquivo'
import { dataHoraBR, htmlDoBizu, htmlDoCaderno, rodapeDoPdf } from '@pf/servicos/pdf-html'
import { nomeSeguro, segmentosDoPdfBizu, segmentosDoPdfCaderno } from '../src/shared/pdf-nomes'

const doc = (...content: DocBizu['content']): DocBizu => ({ type: 'doc', content })

describe('nome do arquivo do PDF', () => {
  it('tira o que o Windows não aceita', () => {
    expect(nomeSeguro('Lei 8.112/90: "deveres" <e> proibições?*|')).toBe('Lei 8.112 90 deveres e proibições')
    expect(nomeSeguro('Conceito e aplicação.  ')).toBe('Conceito e aplicação')
    expect(nomeSeguro('CON')).toBe('CON_')
    expect(nomeSeguro(' /// ')).toBe('Sem nome')
  })

  it('corta nomes longos sem deixar ponto ou espaço no fim', () => {
    const n = nomeSeguro('palavra '.repeat(40))
    expect(n.length).toBeLessThanOrEqual(100)
    expect(n).toBe(n.trim())
  })

  it('vai para concurso, Bizus, matéria', () => {
    expect(segmentosDoPdfBizu({ sigla: 'PF', cargo: 'Agente' }, 'Direito Constitucional', 'Defesa do Estado: segurança pública')).toEqual([
      'PF - Agente',
      'Bizus',
      'Direito Constitucional',
      'Defesa do Estado segurança pública.pdf'
    ])
  })

  it('não há dois assuntos dos editais que caiam no mesmo arquivo', () => {
    const raiz = join(__dirname, '../../../data/perfis')
    for (const id of readdirSync(raiz)) {
      const e = JSON.parse(readFileSync(join(raiz, id, 'edital.json'), 'utf8')) as { topicos: { disciplina: string; titulo: string }[] }
      const nomes = e.topicos.map((t) => `${t.disciplina}/${nomeSeguro(t.titulo).toLowerCase()}`)
      expect(new Set(nomes).size, id).toBe(nomes.length)
    }
  })
})

describe('HTML do Bizu', () => {
  const base = {
    concurso: 'Polícia Federal · Agente',
    materia: 'Direito Constitucional',
    assunto: 'Direitos & garantias <fundamentais>',
    editadoEm: '2026-12-17T17:32:00.000Z',
    folhaNova: true,
    fontes: '@font-face{font-family:Inter;src:url(data:x)}',
    paginas: [
      {
        titulo: 'Conceito',
        conteudo: doc(
          { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Casa <é> asilo' }] },
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'aviso', marks: [{ type: 'marca', attrs: { cor: 'verde' } }, { type: 'bold' }] },
              { type: 'hardBreak' },
              { type: 'text', text: 'mão', marks: [{ type: 'estilo', attrs: { fonte: 'mao', cor: 'azul', tamanho: 20 } }] }
            ]
          },
          { type: 'orderedList', attrs: { start: 3 }, content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'três' }] }] }] },
          { type: 'paragraph' }
        )
      },
      { titulo: 'Página 2', conteudo: doc({ type: 'paragraph', content: [{ type: 'text', text: 'fim' }] }) }
    ]
  }
  const html = htmlDoBizu(base)

  it('data e hora de São Paulo', () => {
    expect(dataHoraBR('2026-12-17T17:32:00.000Z')).toBe('17/12/2026, 14:32')
    expect(dataHoraBR('2026-12-18T01:05:00.000Z')).toBe('17/12/2026, 22:05')
  })

  it('cabeçalho com marca, concurso, matéria, assunto e última edição', () => {
    for (const t of ['Delogo<span>Con</span>', 'Polícia Federal · Agente', 'Direito Constitucional', 'Direitos &amp; garantias &lt;fundamentais&gt;', '17/12/2026, 14:32']) expect(html).toContain(t)
  })

  it('mantém a formatação e não deixa o texto virar marcação', () => {
    expect(html).toContain('<h3>Casa &lt;é&gt; asilo</h3>')
    expect(html).toContain('<mark class="m-verde"><b>aviso</b></mark><br>')
    expect(html).toContain('<span class="f-mao c-azul" style="font-size:15pt">mão</span>')
    expect(html).toContain('<ol start="3"><li><p>três</p></li></ol>')
    expect(html).toContain('<p><br></p>')
  })

  it('o alinhamento do texto vai para o papel', () => {
    const alinhado = htmlDoBizu({
      ...base,
      paginas: [{ titulo: '', conteudo: doc({ type: 'heading', attrs: { level: 1, alinhar: 'centro' }, content: [{ type: 'text', text: 'T' }] }, { type: 'paragraph', attrs: { alinhar: 'justificado' } }, { type: 'paragraph' }) }]
    })
    expect(alinhado).toContain('<h3 data-alinhar="centro">T</h3><p data-alinhar="justificado"><br></p><p><br></p>')
    expect(alinhado).toContain('[data-alinhar=justificado]{text-align:justify}')
  })

  it('o título padrão da página não sai no papel', () => {
    expect(html).toContain('<h2>Conceito</h2>')
    expect(html).not.toContain('Página 2')
  })

  it('folha nova por página é escolha', () => {
    expect(html).toContain('class="folhas novas"')
    expect(htmlDoBizu({ ...base, folhaNova: false })).toContain('class="folhas"')
  })

  it('não carrega nada de fora', () => {
    expect(html).toContain("default-src 'none'")
    expect(html).not.toMatch(/https?:\/\/(?!www\.w3\.org)/)
    expect(html).toContain(base.fontes)
  })

  it('rodapé com o texto escapado e a numeração', () => {
    const r = rodapeDoPdf('DelogoCon · Bizu · A <b>')
    expect(r).toContain('DelogoCon · Bizu · A &lt;b&gt;')
    expect(r).toContain('class="pageNumber"')
    expect(r).toContain('class="totalPages"')
  })
})

describe('PDF do caderno de erros', () => {
  const erro = { motivo: 'li_errado' as const, enunciado: 'Linha um\n<linha> dois', respostaCerta: 'E', anotacao: null, criadoEm: '2026-12-17T02:00:00.000Z' }
  const base = { concurso: 'Polícia Federal · Agente', materia: 'Português', assunto: null, geradoEm: '2026-12-18T17:40:00.000Z', fontes: '', grupos: [{ assunto: 'Crase & regência', erros: [erro, erro] }, { assunto: null, erros: [{ ...erro, respostaCerta: null, anotacao: 'Atenção' }] }] }
  const html = htmlDoCaderno(base)

  it('cabeçalho com o total e a data em que foi gerado', () => {
    expect(html).toContain('Todos os assuntos desta matéria (3 erros)')
    expect(html).toContain('18/12/2026, 14:40')
    expect(htmlDoCaderno({ ...base, assunto: 'Crase', grupos: [{ assunto: 'Crase', erros: [erro] }] })).toContain('<dd>Crase (1 erro)</dd>')
  })

  it('separa por assunto, com motivo, dia de São Paulo, enunciado, resposta e anotação', () => {
    expect(html).toContain('<h2 class="grupo">Crase &amp; regência<small>2 erros</small></h2>')
    expect(html).toContain('<h2 class="grupo">Sem assunto<small>1 erro</small></h2>')
    expect(html).toContain('<b>Li errado</b><span>16/12/2026</span>')
    expect(html).toContain('Linha um\n&lt;linha&gt; dois')
    expect(html.match(/Resposta certa:/g)).toHaveLength(2)
    expect(html.match(/Anotação:/g)).toHaveLength(1)
  })

  it('o arquivo é o da matéria, ou o da matéria e assunto', () => {
    const perfil = { sigla: 'PF', cargo: 'Agente' }
    expect(segmentosDoPdfCaderno(perfil, 'Português', null)).toEqual(['PF - Agente', 'Caderno de erros', 'Português.pdf'])
    expect(segmentosDoPdfCaderno(perfil, 'Português', 'Crase: casos')).toEqual(['PF - Agente', 'Caderno de erros', 'Português - Crase casos.pdf'])
  })
})

describe('gravação do PDF', () => {
  let pasta = ''
  beforeEach(() => void (pasta = mkdtempSync(join(tmpdir(), 'pdf-'))))
  afterEach(() => rmSync(pasta, { recursive: true, force: true }))

  it('cria as subpastas e a versão nova fica no lugar da antiga', () => {
    const a = gravarPdf(pasta, ['PF - Agente', 'Bizus', 'x.pdf'], Buffer.from('um'))
    const b = gravarPdf(pasta, ['PF - Agente', 'Bizus', 'x.pdf'], Buffer.from('dois'))
    expect(b).toBe(a)
    expect(a).toBe(join(pasta, 'PF - Agente', 'Bizus', 'x.pdf'))
    expect(readFileSync(a, 'utf8')).toBe('dois')
  })

  it('não inventa a pasta escolhida quando ela não está disponível', () => {
    expect(() => gravarPdf(join(pasta, 'drive-desligado'), ['x.pdf'], Buffer.from('um'))).toThrow(/não está disponível/)
    expect(() => gravarPdf('', ['x.pdf'], Buffer.from('um'))).toThrow(/Escolha a pasta/)
    expect(readdirSync(pasta)).toEqual([])
  })
})

describe('marca no PDF', () => {
  it('é a mesma do ícone atual do app', () => {
    const icone = readFileSync(join(import.meta.dirname, '../build/icone.svg'), 'utf8')
    const desenho = icone.match(/<svg[^>]*>(.*)<\/svg>/s)![1]!.trim()
    const html = htmlDoCaderno({ concurso: 'PF', materia: 'Português', assunto: null, geradoEm: '2026-12-22T12:00:00Z', fontes: '', grupos: [] })
    expect(html).toContain(desenho)
  })
})

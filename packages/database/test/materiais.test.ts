import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  aplicarSeed,
  buscarMateriais,
  criarRascunhoDoCaderno,
  indexarMateriais,
  listarCaderno,
  listarCards,
  listarDocumentos,
  migrar,
  type Banco,
  type Edital,
  type Extrator
} from '../src/index'

let b: Banco
let pasta: string
const AGORA = '2026-12-15T12:00:00.000Z'

const PAG = (n: number, t: string) => `gran.com.br\n${t} Mais um trecho comum de aula para a página ter texto de verdade.\n${n} de 6`
const TEXTOS: Record<string, string[]> = {
  'INFORMÁTICA/Banco de dados.pdf': [PAG(1, 'O modelo relacional usa chave primária.'), PAG(2, 'A cláusula HAVING filtra grupos.'), PAG(3, 'A chave estrangeira aceita nulo.'), PAG(4, 'Normalização elimina redundância.')],
  'D. PENAL e PROCESSUAL PENAL/Provas.pdf': [PAG(1, 'A cadeia de custódia documenta o vestígio.'), PAG(2, 'A prisão preventiva exige fundamento.'), PAG(3, 'O flagrante tem três espécies.'), PAG(4, 'A busca depende de mandado.')],
  'CONTABILIDADE/CADERNOS DE ERROS/Conceitos Básicos.docx': [
    'CONTABILIDADE\n\n004. (QUADRIX/CRO-DF/CONTADOR/2023)\n\nA representação fidedigna deve ser completa, neutra e livre de erros.\n\n006.(CESPE/FUB/CONTADOR/2022)\n\nA informação fidedigna não precisa ser exata.'
  ],
  'INFORMÁTICA/escaneado.pdf': ['', '  ', '']
}
let chamadas: string[] = []
const extrair: Extrator = async (caminho) => {
  const rel = caminho.replace(/\\/g, '/').split(pasta.replace(/\\/g, '/') + '/')[1]!
  chamadas.push(rel)
  if (rel.includes('quebrado')) throw new Error('PDF corrompido')
  return { paginas: TEXTOS[rel] ?? ['texto qualquer'] }
}

function criar(rel: string, conteudo = 'x'): void {
  const p = join(pasta, ...rel.split('/'))
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, conteudo)
}

beforeEach(async () => {
  b = abrirBanco(':memory:')
  migrar(b.raw)
  await aplicarSeed(b, edital as Edital)
  b.raw.prepare("update disciplines set pasta = 'INFORMÁTICA' where id = 'informatica'").run()
  b.raw.prepare("update disciplines set pasta = 'D. PENAL e PROCESSUAL PENAL' where id = 'direito-penal'").run()
  b.raw.prepare("update disciplines set pasta = 'CONTABILIDADE' where id = 'contabilidade'").run()
  pasta = mkdtempSync(join(tmpdir(), 'pf-materiais-'))
  chamadas = []
  for (const rel of Object.keys(TEXTOS)) criar(rel, rel)
  criar('D. PENAL e PROCESSUAL PENAL/Atalho.gdoc', '{}')
  criar('BACKUP - MENTOR/pf-mentor.db', 'não indexar')
  criar('INFORMÁTICA/~$rascunho.docx', 'lixo do Word')
  criar('INFORMÁTICA/desktop.ini', '[x]')
  criar('INFORMÁTICA/quebrado.pdf', 'x')
})
afterEach(() => {
  b.fechar()
  rmSync(pasta, { recursive: true, force: true })
})

const indexar = (opts: Partial<Parameters<typeof indexarMateriais>[1]> = {}) => indexarMateriais(b, { pasta, pastaBackup: join(pasta, 'BACKUP - MENTOR'), extrair, agora: AGORA, ...opts })

describe('6.14 Indexação', () => {
  it('varre a pasta, ignora backup, lixo e desktop.ini e classifica cada documento', async () => {
    const r = await indexar()
    expect(r).toMatchObject({ novos: 6, atualizados: 0, removidos: 0 })
    const docs = await listarDocumentos(b)
    expect(docs.map((d) => d.path).sort()).toEqual([
      'CONTABILIDADE/CADERNOS DE ERROS/Conceitos Básicos.docx',
      'D. PENAL e PROCESSUAL PENAL/Atalho.gdoc',
      'D. PENAL e PROCESSUAL PENAL/Provas.pdf',
      'INFORMÁTICA/Banco de dados.pdf',
      'INFORMÁTICA/escaneado.pdf',
      'INFORMÁTICA/quebrado.pdf'
    ])
    const por = Object.fromEntries(docs.map((d) => [d.path.split('/').pop(), d]))
    expect(por['Banco de dados.pdf']).toMatchObject({ status: 'ok', tipo: 'pdf', paginas: 4, disciplinaId: 'informatica' })
    expect(por['escaneado.pdf']!.status).toBe('sem_texto')
    expect(por['Atalho.gdoc']).toMatchObject({ status: 'pendente_export', disciplinaId: 'direito-penal' })
    expect(por['quebrado.pdf']).toMatchObject({ status: 'erro', erro: 'PDF corrompido' })
    expect(chamadas).not.toContain('D. PENAL e PROCESSUAL PENAL/Atalho.gdoc')
  })
  it('avisa o progresso a cada documento', async () => {
    const vistos: number[] = []
    await indexar({ aoProgresso: (p) => vistos.push(p.feitos) })
    expect(vistos.at(-1)).toBe(6)
    expect(vistos).toEqual([...vistos].sort((a, c) => a - c))
  })
  it('segunda varredura não reprocessa o que não mudou', async () => {
    await indexar()
    chamadas = []
    const r = await indexar()
    expect(r).toMatchObject({ novos: 0, atualizados: 0, removidos: 0 })
    expect(chamadas.filter((c) => !c.includes('quebrado'))).toEqual([]) // só o que deu erro é tentado de novo
  })
  it('arquivo alterado é reprocessado; mudou só a data e o conteúdo é o mesmo, não', async () => {
    await indexar()
    chamadas = []
    const p = join(pasta, 'INFORMÁTICA', 'Banco de dados.pdf')
    utimesSync(p, new Date('2027-01-01'), new Date('2027-01-01'))
    let r = await indexar()
    expect(r.atualizados).toBe(0)
    expect(chamadas).not.toContain('INFORMÁTICA/Banco de dados.pdf')
    writeFileSync(p, 'conteúdo novo e diferente')
    TEXTOS['INFORMÁTICA/Banco de dados.pdf'] = [PAG(1, 'O índice acelera a consulta SQL.'), PAG(2, 'segunda'), PAG(3, 'terceira'), PAG(4, 'quarta')]
    r = await indexar()
    expect(r.atualizados).toBe(1)
    expect((await buscarMateriais(b, 'índice acelera')).resultados).toHaveLength(1)
    expect((await buscarMateriais(b, 'HAVING')).resultados).toHaveLength(0)
  })
  it('arquivo apagado sai do índice e da busca', async () => {
    await indexar()
    rmSync(join(pasta, 'D. PENAL e PROCESSUAL PENAL', 'Provas.pdf'))
    const r = await indexar()
    expect(r.removidos).toBe(1)
    expect((await buscarMateriais(b, 'cadeia de custódia')).resultados).toHaveLength(0)
  })
  it('sem a pasta configurada ou inexistente, avisa', async () => {
    await expect(indexar({ pasta: '' })).rejects.toThrow(/pasta de materiais/i)
    await expect(indexar({ pasta: join(pasta, 'nao-existe') })).rejects.toThrow(/não encontrei/i)
  })
})

describe('6.14 Busca', () => {
  it('acha o trecho sem acento e sem caixa, devolve página, disciplina e o trecho marcado', async () => {
    await indexar()
    const r = await buscarMateriais(b, 'cadeia de custodia')
    expect(r.resultados).toHaveLength(1)
    expect(r.resultados[0]).toMatchObject({ documento: 'D. PENAL e PROCESSUAL PENAL/Provas.pdf', disciplinaId: 'direito-penal', tipo: 'pdf' })
    expect(r.resultados[0]!.paginaIni).toBe(1)
    const marcas = r.resultados[0]!.partes.filter((p) => p.marca).map((p) => p.texto.toLowerCase())
    expect(marcas.join(' ')).toContain('cadeia')
  })
  it('o cabeçalho que se repete em todas as páginas não entra no índice', async () => {
    await indexar()
    expect((await buscarMateriais(b, 'gran.com.br')).resultados).toHaveLength(0)
  })
  it('filtra por disciplina e aceita prefixo na última palavra', async () => {
    await indexar()
    expect((await buscarMateriais(b, 'prisao prevent')).resultados).toHaveLength(1)
    expect((await buscarMateriais(b, 'prisao prevent', { disciplinaId: 'informatica' })).resultados).toHaveLength(0)
  })
  it('consulta vazia não busca; caracteres especiais não quebram o FTS', async () => {
    await indexar()
    expect((await buscarMateriais(b, '   ')).resultados).toEqual([])
    await expect(buscarMateriais(b, 'art. 33, § 4º "x" (y) *')).resolves.toBeTruthy()
  })
  it('respeita o limite de resultados', async () => {
    await indexar()
    expect((await buscarMateriais(b, 'a', { limite: 1 })).resultados.length).toBeLessThanOrEqual(1)
  })
})

describe('6.14 Caderno de Erros', () => {
  it('separa os erros do .docx cujo nome está na pasta CADERNOS DE ERROS ou tem "caderno de erros"', async () => {
    await indexar()
    const l = await listarCaderno(b)
    expect(l.map((x) => x.numero)).toEqual([4, 6])
    expect(l[0]).toMatchObject({ banca: 'QUADRIX', orgao: 'CRO-DF', cargo: 'CONTADOR', ano: 2023, disciplinaId: 'contabilidade', virouCard: false, documento: 'CONTABILIDADE/CADERNOS DE ERROS/Conceitos Básicos.docx' })
  })
  it('um clique cria o rascunho de card, com fonte, e não cria de novo', async () => {
    await indexar()
    const [e] = await listarCaderno(b)
    const r = await criarRascunhoDoCaderno(b, e!.id, AGORA)
    expect(r.ok).toBe(true)
    const cards = await listarCards(b, { status: 'rascunho' })
    expect(cards).toHaveLength(1)
    expect(cards[0]).toMatchObject({ tipo: 'pergunta_resposta', disciplinaId: 'contabilidade', status: 'rascunho' })
    expect(cards[0]!.verso).toContain('representação fidedigna')
    expect(cards[0]!.fonteTexto).toContain('Conceitos Básicos.docx')
    expect(cards[0]!.fonteTexto).toContain('nº 4')
    expect((await listarCaderno(b))[0]!.virouCard).toBe(true)
    await expect(criarRascunhoDoCaderno(b, e!.id, AGORA)).rejects.toThrow(/já virou card/i)
  })
  it('reindexar o arquivo mantém o vínculo com o card que já saiu dele', async () => {
    await indexar()
    const [e] = await listarCaderno(b)
    await criarRascunhoDoCaderno(b, e!.id, AGORA)
    writeFileSync(join(pasta, 'CONTABILIDADE', 'CADERNOS DE ERROS', 'Conceitos Básicos.docx'), 'mudou')
    await indexar()
    const l = await listarCaderno(b)
    expect(l).toHaveLength(2)
    expect(l.find((x) => x.numero === 4)!.virouCard).toBe(true)
    expect(l.find((x) => x.numero === 6)!.virouCard).toBe(false)
  })
})

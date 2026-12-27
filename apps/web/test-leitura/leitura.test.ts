// Mede a leitura de editais de verdade, pelo código do app (desenho de 2026-12-27, seção 10), e compara com data/perfis/*/edital.json.
//
// Precisa de `editais-teste/<perfil>.pdf` e da chave do Gemini em `.env.leitura` (NOME=chave), na raiz do repositório; ARQUIVO_DA_CHAVE
// aponta outro lugar. Nada disso vai para o git. EDITAIS=prf,pf-agente mede só alguns; LEITURAS=1 lê uma vez cada um.
// As respostas ficam em `.spike/leitura-app/`: rodar de novo sem mudar o pedido só refaz a comparação, sem gastar cota.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { semRepetidas, type EditalDaPessoa } from '@pf/core-engine'
import type { Rascunho, RespostaDaLeitura } from '@pf/servicos'
import { describe, expect, it } from 'vitest'
import { abrirPaginas, criarLeitor, ErroDoMotor, erroDaResposta, type Motor } from '../src/edital/leitor'
import { lerPdf } from '../src/edital/pdf'
import { GERACAO, MODELO } from '../src/edital/pedidos'

const RAIZ = fileURLToPath(new URL('../../..', import.meta.url))
const GUARDADAS = `${RAIZ}/.spike/leitura-app`
const CHAVE = process.env.ARQUIVO_DA_CHAVE ?? `${RAIZ}/.env.leitura`
const CARGOS: Record<string, RegExp> = { 'pf-agente': /^agente/i, prf: /policial rodovi/i, 'pcpr-delegado': /delegado/i, 'pmpr-cadete': /cadete/i }
const editais = process.env.EDITAIS?.split(',') ?? Object.keys(CARGOS)
const leituras = Number(process.env.LEITURAS ?? 3)
const pdfDe = (id: string) => `${RAIZ}/editais-teste/${id}.pdf`

const faltam = [CHAVE, ...editais.map(pdfDe)].filter((f) => !existsSync(f))
if (faltam.length) console.warn(`Medição pulada. Faltam: ${faltam.map((f) => f.replace(RAIZ, '')).join(', ')}`)
else mkdirSync(GUARDADAS, { recursive: true })

// ---------- o Gemini direto, com a chave da pessoa ----------

type Uso = { promptTokenCount?: number; candidatesTokenCount?: number }
type Guardada = { pedido: string; texto: string; terminou: boolean; segundos: number; uso: Uso }
/** O limite da chave grátis é 250 mil por minuto. */
const POR_MINUTO = 235_000
const gastos: { quando: number; tokens: number }[] = []
const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

async function caber(tokens: number): Promise<void> {
  for (;;) {
    const recentes = gastos.filter((g) => g.quando > Date.now() - 61_000)
    if (!recentes.length || recentes.reduce((s, g) => s + g.tokens, tokens) <= POR_MINUTO) return
    await dormir(2_000)
  }
}

function motorDireto(nome: string, feitos: Guardada[]): Motor {
  const chave = readFileSync(CHAVE, 'utf8').replace(/^\uFEFF/, '').trim().split('=').pop()!
  return {
    async pedir({ instrucao, esquema, texto = '', sinal }) {
      const pedido = createHash('sha256').update(JSON.stringify([MODELO, instrucao, esquema, texto])).digest('hex')
      const arquivo = `${GUARDADAS}/${nome}.${feitos.length + 1}.json`
      if (existsSync(arquivo)) {
        const g = JSON.parse(readFileSync(arquivo, 'utf8')) as Guardada
        if (g.pedido === pedido) return (feitos.push(g), g)
      }
      const tokens = Math.round((instrucao.length + texto.length) / 3)
      await caber(tokens)
      const inicio = Date.now()
      const gasto = { quando: inicio, tokens }
      gastos.push(gasto)
      let r: Response
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:streamGenerateContent?alt=sse`, {
          method: 'POST',
          signal: AbortSignal.any([sinal, AbortSignal.timeout(180_000)]),
          headers: { 'x-goog-api-key': chave, 'content-type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${instrucao}\n\n${texto}` }] }],
            generationConfig: { ...GERACAO, responseSchema: esquema, thinkingConfig: { thinkingLevel: 'LOW' } }
          })
        })
        if (!r.ok) {
          const { error } = (await r.json()) as { error: { message: string; details?: unknown } }
          console.log(nome, r.status, error.message.replaceAll(chave, '***').slice(0, 200))
          throw erroDaResposta(r.status, error.details) ?? new Error(`O Google recusou: ${r.status}`)
        }
        const g: Guardada = { pedido, texto: '', terminou: false, segundos: 0, uso: {} }
        for (const linha of (await r.text()).split('\n')) {
          if (!linha.startsWith('data:')) continue
          const j = JSON.parse(linha.slice(5)) as { usageMetadata?: Uso; candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] }
          g.uso = j.usageMetadata ?? g.uso
          if (j.candidates?.[0]?.finishReason) g.terminou = j.candidates[0].finishReason === 'STOP'
          for (const p of j.candidates?.[0]?.content?.parts ?? []) if (!p.thought) g.texto += p.text ?? ''
        }
        g.segundos = Math.round((Date.now() - inicio) / 1000)
        gasto.tokens = g.uso.promptTokenCount ?? tokens
        writeFileSync(arquivo, JSON.stringify(g, null, 1))
        feitos.push(g)
        return g
      } catch (e) {
        if (e instanceof ErroDoMotor) throw e
        const mensagem = String((e as Error).message).replaceAll(chave, '***')
        console.log(nome, mensagem)
        throw /recusou/.test(mensagem) ? new Error(mensagem) : new ErroDoMotor('ocupado', 5_000)
      }
    }
  }
}

// ---------- a comparação com o edital revisado ----------

type Certo = {
  itensProva: number
  blocos: { id: string; itens: number }[]
  disciplinas: { id: string; nome: string; itensEstimados: number }[]
  topicos: { titulo: string; disciplina: string }[]
}
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const n = (s: string) => semAcento(s).replace(/[^a-z0-9]/g, '')
const palavras = (s: string) => new Set(semAcento(s).match(/[a-z0-9]{3,}/g) ?? [])
const parecido = (a: string, b: string): number => {
  const [x, y] = [palavras(a), palavras(b)]
  return x.size && y.size ? (2 * [...x].filter((w) => y.has(w)).length) / (x.size + y.size) : 0
}
const IGUAIS = 0.75
/** O edital revisado resumiu alguns itens à mão: o mesmo item é o que cita a mesma norma, ou tem quase todas as palavras dele. */
const normas = (s: string) => (s.match(/\d{1,3}(?:\.\d{3})+|\d{4,}/g) ?? []).map(n).filter((x) => !/^(19|20)\d\d$/.test(x))
function resumo(inteiro: string, resumido: string): boolean {
  const [x, y] = [palavras(inteiro), palavras(resumido)]
  if (normas(resumido).some((k) => normas(inteiro).includes(k))) return true
  return y.size >= 3 && [...y].filter((w) => x.has(w)).length / y.size >= IGUAIS
}
/** Conferidos à mão no PDF em 2026-12-27: o título do edital revisado e as palavras do edital oficial, que a leitura copiou. */
const MESMO_ITEM: Record<string, string> = {
  'Noções de aprendizado de máquina (machine learning) e inteligência artificial': 'Noções de aprendizado de máquina, inteligência artificial',
  'Princípios básicos do Direito Penal': 'Princípios básicos',
  // no edital, só abre a lista de "Lei penal no tempo" em diante, e o app não guarda título que tem subitens como assunto
  'Aplicação da lei penal': 'Lei penal no tempo',
  'Excesso (nas causas de exclusão da ilicitude)': 'Excesso'
}
const fimDe = (t: string) => t.slice(t.lastIndexOf(': ') + 1)

function comparar(id: string, e: EditalDaPessoa, certo: Certo, paginas: string[]) {
  const materias = e.blocos.flatMap((b) => b.materias)
  const assuntos = materias.flatMap((m) => m.assuntos.map((a) => ({ ...a, materia: m })))
  const sobras = materias.flatMap((m) => m.sobras)
  const lidos = n(assuntos.map((a) => a.titulo).join('')) + '|' + assuntos.map((a) => n(fimDe(a.titulo))).join('')
  const usados = new Set<string>()
  const donas = new Map<string, Map<string, number>>()
  const faltam: { titulo: string; sobrou: boolean }[] = []
  const conta = { igual: 0, divisao: 0, redacao: 0, resumido: 0 }
  for (const t of certo.topicos) {
    const k = n(t.titulo)
    const igual = assuntos.find((a) => !usados.has(a.id) && (n(a.titulo) === k || n(fimDe(a.titulo)) === k))
    const [perto] = assuntos.map((a) => ({ a, p: parecido(a.titulo, t.titulo) })).sort((x, y) => y.p - x.p)
    const achado = igual ?? (perto && perto.p >= IGUAIS ? perto.a : undefined)
    if (achado) {
      usados.add(achado.id)
      const d = donas.get(t.disciplina) ?? donas.set(t.disciplina, new Map()).get(t.disciplina)!
      d.set(achado.materia.id, (d.get(achado.materia.id) ?? 0) + 1)
    }
    if (igual) conta.igual++
    else if (lidos.includes(k) || lidos.includes(n(fimDe(t.titulo)))) conta.divisao++
    else if (achado) conta.redacao++
    else if (assuntos.some((a) => resumo(a.titulo, t.titulo) || (t.titulo in MESMO_ITEM && n(a.titulo).includes(n(MESMO_ITEM[t.titulo]!))))) conta.resumido++
    else faltam.push({ titulo: t.titulo, sobrou: sobras.some((s) => n(s.texto).includes(n(fimDe(t.titulo))) || parecido(s.texto, t.titulo) >= 0.6) })
  }
  const certos = certo.topicos.map((t) => n(t.titulo)).join('')
  const aMais = assuntos.filter((a) => !usados.has(a.id) && !certos.includes(n(a.titulo)) && !certos.includes(n(fimDe(a.titulo))) && !certo.topicos.some((t) => parecido(a.titulo, t.titulo) >= IGUAIS || resumo(a.titulo, t.titulo)))

  // com e sem cabeçalho, rodapé e número de página: um assunto pode continuar na página seguinte
  const doPdf = `${n(paginas.join('\n'))}|${n(semRepetidas(paginas).join('\n'))}`
  const inventados = assuntos.filter((a) => a.situacao === 'confere' && !doPdf.includes(n(a.titulo)) && !doPdf.includes(n(fimDe(a.titulo))))

  // número errado que o app mostra como certo
  const errados: string[] = []
  const conferir = (onde: string, q: { valor: number | null; situacao: string }, certo: number | null) => {
    if (q.valor !== null && q.situacao === 'confere' && q.valor !== certo) errados.push(`${onde}: ${q.valor}, e o certo é ${certo ?? 'nenhum'}`)
  }
  conferir('total', e.total, certo.itensProva)
  if (e.blocos.length === certo.blocos.length) e.blocos.forEach((b, i) => conferir(`bloco ${b.nome || b.id}`, b.questoes, certo.blocos[i]!.itens))
  // nos editais da banca da PF e da PRF, só os blocos têm número
  const porMateria = !/^(pf|prf)/.test(id)
  const semDona = new Set(materias.map((m) => m.id))
  const semMateria: string[] = []
  for (const d of certo.disciplinas) {
    const [dona] = [...(donas.get(d.id) ?? [])].sort((x, y) => y[1] - x[1])
    // todos os assuntos dela divididos de outro jeito: vale o nome
    const m = materias.find((x) => (dona ? x.id === dona[0] : n(x.nome) === n(d.nome)))
    if (!m) {
      semMateria.push(d.nome)
      continue
    }
    semDona.delete(m.id)
    conferir(m.nome, m.questoes, porMateria ? d.itensEstimados : null)
  }
  return { materias, assuntos, sobras, conta, faltam, aMais, inventados, errados, semMateria, semDona: materias.filter((m) => semDona.has(m.id)).map((m) => m.nome) }
}

// ---------- a medição ----------

const linhas: string[] = []
const anotar = (l: string) => {
  linhas.push(l)
  writeFileSync(`${GUARDADAS}/relatorio.txt`, linhas.join('\n'))
}
const valor = (r: RespostaDaLeitura): Rascunho => {
  if (!r.ok) throw new Error(`a leitura falhou: ${r.falha}`)
  return r.valor
}

describe.skipIf(faltam.length > 0)('leitura dos editais de verdade', () => {
  for (let vez = 1; vez <= leituras; vez++)
    for (const id of editais)
      it(`${id}, leitura ${vez}`, async () => {
        const dados = new Uint8Array(readFileSync(pdfDe(id)))
        const tamanho = dados.length
        const pdf = await lerPdf(dados)
        if ('falha' in pdf) throw new Error(pdf.falha)
        const aberto = valor(abrirPaginas({ nome: `${id}.pdf`, tamanho }, pdf.paginas))
        expect(aberto.digitalizado).toBe(false)

        const feitos: Guardada[] = []
        const leitor = criarLeitor(motorDireto(`${id}.${vez}`, feitos))
        const q = { pdf: null, sinal: new AbortController().signal }
        const comCargos = valor(await leitor.lerCargos(aberto, q))
        const cargo = comCargos.cargos!.cargos.find((c) => CARGOS[id]!.test(c.nome.replace(/^cargo\s*\d+\s*[:–-]\s*/i, '')))
        if (!cargo) throw new Error(`o cargo não veio: ${comCargos.cargos!.cargos.map((c) => c.nome).join('; ')}`)
        const lido = valor(await leitor.lerConteudo(comCargos, cargo.nome, q))

        const certo = JSON.parse(readFileSync(`${RAIZ}/data/perfis/${id}/edital.json`, 'utf8')) as Certo
        const c = comparar(id, lido.edital!, certo, pdf.paginas)
        const veio = 1 - c.faltam.length / certo.topicos.length
        const paraConferir = c.assuntos.filter((a) => a.situacao === 'conferir')
        anotar(
          [
            `\n## ${id}, leitura ${vez}: ${feitos.length} pedidos, ${feitos.map((g) => `${g.segundos}s`).join(' + ')}, ${feitos.reduce((s, g) => s + (g.uso.promptTokenCount ?? 0), 0)} tokens de entrada`,
            `cargo "${cargo.nome}", ${lido.paginas.length} páginas`,
            `números: total ${lido.edital!.total.valor} (${lido.edital!.total.situacao}), blocos ${lido.edital!.blocos.map((b) => `${b.questoes.valor} (${b.questoes.situacao})`).join(', ')}, matérias ${c.materias.map((m) => m.questoes.valor ?? '—').join(' ')}`,
            `números errados passando por certos: ${c.errados.join('; ') || 'nenhum'}`,
            `matérias: ${c.materias.length} lidas, ${certo.disciplinas.length} no edital revisado; faltam: ${c.semMateria.join(', ') || 'nenhuma'}; a mais: ${c.semDona.join(', ') || 'nenhuma'}; vazias: ${c.materias.filter((m) => !m.assuntos.length).length}`,
            `assuntos do edital revisado: ${certo.topicos.length}; iguais ${c.conta.igual}, divididos de outro jeito ${c.conta.divisao}, com outra redação ${c.conta.redacao}, resumidos no revisado ${c.conta.resumido}, faltam ${c.faltam.length} (${c.faltam.filter((f) => f.sobrou).length} em "Sobrou no edital") → vieram ${(veio * 100).toFixed(1).replace('.', ',')}%`,
            ...c.faltam.map((f) => `  falta${f.sobrou ? ' (sobrou)' : ''}: ${f.titulo.slice(0, 160)}`),
            `assuntos lidos: ${c.assuntos.length}, ${paraConferir.length} para conferir; sobras ${c.sobras.length}; fora do edital revisado ${c.aMais.length}; que passam e não estão no PDF: ${c.inventados.length}`,
            ...c.inventados.map((a) => `  não está no PDF: [${a.materia.nome}] ${a.titulo.slice(0, 160)}`),
            ...c.aMais.map((a) => `  fora do revisado (${a.situacao}): [${a.materia.nome}] p. ${a.pagina} ${a.titulo.slice(0, 140)}`),
            ...paraConferir.map((a) => `  conferir (${a.motivo}): [${a.materia.nome}] p. ${a.pagina} ${a.titulo.slice(0, 140)}`),
            ...c.sobras.map((s) => `  sobra: p. ${s.pagina} ${s.texto.slice(0, 140)}`)
          ].join('\n')
        )
        // o critério da seção 10
        expect.soft(c.semMateria, 'matérias que não vieram').toEqual([])
        expect.soft(c.errados, 'números errados passando por certos').toEqual([])
        expect.soft(veio, 'parte dos assuntos que veio').toBeGreaterThanOrEqual(0.98)
        expect.soft(c.faltam.filter((f) => !f.sobrou).map((f) => f.titulo), 'faltam sem aparecer em "Sobrou no edital"').toEqual([])
        expect.soft(c.inventados.map((a) => a.titulo), 'passam na conferência e não estão no PDF').toEqual([])
      })
})

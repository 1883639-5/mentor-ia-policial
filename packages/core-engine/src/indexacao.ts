// SPEC 6.14 — Indexação de materiais: limpeza, fatias, consulta FTS5 e Caderno de Erros. Funções puras.

export const FATIA = { tamanho: 3000, sobreposicao: 300, minPaginasParaRepetidas: 4, minCaracteresPorPagina: 50 } as const

const linhasDe = (p: string) => p.split('\n').map((l) => l.trim())

/** Descarta a linha que se repete em mais de 50% das páginas (cabeçalho e rodapé). Documento curto demais fica como está. */
export function removerRepetidas(paginas: string[]): string[] {
  if (paginas.length < FATIA.minPaginasParaRepetidas) return paginas
  const contagem = new Map<string, number>()
  for (const p of paginas) for (const l of new Set(linhasDe(p).filter(Boolean))) contagem.set(l, (contagem.get(l) ?? 0) + 1)
  const limite = paginas.length / 2
  const repetidas = new Set([...contagem].filter(([, n]) => n > limite).map(([l]) => l))
  return paginas.map((p) =>
    p
      .split('\n')
      .filter((l) => !repetidas.has(l.trim()))
      .join('\n')
      .trim()
  )
}

/** Média de caracteres por página abaixo de 50: o documento é imagem escaneada (OCR fora do escopo). */
export function paginasSemTexto(paginas: string[]): boolean {
  if (paginas.length === 0) return true
  return paginas.reduce((a, p) => a + p.trim().length, 0) / paginas.length < FATIA.minCaracteresPorPagina
}

export type Fatia = { paginaIni: number; paginaFim: number; titulo: string | null; texto: string }

const pareceTitulo = (l: string) => l.length >= 3 && l.length <= 90 && !/[.;,:]$/.test(l) && /\p{L}/u.test(l) && (/^\d+(\.\d+)*[.)]?\s+\S/.test(l) || l === l.toUpperCase())

/** Fatias de ~3.000 caracteres com 300 de sobreposição, quebrando em título ou parágrafo. */
export function fatiar(paginas: string[], tamanho: number = FATIA.tamanho, sobreposicao: number = FATIA.sobreposicao): Fatia[] {
  // unidades: parágrafos, com a página de origem; parágrafo maior que a fatia é cortado
  const unidades: { texto: string; pagina: number; titulo: boolean }[] = []
  paginas.forEach((p, i) => {
    for (const par of p.split(/\n\s*\n/)) {
      const t = par.trim()
      if (!t) continue
      for (let k = 0; k < t.length; k += tamanho) unidades.push({ texto: t.slice(k, k + tamanho), pagina: i + 1, titulo: t.length <= 90 && !t.includes('\n') && pareceTitulo(t) })
    }
  })
  const fatias: Fatia[] = []
  let atual: { texto: string; ini: number; fim: number; titulo: string | null } | null = null
  let tituloVisto: string | null = null
  const fechar = () => {
    if (!atual) return
    fatias.push({ paginaIni: atual.ini, paginaFim: atual.fim, titulo: atual.titulo, texto: atual.texto })
    atual = null
  }
  for (const u of unidades) {
    if (u.titulo) tituloVisto = u.texto
    if (atual && atual.texto.length + 2 + u.texto.length > tamanho) {
      const cauda: string = atual.texto.slice(-sobreposicao)
      const fimAnterior: number = atual.fim
      fechar()
      atual = { texto: cauda, ini: fimAnterior, fim: fimAnterior, titulo: tituloVisto }
      // a sobreposição não pode estourar a fatia nova
      const folga = tamanho - 2 - u.texto.length
      if (atual.texto.length > folga) atual.texto = folga > 0 ? atual.texto.slice(-folga) : ''
    }
    if (!atual) atual = { texto: u.texto, ini: u.pagina, fim: u.pagina, titulo: tituloVisto }
    else {
      atual.texto = atual.texto ? `${atual.texto}\n\n${u.texto}` : u.texto
      atual.fim = u.pagina
      if (atual.titulo === null || u.titulo) atual.titulo = u.titulo ? u.texto : atual.titulo
    }
  }
  fechar()
  return fatias
}

/** Texto digitado vira consulta segura do FTS5: cada palavra entre aspas, a última aceita prefixo. */
export function consultaFts(texto: string): string {
  const termos = texto.split(/[^\p{L}\p{N}º°ª]+/u).filter(Boolean)
  if (termos.length === 0) return ''
  return termos.map((t, i) => (i === termos.length - 1 ? `"${t}"*` : `"${t}"`)).join(' ')
}

export type ErroDoCaderno = { numero: number; banca: string; orgao: string; cargo: string; ano: number; enunciado: string }

const CABECALHO = /^\s*(\d{1,4})\.\s*\(([^()]+)\)\s*(.*)$/

/** "BANCA/ÓRGÃO/CARGO/ANO"; com barras a mais, o que sobra vai para o cargo. */
function partesDoCabecalho(texto: string): { banca: string; orgao: string; cargo: string; ano: number } | null {
  const p = texto.split('/').map((x) => x.trim())
  const ano = /^\d{4}$/.test(p[p.length - 1] ?? '') ? Number(p[p.length - 1]) : NaN
  if (p.length < 4 || Number.isNaN(ano) || p.slice(0, -1).some((x) => !x)) return null
  return { banca: p[0]!, orgao: p[1]!, cargo: p.slice(2, -1).join('/'), ano }
}

/** Cada erro começa numa linha `NNN. (BANCA/ÓRGÃO/CARGO/ANO)`; o texto vai até o próximo. */
export function separarCaderno(texto: string): ErroDoCaderno[] {
  const out: (ErroDoCaderno & { linhas: string[] })[] = []
  for (const linha of texto.split('\n')) {
    const m = CABECALHO.exec(linha)
    const cab = m ? partesDoCabecalho(m[2]!) : null
    if (m && cab) {
      out.push({ numero: Number(m[1]), ...cab, enunciado: '', linhas: m[3]!.trim() ? [m[3]!.trim()] : [] })
    } else if (out.length > 0) out[out.length - 1]!.linhas.push(linha.trim())
  }
  return out.map(({ linhas, ...e }) => ({ ...e, enunciado: linhas.join('\n').trim() }))
}

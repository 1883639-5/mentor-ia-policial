// SPEC 6.36 — o que é cada card de um baralho do Anki: tipo, gabarito e assunto. O que não dá para reconhecer não é adivinhado.
import { textoDe, type Rico } from './baralho-texto'
import { PARTE_MAX } from './nuvem'

export type Letra = 'A' | 'B' | 'C' | 'D' | 'E'
export type TipoNoBaralho = 'cebraspe' | 'multipla_escolha' | 'pergunta_resposta'
/** `codigo`: o do Anki; `assunto`: posição em PacoteTexto.assuntos; `letras`: as alternativas, só na múltipla escolha. */
export type CardDoBaralho = { codigo: string; assunto: number; tipo: TipoNoBaralho; gabarito: 'C' | 'E' | Letra | null; letras: Letra[]; frente: Rico; verso: Rico }
/** `caminho` identifica o assunto entre uma importação e outra. */
export type AssuntoDoBaralho = { caminho: string; nome: string; niveis: string[] }
/** `midias`: [início no fluxo de imagens, tamanho, tipo MIME] */
export type PacoteTexto = { v: 1; nome: string; assuntos: AssuntoDoBaralho[]; midias: [number, number, string][]; cards: CardDoBaralho[] }
export type Certeza = 'boa' | 'duvida' | 'nenhuma'

/** A cota grátis do Firestore é uma só para todos, e os registros de estudo dependem dela (docs/decisoes.md). */
export const BARALHO = { limiteBytes: 60_000_000, vagas: 70, arquivoMax: 200 * 1024 * 1024 } as const

// ---------- tipo e gabarito ----------

/** "Certa vez, …" e "Correto funcionamento…" são frases, não gabaritos: depois da palavra vem pontuação, fim ou outra frase. */
const CERTO_OU_ERRADO = /^([^\p{L}\d]*(?:(?:gabarito|resposta)[^\p{L}\d]+)?)(certo|certa|errado|errada|correto|correta|incorreto|incorreta)(?!\p{L})(.?)[^\S\n]*(.?)/iu

/** `resto`: o que vem depois da palavra. */
function lerCertoOuErrado(verso: string): { gabarito: 'C' | 'E'; resto: string } | null {
  const m = CERTO_OU_ERRADO.exec(verso)
  if (!m) return null
  const [, antes, palavra, junto, seguinte] = m as unknown as [string, string, string, string, string]
  const frase = junto === ' ' && /\p{Ll}/u.test(seguinte) && palavra !== palavra.toUpperCase()
  return frase ? null : { gabarito: /^(certo|certa|correto|correta)$/i.test(palavra) ? 'C' : 'E', resto: verso.slice(antes.length + palavra.length) }
}

/** Todas em maiúscula ou todas em minúscula, com o parêntese: "a." e "a -" aparecem no meio de frases. */
function lerAlternativas(frente: string): Letra[] {
  for (const forma of [/(?:^|\s)\(?([A-E])\s?[).\-–]\s*/g, /(?:^|\s)\(?([a-e])\s?\)\s*/g]) {
    const achadas = new Set([...frente.matchAll(forma)].map((m) => m[1]!.toUpperCase() as Letra))
    if ((['A', 'B', 'C'] as const).every((l) => achadas.has(l))) return [...achadas].sort()
  }
  return []
}

const DUAS_LETRAS = /^[A-E]\s*(?:,|\/|\be\b|\bou\b)\s*[A-E](?!\p{L})/iu
/** "A lei…" e "E o réu…": artigo e conjunção, não letra. */
const COMECO_DE_FRASE = /^[AE][^\S\n]+\p{L}/iu
const ROTULO = /^(?:gabarito|resposta|letras?|alternativas?|op[çc](?:ão|ões|ao|oes)|(?:correta|certa)(?=\s*[:–—-]|\s+(?:letra|alternativa|op[çc])))[^\p{L}\d]+/iu

function lerLetra(verso: string): Letra | null {
  const texto = verso.replace(/^[^\p{L}\d]+/u, '')
  let resto = texto
  let rotulo = ''
  for (let m = ROTULO.exec(resto); m; m = ROTULO.exec(resto)) {
    rotulo = m[0]
    resto = resto.slice(rotulo.length)
  }
  // duas letras: não dá para saber qual vale
  if (DUAS_LETRAS.test(resto)) return null
  const sozinha = /^([a-e])\s*(?:$|[).:;\-–—\n])/i.exec(resto)
  if (!rotulo || sozinha) return (sozinha?.[1]!.toUpperCase() as Letra | undefined) ?? null
  if (COMECO_DE_FRASE.test(resto) && !/^letra/i.test(rotulo)) return null
  return (/^([A-E])(?!\p{L})/u.exec(resto)?.[1] as Letra | undefined) ?? null
}

/** "Incorreta: C", "Correta B": depois da palavra vem a letra de uma alternativa, então ela não é o gabarito. */
function apontaAlternativa(resto: string): boolean {
  const [, separador, depois] = /^([^\p{L}\d]*)(.*)$/su.exec(resto) as unknown as [string, string, string]
  if (ROTULO.test(depois) && /^(?:letra|alternativa|op)/i.test(depois)) return true
  if (DUAS_LETRAS.test(depois)) return true
  if (separador.includes('\n')) return /^[A-E]\s*[).]?[^\S\n]*(?:$|\n)/i.test(depois)
  return /^(?:[A-E](?!\p{L})|[a-e]\s*(?:$|[).:;\n]))/u.test(depois) && !COMECO_DE_FRASE.test(depois)
}

/** `semGabarito`: tem alternativas, mas o verso não diz qual vale. */
export function classificarCard(frente: Rico, verso: Rico): Pick<CardDoBaralho, 'tipo' | 'gabarito' | 'letras'> & { semGabarito: boolean } {
  const doVerso = textoDe(verso)
  const letras = lerAlternativas(textoDe(frente))
  const letra = letras.length ? lerLetra(doVerso) : null
  if (letra && letras.includes(letra)) return { tipo: 'multipla_escolha', gabarito: letra, letras, semGabarito: false }
  const ce = lerCertoOuErrado(doVerso)
  if (ce && !(letras.length && apontaAlternativa(ce.resto))) return { tipo: 'cebraspe', gabarito: ce.gabarito, letras: [], semGabarito: false }
  return { tipo: 'pergunta_resposta', gabarito: null, letras: [], semGabarito: letras.length > 0 }
}

// ---------- modelos do Anki ----------

export type ModeloAnki = { cloze: boolean; campos: string[]; frente: string; verso: string }

const vazio = (html: string): boolean => !/<(img|iframe)\b/i.test(html) && !html.replace(/<[^<>]*>|&nbsp;|\s/gi, '')

/** Preenche um modelo. O que não é campo (Tags, Deck, FrontSide) fica em branco. */
function preencher(modelo: string, campos: ReadonlyMap<string, string>): string {
  let texto = modelo
  // de dentro para fora: cada volta resolve as condições que não têm outra dentro
  const condicao = /\{\{([#^])([^}]+)\}\}((?:(?!\{\{[#^/])[\s\S])*)\{\{\/\2\}\}/g
  for (let antes = ''; antes !== texto; ) {
    antes = texto
    texto = texto.replace(condicao, (_t, sinal: string, nome: string, dentro: string) => (vazio(campos.get(nome.trim()) ?? '') === (sinal === '^') ? dentro : ''))
  }
  // os filtros vêm antes do nome: {{type:Verso}}, {{cloze:Texto}}
  return texto.replace(/\{\{([^#^/{}][^{}]*)\}\}/g, (_t, nome: string) => campos.get(nome.split(':').at(-1)!.trim()) ?? '')
}

/** A frente com a lacuna `n` escondida e o que estava nela. As outras lacunas aparecem preenchidas. */
function abrirLacunas(texto: string, n: number): { frente: string; respostas: string[] } {
  const respostas: string[] = []
  let frente = texto
  const lacuna = /\{\{c(\d+)::((?:(?!\{\{|\}\})[\s\S])*)\}\}/g
  for (let antes = ''; antes !== frente; ) {
    antes = frente
    frente = frente.replace(lacuna, (_t, qual: string, dentro: string) => {
      const [resposta, dica] = dentro.split('::') as [string, string?]
      if (Number(qual) !== n) return resposta
      respostas.push(resposta)
      return `[${dica || '...'}]`
    })
  }
  return { frente, respostas }
}

/** Frente e verso em HTML, como o Anki mostraria; null se faltar um dos dois. `ord`: qual card da nota. */
export function montarNota(modelo: ModeloAnki, valores: string[], ord: number): { frente: string; verso: string } | null {
  const limpos = valores.map((v) => v.replace(/\[sound:[^\]]{0,500}\]/g, ''))
  const nota = montar(modelo, limpos, ord)
  return vazio(nota.frente) || vazio(nota.verso) ? null : nota
}

function montar({ cloze, campos, frente, verso }: ModeloAnki, valores: string[], ord: number): { frente: string; verso: string } {
  if (!cloze && campos.length <= 2 && ord === 0) return { frente: valores[0] ?? '', verso: valores[1] ?? '' }
  const doCampo = new Map(campos.map((c, i) => [c, valores[i] ?? '']))
  if (!cloze) return { frente: preencher(frente, doCampo), verso: preencher(verso, doCampo) }
  const [naFrente, noVerso] = [new Map(doCampo), new Map(doCampo)]
  for (const [nome, valor] of doCampo) {
    const l = abrirLacunas(valor, ord + 1)
    if (l.frente === valor) continue
    naFrente.set(nome, l.respostas.length ? l.frente : '')
    noVerso.set(nome, l.respostas.join('; '))
  }
  return { frente: preencher(frente, naFrente), verso: preencher(verso, noVerso) }
}

// ---------- assuntos ----------

const COMENTARIO_EM_VIDEO = /^(?:\d+(?:\.\d+)*\s+)?coment[aá]rios?\s+(?:com|em|de)\s+v[ií]deos?$/i

/** `de[i]`: posição, em `assuntos`, do assunto de `caminhos[i]`. */
export function assuntosDoBaralho(caminhos: string[][]): { assuntos: AssuntoDoBaralho[]; de: number[] } {
  const assuntos: AssuntoDoBaralho[] = []
  const posicao = new Map<string, number>()
  const de = caminhos.map((inteiro) => {
    let niveis = inteiro.map((n) => n.trim())
    if (niveis.length > 1 && COMENTARIO_EM_VIDEO.test(niveis.at(-1)!)) niveis = niveis.slice(0, -1)
    const caminho = niveis.join(' > ')
    let i = posicao.get(caminho)
    if (i === undefined) {
      i = assuntos.push({ caminho, nome: niveis.at(-1)!.replace(/^\d+(?:\.\d+)*\s+(?=\S)/, ''), niveis }) - 1
      posicao.set(caminho, i)
    }
    return i
  })
  return { assuntos, de }
}

const COMUNS = new Set(['dos', 'das', 'para', 'com', 'por', 'sobre', 'lei', 'leis'])
/** Sem os anos: "de 2006" não aproxima assunto nenhum. */
function palavras(t: string): Set<string> {
  const limpo = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/(\d)\.(?=\d{3})/g, '$1')
  return new Set((limpo.match(/[a-z]+|\d+/g) ?? []).filter((p) => p.length > 2 && !COMUNS.has(p) && !/^(19|20)\d\d$/.test(p)))
}

function semelhanca(a: Set<string>, b: Set<string>): { grau: number; comuns: number } {
  const comuns = [...a].filter((p) => b.has(p))
  // o mesmo número de lei basta, por mais comprido que seja o título
  if (comuns.some((p) => /^\d{3,}$/.test(p))) return { grau: 1, comuns: comuns.length }
  return { grau: comuns.length / (Math.min(a.size, b.size) || 1), comuns: comuns.length }
}

const BOA = 0.6
const EM_DUVIDA = 0.3
const TOPICOS_MAX = 8

/** O primeiro nível, de fora para dentro, que aponta para uma matéria só. */
export function sugerirMateria(niveis: string[], materias: { id: string; nome: string }[]): string | null {
  const conhecidas = materias.map((m) => ({ id: m.id, p: palavras(m.nome) }))
  for (const nivel of niveis) {
    const p = palavras(nivel)
    const servem = conhecidas.map((m) => ({ id: m.id, ...semelhanca(p, m.p) })).filter((m) => m.grau >= BOA)
    const mais = Math.max(...servem.map((m) => m.comuns))
    const melhores = servem.filter((m) => m.comuns === mais)
    if (melhores.length === 1) return melhores[0]!.id
  }
  return null
}

export function sugerirTopicos(nome: string, topicos: { id: string; titulo: string }[]): { ids: string[]; certeza: Certeza } {
  const p = palavras(nome)
  const graus = topicos.map((t) => ({ id: t.id, ...semelhanca(p, palavras(t.titulo)) }))
  const melhor = Math.max(0, ...graus.map((g) => g.grau))
  if (melhor < EM_DUVIDA) return { ids: [], certeza: 'nenhuma' }
  const melhores = graus.filter((g) => g.grau === melhor)
  if (melhor >= BOA) return { ids: melhores.slice(0, TOPICOS_MAX).map((g) => g.id), certeza: 'boa' }
  return { ids: [melhores.reduce((a, b) => (b.comuns > a.comuns ? b : a)).id], certeza: 'duvida' }
}

// ---------- repetidos e espaço ----------

/** Compara o texto, sem a formatação, e as imagens. `imagem`: algo que identifica o conteúdo dela; uma que não veio nunca é igual a outra. */
export function tirarRepetidos(cards: CardDoBaralho[], imagem: (m: number) => string): { cards: CardDoBaralho[]; pulados: number } {
  const vistos = new Set<string>()
  const lado = (r: Rico, codigo: string): string[] => [
    textoDe(r).toLowerCase().replace(/\s+/g, ''),
    ...r.flatMap((b) => (b.t === 'img' ? (b.m === null ? `falta em ${codigo}` : imagem(b.m)) : []))
  ]
  const ficam = cards.filter((c) => {
    const chave = JSON.stringify([lado(c.frente, c.codigo), lado(c.verso, c.codigo), c.gabarito])
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  })
  return { cards: ficam, pulados: cards.length - ficam.length }
}

/** `usado` e `vagasUsadas`: o que a conta já ocupa, sem o baralho que está sendo trocado. */
export function espacoDoBaralho({ usado, vagasUsadas, bytes }: { usado: number; vagasUsadas: number; bytes: number }): { cabe: boolean; faltamMb: number } {
  // o texto e as imagens não dividem a mesma parte
  const vagas = Math.ceil(bytes / PARTE_MAX) + 1
  const faltam = Math.max(usado + bytes - BARALHO.limiteBytes, (vagasUsadas + vagas - BARALHO.vagas) * PARTE_MAX, 0)
  return { cabe: faltam === 0, faltamMb: Math.ceil(faltam / 1_000_000) }
}

export type VagaDaParte = { vaga: number; sha256: string }
/** Onde cada parte fica na conta. A que não mudou continua na vaga em que estava. null se não couberem todas. */
export function distribuirVagas(partes: string[], antes: VagaDaParte[], ocupadas: number[]): VagaDaParte[] | null {
  const usadas = new Set(ocupadas)
  const mantidas = partes.map((sha256) => {
    const vaga = antes.find((a) => a.sha256 === sha256 && !usadas.has(a.vaga))?.vaga
    if (vaga !== undefined) usadas.add(vaga)
    return vaga
  })
  const livres = Array.from({ length: BARALHO.vagas }, (_, v) => v).filter((v) => !usadas.has(v))
  const r = partes.map((sha256, i) => ({ vaga: mantidas[i] ?? livres.shift() ?? -1, sha256 }))
  return r.some((p) => p.vaga < 0) ? null : r
}

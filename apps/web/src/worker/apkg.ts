// SPEC 6.36 — lê o .apkg aqui no navegador e devolve o baralho no formato do app: o texto e, à parte, as imagens em sequência.
import { assuntosDoBaralho, classificarCard, converterHtml, montarNota, tirarRepetidos, type CardDoBaralho, type PacoteTexto } from '@pf/core-engine'
import { lerColecaoAnki, lerProtobuf, textoProtobuf, type MotorSqlite, type NotaDoAnki } from '@pf/database/web'
import type { ForaDoBaralho } from '@pf/servicos/canais'
import { Decompress } from 'fzstd'
import { abrirZip, criarGasto, juntar, type Gasto } from './zip'

/** `midia`: as imagens uma depois da outra; onde cada uma está fica em `texto.midias`. */
export type ApkgLido = { texto: PacoteTexto; midia: Uint8Array; fora: ForaDoBaralho[]; semGabarito: number; imagensQueFaltam: number }

/** A mensagem é para a pessoa. */
export class ApkgRecusado extends Error {
  override readonly name = 'ApkgRecusado'
}

const NAO_E_BARALHO = 'Este arquivo não é um baralho do Anki, ou veio incompleto.'
const FORMATO_ANTIGO = 'Este baralho foi exportado no formato antigo do Anki. No Anki, exporte de novo sem marcar "Oferecer suporte a versões antigas".'
const SEM_CARDS = 'Este baralho não tem nenhum card.'

/** O que pode sair da descompressão do arquivo inteiro. */
const ABERTO_MAX = 400 * 1024 * 1024

function abrirZstd(dados: Uint8Array, gastar: Gasto): Uint8Array {
  const pedacos: Uint8Array[] = []
  new Decompress((p) => {
    gastar(p.length)
    pedacos.push(p)
  }).push(dados, true)
  return juntar(pedacos)
}

/** O nome como está no pacote: no HTML, o espaço pode vir como `%20`. */
function semPorcento(nome: string): string {
  try {
    return decodeURIComponent(nome).normalize('NFC')
  } catch {
    return nome
  }
}

/** Pelo conteúdo, nunca pelo nome. SVG fica de fora: pode ter código dentro. */
function tipoDaImagem(b: Uint8Array): string | null {
  const comeca = (texto: string, em = 0): boolean => [...texto].every((c, i) => b[em + i] === c.charCodeAt(0))
  if (comeca('\x89PNG')) return 'image/png'
  if (comeca('\xff\xd8\xff')) return 'image/jpeg'
  if (comeca('GIF8')) return 'image/gif'
  return comeca('RIFF') && comeca('WEBP', 8) ? 'image/webp' : null
}

/** As imagens do pacote, abertas só quando um card as usa. */
function criarImagens(zip: ReadonlyMap<string, Uint8Array>, gastar: Gasto) {
  const media = zip.get('media')
  const noZip = new Map<string, string>()
  if (media)
    for (const [i, entrada] of (lerProtobuf(abrirZstd(media, gastar)).get(1) ?? []).entries())
      if (entrada instanceof Uint8Array) noZip.set(textoProtobuf(lerProtobuf(entrada).get(1)?.[0]).normalize('NFC'), String(i))

  const midias: PacoteTexto['midias'] = []
  const pedacos: Uint8Array[] = []
  const posicao = new Map<string, number | null>()
  /** pelo tamanho: o Anki guarda a mesma imagem com mais de um nome */
  const doTamanho = new Map<number, number[]>()
  let fim = 0
  function abrir(nome: string): number | null {
    const gravada = zip.get(noZip.get(nome) ?? '')
    if (!gravada) return null
    const dados = abrirZstd(gravada, gastar)
    const mime = tipoDaImagem(dados)
    if (!mime) return null
    const parecidas = doTamanho.get(dados.length) ?? []
    const igual = parecidas.find((m) => pedacos[m]!.every((byte, i) => byte === dados[i]))
    if (igual !== undefined) return igual
    const m = midias.push([fim, dados.length, mime]) - 1
    doTamanho.set(dados.length, [...parecidas, m])
    pedacos.push(dados)
    fim += dados.length
    return m
  }
  return {
    midias,
    achar(cru: string): number | null {
      const nome = cru.normalize('NFC')
      if (!posicao.has(nome)) posicao.set(nome, abrir(nome))
      return posicao.get(nome)!
    },
    /** O mesmo nome é procurado como veio e sem `%20`: só falta se nenhum dos dois serviu. */
    faltam: (): number => new Set([...posicao].flatMap(([nome, m]) => (m === null && (posicao.get(semPorcento(nome)) ?? null) === null ? semPorcento(nome) : []))).size,
    juntas: (): Uint8Array => juntar(pedacos)
  }
}

const tapada = ({ modelo }: NotaDoAnki): boolean => modelo.campos.some((c) => /^(occlusion|oclus[aã]o)$/i.test(c)) || /image-?occlusion/i.test(modelo.frente)

/** Rejeita com ApkgRecusado, sem ter mexido em nada. */
export async function lerApkg(motor: MotorSqlite, arquivo: Uint8Array, nome: string, limite = ABERTO_MAX): Promise<ApkgLido> {
  try {
    return await ler(motor, arquivo, nome, criarGasto(limite))
  } catch (e) {
    if (e instanceof ApkgRecusado) throw e
    console.error(e)
    throw new ApkgRecusado(NAO_E_BARALHO, { cause: e })
  }
}

async function ler(motor: MotorSqlite, arquivo: Uint8Array, nome: string, gastar: Gasto): Promise<ApkgLido> {
  const zip = await abrirZip(arquivo, gastar)
  const colecao = zip.get('collection.anki21b')
  if (!colecao) throw new ApkgRecusado(zip.has('collection.anki2') || zip.has('collection.anki21') ? FORMATO_ANTIGO : NAO_E_BARALHO)
  const { notas, soltos } = lerColecaoAnki(motor, abrirZstd(colecao, gastar))
  const imagens = criarImagens(zip, gastar)

  let semGabarito = 0
  const fora = { 'sem-frente-ou-verso': soltos, 'imagem-tapada': 0, repetido: 0 }
  const lidos: { caminho: string[]; card: CardDoBaralho }[] = []
  for (const n of notas) {
    if (tapada(n)) {
      fora['imagem-tapada']++
      continue
    }
    const html = montarNota(n.modelo, n.valores, n.ord)
    const [frente, verso] = html ? [converterHtml(html.frente, imagens.achar), converterHtml(html.verso, imagens.achar)] : [[], []]
    if (!frente.length || !verso.length) {
      fora['sem-frente-ou-verso']++
      continue
    }
    const { semGabarito: sem, ...tipo } = classificarCard(frente, verso)
    if (sem) semGabarito++
    lidos.push({ caminho: n.caminho, card: { codigo: n.ord ? `${n.codigo}#${n.ord}` : n.codigo, assunto: 0, ...tipo, frente, verso } })
  }
  if (!lidos.length) throw new ApkgRecusado(SEM_CARDS)

  const { cards: ficam, pulados } = tirarRepetidos(lidos.map((l) => l.card), String)
  fora.repetido = pulados
  const caminhos = new Map(lidos.map((l) => [l.card, l.caminho]))
  const { assuntos, de } = assuntosDoBaralho(ficam.map((c) => caminhos.get(c)!))
  return {
    texto: { v: 1, nome: nome.replace(/\.apkg$/i, ''), assuntos, midias: imagens.midias, cards: ficam.map((c, i) => ({ ...c, assunto: de[i]! })) },
    midia: imagens.juntas(),
    fora: (Object.entries(fora) as [ForaDoBaralho['motivo'], number][]).flatMap(([motivo, quantos]) => (quantos ? { motivo, quantos } : [])),
    semGabarito,
    imagensQueFaltam: imagens.faltam()
  }
}

// Subir edital (desenho de 2026-12-27, seção 5): do texto do PDF ao edital conferido, em dois pedidos à IA. Quem fala com o Google é o motor.
import {
  conferirLeitura,
  juntarRepescagem,
  LIMITES_EDITAL,
  paginasDoCargo,
  paraRepescar,
  semRepetidas,
  trocarMaterias,
  type Pagina
} from '@pf/core-engine'
import type { FalhaDaLeitura, Rascunho, RespostaDaLeitura } from '@pf/servicos/canais'
import { abrirLeituraDoEdital, abrirLeituraDosCargos } from '@pf/servicos/leitura-da-ia'
import { comMarcas, ESQUEMA_DO_CONTEUDO, ESQUEMA_DOS_CARGOS, PEDIR_CARGOS, pedirConteudo } from './pedidos'

export type Motor = {
  /** `terminou`: false se a resposta parou no meio. */
  pedir(p: { instrucao: string; esquema: object; texto?: string; pdf?: Uint8Array; sinal: AbortSignal }): Promise<{ texto: string; terminou: boolean }>
}
export class ErroDoMotor extends Error {
  override readonly name = 'ErroDoMotor'
  constructor(
    readonly tipo: 'sem-internet' | 'cota-do-dia' | 'ocupado',
    readonly esperarMs?: number
  ) {
    super(tipo)
  }
}

/** O que a recusa do Google quer dizer. null: não é cota nem fila, e tentar de novo não resolve. */
export function erroDaResposta(status: number, detalhes: unknown): ErroDoMotor | null {
  const texto = JSON.stringify(detalhes ?? '')
  if (status === 429 && /PerDay/i.test(texto)) return new ErroDoMotor('cota-do-dia')
  if (![429, 500, 503].includes(status)) return null
  const segundos = /"retryDelay":"([\d.]+)s"/.exec(texto)?.[1]
  return new ErroDoMotor('ocupado', segundos === undefined ? undefined : Number(segundos) * 1000)
}

const ESPERA_MS = { padrao: 10_000, maxima: 65_000 }
/** página com menos letras que isto não tem texto: é imagem, ou só um carimbo */
const LETRAS_MINIMAS = 50
const SEM_TEXTO_MAX = 0.1

class Falhou extends Error {
  constructor(readonly falha: FalhaDaLeitura) {
    super(falha)
  }
}
const falhou = (falha: FalhaDaLeitura): RespostaDaLeitura => ({ ok: false, falha })

/** O rascunho de um PDF que acabou de ser aberto. */
export function abrirPaginas(arquivo: { nome: string; tamanho: number }, paginas: string[]): RespostaDaLeitura {
  if (paginas.length > LIMITES_EDITAL.paginas) return falhou('grande')
  const limpas = semRepetidas(paginas)
  const digitalizado = limpas.filter((t) => t.trim().length < LETRAS_MINIMAS).length > limpas.length * SEM_TEXTO_MAX
  if (digitalizado && arquivo.tamanho > LIMITES_EDITAL.pdfMb * 1024 * 1024) return falhou('grande')
  return {
    ok: true,
    valor: { arquivo: arquivo.nome, paginas: limpas.map((texto, i) => ({ numero: i + 1, texto })), digitalizado, cargos: null, cargo: null, edital: null }
  }
}

/** `pdf`: só o digitalizado precisa. Cancelar pelo sinal rejeita com AbortError. */
type Pedido = { pdf: Uint8Array | null; sinal: AbortSignal }
export type Leitor = {
  lerCargos(r: Rascunho, q: Pedido): Promise<RespostaDaLeitura>
  lerConteudo(r: Rascunho, cargo: string, q: Pedido): Promise<RespostaDaLeitura>
}

const dormir = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms))

export function criarLeitor(motor: Motor, esperar: (ms: number) => Promise<void> = dormir): Leitor {
  /** Um pedido, repetido uma vez se vier cortado e uma vez se o Google estiver ocupado. */
  async function pedir<T>(p: Parameters<Motor['pedir']>[0], abrir: (json: string) => T | null): Promise<T> {
    let cortada = false
    let esperou = false
    for (;;) {
      p.sinal.throwIfAborted()
      try {
        const r = await ateCancelar(motor.pedir(p), p.sinal)
        // a resposta que parou no meio pode, por acaso, ser um JSON inteiro: não vale
        const valor = r.terminou ? abrir(r.texto) : null
        if (valor) return valor
        if (cortada) throw new Falhou('incompleta')
        cortada = true
      } catch (e) {
        if (!(e instanceof ErroDoMotor)) throw e
        if (e.tipo !== 'ocupado' || esperou) throw new Falhou(e.tipo)
        esperou = true
        await ateCancelar(esperar(Math.min(e.esperarMs ?? ESPERA_MS.padrao, ESPERA_MS.maxima)), p.sinal)
      }
    }
  }

  const responder = async (fn: () => Promise<Rascunho>): Promise<RespostaDaLeitura> => {
    try {
      return { ok: true, valor: await fn() }
    } catch (e) {
      if (e instanceof Falhou) return falhou(e.falha)
      throw e
    }
  }
  /** O que vai junto da instrução: o texto das páginas ou, no digitalizado, o arquivo. */
  const material = (r: Rascunho, paginas: Pagina[], pdf: Uint8Array | null): { texto: string } | { pdf: Uint8Array } => {
    if (!r.digitalizado) return { texto: comMarcas(paginas) }
    if (!pdf) throw new Falhou('sem-arquivo')
    return { pdf }
  }

  return {
    lerCargos: (r, { pdf, sinal }) =>
      responder(async () => {
        if (r.cargos) return r
        const cargos = await pedir({ instrucao: PEDIR_CARGOS, esquema: ESQUEMA_DOS_CARGOS, ...material(r, r.paginas, pdf), sinal }, abrirLeituraDosCargos)
        const temConteudo = cargos.cargos.some((c) => c.paginasDoConteudo.some((n) => r.paginas.some((p) => p.numero === n)))
        if (!temConteudo) throw new Falhou('sem-conteudo')
        return { ...r, cargos, cargo: cargos.cargos.length === 1 ? cargos.cargos[0]!.nome : null }
      }),

    lerConteudo: (r, cargo, { pdf, sinal }) =>
      responder(async () => {
        if (r.edital) {
          if (r.cargo === cargo) return r
          throw new Falhou('sem-arquivo') // do outro cargo, as páginas já não estão no rascunho
        }
        const escolhido = r.cargos?.cargos.find((c) => c.nome === cargo)
        if (!r.cargos || !escolhido) throw new Falhou('sem-conteudo')
        const paginas = paginasDoCargo(r.paginas.map((p) => p.texto), escolhido)
        const enviar = material(r, paginas, pdf)
        const copiar = (so?: string[]) => pedir({ instrucao: pedirConteudo(cargo, so), esquema: ESQUEMA_DO_CONTEUDO, ...enviar, sinal }, abrirLeituraDoEdital)
        const comQue = { cargo, instituicao: r.cargos.instituicao, banca: r.cargos.banca, paginas, digitalizado: r.digitalizado }

        const lido = await copiar()
        if (!lido.blocos.some((b) => b.materias.length > 0)) throw new Falhou('sem-conteudo')
        let edital = conferirLeitura(lido, comQue)
        const ids = paraRepescar(edital)
        if (ids.length > 0) {
          const materias = edital.blocos.flatMap((b) => b.materias)
          const posicoes = materias.flatMap((m, i) => (ids.includes(m.id) ? [i] : []))
          const nomes = [...new Set(posicoes.map((i) => materias[i]!.nome))]
          try {
            const depois = conferirLeitura(trocarMaterias(lido, await copiar(nomes), posicoes), comQue)
            edital = juntarRepescagem(edital, depois, ids)
          } catch (e) {
            // a primeira leitura vale: o que faltou nela já aparece para conferir
            if (!(e instanceof Falhou)) throw e
          }
        }
        return { ...r, paginas, cargo, edital }
      })
  }
}

/** O motor pode demorar a perceber que foi cancelado: quem espera, não. */
function ateCancelar<T>(promessa: Promise<T>, sinal: AbortSignal): Promise<T> {
  return new Promise<T>((ok, falha) => {
    const parar = (): void => falha(sinal.reason)
    sinal.addEventListener('abort', parar, { once: true })
    promessa.then(ok, falha).finally(() => sinal.removeEventListener('abort', parar))
  })
}

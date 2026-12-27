// `window.pf.concursoDaPessoa` (subir edital, seções 5 e 8). A leitura acontece na página: o arquivo e o login do Google estão nela.
import type { EditalDaPessoa } from '@pf/core-engine'
import { CANAIS, INTERNOS, type ApiPf, type Rascunho, type Resposta, type RespostaDaLeitura } from '@pf/servicos/canais'
import { escolherArquivos } from '../arquivos'
import { carregarParte, NAO_CARREGOU } from '../carregar'
import type { Motor } from './leitor'
import type { PdfLido } from './pdf'

type Opcoes = {
  chamar(canal: string, args: unknown[]): Promise<Resposta<unknown>>
  agenda: { interromper(): void; mudou(): void }
  antesDeCriar(): Promise<string[]>
  recarregar(): void
  motor(): Promise<Motor>
  escolher?(): Promise<File[]>
  lerPdf?(f: File, sinal: AbortSignal): Promise<PdfLido>
}

const escolherPdf = () => escolherArquivos({ aceitar: 'application/pdf,.pdf', varios: false })

function lerNoWorker(f: File, sinal: AbortSignal): Promise<PdfLido> {
  const worker = new Worker(new URL('./pdf.worker.ts', import.meta.url), { type: 'module' })
  // um canal só nosso: pelo do worker, a biblioteca de PDF manda mensagens dela
  const { port1, port2 } = new MessageChannel()
  return new Promise<PdfLido>((ok, falha) => {
    port1.onmessage = ({ data }: MessageEvent<PdfLido | null>) => (data ? ok(data) : falha(new Error(NAO_CARREGOU)))
    worker.addEventListener('error', () => falha(new Error(NAO_CARREGOU)))
    sinal.addEventListener('abort', () => falha(sinal.reason), { once: true })
    worker.postMessage(f, [port2])
  }).finally(() => {
    port1.close()
    worker.terminate()
  })
}

export function criarConcursoDaPessoa({ chamar, agenda, antesDeCriar, recarregar, motor, escolher = escolherPdf, lerPdf = lerNoWorker }: Opcoes): NonNullable<ApiPf['concursoDaPessoa']> {
  /** O PDF só existe enquanto a página está aberta. `paginas`: todas, mesmo depois de o rascunho ficar só com as do cargo. */
  let aberto: { nome: string; arquivo: File; paginas: Rascunho['paginas'] } | null = null
  let endereco: string | null = null
  let atual = new AbortController()

  const pegar = async <T>(canal: string, ...args: unknown[]): Promise<T> => {
    const r = await chamar(canal, args)
    if (!r.ok) throw new Error(r.erro)
    return r.valor as T
  }
  const abrir = (nome: string, arquivo: File, paginas: Rascunho['paginas']): void => {
    if (endereco) URL.revokeObjectURL(endereco)
    endereco = null
    aberto = { nome, arquivo, paginas }
  }

  /** Um passo da leitura por vez. null: cancelada. O que deu certo já fica guardado: fechar a página não perde a leitura. */
  async function passo(fn: (sinal: AbortSignal) => Promise<RespostaDaLeitura>, antes?: Rascunho): Promise<RespostaDaLeitura | null> {
    atual.abort()
    const { signal } = (atual = new AbortController())
    try {
      const r = await fn(signal)
      if (signal.aborted) return null
      if (r.ok && r.valor !== antes) await pegar(INTERNOS.rascunhoGravar, r.valor)
      return r
    } catch (e) {
      if (signal.aborted) return null
      throw e
    }
  }
  const leitor = async () => {
    const [{ criarLeitor }, m] = await Promise.all([carregarParte(() => import('./leitor')), motor()])
    return criarLeitor(m)
  }
  const doArquivo = async (r: Rascunho) => (r.digitalizado && aberto?.nome === r.arquivo ? new Uint8Array(await aberto.arquivo.arrayBuffer()) : null)

  /** Fecha o concurso aberto: a agenda para antes, e a página abre de novo depois. */
  async function trocando<T>(fn: () => Promise<Resposta<unknown>>, antes?: (v: T) => void): Promise<Resposta<T>> {
    agenda.interromper()
    const r = await fn().catch((e: Error) => ({ ok: false as const, erro: e.message }))
    if (r.ok) {
      antes?.(r.valor as T)
      recarregar()
    } else agenda.mudou()
    return r as Resposta<T>
  }

  return {
    rascunho: () => pegar(INTERNOS.rascunhoLer),
    guardarRascunho: (r) => pegar(INTERNOS.rascunhoGravar, r),

    escolherPdf: async ({ de, solto, aoEscolher } = {}) => {
      const [arquivo] = solto ? [solto] : await escolher()
      if (!arquivo) return null
      aoEscolher?.()
      return passo(async (sinal) => {
        const [lido, { abrirPaginas }] = await Promise.all([lerPdf(arquivo, sinal), carregarParte(() => import('./leitor'))])
        if ('falha' in lido) return { ok: false, falha: lido.falha }
        const r = abrirPaginas({ nome: arquivo.name, tamanho: arquivo.size }, lido.paginas)
        if (!r.ok || sinal.aborted) return r
        if (de) {
          const { paginas } = r.valor
          if (!de.paginas.every((p) => paginas[p.numero - 1]?.texto.includes(p.texto))) return { ok: false, falha: 'outro-arquivo' }
        }
        abrir(de?.arquivo ?? arquivo.name, arquivo, r.valor.paginas)
        return de ? { ok: true, valor: de } : r
      }, de)
    },

    lerCargos: (r) => passo(async (sinal) => (await leitor()).lerCargos(r, { pdf: await doArquivo(r), sinal }), r),

    lerConteudo: (r, cargo) =>
      passo(async (sinal) => {
        const outroCargo = r.edital !== null && r.cargo !== cargo && aberto?.nome === r.arquivo
        const de = outroCargo ? { ...r, paginas: aberto!.paginas, cargo: null, edital: null } : r
        return (await leitor()).lerConteudo(de, cargo, { pdf: await doArquivo(r), sinal })
      }, r),

    abrirPdf: (pagina) => {
      if (!aberto) return false
      // o tipo faz o navegador mostrar o arquivo, em vez de baixar
      endereco ??= URL.createObjectURL(new Blob([aberto.arquivo], { type: 'application/pdf' }))
      window.open(`${endereco}#page=${pagina}`, '_blank')
      return true
    },
    cancelar: () => atual.abort(),

    criar: (e, antesDeAbrir) =>
      trocando<{ id: string }>(
        async () => {
          const r = (await chamar(INTERNOS.proprioCriar, [e, await antesDeCriar()])) as Resposta<{ id: string }>
          // sem conseguir trocar, a página recarrega assim mesmo: o concurso já existe e está na página inicial
          if (r.ok) await chamar(CANAIS.perfilTrocar, [r.valor.id]).catch(() => undefined)
          return r
        },
        ({ id }) => antesDeAbrir?.(id)
      ),
    ler: () => chamar(INTERNOS.proprioLer, []) as never,
    corrigir: (e) => chamar(INTERNOS.proprioCorrigir, [e]).then((r) => (r.ok ? { ok: true, valor: null } : r)),
    exclusao: () => chamar(INTERNOS.proprioExclusao, []) as never,
    excluir: (antesDeAbrir) => trocando<null>(async () => chamar(INTERNOS.proprioExcluir, []), () => antesDeAbrir?.())
  }
}

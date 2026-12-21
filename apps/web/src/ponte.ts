// window.pf na web: cada chamada vira uma mensagem para o Worker, e a resposta volta pelo número do pedido.
import { juntarNovidades, lerNovidades } from '@pf/core-engine'
import { CANAIS, type ApiPf, type AtualizacaoVisao, type Resposta } from '@pf/servicos/canais'
import novidades from '../../desktop/novidades.json'
import type { EstadoInicial } from './worker/sessao'

export type TipoDePedido = 'iniciar' | 'chamar' | 'acordar' | 'recomecar' | 'abrirOutro' | 'encerrar'
export type Pedido = { id: number; tipo: TipoDePedido; canal?: string; args: unknown[] }
export type Retorno = { id: number; valor?: unknown; erro?: string }
export type Aviso = { aviso: 'motor' }

export type Ponte = {
  api: ApiPf
  /** Rejeita com a mensagem para a pessoa se o app não puder abrir. */
  iniciar(tomar?: boolean): Promise<EstadoInicial>
  acordar(): Promise<void>
  recomecar(perfil: string): Promise<void>
  abrirOutro(perfil: string): Promise<void>
  /** Resolve quando passam 50 ms sem nenhuma chamada esperando resposta. */
  ociosa(): Promise<void>
  encerrar(): Promise<void>
}

const QUIETO_MS = 50

export function criarPonte(porta: Pick<Worker, 'postMessage' | 'addEventListener'>, recarregar: () => void = () => location.reload()): Ponte {
  const pendentes = new Map<number, { ok(valor: unknown): void; falhou(e: Error): void }>()
  const ouvintesDoMotor = new Set<() => void>()
  /** quem espera a ponte ficar ociosa: conferem de novo a cada pedido e a cada resposta */
  const aoMexer = new Set<() => void>()
  let ultimo = 0

  porta.addEventListener('message', ({ data }: MessageEvent<Retorno | Aviso>) => {
    if ('aviso' in data) {
      for (const fn of [...ouvintesDoMotor]) fn()
      return
    }
    const p = pendentes.get(data.id)
    pendentes.delete(data.id)
    if (data.erro === undefined) p?.ok(data.valor)
    else p?.falhou(new Error(data.erro))
    for (const fn of aoMexer) fn()
  })

  function pedir<T>(tipo: TipoDePedido, args: unknown[], canal?: string): Promise<T> {
    return new Promise<T>((ok, falhou) => {
      const id = ++ultimo
      const pedido: Pedido = { id, tipo, args, ...(canal === undefined ? {} : { canal }) }
      porta.postMessage(pedido) // se lançar (argumento que não dá para copiar), a promessa rejeita e nada fica pendente
      pendentes.set(id, { ok: ok as (v: unknown) => void, falhou })
      for (const fn of aoMexer) fn()
    })
  }

  const chamar = (canal: string, args: unknown[]): Promise<Resposta<unknown>> =>
    pedir<Resposta<unknown>>('chamar', args, canal).catch((e: Error) => ({ ok: false, erro: e.message }))

  const doApp = lerNovidades(novidades)
  const versaoAtual = doApp[0]!.versao
  const atualizacao: AtualizacaoVisao = { versaoAtual, estado: { fase: 'em-dia', procuradoEm: null }, versoes: juntarNovidades(doApp, [], versaoAtual) }

  const semAvisos = () => () => undefined
  const api = {
    ...Object.fromEntries(Object.entries(CANAIS).map(([nome, canal]) => [nome, (...args: unknown[]) => chamar(canal, args)])),
    recursos: { materiais: false, pastas: false, abrirArquivo: false, atualizacao: false, prefixoLocal: 'local/' },
    // recarregar a página já traz a versão nova: não há o que procurar
    atualizacaoLer: async () => ({ ok: true, valor: atualizacao }),
    perfilTrocar: async (id: string) => {
      const r = await chamar(CANAIS.perfilTrocar, [id])
      if (r.ok) recarregar()
      return r
    },
    aoMudarMotor: (fn: () => void) => {
      const ouvinte = (): void => fn()
      ouvintesDoMotor.add(ouvinte)
      return () => void ouvintesDoMotor.delete(ouvinte)
    },
    aoMudarMateriais: semAvisos,
    aoMudarAtualizacao: semAvisos,
    temaMudou: () => undefined
  } as unknown as ApiPf

  return {
    api,
    iniciar: (tomar = false) =>
      Promise.race([
        pedir<EstadoInicial>('iniciar', [tomar]),
        // Worker que nem carregou não responde nada
        new Promise<never>((_ok, falhou) => porta.addEventListener('error', () => falhou(new Error('Não consegui carregar o app neste navegador.'))))
      ]),
    acordar: () => pedir('acordar', []),
    recomecar: (perfil) => pedir('recomecar', [perfil]),
    abrirOutro: (perfil) => pedir('abrirOutro', [perfil]),
    encerrar: () => pedir('encerrar', []),
    ociosa: () =>
      new Promise((ok) => {
        let timer: ReturnType<typeof setTimeout> | undefined
        const conferir = (): void => {
          clearTimeout(timer)
          if (pendentes.size > 0) return
          timer = setTimeout(() => {
            aoMexer.delete(conferir)
            ok()
          }, QUIETO_MS)
        }
        aoMexer.add(conferir)
        conferir()
      })
  }
}

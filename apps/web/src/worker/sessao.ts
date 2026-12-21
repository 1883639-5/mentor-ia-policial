// O que o main faz no Windows, dentro do Worker: concurso aberto, motor, canais e gravação (desenho da versão web, 4.1 e 4.2).
// Tudo passa por uma fila só. Cada chamada ocupa a fila inteira: tratador, gravação, resposta.
import type { MotorSqlite } from '@pf/database/web'
import {
  CANAIS,
  CANAIS_DO_WINDOWS,
  complementoEmbutido,
  criarTratadores,
  EDITAIS,
  iniciarMotor,
  PERFIS,
  responder,
  resumoDoConcurso,
  type Canal,
  type Motor,
  type PerfisVisao,
  type Resposta,
  type Tratadores
} from '@pf/servicos'
import type { Armazem } from './armazem'
import { abrirGerenciadorWeb, ConcursoEstragado, escolherConcurso, recomecarConcurso, type GerenciadorWeb } from './perfis-web'

export type EstadoInicial = { fase: 'pronto' } | { fase: 'outra-aba' } | { fase: 'estragado'; perfil: string }

export type Sessao = {
  /** Abre o último concurso usado. Rejeita com a mensagem para a pessoa se não der (sem espaço, por exemplo); dá para tentar de novo. */
  iniciar(): Promise<EstadoInicial>
  chamar(canal: string, args: unknown[]): Promise<Resposta<unknown>>
  /** A aba voltou à frente: o relógio pode ter ficado parado, então o motor roda agora. */
  acordar(): Promise<void>
  recomecar(perfil: string): Promise<void>
  abrirOutro(perfil: string): Promise<void>
  /** Grava e fecha; `iniciar` abre de novo. */
  encerrar(): Promise<void>
  /** Outra aba tomou a vez: fecha sem gravar, para não passar por cima dela. O que está na fila também não grava. */
  perder(): void
}

export type OpcoesDaSessao = {
  conta: string
  armazem: Armazem
  motor: MotorSqlite
  avisar(e: 'motor'): void
  agora?(): string
}

const SO_NO_WINDOWS: ReadonlySet<string> = new Set([...CANAIS_DO_WINDOWS, CANAIS.atualizacaoProcurar, CANAIS.atualizacaoInstalar])
const FORMATOS = Object.fromEntries(PERFIS.map((p) => [p.id, p.formato]))

export function criarSessao({ conta, armazem, motor: sqlite, avisar, agora = () => new Date().toISOString() }: OpcoesDaSessao): Sessao {
  /** O concurso aberto e quem usa o banco dele. */
  let aberto: { g: GerenciadorWeb; motor: Motor; tratadores: Tratadores } | null = null
  /** Outra aba tomou a vez, e esta ainda não abriu de novo. */
  let perdida = false

  let fila: Promise<unknown> = Promise.resolve()
  function emFila<T>(fn: () => Promise<T>): Promise<T> {
    const p = fila.then(fn)
    fila = p.catch(() => undefined)
    return p
  }

  /** Motor e tratadores do banco ativo. Chamado de novo sempre que o banco ativo muda; o motor anterior para. */
  function ligar(g: GerenciadorWeb, cicloInicial: boolean): void {
    // não espera: quem chama está na fila, então nenhum ciclo do anterior está em andamento
    void aberto?.motor.parar()
    const { id, banco } = g.ativo()
    const motor = iniciarMotor(banco, {
      notificar: () => undefined,
      emPrimeiroPlano: () => true,
      avisarTela: () => avisar('motor'),
      registrarErro: (texto) => console.error(texto),
      emFila: (fn) =>
        emFila(async () => {
          const r = await fn()
          if (!perdida) await aberto?.g.salvar()
          return r
        }),
      agora,
      cicloInicial
    })
    aberto = { g, motor, tratadores: { ...criarTratadores({ b: banco, motor, medidas: g.medidas, exigePastaDeBackup: false, agora }), ...doApp(g, id) } }
  }

  async function fechar(): Promise<void> {
    if (!aberto) return
    const { g, motor } = aberto
    aberto = null
    await motor.parar()
    g.fechar()
  }

  const doApp = (g: GerenciadorWeb, ativo: string): Tratadores => ({
    [CANAIS.perfisLer]: async (): Promise<PerfisVisao> => ({
      ativo,
      disponiveis: await Promise.all(PERFIS.filter((p) => EDITAIS[p.id]).map(async (p) => ({ ...p, diasDeEstudo: await g.diasDeEstudo(p.id) }))),
      instituicoes: PERFIS.map((p) => p.instituicao)
    }),
    [CANAIS.concursoLer]: () => resumoDoConcurso(ativo, EDITAIS[ativo] ?? null, complementoEmbutido(ativo)),
    [CANAIS.perfilTrocar]: async (id) => {
      try {
        // sem ciclo inicial: a página recarrega em seguida
        if (await g.trocar(String(id))) ligar(g, false)
      } catch (e) {
        // ele já ficou como o último escolhido: a página recarrega e abre na tela dele
        if (!(e instanceof ConcursoEstragado)) throw e
      }
    }
  })

  function tratar(tratadores: Tratadores, canal: string, args: unknown[]): unknown {
    if (SO_NO_WINDOWS.has(canal)) throw new Error('Disponível só no programa do Windows.')
    const fn = Object.hasOwn(tratadores, canal) ? tratadores[canal as Canal] : undefined
    if (!fn) throw new Error(`Canal desconhecido: ${canal}`)
    return fn(...args)
  }

  return {
    iniciar: () =>
      emFila(async (): Promise<EstadoInicial> => {
        if (aberto) return { fase: 'pronto' }
        perdida = false
        try {
          const g: GerenciadorWeb = await abrirGerenciadorWeb({
            conta,
            armazem,
            motor: sqlite,
            editais: EDITAIS,
            formatos: FORMATOS,
            agora,
            // sem ciclo inicial: ele tentaria gravar logo depois de uma gravação falhar, e de novo a cada reabertura, sem parar
            aoReabrir: () => ligar(g, false)
          })
          ligar(g, true)
          return { fase: 'pronto' }
        } catch (e) {
          if (e instanceof ConcursoEstragado) return { fase: 'estragado', perfil: e.perfil }
          throw e
        }
      }),

    chamar: (canal, args) =>
      emFila(async () => {
        if (!aberto || perdida) return { ok: false, erro: 'O DelogoCon não está aberto nesta aba. Recarregue a página.' }
        const { g, tratadores } = aberto
        const r = await responder(() => tratar(tratadores, canal, args))
        try {
          // mesmo com erro: o que o tratador chegou a mudar antes de falhar está no banco, como no Windows
          await g.salvar()
        } catch (e) {
          return r.ok ? { ok: false, erro: (e as Error).message } : r
        }
        return r
      }),

    acordar: () =>
      emFila(async () => {
        if (perdida) return
        await aberto?.motor.mudou()
        await aberto?.g.salvar()
      }),

    recomecar: (perfil) => emFila(() => recomecarConcurso(armazem, conta, perfil)),
    abrirOutro: (perfil) => emFila(() => escolherConcurso(armazem, conta, perfil)),

    encerrar: () =>
      emFila(async () => {
        try {
          if (!perdida) await aberto?.g.salvar()
        } finally {
          await fechar()
        }
      }),

    perder() {
      perdida = true
      void emFila(fechar)
    }
  }
}

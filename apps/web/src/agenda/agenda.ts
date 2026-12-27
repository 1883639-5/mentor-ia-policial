// SPEC 6.32 — quem conduz a agenda do Google: pede a chave no clique, manda o que difere e guarda o resumo do que foi.
// A chave de acesso fica só nesta memória: não vai para canal, configuração, armazenamento nem mensagem de erro.
import { compararAgenda, resumoPorDia, type OpcoesAgenda } from '@pf/core-engine'
import { CANAIS, type AgendaDaPessoa, type AgendaLida, type ConfigAgenda, type EstadoDaAgenda, type FalhaDaAgenda, type Resposta } from '@pf/servicos/canais'
import { ErroDeLogin } from '../acesso/nuvem'
import { ErroDaAgenda, type Google } from './google'

export type OpcoesDaAgenda = {
  chamar(canal: string, args: unknown[]): Promise<Resposta<unknown>>
  /** Abre a janela do Google; é chamado dentro do clique. Rejeita com ErroDeLogin. */
  pedirChave(): Promise<string>
  /** `seguir` roda antes de cada pedido e lança se o envio foi interrompido. */
  google(chave: string, seguir: () => void): Google
  /** O do app, que vai na descrição dos eventos. */
  endereco: string
  agora(): number
  /** Devolve como cancelar. */
  depois(ms: number, fn: () => void): () => void
}
export type Agenda = {
  api: AgendaDaPessoa
  /** Algo mudou no banco: relê a situação e, com a chave válida, envia sozinho. */
  mudou(): void
  /** Sair, trocar de concurso ou perder a vez: esquece a chave e para entre um pedido e outro. */
  interromper(): void
  /** Os registros daqui foram trocados por outra cópia: o envio que ela guarda pode não ser o último que o Google recebeu. */
  duvidar(): Promise<void>
}

/** O Google dá 1 hora; a folga evita começar um envio que venceria no meio. */
const VALIDADE_MS = 55 * 60_000
const ESPERA_DO_AUTOMATICO_MS = 5000
const DE_CADA_VEZ = 3

class Interrompido extends Error {}

const DA_JANELA: Record<string, FalhaDaAgenda> = {
  'auth/popup-closed-by-user': 'janela-fechada',
  'auth/cancelled-popup-request': 'janela-fechada',
  'auth/popup-blocked': 'janela-bloqueada',
  'auth/user-mismatch': 'outra-conta',
  'auth/user-cancelled': 'permissao',
  'auth/network-request-failed': 'sem-internet'
}
const falhaDe = (e: unknown): FalhaDaAgenda => (e instanceof ErroDaAgenda ? e.falha : e instanceof ErroDeLogin ? (DA_JANELA[e.codigo] ?? 'outra') : 'outra')

export function criarAgenda({ chamar, pedirChave, google, endereco, agora, depois }: OpcoesDaAgenda): Agenda {
  const ouvintes = new Set<(e: EstadoDaAgenda) => void>()
  let chave: { valor: string; ate: number } | null = null
  let lida: AgendaLida | null = null
  let andamento: EstadoDaAgenda['andamento'] = null
  let falha: EstadoDaAgenda['falha'] = null
  /** muda a cada interrupção: o que começou antes não faz mais nada */
  let epoca = 0
  let emCurso: Promise<Resposta<null>> | null = null
  let cancelarAutomatico = (): void => undefined

  const chaveValida = (): boolean => !!chave && agora() < chave.ate

  // ---------- o que a tela vê ----------

  function estado(): EstadoDaAgenda | null {
    if (!lida) return null
    const { config, situacao, semHorario, sigla, hoje } = lida
    const { enviado } = config
    return {
      situacao,
      opcoes: config.opcoes,
      nome: `DelogoCon · ${sigla}`,
      semHorario,
      enviado: enviado && { em: enviado.em, ate: enviado.ate },
      aRetirar: !enviado || Object.keys(enviado.dias).some((d) => d >= hoje),
      andamento,
      falha
    }
  }
  function mudar(): void {
    const e = estado()
    if (e) for (const fn of [...ouvintes]) fn(e)
  }

  // ---------- banco ----------

  async function canal<T>(nome: string, arg: unknown): Promise<T> {
    const r = await chamar(nome, [arg])
    if (!r.ok) throw new Error(r.erro)
    return r.valor as T
  }
  const ler = (): Promise<AgendaLida> => canal(CANAIS.agendaLer, endereco)
  const gravar = (m: Partial<ConfigAgenda>): Promise<ConfigAgenda> => canal(CANAIS.agendaGravar, m)

  let lendo: Promise<void> | null = null
  let lerDeNovo = false
  /** Quem chega no meio de uma leitura espera a seguinte, que já vê a mudança. */
  function reler(): Promise<void> {
    lerDeNovo = true
    lendo ??= (async () => {
      while (lerDeNovo) {
        lerDeNovo = false
        const minha = epoca
        try {
          const nova = await ler()
          if (minha === epoca) lida = nova
        } catch {
          // banco fechado ou trocando: a próxima leitura diz como ficou
        }
      }
      lendo = null
      mudar()
      agendarAutomatico()
    })()
    return lendo
  }

  // ---------- envio ----------

  function agendarAutomatico(): void {
    cancelarAutomatico()
    // durante um envio, quem agenda é a leitura do fim dele
    if (emCurso || !chaveValida() || !lida?.config.calendario || falha?.tipo === 'excluida') return
    if (lida.situacao !== 'mudou' && lida.situacao !== 'acabando') return
    cancelarAutomatico = depois(ESPERA_DO_AUTOMATICO_MS, () => {
      if (!emCurso && chaveValida()) void comChave(enviar)
    })
  }

  /** Uma coisa por vez: quem chega no meio recebe o fim da que está em curso. */
  function umPorVez(fazer: (seguir: () => void) => Promise<void>): Promise<Resposta<null>> {
    if (emCurso) return emCurso
    cancelarAutomatico()
    const minha = epoca
    const vivo = (): boolean => minha === epoca
    const p = (async (): Promise<Resposta<null>> => {
      let erro: unknown = null
      try {
        await fazer(() => {
          if (!vivo()) throw new Interrompido()
        })
      } catch (e) {
        erro = e
      }
      if (vivo()) {
        emCurso = null
        if (erro) anotar(erro)
        else falha = null
        andamento = null
        await reler()
        // o que falhou espera um clique ou outra mudança: sem isto, sem internet, tentaria a cada 5 s
        if (erro) cancelarAutomatico()
      }
      return erro ? { ok: false, erro: 'Não consegui atualizar a agenda do Google.' } : { ok: true, valor: null }
    })()
    emCurso = p
    return p
  }
  function anotar(e: unknown): void {
    const tipo = falhaDe(e)
    if (tipo === 'vencida' || tipo === 'permissao') chave = null
    falha = tipo === 'vencida' ? null : { tipo, faltam: andamento && andamento.total - andamento.feitos, total: andamento && andamento.total }
  }

  /** A chave é pedida já, antes de qualquer espera: o navegador só abre a janela dentro do clique. */
  function comChave(fazer: (g: Google, seguir: () => void, semParar: () => Google) => Promise<void>): Promise<Resposta<null>> {
    if (emCurso) return emCurso
    const pedida = chaveValida() ? Promise.resolve(chave!) : pedirChave().then((valor) => ({ valor, ate: agora() + VALIDADE_MS }))
    return umPorVez(async (seguir) => {
      const nova = await pedida
      seguir()
      chave = nova
      await fazer(google(nova.valor, seguir), seguir, () => google(nova.valor, () => undefined))
    })
  }

  async function enviar(g: Google, seguir: () => void): Promise<void> {
    const l = await ler()
    seguir()
    const id = l.config.calendario
    if (!id || !(await g.existe(id))) throw new ErroDaAgenda('excluida')
    const { criar, corrigir, retirar } = compararAgenda(l.eventos, await g.listar(id), l.hoje)
    seguir()

    const tarefas = [
      ...criar.map((e) => () => g.criar(id, e)),
      ...corrigir.map(({ id: evento, evento: e }) => async () => {
        try {
          await g.corrigir(id, evento, e)
        } catch (x) {
          // 404: sumiu o evento, ou a agenda inteira
          if (!(x instanceof ErroDaAgenda && x.falha === 'excluida') || !(await g.existe(id))) throw x
          await g.criar(id, e)
        }
      }),
      ...retirar.map((evento) => () => g.retirar(id, evento))
    ]
    if (tarefas.length) {
      // a falha de antes sai só agora: sem ela, antes de enviar, a agenda pareceria em dia
      falha = null
      andamento = { feitos: 0, total: tarefas.length }
      mudar()
      const fila = tarefas.values()
      let erro: unknown = null
      await Promise.all(
        Array.from({ length: DE_CADA_VEZ }, async () => {
          for (const tarefa of fila) {
            try {
              await tarefa()
              seguir()
              andamento = { feitos: andamento!.feitos + 1, total: tarefas.length }
              mudar()
            } catch (e) {
              erro ??= e
            }
            if (erro) return
          }
        })
      )
      if (erro) throw erro
    }
    // só com tudo confirmado
    await gravar({ enviado: { em: new Date(agora()).toISOString(), ate: l.ate, dias: resumoPorDia(l.eventos) } })
  }

  async function ligar(opcoes: OpcoesAgenda, g: Google, seguir: () => void, semParar: () => Google): Promise<void> {
    const l = await ler()
    seguir()
    const antiga = l.config.calendario
    if (antiga && (await g.existe(antiga))) {
      seguir()
      await gravar({ opcoes })
    } else {
      const nova = await g.criarAgenda(`DelogoCon · ${l.sigla}`)
      try {
        seguir()
        await gravar({ calendario: nova, opcoes })
      } catch (e) {
        // ninguém mais saberia dela: não fica uma agenda vazia no Google da pessoa
        await semParar().excluirAgenda(nova).catch(() => undefined)
        throw e
      }
    }
    seguir()
    await enviar(g, seguir)
  }

  function parar(): void {
    epoca++
    emCurso = null
    andamento = null
    cancelarAutomatico()
  }

  return {
    api: {
      estado,
      aoMudar(fn) {
        const ouvinte = (e: EstadoDaAgenda): void => fn(e)
        ouvintes.add(ouvinte)
        if (!lida) void reler()
        return () => void ouvintes.delete(ouvinte)
      },
      ligar: (o) => comChave((g, seguir, semParar) => ligar(o, g, seguir, semParar)),
      atualizar: () => comChave(enviar),
      opcoes: async (opcoes) => {
        try {
          await gravar({ opcoes })
          await reler()
          return { ok: true, valor: null }
        } catch (e) {
          return { ok: false, erro: (e as Error).message }
        }
      },
      desligar(excluir) {
        parar()
        if (!excluir) {
          return umPorVez(async () => void (await gravar({ calendario: null })))
        }
        return comChave(async (g, seguir) => {
          const { config } = await ler()
          if (config.calendario) await g.excluirAgenda(config.calendario)
          seguir()
          await gravar({ calendario: null })
        })
      }
    },

    mudou() {
      // ninguém olhando e nada a enviar: quem abrir a tela lê na hora
      if (ouvintes.size === 0 && !chaveValida()) lida = null
      else void reler()
    },

    interromper() {
      parar()
      chave = null
      lida = null
      falha = null
    },

    async duvidar() {
      const { config, hoje } = await ler()
      if (!config.calendario || !config.enviado) return
      const { em, ate } = config.enviado
      // um resumo que nenhum dia tem, nas duas pontas do que se compara: a situação vira "mudou"
      await gravar({ enviado: { em, ate, dias: { [hoje]: '?', [ate]: '?' } } })
    }
  }
}

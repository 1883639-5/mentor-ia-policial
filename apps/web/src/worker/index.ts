// Só traduz mensagens e liga as peças: quem decide é a sessão, e a trava diz de quem é a vez.
import { carregarSqlite } from '@pf/database/web'
import type { Aviso, Pedido, Retorno, VezDaAba } from '../ponte'
import { armazemIndexedDb } from './armazem'
import { umaConta } from './conta'
import { criarSessao, type Sessao } from './sessao'
import { criarTrava, type Trava } from './trava'

const enviar = (m: Retorno | Aviso): void => self.postMessage(m)

const armazem = armazemIndexedDb()

// começa já, antes de saber a conta
const carregando = carregarSqlite().catch((e: unknown) => {
  console.error(e)
  throw new Error('Não consegui carregar o app neste navegador.')
})
carregando.catch(() => undefined) // quem avisa a página é a resposta de `iniciar`

let cedeu = (): void => undefined
type Aberta = { sessao: Promise<Sessao>; trava: Trava }
/** O que é da conta: só existe depois do primeiro `pegar`. */
let aberta: Aberta | null = null
const conferirConta = umaConta()

function abrirConta(conta: string): Aberta {
  const nome = `delogocon/${conta}`
  const sessao = carregando.then((motor) => criarSessao({ conta, armazem, motor, avisar: (aviso) => enviar({ aviso }) }))
  const trava = criarTrava({
    nome,
    locks: navigator.locks,
    canal: new BroadcastChannel(nome),
    // a página grava o que a pessoa estava escrevendo e responde com `encerrar`
    aoPedirem: () =>
      new Promise((ok) => {
        cedeu = ok
        enviar({ aviso: 'pediram' })
      }),
    aoPerder() {
      void sessao.then((s) => s.perder()).catch(() => undefined)
      enviar({ aviso: 'perdeu' })
    }
  })
  return { sessao, trava }
}

/** A aba desta conta, antes de mexer em qualquer banco: a nuvem é conferida com ela na mão e o banco ainda fechado. */
async function pegar(uid: unknown, tomar: boolean): Promise<VezDaAba> {
  const conta = conferirConta(uid)
  aberta ??= abrirConta(conta)
  await aberta.sessao
  if (!(await aberta.trava.pegar(tomar))) return 'outra-aba'
  await armazem.assumir(conta)
  return 'minha'
}

async function atender({ tipo, canal, args }: Pedido): Promise<unknown> {
  if (tipo === 'pegar') return pegar(args[0], args[1] === true)
  if (!aberta) throw new Error('Nenhuma conta aberta.')
  const s = await aberta.sessao
  switch (tipo) {
    case 'chamar':
      return s.chamar(String(canal), args)
    case 'iniciar':
      return s.iniciar()
    case 'acordar':
      return s.acordar()
    case 'recomecar':
      return s.recomecar(String(args[0]))
    case 'abrirOutro':
      return s.abrirOutro(String(args[0]))
    case 'encerrar':
      return s.encerrar().finally(() => cedeu())
    default: {
      // os da nuvem têm o mesmo nome e os mesmos argumentos na sessão
      const fn = s[tipo] as (...a: unknown[]) => Promise<unknown>
      return fn(...args)
    }
  }
}

self.addEventListener('message', ({ data }: MessageEvent<Pedido>) => {
  atender(data)
    .then((valor) => enviar({ id: data.id, valor }))
    .catch((e: unknown) => enviar({ id: data.id, erro: e instanceof Error ? e.message : String(e) }))
})

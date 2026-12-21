// Só traduz mensagens e liga as peças: quem decide é a sessão, e a trava diz de quem é a vez.
import { carregarSqlite } from '@pf/database/web'
import type { Aviso, Pedido, Retorno } from '../ponte'
import { armazemIndexedDb } from './armazem'
import { criarSessao, type EstadoInicial, type Sessao } from './sessao'
import { criarTrava } from './trava'

const enviar = (m: Retorno | Aviso): void => self.postMessage(m)

/** Até o login existir (etapa 2), todo mundo é a mesma conta. */
const CONTA = 'local'

const armazem = armazemIndexedDb()

const abrindo: Promise<Sessao> = carregarSqlite().then(
  (motor) => criarSessao({ conta: CONTA, armazem, motor, avisar: (aviso) => enviar({ aviso }) }),
  (e: unknown) => {
    console.error(e)
    throw new Error('Não consegui carregar o app neste navegador.')
  }
)

const NOME = `delogocon/${CONTA}`
let cedeu = (): void => undefined
const trava = criarTrava({
  nome: NOME,
  locks: navigator.locks,
  canal: new BroadcastChannel(NOME),
  // a página grava o que a pessoa estava escrevendo e responde com `encerrar`
  aoPedirem: () =>
    new Promise((ok) => {
      cedeu = ok
      enviar({ aviso: 'pediram' })
    }),
  aoPerder() {
    void abrindo.then((s) => s.perder()).catch(() => undefined)
    enviar({ aviso: 'perdeu' })
  }
})

async function iniciar(s: Sessao, tomar: boolean): Promise<EstadoInicial> {
  if (!(await trava.pegar(tomar))) return { fase: 'outra-aba' }
  await armazem.assumir(CONTA)
  return s.iniciar()
}

function atender(s: Sessao, { tipo, canal, args }: Pedido): Promise<unknown> {
  switch (tipo) {
    case 'iniciar':
      return iniciar(s, args[0] === true)
    case 'chamar':
      return s.chamar(String(canal), args)
    case 'acordar':
      return s.acordar()
    case 'recomecar':
      return s.recomecar(String(args[0]))
    case 'abrirOutro':
      return s.abrirOutro(String(args[0]))
    case 'encerrar':
      return s.encerrar().finally(() => cedeu())
  }
}

self.addEventListener('message', ({ data }: MessageEvent<Pedido>) => {
  abrindo
    .then((s) => atender(s, data))
    .then((valor) => enviar({ id: data.id, valor }))
    .catch((e: unknown) => enviar({ id: data.id, erro: e instanceof Error ? e.message : String(e) }))
})

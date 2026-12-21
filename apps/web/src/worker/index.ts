// Só traduz mensagens: quem decide é a sessão.
import { carregarSqlite } from '@pf/database/web'
import type { Aviso, Pedido, Retorno } from '../ponte'
import { armazemIndexedDb } from './armazem'
import { criarSessao, type Sessao } from './sessao'

const enviar = (m: Retorno | Aviso): void => self.postMessage(m)

/** Até o login existir (etapa 2), todo mundo é a mesma conta. */
const CONTA = 'local'

const abrindo: Promise<Sessao> = carregarSqlite().then(
  (motor) => criarSessao({ conta: CONTA, armazem: armazemIndexedDb(), motor, avisar: (aviso) => enviar({ aviso }) }),
  (e: unknown) => {
    console.error(e)
    throw new Error('Não consegui carregar o app neste navegador.')
  }
)

function atender(s: Sessao, { tipo, canal, args }: Pedido): Promise<unknown> {
  switch (tipo) {
    case 'iniciar':
      return s.iniciar()
    case 'chamar':
      return s.chamar(String(canal), args)
    case 'acordar':
      return s.acordar()
    case 'recomecar':
      return s.recomecar(String(args[0]))
    case 'abrirOutro':
      return s.abrirOutro(String(args[0]))
    case 'encerrar':
      return s.encerrar()
  }
}

self.addEventListener('message', ({ data }: MessageEvent<Pedido>) => {
  abrindo
    .then((s) => atender(s, data))
    .then((valor) => enviar({ id: data.id, valor }))
    .catch((e: unknown) => enviar({ id: data.id, erro: e instanceof Error ? e.message : String(e) }))
})

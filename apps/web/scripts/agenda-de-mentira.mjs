// Um Google Agenda de mentira, em memória, para as fumaças e o `dev:web`: nenhum teste fala com o Google (SPEC 6.32).
// Atende os sete pedidos de `src/agenda/google.ts` e a janela do Google. Falhas ligáveis em POST /controle:
//   { "janela": "auth/popup-closed-by-user" }        a janela falha com esse código do Firebase
//   { "falha": { "status": 403, "motivo": "…" } }    todo pedido responde isso; status 0 derruba a conexão
//   { "falha": { "status": 0, "depoisDe": 5 } }      só depois de 5 eventos criados
//   { "atraso": 200 }                                milissegundos por pedido
//   { "excluir": true }                              a pessoa excluiu as agendas no Google
// GET /controle devolve o que há nas agendas e quantos pedidos de cada tipo chegaram. Mandar null desliga.
import { createServer } from 'node:http'

export const PORTA_DA_AGENDA = 9198
export const CHAVE_DE_TESTE = 'chave-de-teste-da-agenda'
const SEM_FALHAS = { janela: null, falha: null, atraso: 0 }

const recusa = (status, motivo = '') => ({ status, corpo: { error: { code: status, message: 'recusado', errors: [{ reason: motivo }] } } })
const comFuso = (q) => (q?.dateTime ? { ...q, dateTime: `${q.dateTime.replace(/(Z|[+-]\d\d:\d\d)$/, '')}-03:00` } : q)
/** Junta como o PATCH do Google: null apaga o campo. */
function juntar(antes, muda) {
  const r = { ...antes }
  for (const [k, v] of Object.entries(muda)) {
    if (v === null) delete r[k]
    else r[k] = v && typeof v === 'object' && !Array.isArray(v) ? juntar(antes?.[k] ?? {}, v) : v
  }
  return r
}
/** Uma ponta do evento é dia ou hora, nunca as duas, e o fim vem depois do começo. */
function datasRuins({ start, end }) {
  const valida = (q) => !!q && !!q.date !== !!q.dateTime
  return !valida(start) || !valida(end) || !!start.date !== !!end.date || (start.date ?? start.dateTime) >= (end.date ?? end.dateTime)
}

export async function abrirAgendaDeMentira(porta = PORTA_DA_AGENDA) {
  let seq = 0
  let criados = 0
  let controle = { ...SEM_FALHAS }
  /** id → { nome, eventos: Map } */
  const agendas = new Map()
  let pedidos = {}

  const estado = () => ({ controle, pedidos, criados, agendas: [...agendas].map(([id, a]) => ({ id, nome: a.nome, eventos: [...a.eventos.values()] })) })
  function mandar(m) {
    if (m.excluir) agendas.clear()
    if (m.zerar) [pedidos, criados] = [{}, 0]
    controle = { ...controle, ...Object.fromEntries(Object.entries(m).filter(([k]) => k in SEM_FALHAS).map(([k, v]) => [k, v ?? SEM_FALHAS[k]])) }
    return estado()
  }

  function atender(metodo, url, dados) {
    const [, tipo, id, eventos, evento] = url.pathname.split('/').map(decodeURIComponent)
    if (tipo !== 'calendars') return recusa(404, 'notFound')
    if (!id) {
      const novo = `agenda-${++seq}@group.calendar.google.com`
      agendas.set(novo, { nome: dados.summary, eventos: new Map() })
      return { status: 200, corpo: { id: novo, summary: dados.summary } }
    }
    const agenda = agendas.get(id)
    if (!agenda) return recusa(404, 'notFound')
    if (!eventos) {
      if (metodo === 'DELETE') agendas.delete(id)
      return metodo === 'DELETE' ? { status: 204 } : { status: 200, corpo: { id, summary: agenda.nome } }
    }
    if (metodo === 'GET') {
      const [nome, valor] = (url.searchParams.get('privateExtendedProperty') ?? '').split('=')
      return { status: 200, corpo: { items: [...agenda.eventos.values()].filter((e) => !nome || e.extendedProperties?.private?.[nome] === valor) } }
    }
    if (metodo !== 'POST' && !agenda.eventos.has(evento)) return recusa(metodo === 'DELETE' ? 410 : 404, 'deleted')
    if (metodo === 'DELETE') {
      agenda.eventos.delete(evento)
      return { status: 204 }
    }
    const e = juntar(metodo === 'POST' ? { id: `evento${++seq}` } : agenda.eventos.get(evento), dados)
    if (datasRuins(e)) return recusa(400, 'badRequest')
    if (metodo === 'POST') criados++
    agenda.eventos.set(e.id, { ...e, start: comFuso(e.start), end: comFuso(e.end) })
    return { status: 200, corpo: agenda.eventos.get(e.id) }
  }

  const servidor = createServer(async (req, res) => {
    const responder = ({ status, corpo }) => {
      res.writeHead(status, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE', 'Content-Type': 'application/json' })
      res.end(corpo === undefined ? undefined : JSON.stringify(corpo))
    }
    if (req.method === 'OPTIONS') return responder({ status: 204 })
    try {
      const partes = []
      for await (const p of req) partes.push(p)
      const dados = partes.length ? JSON.parse(Buffer.concat(partes).toString()) : {}
      const url = new URL(req.url, 'http://127.0.0.1')
      if (url.pathname === '/controle') return responder({ status: 200, corpo: req.method === 'POST' ? mandar(dados) : estado() })
      if (url.pathname === '/janela') return responder({ status: 200, corpo: controle.janela ? { erro: controle.janela } : { chave: CHAVE_DE_TESTE } })

      pedidos[req.method] = (pedidos[req.method] ?? 0) + 1
      if (controle.atraso) await new Promise((ok) => setTimeout(ok, controle.atraso))
      const { falha } = controle
      if (falha && criados >= (falha.depoisDe ?? 0)) {
        if (falha.status === 0) return void req.socket.destroy()
        return responder(recusa(falha.status, falha.motivo))
      }
      if (req.headers.authorization !== `Bearer ${CHAVE_DE_TESTE}`) return responder(recusa(401, 'authError'))
      responder(atender(req.method, url, dados))
    } catch (e) {
      responder(recusa(400, String(e)))
    }
  })
  await new Promise((ok, falhou) => servidor.once('error', falhou).listen(porta, '127.0.0.1', ok))
  return {
    porta: servidor.address().port,
    estado,
    mandar,
    fechar: () => new Promise((ok) => (servidor.close(() => ok()), servidor.closeAllConnections()))
  }
}

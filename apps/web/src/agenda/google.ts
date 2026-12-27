// SPEC 6.32 — os sete pedidos ao Google Agenda. A permissão só alcança a agenda criada pelo app.
// Queda de rede não é repetida aqui: um "criar" repetido às cegas faria o evento em dobro. O próximo envio relê a agenda e completa.
import { diaDeEstudo, FUSO, minutoDoDia, somarDias, type Evento, type EventoNoGoogle, type Horario } from '@pf/core-engine'
import type { FalhaDaAgenda } from '@pf/servicos/canais'

export class ErroDaAgenda extends Error {
  override readonly name = 'ErroDaAgenda'
  /** Só a falha: nem a resposta do Google nem o erro da rede entram aqui, para a chave de acesso nunca ir parar numa mensagem. */
  constructor(readonly falha: FalhaDaAgenda) {
    super(`O Google Agenda não atendeu: ${falha}`)
  }
}

export type Google = {
  criarAgenda(nome: string): Promise<string>
  excluirAgenda(id: string): Promise<void>
  existe(id: string): Promise<boolean>
  /** Só os eventos com a marca do app, de qualquer data. */
  listar(id: string): Promise<EventoNoGoogle[]>
  criar(id: string, e: Evento): Promise<void>
  corrigir(id: string, evento: string, e: Evento): Promise<void>
  retirar(id: string, evento: string): Promise<void>
}
export type OpcoesDoGoogle = {
  base: string
  chave: string
  pedir: typeof fetch
  esperar(ms: number): Promise<void>
  /** Roda antes de cada pedido; lança para interromper o envio. */
  seguir?(): void
}

const PRAZO_MS = 30_000
/** O Google pediu para ir devagar: cada espera em segundos, com até 1 s sorteado. */
const ESPERAS_S = [1, 2, 4, 8, 16]
const LIMITES = ['rateLimitExceeded', 'userRateLimitExceeded', 'quotaExceeded', 'dailyLimitExceeded']

type Quando = { dateTime?: string | null; date?: string | null; timeZone?: string | null }
type Item = {
  id: string; summary?: string; description?: string; colorId?: string; start: Quando; end: Quando
  reminders?: { useDefault?: boolean; overrides?: { method: string; minutes: number }[] }
  extendedProperties?: { private?: Record<string, string> }
}

const doisDigitos = (n: number): string => String(n).padStart(2, '0')
/** O minuto 1440 é a meia-noite do dia seguinte. */
function instante(dia: string, min: number): Quando {
  const d = min >= 1440 ? somarDias(dia, 1) : dia
  const m = min % 1440
  return { dateTime: `${d}T${doisDigitos(Math.floor(m / 60))}:${doisDigitos(m % 60)}:00`, timeZone: FUSO }
}

function corpo(e: Evento) {
  return {
    summary: e.titulo,
    description: e.descricao,
    start: e.horario ? instante(e.dia, e.horario.ini) : { date: e.dia },
    end: e.horario ? instante(e.dia, e.horario.fim) : { date: somarDias(e.dia, 1) },
    ...(e.cor === null ? {} : { colorId: String(e.cor) }),
    reminders: { useDefault: false, overrides: e.lembrete && e.horario ? [{ method: 'popup', minutes: e.lembrete }] : [] },
    extendedProperties: { private: { delogocon: '1', chave: e.chave, dia: e.dia } }
  }
}

const diasEntre = (de: string, ate: string): number => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000)

/** O que o app não faria sai com um valor que ele nunca usa, para a comparação ver a diferença. */
function lerItem(x: Item): EventoNoGoogle {
  let dia: string
  let horario: Horario | null
  if (x.start.dateTime && x.end.dateTime) {
    dia = diaDeEstudo(x.start.dateTime)
    horario = { ini: minutoDoDia(x.start.dateTime), fim: diasEntre(dia, diaDeEstudo(x.end.dateTime)) * 1440 + minutoDoDia(x.end.dateTime) }
  } else {
    dia = x.start.date ?? ''
    const dias = diasEntre(dia, x.end.date ?? dia)
    horario = dias === 1 ? null : { ini: 0, fim: dias * 1440 }
  }
  const { useDefault = false, overrides = [] } = x.reminders ?? {}
  const [um] = overrides
  const lembrete = useDefault || overrides.length > 1 || (um && um.method !== 'popup') ? -1 : (um?.minutes ?? 0)
  const marca = x.extendedProperties?.private ?? {}
  return { id: x.id, chave: marca.chave ?? '', diaDaMarca: marca.dia ?? '', dia, horario, titulo: x.summary ?? '', descricao: x.description ?? '', cor: x.colorId ? Number(x.colorId) : null, lembrete }
}

export function criarGoogle({ base, chave, pedir, esperar, seguir }: OpcoesDoGoogle): Google {
  async function motivoDaRecusa(r: Response): Promise<string> {
    const c = (await r.json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null
    return c?.error?.errors?.[0]?.reason ?? ''
  }

  async function chamar<T>(metodo: string, caminho: string, dados?: unknown): Promise<T> {
    for (let tentativa = 0; ; tentativa++) {
      seguir?.()
      let r: Response
      try {
        r = await pedir(`${base}${caminho}`, {
          method: metodo,
          headers: { Authorization: `Bearer ${chave}`, ...(dados === undefined ? {} : { 'Content-Type': 'application/json' }) },
          ...(dados === undefined ? {} : { body: JSON.stringify(dados) }),
          signal: AbortSignal.timeout(PRAZO_MS)
        })
        if (r.ok) return (r.status === 204 ? undefined : await r.json()) as T
      } catch {
        throw new ErroDaAgenda('sem-internet')
      }
      const motivo = r.status === 403 ? await motivoDaRecusa(r) : ''
      if (r.status === 429 || LIMITES.includes(motivo)) {
        if (tentativa >= ESPERAS_S.length) throw new ErroDaAgenda('devagar')
        await esperar(ESPERAS_S[tentativa]! * 1000 + Math.random() * 1000)
        continue
      }
      if (r.status === 401) throw new ErroDaAgenda('vencida')
      if (r.status === 403) throw new ErroDaAgenda(motivo === 'accessNotConfigured' ? 'outra' : 'permissao')
      if (r.status === 404 || r.status === 410) throw new ErroDaAgenda('excluida')
      throw new ErroDaAgenda(r.status >= 500 ? 'sem-internet' : 'outra')
    }
  }
  const seSumiu = <T>(p: Promise<T>, valor: T): Promise<T> =>
    p.catch((e: unknown) => {
      if (e instanceof ErroDaAgenda && e.falha === 'excluida') return valor
      throw e
    })

  const daAgenda = (id: string): string => `/calendars/${encodeURIComponent(id)}`
  const doEvento = (id: string, evento: string): string => `${daAgenda(id)}/events/${encodeURIComponent(evento)}`

  return {
    criarAgenda: async (nome) => (await chamar<{ id: string }>('POST', '/calendars', { summary: nome, timeZone: FUSO })).id,
    excluirAgenda: (id) => seSumiu(chamar<void>('DELETE', daAgenda(id)), undefined),
    existe: (id) => seSumiu(chamar('GET', daAgenda(id)).then(() => true), false),
    async listar(id) {
      const todos: EventoNoGoogle[] = []
      for (let pagina: string | undefined; ; ) {
        const q = new URLSearchParams({ privateExtendedProperty: 'delogocon=1', maxResults: '2500', ...(pagina ? { pageToken: pagina } : {}) })
        const r = await chamar<{ items?: Item[]; nextPageToken?: string }>('GET', `${daAgenda(id)}/events?${q}`)
        todos.push(...(r.items ?? []).map(lerItem))
        if (!r.nextPageToken) return todos
        pagina = r.nextPageToken
      }
    },
    criar: async (id, e) => void (await chamar('POST', `${daAgenda(id)}/events`, corpo(e))),
    async corrigir(id, evento, e) {
      const c = corpo(e)
      const semUso = e.horario ? { date: null } : { dateTime: null, timeZone: null }
      await chamar('PATCH', doEvento(id, evento), { ...c, start: { ...c.start, ...semUso }, end: { ...c.end, ...semUso }, colorId: c.colorId ?? null })
    },
    retirar: (id, evento) => seSumiu(chamar<void>('DELETE', doEvento(id, evento)), undefined)
  }
}

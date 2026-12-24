// SPEC 6.32 — as chamadas ao Google Agenda, com um `fetch` falso. Nenhum teste fala com o Google.
import type { Evento } from '@pf/core-engine'
import { describe, expect, it } from 'vitest'
import { criarGoogle, ErroDaAgenda } from '../src/agenda/google'

const BASE = 'https://google.exemplo/v3'
const CHAVE = 'chave-secreta-123'
const CAL = 'abc@group.calendar.google.com'
const DA_AGENDA = `${BASE}/calendars/abc%40group.calendar.google.com`

type Resposta = { status?: number; corpo?: unknown } | Error
type Pedido = { metodo: string; url: string; corpo: unknown; autorizacao: string | null }

function google(...respostas: Resposta[]) {
  const pedidos: Pedido[] = []
  const esperas: number[] = []
  const g = criarGoogle({
    base: BASE,
    chave: CHAVE,
    pedir: async (url, o) => {
      pedidos.push({ metodo: o?.method ?? 'GET', url: String(url), corpo: o?.body ? JSON.parse(o.body as string) : null, autorizacao: new Headers(o?.headers).get('authorization') })
      const r = respostas.length > 1 ? respostas.shift()! : respostas[0]!
      if (r instanceof Error) throw r
      const status = r.status ?? 200
      return new Response(status === 204 ? null : JSON.stringify(r.corpo ?? {}), { status })
    },
    esperar: async (ms) => void esperas.push(ms)
  })
  return { g, pedidos, esperas }
}
const recusa = (motivo: string) => ({ status: 403, corpo: { error: { code: 403, errors: [{ reason: motivo }], message: `erro com ${CHAVE}` } } })
const falha = (p: Promise<unknown>) => p.then(() => 'deu certo', (e: unknown) => (e instanceof ErroDaAgenda ? e.falha : e))

const EVENTO: Evento = { chave: 'b1', dia: '2027-01-04', horario: { ini: 360, fim: 420 }, titulo: 'Português · "Crase" & <à>', descricao: 'Teoria 40 min\n\nhttps://exemplo.test', cor: null, lembrete: 10 }

describe('pedidos', () => {
  it('cria a agenda com o nome e o fuso, e devolve o identificador', async () => {
    const { g, pedidos } = google({ corpo: { id: CAL } })
    expect(await g.criarAgenda('DelogoCon · PF')).toBe(CAL)
    expect(pedidos).toEqual([{ metodo: 'POST', url: `${BASE}/calendars`, corpo: { summary: 'DelogoCon · PF', timeZone: 'America/Sao_Paulo' }, autorizacao: `Bearer ${CHAVE}` }])
  })

  it('cria o evento com hora, fuso, lembrete e a marca do app', async () => {
    const { g, pedidos } = google({})
    await g.criar(CAL, EVENTO)
    expect(pedidos[0]).toMatchObject({ metodo: 'POST', url: `${DA_AGENDA}/events` })
    expect(pedidos[0]!.corpo).toEqual({
      summary: EVENTO.titulo,
      description: EVENTO.descricao,
      start: { dateTime: '2027-01-04T06:00:00', timeZone: 'America/Sao_Paulo' },
      end: { dateTime: '2027-01-04T07:00:00', timeZone: 'America/Sao_Paulo' },
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 10 }] },
      extendedProperties: { private: { delogocon: '1', chave: 'b1', dia: '2027-01-04' } }
    })
  })

  it('EX-158: o bloco das 23:00 às 24:00 termina às 00:00 do dia seguinte', async () => {
    const { g, pedidos } = google({})
    await g.criar(CAL, { ...EVENTO, dia: '2027-01-31', horario: { ini: 1380, fim: 1440 } })
    expect(pedidos[0]!.corpo).toMatchObject({ start: { dateTime: '2027-01-31T23:00:00' }, end: { dateTime: '2027-02-01T00:00:00' }, extendedProperties: { private: { dia: '2027-01-31' } } })
  })

  it('dia inteiro termina no dia seguinte e não tem lembrete; a cor vai só se foi escolhida', async () => {
    const { g, pedidos } = google({})
    await g.criar(CAL, { ...EVENTO, horario: null, lembrete: 0, cor: 3 })
    expect(pedidos[0]!.corpo).toMatchObject({ start: { date: '2027-01-04' }, end: { date: '2027-01-05' }, colorId: '3', reminders: { useDefault: false, overrides: [] } })
  })

  it('corrigir apaga o formato que não é usado e volta à cor da agenda', async () => {
    const { g, pedidos } = google({})
    await g.corrigir(CAL, 'ev/1', EVENTO)
    await g.corrigir(CAL, 'ev/1', { ...EVENTO, horario: null })
    expect(pedidos[0]).toMatchObject({ metodo: 'PATCH', url: `${DA_AGENDA}/events/ev%2F1` })
    expect(pedidos[0]!.corpo).toMatchObject({ start: { dateTime: '2027-01-04T06:00:00', date: null }, end: { date: null }, colorId: null })
    expect(pedidos[1]!.corpo).toMatchObject({ start: { date: '2027-01-04', dateTime: null, timeZone: null }, end: { date: '2027-01-05', dateTime: null, timeZone: null } })
  })

  it('retirar o que já não existe, e excluir a agenda que já não existe, valem como feito', async () => {
    for (const status of [204, 404, 410]) {
      const { g, pedidos } = google({ status })
      await g.retirar(CAL, 'e1')
      await g.excluirAgenda(CAL)
      expect(pedidos.map((p) => `${p.metodo} ${p.url}`)).toEqual([`DELETE ${DA_AGENDA}/events/e1`, `DELETE ${DA_AGENDA}`])
    }
  })

  it('a agenda existe, ou não', async () => {
    expect(await google({ corpo: { id: CAL } }).g.existe(CAL)).toBe(true)
    expect(await google({ status: 404 }).g.existe(CAL)).toBe(false)
    expect(await google({ status: 410 }).g.existe(CAL)).toBe(false)
    expect(await falha(google({ status: 500 }).g.existe(CAL))).toBe('sem-internet')
  })
})

describe('listar', () => {
  const marca = (dia: string, chave = 'b1') => ({ private: { delogocon: '1', chave, dia } })
  const item = (mais: object = {}) => ({
    id: 'e1', summary: EVENTO.titulo, description: EVENTO.descricao, extendedProperties: marca('2027-01-04'),
    start: { dateTime: '2027-01-04T06:00:00-03:00', timeZone: 'America/Sao_Paulo' }, end: { dateTime: '2027-01-04T07:00:00-03:00' },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 10 }] }, ...mais
  })
  const ler = async (mais: object) => (await google({ corpo: { items: [item(mais)] } }).g.listar(CAL))[0]!

  it('segue as páginas, só com a marca do app e sem limite de data', async () => {
    const { g, pedidos } = google({ corpo: { items: [item()], nextPageToken: 'p 2' } }, { corpo: { items: [item({ id: 'e2' })] } })
    expect((await g.listar(CAL)).map((e) => e.id)).toEqual(['e1', 'e2'])
    const q = pedidos.map((p) => new URL(p.url).searchParams)
    expect(q[0]!.get('privateExtendedProperty')).toBe('delogocon=1')
    expect(q[0]!.get('maxResults')).toBe('2500')
    expect(q.map((x) => [x.get('pageToken'), x.get('timeMin')])).toEqual([[null, null], ['p 2', null]])
  })
  it('o evento lido é igual ao que o app criou', async () => {
    expect(await ler({})).toEqual({ ...EVENTO, id: 'e1', diaDaMarca: '2027-01-04' })
    expect(await ler({ colorId: '3', start: { date: '2027-01-04' }, end: { date: '2027-01-05' }, reminders: { useDefault: false } })).toMatchObject({ cor: 3, horario: null, dia: '2027-01-04', lembrete: 0 })
  })
  it('a hora vale no fuso de São Paulo, até meia-noite, e o dia é o de onde o evento está', async () => {
    expect(await ler({ start: { dateTime: '2027-01-06T02:00:00Z' }, end: { dateTime: '2027-01-06T03:00:00Z' } })).toMatchObject({ dia: '2027-01-05', horario: { ini: 1380, fim: 1440 }, diaDaMarca: '2027-01-04' })
  })
  it('o que a pessoa mudou aparece diferente: esticado por dias, sem título, com outro lembrete', async () => {
    expect((await ler({ start: { date: '2027-01-04' }, end: { date: '2027-01-07' } })).horario).toEqual({ ini: 0, fim: 4320 })
    expect((await ler({ summary: undefined })).titulo).toBe('')
    expect((await ler({ reminders: { useDefault: true } })).lembrete).toBe(-1)
    expect((await ler({ reminders: { useDefault: false, overrides: [{ method: 'email', minutes: 10 }] } })).lembrete).toBe(-1)
  })
})

describe('falhas', () => {
  const pedir = (...r: Resposta[]) => {
    const x = google(...r)
    return { ...x, resultado: falha(x.g.criar(CAL, EVENTO)) }
  }
  it.each([
    [401, 'vencida'],
    [404, 'excluida'],
    [410, 'excluida'],
    [400, 'outra'],
    [500, 'sem-internet'],
    [503, 'sem-internet']
  ])('%i vira %s, num pedido só', async (status, esperada) => {
    const { resultado, pedidos } = pedir({ status })
    expect(await resultado).toBe(esperada)
    expect(pedidos).toHaveLength(1)
  })
  it('rede caída: para, sem repetir', async () => {
    const { resultado, pedidos } = pedir(new TypeError('Failed to fetch'))
    expect(await resultado).toBe('sem-internet')
    expect(pedidos).toHaveLength(1)
  })
  it('403: falta da permissão da pessoa é uma coisa; API desligada no projeto é outra', async () => {
    expect(await pedir(recusa('insufficientPermissions')).resultado).toBe('permissao')
    expect(await pedir({ status: 403 }).resultado).toBe('permissao')
    expect(await pedir(recusa('accessNotConfigured')).resultado).toBe('outra')
  })
  it.each([['429', { status: 429 }], ['403 por limite', recusa('rateLimitExceeded')], ['403 por limite da pessoa', recusa('userRateLimitExceeded')]])('%s: espera 1, 2, 4, 8 e 16 s, e então desiste', async (_nome, r) => {
    const { resultado, pedidos, esperas } = pedir(r)
    expect(await resultado).toBe('devagar')
    expect(pedidos).toHaveLength(6)
    for (const [i, s] of [1, 2, 4, 8, 16].entries()) {
      expect(esperas[i]).toBeGreaterThanOrEqual(s * 1000)
      expect(esperas[i]).toBeLessThanOrEqual(s * 1000 + 1000)
    }
  })
  it('limite que passa: o pedido vai', async () => {
    expect(await pedir({ status: 429 }, {}).resultado).toBe('deu certo')
  })
  it('nenhuma mensagem de erro leva a chave', async () => {
    for (const r of [{ status: 401 }, recusa('outro'), { status: 500, corpo: CHAVE }, new Error(`falhou com ${CHAVE}`)]) {
      const e = await google(r).g.criar(CAL, EVENTO).then(() => null, (x: Error) => x)
      expect(`${e} ${e!.stack} ${JSON.stringify(e)} ${String(e!.cause)}`).not.toContain(CHAVE)
    }
  })
  it('com o envio interrompido, nenhum pedido sai', async () => {
    let n = 0
    const g = criarGoogle({ base: BASE, chave: CHAVE, pedir: async () => (n++, new Response('{}')), esperar: async () => undefined, seguir: () => { throw new Error('parou') } })
    await expect(g.criar(CAL, EVENTO)).rejects.toThrow('parou')
    expect(n).toBe(0)
  })
})

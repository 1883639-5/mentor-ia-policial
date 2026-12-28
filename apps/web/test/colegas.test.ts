// SPEC 6.37: quando conferir, o que avisar e a conversa aberta, com a nuvem na memória e relógio de mentira.
import { montarNumeros, parDe, type NumerosDaFicha } from '@pf/core-engine'
import type { ConteudoDaFicha } from '@pf/servicos/canais'
import { beforeEach, describe, expect, it } from 'vitest'
import { ErroDaNuvem } from '../src/acesso/nuvem'
import { criarColegas, RECADOS_POR_DIA, type ColegasDaPagina } from '../src/colegas/colegas'
import type { DadosDaFicha, NuvemDeColegas, Recado } from '../src/colegas/nuvem-de-colegas'
import { assentar, recusado, relogioFalso, semRede } from './apoio/nuvem-falsa'

type Guardada = { pessoas: string[]; caderno: string; quantos: number; tirados: number; velhos: number; ultimoEm: string | null; ultimoDe: string | null; lido: Record<string, string>; recados: Recado[] }
let relogio: ReturnType<typeof relogioFalso>
let fichas: Map<string, DadosDaFicha>
let conversas: Map<string, Guardada>
let recusas: Set<string>
let saidas: Set<string>
let pedidos: string[]
/** o servidor sem responder */
let fora: boolean

const numeros = (minutos = 600): NumerosDaFicha => montarNumeros({ divisas: 3, minutos, questoes: 90, sequencia: 4, trilhas: [], cumpridos: [] })
const conteudo = (minutos = 600): ConteudoDaFicha => ({ nome: 'Ana', bicho: 'onca', foto: null, foco: 'PF Agente', numeros: numeros(minutos) })
const ficha = (apelido: string): DadosDaFicha => ({ apelido, frase: '', bicho: 'lobo', comFoto: false, foto: null, comFoco: true, foco: 'PRF', numeros: JSON.stringify(numeros()) })

/** As mesmas recusas das regras, que são provadas em test-regras. */
function nuvemDe(uid: string): NuvemDeColegas {
  let n = 0
  const pedir = (nome: string): void => {
    pedidos.push(`${uid} ${nome}`)
    if (fora) throw semRede()
  }
  const da = (outro: string): Guardada | undefined => conversas.get(parDe(uid, outro))
  const ver = (g: Guardada) => ({ outro: g.pessoas.find((p) => p !== uid)!, caderno: g.caderno, quantos: g.quantos, tirados: g.tirados, porLimpar: g.velhos > 0, ultimoEm: g.ultimoEm, ultimoDe: g.ultimoDe, lido: { ...g.lido } })
  const nuvem: NuvemDeColegas = {
    minhaFicha: async () => (pedir('minhaFicha'), fichas.has(uid) ? { ...fichas.get(uid)!, uid } : null),
    aparecer: async (d) => (pedir('aparecer'), saidas.delete(uid), void fichas.set(uid, d)),
    async atualizar(d) {
      pedir('atualizar')
      if (!fichas.has(uid)) throw new ErroDaNuvem('recusado', 'not-found')
      fichas.set(uid, { ...fichas.get(uid)!, ...d })
    },
    async fichas() {
      pedir('fichas')
      if (!fichas.has(uid)) throw recusado()
      return [...fichas].filter(([id]) => id !== uid).map(([id, d]) => ({ ...d, uid: id }))
    },
    ficha: async (outro) => (pedir('ficha'), fichas.has(outro) ? { ...fichas.get(outro)!, uid: outro } : null),
    async conversas(desde) {
      pedir(desde ? 'conversas novas' : 'conversas')
      return [...conversas.values()].filter((g) => g.pessoas.includes(uid) && (!desde || (g.ultimoEm ?? '') >= desde)).map(ver)
    },
    conversa: async (outro) => (pedir('conversa'), da(outro) ? ver(da(outro)!) : null),
    async recados(outro, caderno, { antesDe = Infinity, quantos = 50 } = {}) {
      pedir('recados')
      if (da(outro)?.caderno !== caderno) throw recusado()
      return da(outro)!.recados.filter((r) => r.n < antesDe).slice(-quantos)
    },
    async escrever(outro, texto) {
      pedir('escrever')
      if (!fichas.has(outro) || recusas.has(`${outro} ${uid}`)) throw recusado()
      const g = da(outro) ?? { pessoas: [uid, outro].sort(), caderno: `c${++n}${uid}`, quantos: 0, tirados: 0, velhos: 0, ultimoEm: null, ultimoDe: null, lido: {}, recados: [] }
      const em = relogio.agora()
      conversas.set(parDe(uid, outro), { ...g, quantos: g.quantos + 1, ultimoEm: em, ultimoDe: uid, recados: [...g.recados, { n: g.quantos, de: uid, texto, em }] })
    },
    async ler(outro, ate) {
      pedir('ler')
      da(outro)!.lido = { ...da(outro)!.lido, [uid]: ate }
    },
    async tirar(outro, _caderno, qual) {
      pedir('tirar')
      const g = da(outro)!
      conversas.set(parDe(uid, outro), { ...g, tirados: g.tirados + 1, recados: g.recados.filter((r) => r.n !== qual) })
    },
    async apagarConversa(outro) {
      pedir('apagarConversa')
      const g = da(outro)
      if (g) conversas.set(parDe(uid, outro), { ...g, caderno: `c${++n}${uid}`, quantos: 0, tirados: 0, velhos: 1, ultimoEm: null, ultimoDe: null, lido: {}, recados: [] })
    },
    async limpar(outro) {
      pedir('limpar')
      if (da(outro)?.quantos === 0) conversas.delete(parDe(uid, outro))
      else if (da(outro)) da(outro)!.velhos = 0
    },
    recusados: async () => (pedir('recusados'), [...recusas].filter((x) => x.startsWith(`${uid} `)).map((x) => x.split(' ')[1]!)),
    recusar: async (outro, sim) => (pedir('recusar'), void (sim ? recusas.add(`${uid} ${outro}`) : recusas.delete(`${uid} ${outro}`))),
    meRecusou: async (outro) => (pedir('meRecusou'), recusas.has(`${outro} ${uid}`)),
    saiu: async () => (pedir('saiu'), saidas.has(uid)),
    async deixarDeAparecer() {
      pedir('deixarDeAparecer')
      saidas.add(uid)
      fichas.delete(uid)
      for (const [par, g] of conversas) if (g.pessoas.includes(uid)) conversas.delete(par)
    },
    apagarTudo: async () => undefined
  }
  return nuvem
}

type Aparelho = ColegasDaPagina & { memoria: Map<string, string>; vista: { sim: boolean } }
const abertos: ColegasDaPagina[] = []
/** Outro aparelho da mesma pessoa tem outra memória; recarregar a página mantém a mesma. */
async function abrir(uid: string, memoria = new Map<string, string>(), comNumeros = true): Promise<Aparelho> {
  const vista = { sim: true }
  const c = criarColegas({
    uid,
    nuvem: nuvemDe(uid),
    memoria: { getItem: (k) => memoria.get(k) ?? null, setItem: (k, v) => void memoria.set(k, v) },
    agora: relogio.agora,
    visivel: () => vista.sim,
    esperar: relogio.esperar
  })
  abertos.push(c)
  if (comNumeros) c.api.oferecer(conteudo())
  await c.comecar()
  await assentar()
  return { ...c, memoria, vista }
}
const escrever = async (de: string, para: string, texto: string): Promise<void> => {
  relogio.dormir(1)
  await nuvemDe(de).escrever(para, texto)
}
const doTipo = (nome: string): number => pedidos.filter((p) => p.endsWith(` ${nome}`)).length

beforeEach(() => {
  for (const c of abertos.splice(0)) c.encerrar()
  relogio = relogioFalso()
  fichas = new Map([['ana', ficha('Ana')], ['bruno', ficha('Bruno')], ['carla', ficha('Carla')], ['teo', ficha('Téo')]])
  conversas = new Map()
  recusas = new Set()
  saidas = new Set()
  pedidos = []
  fora = false
})

describe('EX-239: quem não aparece', () => {
  it('não vê ninguém nem gasta leitura', async () => {
    fichas.delete('ana')
    saidas.add('ana')
    const ana = await abrir('ana')
    expect(ana.api.ler()).toMatchObject({ fase: 'fora', lista: null, novos: 0 })
    pedidos = []
    await relogio.avancar(600)
    expect(pedidos).toEqual([])
  })

  it('aparece com o cartão conferido, e passa a ver', async () => {
    fichas.delete('ana')
    saidas.add('ana')
    const ana = await abrir('ana')
    const cartao = { apelido: ' Ana  Lu ', frase: '', comFoto: false, comFoco: false }
    expect(await ana.api.salvarCartao({ ...cartao, apelido: 'A' })).toMatchObject({ ok: false })
    expect(await ana.api.salvarCartao(cartao)).toEqual({ ok: true, valor: null })
    expect(fichas.get('ana')).toMatchObject({ apelido: 'Ana Lu', foco: null, comFoco: false })
    expect(await ana.api.carregar()).toEqual({ ok: true, valor: null })
    expect(ana.api.ler()).toMatchObject({ fase: 'dentro', meu: { apelido: 'Ana Lu' } })
    expect(ana.api.ler().lista!.map((l) => l.perfil!.apelido)).toEqual(['Bruno', 'Carla', 'Téo'])
  })
})

describe('a ficha', () => {
  it('vai para a nuvem quando muda, no máximo a cada 10 minutos', async () => {
    fichas.get('ana')!.bicho = 'onca'
    fichas.get('ana')!.foco = 'PF Agente'
    const ana = await abrir('ana')
    expect(doTipo('atualizar')).toBe(0)
    for (const m of [610, 620, 630]) {
      ana.api.oferecer(conteudo(m))
      await assentar()
    }
    expect(doTipo('atualizar')).toBe(1)
    await relogio.avancar(660)
    expect(doTipo('atualizar')).toBe(2)
    expect(fichas.get('ana')!.numeros).toBe(JSON.stringify(numeros(630)))
  })

  it('não volta se a pessoa deixou de aparecer em outro aparelho', async () => {
    const ana = await abrir('ana')
    await nuvemDe('ana').deixarDeAparecer()
    await relogio.avancar(600)
    ana.api.oferecer(conteudo(999))
    await assentar()
    expect(fichas.has('ana')).toBe(false)
    expect(ana.api.ler().fase).toBe('fora')
  })
})

describe('recado novo', () => {
  it('EX-248: avisa em até 1 minuto, e o número fica até abrir a conversa', async () => {
    const ana = await abrir('ana')
    await escrever('bruno', 'ana', 'Bora estudar?')
    expect(ana.api.ler().aviso).toBeNull()
    await relogio.avancar(60)
    expect(ana.api.ler()).toMatchObject({ novos: 1, aviso: { de: 'bruno', titulo: 'Recado de Bruno', texto: 'Bora estudar?', bicho: 'lobo' } })
    ana.api.avisoMostrado()
    ana.api.fecharAviso()
    await relogio.avancar(120)
    expect(ana.api.ler()).toMatchObject({ novos: 1, aviso: null })
    ana.api.abrir('bruno')
    await assentar()
    expect(ana.api.ler()).toMatchObject({ novos: 0, conversa: { fase: 'pronta', recados: [{ meu: false, texto: 'Bora estudar?' }] } })
  })

  it('EX-245: nenhum para quem escreveu; lido num aparelho, some no outro', async () => {
    const [ana, bruno, tablet] = [await abrir('ana'), await abrir('bruno'), await abrir('bruno')]
    await escrever('ana', 'bruno', 'oi')
    await escrever('carla', 'bruno', 'oi também')
    await relogio.avancar(60)
    expect([ana, bruno, tablet].map((x) => x.api.ler().novos)).toEqual([0, 2, 2])
    bruno.api.abrir('ana')
    await relogio.avancar(60)
    expect([bruno, tablet].map((x) => x.api.ler().novos)).toEqual([1, 1])
  })

  it('EX-249: de três colegas, um aviso só', async () => {
    const ana = await abrir('ana')
    for (const x of ['bruno', 'carla', 'teo']) await escrever(x, 'ana', `de ${x}`)
    await relogio.avancar(60)
    expect(ana.api.ler()).toMatchObject({ novos: 3, aviso: { de: null, titulo: '3 colegas deixaram recados', texto: 'Bruno, Carla e Téo.' } })
  })

  it('outro recado da mesma pessoa troca o texto', async () => {
    const ana = await abrir('ana')
    await escrever('bruno', 'ana', 'um')
    await relogio.avancar(60)
    const { chave } = ana.api.ler().aviso!
    await escrever('bruno', 'ana', 'dois')
    await relogio.avancar(60)
    expect(ana.api.ler().aviso).toMatchObject({ texto: 'dois', titulo: 'Recado de Bruno' })
    expect(ana.api.ler().aviso!.chave).not.toBe(chave)
  })

  it('EX-250: recarregar a página não avisa de novo; o que chegou com ela fechada, sim', async () => {
    const ana = await abrir('ana')
    await escrever('bruno', 'ana', 'um')
    await relogio.avancar(60)
    ana.api.avisoMostrado()
    ana.encerrar()
    const outra = await abrir('ana', ana.memoria)
    expect(outra.api.ler()).toMatchObject({ novos: 1, aviso: null })
    outra.encerrar()
    await escrever('carla', 'ana', 'dois')
    expect((await abrir('ana', ana.memoria)).api.ler()).toMatchObject({ novos: 2, aviso: { de: 'carla' } })
  })

  it('o que ainda não chegou à tela avisa depois de recarregar (cronômetro em tela cheia)', async () => {
    const ana = await abrir('ana')
    await escrever('bruno', 'ana', 'um')
    await relogio.avancar(60)
    ana.encerrar()
    expect((await abrir('ana', ana.memoria)).api.ler().aviso).toMatchObject({ de: 'bruno' })
  })

  it('EX-252: desligado neste aparelho, só o número; religado, não avisa do que passou', async () => {
    const ana = await abrir('ana')
    ana.api.avisarNaTela(false)
    await escrever('bruno', 'ana', 'um')
    await relogio.avancar(60)
    expect(ana.api.ler()).toMatchObject({ novos: 1, aviso: null, avisarNaTela: false })
    ana.api.avisarNaTela(true)
    await relogio.avancar(60)
    expect(ana.api.ler()).toMatchObject({ novos: 1, aviso: null, avisarNaTela: true })
  })

  it('apagado por quem escreveu antes de ser lido: nem aviso nem número preso', async () => {
    const ana = await abrir('ana')
    await escrever('bruno', 'ana', 'ops')
    await nuvemDe('bruno').tirar('ana', '', 0)
    await relogio.avancar(60)
    expect(ana.api.ler()).toMatchObject({ novos: 0, aviso: null })
  })

  it('com a página escondida não confere; ao voltar, confere na hora', async () => {
    const ana = await abrir('ana')
    ana.vista.sim = false
    await escrever('bruno', 'ana', 'um')
    pedidos = []
    await relogio.avancar(600)
    expect(pedidos).toEqual([])
    ana.vista.sim = true
    await ana.voltou()
    expect(ana.api.ler().aviso).toMatchObject({ de: 'bruno' })
  })

  it('parado, gasta uma leitura por minuto', async () => {
    await escrever('bruno', 'ana', 'um')
    const ana = await abrir('ana')
    ana.api.abrir('bruno')
    await assentar()
    ana.api.abrir(null)
    pedidos = []
    await relogio.avancar(600)
    expect(pedidos.filter((p) => p !== 'ana conversas novas')).toEqual([])
    expect(pedidos).toHaveLength(10)
  })

  it('sem internet, nada muda e a próxima tenta de novo', async () => {
    fora = true
    const ana = await abrir('ana')
    expect(ana.api.ler().fase).toBe('sem-resposta')
    expect(await ana.api.carregar()).toEqual({ ok: false, erro: expect.stringContaining('internet') })
    fora = false
    await relogio.avancar(60)
    expect(ana.api.ler().fase).toBe('dentro')
  })
})

describe('a conversa aberta', () => {
  it('recado chega em até 10 segundos, sem aviso e já lido', async () => {
    const ana = await abrir('ana')
    ana.api.abrir('bruno')
    await assentar()
    await escrever('bruno', 'ana', 'oi')
    await relogio.avancar(10)
    expect(ana.api.ler()).toMatchObject({ novos: 0, aviso: null, conversa: { recados: [{ texto: 'oi' }] } })
    await relogio.avancar(60)
    expect(ana.api.ler().aviso).toBeNull()
  })

  it('EX-241: apagada por um, fica vazia para o outro em até 10 segundos', async () => {
    const [ana, bruno] = [await abrir('ana'), await abrir('bruno')]
    await escrever('ana', 'bruno', 'oi')
    for (const [x, outro] of [[ana, 'bruno'], [bruno, 'ana']] as const) x.api.abrir(outro)
    await assentar()
    expect(await bruno.api.apagarConversa()).toEqual({ ok: true, valor: null })
    expect(bruno.api.ler().conversa!.recados).toEqual([])
    await relogio.avancar(10)
    expect(ana.api.ler().conversa).toMatchObject({ fase: 'pronta', recados: [] })
    expect(ana.api.ler().conversas).toBe(0)
  })

  it('EX-242: a limpeza que parou termina quando o outro abre o app', async () => {
    await escrever('ana', 'bruno', 'oi')
    await nuvemDe('bruno').apagarConversa('ana')
    await abrir('ana')
    expect(doTipo('limpar')).toBe(1)
    expect(conversas.size).toBe(0)
  })

  it('EX-243: vazio e longo demais nem saem daqui', async () => {
    const ana = await abrir('ana')
    ana.api.abrir('bruno')
    for (const x of ['', '  ', 'a'.repeat(301)]) expect(await ana.api.enviar(x)).toMatchObject({ ok: false })
    expect(doTipo('escrever')).toBe(0)
  })

  it('EX-244: a tela diz a quem escreveu que a pessoa não recebe', async () => {
    const [ana, bruno] = [await abrir('ana'), await abrir('bruno')]
    expect(await ana.api.recusar('bruno', true)).toEqual({ ok: true, valor: null })
    bruno.api.abrir('ana')
    await assentar()
    expect(bruno.api.ler().conversa!.meRecusou).toBe(true)
    expect(await bruno.api.enviar('oi')).toEqual({ ok: false, erro: 'Esta pessoa não está recebendo os seus recados.' })
    await ana.api.recusar('bruno', false)
    expect(await bruno.api.enviar('oi')).toEqual({ ok: true, valor: null })
    expect(bruno.api.ler().conversa).toMatchObject({ meRecusou: false, recados: [{ meu: true, texto: 'oi' }] })
  })

  it('o que não foi enviado não aparece, e a pessoa fica sabendo', async () => {
    const ana = await abrir('ana')
    ana.api.abrir('bruno')
    await assentar()
    fora = true
    expect(await ana.api.enviar('oi')).toEqual({ ok: false, erro: 'Não consegui enviar. Confira a internet e tente de novo.' })
    expect(ana.api.ler().conversa!.recados).toEqual([])
    fora = false
    fichas.delete('bruno')
    expect(await ana.api.enviar('oi')).toEqual({ ok: false, erro: 'Esta pessoa não aparece mais em Colegas.' })
  })

  it('até 200 por dia; no dia seguinte, volta', async () => {
    const ana = await abrir('ana')
    ana.api.abrir('bruno')
    ana.memoria.set('ana/colegas-enviados', JSON.stringify({ dia: '2026-12-22', quantos: RECADOS_POR_DIA }))
    expect(await ana.api.enviar('oi')).toMatchObject({ ok: false, erro: expect.stringContaining('200') })
    relogio.dormir(86_400)
    expect(await ana.api.enviar('oi')).toMatchObject({ ok: true })
  })

  it('traz os anteriores, e tirar um recado some com ele nos dois', async () => {
    for (let i = 0; i < 60; i++) await escrever('ana', 'bruno', `r${i}`)
    const [ana, bruno] = [await abrir('ana'), await abrir('bruno')]
    ana.api.abrir('bruno')
    bruno.api.abrir('ana')
    await assentar()
    expect(bruno.api.ler().conversa).toMatchObject({ temAnteriores: true })
    await bruno.api.anteriores()
    expect(bruno.api.ler().conversa!.recados).toHaveLength(60)
    expect(bruno.api.ler().conversa!.temAnteriores).toBe(false)
    await escrever('ana', 'bruno', 'mais um')
    await relogio.avancar(10)
    expect(bruno.api.ler().conversa!.recados).toHaveLength(61)
    await ana.api.tirar(59)
    await relogio.avancar(10)
    for (const x of [ana, bruno]) expect(x.api.ler().conversa!.recados.some((r) => r.n === 59)).toBe(false)
  })

  it('trocar de conversa no meio da leitura não mistura as duas', async () => {
    await escrever('bruno', 'ana', 'do Bruno')
    await escrever('carla', 'ana', 'da Carla')
    const ana = await abrir('ana')
    ana.api.abrir('bruno')
    ana.api.abrir('carla')
    await assentar()
    expect(ana.api.ler().conversa).toMatchObject({ outro: 'carla', recados: [{ texto: 'da Carla' }] })
    expect(ana.api.ler().novos).toBe(1)
  })
})

it('deixar de aparecer esvazia tudo; sem resposta, a pessoa fica sabendo', async () => {
  await escrever('bruno', 'ana', 'oi')
  const ana = await abrir('ana')
  await ana.api.carregar()
  expect(ana.api.ler().conversas).toBe(1)
  fora = true
  expect(await ana.api.deixarDeAparecer()).toMatchObject({ ok: false, erro: expect.stringContaining('ainda pode estar aparecendo') })
  expect(ana.api.ler().fase).toBe('dentro')
  fora = false
  expect(await ana.api.deixarDeAparecer()).toEqual({ ok: true, valor: null })
  expect(ana.api.ler()).toMatchObject({ fase: 'fora', lista: null, novos: 0, aviso: null, conversa: null })
})

it('quem foi bloqueado: a conversa fica na lista, sem perfil', async () => {
  await escrever('bruno', 'ana', 'oi')
  fichas.delete('bruno')
  const ana = await abrir('ana')
  await ana.api.carregar()
  expect(ana.api.ler().lista!.find((l) => l.uid === 'bruno')).toMatchObject({ perfil: null, novo: true })
  expect(ana.api.ler().aviso).toMatchObject({ titulo: 'Recado de um colega' })
})

describe('EX-253: quem tem acesso aparece sozinho', () => {
  it('com o apelido do Perfil, o concurso em foco e sem a foto, assim que os números chegam', async () => {
    fichas.delete('ana')
    const ana = await abrir('ana', new Map(), false)
    expect(ana.api.ler()).toMatchObject({ fase: 'carregando', meu: null })
    expect(doTipo('aparecer')).toBe(0)
    ana.api.oferecer(conteudo())
    await assentar()
    expect(ana.api.ler()).toMatchObject({ fase: 'dentro', meu: { apelido: 'Ana', frase: '', comFoto: false, comFoco: true } })
    expect(fichas.get('ana')).toMatchObject({ apelido: 'Ana', foto: null, foco: 'PF Agente' })
    expect(doTipo('aparecer')).toBe(1)
  })

  it('o aviso diz que está aparecendo, uma vez só, também depois de recarregar antes de ele sumir', async () => {
    fichas.delete('ana')
    const ana = await abrir('ana')
    ana.api.oferecer(conteudo())
    await assentar()
    expect(ana.api.ler().aviso).toMatchObject({ de: null, titulo: 'Você aparece para os colegas', texto: 'Como Ana. Em Colegas, no Seu cartão, você muda ou sai.' })
    const outraVez = await abrir('ana', ana.memoria)
    expect(outraVez.api.ler().aviso).toMatchObject({ titulo: 'Você aparece para os colegas' })
    outraVez.api.fecharAviso()
    expect(outraVez.api.ler().aviso).toBeNull()
    const depois = await abrir('ana', ana.memoria)
    expect(depois.api.ler().aviso).toBeNull()
  })

  it('sem internet não cria nada, e tenta de novo depois', async () => {
    fichas.delete('ana')
    fora = true
    const ana = await abrir('ana')
    ana.api.oferecer(conteudo())
    await assentar()
    expect(ana.api.ler().fase).toBe('sem-resposta')
    fora = false
    await relogio.avancar(60)
    expect(ana.api.ler().fase).toBe('dentro')
  })
})

describe('EX-254: quem saiu não volta sozinho', () => {
  it('nem em outro aparelho, e volta quando quiser', async () => {
    const ana = await abrir('ana')
    await ana.api.deixarDeAparecer()
    const outro = await abrir('ana')
    outro.api.oferecer(conteudo())
    await assentar()
    expect(outro.api.ler()).toMatchObject({ fase: 'fora', aviso: null })
    expect(fichas.has('ana')).toBe(false)
    expect(await outro.api.salvarCartao({ apelido: 'Ana', frase: '', comFoto: false, comFoco: true })).toEqual({ ok: true, valor: null })
    expect(saidas.has('ana')).toBe(false)
  })

  it('a ficha apagada em outro aparelho não é recriada por este', async () => {
    const ana = await abrir('ana')
    ana.api.oferecer(conteudo())
    await assentar()
    await nuvemDe('ana').deixarDeAparecer()
    await relogio.avancar(60)
    ana.api.oferecer(conteudo(900))
    await relogio.avancar(660)
    ana.api.oferecer(conteudo(1200))
    await assentar()
    expect(ana.api.ler().fase).toBe('fora')
    expect(fichas.has('ana')).toBe(false)
  })
})

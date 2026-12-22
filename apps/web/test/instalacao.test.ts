// O convite do navegador e a situação da instalação (SPEC 4.17).
import type { EstadoDaInstalacao } from '@pf/servicos/canais'
import { describe, expect, it, vi } from 'vitest'
import { criarInstalacao } from '../src/instalacao'

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36'
const EDGE = `${CHROME} Edg/141.0.0.0`
const OPERA = `${CHROME} OPR/125.0.0.0`
const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:143.0) Gecko/20100101 Firefox/143.0'

/** Uma janela falsa: os eventos são de verdade, e quem manda em `display-mode` é o teste. */
function janelaFalsa({ userAgent = CHROME, modo = 'browser', toques = 0 } = {}) {
  const alvo = new EventTarget()
  const consultas = new Map<string, EventTarget & { matches: boolean }>()
  let atual = modo
  const matchMedia = (consulta: string) => {
    let c = consultas.get(consulta)
    if (!c) {
      c = Object.assign(new EventTarget(), { matches: consulta === `(display-mode: ${atual})` })
      consultas.set(consulta, c)
    }
    return c
  }
  return Object.assign(alvo, {
    navigator: { userAgent, maxTouchPoints: toques },
    matchMedia: matchMedia as unknown as Window['matchMedia'],
    mudarModo(novo: string) {
      atual = novo
      for (const [consulta, c] of consultas) {
        const casa = consulta === `(display-mode: ${atual})`
        if (casa === c.matches) continue
        c.matches = casa
        c.dispatchEvent(new Event('change'))
      }
    }
  })
}

function convite(outcome: 'accepted' | 'dismissed' = 'accepted') {
  return Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn(async () => undefined),
    userChoice: Promise.resolve({ outcome })
  })
}

function montar(opcoes?: Parameters<typeof janelaFalsa>[0]) {
  const janela = janelaFalsa(opcoes)
  const instalacao = criarInstalacao(janela)
  const ouvido: EstadoDaInstalacao[] = []
  instalacao.aoMudar((e) => ouvido.push(e))
  return { janela, instalacao, ouvido }
}

describe('criarInstalacao', () => {
  it('sem convite, diz o navegador', () => {
    const de = (userAgent: string) => montar({ userAgent }).instalacao.ler()
    expect(de(CHROME)).toEqual({ fase: 'sem-oferta', navegador: 'Chrome', plataforma: 'computador' })
    expect(de(EDGE)).toEqual({ fase: 'sem-oferta', navegador: 'Edge', plataforma: 'computador' })
    expect(de(FIREFOX)).toEqual({ fase: 'sem-oferta', navegador: 'outro', plataforma: 'computador' })
    expect(de(OPERA)).toEqual({ fase: 'sem-oferta', navegador: 'outro', plataforma: 'computador' })
  })

  it('no iPhone não há convite; no Android ele chega como no computador', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
    expect(montar({ userAgent: iphone, toques: 5 }).instalacao.ler()).toEqual({ fase: 'sem-oferta', navegador: 'outro', plataforma: 'apple' })
    const { janela, instalacao } = montar({ userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', toques: 5 })
    janela.dispatchEvent(convite())
    expect(instalacao.ler()).toEqual({ fase: 'oferecida', plataforma: 'android' })
  })

  it('o convite chega: oferecida, e o navegador não mostra o aviso dele', () => {
    const { janela, instalacao, ouvido } = montar()
    const e = convite()
    janela.dispatchEvent(e)
    expect(instalacao.ler()).toEqual({ fase: 'oferecida', plataforma: 'computador' })
    expect(e.defaultPrevented).toBe(true)
    expect(ouvido).toEqual([{ fase: 'oferecida', plataforma: 'computador' }])
  })

  it('cancelar: volta a sem-oferta; outro convite oferece de novo', async () => {
    const { janela, instalacao, ouvido } = montar()
    janela.dispatchEvent(convite('dismissed'))
    await expect(instalacao.instalar()).resolves.toBeUndefined()
    expect(instalacao.ler()).toEqual({ fase: 'sem-oferta', navegador: 'Chrome', plataforma: 'computador' })
    janela.dispatchEvent(convite())
    expect(instalacao.ler()).toEqual({ fase: 'oferecida', plataforma: 'computador' })
    expect(ouvido.map((e) => e.fase)).toEqual(['oferecida', 'sem-oferta', 'oferecida'])
  })

  it('aceitar: instalada', async () => {
    const { janela, instalacao, ouvido } = montar()
    janela.dispatchEvent(convite('accepted'))
    await instalacao.instalar()
    janela.dispatchEvent(new Event('appinstalled'))
    expect(instalacao.ler()).toEqual({ fase: 'instalada', plataforma: 'computador' })
    expect(ouvido.map((e) => e.fase)).toEqual(['oferecida', 'instalada'])
  })

  it('instalou pelo menu do navegador: instalada', () => {
    const { janela, instalacao, ouvido } = montar()
    janela.dispatchEvent(convite())
    janela.dispatchEvent(new Event('appinstalled'))
    expect(instalacao.ler()).toEqual({ fase: 'instalada', plataforma: 'computador' })
    expect(ouvido.at(-1)).toEqual({ fase: 'instalada', plataforma: 'computador' })
  })

  it('dois cliques seguidos usam o convite uma vez', async () => {
    const { janela, instalacao } = montar()
    const e = convite()
    janela.dispatchEvent(e)
    const a = instalacao.instalar()
    const b = instalacao.instalar()
    expect(e.prompt).toHaveBeenCalledTimes(1) // e já dentro do clique, antes de qualquer espera
    await expect(Promise.all([a, b])).resolves.toEqual([undefined, undefined])
  })

  it('outro convite chega com a janela aberta: cancelar o primeiro não gasta o novo', async () => {
    const { janela, instalacao } = montar()
    janela.dispatchEvent(convite('dismissed'))
    const primeiro = instalacao.instalar()
    const novo = convite()
    janela.dispatchEvent(novo)
    await primeiro
    expect(instalacao.ler()).toEqual({ fase: 'oferecida', plataforma: 'computador' })
    await instalacao.instalar()
    expect(novo.prompt).toHaveBeenCalledTimes(1)
  })

  it('sem convite, instalar rejeita', async () => {
    await expect(montar().instalacao.instalar()).rejects.toThrow(
      'O navegador não ofereceu a instalação agora. Tente pelo menu do navegador.'
    )
  })

  it('o navegador recusa abrir a janela: rejeita, e o convite não serve mais', async () => {
    const { janela, instalacao } = montar()
    janela.dispatchEvent(Object.assign(convite(), { prompt: vi.fn(async () => Promise.reject(new Error('sem clique'))) }))
    await expect(instalacao.instalar()).rejects.toThrow('sem clique')
    expect(instalacao.ler()).toEqual({ fase: 'sem-oferta', navegador: 'Chrome', plataforma: 'computador' })
  })

  it('na janela instalada: na-janela, mesmo com convite', () => {
    const { janela, instalacao } = montar({ modo: 'standalone' })
    janela.dispatchEvent(convite())
    expect(instalacao.ler()).toEqual({ fase: 'na-janela', plataforma: 'computador' })
  })

  it('a aba vira janela sem recarregar', () => {
    const { janela, ouvido } = montar()
    janela.mudarModo('standalone')
    expect(ouvido).toEqual([{ fase: 'na-janela', plataforma: 'computador' }])
  })

  it('tela cheia na janela instalada continua na-janela', () => {
    const { janela, instalacao } = montar({ modo: 'standalone' })
    janela.mudarModo('fullscreen')
    expect(instalacao.ler()).toEqual({ fase: 'na-janela', plataforma: 'computador' })
  })

  it('voltou para uma aba: deixa de ser na-janela', () => {
    const { janela, instalacao, ouvido } = montar({ modo: 'standalone' })
    janela.mudarModo('browser')
    expect(instalacao.ler()).toEqual({ fase: 'sem-oferta', navegador: 'Chrome', plataforma: 'computador' })
    expect(ouvido).toHaveLength(1)
  })

  it('convite que chega antes de alguém ouvir não se perde', () => {
    const janela = janelaFalsa()
    const instalacao = criarInstalacao(janela)
    janela.dispatchEvent(convite())
    expect(instalacao.ler()).toEqual({ fase: 'oferecida', plataforma: 'computador' })
  })

  it('quem cancelou a escuta não é mais avisado', () => {
    const janela = janelaFalsa()
    const instalacao = criarInstalacao(janela)
    const fn = vi.fn()
    instalacao.aoMudar(fn)()
    janela.dispatchEvent(convite())
    expect(fn).not.toHaveBeenCalled()
  })
})

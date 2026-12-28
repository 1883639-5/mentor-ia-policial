// Subir edital: o que a tela chama (`window.pf.concursoDaPessoa`), com o Worker, o PDF e a IA de mentira.
import { CANAIS, INTERNOS, type Rascunho, type RespostaDaLeitura, type Resposta } from '@pf/servicos/canais'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarConcursoDaPessoa } from '../src/edital/api'
import { CARGOS_GRAVADOS, motorGravado } from '../src/edital/gravado'
import { EDITAL_INVENTADO } from '../src/edital/inventado'
import type { Motor } from '../src/edital/leitor'
import { editalDaPessoa } from './apoio/edital-da-pessoa'

const arquivo = (nome = 'edital.pdf') => new File([new Uint8Array([1, 2, 3])], nome, { type: 'application/pdf' })
let escolhidos: File[]
let paginas: string[]
let feitos: string[]
let guardado: Rascunho | null
let respostas: Record<string, Resposta<unknown>>
let motor: Motor
const gravado = motorGravado(0)

const criar = () =>
  criarConcursoDaPessoa({
    chamar: async (canal, args) => {
      feitos.push(canal)
      if (canal === INTERNOS.rascunhoGravar) guardado = args[0] as Rascunho | null
      if (canal === INTERNOS.rascunhoLer) return { ok: true, valor: guardado }
      return respostas[canal] ?? { ok: true, valor: null }
    },
    agenda: { interromper: () => void feitos.push('interromper'), mudou: () => void feitos.push('agenda segue') },
    antesDeCriar: async () => (feitos.push('conferir a nuvem'), ['meu-2']),
    recarregar: () => void feitos.push('recarregar'),
    motor: async () => motor,
    escolher: async () => escolhidos,
    lerPdf: async () => ({ paginas })
  })
let api: ReturnType<typeof criar>
const valor = (r: RespostaDaLeitura | null): Rascunho => {
  if (!r?.ok) throw new Error(`falhou: ${r?.falha ?? 'cancelada'}`)
  return r.valor
}

beforeEach(() => {
  escolhidos = [arquivo()]
  paginas = EDITAL_INVENTADO
  feitos = []
  guardado = null
  respostas = {}
  motor = { pedir: vi.fn(gravado.pedir) }
  api = criar()
})

describe('leitura', () => {
  it('escolher, ler os cargos e ler o conteúdo: cada passo fica guardado neste aparelho', async () => {
    const r1 = valor(await api.escolherPdf())
    expect(guardado).toEqual(r1)
    const r2 = valor(await api.lerCargos(r1))
    expect(guardado).toEqual(r2)
    const r3 = valor(await api.lerConteudo(r2, 'Perito Criminal'))
    expect(guardado).toEqual(r3)
    expect(r3.edital!.cargo).toBe('Perito Criminal')
    expect(await api.rascunho()).toEqual(r3)
  })
  it('cancelar a escolha não mexe no rascunho', async () => {
    escolhidos = []
    const aoEscolher = vi.fn()
    expect(await api.escolherPdf({ aoEscolher })).toBeNull()
    expect(feitos).toEqual([])
    expect(aoEscolher).not.toHaveBeenCalled()
    escolhidos = [arquivo()]
    await api.escolherPdf({ aoEscolher })
    expect(aoEscolher).toHaveBeenCalledOnce()
  })
  it('o PDF solto na tela entra direto, sem abrir a janela de escolha', async () => {
    escolhidos = []
    expect(valor(await api.escolherPdf({ solto: arquivo('solto.pdf') })).arquivo).toBe('solto.pdf')
  })
  it('uma falha deixa guardado o passo anterior', async () => {
    const r = valor(await api.lerCargos(valor(await api.escolherPdf())))
    motor = { pedir: async () => ({ texto: '{', terminou: false }) }
    expect(await api.lerConteudo(r, 'Perito Criminal')).toEqual({ ok: false, falha: 'incompleta' })
    expect(guardado).toEqual(r)
  })
  it('cancelar solta a leitura e não guarda nada', async () => {
    const r = valor(await api.escolherPdf())
    motor = { pedir: () => new Promise(() => undefined) }
    const lendo = api.lerCargos(r)
    api.cancelar()
    expect(await lendo).toBeNull()
    expect(guardado).toEqual(r)
  })
  it('trocar de cargo depois de ler: com o arquivo na memória, lê de novo; sem ele, pede o arquivo', async () => {
    const r = valor(await api.lerConteudo(valor(await api.lerCargos(valor(await api.escolherPdf()))), 'Perito Criminal'))
    expect(valor(await api.lerConteudo(r, 'Escrivão de Laboratório')).edital!.cargo).toBe('Escrivão de Laboratório')
    const outraVez = criar() // a página foi recarregada
    expect(await outraVez.lerConteudo(r, 'Escrivão de Laboratório')).toEqual({ ok: false, falha: 'sem-arquivo' })
    // com o rascunho, só devolve o arquivo à memória
    expect(await outraVez.escolherPdf({ de: r })).toEqual({ ok: true, valor: r })
    expect(valor(await outraVez.lerConteudo(r, 'Escrivão de Laboratório')).edital!.cargo).toBe('Escrivão de Laboratório')
  })
  it('devolver outro arquivo no lugar é recusado', async () => {
    const r = valor(await api.escolherPdf())
    paginas = ['Um PDF qualquer, que não tem nada a ver com o edital do rascunho guardado aqui.']
    expect(await criar().escolherPdf({ de: r })).toEqual({ ok: false, falha: 'outro-arquivo' })
  })
  it('digitalizado manda os bytes do arquivo', async () => {
    paginas = ['', '', '', '', '']
    valor(await api.lerCargos(valor(await api.escolherPdf())))
    expect(vi.mocked(motor.pedir).mock.calls[0]![0].pdf).toEqual(new Uint8Array([1, 2, 3]))
  })
  it('sem o arquivo na memória, não abre o PDF', () => {
    expect(api.abrirPdf(3)).toBe(false)
  })
})

describe('o worker do PDF', () => {
  let encerrados: number
  const comWorker = (responder: (porta: MessagePort, w: EventTarget) => void) => {
    encerrados = 0
    vi.stubGlobal(
      'Worker',
      class extends EventTarget {
        postMessage(_arquivo: File, [porta]: MessagePort[]) {
          // a biblioteca de PDF fala sozinha pelo canal do worker
          this.dispatchEvent(new MessageEvent('message', { data: { sourceName: 'worker', targetName: 'main', action: 'ready' } }))
          responder(porta!, this)
        }
        terminate() {
          encerrados++
        }
      }
    )
    return criarConcursoDaPessoa({
      chamar: async () => ({ ok: true, valor: null }),
      agenda: { interromper: () => undefined, mudou: () => undefined },
      antesDeCriar: async () => [],
      recarregar: () => undefined,
      motor: async () => motor,
      escolher: async () => escolhidos
    })
  }
  afterEach(() => vi.unstubAllGlobals())

  it('ouve só a resposta dele, e encerra', async () => {
    const r = await comWorker((porta) => porta.postMessage({ paginas: EDITAL_INVENTADO })).escolherPdf()
    expect(valor(r).paginas).toHaveLength(5)
    expect(encerrados).toBe(1)
  })
  it('se a biblioteca não carregou, diz isso, e não que o arquivo é ruim', async () => {
    await expect(comWorker((porta) => porta.postMessage(null)).escolherPdf()).rejects.toThrow('Esta parte do app não carregou')
    await expect(comWorker((_, w) => w.dispatchEvent(new Event('error'))).escolherPdf()).rejects.toThrow('Esta parte do app não carregou')
    expect(encerrados).toBe(1)
  })
  it('cancelar encerra o worker', async () => {
    const a = comWorker(() => undefined)
    const lendo = a.escolherPdf()
    await vi.waitFor(() => expect(escolhidos).toHaveLength(1))
    await new Promise((ok) => setTimeout(ok))
    a.cancelar()
    expect(await lendo).toBeNull()
    expect(encerrados).toBe(1)
  })
})

describe('concurso', () => {
  const e = editalDaPessoa()
  it('criar para a agenda, confere a nuvem, cria fora das vagas dela, troca para ele e recarrega', async () => {
    respostas[INTERNOS.proprioCriar] = { ok: true, valor: { id: 'meu-1' } }
    expect(await api.criar(e)).toEqual({ ok: true, valor: { id: 'meu-1' } })
    expect(feitos).toEqual(['interromper', 'conferir a nuvem', INTERNOS.proprioCriar, CANAIS.perfilTrocar, 'recarregar'])
  })
  it('criado, mas sem conseguir trocar: recarrega assim mesmo, porque ele já existe', async () => {
    respostas[INTERNOS.proprioCriar] = { ok: true, valor: { id: 'meu-1' } }
    respostas[CANAIS.perfilTrocar] = { ok: false, erro: 'falhou' }
    expect((await api.criar(e)).ok).toBe(true)
    expect(feitos.at(-1)).toBe('recarregar')
  })
  it('o que a tela anota do concurso criado, ou limpa do excluído, vem antes de recarregar', async () => {
    respostas[INTERNOS.proprioCriar] = { ok: true, valor: { id: 'meu-1' } }
    await api.criar(e, (id) => void feitos.push(`anotar ${id}`))
    expect(feitos.slice(-2)).toEqual(['anotar meu-1', 'recarregar'])
    await api.excluir(() => void feitos.push('limpar'))
    expect(feitos.slice(-2)).toEqual(['limpar', 'recarregar'])
  })
  it('criar que falha não recarrega, e a agenda segue', async () => {
    respostas[INTERNOS.proprioCriar] = { ok: false, erro: 'As cinco vagas estão ocupadas.' }
    expect(await api.criar(e, (id) => void feitos.push(`anotar ${id}`))).toEqual({ ok: false, erro: 'As cinco vagas estão ocupadas.' })
    expect(feitos).toEqual(['interromper', 'conferir a nuvem', INTERNOS.proprioCriar, 'agenda segue'])
  })
  it('excluir para a agenda e recarrega; corrigir não recarrega', async () => {
    expect(await api.excluir()).toEqual({ ok: true, valor: null })
    expect(feitos).toEqual(['interromper', INTERNOS.proprioExcluir, 'recarregar'])
    feitos = []
    expect(await api.corrigir(e)).toEqual({ ok: true, valor: null })
    expect(feitos).toEqual([INTERNOS.proprioCorrigir])
  })
})

it('os cargos gravados são os do edital inventado', () => {
  for (const c of CARGOS_GRAVADOS.cargos) expect(EDITAL_INVENTADO[c.paginasDoConteudo[0]! - 1]).toContain(c.tituloDoConteudo)
})

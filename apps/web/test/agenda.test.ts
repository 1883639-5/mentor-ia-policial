// SPEC 6.32 — quem conduz o envio, com um Google e um banco em memória.
import { montarEventos, resumoPorDia, situacaoDaAgenda, type BlocoAgenda, type Evento, type EventoNoGoogle, type OpcoesAgenda } from '@pf/core-engine'
import { CANAIS, type AgendaLida, type ConfigAgenda, type EstadoDaAgenda } from '@pf/servicos/canais'
import { beforeEach, describe, expect, it } from 'vitest'
import { ErroDeLogin } from '../src/acesso/nuvem'
import { criarAgenda } from '../src/agenda/agenda'
import { ErroDaAgenda, type Google } from '../src/agenda/google'

const HOJE = '2027-01-04'
const FIM = '2027-04-30'
const OPCOES: OpcoesAgenda = { cor: null, lembrete: 10, arena: true, revisoes: true }
const CHAVE = 'chave-secreta-123'

const bloco = (chave: string, ini: number, dia = HOJE): BlocoAgenda => ({
  chave, dia, horario: { ini, fim: ini + 60 }, feito: false, reforco: false, disciplina: 'Português', topico: `Assunto ${chave}`, partes: [{ nome: 'Teoria', min: 60 }]
})
/** `n` blocos, quatro por dia */
const blocosDe = (n: number): BlocoAgenda[] => Array.from({ length: n }, (_, i) => bloco(`b${i}`, 360 + (i % 4) * 60, `2027-01-${String(4 + Math.floor(i / 4)).padStart(2, '0')}`))

/** O que há no Google da pessoa. Sobrevive a uma página nova. */
let conta: { agendas: Map<string, Map<string, EventoNoGoogle>>; pedidos: string[]; seq: number }
/** O que há no banco: vale para a página nova e para outro aparelho. */
let banco: { config: ConfigAgenda; blocos: BlocoAgenda[]; temHora: boolean }

/** Uma página com o app aberto. */
function pagina() {
  const canais: { canal: string; args: unknown[] }[] = []
  const estados: EstadoDaAgenda[] = []
  const timers = new Set<{ ms: number; fn(): void }>()
  const p = {
    canais, estados, timers, janelas: 0,
    relogio: 0,
    janela: async (): Promise<string> => CHAVE,
    /** roda antes de cada pedido ao Google; lança para falhar */
    antes: (_pedido: string): void | Promise<void> => undefined
  }
  const google = (chave: string, seguir: () => void): Google => {
    const pedir = async <T>(nome: string, fn: () => T): Promise<T> => {
      seguir()
      if (chave !== CHAVE) throw new ErroDaAgenda('vencida')
      conta.pedidos.push(nome)
      await p.antes(nome)
      await Promise.resolve()
      return fn()
    }
    const da = (id: string) => {
      const a = conta.agendas.get(id)
      if (!a) throw new ErroDaAgenda('excluida')
      return a
    }
    const por = (id: string, evento: string, e: Evento) => void da(id).set(evento, { ...structuredClone(e), id: evento, diaDaMarca: e.dia })
    return {
      criarAgenda: (nome) => pedir(`agenda ${nome}`, () => { const id = `cal-${++conta.seq}`; conta.agendas.set(id, new Map()); return id }),
      excluirAgenda: (id) => pedir('excluir', () => void conta.agendas.delete(id)),
      existe: (id) => pedir('existe', () => conta.agendas.has(id)),
      listar: (id) => pedir('listar', () => [...da(id).values()].filter((e) => e.chave !== '')),
      criar: (id, e) => pedir('criar', () => por(id, `e${++conta.seq}`, e)),
      corrigir: (id, evento, e) => pedir('corrigir', () => { if (!da(id).has(evento)) throw new ErroDaAgenda('excluida'); por(id, evento, e) }),
      retirar: (id, evento) => pedir('retirar', () => void da(id).delete(evento))
    }
  }
  const ler = (): AgendaLida => {
    const { config, temHora } = banco
    const r = montarEventos({ hoje: HOJE, fim: FIM, blocos: temHora ? banco.blocos : [], arenas: [], revisoes: [], opcoes: config.opcoes, endereco: 'https://exemplo.test' })
    return structuredClone({ ...r, hoje: HOJE, config, situacao: situacaoDaAgenda({ ligada: config.calendario !== null, temHora, enviado: config.enviado, desejados: r.eventos, hoje: HOJE, fim: FIM }), sigla: 'PF' })
  }
  const a = criarAgenda({
    async chamar(canal, args) {
      canais.push({ canal, args })
      await Promise.resolve()
      if (canal === CANAIS.agendaLer) return { ok: true, valor: ler() }
      const m = structuredClone(args[0]) as Partial<ConfigAgenda>
      const depois = { ...banco.config, ...m }
      if (depois.calendario === null || (depois.calendario !== banco.config.calendario && !m.enviado)) depois.enviado = null
      banco.config = depois
      a.mudou()
      return { ok: true, valor: depois }
    },
    pedirChave: () => {
      p.janelas++
      return p.janela()
    },
    google,
    endereco: 'https://exemplo.test',
    agora: () => p.relogio,
    depois(ms, fn) {
      const t = { ms, fn }
      timers.add(t)
      return () => void timers.delete(t)
    }
  })
  a.api.aoMudar((e) => estados.push(e))
  /** o que os temporizadores fariam */
  const passar = async (): Promise<void> => {
    await quieto()
    for (const t of [...timers]) {
      timers.delete(t)
      t.fn()
    }
    await quieto()
  }
  return Object.assign(p, { ...a, passar, estado: () => a.api.estado()! })
}
const quieto = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0))
}
const contar = (nome: string): number => conta.pedidos.filter((x) => x.split(' ')[0] === nome).length
const mudancas = (): number => contar('criar') + contar('corrigir') + contar('retirar')
const eventosDe = (id = banco.config.calendario!) => [...conta.agendas.get(id)!.values()]
const horas = () => eventosDe().map((e) => `${e.titulo} ${e.dia} ${e.horario!.ini}`).sort()

beforeEach(() => {
  conta = { agendas: new Map(), pedidos: [], seq: 0 }
  banco = { config: { calendario: null, opcoes: OPCOES, enviado: null }, blocos: blocosDe(8), temHora: true }
})
/** ligada e em dia, com os pedidos zerados */
async function ligada() {
  const p = pagina()
  expect(await p.api.ligar(OPCOES)).toEqual({ ok: true, valor: null })
  await p.passar()
  conta.pedidos = []
  return p
}

describe('ligar', () => {
  it('cria a agenda, guarda o identificador antes do primeiro evento e manda tudo', async () => {
    const p = pagina()
    p.antes = (nome) => {
      if (nome === 'criar') expect(banco.config.calendario).toBe('cal-1')
    }
    expect(await p.api.ligar({ ...OPCOES, cor: 3 })).toEqual({ ok: true, valor: null })
    expect(conta.pedidos[0]).toBe('agenda DelogoCon · PF')
    expect(eventosDe()).toHaveLength(8)
    expect(eventosDe().every((e) => e.cor === 3)).toBe(true)
    expect(banco.config.enviado).toMatchObject({ ate: '2027-01-31' })
    await quieto()
    expect(p.estado()).toMatchObject({ situacao: 'em-dia', nome: 'DelogoCon · PF', andamento: null, falha: null })
    expect(p.estados.some((e) => e.andamento?.feitos === 4 && e.andamento.total === 8)).toBe(true)
  })
  it.each([
    ['auth/popup-closed-by-user', 'janela-fechada'],
    ['auth/cancelled-popup-request', 'janela-fechada'],
    ['auth/popup-blocked', 'janela-bloqueada'],
    ['auth/user-mismatch', 'outra-conta'],
    ['auth/user-cancelled', 'permissao'],
    ['auth/network-request-failed', 'sem-internet'],
    ['', 'outra']
  ])('janela com %s: nada é gravado, e a falha é %s', async (codigo, tipo) => {
    const p = pagina()
    p.janela = async () => {
      throw new ErroDeLogin(codigo)
    }
    expect((await p.api.ligar(OPCOES)).ok).toBe(false)
    await quieto()
    expect(p.canais.filter((c) => c.canal === CANAIS.agendaGravar)).toEqual([])
    expect(conta.pedidos).toEqual([])
    expect(p.estado()).toMatchObject({ situacao: 'desligada', falha: { tipo, faltam: null, total: null } })
  })
  it('permissão desmarcada: nada é gravado, e a próxima tentativa abre a janela de novo', async () => {
    const p = pagina()
    p.antes = () => {
      throw new ErroDaAgenda('permissao')
    }
    await p.api.ligar(OPCOES)
    expect(banco.config.calendario).toBeNull()
    expect(p.estado().falha?.tipo).toBe('permissao')
    p.antes = () => undefined
    await p.api.ligar(OPCOES)
    expect(p.janelas).toBe(2)
    expect(p.estado().falha).toBeNull()
  })
  it('a janela é pedida dentro do clique, antes de qualquer espera', () => {
    const p = pagina()
    void p.api.ligar(OPCOES)
    expect(p.janelas).toBe(1)
  })
  it('dois cliques em Ligar criam uma agenda só', async () => {
    const p = pagina()
    await Promise.all([p.api.ligar(OPCOES), p.api.ligar(OPCOES)])
    expect(conta.agendas.size).toBe(1)
  })
  it('ligada já em outro aparelho: usa a mesma agenda', async () => {
    await ligada()
    const outro = pagina()
    await outro.api.ligar(OPCOES)
    await outro.api.atualizar()
    expect(conta.agendas.size).toBe(1)
    expect(mudancas()).toBe(0)
  })
})

describe('atualizar', () => {
  it('EX-153: sem mudança, a segunda não cria, corrige nem retira', async () => {
    const p = await ligada()
    await p.api.atualizar()
    expect(conta.pedidos).toEqual(['existe', 'listar'])
  })
  it('EX-154: trocar dois blocos de lugar corrige dois eventos', async () => {
    const p = await ligada()
    const [a, b] = [banco.blocos[0]!, banco.blocos[2]!]
    ;[a.horario, b.horario] = [b.horario, a.horario]
    await p.api.atualizar()
    expect([contar('criar'), contar('corrigir'), contar('retirar')]).toEqual([0, 2, 0])
    expect(horas()).toContain('Português · Assunto b0 2027-01-04 480')
  })
  it('EX-155: Refazer que tira 3 e cria 2; o evento da própria pessoa não muda', async () => {
    const p = await ligada()
    const daPessoa = { ...eventosDe()[0]!, id: 'meu', chave: '', titulo: 'Dentista' }
    conta.agendas.get('cal-1')!.set('meu', daPessoa)
    banco.blocos = [...banco.blocos.slice(3), bloco('x', 1140), bloco('y', 1200)]
    await p.api.atualizar()
    expect([contar('criar'), contar('corrigir'), contar('retirar')]).toEqual([2, 0, 3])
    expect(conta.agendas.get('cal-1')!.get('meu')).toEqual(daPessoa)
  })
  it('EX-157: queda depois de 34 de 96: a próxima cria os 62 que faltam, sem repetir', async () => {
    banco.blocos = blocosDe(96)
    const p = pagina()
    let criados = 0
    p.antes = (nome) => {
      if (nome === 'criar' && ++criados > 34) throw new ErroDaAgenda('sem-internet')
    }
    expect((await p.api.ligar(OPCOES)).ok).toBe(false)
    await quieto()
    expect(eventosDe()).toHaveLength(34)
    expect(p.estado()).toMatchObject({ situacao: 'mudou', andamento: null, falha: { tipo: 'sem-internet', faltam: 62, total: 96 } })
    expect(banco.config.enviado).toBeNull()

    p.antes = () => undefined
    conta.pedidos = []
    await p.api.atualizar()
    expect([contar('criar'), contar('corrigir'), contar('retirar')]).toEqual([62, 0, 0])
    expect(new Set(horas()).size).toBe(96)
    await quieto()
    expect(p.estado()).toMatchObject({ situacao: 'em-dia', falha: null })
  })
  it('no máximo três pedidos ao mesmo tempo', async () => {
    banco.blocos = blocosDe(20)
    const p = pagina()
    let [agora, maior] = [0, 0]
    p.antes = async (nome) => {
      if (nome !== 'criar') return
      maior = Math.max(maior, ++agora)
      await new Promise((r) => setTimeout(r, 1))
      agora--
    }
    await p.api.ligar(OPCOES)
    expect(maior).toBe(3)
  })
  it('dois cliques ao mesmo tempo: uma listagem e uma janela', async () => {
    const p = await ligada()
    p.relogio = 56 * 60_000
    const antes = p.janelas
    await Promise.all([p.api.atualizar(), p.api.atualizar()])
    expect(contar('listar')).toBe(1)
    expect(p.janelas).toBe(antes + 1)
  })
  it('clique durante o envio automático: um envio só', async () => {
    const p = await ligada()
    banco.blocos.push(bloco('x', 1140))
    p.mudou()
    await quieto()
    for (const t of [...p.timers]) t.fn()
    await p.api.atualizar()
    expect(contar('listar')).toBe(1)
    expect(contar('criar')).toBe(1)
  })
  it('a chave vale 55 minutos: depois, um clique abre a janela', async () => {
    const p = await ligada()
    p.relogio = 54 * 60_000
    await p.api.atualizar()
    expect(p.janelas).toBe(1)
    p.relogio = 56 * 60_000
    await p.api.atualizar()
    expect(p.janelas).toBe(2)
  })
  it('acesso que venceu no meio: sem erro na tela, só desatualizada; o próximo clique abre a janela', async () => {
    const p = await ligada()
    banco.blocos.push(bloco('x', 1140))
    p.antes = () => {
      throw new ErroDaAgenda('vencida')
    }
    expect((await p.api.atualizar()).ok).toBe(false)
    await quieto()
    expect(p.estado()).toMatchObject({ situacao: 'mudou', falha: null })
    p.antes = () => undefined
    await p.api.atualizar()
    expect(p.janelas).toBe(2)
  })
  it('evento apagado entre listar e corrigir: é criado de novo', async () => {
    const p = await ligada()
    banco.blocos[0]!.horario = { ini: 1140, fim: 1200 }
    p.antes = (nome) => {
      if (nome === 'corrigir') conta.agendas.get('cal-1')!.delete([...conta.agendas.get('cal-1')!.values()].find((e) => e.chave === 'b0')!.id)
    }
    expect((await p.api.atualizar()).ok).toBe(true)
    expect(eventosDe()).toHaveLength(8)
    expect(horas()).toContain('Português · Assunto b0 2027-01-04 1140')
  })
  it('sem os horários fixos: retira os de hoje em diante, e não há mais o que retirar', async () => {
    const p = await ligada()
    banco.temHora = false
    p.mudou()
    await p.passar()
    expect(mudancas()).toBe(0)
    expect(p.estado()).toMatchObject({ situacao: 'perdeu-a-hora', aRetirar: true })
    await p.api.atualizar()
    expect(eventosDe()).toEqual([])
    await quieto()
    expect(p.estado()).toMatchObject({ situacao: 'perdeu-a-hora', aRetirar: false })
  })
})

describe('agenda excluída no Google', () => {
  it('200 por um tempo e depois 404: o envio seguinte percebe, e "Criar de novo" manda tudo para a nova', async () => {
    const p = await ligada()
    // logo depois da exclusão, o Google ainda responde como se ela existisse
    expect((await p.api.atualizar()).ok).toBe(true)
    conta.agendas.delete('cal-1')
    const enviado = banco.config.enviado
    expect((await p.api.atualizar()).ok).toBe(false)
    expect(p.estado().falha?.tipo).toBe('excluida')
    expect(banco.config).toMatchObject({ calendario: 'cal-1', enviado })
    expect(await p.api.ligar(OPCOES)).toEqual({ ok: true, valor: null })
    expect(banco.config.calendario).not.toBe('cal-1')
    expect(eventosDe()).toHaveLength(8)
    expect(p.estado().falha).toBeNull()
  })
  it('registros trocados por outra cópia: o que ela diz do envio não vale, e a agenda pede para atualizar', async () => {
    const p = await ligada()
    p.interromper()
    await p.duvidar()
    await quieto()
    p.api.aoMudar(() => undefined)
    await quieto()
    expect(p.estado()).toMatchObject({ situacao: 'mudou', aRetirar: true, enviado: { ate: '2027-01-31' } })
    expect((await p.api.atualizar()).ok).toBe(true)
    expect(p.estado().situacao).toBe('em-dia')
  })
  it('duvidar de uma agenda desligada não grava nada', async () => {
    const p = pagina()
    await p.duvidar()
    expect(p.canais.filter((c) => c.canal === CANAIS.agendaGravar)).toEqual([])
  })
  it('tentando de novo, não parece em dia antes de estar', async () => {
    const p = await ligada()
    conta.agendas.clear()
    await p.api.atualizar()
    p.estados.length = 0
    await p.api.ligar(OPCOES)
    await quieto()
    const cedo = p.estados.slice(0, p.estados.findIndex((e) => e.andamento))
    expect(cedo.filter((e) => e.situacao === 'em-dia' && !e.falha)).toEqual([])
    expect(p.estado()).toMatchObject({ situacao: 'em-dia', falha: null })
  })
  it('excluída no meio do envio: excluida, e o envio não é gravado', async () => {
    const p = await ligada()
    banco.blocos.push(bloco('x', 1140))
    const enviado = banco.config.enviado
    p.antes = (nome) => {
      if (nome === 'criar') conta.agendas.delete('cal-1')
    }
    await p.api.atualizar()
    expect(p.estado().falha?.tipo).toBe('excluida')
    expect(banco.config.enviado).toEqual(enviado)
  })
  it('o envio automático não insiste numa agenda excluída', async () => {
    const p = await ligada()
    conta.agendas.delete('cal-1')
    await p.api.atualizar()
    conta.pedidos = []
    banco.blocos.push(bloco('x', 1140))
    p.mudou()
    await p.passar()
    expect(conta.pedidos).toEqual([])
  })
})

describe('envio automático', () => {
  it('5 s depois da mudança, com a chave válida, sem abrir janela', async () => {
    const p = await ligada()
    banco.blocos.push(bloco('x', 1140))
    p.mudou()
    await quieto()
    expect([...p.timers].map((t) => t.ms)).toEqual([5000])
    await p.passar()
    expect(contar('criar')).toBe(1)
    expect(p.janelas).toBe(1)
  })
  it('gravar o envio avisa que mudou, e não dispara outro', async () => {
    const p = await ligada()
    p.mudou()
    await quieto()
    expect(p.timers.size).toBe(0)
    expect(conta.pedidos).toEqual([])
  })
  it('sem chave válida, só avisa', async () => {
    const p = await ligada()
    p.relogio = 56 * 60_000
    banco.blocos.push(bloco('x', 1140))
    p.mudou()
    await p.passar()
    expect(conta.pedidos).toEqual([])
    expect(p.janelas).toBe(1)
    expect(p.estado().situacao).toBe('mudou')
  })
  it('página nova: sem chave, não envia nada sozinha', async () => {
    await ligada()
    banco.blocos.push(bloco('x', 1140))
    const nova = pagina()
    nova.mudou()
    await nova.passar()
    expect(nova.janelas).toBe(0)
    expect(conta.pedidos).toEqual([])
    expect(nova.estado().situacao).toBe('mudou')
  })
  it('mudança durante o envio: outro envio leva o que faltou', async () => {
    const p = await ligada()
    banco.blocos.push(bloco('x', 1140))
    p.antes = (nome) => {
      if (nome !== 'criar' || banco.blocos.length !== 9) return
      banco.blocos.push(bloco('y', 1200))
      p.mudou()
    }
    await p.api.atualizar()
    expect(eventosDe()).toHaveLength(9)
    await p.passar()
    expect(eventosDe()).toHaveLength(10)
    expect(p.estado().situacao).toBe('em-dia')
  })
  it('mudar a cor grava na hora e segue sozinho', async () => {
    const p = await ligada()
    expect(await p.api.opcoes({ ...OPCOES, cor: 5 })).toEqual({ ok: true, valor: null })
    expect(banco.config.opcoes.cor).toBe(5)
    await p.passar()
    expect(eventosDe().every((e) => e.cor === 5)).toBe(true)
  })
})

describe('sair no meio', () => {
  it('nenhum pedido depois, e o envio não é gravado', async () => {
    banco.blocos = blocosDe(40)
    const p = pagina()
    let n = 0
    p.antes = (nome) => {
      if (nome === 'criar' && ++n === 10) p.interromper()
    }
    expect((await p.api.ligar(OPCOES)).ok).toBe(false)
    await p.passar()
    // os três que já tinham saído terminam; nada novo sai
    expect(contar('criar')).toBeLessThanOrEqual(12)
    expect(banco.config.enviado).toBeNull()
    expect(p.janelas).toBe(1)
  })
  it('trocar de concurso enquanto a agenda nasce: ela não fica para trás nem vai para o outro concurso', async () => {
    const p = pagina()
    p.antes = (nome) => {
      if (nome.startsWith('agenda')) p.interromper()
    }
    expect((await p.api.ligar(OPCOES)).ok).toBe(false)
    expect(banco.config.calendario).toBeNull()
    expect(conta.agendas.size).toBe(0)
  })
  it('esquece a chave: o próximo clique abre a janela', async () => {
    const p = await ligada()
    p.interromper()
    await p.api.atualizar()
    expect(p.janelas).toBe(2)
  })
  it('sair com a janela do Google aberta: a chave que chega depois não é usada', async () => {
    const p = pagina()
    let entregar!: (c: string) => void
    p.janela = () => new Promise((ok) => (entregar = ok))
    const r = p.api.ligar(OPCOES)
    p.interromper()
    entregar(CHAVE)
    expect((await r).ok).toBe(false)
    expect(conta.pedidos).toEqual([])
    banco.config = { ...banco.config, calendario: 'cal-9' }
    p.mudou()
    await p.passar()
    expect(conta.pedidos).toEqual([])
  })
})

describe('desligar', () => {
  it('deixando como está: não abre janela, e os eventos ficam', async () => {
    const p = await ligada()
    p.interromper()
    expect(await p.api.desligar(false)).toEqual({ ok: true, valor: null })
    expect(p.janelas).toBe(1)
    expect(conta.pedidos).toEqual([])
    expect(banco.config).toEqual({ calendario: null, opcoes: OPCOES, enviado: null })
    expect(conta.agendas.get('cal-1')!.size).toBe(8)
  })
  it('excluindo: a agenda some', async () => {
    const p = await ligada()
    expect((await p.api.desligar(true)).ok).toBe(true)
    expect(conta.agendas.size).toBe(0)
    expect(banco.config.calendario).toBeNull()
    await quieto()
    expect(p.estado()).toMatchObject({ situacao: 'desligada', falha: null })
  })
  it('exclusão recusada: continua ligada, com a falha', async () => {
    const p = await ligada()
    p.antes = () => {
      throw new ErroDaAgenda('sem-internet')
    }
    expect((await p.api.desligar(true)).ok).toBe(false)
    expect(banco.config.calendario).toBe('cal-1')
    expect(p.estado().falha).toEqual({ tipo: 'sem-internet', faltam: null, total: null })
  })
  it('no meio de um envio: o envio para, e nada volta a ligar', async () => {
    banco.blocos = blocosDe(40)
    const p = pagina()
    let desligando: Promise<unknown> | undefined
    p.antes = (nome) => {
      if (nome === 'criar') desligando ??= p.api.desligar(false)
    }
    await p.api.ligar(OPCOES)
    await desligando
    await p.passar()
    expect(banco.config).toMatchObject({ calendario: null, enviado: null })
    expect(contar('criar')).toBeLessThanOrEqual(6)
    expect(p.estado()).toMatchObject({ situacao: 'desligada', andamento: null })
  })
})

it('a chave não aparece em nenhum canal nem no estado', async () => {
  const p = await ligada()
  await p.api.opcoes({ ...OPCOES, cor: 2 })
  await p.passar()
  await p.api.desligar(true)
  expect(JSON.stringify([p.canais, p.estados])).not.toContain(CHAVE)
  expect(Object.keys(resumoPorDia([]))).toEqual([])
})

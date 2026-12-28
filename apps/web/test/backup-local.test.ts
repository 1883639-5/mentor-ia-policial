// Backup em arquivo (SPEC 6.35) com sessões e bancos de verdade; só o armazém é de mentira.
import { abrirBancoWasm, carregarSqlite, lerConfig, MIGRACOES, type Config } from '@pf/database/web'
import { CANAIS, INTERNOS, type PerfisVisao, type Resposta } from '@pf/servicos'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { EstadoLocal } from '@pf/core-engine'
import { criarSessao, type Sessao } from '../src/worker/sessao'
import { montarArquivo } from '../src/worker/arquivo-de-backup'
import type { VisaoDoArquivo } from '../src/worker/backup-local'
import { armazemFalso } from './apoio/armazem-falso'
import { editalDaPessoa, rascunhoPronto } from './apoio/edital-da-pessoa'

const V = '1.11.0'
const motor = await carregarSqlite()
let agora: string
let abertas: Sessao[]
beforeEach(() => {
  agora = '2026-12-14T13:00:00.000Z'
  abertas = []
})
afterEach(async () => {
  for (const s of abertas) await s.encerrar().catch(() => undefined)
})

async function valor<T>(r: Promise<Resposta<unknown>>): Promise<T> {
  const lido = await r
  if (!lido.ok) throw new Error(lido.erro)
  return lido.valor as T
}

async function navegador(conta = 'local') {
  const guardado = new Map<string, Uint8Array>()
  const armazem = armazemFalso(guardado)
  const s = criarSessao({ conta, armazem, motor, avisar: () => undefined, agora: () => agora })
  abertas.push(s)
  const iniciar = async () => {
    expect(await s.iniciar()).toEqual({ fase: 'pronto' })
    await s.chamar(CANAIS.configLer, [])
  }
  await iniciar()
  const estado = (id: string) => JSON.parse(new TextDecoder().decode(guardado.get(`${conta}/${id}/nuvem`))) as EstadoLocal
  return {
    s,
    guardado,
    armazem,
    iniciar,
    estado,
    estudar: (disciplinaId = 'portugues', duracaoMin = 40) => valor(s.chamar(CANAIS.tempoRegistrar, [{ disciplinaId, duracaoMin, iniciadaEm: '2026-12-13T14:00:00.000Z' }])),
    trocar: (id: string) => valor(s.chamar(CANAIS.perfilTrocar, [id])),
    config: (c: Partial<Config>) => valor(s.chamar(CANAIS.configSalvar, [c])),
    async criar(cargo: string): Promise<string> {
      await valor(s.chamar(INTERNOS.rascunhoGravar, [rascunhoPronto(cargo)]))
      return (await valor<{ id: string }>(s.chamar(INTERNOS.proprioCriar, [editalDaPessoa(cargo), []]))).id
    },
    perfis: async () => (await valor<PerfisVisao>(s.chamar(CANAIS.perfisLer, []))).disponiveis,
    /** Como se a nuvem tivesse confirmado tudo. */
    async enviado(versao = 7) {
      for (const [id, e] of Object.entries(await s.estados())) await s.enviado(id, versao, e.mudancas)
    },
    ler: async (arquivo: Uint8Array, ocupadas: string[] = []) => (await s.lerBackup(arquivo, V, ocupadas)) as VisaoDoArquivo,
    /** Tudo o que o banco guarda, tabela por tabela. */
    conteudo(id: string): Record<string, unknown[]> {
      const b = abrirBancoWasm(motor, guardado.get(`${conta}/${id}`)!)
      try {
        const tabelas = b.raw.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name").all() as { name: string }[]
        return Object.fromEntries(tabelas.map(({ name }) => [name, b.raw.prepare(`select * from "${name}"`).all()]))
      } finally {
        b.fechar()
      }
    },
    async configDe(id: string): Promise<Config> {
      const b = abrirBancoWasm(motor, guardado.get(`${conta}/${id}`)!)
      try {
        return await lerConfig(b)
      } finally {
        b.fechar()
      }
    }
  }
}
type Navegador = Awaited<ReturnType<typeof navegador>>
const copia = (n: Navegador) => [...n.guardado].map(([c, b]) => [c, [...b]])

/** PF e PRF com estudo, e um concurso da pessoa; a PRF aberta. */
async function comTres(): Promise<Navegador> {
  const n = await navegador()
  await n.config({ nome: 'Ana' })
  await n.estudar()
  await n.criar('Guarda Municipal')
  await n.trocar('meu-1')
  await n.estudar('m1')
  await n.trocar('prf')
  await n.estudar('portugues', 25)
  return n
}

describe('ida e volta', () => {
  it('baixar, mudar tudo e carregar: volta tabela por tabela, e o que havia fica para a cópia guardada', async () => {
    const n = await comTres()
    const { arquivo, feitoEm } = await n.s.montarBackup(V)
    expect(feitoEm).toBe(agora)
    const ids = ['pf-agente', 'prf', 'meu-1']
    const antes = ids.map(n.conteudo)

    await n.config({ nome: 'Outra' })
    for (const id of ids) {
      await n.trocar(id)
      await n.estudar(id === 'meu-1' ? 'm4' : 'portugues', 90)
    }
    await n.enviado()
    agora = '2026-12-20T13:00:00.000Z'

    const visao = await n.ler(arquivo)
    expect(visao).toMatchObject({ recusa: null, outraConta: false, feitoEm, ficam: [] })
    expect(visao.linhas.map((l) => [l.nome, l.destino, l.noBackup.dias, l.noBackup.ate, l.agora?.dias])).toEqual([
      ['PF · Agente', 'pf-agente', 1, '2026-12-13', 1],
      ['PRF · Policial', 'prf', 1, '2026-12-13', 1],
      ['Guarda Municipal', 'meu-1', 1, '2026-12-13', 1]
    ])

    expect(await n.s.trocarPorBackup(arquivo, V, [], ids)).toEqual({ trocados: 3, comCopia: 3 })
    expect(ids.map(n.conteudo)).toEqual(antes)
    for (const id of ids) expect(n.estado(id)).toMatchObject({ base: 7, sujo: true, guardarAnterior: true, enviando: null, alteradoEm: agora })
    await n.iniciar()
    expect((await valor<Config>(n.s.chamar(CANAIS.configLer, []))).nome).toBe('Ana')
  })

  it('depois da troca, o que estava na memória não é gravado por cima', async () => {
    const n = await comTres()
    const { arquivo } = await n.s.montarBackup(V)
    await n.estudar('portugues', 90)
    await n.enviado()
    await n.s.trocarPorBackup(arquivo, V, [], ['prf'])
    const trocado = n.conteudo('prf')
    expect(await n.s.chamar(CANAIS.configSalvar, [{ nome: 'X' }])).toMatchObject({ ok: false })
    await n.s.encerrar()
    expect(n.conteudo('prf')).toEqual(trocado)
  })
})

describe('o que fica de fora', () => {
  it('EX-215: concurso desmarcado ou ausente do arquivo não muda', async () => {
    const n = await comTres()
    const { arquivo } = await n.s.montarBackup(V)
    await n.trocar('pcpr-delegado')
    await n.enviado()
    expect((await n.ler(arquivo)).ficam).toEqual(['PC-PR · Delegado'])
    const antes = [n.guardado.get('local/pf-agente'), n.guardado.get('local/pcpr-delegado')]
    await n.s.trocarPorBackup(arquivo, V, [], ['prf'])
    expect([n.guardado.get('local/pf-agente'), n.guardado.get('local/pcpr-delegado')]).toEqual(antes)
  })

  it('vaga de concurso excluído não entra no arquivo', async () => {
    const n = await comTres()
    await n.trocar('meu-1')
    await valor(n.s.chamar(INTERNOS.proprioExcluir, []))
    expect((await n.ler((await n.s.montarBackup(V)).arquivo)).linhas.map((l) => l.id)).toEqual(['pf-agente', 'prf'])
  })

  it('concurso daqui que não abre: o backup não sai faltando um', async () => {
    const n = await comTres()
    n.guardado.set('local/pf-agente', new TextEncoder().encode('isto não é um banco'))
    await expect(n.s.montarBackup(V)).rejects.toThrow('Não consegui ler os registros de PF · Agente. O backup não foi feito.')
  })
})

describe('em outro lugar', () => {
  it('EX-216 e EX-220: outra conta avisa e deixa; o da pessoa acha o igual ou uma vaga livre', async () => {
    const { arquivo } = await (await comTres()).s.montarBackup(V)
    const n = await navegador('outra')
    await n.criar('Escrivão')
    await n.enviado()
    const visao = await n.ler(arquivo, ['meu-2'])
    expect(visao.outraConta).toBe(true)
    // meu-1 é do Escrivão, e meu-2 tem algo na nuvem que ainda não desceu
    expect(visao.linhas.at(-1)).toMatchObject({ id: 'meu-1', destino: 'meu-3', estaAqui: false })
    expect(await n.s.trocarPorBackup(arquivo, V, ['meu-2'], ['meu-1'])).toEqual({ trocados: 1, comCopia: 0 })
    expect(n.estado('meu-3')).toMatchObject({ base: null, sujo: true, guardarAnterior: false })
    await n.iniciar()
    expect((await n.perfis()).slice(4).map((p) => [p.id, p.cargo, p.diasDeEstudo])).toEqual(expect.arrayContaining([['meu-1', 'Escrivão', 0], ['meu-3', 'Guarda Municipal', 1]]))
  })

  it('a ligação da Google Agenda é a de agora; concurso que chega vem sem ela', async () => {
    const n = await comTres()
    const ligada = (calendario: string) => valor(n.s.chamar(CANAIS.agendaGravar, [{ calendario }]))
    await ligada('antiga')
    const { arquivo } = await n.s.montarBackup(V)
    await ligada('de-agora')
    await n.enviado()
    await n.s.trocarPorBackup(arquivo, V, [], ['prf'])
    expect((await n.configDe('prf')).agenda.calendario).toBe('de-agora')

    const outro = await navegador('outra')
    await outro.enviado()
    await outro.s.trocarPorBackup(arquivo, V, [], ['prf'])
    expect((await outro.configDe('prf')).agenda.calendario).toBeNull()
  })
})

it('EX-217: de uma versão anterior do app: carrega, e o banco é atualizado', async () => {
  const antigo = abrirBancoWasm(motor)
  antigo.raw.exec('create table _migracoes (nome text primary key, aplicada_em text not null)')
  for (const m of MIGRACOES.slice(0, -1)) {
    for (const comando of m.sql.split('--> statement-breakpoint')) if (comando.trim()) antigo.raw.exec(comando)
    antigo.raw.prepare('insert into _migracoes (nome, aplicada_em) values (?, ?)').run(m.nome, agora)
  }
  const banco = await antigo.exportar()
  antigo.fechar()
  const arquivo = await montarArquivo({ versao: '1.9.0', feitoEm: agora, conta: 'x' }, [{ id: 'prf', nome: 'PRF · Policial', identidade: null, resumo: { dias: 0, questoes: 0, ate: null }, banco }])
  const n = await navegador()
  await n.enviado()
  await n.s.trocarPorBackup(arquivo, V, [], ['prf'])
  expect(n.conteudo('prf')._migracoes).toHaveLength(MIGRACOES.length)
  await n.iniciar()
  await n.trocar('prf')
  await n.estudar()
})

describe('nada é trocado', () => {
  it('EX-214: arquivo que não serve', async () => {
    const n = await comTres()
    const { arquivo } = await n.s.montarBackup(V)
    await n.enviado()
    const antes = copia(n)
    arquivo[arquivo.length - 1]! ^= 1
    expect(await n.s.lerBackup(arquivo, V, [])).toEqual({ recusa: 'incompleto' })
    await expect(n.s.trocarPorBackup(arquivo, V, [], ['prf'])).rejects.toThrow('Nada foi trocado')
    expect(copia(n)).toEqual(antes)
  })

  it('EX-218: há mudança que a nuvem não tem', async () => {
    const n = await comTres()
    const { arquivo } = await n.s.montarBackup(V)
    await n.enviado()
    await n.estudar('portugues', 90)
    const antes = copia(n)
    await expect(n.s.trocarPorBackup(arquivo, V, [], ['pf-agente', 'prf'])).rejects.toThrow('Nada foi trocado')
    expect(copia(n)).toEqual(antes)
  })

  it('EX-219: a gravação falha com dois marcados, e o app continua aberto', async () => {
    const n = await comTres()
    const { arquivo } = await n.s.montarBackup(V)
    await n.enviado()
    const antes = copia(n)
    n.armazem.gravar.mockRejectedValueOnce(Object.assign(new Error('cheio'), { name: 'QuotaExceededError' }))
    await expect(n.s.trocarPorBackup(arquivo, V, [], ['pf-agente', 'prf'])).rejects.toThrow('o espaço acabou')
    expect(copia(n)).toEqual(antes)
    await n.estudar()
  })

  it('concurso que não pode ser carregado, ou que não está no arquivo', async () => {
    const n = await comTres()
    const { arquivo } = await n.s.montarBackup(V)
    await n.enviado()
    const antes = copia(n)
    for (const ids of [[], ['pmpr-cadete'], ['prf', 'meu-9']]) await expect(n.s.trocarPorBackup(arquivo, V, [], ids)).rejects.toThrow('Escolha o arquivo de novo')
    expect(copia(n)).toEqual(antes)
  })
})

// A página no backup em arquivo (SPEC 6.35), com Worker, nuvem e seletor de mentira.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { avisoDaTroca, criarBackup, type OpcoesDoBackup } from '../src/backup'

const RESUMO = { dias: 1, questoes: 2, ate: null }
const linha = (id: string, destino: string | null, estaAqui = true) => ({ id, nome: id, destino, motivo: null, estaAqui, agora: RESUMO, noBackup: RESUMO })
const VISAO = { recusa: null, feitoEm: '2026-12-13T00:10:00.000Z', outraConta: false, linhas: [linha('prf', 'prf'), linha('meu-1', 'meu-3', false)], ficam: [] }

function pecas() {
  return {
    montar: vi.fn<OpcoesDoBackup['montar']>(async () => ({ arquivo: new Uint8Array(5), feitoEm: '2026-12-29T01:00:00.000Z' })),
    ler: vi.fn<OpcoesDoBackup['ler']>(async () => VISAO),
    trocar: vi.fn<OpcoesDoBackup['trocar']>(async () => ({ trocados: 2, comCopia: 1 })),
    naoTrocou: vi.fn(),
    nuvem: { soNaNuvem: vi.fn(async () => ['meu-2']), guardadas: vi.fn(() => ({ prf: '2026-12-20T12:00:00.000Z', 'meu-3': 'x' })), guardarTudo: vi.fn(async () => true), reabrirCom: vi.fn() },
    escolher: vi.fn<NonNullable<OpcoesDoBackup['escolher']>>(async () => [new File([new Uint8Array([1, 2])], 'a.delogocon')]),
    entregar: vi.fn<NonNullable<OpcoesDoBackup['entregar']>>(async () => true)
  }
}
let p: ReturnType<typeof pecas>
let b: ReturnType<typeof criarBackup>
beforeEach(() => {
  p = pecas()
  b = criarBackup(p)
})

describe('baixar', () => {
  it('o nome leva o dia daqui, e não o de Londres', async () => {
    expect(await b.baixar()).toEqual({ ok: true, valor: { nome: 'DelogoCon-backup-2026-12-28.delogocon', tamanho: 5, feitoEm: '2026-12-29T01:00:00.000Z' } })
  })
  it('desistir de salvar não conta como backup feito; e a falha chega com a mensagem', async () => {
    p.entregar.mockResolvedValueOnce(false)
    expect(await b.baixar()).toEqual({ ok: true, valor: null })
    p.montar.mockRejectedValueOnce(new Error('não li a PF'))
    expect(await b.baixar()).toEqual({ ok: false, erro: 'não li a PF' })
  })
})

describe('escolher', () => {
  it('abre o seletor dentro do clique, antes de qualquer espera', () => {
    void b.escolher()
    expect(p.escolher).toHaveBeenCalledOnce()
  })
  it('junta a cópia guardada que a troca substitui, só onde há o que trocar', async () => {
    const r = await b.escolher()
    expect(p.ler).toHaveBeenCalledWith(new Uint8Array([1, 2]), ['meu-2'])
    expect(r).toMatchObject({ ok: true, valor: { linhas: [{ guardadaDe: '2026-12-20T12:00:00.000Z' }, { guardadaDe: null }] } })
  })
  it('desistir não faz nada; o que não serve diz por quê, e não dá para carregar', async () => {
    p.escolher.mockResolvedValueOnce([])
    expect(await b.escolher()).toEqual({ ok: true, valor: null })
    p.ler.mockResolvedValueOnce({ recusa: 'incompleto' })
    expect(await b.escolher()).toEqual({ ok: true, valor: { recusa: 'incompleto' } })
    expect(await b.carregar(['prf'])).toEqual({ ok: false, erro: 'Escolha o arquivo de novo.' })
    expect(p.trocar).not.toHaveBeenCalled()
  })
})

describe('carregar', () => {
  it('troca com o arquivo escolhido e abre de novo com o aviso', async () => {
    await b.escolher()
    expect(await b.carregar(['prf', 'meu-1'])).toEqual({ ok: true, valor: null })
    expect(p.trocar).toHaveBeenCalledWith(new Uint8Array([1, 2]), ['meu-2'], ['prf', 'meu-1'])
    expect(p.nuvem.reabrirCom).toHaveBeenCalledWith('Backup de 12/12 carregado em 2 concursos. Para desfazer: Configurações, Conta, Cópia guardada.')
    expect(p.naoTrocou).not.toHaveBeenCalled()
  })
  it('se não trocou, o app continua aberto e dá para tentar de novo', async () => {
    await b.escolher()
    p.trocar.mockRejectedValueOnce(new Error('o espaço acabou'))
    expect(await b.carregar(['prf'])).toEqual({ ok: false, erro: 'o espaço acabou' })
    expect(p.nuvem.reabrirCom).not.toHaveBeenCalled()
    expect(p.naoTrocou).toHaveBeenCalledOnce()
    expect(await b.carregar(['prf'])).toMatchObject({ ok: true })
  })
  it('sem nada a desfazer, o aviso não manda desfazer', () => {
    expect(avisoDaTroca('2026-12-12T12:00:00.000Z', 1, 0)).toBe('Backup de 12/12 carregado em 1 concurso.')
  })
})

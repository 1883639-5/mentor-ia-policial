// Os canais comuns ao Windows e à web (plano da versão web, tarefa 3).
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { lerConfig, listarErros, type Banco } from '@pf/database'
import { CANAIS, CANAIS_DO_APP, CANAIS_DO_WINDOWS, type Onboarding } from '../src/canais'
import { importarTextos } from '../src/flashcards'
import { criarTratadores, responder, salvarFoto } from '../src/tratadores'
import { bancoDeTeste, motorParado } from './apoio'

const AGORA = '2026-12-21T15:00:00.000Z'
const comecoDoUso: Onboarding = { pastaMateriais: '', pastaBackup: '', regua: 0.7, niveis: {}, disponibilidade: [60, 60, 60, 60, 60, 0, 0] }

let b: Banco
beforeEach(async () => {
  b = await bancoDeTeste()
})
afterEach(() => b.fechar())

const criar = (extra: Partial<Parameters<typeof criarTratadores>[0]> = {}) =>
  criarTratadores({ b, motor: motorParado(), medidas: () => [], exigePastaDeBackup: false, agora: () => AGORA, ...extra })

describe('canais', () => {
  it('todo canal tem dono', () => {
    const donos = [...Object.keys(criar()), ...CANAIS_DO_WINDOWS, ...CANAIS_DO_APP]
    expect(new Set(donos).size).toBe(donos.length)
    expect([...donos].sort()).toEqual([...Object.values(CANAIS)].sort())
  })

  it('entrada inválida vira erro em português', async () => {
    const r = await responder(() => criar()[CANAIS.erroRegistrar]!({}))
    expect(r).toEqual({ ok: false, erro: expect.stringContaining('inválida') })
    expect(r).toEqual({ ok: false, erro: expect.not.stringContaining('Invalid') })
  })

  it('entrada válida chega ao banco', async () => {
    const t = criar()
    const r = await responder(() => t[CANAIS.erroRegistrar]!({ disciplinaId: 'portugues', motivo: 'chute', enunciado: 'Crase' }))
    expect(r.ok).toBe(true)
    expect((await listarErros(b, {}, AGORA)).itens).toHaveLength(1)
  })

  it('resposta sem valor vira null, para passar pela ponte', async () => {
    expect(await responder(() => undefined)).toEqual({ ok: true, valor: null })
  })

  it('erro lançado antes da primeira espera também vira resposta', async () => {
    const lanca = (): never => {
      throw new Error('Quebrou.')
    }
    expect(await responder(lanca)).toEqual({ ok: false, erro: 'Quebrou.' })
  })
})

describe('começo do uso', () => {
  it('começo do uso exige pasta de backup só no Windows', async () => {
    const windows = criar({ exigePastaDeBackup: true })
    expect(await responder(() => windows[CANAIS.onboardingConcluir]!(comecoDoUso))).toEqual({ ok: false, erro: 'Escolha a pasta de backup.' })
    expect((await lerConfig(b)).onboardingConcluido).toBe(false)

    const r = await responder(() => criar()[CANAIS.onboardingConcluir]!(comecoDoUso))
    expect(r).toMatchObject({ ok: true, valor: { onboardingConcluido: true, inicioUso: '2026-12-21' } })
  })

  it('o backup do Windows roda com o começo do uso já gravado, antes do motor', async () => {
    const motor = motorParado()
    let visto: unknown
    const t = criar({
      motor,
      depoisDoOnboarding: async () => {
        visto = { concluido: (await lerConfig(b)).onboardingConcluido, mudancas: motor.mudancas }
      }
    })
    await t[CANAIS.onboardingConcluir]!(comecoDoUso)
    expect(visto).toEqual({ concluido: true, mudancas: 0 })
    expect(motor.mudancas).toBe(1)
  })
})

describe('foto do perfil', () => {
  it('foto só aceita JPEG em data URL de até 200 KB', async () => {
    await expect(salvarFoto(b, 'data:image/svg+xml,<svg onload="alert(1)"/>')).rejects.toThrow('imagem')
    await expect(salvarFoto(b, `data:image/jpeg;base64,${'A'.repeat(300_000)}`)).rejects.toThrow('200 KB')
    await expect(salvarFoto(b, 'x'.repeat(300_000))).rejects.toThrow()
    await expect(salvarFoto(b, undefined)).rejects.toThrow()
    expect((await lerConfig(b)).avatar).not.toBe('foto')

    const foto = 'data:image/jpeg;base64,/9j/4AAQ=='
    expect(await salvarFoto(b, foto)).toMatchObject({ avatar: 'foto', fotoAvatar: foto })
  })
})

describe('importação de flashcards', () => {
  it('arquivo que não é CSV nem JSON é recusado, e os outros entram', async () => {
    const texto = 'Crase é fusão, sempre\n'
    const r = await importarTextos(
      b,
      [
        { arquivo: 'anotações.txt', disciplinaId: 'portugues', texto },
        { arquivo: 'crase.CSV', disciplinaId: 'portugues', texto }
      ],
      AGORA
    )
    expect(r[0]).toMatchObject({ arquivo: 'anotações.txt', novos: 0, erros: ['Este arquivo não é CSV nem JSON.'] })
    expect(r[1]).toMatchObject({ arquivo: 'crase.CSV', novos: 1 })
  })

  it('um JSON ruim não impede os outros arquivos', async () => {
    const r = await importarTextos(
      b,
      [
        { arquivo: 'ruim.json', disciplinaId: null, texto: '{ isto não é json' },
        { arquivo: 'crase.csv', disciplinaId: 'portugues', texto: 'pergunta,resposta\nO que é crase?,Fusão de a com a\n' }
      ],
      AGORA
    )
    expect(r).toHaveLength(2)
    expect(r[0]!.arquivo).toBe('ruim.json')
    expect(r[0]!.erros!.length).toBeGreaterThan(0)
    expect(r[1]).toMatchObject({ arquivo: 'crase.csv', disciplinaId: 'portugues', novos: 1 })
  })
})

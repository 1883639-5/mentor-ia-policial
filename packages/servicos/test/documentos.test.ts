// SPEC 4.8 — do banco ao documento pronto para virar PDF, nos dois apps.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { registrarErro, type Banco } from '@pf/database'
import { documentoDoBizu, documentoDoCaderno } from '../src/documentos'
import { PERFIS } from '../src/perfis'
import { bancoDeTeste } from './apoio'

const AGORA = '2026-12-21T15:00:00.000Z'
const PF = PERFIS.find((p) => p.id === 'pf-agente')!

let b: Banco
beforeEach(async () => {
  b = await bancoDeTeste()
})
afterEach(() => b.fechar())

describe('documento do caderno de erros', () => {
  it('leva os erros da matéria, o rodapé e o caminho do arquivo', async () => {
    await registrarErro(b, { disciplinaId: 'portugues', motivo: 'chute', enunciado: 'Crase <antes> de verbo' }, AGORA)
    const d = await documentoDoCaderno(b, PF, 'portugues', null, '/* fontes */', AGORA)
    expect(d.html).toContain('Crase &lt;antes&gt; de verbo')
    expect(d.html).toContain('/* fontes */')
    expect(d.rodape).toContain('DelogoCon · Caderno de erros · Português')
    expect(d.segmentos.slice(1)).toEqual(['Caderno de erros', 'Português.pdf'])
  })

  it('recusa matéria em branco', async () => {
    await expect(documentoDoCaderno(b, PF, '', null, '', AGORA)).rejects.toThrow()
  })
})

describe('documento do Bizu', () => {
  it('recusa assunto que não existe e pedido sem página', async () => {
    await expect(documentoDoBizu(b, PF, 'nao-existe', { paginas: ['x'], folhaNova: false }, '')).rejects.toThrow()
    await expect(documentoDoBizu(b, PF, '', { paginas: [], folhaNova: false }, '')).rejects.toThrow()
  })
})

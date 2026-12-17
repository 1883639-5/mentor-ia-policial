// docs/plano-perfis.md, Etapa 4 — o concurso.json de cada perfil (etapas, datas e observações com fonte).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resumirConcurso, type EditalDoConcurso } from '@pf/core-engine'
import type { Edital, Perfil } from '@pf/database'
import { lerComplemento } from '../src/shared/concurso'

const pasta = join(import.meta.dirname, '../../../data/perfis')
const perfilDe = (id: string) => JSON.parse(readFileSync(join(pasta, id, 'perfil.json'), 'utf8')) as Perfil

describe('concurso.json', () => {
  it('aceita etapas, datas e observações, cada uma com a fonte', () => {
    const c = lerComplemento({
      etapas: [{ nome: 'Prova objetiva', fonte: 'Edital, p. 2' }],
      datas: [{ rotulo: 'Prova', data: '2026-05-10', fonte: 'Edital, p. 4' }],
      observacoes: [{ texto: 'Texto', fonte: 'Edital, p. 7' }]
    })
    expect(c.datas).toHaveLength(1)
  })

  it('aceita o arquivo vazio: tudo é opcional', () => {
    expect(lerComplemento({})).toEqual({})
  })

  it('recusa entrada sem fonte ou com fonte vazia', () => {
    expect(() => lerComplemento({ observacoes: [{ texto: 'Sem fonte' }] })).toThrow()
    expect(() => lerComplemento({ datas: [{ rotulo: 'Prova', data: '2026-05-10', fonte: '  ' }] })).toThrow()
    expect(() => lerComplemento({ etapas: [{ nome: 'Prova objetiva' }] })).toThrow()
  })

  it('recusa data que não existe no calendário', () => {
    expect(() => lerComplemento({ datas: [{ rotulo: 'Prova', data: '2026-02-30', fonte: 'Edital, p. 4' }] })).toThrow()
    expect(() => lerComplemento({ datas: [{ rotulo: 'Prova', data: '10/05/2026', fonte: 'Edital, p. 4' }] })).toThrow()
  })

  it('os arquivos embutidos são válidos', () => {
    for (const id of readdirSync(pasta)) {
      const arquivo = join(pasta, id, 'concurso.json')
      if (existsSync(arquivo)) expect(() => lerComplemento(JSON.parse(readFileSync(arquivo, 'utf8'))), id).not.toThrow()
    }
  })
})

describe('página Concurso com os dados reais', () => {
  it('PF: tudo sai do edital.json e dos dossiês, sem dado a mais', () => {
    const edital = JSON.parse(readFileSync(join(pasta, 'pf-agente/edital.json'), 'utf8')) as Edital
    const r = resumirConcurso({ perfil: perfilDe('pf-agente'), edital: edital as EditalDoConcurso })
    expect(r.titulo).toBe('Agente de Polícia Federal')
    expect(r.banca?.nome).toBe('Cebraspe')
    expect(r.prova).toEqual({ itens: 120, itensPorBloco: 'em 3 blocos', rotulo: 'itens' })
    expect(r.duracao).toEqual({ texto: '4h30', porItem: '2 min e 15 s por item' })
    expect(r.conteudo).toEqual({ materias: 10, topicos: 195 })
    expect(r.blocos.map((b) => b.itens)).toEqual([60, 36, 24])
    expect(r.incidencias[0]?.nome).toBe('Informática')
    expect(r.incidencias[0]?.temas[0]?.fonte).toBe('Dossiê Informática, p. 1')
    expect(r.semIncidencia).toEqual(['Direito Penal e Processual Penal', 'Direito Administrativo', 'Direito Constitucional'])
  })

  it('PRF, PC-PR e PM-PR ainda não têm edital: a página mostra só o perfil', () => {
    for (const id of ['prf', 'pcpr-delegado', 'pmpr-cadete']) {
      const r = resumirConcurso({ perfil: perfilDe(id), edital: null })
      expect(r.temEdital, id).toBe(false)
      expect(r.prova, id).toBeNull()
      expect(r.blocos, id).toEqual([])
    }
  })
})

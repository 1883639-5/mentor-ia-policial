// Os concursos embutidos nos dois apps (SPEC 6.22).
import { describe, expect, it } from 'vitest'
import { complementoEmbutido, EDITAIS, PERFIS, resumoDoConcurso } from '../src/perfis'

describe('concursos embutidos', () => {
  it('estão na ordem do perfil.json, e todo edital é de um deles', () => {
    expect(PERFIS.map((p) => p.ordem)).toEqual([...PERFIS.map((p) => p.ordem)].sort((a, c) => a - c))
    expect(Object.keys(EDITAIS)).toContain('pf-agente')
    expect(PERFIS.map((p) => p.id)).toEqual(expect.arrayContaining(Object.keys(EDITAIS)))
  })

  it('todo complemento embutido é válido, e quem não tem devolve null', () => {
    for (const p of PERFIS) expect(() => complementoEmbutido(p.id)).not.toThrow()
    expect(complementoEmbutido('nao-existe')).toBeNull()
  })

  it('resume o concurso e recusa um que não existe', () => {
    expect(resumoDoConcurso('pf-agente', EDITAIS['pf-agente']!, null, null)).toMatchObject({ dossie: null })
    expect(() => resumoDoConcurso('nao-existe', null, null, null)).toThrow('Perfil aberto não encontrado.')
  })

  it('com dossiê importado, a incidência é a dele', () => {
    const edital = EDITAIS['pf-agente']!
    const id = edital.topicos.find((t) => t.disciplina === 'informatica')!.id
    const r = resumoDoConcurso('pf-agente', edital, null, { formato: 'delogocon-dossie/1', concurso: 'pf-agente', editalVersao: edital.versao, topicos: [{ id, incidencia: 'alta', documento: 'Dossiê Exemplo', tema: 'Tema exemplo' }] })
    expect(r.incidencias.map((i) => i.temas)).toEqual([[{ tema: 'Tema exemplo', topicos: 1, fonte: 'Dossiê Exemplo' }]])
    expect(r.dossie).toEqual({ topicos: 1 })
  })
})

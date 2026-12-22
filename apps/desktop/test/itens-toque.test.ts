import { describe, expect, it } from 'vitest'
import { itensNav } from '../src/renderer/src/componentes/navegacao'
import { itemAceso, itensDaBarra, itensDoMais } from '../src/renderer/src/itens-toque'
import type { Recursos } from '../src/shared/canais'

const web: Recursos = { materiais: false, pastas: false, abrirArquivo: false, atualizacao: false, fechaJanela: false, importarDossie: false, nuvem: true, conta: { nome: 'Bruno Exemplo', email: 'bruno@exemplo.com' }, administracao: false, prefixoLocal: 'uid-1/' }
const nomes = (l: { nome: string }[]) => l.map((i) => i.nome)

describe('navegação do celular e do tablet (SPEC 4.18)', () => {
  it('barra do celular', () => expect(nomes(itensDaBarra('celular'))).toEqual(['Hoje', 'Cronograma', 'Registrar', 'Painéis', 'Mais']))
  it('trilho do tablet', () => expect(nomes(itensDaBarra('tablet'))).toEqual(['Hoje', 'Cronograma', 'Cronômetro', 'Cards', 'Painéis', 'Registrar', 'Mais']))
  it('Mais do celular', () =>
    expect(nomes(itensDoMais('celular', web))).toEqual(['Arena de flashcards', 'Cronômetro', 'Simulados', 'Caderno de erros', 'Histórico', 'Conquistas', 'Bizus', 'Edital', 'Concurso', 'Configurações', 'Seu perfil', 'Atualizações', 'Ajuda']))
  it('no tablet, o que está no trilho sai do Mais', () => {
    expect(nomes(itensDoMais('tablet', web))).not.toContain('Cronômetro')
    expect(nomes(itensDoMais('tablet', web))).not.toContain('Arena de flashcards')
  })
  it('quem administra vê Administração antes de Configurações', () => {
    const l = nomes(itensDoMais('celular', { ...web, administracao: true }))
    expect(l.indexOf('Administração')).toBe(l.indexOf('Configurações') - 1)
  })
  it.each(['celular', 'tablet'] as const)('%s: toda tela do menu do computador tem caminho', (f) => {
    const caminhos = new Set<string>([...itensDaBarra(f), ...itensDoMais(f, web)].map((i) => i.id))
    for (const { id } of itensNav(web)) if (id !== 'bateria') expect(caminhos).toContain(id) // a bateria abre por Registrar
  })
  it.each([
    ['caderno', 'mais'],
    ['avaliacao', 'paineis'],
    ['bateria', 'registrar'],
    ['semana', 'semana']
  ] as const)('%s acende %s', (t, i) => expect(itemAceso(t, 'celular')).toBe(i))
  it('no tablet, o cronômetro e a Arena acendem no trilho', () => {
    expect(itemAceso('foco', 'tablet')).toBe('foco')
    expect(itemAceso('arena', 'tablet')).toBe('arena')
    expect(itemAceso('foco', 'celular')).toBe('mais')
  })
})

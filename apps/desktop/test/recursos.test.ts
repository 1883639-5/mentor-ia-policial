// Versão web, tarefa 7 — as telas leem window.pf.recursos, sem perguntar "é web?".
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Recursos } from '../src/shared/canais'
import type { Perfil } from '@pf/database'
import pf from '../../../data/perfis/pf-agente/perfil.json'
import { artigosDaAjuda, artigosDisponiveis } from '../src/renderer/src/ajuda/artigos'
import { itensNav } from '../src/renderer/src/componentes/navegacao'
import { chaveLocal, etapasDoComeco } from '../src/renderer/src/recursos'
import { DESINSTALAR } from '../src/renderer/src/textos'

const windows: Recursos = { materiais: true, pastas: true, abrirArquivo: true, atualizacao: true, fechaJanela: true, importarDossie: true, nuvem: false, conta: null, administracao: false, prefixoLocal: '' }
const web: Recursos = { materiais: false, pastas: false, abrirArquivo: false, atualizacao: false, fechaJanela: false, importarDossie: false, nuvem: true, extras: true, conta: { nome: 'Bruno Exemplo', email: 'bruno@exemplo.com' }, administracao: false, prefixoLocal: 'uid-1/' }

afterEach(() => vi.unstubAllGlobals())

describe('etapasDoComeco', () => {
  it('sem pastas, são três etapas', () => {
    expect(etapasDoComeco(web)).toEqual(['Concurso', 'Diagnóstico', 'Régua e revisão'])
  })
  it('com pastas, são quatro', () => {
    expect(etapasDoComeco(windows)).toEqual(['Concurso', 'Pastas', 'Diagnóstico', 'Régua e revisão'])
  })
})

describe('chaveLocal', () => {
  it('no Windows a chave fica como está', () => {
    vi.stubGlobal('window', { pf: { recursos: windows } })
    expect(chaveLocal('x')).toBe('x')
  })
  it('na web ganha o prefixo da conta', () => {
    vi.stubGlobal('window', { pf: { recursos: web } })
    expect(chaveLocal('x')).toBe('uid-1/x')
  })
})

describe('artigosDisponiveis', () => {
  const artigos = [
    { id: 'a', grupo: 'Sistema', titulo: 'A', texto: '', veja: ['materiais', 'b'] },
    { id: 'b', grupo: 'Sistema', titulo: 'B', texto: '' },
    { id: 'materiais', grupo: 'Acompanhar', titulo: 'M', texto: '', requer: 'materiais' }
  ] as const
  it('sem o recurso, o artigo some e ninguém aponta para ele', () => {
    const r = artigosDisponiveis([...artigos] as never, web)
    expect(r.map((a) => a.id)).toEqual(['a', 'b'])
    expect(r[0]!.veja).toEqual(['b'])
  })
  it('com o recurso, tudo fica', () => {
    expect(artigosDisponiveis([...artigos] as never, windows)).toHaveLength(3)
  })
})

describe('itensNav', () => {
  const doMateriais = (r: Recursos) => itensNav(r).find((i) => i.id === 'materiais')
  it('sem a pasta de materiais, a lista de Bizus continua no menu, no mesmo atalho', () => {
    expect(doMateriais(web)).toMatchObject({ nome: 'Bizus', atalho: 'Ctrl 6' })
    expect(itensNav(web)).toHaveLength(itensNav(windows).length)
  })
  it('no Windows o item é Materiais', () => {
    expect(doMateriais(windows)).toMatchObject({ nome: 'Materiais', atalho: 'Ctrl 6' })
  })
  it('para o administrador, Administração fica logo antes de Configurações, que continua por último', () => {
    const ids = itensNav({ ...web, administracao: true }).map((i) => i.id)
    expect(ids.slice(-2)).toEqual(['administracao', 'config'])
    expect(itensNav({ ...web, administracao: true }).at(-2)!.nome).toBe('Administração')
    expect(ids).toHaveLength(itensNav(web).length + 1)
  })
  it('sem ser administrador, o menu é o de hoje', () => {
    for (const r of [web, windows]) expect(itensNav(r).map((i) => i.id)).not.toContain('administracao')
  })
})

describe('Ajuda da web', () => {
  const lista = (r: Recursos) => artigosDisponiveis(artigosDaAjuda(pf as Perfil, r), r)
  const texto = (r: Recursos, id: string) => lista(r).find((a) => a.id === id)!.texto
  it('aponta os detalhes do cronograma só onde o botão existe (SPEC 6.41)', () => {
    expect(texto({ ...web, detalhesCronograma: true }, 'cronograma-ou-ciclo')).toContain('**Detalhes do cronograma**')
    expect(texto(web, 'cronograma-ou-ciclo')).not.toContain('Detalhes do cronograma')
  })
  it('não ensina pastas, backup nem Materiais', () => {
    const tudo = lista(web).map((a) => `${a.titulo}\n${a.texto}`).join('\n')
    expect(tudo).not.toMatch(/pasta de (backup|materiais)|pasta escolhida|a pasta\b|\*\*Pastas\*\*|\bMateriais\b|\.docx|Google Drive/)
  })
  it('tem o artigo do celular e do tablet, que o Windows não vê (SPEC 4.18)', () => {
    expect(lista(web).find((a) => a.id === 'celular')?.titulo).toBe('No celular e no tablet')
    expect(lista(windows).map((a) => a.id)).not.toContain('celular')
    const t = texto(web, 'celular')
    for (const trecho of ['**Registrar**', '**Mover para**', '**Usar aqui**', 'Compartilhar', 'Adicionar à Tela de Início', 'Adicionar à tela inicial', 'precisa de internet', 'aparelho onde começou']) expect(t).toContain(trecho)
  })
  it('subir edital tem artigo só onde dá para subir (requer: outroConcurso)', () => {
    const artigo = lista({ ...web, outroConcurso: true }).find((a) => a.id === 'outro-concurso')
    expect(artigo?.titulo).toBe('Outro concurso: subir um edital')
    expect(artigo?.texto).toContain('Gemini, do Google')
    for (const r of [web, windows]) expect(lista(r).map((a) => a.id)).not.toContain('outro-concurso')
  })

  it('as matérias extras têm artigo só na web (requer: extras)', () => {
    expect(lista(web).find((a) => a.id === 'materias-extras')?.titulo).toBe('Matérias extras')
    expect(lista(windows).map((a) => a.id)).not.toContain('materias-extras')
  })
  it('o baralho do Anki tem artigo só na web (requer: baralhoAnki, SPEC 6.36)', () => {
    const artigo = lista({ ...web, baralhoAnki: true }).find((a) => a.id === 'baralho-anki')
    expect(artigo?.titulo).toBe('Trazer o seu baralho do Anki')
    for (const trecho of ['**Exportar**', '**Incluir mídia**', '**Tirar da fila**', '**Suspenso**', '**Errado**', '**Desatualizado**', '**Corrigir**', '**Liberar**', '60 MB']) expect(artigo?.texto).toContain(trecho)
    for (const r of [web, windows]) expect(lista(r).map((a) => a.id)).not.toContain('baralho-anki')
  })

  it('nos artigos da nuvem, quem troca é o aparelho', () => {
    expect(texto(web, 'conta-e-acesso')).not.toMatch(/(outro|um|este|deste|neste|dois|os dois) computador/i)
    expect(texto(web, 'conta-e-acesso')).toContain('aberto em outro aparelho')
    expect(texto(web, 'configuracoes')).toContain('Em outro aparelho')
  })
  it('diz que os dados sobem para a conta, na nuvem', () => {
    expect(texto(web, 'configuracoes')).toContain('sobe sozinho para a sua conta, na nuvem')
    expect(texto(web, 'configuracoes')).not.toContain('Não há cópia de segurança')
  })
  it('numera o primeiro uso sem a etapa das pastas', () => {
    expect(texto(web, 'primeiro-uso').match(/^## .*$/gm)).toEqual(['## 1. Seu nível em cada matéria', '## 2. Tempo disponível por dia', '## 3. Régua'])
    expect(texto(web, 'primeiro-uso')).toContain('pede três coisas')
  })
  it('leva à lista de Bizus e ao PDF pela impressão', () => {
    expect(texto(web, 'atalhos')).toContain('| Ctrl 6 | Bizus |')
    expect(texto(web, 'bizu')).toContain('No menu **Bizus** (Ctrl 6)')
    for (const id of ['bizu', 'caderno-erros']) expect(texto(web, id)).toContain('Salvar como PDF')
  })
  it('no Windows continua com pastas, backup e Materiais', () => {
    expect(texto(windows, 'configuracoes')).toContain('pasta de backup')
    expect(texto(windows, 'atalhos')).toContain('| Ctrl 6 | Materiais |')
    expect(texto(windows, 'primeiro-uso')).toContain('## 4. Régua')
    expect(texto(windows, 'bizu')).toContain('**Materiais › Bizus**')
  })
})

describe('Ajuda do acesso (6.27 e 4.16)', () => {
  const ids = (r: Recursos) => artigosDisponiveis(artigosDaAjuda(pf as Perfil, r), r).map((a) => a.id)
  it('no Windows, nem Conta e acesso nem Administração aparecem', () => {
    expect(ids(windows)).not.toContain('conta-e-acesso')
    expect(ids(windows)).not.toContain('administracao')
  })
  it('na web, Conta e acesso aparece e Administração só para quem administra', () => {
    expect(ids(web)).toContain('conta-e-acesso')
    expect(ids(web)).not.toContain('administracao')
    expect(ids({ ...web, administracao: true })).toContain('administracao')
  })
})

describe('Ajuda de instalar (4.17)', () => {
  const lista = (r: Recursos) => artigosDisponiveis(artigosDaAjuda(pf as Perfil, r), r)
  const artigo = (r: Recursos, id: string) => lista(r).find((a) => a.id === id)
  it('o artigo existe na web e não no Windows', () => {
    expect(artigo(web, 'instalar')).toMatchObject({ titulo: 'Instalar no computador', grupo: 'Sistema' })
    expect(artigo(windows, 'instalar')).toBeUndefined()
    expect(artigo(web, 'conta-e-acesso')!.veja).toContain('instalar')
  })
  it('cita o botão, a espera pelo Salvo e os dois caminhos pelo menu do navegador', () => {
    const texto = artigo(web, 'instalar')!.texto
    for (const trecho of ['**Instalar app**', '**Salvo**', 'Transmitir, salvar e compartilhar', 'Instalar esta página como um app…', 'Mais ferramentas', 'Instale este site como um aplicativo']) expect(texto).toContain(trecho)
  })
  it('ensina a desinstalar pelo Windows, que vale para o Chrome e para o Edge', () => {
    expect(DESINSTALAR).toBe('Para desinstalar, abra as Configurações do Windows, entre em Aplicativos e procure o DelogoCon.')
    expect(artigo(web, 'instalar')!.texto).toContain(DESINSTALAR)
    expect(artigo(web, 'instalar')!.texto).not.toContain('menu no alto da janela')
  })
  it('os atalhos avisam, só na web, que numa aba Ctrl 1 a Ctrl 7 são do navegador', () => {
    expect(artigo(web, 'atalhos')!.texto).toContain('Numa aba, Ctrl 1 a Ctrl 7 trocam de aba do navegador. No app instalado, eles abrem as telas.')
    expect(artigo(windows, 'atalhos')!.texto).not.toContain('Numa aba')
  })
})

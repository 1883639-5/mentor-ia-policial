// SPEC 4.16 — o que a administração decide sem tela: quem aparece em cada lista, o que cada aviso diz e o que é publicado.
import { describe, expect, it } from 'vitest'
import { abrirDossieGuardado, FORMATO_DOSSIE } from '@pf/core-engine'
import { EDITAIS } from '@pf/servicos/perfis'
import { ErroDaNuvem, type Cadastro } from '../src/acesso/nuvem'
import { prepararPublicacao } from '../src/telas/administracao/publicacao'
import { avisoDePublicado, confirmacao, dia, diaComAno, falhaDaNuvem, resumoDeLiberadas, separarPessoas, topicosComIncidencia } from '../src/telas/administracao/textos'

const pessoa = (uid: string, situacao: Cadastro['situacao'], nome: string, pedidoEm = '2026-12-10T12:00:00.000Z'): Cadastro => ({
  apelido: null,
  uid,
  nome,
  email: `${uid}@exemplo.com`,
  situacao,
  pedidoEm,
  decididoEm: situacao === 'pendente' ? null : '2026-12-20T12:00:00.000Z'
})

describe('separarPessoas', () => {
  const lista = [
    pessoa('c', 'pendente', 'Carla', '2026-12-21T10:00:00.000Z'),
    pessoa('z', 'pendente', 'Zeca', '2026-12-19T10:00:00.000Z'),
    pessoa('n', 'liberada', 'Nina'),
    pessoa('a', 'liberada', 'Álvaro'),
    pessoa('eu', 'liberada', 'Ana'),
    pessoa('r', 'bloqueada', 'Rui'),
    pessoa('e', 'bloqueada', 'Elisa')
  ]
  const nomes = (x: Cadastro[]): string[] => x.map((p) => p.nome)

  it('quem aguarda vem do pedido mais antigo para o mais novo; os outros, por nome', () => {
    const r = separarPessoas(lista, 'eu')
    expect(nomes(r.aguardando)).toEqual(['Zeca', 'Carla'])
    expect(nomes(r.liberadas)).toEqual(['Álvaro', 'Nina'])
    expect(nomes(r.bloqueadas)).toEqual(['Elisa', 'Rui'])
  })
  it('quem está usando não aparece: não se libera, bloqueia nem remove', () => {
    const r = separarPessoas(lista, 'eu')
    expect([...r.aguardando, ...r.liberadas, ...r.bloqueadas].map((p) => p.uid)).not.toContain('eu')
  })
})

describe('resumoDeLiberadas', () => {
  it('até 10 não avisa', () => {
    expect(resumoDeLiberadas(3)).toEqual({ texto: '3 de 10 liberadas', aviso: null })
    expect(resumoDeLiberadas(10).aviso).toBeNull()
  })
  it('acima de 10 avisa, sem travar', () => {
    expect(resumoDeLiberadas(11)).toEqual({ texto: '11 de 10 liberadas', aviso: 'Passou das 10 pessoas previstas. Você pode continuar liberando.' })
  })
})

describe('datas', () => {
  it('são as de São Paulo, não as de UTC', () => {
    expect(dia('2026-12-21T02:00:00.000Z')).toBe('20/12')
    expect(diaComAno('2026-12-21T12:00:00.000Z')).toBe('21/12/2026')
  })
})

describe('confirmacao', () => {
  it('Bloquear uma liberada diz que os registros não são apagados e como desfazer', () => {
    expect(confirmacao('bloquear', pessoa('c', 'liberada', 'Carla Modelo'))).toEqual({
      titulo: 'Bloquear Carla Modelo?',
      texto: 'Carla Modelo deixa de usar o app e não consegue pedir de novo. Os registros de estudo ficam guardados. Para desfazer, use Liberar.',
      botao: 'Bloquear'
    })
  })
  it('Bloquear quem aguarda não fala em deixar de usar', () => {
    expect(confirmacao('bloquear', pessoa('b', 'pendente', 'Bruno Amostra')).texto).toBe('Bruno Amostra não vai poder usar o app nem pedir de novo. Para desfazer, use Liberar.')
  })
  it('Remover diz que apaga o cadastro, e não os registros', () => {
    expect(confirmacao('remover', pessoa('d', 'liberada', 'Davi Ensaio'))).toEqual({
      titulo: 'Remover Davi Ensaio?',
      texto: 'Apaga o cadastro de Davi Ensaio, que pode pedir acesso de novo. Os registros de estudo ficam guardados na nuvem e voltam se você liberar a pessoa. Só a própria pessoa pode apagá-los. Para impedir a volta, use Bloquear.',
      botao: 'Remover'
    })
  })
  it('Remover uma bloqueada diz que desfaz o bloqueio', () => {
    expect(confirmacao('remover', pessoa('e', 'bloqueada', 'Elisa Rascunho')).texto).toBe(
      'Apaga o cadastro de Elisa Rascunho e desfaz o bloqueio: a pessoa pode pedir acesso de novo. Os registros de estudo ficam guardados na nuvem e voltam se você liberar a pessoa. Só a própria pessoa pode apagá-los.'
    )
  })
})

describe('falhaDaNuvem', () => {
  const NADA = { tipo: 'erro', texto: 'Não consegui falar com o servidor. Nada foi mudado.' }
  const NAO_SEI = { tipo: 'sem-resposta', texto: 'Não sei se foi salvo. Atualize para conferir.' }

  it('sem rede antes de enviar, nada foi mudado', () => {
    expect(falhaDaNuvem(new ErroDaNuvem('sem-resposta'), true)).toEqual(NADA)
    expect(falhaDaNuvem(new ErroDaNuvem('prazo-esgotado'), true)).toEqual(NADA)
  })
  it('enviado sem resposta: não se sabe', () => {
    expect(falhaDaNuvem(new ErroDaNuvem('sem-resposta'), false)).toEqual(NAO_SEI)
    expect(falhaDaNuvem(new ErroDaNuvem('prazo-esgotado'), false)).toEqual(NAO_SEI)
    expect(falhaDaNuvem(new Error('qualquer'), false)).toEqual(NAO_SEI)
  })
  it('recusado pelo servidor: nada foi mudado, sem culpar a conexão', () => {
    expect(falhaDaNuvem(new ErroDaNuvem('recusado', 'permission-denied'), false)).toEqual({ tipo: 'erro', texto: 'O servidor recusou o pedido. Nada foi mudado.' })
  })
})

describe('avisos do dossiê', () => {
  it('conta os tópicos, no singular e no plural', () => {
    expect(avisoDePublicado(48)).toBe('Dossiê publicado: 48 tópicos com incidência.')
    expect(topicosComIncidencia(1)).toBe('1 tópico com incidência')
  })
})

describe('prepararPublicacao', () => {
  const concurso = { id: 'pf-agente', edital: EDITAIS['pf-agente']! }
  const [primeiro, segundo] = concurso.edital.topicos
  const arquivo = (topicos: object[]): string => JSON.stringify({ formato: FORMATO_DOSSIE, concurso: 'pf-agente', editalVersao: concurso.edital.versao, topicos })
  const doTopico = (id: string, incidencia: string): object => ({ id, incidencia, documento: 'Dossiê Exemplo', pagina: '1', tema: 'Tema exemplo' })

  it('publica o dossiê lido, nunca o texto do arquivo', () => {
    const bruto = `Segue o arquivo:\n\`\`\`json\n${arquivo([doTopico(primeiro!.id, 'Média'), doTopico('topico-que-nao-existe', 'alta')])}\n\`\`\``
    const r = prepararPublicacao(bruto, concurso, null)
    expect(r.conferencia).toMatchObject({ ok: true, topicos: 1, semCorrespondencia: ['topico-que-nao-existe'] })
    expect(JSON.parse(r.arquivo!)).toEqual({
      formato: FORMATO_DOSSIE,
      concurso: 'pf-agente',
      editalVersao: concurso.edital.versao,
      topicos: [{ id: primeiro!.id, incidencia: 'media', documento: 'Dossiê Exemplo', pagina: '1', tema: 'Tema exemplo' }]
    })
  })
  it('compara com o que está publicado', () => {
    const publicado = abrirDossieGuardado(arquivo([doTopico(primeiro!.id, 'alta')]))
    const r = prepararPublicacao(arquivo([doTopico(primeiro!.id, 'baixa'), doTopico(segundo!.id, 'alta')]), concurso, publicado)
    expect(r.conferencia.ok && [r.conferencia.mudancas.novos.length, r.conferencia.mudancas.alterados.length]).toEqual([1, 1])
  })
  it('arquivo recusado não tem o que publicar', () => {
    const r = prepararPublicacao('não é um JSON', concurso, null)
    expect(r.conferencia).toEqual({ ok: false, erros: ['O arquivo não é um JSON válido.'] })
    expect(r.arquivo).toBeNull()
  })
})

// Horários fixos: faixas de estudo e a hora de cada bloco (docs/superpowers/specs/2026-12-23-horarios-fixos-design.md).
import { describe, expect, it } from 'vitest'
import { agoraOuProximo, descontar, encaixar, juntarFaixas, minutoDoDia, separarArena, somaDasFaixas, tamanhosPorFaixa, validarFaixas, type Faixa, type Horario, type Unidade } from '../src/index'

/** 06:00–07:30 e 19:00–21:00 */
const SEG: Faixa[] = [[360, 450], [1140, 1260]]
const LIVRES = separarArena(SEG, 15).livres
const u = (id: string, min: number, mais: Partial<Unidade> = {}): Unidade => ({ id, min, ...mais })
const horas = (unidades: Unidade[], livres: Faixa[]) => Object.fromEntries([...encaixar(unidades, livres)].map(([id, h]) => [id, h && [h.ini, h.fim]]))
const DIA = [u('a', 60), u('b', 30), u('c', 60), u('d', 45)]
const HORAS_DO_DIA = { a: [360, 420], b: [420, 450], c: [1140, 1200], d: [1200, 1245] }

describe('faixas do dia', () => {
  it('EX-130: a soma das faixas é o tempo do dia', () => {
    expect(somaDasFaixas(SEG)).toBe(210)
  })
  it('EX-140: faixas cruzadas ou depois da meia-noite são recusadas; encostadas valem como uma', () => {
    expect(validarFaixas([[1140, 1260], [1230, 1320]])).toBe('20:30–22:00 cruza com 19:00–21:00.')
    expect(validarFaixas([[1230, 1320], [1140, 1260]])).toBe('20:30–22:00 cruza com 19:00–21:00.')
    expect(validarFaixas([[1140, 1260], [1260, 1320]])).toBeNull()
    expect(juntarFaixas([[1140, 1260], [1260, 1320]])).toEqual([[1140, 1320]])
    expect(validarFaixas([[1320, 60]])).toBe('A faixa termina até 24:00. Para passar da meia-noite, ponha o resto no dia seguinte.')
  })
  it('recusa faixa curta, faixas demais e minuto quebrado; aceita dia vazio e fim às 24:00', () => {
    expect(validarFaixas([[360, 385]])).toBe('Cada faixa precisa de pelo menos 30 min.')
    expect(validarFaixas([[0, 30], [60, 90], [120, 150], [180, 210], [240, 270]])).toBe('Cada dia tem no máximo 4 faixas.')
    expect(validarFaixas([[362, 420]])).toBe('Use horários de 5 em 5 minutos.')
    expect(validarFaixas([[1380, 1445]])).toBe('A faixa termina até 24:00. Para passar da meia-noite, ponha o resto no dia seguinte.')
    expect(validarFaixas([])).toBeNull()
    expect(validarFaixas([[1380, 1440]])).toBeNull()
  })
  it('juntarFaixas põe em ordem e não altera a lista recebida', () => {
    const faixas: Faixa[] = [[1140, 1260], [360, 450]]
    expect(juntarFaixas(faixas)).toEqual(SEG)
    expect(faixas).toEqual([[1140, 1260], [360, 450]])
  })
  it('a Arena ocupa o fim da última faixa em que couber', () => {
    expect(separarArena(SEG, 15)).toEqual({ livres: [[360, 450], [1140, 1245]], arena: { ini: 1245, fim: 1260 } })
    expect(separarArena([[360, 450], [1140, 1150]], 15)).toEqual({ livres: [[360, 435], [1140, 1150]], arena: { ini: 435, fim: 450 } })
    expect(separarArena(SEG, 0)).toEqual({ livres: SEG, arena: null })
    expect(separarArena([[360, 370]], 15)).toEqual({ livres: [[360, 370]], arena: null })
  })
  it('descontar tira o que está ocupado e o que já passou', () => {
    expect(descontar(SEG, [{ ini: 360, fim: 420 }], 1160)).toEqual([[1160, 1260]])
    expect(descontar(SEG, [{ ini: 390, fim: 420 }, { ini: 1140, fim: 1200 }])).toEqual([[360, 390], [420, 450], [1200, 1260]])
  })
  it('minutoDoDia conta no fuso de São Paulo', () => {
    expect(minutoDoDia('2026-12-23T22:20:00Z')).toBe(1160)
    expect(minutoDoDia('2026-12-23T03:00:00Z')).toBe(0)
  })
})

describe('blocos nas faixas', () => {
  it('EX-131: cada faixa recebe blocos inteiros e um menor no fim', () => {
    expect(tamanhosPorFaixa(LIVRES, 60)).toEqual([60, 30, 60, 45])
    expect(horas(DIA, LIVRES)).toEqual(HORAS_DO_DIA)
  })
  it('EX-132: blocos de 2h ficam do tamanho das faixas', () => {
    expect(tamanhosPorFaixa(LIVRES, 120)).toEqual([90, 105])
  })
  it('EX-134: cada bloco vai para a primeira faixa com espaço', () => {
    expect(horas([u('a', 60), u('b', 45), u('c', 30)], [[1080, 1125], [1200, 1290]])).toEqual({ a: [1200, 1260], b: [1080, 1125], c: [1260, 1290] })
  })
  it('EX-135: se um ficaria de fora, os maiores entram primeiro', () => {
    expect(horas([u('a', 60), u('b', 90)], [[360, 450], [1140, 1200]])).toEqual({ a: [1140, 1200], b: [360, 450] })
  })
  it('EX-136: o bloco que não cabe fica sem horário, e os outros mantêm a hora', () => {
    expect(horas([...DIA, u('e', 60)], LIVRES)).toEqual({ ...HORAS_DO_DIA, e: null })
  })
  it('EX-143: trocar dois blocos de lugar troca as horas', () => {
    expect(horas([DIA[0]!, DIA[1]!, DIA[3]!, DIA[2]!], LIVRES)).toEqual({ a: [360, 420], b: [420, 450], d: [1140, 1185], c: [1185, 1245] })
  })
  it('EX-145: o tempo do mentor não tira a hora de ninguém', () => {
    expect(horas([u('m', 60, { extra: true }), ...DIA], LIVRES)).toEqual({ ...HORAS_DO_DIA, m: null })
  })
  it('bloco que depende de um do tempo do mentor não perde a hora por ele', () => {
    expect(horas([u('m', 60, { extra: true }), { ...DIA[0]!, depois: ['m'] }, ...DIA.slice(1)], LIVRES)).toEqual({ ...HORAS_DO_DIA, m: null })
  })
  it('EX-146: o reforço que vence no dia termina antes do prazo', () => {
    expect(horas([u('r', 30, { reforco: true, ate: 480 })], LIVRES)).toEqual({ r: [360, 390] })
    expect(horas([u('r', 30, { reforco: true, ate: 380 })], LIVRES)).toEqual({ r: null })
  })
  it('na segunda tentativa, o reforço entra antes dos blocos maiores', () => {
    expect(horas([u('a', 60), u('b', 90), u('r', 30, { reforco: true, ate: 400 })], [[360, 480], [1140, 1200]])).toEqual({ r: [360, 390], b: [390, 480], a: [1140, 1200] })
  })
  it('EX-147: questões não vêm antes da teoria do mesmo assunto', () => {
    expect(horas([u('t', 60), u('q', 30, { depois: ['t'] })], [[360, 405], [1140, 1230]])).toEqual({ t: [1140, 1200], q: [1200, 1230] })
  })
  it('a ordem entre teoria e questões cede só para não deixar bloco de fora', () => {
    expect(horas([u('t', 60), u('q', 30, { depois: ['t'] })], [[360, 405], [1140, 1200]])).toEqual({ t: [1140, 1200], q: [360, 390] })
  })
  it('bloco com `desde` não começa antes dele', () => {
    expect(horas([u('a', 30, { desde: 400 })], LIVRES)).toEqual({ a: [400, 430] })
  })
})

describe('agora e próximo', () => {
  const b = (id: string, horario: Horario | null, feito = false) => ({ id, horario, feito })
  const h = (ini: number, fim: number): Horario => ({ ini, fim })
  const dia = [b('a', h(360, 420)), b('b', h(420, 450), true), b('c', h(1140, 1200)), b('d', h(1200, 1245), true)]

  it('EX-137: às 10:00, o próximo é o das 19:00, em 9h', () => {
    expect(agoraOuProximo(dia, 600)).toEqual({ tipo: 'proximo', bloco: dia[2], faltaMin: 540 })
  })
  it('na hora em ponto o bloco já é o de agora, e no fim deixa de ser', () => {
    expect(agoraOuProximo(dia, 1140)).toEqual({ tipo: 'agora', bloco: dia[2], faltaMin: 60 })
    expect(agoraOuProximo(dia, 1200)).toEqual({ tipo: 'acabou', restam: 2 })
  })
  it('depois da última hora, conta o que falta, com ou sem horário', () => {
    expect(agoraOuProximo(dia, 1290)).toEqual({ tipo: 'acabou', restam: 2 })
    expect(agoraOuProximo([...dia, b('e', null)], 1290)).toEqual({ tipo: 'acabou', restam: 3 })
  })
  it('com tudo feito, não há o que mostrar', () => {
    expect(agoraOuProximo(dia.map((x) => ({ ...x, feito: true })), 600)).toBeNull()
  })
})

describe('6.31 o que só começa depois de uma hora não perde o espaço de antes', () => {
  it('o bloco sem hora mínima usa o intervalo que ficou vago na mesma faixa', () => {
    const horas = encaixar([{ id: 'novo', min: 80, desde: 735 }, { id: 'antigo', min: 55 }], [[595, 815]])
    expect(Object.fromEntries(horas)).toEqual({ novo: { ini: 735, fim: 815 }, antigo: { ini: 595, fim: 650 } })
  })
})

describe('6.31 reforços com prazo no mesmo dia', () => {
  const livres: Faixa[] = [[360, 450], [1140, 1260]]
  const reforco = (id: string, ate?: number): Unidade => ({ id, min: 30, reforco: true, ...(ate === undefined ? {} : { ate }) })

  it('quem vence antes entra antes, e o que não vence hoje cede a vez', () => {
    // na ordem do dia os dois de Português vêm juntos, e o que vence às 07:05 ficaria sem lugar
    const horas = encaixar([reforco('p1', 405), reforco('p2'), reforco('rlm', 425)], livres)
    expect(horas.get('p1')).toEqual({ ini: 360, fim: 390 })
    expect(horas.get('rlm')).toEqual({ ini: 390, fim: 420 })
    expect(horas.get('p2')).toEqual({ ini: 420, fim: 450 })
  })
})

describe('6.31 refazer a tentativa não tira a hora de ninguém', () => {
  const u = (id: string, min: number, desde?: number): Unidade => ({ id, min, ...(desde === undefined ? {} : { desde }) })

  it('um que chegou e não cabe fica de fora, mesmo que sozinho ocupasse menos que os que sairiam', () => {
    const horas = encaixar([u('a', 60), u('b', 45), u('chegou', 120)], [[360, 450], [1140, 1260]])
    expect([horas.get('a'), horas.get('b'), horas.get('chegou')]).toEqual([{ ini: 360, fim: 420 }, { ini: 1140, fim: 1185 }, null])
  })

  it('depois que alguém chega, nenhum outro vai para uma hora que já passou', () => {
    // um de 30 chega às 10:00; reordenando, todos caberiam, mas o das 19:00 iria para as 06:00
    const horas = encaixar([u('manha', 60), u('noite', 90), u('chegou', 30, 600)], [[360, 450], [1140, 1230]])
    expect([horas.get('manha'), horas.get('noite'), horas.get('chegou')]).toEqual([{ ini: 360, fim: 420 }, { ini: 1140, fim: 1230 }, null])
  })

})

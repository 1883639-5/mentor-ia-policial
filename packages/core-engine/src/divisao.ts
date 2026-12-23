// SPEC 6.16 e 6.17 — quanto cada matéria ocupa no planejamento, em passos inteiros
// (meia hora no Ciclo, um bloco no Cronograma).

const EPS = 1e-9
const somar = (v: number[]) => v.reduce((a, x) => a + x, 0)

/** Maior resto. Empate: maior peso, depois a ordem da lista. Todos os pesos 0: partes iguais. */
export function repartir(total: number, pesos: number[]): number[] {
  const soma = somar(pesos)
  const s = soma > 0 ? pesos : pesos.map(() => 1)
  const q = s.map((x) => (total * x) / (soma > 0 ? soma : s.length))
  const partes = q.map((x) => Math.floor(x + EPS))
  const resto = (i: number) => q[i]! - Math.floor(q[i]! + EPS)
  const ordem = q.map((_, i) => i).sort((a, b) => (Math.abs(resto(a) - resto(b)) > EPS ? resto(b) - resto(a) : Math.abs(s[a]! - s[b]!) > EPS ? s[b]! - s[a]! : a - b))
  for (const i of ordem.slice(0, total - somar(partes))) partes[i]!++
  return partes
}

/** Inteiros que somam 100; tudo 0 devolve zeros. */
export function porcentagens(valores: number[]): number[] {
  return somar(valores) > 0 ? repartir(100, valores) : valores.map(() => 0)
}

/** `valores` em passos inteiros; `ajustadas` são as que a pessoa mexeu. */
export type Partes = { valores: Record<string, number>; ajustadas: string[] }
export type ItemDivisao = { id: string; s: number }

/** Divide `total` por s(d) sem deixar ninguém abaixo do `minimo` nem acima do `maximo`: quem passa fica preso no limite. */
export function dividirComLimites(total: number, itens: ItemDivisao[], minimo: number, maximo: number): Record<string, number> {
  const fixos: Record<string, number> = {}
  let livres = itens
  let resto = total
  while (livres.length > 0) {
    const partes = repartir(resto, livres.map((i) => i.s))
    const abaixo = partes.some((n) => n < minimo)
    const limite = abaixo ? minimo : maximo
    const presas = livres.filter((_, i) => (abaixo ? partes[i]! < minimo : partes[i]! > maximo))
    if (presas.length === 0) {
      livres.forEach((item, i) => (fixos[item.id] = partes[i]!))
      break
    }
    for (const item of presas) fixos[item.id] = limite
    livres = livres.filter((i) => !presas.includes(i))
    resto -= limite * presas.length
  }
  return fixos
}

/** Total fixo: `id` fica com `passos` e as outras cedem (desenho, seção 5). Não altera a entrada. */
export function ajustarParte(e: { itens: ItemDivisao[]; partes: Partes; id: string; passos: number; minimo: 0 | 1; maximo?: number }): Partes {
  const { itens, partes, id, minimo } = e
  const valor = (x: string) => partes.valores[x] ?? 0
  const total = somar(itens.map((i) => valor(i.id)))
  const outras = itens.filter((i) => i.id !== id)
  if (outras.length === 0) return { valores: { [id]: total }, ajustadas: [id] }

  // um total que não cabe no máximo (o excesso já ia para a bandeja) deixa o máximo sem efeito
  const maximo = e.maximo !== undefined && total <= e.maximo * itens.length ? e.maximo : Infinity
  const passos = Math.max(minimo, total - maximo * outras.length, Math.min(Math.round(e.passos), maximo, total - minimo * outras.length))

  let ajustadas = partes.ajustadas.filter((x) => outras.some((i) => i.id === x))
  let livres = outras.filter((i) => !ajustadas.includes(i.id))
  let resto = total - passos - somar(ajustadas.map(valor))
  if (livres.length === 0 || resto < minimo * livres.length || resto > maximo * livres.length) {
    ajustadas = []
    livres = outras
    resto = total - passos
  }
  const divididas = dividirComLimites(resto, livres, minimo, maximo)
  const valores = Object.fromEntries(itens.map((i) => [i.id, i.id === id ? passos : (divididas[i.id] ?? valor(i.id))]))
  return { valores, ajustadas: [...ajustadas, id] }
}

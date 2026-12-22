// Este navegador, para a nuvem saber com quem está a vez (SPEC 6.28). O nome é só para a pessoa reconhecer o aparelho.
import type { Aparelho } from './registros'

const CHAVE = 'delogocon/aparelho'

/** A ordem importa: Edge, Opera e Samsung também se dizem Chrome, e o Chrome se diz Safari. No iPhone, cada um tem sua sigla. */
const NAVEGADORES: [RegExp, string][] = [
  [/Edg(A|iOS)?\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/(Firefox|FxiOS)\//, 'Firefox'],
  [/(Chrome|CriOS)\//, 'Chrome'],
  [/Version\/.*Safari\//, 'Safari']
]
const SISTEMAS: [RegExp, string][] = [
  [/Windows/, 'Windows'],
  [/Android/, 'Android'],
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Macintosh/, 'Mac'],
  [/CrOS/, 'Chromebook'],
  [/Linux/, 'Linux']
]

const achar = (lista: [RegExp, string][], userAgent: string) => lista.find(([r]) => r.test(userAgent))?.[1]

/** `undefined` quando não reconheço. Também diz à instalação em qual navegador a página está. */
export const navegadorDe = (userAgent: string): string | undefined => achar(NAVEGADORES, userAgent)

/** O iPad se apresenta como Mac; o que o entrega é a tela de toque. */
const ipad = (userAgent: string, toques: number): boolean => /Macintosh/.test(userAgent) && toques > 1

export type Plataforma = 'computador' | 'android' | 'apple'

/** Para os textos que mudam de aparelho para aparelho (SPEC 4.18). `toques` é o `navigator.maxTouchPoints`. */
export const plataformaDe = (userAgent: string, toques: number): Plataforma =>
  /iPhone|iPad|iPod/.test(userAgent) || ipad(userAgent, toques) ? 'apple' : /Android/.test(userAgent) ? 'android' : 'computador'

function nomeDe(userAgent: string, toques: number): string {
  const [navegador, sistema] = [navegadorDe(userAgent), ipad(userAgent, toques) ? 'iPad' : achar(SISTEMAS, userAgent)]
  return navegador && sistema ? `${navegador} no ${sistema}` : 'Outro navegador'
}

/** O identificador fica guardado; sem localStorage, vale só para esta página. */
export function esteAparelho(memoria: Pick<Storage, 'getItem' | 'setItem'>, userAgent: string, toques = 0): Aparelho {
  const nome = nomeDe(userAgent, toques)
  try {
    const guardado = memoria.getItem(CHAVE)
    if (guardado) return { id: guardado, nome }
  } catch {
    // sem localStorage: segue com um novo
  }
  const id = crypto.randomUUID()
  try {
    memoria.setItem(CHAVE, id)
  } catch {
    // idem
  }
  return { id, nome }
}

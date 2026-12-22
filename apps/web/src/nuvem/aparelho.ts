// Este navegador, para a nuvem saber com quem está a vez (SPEC 6.28). O nome é só para a pessoa reconhecer o computador.
import type { Aparelho } from './registros'

const CHAVE = 'delogocon/aparelho'

/** A ordem importa: Edge e Opera também se dizem Chrome, e o Chrome se diz Safari. */
const NAVEGADORES: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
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

function nomeDe(userAgent: string): string {
  const [navegador, sistema] = [navegadorDe(userAgent), achar(SISTEMAS, userAgent)]
  return navegador && sistema ? `${navegador} no ${sistema}` : 'Outro navegador'
}

/** O identificador fica guardado; sem localStorage, vale só para esta página. */
export function esteAparelho(memoria: Pick<Storage, 'getItem' | 'setItem'>, userAgent: string): Aparelho {
  const nome = nomeDe(userAgent)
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

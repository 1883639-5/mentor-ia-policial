// O que impede um pacote de ir ao ar (SPEC 6.26, 6.27 e 11). Usado pela fumaça e por `pnpm publicar:web`.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/** As três primeiras são do emulador; a última é a política de conteúdo que ficou por preencher. */
const MARCAS = ['demo-delogocon', '127.0.0.1:9099', 'Entrar como', '%POLITICA%']
const INCIDENCIA = /incidenciaFonte["']?:\s*["'`]/

/**
 * Vazio quando o pacote pode ir ao ar.
 * @param {string} pasta
 * @returns {string[]}
 */
export function problemasDoPacote(pasta) {
  const arquivos = existsSync(pasta)
    ? readdirSync(pasta, { recursive: true, withFileTypes: true })
        .filter((a) => a.isFile())
        .map((a) => relative(pasta, join(a.parentPath, a.name)).replaceAll('\\', '/'))
    : []
  const problemas = []
  if (!arquivos.includes('index.html')) problemas.push('falta index.html')
  if (!arquivos.some((a) => a.endsWith('.js'))) problemas.push('não há nenhum arquivo .js')
  for (const arquivo of arquivos) {
    const conteudo = readFileSync(join(pasta, arquivo))
    for (const marca of MARCAS) if (conteudo.includes(marca)) problemas.push(`"${marca}" em ${arquivo}`)
    if (arquivo.endsWith('.js') && INCIDENCIA.test(conteudo.toString('utf8'))) problemas.push(`incidência embutida em ${arquivo}`)
  }
  return problemas
}

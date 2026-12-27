// O que impede um pacote de ir ao ar (SPEC 6.26, 6.27 e 11). Usado pela fumaça e por `pnpm publicar:web`.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/** As quatro primeiras são do emulador; a última é a política de conteúdo que ficou por preencher. */
const MARCAS = ['demo-delogocon', '127.0.0.1:9099', 'Entrar como', 'ESTADO INVENTADO', '%POLITICA%']
const INCIDENCIA = /incidenciaFonte["']?:\s*["'`]/

/** Sem manifesto e ícones, o navegador deixa de oferecer a instalação (SPEC 4.17). */
function problemasDoManifesto(pasta, arquivos) {
  if (!arquivos.includes('manifest.webmanifest')) return ['falta manifest.webmanifest']
  let icones
  try {
    icones = JSON.parse(readFileSync(join(pasta, 'manifest.webmanifest'), 'utf8')).icons ?? []
  } catch {
    return ['manifest.webmanifest não é um JSON válido']
  }
  if (!icones.length) return ['manifest.webmanifest não traz ícones']
  // o do iPhone não está no manifesto: quem o aponta é a página
  return [...icones.map((i) => i.src.replace(/^\//, '')), 'icones/icone-180.png'].filter((i) => !arquivos.includes(i)).map((i) => `falta ${i}`)
}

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
  problemas.push(...problemasDoManifesto(pasta, arquivos))
  for (const arquivo of arquivos) {
    const conteudo = readFileSync(join(pasta, arquivo))
    for (const marca of MARCAS) if (conteudo.includes(marca)) problemas.push(`"${marca}" em ${arquivo}`)
    if (arquivo.endsWith('.js') && INCIDENCIA.test(conteudo.toString('utf8'))) problemas.push(`incidência embutida em ${arquivo}`)
  }
  return problemas
}

/**
 * O que impede publicar a lista de versões da web (null quando nada).
 * @param {{ versao: string, data: string | null }[]} novidades a do topo primeiro
 */
export function problemaDasVersoes(novidades) {
  const [topo] = novidades
  return topo && !topo.data ? `ponha a data de hoje na versão ${topo.versao} em apps/web/novidades.json e faça o commit.` : null
}

/**
 * No endereço publicado: o manifesto é o desta versão e não fica guardado, e o ícone chega como imagem.
 * @param {(caminho: string) => Promise<Response>} pedir
 * @param {string} manifesto o texto do manifesto do pacote
 */
export async function problemaDaInstalacao(pedir, manifesto) {
  const publicado = await pedir('/manifest.webmanifest')
  const guardado = /max-age=[1-9]/.test(publicado.headers.get('cache-control') ?? '')
  const icone = await pedir('/icones/icone-192.png')
  const bom = publicado.ok && !guardado && (await publicado.text()) === manifesto && icone.headers.get('content-type') === 'image/png'
  return bom ? null : 'não entrega o que o navegador precisa para instalar'
}

// A parte `edital` das duas fumaças (SPEC 6.34): o PDF de teste e os passos que o computador e o toque têm em comum.
// A leitura é a gravada (`src/edital/gravado.ts`): o Firebase não tem emulador para a IA, e a fumaça não gasta cota.
import { COTA_ESGOTADA, EDITAL_INVENTADO, SEMPRE_CORTADA } from '../src/edital/inventado.ts'
import { afirmar, esperarApp, pf } from './apoio-fumaca.mjs'

const noPdf = (t) =>
  [...t].map((c) => ('()\\'.includes(c) ? `\\${c}` : c.charCodeAt(0) > 126 ? `\\${c.charCodeAt(0).toString(8).padStart(3, '0')}` : c)).join('')

/** Um PDF mínimo com uma folha por texto. Página vazia sai sem texto nenhum, como a digitalizada. */
function montarPdf(paginas) {
  const folha = (texto, i) => {
    const linhas = texto.split('\n').map((l) => `(${noPdf(l)}) Tj T*`)
    const desenho = texto ? `BT /F1 9 Tf 12 TL 30 760 Td ${linhas.join(' ')} ET` : ''
    return [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 900 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
      `<< /Length ${desenho.length} >>\nstream\n${desenho}\nendstream`
    ]
  }
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    ...paginas.flatMap(folha)
  ]
  let s = '%PDF-1.4\n'
  const onde = objetos.map((x, i) => {
    const aqui = s.length
    s += `${i + 1} 0 obj\n${x}\nendobj\n`
    return aqui
  })
  const tabela = s.length
  s += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${onde.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
  s += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${tabela}\n%%EOF`
  return Buffer.from(s, 'latin1')
}

const comMarca = (marca) => EDITAL_INVENTADO.map((t, i) => (i ? t : `${t}\n${marca}`))
const pdf = (nome, paginas) => ({ name: `${nome}.pdf`, mimeType: 'application/pdf', buffer: montarPdf(paginas) })
export const PDFS = {
  /** A leitura gravada traz "Cadeia de custódia", que este não tem, e não traz "Coleta de vestígios", que sobra (EX-192 e EX-193). */
  comDuvida: pdf('edital-inventado', EDITAL_INVENTADO.map((t) => t.replace('Cadeia de custódia', 'Coleta de vestígios'))),
  digitalizado: pdf('edital-digitalizado', EDITAL_INVENTADO.map(() => '')),
  semCota: pdf('edital-sem-cota', comMarca(COTA_ESGOTADA)),
  cortado: pdf('edital-cortado', comMarca(SEMPRE_CORTADA))
}
export const CARGO = 'Perito Criminal'
export const CARGO_CORRIGIDO = 'Perito Oficial'

/** Os cartões da página inicial, na ordem, como a pessoa os lê. */
export async function cartoes(page) {
  await page.getByRole('heading', { name: 'Qual concurso você vai prestar?' }).waitFor({ timeout: 30_000 })
  return (await page.locator('label:has(input[name="concurso"])').allInnerTexts()).map((t) => t.replace('✓', '').replace(/\s+/g, ' ').trim())
}

export const registrosDe = async (page) => (await pf(page, 'historicoListar', { de: '2020-01-01', ate: '2100-01-01' })).itens
/** O que o concurso do app aberto não pode perder: matérias, pesos, assuntos e registros (EX-200). */
export const retrato = async (page) => JSON.stringify([await pf(page, 'editalLer'), await pf(page, 'editalProgresso'), await registrosDe(page)])

/** `tocar`: 'click' no computador, 'tap' no toque. */
export function passosDoEdital(page, tocar) {
  const botao = (nome, onde = page) => onde.getByRole('button', { name: nome, exact: typeof nome === 'string' })
  const apertar = (nome, onde) => botao(nome, onde)[tocar]({ timeout: 10_000 })
  const titulo = (nome) => page.getByRole('heading', { name: nome, exact: true }).waitFor({ timeout: 10_000 })
  const escolherPdf = async (arquivo, nome = 'Escolher o PDF') => {
    const [janela] = await Promise.all([page.waitForEvent('filechooser'), apertar(nome)])
    await janela.setFiles(arquivo)
  }
  return {
    botao,
    apertar,
    titulo,
    escolherPdf,
    /** Do seletor do alto até a escolha do PDF, com a idade confirmada. */
    async abrir() {
      await page.getByRole('button', { name: /Trocar de perfil/ })[tocar]()
      await apertar(/Outro concurso/, page.getByRole('dialog', { name: 'Trocar de perfil' }))
      await titulo('Subir edital')
      const adulto = page.getByRole('checkbox')
      if (await adulto.count()) {
        afirmar(await botao('Escolher o PDF').isDisabled(), 'dá para enviar sem dizer que tem 18 anos')
        await adulto.check()
      }
    },
    /** Escolhe o PDF e o cargo, e espera a tela de conferir. */
    async lerAteConferir(arquivo, cargo = CARGO) {
      await escolherPdf(arquivo)
      await titulo('Qual é o seu cargo?')
      afirmar(await botao('Continuar').isDisabled(), 'sem cargo, não deveria continuar')
      await page.getByRole('radio', { name: new RegExp(cargo) }).check()
      await apertar('Continuar')
      await page.getByText('Passo 3 de 3').waitFor({ timeout: 10_000 })
    },
    async descartar() {
      await apertar('Descartar')
      const janela = page.getByRole('dialog')
      if (await janela.count()) await apertar('Descartar', janela)
      await botao('Escolher o PDF').waitFor()
    },
    /** Com dúvida não cria; confirmadas todas, libera. */
    async confirmarTudo() {
      afirmar(await botao('Criar concurso').isDisabled(), 'dá para criar com assunto para conferir')
      const duvidas = page.getByRole('button', { name: /^(Está certo|Ignorar todos)$/ })
      for (let n = 0; await duvidas.count(); n++) {
        afirmar(n < 20, 'as dúvidas não acabam')
        await duvidas.first()[tocar]()
        await page.waitForTimeout(100)
      }
      afirmar(await botao('Criar concurso').isEnabled(), 'tudo confirmado, e não dá para criar')
      await page.getByText('Falta só comparar o começo e o fim.').waitFor()
    },
    async abrirMateria(nome) {
      const linha = page.getByRole('button', { name: new RegExp(`^${nome}`, 'i') }).first()
      if ((await linha.getAttribute('aria-expanded')) !== 'true') await linha[tocar]()
    },
    /** O concurso nasce, e o app abre nos níveis das matérias dele. */
    async criar() {
      await apertar('Criar concurso')
      await page.getByRole('radiogroup', { name: /Nível em/ }).first().waitFor({ timeout: 40_000 })
      return page.getByRole('radiogroup', { name: /Nível em/ }).count()
    },
    /** Dos níveis até o app, pela tela. */
    async concluirNiveis() {
      for (const g of await page.getByRole('radiogroup', { name: /Nível em/ }).all()) await g.getByRole('radio').nth(1).check({ force: true })
      for (let i = 0; i < 4 && !(await page.locator('nav[aria-label="Navegação principal"]').count()); i++) {
        await page.getByRole('button', { name: /^(Continuar|Avançar|Concluir|Começar)/ }).last()[tocar]()
        await page.waitForTimeout(700)
      }
      await esperarApp(page)
    },
    /** Planeja sete dias e registra uma hora no primeiro assunto da primeira matéria. */
    async planejarEEstudar() {
      const { disciplinas } = await pf(page, 'editalLer')
      await pf(page, 'planejamentoCriar', { modo: 'cronograma', conteudo: 'mentor', disciplinas: disciplinas.map((d) => d.id), blocoMin: 60, maxMateriasDia: 3, dias: 7 })
      const comTopicos = await pf(page, 'editalProgresso')
      const topico = comTopicos.find((d) => d.id === disciplinas[0].id).topicos[0]
      await pf(page, 'tempoRegistrar', { disciplinaId: disciplinas[0].id, topicoId: topico.id, duracaoMin: 60, iniciadaEm: new Date(Date.now() - 2 * 3_600_000).toISOString(), tipo: 'teoria' })
      return { materia: disciplinas[0], topico }
    }
  }
}

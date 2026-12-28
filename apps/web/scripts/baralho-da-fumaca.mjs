// O baralho do Anki das duas fumaças (SPEC 6.36): inventado, gerado na hora. Nada aqui vem de baralho de verdade.
import { apkgInventado, PNG } from '../test/apoio/apkg-inventado.ts'
import { afirmar, pf } from './apoio-fumaca.mjs'

const IMAGEM = '<br><img src="quadro.png">'
/** Cinco cards dos três tipos. O primeiro, o segundo e o quinto têm imagem: qualquer um que sobre por ver a mostra. */
const NOTAS = [
  [`Afirmativa inventada um.${IMAGEM}`, 'Gabarito: Certo<br>Porque sim.'],
  [`Qual número vem depois de um?<br>A) um<br>B) dois<br>C) três<br>D) quatro${IMAGEM}`, 'Gabarito: B'],
  ['Pergunta inventada três?', 'Resposta inventada três.'],
  ['Afirmativa inventada quatro.', 'Gabarito: Errado<br>Porque não.'],
  [`Afirmativa inventada cinco.${IMAGEM}`, 'Gabarito: Certo']
]

/** O assunto leva o nome de um tópico do edital do app, para a ligação sugerida sair sozinha. */
export async function assuntoDoEdital(p) {
  const disciplinas = await pf(p, 'editalProgresso')
  const materia = disciplinas.find((d) => d.topicos.length)
  return { materia, topico: materia.topicos[0] }
}

const arquivo = ({ materia, topico }) => ({
  name: 'inventado.apkg',
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(apkgInventado({ baralhos: [{ caminho: [materia.nome, topico.titulo], notas: NOTAS }], midias: { 'quadro.png': PNG } }))
})

/** Na aba Cards da Arena: importa e confere que o assunto saiu ligado ao tópico. */
export async function importarBaralho(p, assunto, { aoConferir, aoLigar } = {}) {
  await p.getByRole('group', { name: 'Modo da Arena' }).getByRole('button', { name: 'Cards', exact: true }).click()
  const seletor = p.waitForEvent('filechooser')
  await p.getByRole('button', { name: 'Importar baralho', exact: true }).click()
  await (await seletor).setFiles(arquivo(assunto))
  const leitura = p.getByRole('dialog', { name: 'O que encontrei no arquivo' })
  await leitura.waitFor({ timeout: 30_000 })
  await aoConferir?.(leitura)
  await leitura.getByRole('button', { name: 'Conferir assuntos' }).click()
  const ligar = p.getByRole('dialog', { name: 'Ligar os assuntos ao edital' })
  await ligar.getByRole('button', { name: 'Importar 5 cards' }).waitFor()
  await aoLigar?.(ligar)
  await ligar.getByRole('button', { name: 'Importar 5 cards' }).click()
  await ligar.waitFor({ state: 'detached', timeout: 30_000 })
  const [baralho] = await pf(p, 'baralhosLer')
  afirmar(baralho?.assuntos[0]?.topicos.length, 'o assunto do baralho não saiu ligado ao tópico')
}

export const modoDaArena = (p, nome) => p.getByRole('group', { name: 'Modo da Arena' }).getByRole('button', { name: nome, exact: true }).click()
export const cardAtual = (p) => p.getByLabel('Card atual')

/** A imagem do card da vez chegou e desenha. */
export async function imagemDoCard(p) {
  const img = cardAtual(p).getByRole('img', { name: 'Imagem do card' })
  await img.waitFor({ timeout: 30_000 })
  await p.waitForFunction((e) => e.complete && e.naturalWidth > 0, await img.elementHandle())
}

/** Os três tipos, na ordem do baralho: acerta o Certo/Errado, erra a múltipla escolha e avalia a pergunta. */
export async function responderOsTres(p, aoVer = {}) {
  const card = cardAtual(p)
  await card.getByText('Afirmativa inventada um.').waitFor({ timeout: 30_000 })
  await imagemDoCard(p)
  await aoVer.certoOuErrado?.()
  await card.getByRole('button', { name: 'Certo', exact: true }).click()
  await card.getByRole('button', { name: /^Certeza/ }).click()
  await card.getByText('Qual número vem depois de um?').waitFor()
  await aoVer.multiplaEscolha?.()
  await card.getByRole('button', { name: 'C', exact: true }).click()
  await card.getByText('Errou. Gabarito: B').waitFor()
  await card.getByRole('button', { name: /^Próximo card/ }).click()
  await card.getByText('Pergunta inventada três?').waitFor()
  await card.getByRole('button', { name: /^Mostrar resposta/ }).click()
  await card.getByRole('button', { name: /^Certeza/ }).click()
}

export async function tirarDaFila(p, texto, aoAbrir) {
  const card = cardAtual(p)
  await card.getByText(texto).waitFor()
  await card.getByRole('button', { name: 'Tirar da fila' }).click()
  const janela = p.getByRole('dialog', { name: 'Tirar este card da fila?' })
  await aoAbrir?.(janela)
  await janela.getByRole('radio', { name: /^Errado/ }).check()
  await janela.getByRole('button', { name: 'Tirar da fila' }).click()
  await janela.waitFor({ state: 'detached' })
}

/** O que o servidor tem do baralho desta conta: o índice e a primeira vaga. */
export async function baralhoNaNuvem(uid) {
  const ler = async (caminho) => {
    const r = await fetch(`http://127.0.0.1:8080/v1/projects/demo-delogocon/databases/(default)/documents/baralhos/${uid}${caminho}`, { headers: { Authorization: 'Bearer owner' } })
    return r.status === 404 ? null : r.json()
  }
  return { indice: await ler(''), vaga: await ler('/vagas/0') }
}

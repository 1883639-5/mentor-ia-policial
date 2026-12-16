// Lança uma versão: sobe o número, testa, gera o instalador e publica no GitHub Releases.
//
//   pnpm lancar             publica a versão do topo de apps/desktop/novidades.json
//   pnpm lancar --ensaio    só gera o instalador; não muda arquivo, não usa o git e não publica
//
// Usa o login do GitHub CLI (`gh auth login`): nenhuma chave fica no código nem em variável.
import { execFileSync, execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { notasDaVersao, prepararLancamento } from '../../../packages/core-engine/src/atualizacoes.ts'

const app = resolve(import.meta.dirname, '..')
const raiz = resolve(app, '../..')
const ensaio = process.argv.includes('--ensaio')

const arqPacote = join(app, 'package.json')
const arqNovidades = join(app, 'novidades.json')
const textoPacote = readFileSync(arqPacote, 'utf8')
const textoNovidades = readFileSync(arqNovidades, 'utf8')
const pacote = JSON.parse(textoPacote)

const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const { versao, todas } = prepararLancamento(JSON.parse(textoNovidades), pacote.version, hoje)
const nome = `v${versao.versao}`

const git = (...args) => execFileSync('git', args, { cwd: raiz, encoding: 'utf8' }).trim()
/** Roda um comando mostrando a saída; para no primeiro erro. */
const rodar = (comando, pasta = app) => execSync(comando, { cwd: pasta, stdio: 'inherit' })
const parar = (motivo) => {
  console.error(`\nNada foi publicado: ${motivo}`)
  process.exit(1)
}

if (!ensaio) {
  const sujos = git('status', '--porcelain')
    .split('\n')
    .filter((l) => l && !l.endsWith('apps/desktop/novidades.json'))
  if (sujos.length) parar(`há mudanças sem commit:\n${sujos.join('\n')}`)
  if (git('rev-parse', '--abbrev-ref', 'HEAD') !== 'main') parar('o lançamento sai da branch main.')
  if (git('tag', '--list', nome)) parar(`a tag ${nome} já existe.`)
  try {
    git('remote', 'get-url', 'origin')
    execFileSync('gh', ['auth', 'status'], { stdio: 'ignore' })
    git('fetch', 'origin')
    git('merge-base', '--is-ancestor', 'origin/main', 'HEAD')
  } catch {
    parar('confira o remoto "origin", o login do gh (gh auth status) e se a main local tem tudo o que está no GitHub.')
  }
}

console.log(`\n${ensaio ? 'Ensaio da' : 'Lançando a'} versão ${versao.versao} (atual: ${pacote.version})\n`)

const restaurar = () => {
  writeFileSync(arqPacote, textoPacote)
  writeFileSync(arqNovidades, textoNovidades)
}

const instalador = `release/Mentor-IA-Policial-Setup-${versao.versao}.exe`
const arquivos = [instalador, `${instalador}.blockmap`, 'release/latest.yml']
/** O app instalado lê esta lista em latest.yml para mostrar o que há de novo antes de atualizar. */
const paraOApp = 'release/novidades-do-lancamento.json'
const paraOGitHub = 'release/notas-do-lancamento.md'

try {
  if (!ensaio) {
    pacote.version = versao.versao
    writeFileSync(arqPacote, `${JSON.stringify(pacote, null, 2)}\n`)
    writeFileSync(arqNovidades, `${JSON.stringify(todas, null, 2)}\n`)
  }
  rodar('pnpm typecheck', raiz)
  rodar('pnpm test', raiz)
  rodar('pnpm exec electron-vite build')
  execSync(`node -e "require('fs').mkdirSync('release',{recursive:true})"`, { cwd: app })
  writeFileSync(join(app, paraOApp), JSON.stringify(todas))
  writeFileSync(join(app, paraOGitHub), notasDaVersao(versao))
  rodar(
    `pnpm exec electron-builder --win --config electron-builder.yml --publish never --config.extraMetadata.version=${versao.versao} --config.releaseInfo.releaseNotesFile=${paraOApp}`
  )
  for (const a of arquivos) if (!existsSync(join(app, a))) throw new Error(`o build não gerou ${a}`)
} catch (e) {
  restaurar()
  parar(e.message)
}

if (ensaio) {
  console.log(`\nEnsaio pronto, nada foi publicado. Instalador em apps/desktop/${instalador}`)
  process.exit(0)
}

git('add', 'apps/desktop/package.json', 'apps/desktop/novidades.json')
git('commit', '-m', `Versão ${versao.versao}`)
git('tag', nome)

const publicar = ['release', 'create', nome, ...arquivos, '--verify-tag', '--title', versao.versao, '--notes-file', paraOGitHub]
try {
  git('push', '--atomic', 'origin', 'main', nome)
  execFileSync('gh', publicar, { cwd: app, stdio: 'inherit' })
} catch (e) {
  console.error(`\n${e.message}`)
  console.error(`\nA versão está no commit e na tag ${nome}, mas a publicação falhou. Para terminar:`)
  console.error(`  git push --atomic origin main ${nome}`)
  console.error(`  cd apps/desktop; gh ${publicar.join(' ')}`)
  process.exit(1)
}
console.log(`\nVersão ${versao.versao} publicada.`)

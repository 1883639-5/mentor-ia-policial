// Põe a versão web no ar, no Firebase Hosting do projeto de apps/web/.env.local.
//
//   pnpm publicar:web            confere as regras no ar, testa, constrói, confere o pacote, publica e confere o endereço
//   pnpm publicar:web --ensaio   faz o mesmo, menos publicar; não olha o git
//
// Usa o login do Firebase deste computador (`firebase login`). As regras do Firestore são publicadas à parte, antes:
// com as antigas no ar, ele para.
import { execFileSync, execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { loadEnv } from 'vite'
import { lerConfiguracao } from '../configuracao.ts'
import { problemaDaInstalacao, problemaDasVersoes, problemasDoPacote } from './pacote.mjs'
import { indicesNoAr, problemaDasRegras, problemaDosIndices, regrasNoAr } from './regras.mjs'

const web = resolve(import.meta.dirname, '..')
const raiz = resolve(web, '../..')
const ensaio = process.argv.includes('--ensaio')

/** Roda um comando mostrando a saída; para no primeiro erro. */
const rodar = (comando, pasta = web) => execSync(comando, { cwd: pasta, stdio: 'inherit' })
const passo = (texto) => console.log(`\n== ${texto}`)

async function publicar() {
  const { projectId } = lerConfiguracao(loadEnv('production', web, 'VITE_FIREBASE_'))
  // ele entra numa linha de comando: nada além de um identificador pode passar
  if (!/^[a-z0-9-]+$/.test(projectId)) throw new Error('VITE_FIREBASE_PROJECT_ID em apps/web/.env.local não parece um identificador de projeto.')
  if (!ensaio && execFileSync('git', ['status', '--porcelain'], { cwd: raiz, encoding: 'utf8' }).trim()) {
    throw new Error('há mudança sem commit. O que vai ao ar precisa estar guardado no git.')
  }
  const semData = ensaio ? null : problemaDasVersoes(JSON.parse(readFileSync(join(web, 'novidades.json'), 'utf8')))
  if (semData) throw new Error(semData)

  // antes dos testes, que demoram: o site novo com as regras antigas não salva nada na nuvem
  passo('Regras e índices do Firestore no ar')
  const problema =
    problemaDasRegras(await regrasNoAr(projectId, web), readFileSync(join(web, 'firestore.rules'), 'utf8')) ??
    problemaDosIndices(await indicesNoAr(projectId), JSON.parse(readFileSync(join(web, 'firestore.indexes.json'), 'utf8')))
  if (problema) {
    throw new Error(
      `${problema}. Nada foi ao ar. Publique as regras e os índices e rode de novo:\n\n  pnpm --filter @pf/web exec firebase deploy --only firestore --project ${projectId}\n`
    )
  }
  console.log('Regras iguais às de apps/web/firestore.rules, e índices prontos.')

  passo('Testes')
  rodar('pnpm typecheck', raiz)
  rodar('pnpm test', raiz)

  passo('Construção')
  rodar('pnpm build')
  const problemas = problemasDoPacote(join(web, 'dist'))
  if (problemas.length > 0) throw new Error(`o pacote tem problema: ${problemas.join('; ')}.`)
  if (ensaio) return console.log('\nEnsaio: tudo pronto para publicar. Nada foi ao ar.')

  passo('Publicação')
  rodar(`pnpm exec firebase deploy --only hosting --project ${projectId}`)

  passo('Conferindo o endereço publicado')
  const endereco = `https://${projectId}.web.app/`
  await conferir(endereco)
  console.log(`\nTudo certo. Site no ar: ${endereco}`)
}

const UM_DIA = 86400
/** Por quantos segundos o navegador guarda a resposta. */
const guardado = (resposta) => Number(/max-age=(\d+)/.exec(resposta.headers.get('cache-control') ?? '')?.[1] ?? 0)

/**
 * A página, os arquivos e o login no endereço de verdade. O simulador do Firebase no Windows não aplica os cabeçalhos
 * (lê o endereço com barra invertida), então a prova deles é aqui.
 */
async function problemaNoAr(endereco) {
  const local = readFileSync(join(web, 'dist', 'index.html'), 'utf8')
  const pedir = (caminho) => fetch(new URL(caminho, endereco), { cache: 'no-store' })
  const pagina = await pedir('/')
  if (!pagina.ok) return `respondeu ${pagina.status}`
  if ((await pagina.text()) !== local) return 'ainda mostra outra versão'
  if (pagina.headers.get('x-frame-options') !== 'DENY') return 'está sem a proteção contra ser embutido em outra página'
  const arquivo = await pedir(/\/assets\/[^"]+\.js/.exec(local)[0])
  if (!arquivo.ok || guardado(arquivo) !== UM_DIA) return 'não entrega os arquivos como deveria'
  // guardado por muito tempo, o "não existe" continuaria valendo depois de voltar para a versão que tem o arquivo
  if (guardado(await pedir('/assets/nao-existe.js')) > UM_DIA) return 'guarda por mais de 1 dia a falta de um arquivo'
  const login = await pedir('/__/auth/iframe')
  if (!login.ok || login.headers.has('x-frame-options')) return 'está com o login do Google bloqueado'
  return problemaDaInstalacao(pedir, readFileSync(join(web, 'dist', 'manifest.webmanifest'), 'utf8'))
}

/** A versão nova pode levar alguns segundos para chegar. */
async function conferir(endereco) {
  for (let i = 0; ; i++) {
    const problema = await problemaNoAr(endereco).catch(() => 'não respondeu')
    if (!problema) return
    if (i === 9) throw new Error(`a publicação terminou, mas ${endereco} ${problema}. Abra o endereço e confira.`)
    await new Promise((ok) => setTimeout(ok, 3000))
  }
}

try {
  await publicar()
  // o vite e as conexões abertas segurariam o programa
  process.exit(0)
} catch (e) {
  // erro de comando já apareceu na tela; aqui vai só a parada
  console.error(`\nParei: ${e.message}`)
  process.exit(1)
}

// Trava do `pnpm publicar:web`: as regras do Firestore no ar precisam ser as de `firestore.rules` (SPEC 11).
import { createRequire } from 'node:module'

/** Quebra de linha do Windows e espaço no fim da linha, que vêm de colar no console, não mudam nada. */
const limpas = (regras) => regras.replace(/[^\S\n]+$/gm, '').trimEnd()

/**
 * null quando o site pode ir ao ar.
 * @param {string | null} noAr null: o projeto não tem regra publicada
 * @param {string} daqui
 * @returns {string | null}
 */
export function problemaDasRegras(noAr, daqui) {
  if (noAr === null) return 'o projeto não tem nenhuma regra do Firestore publicada'
  return limpas(noAr) === limpas(daqui) ? null : 'as regras do Firestore no ar são diferentes das de apps/web/firestore.rules'
}

/**
 * Só lê. O `firebase` não tem comando para mostrar as regras publicadas; isto usa as funções e o login dele.
 * São funções internas, e a versão está presa no package.json: ao atualizar o firebase-tools, rode o ensaio.
 * @param {string} projectId
 * @param {string} pasta a do firebase.json: o login pode ser escolhido por pasta
 * @returns {Promise<string | null>}
 */
export async function regrasNoAr(projectId, pasta) {
  const require = createRequire(import.meta.url)
  const { getProjectDefaultAccount } = require('firebase-tools/lib/auth')
  const { requireAuth } = require('firebase-tools/lib/requireAuth')
  const { listAllReleases, getRulesetContent } = require('firebase-tools/lib/gcp/rules')
  await requireAuth({ project: projectId, projectId, cwd: pasta, nonInteractive: true, ...getProjectDefaultAccount(pasta) })
  const publicada = (await listAllReleases(projectId)).find((r) => r.name === `projects/${projectId}/releases/cloud.firestore`)
  if (!publicada) return null
  return (await getRulesetContent(publicada.rulesetName)).map((a) => a.content).join('\n')
}

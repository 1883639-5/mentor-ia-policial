// `pnpm dev:web`: roda dentro de `firebase emulators:exec`, com o Auth e o Firestore já no ar. Quando este processo acaba, eles param.
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { abrirAgendaDeMentira } from './agenda-de-mentira.mjs'
import { semear } from './semear.mjs'

await semear()
await abrirAgendaDeMentira()
const servidor = await createServer({ root: join(dirname(fileURLToPath(import.meta.url)), '..'), mode: 'emulador' })
await servidor.listen()
servidor.printUrls()

// Põe no emulador a administradora de teste, que no projeto de verdade é criada à mão no console.
import { PESSOAS_DE_TESTE } from '../src/acesso/pessoas-de-teste.ts'

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-delogocon/databases/(default)/documents'

async function pedir(endereco, metodo, corpo) {
  const r = await fetch(endereco, {
    method: metodo,
    // no emulador, `owner` passa por cima das regras
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify(corpo)
  })
  if (!r.ok) throw new Error(`O emulador recusou ${metodo} ${endereco}: ${r.status} ${await r.text()}`)
  return r.json()
}

/** Cria a conta da Ana com credencial falsa: ao entrar pela página com o mesmo `sub`, ela cai neste mesmo uid. A fumaça do toque passa mais gente. */
export async function semear(pessoas = PESSOAS_DE_TESTE.slice(0, 1)) {
  for (const pessoa of pessoas) await administrar(pessoa)
}

async function administrar({ sub, nome, email }) {
  const credencial = JSON.stringify({ sub, name: nome, email, email_verified: true })
  const { localId } = await pedir(`${AUTH}/accounts:signInWithIdp?key=demo-delogocon`, 'POST', {
    postBody: `id_token=${encodeURIComponent(credencial)}&providerId=google.com`,
    requestUri: 'http://localhost',
    returnSecureToken: true
  })
  await pedir(`${DOCUMENTOS}/administradores/${localId}`, 'PATCH', { fields: {} })
}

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

const valor = (v) =>
  v === null ? { nullValue: null }
  : v instanceof Date ? { timestampValue: v.toISOString() }
  : typeof v === 'string' ? { stringValue: v }
  : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? { integerValue: String(v) }
  : Array.isArray(v) ? { arrayValue: { values: v.map(valor) } }
  : { mapValue: { fields: campos(v) } }
const campos = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)]))
const gravar = (caminho, o) => pedir(`${DOCUMENTOS}/${caminho}`, 'PATCH', { fields: campos(o) })

/** Um colega que não entra em lugar nenhum: aparece em Colegas e deixou dois recados para `uid` (SPEC 6.37). */
export async function semearColega(uid) {
  const dora = 'colegaDeTeste'
  const agora = Date.now()
  const breve = (tipo, nome, alvo, unidade, dificuldade) => ({ tipo, nome, alvo, unidade, dificuldade })
  const numeros = {
    divisas: 640, minutos: 13_250, questoes: 4_820, sequencia: 34,
    medalhas: { constancia: 4, horas: 3, questoes: 4, pontaria: 2, edital: 3, reforcos: 1, arena: 5, simulados: 2 },
    breves: [breve('questoes', 'Sequência de questões', 200, 'questões', 3), breve('semana', 'Semana cheia', 20, 'horas', 2), breve('terreno', 'Terreno novo', 4, 'tópicos', 1)]
  }
  const em = new Date(agora)
  await gravar(`fichas/${dora}`, { apelido: 'Dora Maximiliana', frase: 'Quem estuda um pouco todo dia não precisa correr atrás do prejuízo depois. Bora!', bicho: 'capivara', comFoto: false, foto: null, comFoco: true, foco: 'PC-PR · Delegado', numeros: JSON.stringify(numeros), em })
  const pessoas = [uid, dora].sort()
  const conversa = `conversas/${pessoas.join('_')}`
  const textos = ['Oi! Vi que você também está na PF.', 'Bora fechar a semana juntos? Hoje faço o bloco de Constitucional e amanhã o de Informática.']
  for (const [n, texto] of textos.entries()) await gravar(`${conversa}/cadernos/caderno01/recados/${n}`, { n, de: dora, texto, em: new Date(agora - (2 - n) * 86_400_000) })
  await gravar(conversa, { pessoas, caderno: 'caderno01', quantos: 2, tirados: 0, velhos: {}, ultimoEm: new Date(agora - 86_400_000), ultimoDe: dora, lido: {} })
}

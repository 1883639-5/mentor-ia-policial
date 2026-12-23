// Tudo o que é só do emulador do Firebase. Entra pelo import guardado por MODE em firebase.ts, e por isso não vai para o pacote de produção.
import { connectAuthEmulator, GoogleAuthProvider, reauthenticateWithCredential, signInWithCredential, type Auth, type User, type UserCredential } from 'firebase/auth'
import { connectFirestoreEmulator, type Firestore } from 'firebase/firestore/lite'
import type { PessoaDeTeste } from './pessoas-de-teste'

/** As portas são as do `firebase.json`. */
export function ligar(auth: Auth, bancos: Firestore[], portaDoFirestore = 8080): void {
  // sem a faixa que o SDK põe por cima do rodapé da página
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  for (const banco of bancos) connectFirestoreEmulator(banco, '127.0.0.1', portaDoFirestore)
}

/** Entra sem janela: a do Google carrega um script de apis.google.com até no emulador, que aceita credencial sem assinatura. */
export function entrarComo(auth: Auth, pessoa: PessoaDeTeste): Promise<UserCredential> {
  return signInWithCredential(auth, credencial(pessoa))
}

/** Confirma a conta sem janela: a mesma que está logada, ou a que o teste escolher. */
export function confirmarComo(u: User, pessoa?: PessoaDeTeste): Promise<UserCredential> {
  const google = u.providerData[0]!
  return reauthenticateWithCredential(u, credencial(pessoa ?? { sub: google.uid, nome: google.displayName ?? '', email: google.email ?? '' }))
}

const credencial = ({ sub, nome, email }: PessoaDeTeste) => GoogleAuthProvider.credential(JSON.stringify({ sub, name: nome, email, email_verified: true }))

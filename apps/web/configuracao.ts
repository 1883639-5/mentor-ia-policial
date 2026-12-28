// Chaves web do Firebase. Não são segredo, mas ficam em .env.local (fora do git), para que cópias do projeto não apontem para o Firebase de ninguém.
export type Configuracao = {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
  /** chave do site no reCAPTCHA Enterprise. Sem ela, "Outro concurso" não aparece */
  recaptcha?: string
}

declare global {
  /** Posta pelo vite.config.ts: as chaves de .env.local ou, no modo emulador, as inventadas. */
  const CONFIGURACAO_DO_FIREBASE: Configuracao
}

/** O projeto `demo-` só existe no emulador: o Firebase nunca o procura na internet. */
export const CONFIGURACAO_DO_EMULADOR: Configuracao = {
  apiKey: 'demo-delogocon',
  authDomain: 'demo-delogocon.firebaseapp.com',
  projectId: 'demo-delogocon',
  appId: '1:000:web:000'
}

export function lerConfiguracao(env: Record<string, string | undefined>): Configuracao {
  const ler = (nome: string): string => {
    const valor = env[nome]?.trim()
    if (!valor) throw new Error(`Falta ${nome} em apps/web/.env.local. Veja docs/roteiro-firebase.md.`)
    return valor
  }
  const authDomain = ler('VITE_FIREBASE_AUTH_DOMAIN')
  // ele entra na política de conteúdo da página: nada além de um domínio pode passar
  if (!/^[\w.-]+$/.test(authDomain)) {
    throw new Error('VITE_FIREBASE_AUTH_DOMAIN em apps/web/.env.local deve ser só o domínio, sem https:// nem barra.')
  }
  const recaptcha = env.VITE_RECAPTCHA_ENTERPRISE?.trim()
  return {
    apiKey: ler('VITE_FIREBASE_API_KEY'),
    authDomain,
    projectId: ler('VITE_FIREBASE_PROJECT_ID'),
    appId: ler('VITE_FIREBASE_APP_ID'),
    ...(recaptcha && { recaptcha })
  }
}

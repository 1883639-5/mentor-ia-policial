// Versão web, etapa 2 — chaves do Firebase e política de conteúdo da página.
import { describe, expect, it } from 'vitest'
import { lerConfiguracao } from '../configuracao'
import { politica } from '../politica'

const env = {
  VITE_FIREBASE_API_KEY: 'chave-inventada',
  VITE_FIREBASE_AUTH_DOMAIN: 'projeto-inventado.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'projeto-inventado',
  VITE_FIREBASE_APP_ID: '1:000:web:000'
}

describe('lerConfiguracao', () => {
  it('devolve as quatro chaves, sem espaços em volta', () => {
    expect(lerConfiguracao({ ...env, VITE_FIREBASE_API_KEY: '  chave-inventada ', VITE_FIREBASE_AUTH_DOMAIN: ' projeto-inventado.firebaseapp.com\r' })).toEqual({
      apiKey: 'chave-inventada',
      authDomain: 'projeto-inventado.firebaseapp.com',
      projectId: 'projeto-inventado',
      appId: '1:000:web:000'
    })
  })

  it.each(Object.keys(env))('sem %s, diz o que falta e onde', (nome) => {
    const mensagem = `Falta ${nome} em apps/web/.env.local. Veja docs/roteiro-firebase.md.`
    expect(() => lerConfiguracao({ ...env, [nome]: undefined })).toThrow(mensagem)
    expect(() => lerConfiguracao({ ...env, [nome]: '  ' })).toThrow(mensagem)
  })

  it('a chave do reCAPTCHA é opcional', () => {
    expect(lerConfiguracao(env)).not.toHaveProperty('recaptcha')
    expect(lerConfiguracao({ ...env, VITE_RECAPTCHA_ENTERPRISE: '  ' })).not.toHaveProperty('recaptcha')
    expect(lerConfiguracao({ ...env, VITE_RECAPTCHA_ENTERPRISE: ' chave_inventada-1 ' }).recaptcha).toBe('chave_inventada-1')
  })

  // o domínio entra na política de conteúdo: nada nele pode abrir outra diretiva
  it.each(['https://projeto.firebaseapp.com', 'projeto.firebaseapp.com/', 'a.com b.com', "a.com;script-src *", 'a.com"'])('recusa o domínio %s', (dominio) => {
    expect(() => lerConfiguracao({ ...env, VITE_FIREBASE_AUTH_DOMAIN: dominio })).toThrow('VITE_FIREBASE_AUTH_DOMAIN')
  })
})

describe('politica', () => {
  const diretivas = (p: Parameters<typeof politica>[0]) =>
    Object.fromEntries(
      politica(p)
        .split('; ')
        .map((d) => [d.slice(0, d.indexOf(' ')), d.slice(d.indexOf(' ') + 1)])
    )
  const deHoje = {
    'default-src': "'self'",
    'worker-src': "'self'",
    'style-src': "'self' 'unsafe-inline'",
    'font-src': "'self' data:",
    'img-src': "'self' data:"
  }

  it('no projeto real, abre só o que o login, o Firestore e o Google Agenda usam', () => {
    const p = { emulador: false, authDomain: 'projeto-inventado.firebaseapp.com' }
    expect(diretivas(p)).toEqual({
      ...deHoje,
      'script-src': "'self' 'wasm-unsafe-eval' https://apis.google.com",
      'frame-src': 'https://projeto-inventado.firebaseapp.com',
      'connect-src': "'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://www.googleapis.com"
    })
    expect(politica(p)).not.toContain('127.0.0.1')
  })

  it('com a chave do reCAPTCHA, abre também o que a leitura do edital usa', () => {
    const p = { emulador: false, authDomain: 'projeto-inventado.firebaseapp.com' }
    const hoje = diretivas(p)
    expect(diretivas({ ...p, leitura: true })).toEqual({
      ...hoje,
      'script-src': hoje['script-src'] + ' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/',
      'frame-src': hoje['frame-src'] + ' https://www.google.com/recaptcha/',
      'connect-src': hoje['connect-src'] + ' https://firebasevertexai.googleapis.com https://content-firebaseappcheck.googleapis.com'
    })
    expect(politica({ emulador: true, authDomain: 'x.y', leitura: true })).toBe(politica({ emulador: true, authDomain: 'x.y' }))
  })

  it('no emulador, só fala com este computador', () => {
    const p = { emulador: true, authDomain: 'projeto-inventado.firebaseapp.com' }
    expect(diretivas(p)).toEqual({
      ...deHoje,
      'script-src': "'self' 'wasm-unsafe-eval'",
      'connect-src': "'self' http://127.0.0.1:9099 http://127.0.0.1:8080 http://127.0.0.1:9198"
    })
    expect(politica(p)).not.toContain('https:')
  })
})

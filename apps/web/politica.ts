// Política de conteúdo da página (desenho da etapa 2, 6.2): abre só os endereços que o login, o Firestore e o Google Agenda usam.
// `leitura`: também os do Gemini e do reCAPTCHA que protege a cota dele (subir edital).
export function politica({ emulador, authDomain, leitura = false }: { emulador: boolean; authDomain: string; leitura?: boolean }): string {
  const daLeitura = (enderecos: string) => (leitura ? ` ${enderecos}` : '')
  const google = emulador
    ? { script: '', quadro: [], pedidos: 'http://127.0.0.1:9099 http://127.0.0.1:8080 http://127.0.0.1:9198' }
    : {
        // a janela do Google: o script que a abre e o quadro que recebe a resposta
        script: ' https://apis.google.com' + daLeitura('https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/'),
        quadro: [`frame-src https://${authDomain}` + daLeitura('https://www.google.com/recaptcha/')],
        pedidos:
          'https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://www.googleapis.com' +
          daLeitura('https://firebasevertexai.googleapis.com https://content-firebaseappcheck.googleapis.com')
      }
  return [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval'${google.script}`,
    "worker-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data:",
    ...google.quadro,
    `connect-src 'self' ${google.pedidos}`
  ].join('; ')
}

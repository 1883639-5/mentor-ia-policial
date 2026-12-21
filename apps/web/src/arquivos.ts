// Versão web, tarefa 8 — escolher arquivo e preparar a foto, tudo na página (o Worker não vê arquivos nem tela).

/**
 * Abre a escolha de arquivo. Chame antes de qualquer `await`, direto do clique: o navegador só abre o seletor assim.
 * Devolve `[]` se a pessoa cancelar.
 */
export function escolherArquivos(o: { aceitar: string; varios: boolean }): Promise<File[]> {
  return new Promise((ok) => {
    const campo = document.createElement('input')
    campo.type = 'file'
    campo.accept = o.aceitar
    campo.multiple = o.varios
    campo.addEventListener('change', () => ok([...(campo.files ?? [])]), { once: true })
    campo.addEventListener('cancel', () => ok([]), { once: true })
    campo.click()
  })
}

const SEM_IMAGEM = 'Não consegui abrir essa imagem. Use um arquivo PNG ou JPG.'
const LADO = 240

/** Recorte quadrado no centro, 240 × 240, em JPEG de qualidade 0,85: pequeno o bastante para caber no banco. */
export async function fotoQuadrada(f: File): Promise<string> {
  let imagem: ImageBitmap
  try {
    imagem = await createImageBitmap(f)
  } catch {
    throw new Error(SEM_IMAGEM)
  }
  try {
    const lado = Math.min(imagem.width, imagem.height)
    const tela = document.createElement('canvas')
    tela.width = tela.height = LADO
    const c = tela.getContext('2d')
    if (!c) throw new Error(SEM_IMAGEM)
    c.fillStyle = '#fff' // PNG transparente vira fundo branco, não preto
    c.fillRect(0, 0, LADO, LADO)
    c.imageSmoothingQuality = 'high'
    c.drawImage(imagem, (imagem.width - lado) / 2, (imagem.height - lado) / 2, lado, lado, 0, 0, LADO, LADO)
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', 0.85))
    if (!blob) throw new Error(SEM_IMAGEM)
    return await new Promise<string>((ok, falhou) => {
      const l = new FileReader()
      l.onload = () => ok(String(l.result))
      l.onerror = () => falhou(new Error(SEM_IMAGEM))
      l.readAsDataURL(blob)
    })
  } finally {
    imagem.close()
  }
}

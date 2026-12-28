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

/**
 * Entrega um arquivo à pessoa: no celular e no tablet, pelo Compartilhar, se o aparelho deixar; senão, baixa. false: ela desistiu.
 * O navegador não conta se o que foi baixado chegou a ser salvo.
 */
export async function entregarArquivo(bytes: Uint8Array<ArrayBuffer>, nome: string): Promise<boolean> {
  const arquivo = new File([bytes], nome, { type: 'application/octet-stream' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo] })
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      // o aparelho não aceita este tipo de arquivo no Compartilhar: baixa
    }
  }
  const endereco = URL.createObjectURL(arquivo)
  const link = document.createElement('a')
  link.href = endereco
  link.download = nome
  link.click()
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000)
  return true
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

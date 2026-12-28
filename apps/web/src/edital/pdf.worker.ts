// Um worker por PDF: ler 300 páginas não pode travar a tela, e cancelar é encerrar o worker.
import { lerPdf } from './pdf'

/** Responde pela porta que veio com o arquivo. null: a biblioteca não chegou. */
addEventListener('message', async ({ data, ports: [porta] }: MessageEvent<File>) => {
  if (!porta) return
  porta.postMessage(await lerPdf(new Uint8Array(await data.arrayBuffer())).catch(() => null))
})

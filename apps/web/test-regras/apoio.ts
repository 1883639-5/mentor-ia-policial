import { createServer, type AddressInfo, type Server, type Socket } from 'node:net'

/** Servidor que aceita a conexão e nunca responde, como um Wi-Fi de hotel. */
export async function servidorParado(): Promise<{ porta: number; cair(): Promise<void> }> {
  const abertas = new Set<Socket>()
  const servidor: Server = createServer((s) => {
    abertas.add(s.on('error', () => undefined))
  })
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok))
  return {
    porta: (servidor.address() as AddressInfo).port,
    cair: () =>
      new Promise((ok) => {
        for (const s of abertas) s.destroy()
        servidor.close(() => ok())
      })
  }
}

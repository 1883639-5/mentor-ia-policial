import { createServer as servidorHttp } from 'node:http'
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

/** Servidor que recusa tudo como fora do ar, e conta quantas vezes tentaram. */
export async function servidorForaDoAr(): Promise<{ porta: number; pedidos(): number; cair(): Promise<void> }> {
  let pedidos = 0
  const servidor = servidorHttp((_pedido, resposta) => {
    pedidos++
    resposta.writeHead(503, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: { status: 'UNAVAILABLE', message: 'fora do ar' } }))
  })
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok))
  return {
    porta: (servidor.address() as AddressInfo).port,
    pedidos: () => pedidos,
    cair: () => new Promise((ok) => void servidor.close(() => ok()))
  }
}

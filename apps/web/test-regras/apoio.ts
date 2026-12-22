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

/** Fica na frente do emulador e segura a primeira gravação até `soltar`; o resto passa direto. */
export async function servidorQueAtrasa(): Promise<{ porta: number; gravacoes(): number; soltar(): void; cair(): Promise<void> }> {
  let gravacoes = 0
  let soltar = (): void => undefined
  const solta = new Promise<void>((ok) => (soltar = ok))
  const servidor = servidorHttp((pedido, resposta) => {
    void (async () => {
      const pedacos: Buffer[] = []
      for await (const p of pedido) pedacos.push(p as Buffer)
      if (pedido.url!.includes(':commit') && ++gravacoes === 1) await solta
      const { host: _host, connection: _conexao, 'content-length': _tamanho, ...cabecalhos } = pedido.headers
      const r = await fetch(`http://127.0.0.1:8080${pedido.url}`, {
        method: pedido.method!,
        headers: cabecalhos as Record<string, string>,
        body: pedacos.length ? Buffer.concat(pedacos) : undefined
      })
      resposta.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') ?? 'application/json' }).end(Buffer.from(await r.arrayBuffer()))
    })().catch(() => resposta.destroy())
  })
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok))
  return {
    porta: (servidor.address() as AddressInfo).port,
    gravacoes: () => gravacoes,
    soltar,
    cair: () =>
      new Promise((ok) => {
        servidor.close(() => ok())
        servidor.closeAllConnections()
      })
  }
}

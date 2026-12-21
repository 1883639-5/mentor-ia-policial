/** UUID v7 (RFC 9562): 48 bits de milissegundos + aleatório. Ordena pela criação. */
export function uuidv7(ms: number = Date.now()): string {
  const b = crypto.getRandomValues(new Uint8Array(16))
  const v = new DataView(b.buffer)
  v.setUint16(0, Math.floor(ms / 2 ** 32))
  v.setUint32(2, ms % 2 ** 32)
  b[6] = (b[6]! & 0x0f) | 0x70
  b[8] = (b[8]! & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

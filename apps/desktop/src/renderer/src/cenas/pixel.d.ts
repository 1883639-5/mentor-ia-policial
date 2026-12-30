// O motor das cenas (gerado de docs/design/previas/cenas-pixel por apps/web/scripts/cenas.mjs).
export type Tela = { d: Uint32Array; w: number; h: number }
export type Cena = {
  nome: string
  detalhe: string
  relogio: { x: number; y: number; cor: string; sombra: string; rotulo: string }
  iniciar(): void
  desenhar(t: Tela, tempo: number): void
}
declare const PX: {
  W: number
  H: number
  Tela: new (w: number, h: number) => Tela
  /** monta o cenário da cena no tema pedido */
  preparar(cena: Cena, dia: boolean): void
  pintar(t: Tela, cena: Cena, tempo: number): void
  relogio(t: Tela, segundos: number, rotulo: string, op: Cena['relogio'] & { pausado: boolean; t: number }): void
}
export default PX

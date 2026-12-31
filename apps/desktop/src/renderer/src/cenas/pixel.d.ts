// O motor das cenas (gerado de docs/design/previas/cenas-pixel por apps/web/scripts/cenas.mjs).
export type Tela = { d: Uint32Array; w: number; h: number }
export type Cena = {
  nome: string
  detalhe: string
  relogio: { x: number; y: number; cor: string; sombra: string }
  /** na tela em pé: de onde a onde a vista passeia e, se houver, onde ela para no descanso */
  foco: [de: number, ate: number, cafe?: number]
  iniciar(): void
  /** `descanso`: segundos de pausa; ausente enquanto se estuda */
  desenhar(t: Tela, tempo: number, descanso?: number): void
}
/** Onde a cena está: segundos de cena, de descanso, a passagem entre os dois (0 a 1) e o instante da última conta. */
export type Ponto = { t: number; s: number; k: number; em: number }
declare const PX: {
  W: number
  H: number
  Tela: new (w: number, h: number) => Tela
  /** monta o cenário da cena no tema pedido */
  preparar(cena: Cena, dia: boolean): void
  pintar(t: Tela, cena: Cena, tempo: number, pausa?: { s: number; k: number }): void
  ponto(agoraSeg: number, descansando: boolean): Ponto
  andar(p: Ponto, agoraSeg: number, descansando: boolean): Ponto
  /** medidas da cena numa tela em pé; `null` com a tela deitada */
  emRetrato(largura: number, altura: number): { w: number; h: number } | null
  janela(cena: Cena, p: Ponto, w: number): number
  enquadrar(alvo: Tela, t: Tela, x0: number): void
  alturaDoRelogio(alvo: Tela): number
  relogio(t: Tela, segundos: number, estudo: { materia: string; baterias: string }, op: Cena['relogio'] & { pausado: boolean; t: number }): void
}
export default PX

// Relógio da fumaça: desloca o "agora" para o roteiro não depender do dia em que roda. O tempo continua correndo.
// Vale no roteiro (require), no processo principal (electron -r, desvio em FUMACA_DESVIO_MS) e na tela
// (addInitScript). A função vai para a tela como texto: só pode usar o próprio argumento.
function deslocarRelogio(desvioMs) {
  const Real = globalThis.Date
  if (Real.desvioMs !== undefined) return
  const agora = () => Real.now() + desvioMs
  function Deslocada(...partes) {
    if (!new.target) return new Real(agora()).toString()
    return Reflect.construct(Real, partes.length ? partes : [agora()], new.target)
  }
  Deslocada.prototype = Real.prototype
  Object.assign(Deslocada, { now: agora, parse: Real.parse, UTC: Real.UTC, desvioMs })
  globalThis.Date = Deslocada
}

module.exports = { deslocarRelogio }
if (process.env.FUMACA_DESVIO_MS) deslocarRelogio(Number(process.env.FUMACA_DESVIO_MS))

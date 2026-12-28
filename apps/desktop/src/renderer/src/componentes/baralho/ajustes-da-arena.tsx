// SPEC 6.36 — cartão Arena das Configurações: cards novos e minutos por dia.
import { useEffect, useRef } from 'react'
import { useEstado } from '../../estado'
import { campoBase, Cartao, cx } from '../ui'

type Campo = 'minutos' | 'novos'
let pedido: Campo | null = null
/** A Estatística manda para as Configurações já no campo certo. */
export function pedirAjusteDaArena(campo: Campo): void {
  pedido = campo
}

const CAMPOS = [
  { campo: 'novos', chave: 'novosPorDia', rotulo: 'Cards novos por dia', min: 0, max: 100, ajuda: 'De 0 a 100. Com zero, só as revisões.' },
  { campo: 'minutos', chave: 'arenaMinDia', rotulo: 'Minutos por dia', min: 5, max: 120, ajuda: 'Este tempo sai do que sobra para o plano, a partir de amanhã.' }
] as const

export function AjustesDaArena() {
  const { config, salvarConfig, avisar } = useEstado()
  const campos = useRef<Partial<Record<Campo, HTMLInputElement | null>>>({})
  useEffect(() => {
    if (!pedido) return
    const alvo = campos.current[pedido]
    pedido = null
    alvo?.scrollIntoView({ block: 'center' })
    alvo?.focus()
  }, [])
  if (!config) return null

  return (
    <Cartao className="flex flex-col gap-4 p-6 celular:p-4">
      <h2 className="m-0 font-titulo text-base font-bold">Arena</h2>
      {CAMPOS.map((c) => (
        <div key={c.chave} className="flex flex-col gap-1.5">
          <label htmlFor={`arena-${c.campo}`} className="text-xs text-mu">
            {c.rotulo}
          </label>
          <input
            id={`arena-${c.campo}`}
            ref={(el) => void (campos.current[c.campo] = el)}
            // a chave refaz o campo quando o valor salvo muda
            key={config[c.chave]}
            type="number"
            inputMode="numeric"
            min={c.min}
            max={c.max}
            step={1}
            defaultValue={config[c.chave]}
            aria-describedby={`arena-${c.campo}-ajuda`}
            className={cx(campoBase, 'num w-[120px]')}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            onBlur={(e) => {
              const texto = e.target.value.trim()
              const n = Number(texto)
              if (texto && n === config[c.chave]) return
              if (!texto || !Number.isInteger(n) || n < c.min || n > c.max) {
                e.target.value = String(config[c.chave])
                avisar('erro', `${c.rotulo}: use um número inteiro de ${c.min} a ${c.max}.`)
                return
              }
              void salvarConfig({ [c.chave]: n })
            }}
          />
          <span id={`arena-${c.campo}-ajuda`} className="text-xs leading-normal text-mu">
            {c.ajuda}
          </span>
        </div>
      ))}
    </Cartao>
  )
}

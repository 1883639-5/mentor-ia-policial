// O edital da pessoa nas outras telas: o que ele informa, e o atalho para completar o que falta.
import { useEffect, useState } from 'react'
import type { EditalDaPessoa } from '@pf/core-engine'
import { useEstado } from '../../estado'
import { usePerfis } from '../../perfil'
import { Botao } from '../ui'

/** null nos concursos do app e enquanto carrega. */
export function useEditalDaPessoa(): EditalDaPessoa | null {
  const { config, avisar } = useEstado()
  const { atual } = usePerfis()
  const [edital, setEdital] = useState<EditalDaPessoa | null>(null)
  useEffect(() => {
    if (!atual.daPessoa) return setEdital(null)
    void window.pf.concursoDaPessoa?.ler().then((r) => (r.ok ? setEdital(r.valor.edital) : avisar('erro', r.erro)))
  }, [atual.daPessoa, atual.id, config, avisar])
  return edital
}

export function AtalhoCorrigir() {
  const { abrirOutroConcurso } = useEstado()
  return (
    <Botao tamanho="sm" className="self-start" onClick={() => abrirOutroConcurso('corrigir')}>
      Corrigir edital
    </Botao>
  )
}

// SPEC 5 — edital como dado: blocos, disciplinas e níveis. Tópicos entram quando o edital oficial for transcrito.
import { useEffect, useState } from 'react'
import type { Bloco } from '../../../shared/canais'
import { pf } from '../api'
import { Cartao, Titulo } from '../componentes/ui'
import { useEstado } from '../estado'
import { LegendaNiveis, SeletorNivel } from './Onboarding'

export function Edital() {
  const { disciplinas, config, avisar, recarregar } = useEstado()
  const [blocos, setBlocos] = useState<Bloco[]>([])

  useEffect(() => {
    void pf('editalLer')
      .then((e) => setBlocos(e.blocos))
      .catch((e) => avisar('erro', (e as Error).message))
  }, [avisar])

  const mudarNivel = async (id: string, n: number) => {
    try {
      await pf('niveisSalvar', { [id]: n })
      await recarregar()
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }

  return (
    <>
      <Titulo sobre={`EDITAL · VERSÃO ${(config?.editalVersao ?? '').toUpperCase()}`}>Edital</Titulo>
      <p className="m-0 max-w-[760px] text-sm text-mu">
        Versão provisória: os blocos e as disciplinas seguem as pastas do curso, e os itens estimados por disciplina ainda precisam ser conferidos. Os tópicos aparecem aqui quando o edital oficial for transcrito e revisado.
      </p>
      {blocos.map((b) => {
        const ds = disciplinas.filter((d) => d.bloco === b.id)
        return (
          <Cartao key={b.id} className="flex flex-col px-5 pt-4 pb-2">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 font-titulo text-base font-bold">Bloco {b.id}</h2>
              <span className="num text-xs text-mu">{b.itens} itens</span>
            </div>
            <LegendaNiveis />
            <table className="placar w-full text-sm">
              <thead>
                <tr className="text-xs text-mu">
                  <th scope="col" className="w-[55%] border-b border-bd py-2 text-left font-semibold">
                    Disciplina
                  </th>
                  <th scope="col" className="w-[15%] border-b border-bd py-2 text-right font-semibold">
                    Itens estimados
                  </th>
                  <th scope="col" className="w-[30%] border-b border-bd py-2 text-right font-semibold">
                    Nível
                  </th>
                </tr>
              </thead>
              <tbody>
                {ds.map((d) => (
                  <tr key={d.id}>
                    <th scope="row" className="border-b border-bd py-1.5 text-left font-medium">
                      {d.nome}
                    </th>
                    <td className="num border-b border-bd py-1.5 text-right">{d.itensEstimados}</td>
                    <td className="border-b border-bd py-1.5">
                      <div className="flex justify-end">
                        <SeletorNivel nome={d.nome} valor={d.nivelEfetivo} onChange={(n) => void mudarNivel(d.id, n)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Cartao>
        )
      })}
    </>
  )
}

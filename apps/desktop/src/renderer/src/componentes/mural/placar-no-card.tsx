// SPEC 6.43 — o placar anotado no card do cronômetro, quando o bloco termina em bateria.
import { CAUSAS, mudarPlacar, somarBaterias, type BateriaAnotada, type Causa } from '@pf/core-engine'
import { useId, useState } from 'react'
import { apararPlacar, comBaterias, comPlacar, destino, resumoDasBaterias } from '../../cronometro'
import { useEstado } from '../../estado'
import { useFormato } from '../../formato-tela'
import { relogio } from '../../formato'
import { JanelaDaBateria } from '../baterias-do-estudo'
import { CausasDoErro } from '../causas-do-erro'
import { Contador } from '../contador'
import { useLeituraDoCrono } from '../leitura-do-crono'
import { Botao } from '../ui'

const CAMPOS = [
  { campo: 'certas', rotulo: 'Certas', cor: 'text-ok-tx' },
  { campo: 'erradas', rotulo: 'Erradas', cor: 'text-al-tx' },
  { campo: 'brancos', rotulo: 'Branco', cor: 'text-mu' }
] as const

/** Teoria + questões, ou Questões com mais de uma bateria: o resumo e a janela que já existe no Cronômetro. */
function Lista() {
  const { crono, setCrono, disciplinas } = useEstado()
  const { leitura } = useLeituraDoCrono(crono)
  const [janela, setJanela] = useState(false)
  return (
    <div className="flex flex-col gap-1.5">
      <span className="num text-xs font-semibold" aria-live="polite">
        {resumoDasBaterias(crono.baterias)}
      </span>
      <Botao tamanho="sm" onClick={() => setJanela(true)} className="self-start toque:min-h-11">
        + Bateria
      </Botao>
      {janela && (
        <JanelaDaBateria
          materia={disciplinas.find((d) => d.id === crono.disciplinaId)?.nome ?? ''}
          tempo={relogio(leitura.mostradorSeg)}
          baterias={crono.baterias}
          onChange={(baterias) => setCrono((c) => comBaterias(c, baterias))}
          onFechar={() => setJanela(false)}
        />
      )}
    </div>
  )
}

export function PlacarNoCard() {
  const { crono, setCrono } = useEstado()
  const [porQue, setPorQue] = useState(false)
  const computador = useFormato() === 'computador'
  const id = useId()
  if (destino(crono) !== 'bateria') return null
  if (crono.misto || crono.baterias.length > 1) return <Lista />

  const placar = somarBaterias(crono.baterias)
  const total = placar.certas + placar.erradas + placar.brancos
  const causas = Object.fromEntries(CAUSAS.map((c) => [c, placar.causas[c] ?? 0])) as Record<Causa, number>
  const gravar = (f: (b: BateriaAnotada) => BateriaAnotada) => setCrono((c) => comPlacar(c, f(somarBaterias(c.baterias))))
  // os motivos não passam do número de erradas
  const gravarCausas = (novas: Record<Causa, number>) => gravar((b) => (CAUSAS.reduce((t, c) => t + novas[c], 0) > b.erradas ? b : { ...b, causas: novas }))

  return (
    <div className="flex flex-col gap-1.5" data-placar>
      <div className={computador ? 'grid grid-cols-3 gap-1.5' : 'grid grid-cols-1 gap-1.5'}>
        {CAMPOS.map((x) => (
          <Contador key={x.campo} id={`${id}-${x.campo}`} rotulo={x.rotulo} cor={x.cor} valor={placar[x.campo]} onChange={(n) => gravar((b) => mudarPlacar(b, x.campo, n))} onFim={() => setCrono(apararPlacar)} desenho={computador ? 'empilhado' : 'linha'} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-mu">
        <span className="num" aria-live="polite">
          {total} {total === 1 ? 'questão' : 'questões'}
        </span>
        {placar.erradas > 0 && (
          <button type="button" aria-expanded={porQue} onClick={() => setPorQue((v) => !v)} className="cursor-pointer border-0 bg-transparent p-0 text-xs text-tx underline toque:min-h-11">
            Por que errei
          </button>
        )}
      </div>
      {porQue && placar.erradas > 0 && <CausasDoErro causas={causas} onChange={gravarCausas} umaColuna />}
    </div>
  )
}

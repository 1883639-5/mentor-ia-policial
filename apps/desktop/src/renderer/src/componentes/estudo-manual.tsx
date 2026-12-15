// Lançamento manual de estudo feito fora do computador (tablet, papel, aula). Só tempo; para questões, use "Registrar bateria".
import { useEffect, useMemo, useState } from 'react'
import type { DisciplinaEdital } from '../../../shared/canais'
import { pf } from '../api'
import { deCampo, horas, paraCampo } from '../formato'
import { useEstado } from '../estado'
import { Modal } from './modal'
import { Botao, campoBase, cx, lerInteiro } from './ui'

const RAPIDOS = [30, 45, 60, 90, 120]

export function EstudoManual({ onFechar, onSalvo }: { onFechar(): void; onSalvo(): void }) {
  const { disciplinas, avisar, navegar, recarregar } = useEstado()
  const agora = useMemo(() => paraCampo(new Date().toISOString()), [])
  const [disciplinaId, setDisciplinaId] = useState(disciplinas[0]?.id ?? '')
  const [topicoId, setTopicoId] = useState('')
  const [quando, setQuando] = useState(agora)
  const [duracao, setDuracao] = useState(60)
  const [topicos, setTopicos] = useState<DisciplinaEdital['topicos']>([])
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    void pf('editalProgresso').then((ds) => setTopicos(ds.find((d) => d.id === disciplinaId)?.topicos ?? []))
  }, [disciplinaId])

  const valido = !!disciplinaId && duracao >= 1 && !!quando
  const salvar = () => {
    if (salvando || !valido) return
    setSalvando(true)
    setErro(null)
    pf('tempoRegistrar', { disciplinaId, ...(topicoId ? { topicoId } : {}), duracaoMin: duracao, iniciadaEm: deCampo(quando), source: 'manual' })
      .then(() => {
        avisar('ok', `Estudo de ${horas(duracao)} lançado.`)
        void recarregar()
        onSalvo()
      })
      .catch((e: Error) => (setErro(e.message), setSalvando(false)))
  }
  const rotulo = 'flex flex-col gap-1.5 text-[13px] text-mu'

  return (
    <Modal titulo="Registrar estudo manual" onFechar={onFechar}>
      <div
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) (e.preventDefault(), salvar())
        }}
        className="flex flex-col gap-4"
      >
        <p className="m-0 -mt-1 text-[13px] leading-normal text-mu">Para o que você estudou fora do computador: tablet, papel, aula. Entra no tempo do dia e da semana, na data em que aconteceu.</p>
        <div className="grid grid-cols-2 gap-3">
          <label className={rotulo}>
            Disciplina
            <select value={disciplinaId} onChange={(e) => (setDisciplinaId(e.target.value), setTopicoId(''))} className={cx(campoBase, 'h-[38px]')}>
              {disciplinas.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                </option>
              ))}
            </select>
          </label>
          <label className={rotulo}>
            Tópico (opcional)
            <select value={topicoId} disabled={topicos.length === 0} onChange={(e) => setTopicoId(e.target.value)} className={cx(campoBase, 'h-[38px] disabled:opacity-60')}>
              <option value="">Sem tópico</option>
              {topicos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.titulo}
                </option>
              ))}
            </select>
          </label>
          <label className={rotulo}>
            Quando estudei (início)
            <input type="datetime-local" value={quando} max={agora} onChange={(e) => e.target.value && setQuando(e.target.value)} className={cx(campoBase, 'num')} />
          </label>
          <label className={rotulo}>
            Duração (min)
            <input type="number" min={1} max={1440} inputMode="numeric" value={duracao} onFocus={(e) => e.target.select()} onChange={(e) => setDuracao(Math.min(1440, lerInteiro(e.target.value)))} className={cx(campoBase, 'num font-bold')} />
          </label>
        </div>
        <div role="group" aria-label="Durações rápidas" className="flex flex-wrap items-center gap-1.5">
          {RAPIDOS.map((m) => (
            <button key={m} type="button" aria-pressed={duracao === m} onClick={() => setDuracao(m)} className={cx('h-[30px] cursor-pointer rounded-md border px-3 text-[13px] font-semibold', duracao === m ? 'border-gold bg-gold-bg text-gold-tx' : 'border-bd bg-transparent text-mu hover:text-tx')}>
              {horas(m)}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => (onFechar(), navegar('bateria'))} className="cursor-pointer self-start border-0 bg-transparent p-0 text-[13px] text-fed-tx underline">
          Resolveu questões? Registre como bateria, com placar e causas dos erros.
        </button>
        {erro && (
          <p role="alert" className="m-0 rounded-lg border border-al bg-al-bg px-3 py-2 text-[13px] text-tx">
            {erro}
          </p>
        )}
        <div className="flex items-center justify-end gap-2.5">
          <span className="flex-1 text-xs text-mu">Ctrl Enter salva · Esc fecha</span>
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" onClick={salvar} disabled={salvando || !valido}>
            Lançar estudo
          </Botao>
        </div>
      </div>
    </Modal>
  )
}

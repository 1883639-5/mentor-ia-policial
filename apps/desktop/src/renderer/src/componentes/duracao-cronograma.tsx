// Etapa B, tarefas 10 e 11 (SPEC 6.16): a duração do cronograma, de 7 a 30 dias. Escolha reaproveitada pelo assistente (passo Período).
import { datasEntre, DIAS_CRONOGRAMA, somarDias } from '@pf/core-engine'
import { useEffect, useState } from 'react'
import type { SemanaCompleta } from '../../../shared/canais'
import { pf } from '../api'
import { diaMes } from '../calendario'
import { useEstado } from '../estado'
import { Modal } from './modal'
import { Botao, campoBase, cx, lerInteiro } from './ui'

const ATALHOS = [7, 15, 20, 30]

/** Atalhos (7, 15, 20 e 30), campo livre de 7 a 30 e a data em que o cronograma acaba. `inicio` é o dia em que começa. */
export function EscolhaDias({ valor, onChange, inicio }: { valor: number; onChange(n: number): void; inicio: string }) {
  const valido = Number.isInteger(valor) && valor >= DIAS_CRONOGRAMA.min && valor <= DIAS_CRONOGRAMA.max
  const fim = valido ? somarDias(inicio, valor - 1) : null
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Duração do cronograma" className="flex flex-wrap items-center gap-2">
        {ATALHOS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={valor === n}
            onClick={() => onChange(n)}
            className={cx('h-10 min-w-[84px] cursor-pointer rounded border font-semibold', valor === n ? 'border-gold bg-gold text-sobre-gold' : 'border-bd2 bg-sf text-tx hover:bg-hv')}
          >
            {n} dias
          </button>
        ))}
        <label className="inline-flex items-center gap-2 text-[13px] text-mu">
          Outro
          <input type="number" min={DIAS_CRONOGRAMA.min} max={DIAS_CRONOGRAMA.max} value={valor || ''} onChange={(e) => onChange(lerInteiro(e.target.value))} className={cx(campoBase, 'num h-10 w-[74px] font-semibold')} />
          dias
        </label>
      </div>
      <p className="num m-0 text-sm" aria-live="polite">
        {fim ? `De ${diaMes(inicio)} a ${diaMes(fim)}. Avaliação e próximo cronograma em ${diaMes(somarDias(fim, 1))}.` : `O cronograma vai de ${DIAS_CRONOGRAMA.min} a ${DIAS_CRONOGRAMA.max} dias.`}
      </p>
    </div>
  )
}

/** "Mudar a duração": vale a partir do próximo, ou encerra o atual e começa outro hoje. */
export function DuracaoCronograma({ s, onFechar, onNovo }: { s: Pick<SemanaCompleta, 'semanaInicio' | 'fim' | 'hoje' | 'metaId'>; onFechar(): void; onNovo(nova: SemanaCompleta): void }) {
  const { avisar } = useEstado()
  const total = datasEntre(s.semanaInicio, s.fim).length
  const [dias, setDias] = useState(total)
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    let vivo = true
    void pf('planejamentoLer').then((p) => vivo && setDias(p.padrao.dias))
    return () => {
      vivo = false
    }
  }, [])
  useEffect(() => {
    if (!confirmar) return
    const t = setTimeout(() => setConfirmar(false), 6000)
    return () => clearTimeout(t)
  }, [confirmar])

  const dia = Math.min(total, Math.max(1, datasEntre(s.semanaInicio, s.hoje > s.fim ? s.fim : s.hoje).length))
  const decorridos = s.hoje > s.semanaInicio ? datasEntre(s.semanaInicio, somarDias(s.hoje, -1)).length : 0
  const avalia = decorridos >= DIAS_CRONOGRAMA.min
  const valido = Number.isInteger(dias) && dias >= DIAS_CRONOGRAMA.min && dias <= DIAS_CRONOGRAMA.max

  const aPartirDoProximo = () => {
    setOcupado(true)
    void pf('cronogramaDuracao', dias)
      .then(() => (avisar('ok', `O próximo cronograma terá ${dias} dias. O atual segue até ${diaMes(s.fim)}.`), onFechar()))
      .catch((e: Error) => avisar('erro', e.message))
      .finally(() => setOcupado(false))
  }
  const encerrar = () => {
    if (!confirmar) return setConfirmar(true)
    setOcupado(true)
    void pf('cronogramaEncerrar', dias)
      .then((nova) => (avisar('ok', `Cronograma encerrado. O novo vai de ${diaMes(nova.semanaInicio)} a ${diaMes(nova.fim)}.`), onNovo(nova)))
      .catch((e: Error) => avisar('erro', e.message))
      .finally(() => setOcupado(false))
  }

  return (
    <Modal titulo="Mudar a duração" onFechar={onFechar} largura={560}>
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm text-mu">
          O cronograma atual está no dia {dia} de {total}, de {diaMes(s.semanaInicio)} a {diaMes(s.fim)}.
        </p>
        <EscolhaDias valor={dias} onChange={setDias} inicio={s.hoje} />
        <div className="flex flex-wrap gap-2">
          <Botao variante="primario" disabled={!valido || ocupado} onClick={aPartirDoProximo}>
            Valer a partir do próximo
          </Botao>
          <Botao variante={confirmar ? 'perigo' : 'secundario'} disabled={!valido || ocupado} onClick={encerrar}>
            {confirmar ? 'Confirmar: encerrar hoje' : 'Encerrar e começar outro'}
          </Botao>
        </div>
        <p className="m-0 text-[13px] leading-snug text-mu">
          {avalia
            ? `Se encerrar agora, estes ${decorridos} dias serão avaliados pelo Coruja e o novo cronograma começa hoje, com ${dias} dias.`
            : decorridos > 0
              ? `Se encerrar agora, estes ${decorridos} ${decorridos === 1 ? 'dia não será avaliado' : 'dias não serão avaliados'}: a avaliação pede ${DIAS_CRONOGRAMA.min} dias ou mais.`
              : 'Hoje é o primeiro dia deste cronograma: se encerrar agora, ele não será avaliado.'}
        </p>
      </div>
    </Modal>
  )
}

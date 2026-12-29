// SPEC 6.39 — os campos de páginas e observação, usados em todos os registros de estudo, e o "Da última vez".
import { useEffect, useState } from 'react'
import { MAX_OBSERVACAO, type AnotacaoGravada } from '@pf/core-engine'
import type { UltimaAnotacao } from '../../../shared/canais'
import { camposDe, contaDoIntervalo, textoPaginas, textoUltima, type CamposDaAnotacao } from '../anotacao-textos'
import { pf } from '../api'
import { Botao, campoBase, cx, Segmentado } from './ui'

const CHAVE_MODO = 'anotacao.modo'

function modoGuardado(): CamposDaAnotacao['modo'] {
  try {
    return localStorage.getItem(CHAVE_MODO) === 'quantidade' ? 'quantidade' : 'intervalo'
  } catch {
    return 'intervalo'
  }
}

/** A forma usada por último (De X a Y ou só a quantidade) volta escolhida, neste aparelho. */
export function useAnotacao(inicial?: AnotacaoGravada): [CamposDaAnotacao, (c: CamposDaAnotacao) => void] {
  const [campos, setCampos] = useState(() => camposDe(inicial ?? null, modoGuardado()))
  const mudar = (c: CamposDaAnotacao) => {
    if (c.modo !== campos.modo)
      try {
        localStorage.setItem(CHAVE_MODO, c.modo)
      } catch {
        // sem armazenamento, só não lembra da forma
      }
    setCampos(c)
  }
  return [campos, mudar]
}

const PAGINA = cx(campoBase, 'num w-24')

export function CamposAnotacao({ valor, onChange, comPaginas, continuar }: { valor: CamposDaAnotacao; onChange(c: CamposDaAnotacao): void; comPaginas: boolean; continuar?: number | null }) {
  const conta = contaDoIntervalo(valor)
  const caixa = (campo: 'de' | 'ate' | 'quantas', rotulo: string, dica: string) => (
    <input type="number" min={1} inputMode="numeric" aria-label={rotulo} placeholder={dica} value={valor[campo]} onChange={(e) => onChange({ ...valor, [campo]: e.target.value })} className={PAGINA} />
  )
  return (
    <>
      {comPaginas && (
        <div className="flex flex-col gap-2">
          <Segmentado
            rotulo="Páginas lidas (opcional)"
            opcoes={[
              { v: 'intervalo', r: 'De X a Y' },
              { v: 'quantidade', r: 'Só a quantidade' }
            ]}
            valor={valor.modo}
            onChange={(modo) => onChange({ ...valor, modo })}
          />
          {valor.modo === 'intervalo' ? (
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-mu">
              {caixa('de', 'Da página', 'de')}
              <span>a</span>
              {caixa('ate', 'Até a página', 'até')}
              <span aria-live="polite" className={cx('num', conta.erro ? 'font-semibold text-al-tx' : 'text-mu')}>
                {conta.texto}
              </span>
              {!!continuar && (
                <Botao tamanho="sm" onClick={() => onChange({ ...valor, de: String(continuar) })}>
                  Continuar da {continuar}
                </Botao>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[13px] text-mu">
              {caixa('quantas', 'Quantidade de páginas', 'quantas')}
              <span>páginas</span>
            </div>
          )}
        </div>
      )}
      <label className="flex flex-col gap-1.5 text-xs text-mu">
        Observação (opcional)
        <textarea
          rows={2}
          maxLength={MAX_OBSERVACAO}
          placeholder="Onde parou, o que rever, o que ficou de dúvida…"
          value={valor.observacao}
          onChange={(e) => onChange({ ...valor, observacao: e.target.value })}
          className={cx(campoBase, 'h-auto py-2')}
        />
      </label>
    </>
  )
}

/** As páginas e a observação de um registro já feito, abaixo da linha dele. */
export function AnotacaoDaSessao({ a }: { a: AnotacaoGravada }) {
  const paginas = textoPaginas(a)
  return (
    <>
      {paginas && <span className="block text-gold-tx">{paginas}</span>}
      {a.observacao && <span className="block whitespace-pre-line">{a.observacao}</span>}
    </>
  )
}

/** "Da última vez": a anotação anterior do assunto (ou da matéria, sem tópico). Sem resultado, não desenha nada. */
export function UltimaVez({ disciplinaId, topicoId, onUltima, className }: { disciplinaId: string; topicoId: string | null; onUltima?(u: UltimaAnotacao | null): void; className?: string }) {
  const [ultima, setUltima] = useState<UltimaAnotacao | null>(null)
  useEffect(() => {
    let valeu = true
    const receber = (u: UltimaAnotacao | null) => {
      if (!valeu) return
      setUltima(u)
      onUltima?.(u)
    }
    receber(null)
    if (disciplinaId)
      void pf('anotacaoUltima', disciplinaId, topicoId)
        .then(receber)
        .catch(() => {})
    return () => {
      valeu = false
    }
    // onUltima muda a cada desenho de quem chama; o que manda é o assunto
  }, [disciplinaId, topicoId])
  if (!ultima) return null
  const [rotulo, onde] = textoUltima(ultima).split(/: (.*)/s)
  return (
    <p className={cx('m-0 min-w-0 rounded-lg border border-bd bg-sf2 px-3 py-2 text-[13px] [overflow-wrap:anywhere]', className)}>
      <strong>{rotulo}</strong> <span className="whitespace-pre-line">{onde}</span>
      {ultima.observacao && ultima.paginas !== null && <span className="mt-1 block whitespace-pre-line text-mu">“{ultima.observacao}”</span>}
    </p>
  )
}

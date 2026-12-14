// Aviso de reforço criado (SPEC 6.2 e 6.8), na Bateria e nos Simulados. Prévia da Fase 2 aprovada.
import { REGRAS_REFORCO } from '@pf/core-engine'
import { X } from 'lucide-react'
import type { ReforcoCriado } from '../../../shared/canais'
import { useEstado } from '../estado'
import { prazoBR, prazoCurtoBR } from '../formato'
import { Botao, Cartao, cx } from './ui'

const CHIP = { intenso: 'bg-al text-sobre-al', medio: 'bg-al-bg text-al-tx border border-al', leve: 'bg-neutro-bg text-tx' } as const

function Fechar({ onFechar }: { onFechar(): void }) {
  return (
    <button type="button" aria-label="Fechar aviso" onClick={onFechar} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-mu hover:bg-bg hover:text-tx">
      <X size={16} aria-hidden />
    </button>
  )
}

/** Depois de salvar uma bateria abaixo da régua. */
export function AvisoReforco({ r, onFechar }: { r: ReforcoCriado; onFechar(): void }) {
  const { disciplinas, navegar } = useEstado()
  const regra = REGRAS_REFORCO[r.nivel]
  const nome = disciplinas.find((d) => d.id === r.disciplinaId)?.nome ?? ''
  return (
    <section aria-label="Reforço gerado" role="status" className="flex flex-col gap-2.5 rounded-[10px] border border-al bg-al-bg p-[18px]">
      <div className="flex items-center gap-2.5">
        <span className="rounded-full bg-al px-2 py-0.5 text-[11px] font-semibold text-sobre-al">Reforço {regra.nome}</span>
        <strong className="flex-1 font-titulo text-base">
          {nome} · {regra.duracaoMin} min
        </strong>
        <Fechar onFechar={onFechar} />
      </div>
      <p className="m-0 text-sm leading-normal">
        {r.novo ? `Bateria abaixo da régua. Prazo de ${regra.horas} h: ` : 'Juntou com o reforço que já estava aberto. Agora o prazo vai '}
        <strong className="text-al-tx">até {prazoBR(r.expiresAt)}</strong>. {r.novo ? 'Já entrou na sua semana, hoje.' : ''}
      </p>
      <p className="m-0 text-[13px] leading-normal text-mu">
        O que fazer: {regra.conteudo.toLowerCase()}. Se outra bateria baixa do mesmo tópico vier antes, os dois se juntam: fica o nível mais alto e o prazo mais curto.
      </p>
      <Botao variante="primario" className="self-start" onClick={() => navegar('semana')}>
        Ver na semana
      </Botao>
    </section>
  )
}

/** Depois de lançar um simulado: reforços para a semana seguinte. */
export function AvisoReforcosSimulado({ lista, onFechar }: { lista: ReforcoCriado[]; onFechar(): void }) {
  const { disciplinas } = useEstado()
  const nome = (id: string) => disciplinas.find((d) => d.id === id)?.nome ?? id
  return (
    <Cartao aria-label="Reforços do simulado" role="status" className="flex flex-col px-[18px] pt-3.5 pb-1.5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 font-titulo text-base font-bold">Reforços para a próxima semana</h2>
        <Fechar onFechar={onFechar} />
      </div>
      {lista.length === 0 ? (
        <p className="m-0 py-2.5 text-sm text-mu">Nenhum reforço: as disciplinas com 8 itens ou mais ficaram na régua.</p>
      ) : (
        <>
          <p className="m-0 pb-2.5 text-[13px] leading-normal text-mu">O prazo de cada um conta a partir da próxima segunda, 00:00, e eles esperam na bandeja da Semana. Quando já havia um reforço aberto da disciplina, os dois se juntam e vale o prazo mais curto.</p>
          {lista.map((r) => (
            <div key={r.id} className="flex items-center gap-3 border-t border-bd py-2.5">
              <span className="min-w-0 flex-1 text-sm font-semibold">
                {nome(r.disciplinaId)}
                {!r.novo && <span className="ml-2 text-xs font-normal text-mu">juntou com o aberto</span>}
              </span>
              <span className={cx('w-[68px] rounded-full px-2 py-0.5 text-center text-[11px] font-semibold', CHIP[r.nivel])}>{REGRAS_REFORCO[r.nivel].nome}</span>
              <span className="num w-[170px] text-right text-xs text-mu">até {prazoCurtoBR(r.expiresAt)}</span>
            </div>
          ))}
        </>
      )}
      <p className="m-0 border-t border-bd py-2.5 text-xs text-mu">Disciplinas com menos de 8 itens no simulado não geram reforço: o placar é curto demais para decidir.</p>
    </Cartao>
  )
}

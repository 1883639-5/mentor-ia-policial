// Aviso de reforço criado (SPEC 6.2 e 6.8), na Bateria e nos Simulados. Prévia da Fase 2 aprovada.
import { REGRAS_REFORCO, diaDaSemana, falaDaBateria, regrasDoReforco } from '@pf/core-engine'
import { ArrowRight, X } from 'lucide-react'
import type { FalsoDominio, ReforcoCriado } from '../../../shared/canais'
import { useEstado } from '../estado'
import { useFormato } from '../formato-tela'
import { hojeISO, prazoBR, prazoCurtoBR } from '../formato'
import { DIAS_LONGOS } from '../itens'
import { Mentor, useNivelMentor } from './mentor'
import { Botao, Cartao, cx } from './ui'

const CHIP = { intenso: 'bg-al text-sobre-al', medio: 'bg-al-bg text-al-tx border border-al', leve: 'bg-neutro-bg text-tx' } as const

function Fechar({ onFechar }: { onFechar(): void }) {
  return (
    <button type="button" aria-label="Fechar aviso" onClick={onFechar} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-mu hover:bg-hv hover:text-tx">
      <X size={16} aria-hidden />
    </button>
  )
}

/** Depois de salvar uma bateria abaixo da régua. */
export function AvisoReforco({ r, onFechar }: { r: ReforcoCriado; onFechar(): void }) {
  const { disciplinas, navegar } = useEstado()
  const nivel = useNivelMentor()
  const regra = regrasDoReforco(nivel)[r.nivel]
  const nome = disciplinas.find((d) => d.id === r.disciplinaId)?.nome ?? ''
  return (
    <section aria-label="Reforço gerado" role="status" className="flex flex-col gap-2.5 rounded border border-al bg-al-bg p-[18px]">
      <div className="flex items-center gap-2.5 celular:flex-wrap">
        <span className="quadro h-14 rounded">
          <Mentor expressao={r.nivel === 'intenso' ? 'bravo' : 'cobrando'} />
        </span>
        <span className="rounded bg-al px-2 py-0.5 text-[11px] font-semibold text-sobre-al">Reforço {regra.nome}</span>
        <strong className="flex-1 font-titulo text-base">
          {nome} · {regra.duracaoMin} min
        </strong>
        <Fechar onFechar={onFechar} />
      </div>
      <p className="m-0 text-sm leading-normal">
        {r.novo ? `Bateria abaixo da régua. Prazo de ${regra.horas} h: ` : 'Juntou com o reforço que já estava aberto. Agora o prazo vai '}
        <strong className="text-al-tx">até {prazoBR(r.expiresAt)}</strong>. {r.novo ? 'Já entrou no seu cronograma, hoje.' : ''}
      </p>
      <p className="m-0 text-[13px] leading-normal text-mu">
        O que fazer: {regra.conteudo.toLowerCase()}. Se outra bateria baixa do mesmo tópico vier antes, os dois se juntam: fica o nível mais alto e o prazo mais curto.
      </p>
      <Botao variante="primario" className="self-start" onClick={() => navegar('semana')}>
        Ver no cronograma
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
          <p className="m-0 pb-2.5 text-[13px] leading-normal text-mu">O prazo de cada um conta a partir do próximo domingo, 00:00, e eles esperam na bandeja do Cronograma. Quando já havia um reforço aberto da disciplina, os dois se juntam e vale o prazo mais curto.</p>
          {lista.map((r) => (
            <div key={r.id} className="flex items-center gap-3 border-t border-bd py-2.5 celular:flex-wrap celular:gap-y-1">
              <span className="min-w-0 flex-1 text-sm font-semibold">
                {nome(r.disciplinaId)}
                {!r.novo && <span className="ml-2 text-xs font-normal text-mu">juntou com o aberto</span>}
              </span>
              <span className={cx('w-[68px] rounded px-2 py-0.5 text-center text-[11px] font-semibold', CHIP[r.nivel])}>{REGRAS_REFORCO[r.nivel].nome}</span>
              <span className="num w-[170px] text-right text-xs text-mu celular:w-auto">até {prazoCurtoBR(r.expiresAt)}</span>
            </div>
          ))}
        </>
      )}
      <p className="m-0 border-t border-bd py-2.5 text-xs text-mu">Disciplinas com menos de 8 itens no simulado não geram reforço: o placar é curto demais para decidir.</p>
    </Cartao>
  )
}

/** Depois de uma bateria que mudou o nível efetivo (SPEC 6.3). Prévia da Fase 3 aprovada. */
export function AvisoFalsoDominio({ fd, onFechar, onNova }: { fd: FalsoDominio; onFechar(): void; onNova(): void }) {
  const { navegar } = useEstado()
  const toque = useFormato() !== 'computador'
  const rebaixou = fd.tipo === 'rebaixar'
  const acoes = rebaixou
    ? [
        {
          rotulo: 'Mapeamento',
          chip: 'bg-gold-bg text-gold-tx',
          titulo: fd.mapeamento?.data ? `60 min ${fd.mapeamento.data === hojeISO() ? 'hoje' : `${diaDaSemana(fd.mapeamento.data) >= 5 ? 'no' : 'na'} ${DIAS_LONGOS[diaDaSemana(fd.mapeamento.data)]}`}, Indispensável` : '60 min na bandeja, Indispensável',
          detalhe: fd.mapeamento?.data ? 'Se faltou espaço no dia, um bloco da mesma disciplina foi para a bandeja.' : `O cronograma está cheio: ${toque ? 'mova' : 'arraste'} o bloco para o dia que preferir.`
        },
        ...(fd.reforco
          ? [{ rotulo: 'Reforço Intenso', chip: 'bg-al text-sobre-al', titulo: `30 min, até ${prazoCurtoBR(fd.reforco.expiresAt)}`, detalhe: 'Reler o material e fazer questões. Já está no seu cronograma.' }]
          : []),
        { rotulo: 'Próxima meta', chip: 'bg-neutro-bg text-tx', titulo: `Mais blocos de ${fd.disciplina}`, detalhe: `O nível ${fd.para} pesa mais na distribuição do próximo cronograma.` }
      ]
    : []
  return (
    <section aria-label={rebaixou ? 'Falso domínio' : 'Nível recuperado'} role="status" className={cx('flex flex-col gap-3.5 rounded-xl border p-5', rebaixou ? 'border-al bg-al-bg' : 'border-ok bg-ok-bg')}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={cx('rounded px-2.5 py-0.5 text-[11px] font-semibold', rebaixou ? 'bg-al text-sobre-al' : 'bg-ok text-sobre-al')}>{rebaixou ? 'Falso domínio' : 'Nível recuperado'}</span>
        <strong className="font-titulo text-lg">{fd.disciplina}</strong>
        <span className="num ml-auto flex items-center gap-2 text-base font-bold">
          <span className="text-mu">nível {fd.de}</span>
          <ArrowRight size={18} className={rebaixou ? 'text-al-tx' : 'text-ok-tx'} aria-hidden />
          <span className={rebaixou ? 'text-al-tx' : 'text-ok-tx'}>nível {fd.para}</span>
        </span>
        <Fechar onFechar={onFechar} />
      </div>
      <p className="m-0 text-[15px] leading-normal">
        {fd.motivo}
        {rebaixou ? ' O sistema passa a tratar a disciplina como “sem confiança” até você mostrar o contrário.' : ' O nível efetivo voltou a subir.'}
      </p>
      {acoes.length > 0 && (
        <div className={cx('flex flex-col border-t', rebaixou ? 'border-al' : 'border-bd')}>
          {acoes.map((a) => (
            <div key={a.rotulo} className="flex items-start gap-3 border-b border-bd py-2.5">
              <span className={cx('w-[110px] flex-none rounded py-0.5 text-center text-[11px] font-semibold', a.chip)}>{a.rotulo}</span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <strong className="text-sm">{a.titulo}</strong>
                <span className="text-[13px] leading-snug text-mu">{a.detalhe}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="m-0 text-[13px] leading-normal text-mu">
        {rebaixou ? `Para voltar ao nível ${fd.de}: três baterias seguidas com ${Math.round((fd.limite ?? 0.7) * 100)}% ou mais. ` : ''}Se esta bateria foi lançada por engano, apagá-la desfaz a mudança.
      </p>
      <div className="flex flex-wrap gap-2">
        {rebaixou && (
          <Botao variante="primario" onClick={() => navegar('semana')}>
            Ver no cronograma
          </Botao>
        )}
        <Botao onClick={onNova}>Nova bateria</Botao>
      </div>
    </section>
  )
}

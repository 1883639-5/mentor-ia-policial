// SPEC 4.2 / 6.11 — Briefing básico da Fase 1. Blocos do dia, Arena e reforços chegam com o motor (Fases 2 e 3).
import { Play } from 'lucide-react'
import { useEffect } from 'react'
import type { ResumoBriefing } from '../../../shared/canais'
import { Botao, Cartao, Kbd, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { cabecalhoData, formatarNumero, formatarPct, horas } from '../formato'
import { registrosDoDia } from '../sessoes'

function Coruja() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 4l3 3h8l3-3v9a7 7 0 0 1-14 0z" />
      <circle cx="9" cy="11" r="1.6" />
      <circle cx="15" cy="11" r="1.6" />
      <path d="M11 15l1 1 1-1" />
    </svg>
  )
}

/** Recado sem IA, por regras simples sobre o dia. */
function recado(r: ResumoBriefing): string {
  if (r.minutosHoje === 0) {
    if (r.sequencia > 0) return `Sua sequência é de ${r.sequencia} ${r.sequencia === 1 ? 'dia' : 'dias'}. Estude 30 minutos hoje para mantê-la.`
    return 'Nenhum estudo registrado hoje. Comece com um bloco de foco e registre a bateria ao final.'
  }
  if (r.minutosHoje < 30) return `Faltam ${30 - r.minutosHoje} minutos para o dia contar na sequência.`
  const semAlgumBloco = r.projecao.porBloco.filter((b) => b.AL === null).map((b) => b.id)
  if (semAlgumBloco.length) return `Dia contado. Para a nota projetada ficar completa, faça questões do Bloco ${semAlgumBloco.join(' e do Bloco ')}.`
  return `Dia contado: ${horas(r.minutosHoje)} de estudo. Registre cada bateria para a projeção refletir o seu nível.`
}

export function Briefing() {
  const { resumo, navegar, crono } = useEstado()

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.ctrlKey && (e.target as HTMLElement).tagName === 'BODY') navegar('foco')
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [navegar])

  if (!resumo) return null
  const p = resumo.projecao
  const nRegistros = registrosDoDia(resumo.sessoesHoje).length
  const blocosSemDado = p.porBloco.filter((b) => b.AL === null).length
  const antigo = p.porBloco.some((b) => b.antigo)
  const kpis = [
    {
      rotulo: 'Sequência',
      valor: `${resumo.sequencia} ${resumo.sequencia === 1 ? 'dia' : 'dias'}`,
      cor: resumo.sequencia > 0 ? 'text-ok-tx' : 'text-tx',
      barra: 'bg-ok',
      pct: Math.min(1, resumo.sequencia / 30),
      nota: resumo.minutosHoje >= 30 ? 'hoje já conta' : `hoje: faltam ${30 - resumo.minutosHoje} min`
    },
    { rotulo: 'Estudo hoje', valor: horas(resumo.minutosHoje), cor: 'text-tx', barra: 'bg-gold', pct: Math.min(1, resumo.minutosHoje / 180), nota: `${nRegistros} ${nRegistros === 1 ? 'registro' : 'registros'}` },
    {
      rotulo: 'Nota líquida projetada',
      valor: blocosSemDado === p.porBloco.length ? '—' : formatarNumero(p.total),
      cor: 'text-gold-tx',
      barra: 'bg-gold',
      pct: Math.max(0, p.total / p.itensProva),
      nota: blocosSemDado === p.porBloco.length ? 'sem baterias nos blocos' : `de ${p.itensProva} · ${blocosSemDado ? `${blocosSemDado} bloco(s) sem dados` : antigo ? 'há dado antigo' : '28 dias'}`
    },
    {
      rotulo: 'Semana',
      valor: formatarPct(resumo.progressoSemana),
      cor: 'text-fed-tx',
      barra: 'bg-fed',
      pct: Math.min(1, resumo.progressoSemana ?? 0),
      nota: `${horas(resumo.minutosSemana)} de ${horas(resumo.metaSemanaMin)}`
    }
  ]

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="num text-xs font-medium tracking-[1.5px] text-mu">{cabecalhoData(new Date())}</span>
          <h1 className="m-0 font-titulo text-[32px] font-extrabold tracking-[-0.6px]">Ordem do dia</h1>
        </div>
        <Botao variante="primario" tamanho="lg" onClick={() => navegar('foco')}>
          <Play size={16} fill="currentColor" aria-hidden />
          {crono.iniciadaEm ? 'Voltar ao bloco' : 'Iniciar missão'}
          <Kbd className="border-0 text-sobre-gold opacity-75">Enter</Kbd>
        </Botao>
      </header>

      <Cartao aria-label="Recado do Inspetor Coruja" className="flex items-center gap-3.5 px-[18px] py-3.5">
        <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-gold-bg text-gold-tx">
          <Coruja />
        </div>
        <p className="m-0 text-sm leading-normal">
          <strong className="text-gold-tx">Inspetor Coruja:</strong> {recado(resumo)}
        </p>
      </Cartao>

      <div className="grid grid-cols-3 gap-4">
        <Cartao className="col-span-2 flex flex-col gap-1 px-[18px] pt-[18px] pb-2">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="m-0 font-titulo text-base font-bold">Blocos obrigatórios</h2>
            <span className="num text-xs font-medium text-mu">meta semanal: em breve</span>
          </div>
          <div className="flex flex-col items-start gap-3 border-t border-bd py-5">
            <p className="m-0 max-w-[520px] text-sm leading-normal text-mu">
              Os blocos do dia serão escolhidos pela meta semanal, que chega com o motor da mentoria. Até lá, escolha a disciplina no cronômetro e registre a bateria ao concluir.
            </p>
            <div className="flex gap-2">
              <Botao onClick={() => navegar('foco')}>Abrir cronômetro</Botao>
              <Botao variante="fantasma" onClick={() => navegar('bateria')}>
                Registrar bateria
              </Botao>
            </div>
          </div>
        </Cartao>

        <div className="flex flex-col gap-4">
          <Cartao className="flex flex-col gap-2.5 p-[18px]">
            <h2 className="m-0 font-titulo text-base font-bold">Arena</h2>
            <p className="m-0 text-sm text-mu">Os flashcards e a revisão do dia chegam com a Arena.</p>
          </Cartao>
          <Cartao className="flex flex-col gap-2.5 p-[18px]">
            <h2 className="m-0 font-titulo text-base font-bold">Reforços a vencer</h2>
            <p className="m-0 text-sm text-mu">Os reforços são criados pelo motor da mentoria a partir das suas baterias abaixo da régua.</p>
          </Cartao>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Cartao key={k.rotulo} className="flex flex-col gap-2 p-4">
            <span className="text-xs text-mu">{k.rotulo}</span>
            <span className={cx('num text-2xl font-bold tracking-[-0.5px]', k.cor)}>{k.valor}</span>
            <div className="h-1 rounded-sm bg-bd" aria-hidden>
              <div className={cx('h-1 rounded-sm', k.barra)} style={{ width: `${k.pct * 100}%` }} />
            </div>
            <span className="text-xs text-mu">{k.nota}</span>
          </Cartao>
        ))}
      </div>

      <Cartao className="flex flex-col p-5 pb-2">
        <h2 className="m-0 mb-2 font-titulo text-base font-bold">Projeção por bloco</h2>
        {p.porBloco.map((b) => (
          <div key={b.id} className="flex items-center gap-4 border-t border-bd py-2.5 text-sm">
            <span className="w-24 font-medium">Bloco {b.id}</span>
            <span className="num flex-1 text-[13px] text-mu">{b.itens} itens</span>
            <span className="num w-28 text-right text-[13px]">{b.AL === null ? 'sem dados' : `${formatarPct(b.AL)} líquido`}</span>
            <span className="num w-24 text-right font-bold">{b.projetada === null ? '—' : `${formatarNumero(b.projetada)} pts`}</span>
            <span className={cx('w-24 text-right text-xs', b.antigo ? 'text-al-tx' : 'text-mu')}>{b.antigo ? 'dado antigo' : b.AL === null ? '' : 'últimos 28 dias'}</span>
          </div>
        ))}
      </Cartao>
    </>
  )
}

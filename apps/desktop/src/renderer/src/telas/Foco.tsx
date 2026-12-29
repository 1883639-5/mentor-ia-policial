// SPEC 4.3 — cronômetro de foco (avulso na Fase 1; a meta da Fase 2 passa a abrir o bloco do dia).
import { Check, FileText, FolderOpen, Maximize, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { diaDeEstudo, lerCronometro, somarBaterias, somarMinutos } from '@pf/core-engine'
import { tempoRegistrado } from '../baixa-textos'
import { JanelaDaBateria } from '../componentes/baterias-do-estudo'
import { useBaixa } from '../componentes/baixa'
import { pf } from '../api'
import { recursos } from '../recursos'
import { MostradorDoCronometro, SeletorMostrador } from '../componentes/mostrador'
import { prepararSom } from '../componentes/sinal-de-fim'
import { TelaCheia } from '../componentes/tela-cheia'
import { CamposDoCronometro, NOME_DO_MODO, SeletorModo } from '../componentes/escolha-do-cronometro'
import { materiaExcluida, rotuloDoBloco } from '../componentes/extras/contas'
import { EstudoManual } from '../componentes/estudo-manual'
import { JanelaRevisoes } from '../componentes/marcar-revisoes'
import { PalavraDoCoruja } from '../componentes/palavra-do-coruja'
import { CampoReforco, SeletorTipo, useReforcosAbertos } from '../componentes/seletor-tipo'
import { acionarVisto, comEscolhas, destino, escolherTipo, espacoLigaRelogio, legendaDoCronometro, nomeDaOpcao, novoBloco, OPCOES_CRONOMETRO, opcaoDoCrono, pararParaRegistrar, resumoDasBaterias, ROTULO_DO_BOTAO, trocarMateria } from '../cronometro'
import { Botao, Cartao, Kbd, campoBase, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { horaSP, horas, relogio } from '../formato'
import type { PreferenciasCronometro } from '../preferencias-cronometro'
import { registrosDoDia } from '../sessoes'

export function Foco() {
  const { crono, setCrono, prefCrono, setPrefCrono, disciplinas, resumo, navegar, setPreBateria, avisar, recarregar } = useEstado()
  const [agora, setAgora] = useState(Date.now())
  const [manual, setManual] = useState(false)
  // 6.4: o que acabou de ser gravado, para marcar as revisões
  const [revisar, setRevisar] = useState<Omit<Parameters<typeof JanelaRevisoes>[0], 'onFechar'> | null>(null)
  const { reforcos, reler } = useReforcosAbertos()
  const { avisarEstudo } = useBaixa()
  const [cheia, setCheia] = useState(false)
  // 6.42: a janela das baterias do estudo misto; aberta da tela cheia, volta para ela ao fechar
  const [janela, setJanela] = useState<'anotar' | 'ver' | null>(null)
  const voltarACheia = useRef(false)
  const fecharJanela = () => {
    setJanela(null)
    if (voltarACheia.current) (voltarACheia.current = false), setCheia(true)
  }
  const botaoCheia = useRef<HTMLDivElement>(null)
  const sairDaCheia = () => {
    setCheia(false)
    // o foco volta para quem abriu
    requestAnimationFrame(() => botaoCheia.current?.querySelector('button')?.focus())
  }
  const leitura = lerCronometro(crono, agora)
  const { situacao } = leitura
  // o tempo anda no estudo e no descanso
  const correndo = situacao === 'estudando' || situacao === 'descansando'
  const descansa = situacao === 'descansando' || situacao === 'esperando'
  const comecou = crono.iniciadaEm !== null

  useEffect(() => {
    if (!correndo) return
    const reler = (): void => setAgora(Date.now())
    reler()
    const t = setInterval(reler, 250)
    // ao voltar para a aba, sem esperar o próximo passo
    document.addEventListener('visibilitychange', reler)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', reler)
    }
  }, [correndo])

  // a matéria guardada no aparelho pode ter sido excluída em outro
  const excluida = materiaExcluida(disciplinas, crono.disciplinaId)
  useEffect(() => {
    const primeira = disciplinas[0]?.id
    if (!primeira) return
    if (!crono.disciplinaId) setCrono((c) => ({ ...c, disciplinaId: primeira }))
    // parado numa excluída, o select mostraria a primeira e o registro iria para a excluída
    else if (excluida && !comecou) setCrono((c) => ({ ...c, ...trocarMateria(c, primeira, []) }))
  }, [crono.disciplinaId, disciplinas, excluida, comecou, setCrono])

  const legenda = legendaDoCronometro(crono, leitura)
  const disciplina = disciplinas.find((d) => d.id === crono.disciplinaId)
  const daMateria = (reforcos ?? []).filter((r) => r.disciplinaId === crono.disciplinaId)
  const semReforco = reforcos !== null && daMateria.length === 0
  const anotadas = crono.baterias.length
  const questoes = somarBaterias(crono.baterias)
  const nomeDoTipo = nomeDaOpcao(opcaoDoCrono(crono))
  const tipoNaCheia = anotadas ? `${nomeDoTipo} · ${anotadas} ${anotadas === 1 ? 'bateria' : 'baterias'}, ${questoes.certas + questoes.erradas + questoes.brancos} questões` : nomeDoTipo

  // Zerar e depois de registrar: o tempo vai embora, as escolhas ficam
  const zerado = (c: typeof crono) => novoBloco(c, prefCrono)

  /** Toda ação relê o relógio: sem isso a tela só muda no próximo quarto de segundo. */
  const mudarCrono = (f: (c: typeof crono, t: number) => typeof crono) => {
    const t = Date.now()
    prepararSom()
    setAgora(t)
    setCrono((c) => f(c, t))
  }
  const iniciarOuPausar = () => mudarCrono((c, t) => acionarVisto(c, situacao, t))

  const escolher = (mudanca: Partial<PreferenciasCronometro>) => {
    setPrefCrono(mudanca)
    setCrono((c) => comEscolhas(c, prefCrono, mudanca))
  }

  const concluir = async () => {
    const minutos = Math.round(lerCronometro(crono, Date.now()).estudadoMs / 60_000)
    if (!crono.iniciadaEm) return
    if (excluida) return avisar('erro', 'Escolha outra matéria antes de concluir o bloco.')
    if (minutos < 1) return avisar('erro', 'Menos de 1 minuto: nada a registrar. Use "Zerar" para descartar.')
    const para = destino(crono)
    if (para === 'falta_reforco') return avisar('erro', 'Escolha o reforço antes de concluir o bloco.')
    if (para === 'bateria' && crono.misto) {
      setPreBateria({ disciplinaId: crono.disciplinaId, duracaoMin: minutos, iniciadaEm: crono.iniciadaEm, source: 'cronometro', misto: true, placar: somarBaterias(crono.baterias), blocoId: crono.blocoId ?? null })
      setCrono((c) => pararParaRegistrar(c, Date.now()))
      navegar('bateria')
      return
    }
    if (para === 'bateria') {
      const reforco = crono.tipo === 'reforco' ? daMateria.find((r) => r.itemId === crono.reforcoId) : undefined
      setPreBateria({ disciplinaId: crono.disciplinaId, duracaoMin: minutos, iniciadaEm: crono.iniciadaEm, source: 'cronometro', tipo: crono.tipo, blocoId: crono.blocoId ?? null, ...(crono.tipo === 'reforco' ? { metaItemId: crono.reforcoId, topicoId: reforco?.topicoId ?? null } : {}) })
      setCrono((c) => pararParaRegistrar(c, Date.now()))
      navegar('bateria')
      return
    }
    const gravado = { disciplina: disciplina?.nome ?? '', disciplinaId: crono.disciplinaId, tipo: crono.tipo, minutos, diaEstudo: diaDeEstudo(crono.iniciadaEm) }
    try {
      if (para === 'reforco') {
        const r = await pf('blocoRegistrar', { itemId: crono.reforcoId!, minutos, terminou: false, iniciadaEm: crono.iniciadaEm, source: 'cronometro' })
        avisar('ok', `${horas(minutos)} no reforço de ${disciplina?.nome ?? ''}.${r.concluido ? ' Reforço concluído.' : ` Faltam ${r.pendenteMin} min.`}`)
        setRevisar({ ...gravado, sessaoId: r.sessaoId, topicoId: daMateria.find((x) => x.itemId === crono.reforcoId)?.topicoId ?? null })
        // o próximo bloco não herda o reforço: volta ao padrão
        setCrono((c) => novoBloco({ ...c, tipo: 'questoes', reforcoId: null, abrirBateria: true }, prefCrono))
        reler()
      } else {
        const s = await pf('tempoRegistrar', { disciplinaId: crono.disciplinaId, duracaoMin: minutos, iniciadaEm: crono.iniciadaEm, tipo: crono.tipo, blocoId: crono.blocoId ?? null })
        avisarEstudo(tempoRegistrado(disciplina?.nome ?? '', minutos), s.baixa)
        setRevisar({ ...gravado, sessaoId: s.id, topicoId: null, baixa: s.baixa })
        setCrono(zerado)
      }
      await recarregar()
    } catch (e) {
      // o tempo continua no cronômetro: a pessoa escolhe outro reforço ou outro tipo
      avisar('erro', (e as Error).message)
      reler()
    }
  }

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const alvoEl = e.target as HTMLElement
      const janela = !!document.querySelector('[role="dialog"]')
      if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey && !janela && !e.repeat && !['INPUT', 'SELECT', 'TEXTAREA'].includes(alvoEl.tagName)) {
        e.preventDefault()
        setCheia(true)
      }
      if (e.code === 'Space' && espacoLigaRelogio(alvoEl as HTMLInputElement, janela)) {
        e.preventDefault()
        iniciarOuPausar()
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  })

  const sessoes = registrosDoDia(resumo?.sessoesHoje ?? [])
  const nomeArquivo = crono.arquivo?.split(/[\\/]/).pop()

  return (
    <div className="flex flex-wrap gap-6">
      <Cartao aria-label="Bloco em andamento" className="flex flex-[3_1_420px] flex-col items-center justify-center gap-[22px] rounded-xl p-8 celular:min-w-0 celular:basis-full celular:p-4">
        <div className="flex w-full max-w-[420px] flex-col items-center gap-3 text-center">
          {comecou ? (
            <>
              <span className="rounded bg-fed-bg px-2.5 py-[3px] text-[11px] font-semibold text-fed-tx">{NOME_DO_MODO[crono.modo]} · Bloco avulso</span>
              {excluida ? (
                // o tempo já contado fica: só muda a matéria que o recebe
                <label className="flex w-full flex-col gap-1.5 text-left text-xs text-mu">
                  A matéria deste tempo foi excluída. Escolha outra para registrar.
                  <select value="" onChange={(e) => setCrono((c) => ({ ...c, ...trocarMateria(c, e.target.value, reforcos ?? []) }))} className={cx(campoBase, 'font-medium')}>
                    <option value="" disabled>
                      Escolha a matéria
                    </option>
                    {disciplinas.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nome}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <h1 className="m-0 font-titulo text-[26px] font-extrabold tracking-[-0.4px]">{disciplina?.nome}</h1>
              )}
            </>
          ) : (
            <>
              <SeletorModo valor={crono.modo} onChange={(modo) => escolher({ modo })} />
              <CamposDoCronometro
                modo={crono.modo}
                minutos={crono}
                disciplinaId={crono.disciplinaId}
                disciplinas={disciplinas}
                onDisciplina={(id) => setCrono((c) => ({ ...c, ...trocarMateria(c, id, reforcos ?? []) }))}
                onMinutos={(campo, v) => escolher({ [campo]: v })}
              />
            </>
          )}
          {disciplina && <span className="text-sm text-mu">{rotuloDoBloco(disciplina)}</span>}
          <SeletorTipo
            tipos={OPCOES_CRONOMETRO}
            valor={opcaoDoCrono(crono)}
            onChange={(o) => setCrono((c) => ({ ...c, ...escolherTipo(o, c.disciplinaId, reforcos ?? []) }))}
            desligados={anotadas ? OPCOES_CRONOMETRO.filter((o) => o !== 'misto') : semReforco ? ['reforco'] : []}
            {...(anotadas ? { aviso: 'Remova as baterias anotadas para trocar o tipo.' } : {})}
          />
          {crono.tipo === 'reforco' && daMateria.length > 0 && <CampoReforco reforcos={daMateria} valor={crono.reforcoId ?? ''} onChange={(id) => setCrono((c) => ({ ...c, reforcoId: id }))} />}
        </div>

        <MostradorDoCronometro mostrador={prefCrono.mostrador} leitura={leitura} modo={crono.modo} />
        <p className="num m-0 text-center text-[13.5px] text-mu">
          <b className="text-tx">{legenda.forte}</b>
          {legenda.resto}
        </p>
        {crono.misto && comecou && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 text-[13px]">
            <span className="num font-semibold" aria-live="polite">{resumoDasBaterias(crono.baterias)}</span>
            {anotadas > 0 && (
              <Botao tamanho="sm" onClick={() => setJanela('ver')} className="toque:h-11">
                Ver
              </Botao>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2.5 celular:w-full">
          <SeletorMostrador valor={prefCrono.mostrador} onChange={(mostrador) => setPrefCrono({ mostrador })} />
          <div ref={botaoCheia} className="celular:w-full">
            <Botao tamanho="sm" onClick={() => setCheia(true)} className="toque:h-11 celular:w-full">
              <Maximize size={14} aria-hidden /> Tela cheia <Kbd className="toque:hidden">F</Kbd>
            </Botao>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2.5 celular:w-full celular:flex-col">
          {comecou && (
            <Botao
              key="zerar"
              variante="fantasma"
              tamanho="lg"
              onClick={() => {
                const tambem = anotadas === 0 ? '' : anotadas === 1 ? ' A bateria anotada também sai.' : ` As ${anotadas} baterias anotadas também saem.`
                if (window.confirm(`Zerar o cronômetro? O tempo não será registrado.${tambem}`)) setCrono(zerado)
              }}
              {...(crono.misto ? { className: 'celular:order-last' } : {})}
            >
              <RotateCcw size={14} aria-hidden /> Zerar
            </Botao>
          )}
          {situacao === 'encerrado' ? (
            // chaves próprias: o botão focado sai da tela, e um Espaço a mais não conclui o bloco
            [5, 10].map((minutos) => (
              <Botao key={`mais${minutos}`} tamanho="lg" onClick={() => mudarCrono((c, t) => somarMinutos(c, minutos, t))}>
                +{minutos} min
              </Botao>
            ))
          ) : (
            <Botao key="principal" tamanho="lg" variante={!comecou || descansa ? 'primario' : 'secundario'} onClick={iniciarOuPausar} disabled={!crono.disciplinaId}>
              {situacao === 'estudando' ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
              {ROTULO_DO_BOTAO[situacao]} <Kbd className={cx('toque:hidden', (!comecou || descansa) && 'border-0 text-sobre-gold opacity-75')}>Espaço</Kbd>
            </Botao>
          )}
          {crono.misto && comecou && (
            <Botao key="bateria" tamanho="lg" onClick={() => setJanela('anotar')} className="celular:order-first">
              + Bateria
            </Botao>
          )}
          {comecou && (
            <Botao key="concluir" variante={descansa ? 'secundario' : 'primario'} tamanho="lg" onClick={() => void concluir()}>
              <Check size={15} strokeWidth={2.4} aria-hidden /> Concluir bloco
            </Botao>
          )}
        </div>
        {!crono.misto && (
          <label className="flex items-center gap-2 text-[13px] text-mu">
            <input type="checkbox" checked={crono.abrirBateria} onChange={(e) => setCrono((c) => ({ ...c, abrirBateria: e.target.checked }))} className="h-4 w-4 accent-gold" />
            Ao concluir, abrir o registro de bateria
          </label>
        )}
        <label className="flex items-center gap-2 text-[13px] text-mu">
          <input type="checkbox" checked={prefCrono.som} onChange={(e) => setPrefCrono({ som: e.target.checked })} className="h-4 w-4 accent-gold" />
          Som ao terminar
        </label>
      </Cartao>

      <aside className="flex flex-[2_1_280px] flex-col gap-4 celular:min-w-0 celular:basis-full">
        {recursos().abrirArquivo && (
        <Cartao className="flex flex-col gap-3 p-[18px]">
          <h2 className="m-0 font-titulo text-[15px] font-bold">Material do bloco</h2>
          {crono.arquivo ? (
            <div className="flex items-center gap-2.5">
              <FileText size={20} strokeWidth={1.8} className="shrink-0 text-mu" aria-hidden />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[13px] font-semibold" title={crono.arquivo}>
                  {nomeArquivo}
                </span>
                <span className="truncate text-xs text-mu">{crono.arquivo}</span>
              </div>
            </div>
          ) : (
            <p className="m-0 text-[13px] text-mu">Escolha o PDF que você vai estudar neste bloco para abri-lo daqui.</p>
          )}
          <div className="flex gap-2">
            {crono.arquivo && (
              <Botao className="flex-1" onClick={() => void pf('abrirArquivo', crono.arquivo!).catch((e) => avisar('erro', (e as Error).message))}>
                Abrir PDF
              </Botao>
            )}
            <Botao
              className="flex-1"
              onClick={async () => {
                try {
                  const a = await pf('escolherArquivo', 'Material do bloco')
                  if (a) setCrono((c) => ({ ...c, arquivo: a }))
                } catch (e) {
                  avisar('erro', (e as Error).message)
                }
              }}
            >
              <FolderOpen size={14} aria-hidden /> {crono.arquivo ? 'Trocar' : 'Escolher material'}
            </Botao>
          </div>
        </Cartao>
        )}

        <Cartao className="flex flex-col gap-1 p-[18px]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="m-0 font-titulo text-[15px] font-bold">Sessão de hoje</h2>
            <Botao tamanho="sm" onClick={() => setManual(true)}>
              Lançar estudo manual
            </Botao>
          </div>
          {sessoes.length === 0 && <p className="m-0 border-t border-bd py-3 text-[13px] text-mu">Nada registrado hoje ainda.</p>}
          {sessoes.map((s) => (
            <div key={s.id} className="flex items-center gap-3 border-t border-bd py-2.5">
              <span className="num w-11 text-xs font-medium text-mu">{horaSP(s.iniciadaEm)}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[13px] font-semibold">{s.titulo}</span>
                <span className="text-xs text-mu">
                  {s.detalhe}{s.duracaoMin ? ` · ${horas(s.duracaoMin)}` : ''}
                </span>
              </div>
              <span className="text-[11px] font-bold text-ok-tx">Feito</span>
            </div>
          ))}
        </Cartao>

        <PalavraDoCoruja registros={resumo?.sessoesHoje.length} />
      </aside>
      {manual && <EstudoManual onFechar={() => setManual(false)} onSalvo={() => setManual(false)} />}
      {cheia && (
        <TelaCheia
          crono={crono}
          leitura={leitura}
          mostrador={prefCrono.mostrador}
          materia={excluida ? 'Matéria excluída' : (disciplina?.nome ?? '')}
          tipo={tipoNaCheia}
          {...(crono.misto && comecou
            ? {
                onBateria: () => {
                  voltarACheia.current = true
                  setCheia(false)
                  setJanela('anotar')
                }
              }
            : {})}
          onAcionar={iniciarOuPausar}
          onConcluir={() => {
            // fecha antes de concluir, para a janela de revisões ou a bateria aparecer
            setCheia(false)
            void concluir()
          }}
          onSair={sairDaCheia}
        />
      )}
      {janela && (
        <JanelaDaBateria
          materia={disciplina?.nome ?? ''}
          tempo={relogio(Math.floor(leitura.estudadoMs / 1000))}
          baterias={crono.baterias}
          inicio={janela}
          onChange={(baterias) => setCrono((c) => ({ ...c, baterias }))}
          onFechar={fecharJanela}
        />
      )}
      {revisar && <JanelaRevisoes {...revisar} onFechar={() => setRevisar(null)} />}
    </div>
  )
}

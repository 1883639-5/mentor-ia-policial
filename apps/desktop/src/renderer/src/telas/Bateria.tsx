// SPEC 4.3 — registro de bateria com as 6 causas e a Calculadora Cebraspe (6.1); 6.21 — formato de questão (prévia perfis/p5).
import { CAUSAS, NOMES_CAUSAS, NOMES_CLASSIFICACAO, calcularBateria, comentarioDaBateria, diaDeEstudo, temPaginas, type Causa, type Fala, type Formato } from '@pf/core-engine'
import { useEffect, useRef, useState } from 'react'
import type { FalsoDominio, ReforcoCriado, TopicoEdital } from '../../../shared/canais'
import { useBaixa } from '../componentes/baixa'
import { pf } from '../api'
import { FalaDoMentor, useNivelMentor } from '../componentes/mentor'
import { AvisoFalsoDominio, AvisoReforco } from '../componentes/reforco'
import { Botao, CampoContagem, Cartao, Kbd, Segmentado, Titulo, campoBase, cx, lerInteiro } from '../componentes/ui'
import { CRONOMETRO_VAZIO, useEstado } from '../estado'
import { useFormato } from '../formato-tela'
import { dataCurta, deCampo, formatarPct, horaSP, paraCampo } from '../formato'
import { nomeDoFormato, usePerfis } from '../perfil'
import { nomeDaCalculadora } from '../textos'
import { anotacaoDe, camposDe, erroDaAnotacao } from '../anotacao-textos'
import { CamposAnotacao, useAnotacao } from '../componentes/anotacao'
import { reforcoDaTela, tipoDaTela, novoBloco } from '../cronometro'
import { materiaExcluida, oAssuntoOuNenhum } from '../componentes/extras/contas'
import { erroDaEscolha, MarcarRevisoes, pedidoDe, SEM_REVISOES, useMarcadas } from '../componentes/marcar-revisoes'
import { avisoMarcadas, avisoSaem } from '../revisoes-textos'

type Gabarito = 'apos_cada' | 'ao_final' | 'nao_consultou'
const ZERO_CAUSAS = (): Record<Causa, number> => Object.fromEntries(CAUSAS.map((c) => [c, 0])) as Record<Causa, number>

function Contador({ id, rotulo, cor, valor, onChange }: { id: string; rotulo: string; cor: string; valor: number; onChange(n: number): void }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-bd bg-sf2 p-3 toque:p-1">
      <label htmlFor={id} className={cx('text-xs font-semibold', cor)}>
        {rotulo}
      </label>
      <div className="flex items-center gap-1.5 toque:flex-wrap toque:gap-0.5">
        <button type="button" aria-label={`Diminuir ${rotulo.toLowerCase()}`} onClick={() => onChange(Math.max(0, valor - 1))} className="h-11 w-8 cursor-pointer rounded-md border border-bd bg-transparent text-lg font-bold text-tx hover:bg-sf toque:flex-1">
          −
        </button>
        <input
          id={id}
          type="number"
          min={0}
          inputMode="numeric"
          value={valor}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onChange(lerInteiro(e.target.value))}
          className="num h-11 min-w-0 flex-1 rounded-md border border-bd bg-sf text-center text-[22px] font-bold text-tx toque:order-first toque:basis-full"
        />
        <button type="button" aria-label={`Aumentar ${rotulo.toLowerCase()}`} onClick={() => onChange(valor + 1)} className="h-11 w-8 cursor-pointer rounded-md border border-bd bg-transparent text-lg font-bold text-tx hover:bg-sf toque:flex-1">
          +
        </button>
      </div>
    </div>
  )
}

export function Bateria() {
  const { disciplinas, preBateria, setPreBateria, setCrono, avisar, recarregar, resumo, navegar, config, prefCrono } = useEstado()
  const { avisarEstudo } = useBaixa()
  const { atual } = usePerfis()
  const toque = useFormato() !== 'computador'
  const [formato, setFormato] = useState<Formato>(atual.formato)
  const [disciplinaId, setDisciplinaId] = useState(preBateria?.disciplinaId ?? '')
  const [duracao, setDuracao] = useState(preBateria?.duracaoMin ?? 30)
  const [agoraCampo] = useState(() => paraCampo(new Date().toISOString()))
  const [quando, setQuando] = useState<string | null>(null) // null = "agora"; preenchido quando o estudo foi em outro momento
  const [C, setC] = useState(0)
  const [E, setE] = useState(0)
  const [B, setB] = useState(0)
  const [revisou, setRevisou] = useState<'sim' | 'nao'>('nao')
  const [gabarito, setGabarito] = useState<Gabarito>('ao_final')
  const [causas, setCausas] = useState(ZERO_CAUSAS)
  const [salvando, setSalvando] = useState(false)
  const [reforco, setReforco] = useState<ReforcoCriado | null>(null)
  const [comentario, setComentario] = useState<Fala | null>(null)
  const nivelMentor = useNivelMentor()
  const [falso, setFalso] = useState<FalsoDominio | null>(null)
  // os avisos ficam no alto, e quem salvou está rolado no formulário (no celular, lá embaixo)
  const avisos = useRef<HTMLDivElement>(null)
  useEffect(() => {
    avisos.current?.scrollIntoView({ block: 'start' })
  }, [falso, reforco, comentario])
  const [topicoId, setTopicoId] = useState('')
  const [topicos, setTopicos] = useState<TopicoEdital[]>([])
  // 6.4: revisões a marcar junto da bateria
  const [escolha, setEscolha] = useState(SEM_REVISOES)
  const [anotacao, setAnotacao] = useAnotacao()
  const [registrada, setRegistrada] = useState(0)
  const marcadas = useMarcadas(disciplinaId, topicoId || null, registrada)
  const diaEstudo = diaDeEstudo(preBateria?.iniciadaEm ?? (quando ? deCampo(quando) : new Date()))
  // 6.39: páginas só quando a bateria vem de um estudo que não é do tipo Questões
  const tipoDaBateria = tipoDaTela(preBateria, disciplinaId)
  const comPaginas = !!tipoDaBateria && temPaginas(tipoDaBateria)

  // Último assunto pré-selecionado (meta de 15 s por registro).
  useEffect(() => {
    // a que veio do cronômetro pode ter sido excluída em outro aparelho: o select mostraria outra
    if (disciplinaId && !materiaExcluida(disciplinas, disciplinaId)) return
    void pf('ultimaDisciplina').then((id) => setDisciplinaId(id ?? disciplinas[0]?.id ?? ''))
  }, [disciplinaId, disciplinas])

  useEffect(() => {
    document.getElementById('campo-C')?.focus()
  }, [])

  // Tópicos da disciplina escolhida (vazio até o edital oficial ser transcrito).
  useEffect(() => {
    setTopicoId(preBateria && preBateria.disciplinaId === disciplinaId ? (preBateria.topicoId ?? '') : '')
    let vale = true // a resposta da matéria anterior não mexe no assunto desta
    void pf('editalProgresso')
      .then((e) => {
        if (!vale) return
        const lista = e.find((d) => d.id === disciplinaId)?.topicos ?? []
        setTopicos(lista)
        // o assunto do card pode ter sido excluído: o select mostraria "Sem tópico" e o registro iria com ele
        setTopicoId((id) => oAssuntoOuNenhum(lista, id))
      })
      .catch(() => vale && setTopicos([]))
    return () => void (vale = false)
  }, [disciplinaId])

  const N = C + E + B
  const r = N > 0 ? calcularBateria({ certas: C, erradas: E, brancos: B }, undefined, formato) : null
  const soma = Object.values(causas).reduce((a, b) => a + b, 0)
  const causasOk = soma === E
  const textoCausas = E === 0 ? 'nenhuma errada' : causasOk ? `${soma} de ${E} classificadas` : soma < E ? `faltam ${E - soma} de ${E}` : `${soma - E} a mais que as erradas`
  const pode = N > 0 && causasOk && !!disciplinaId && !salvando

  const salvar = async () => {
    if (!pode) {
      if (N === 0) avisar('erro', 'Informe certas, erradas ou em branco.')
      else if (!causasOk) avisar('erro', `Classifique as ${E} erradas nas causas (agora: ${soma}).`)
      return
    }
    const falta = erroDaAnotacao(anotacao, comPaginas) ?? erroDaEscolha(escolha, diaDeEstudo(new Date()), marcadas)
    if (falta) {
      avisar('erro', falta)
      return
    }
    setSalvando(true)
    try {
      const metaItemId = reforcoDaTela(preBateria, disciplinaId)
      const tipo = tipoDaTela(preBateria, disciplinaId)
      const pedido = pedidoDe(escolha, diaEstudo, diaDeEstudo(new Date()), marcadas)
      const anotado = anotacaoDe(anotacao, comPaginas)
      const res = await pf('bateriaRegistrar', {
        disciplinaId,
        ...(topicoId ? { topicoId } : {}),
        certas: C,
        erradas: E,
        brancos: B,
        revisouAntes: revisou === 'sim',
        gabarito,
        causas,
        duracaoMin: duracao,
        formato,
        ...(preBateria ? { iniciadaEm: preBateria.iniciadaEm, source: preBateria.source } : { source: 'manual' as const, ...(quando ? { iniciadaEm: deCampo(quando) } : {}) }),
        ...(tipo ? { tipo } : {}),
        ...(metaItemId ? { metaItemId } : {}),
        // 6.38: o bloco do cronômetro vale enquanto a matéria for a mesma
        ...(preBateria?.blocoId && preBateria.disciplinaId === disciplinaId ? { blocoId: preBateria.blocoId } : {}),
        ...(pedido ? { revisoes: pedido } : {}),
        ...(anotado ? { anotacao: anotado } : {})
      })
      const nome = disciplinas.find((d) => d.id === disciplinaId)?.nome ?? ''
      const salva = res.resultado.formato === 'me' ? `Bateria de ${nome} salva: acerto de ${formatarPct(res.resultado.AL)} (${res.resultado.L} de ${res.resultado.N}).` : `Bateria de ${nome} salva: nota líquida ${res.resultado.L} em ${res.resultado.N}.`
      avisarEstudo(pedido ? `${salva} ${avisoMarcadas(pedido.datas.length)}` : salva, res.baixa)
      setEscolha(SEM_REVISOES)
      setAnotacao(camposDe(null, anotacao.modo))
      setRegistrada((v) => v + 1)
      setReforco(res.falsoDominio?.tipo === 'rebaixar' ? null : res.reforco)
      setFalso(res.falsoDominio)
      setComentario(
        comentarioDaBateria({
          nivel: nivelMentor,
          disciplina: nome,
          desempenho: res.resultado.AL,
          regua: res.resultado.formato === 'me' ? (config?.reguaMe ?? 0.7) : (config?.regua ?? 0.6),
          reforco: !!res.reforco,
          rebaixou: res.falsoDominio?.tipo === 'rebaixar'
        })
      )
      if (res.blocoErro) avisar('erro', `A bateria foi salva, mas o card não foi concluído: ${res.blocoErro}`)
      if (preBateria) {
        setPreBateria(null)
        if (preBateria.source === 'cronometro') setCrono(() => novoBloco({ ...CRONOMETRO_VAZIO, disciplinaId }, prefCrono))
        if (metaItemId && preBateria.source !== 'cronometro' && !res.blocoErro) navegar('semana')
      }
      setC(0)
      setE(0)
      setB(0)
      setCausas(ZERO_CAUSAS())
      await recarregar()
      // sem rolar: o aviso no alto continua à vista
      document.getElementById('campo-C')?.focus({ preventScroll: true })
    } catch (e) {
      avisar('erro', (e as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault()
        void salvar()
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  })

  const pct = (x: number) => `${N ? (x / N) * 100 : 0}%`
  const corClasse = r?.classificacao === 'agressivo' ? 'bg-al-bg text-al-tx' : r?.classificacao === 'conservador' ? 'bg-gold text-sobre-gold' : 'bg-ok-bg text-ok-tx'
  const baterias = (resumo?.sessoesHoje ?? []).filter((s) => s.certas !== null && s.source !== 'simulado')

  return (
    <>
      <Titulo sub={`${dataCurta(new Date())}${preBateria ? (preBateria.source === 'cronometro' ? ' · do cronômetro' : ' · do calendário') : ''}`}>Registrar bateria</Titulo>
      {(falso || reforco || comentario) && (
        <div ref={avisos} className="flex scroll-mt-4 flex-col gap-4">
          {falso && <AvisoFalsoDominio fd={falso} onFechar={() => setFalso(null)} onNova={() => (setFalso(null), document.getElementById('campo-C')?.focus())} />}
          {reforco && <AvisoReforco r={reforco} onFechar={() => setReforco(null)} />}
          {comentario && <FalaDoMentor fala={comentario} />}
        </div>
      )}

      <div className="grid grid-cols-5 items-start gap-4 celular:grid-cols-1 toque:min-[640px]:max-[999px]:grid-cols-2">
        <Cartao className="col-span-3 flex flex-col gap-[18px] p-5 celular:col-span-1 celular:p-3.5 toque:min-[640px]:max-[999px]:col-span-1 toque:min-[640px]:max-[999px]:p-3.5">
          <div className="grid grid-cols-3 gap-3 celular:grid-cols-1 toque:min-[640px]:max-[999px]:grid-cols-1">
            <label className="flex flex-col gap-1.5 text-xs text-mu">
              Disciplina
              <select value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)} className={cx(campoBase, 'font-medium')}>
                {disciplinas.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nome}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-xs text-mu">
              Tópico (opcional)
              <select value={topicoId} disabled={topicos.length === 0} onChange={(e) => setTopicoId(e.target.value)} className={cx(campoBase, 'font-medium disabled:opacity-60')} title={topicos.length ? undefined : 'Os tópicos entram com o edital oficial'}>
                <option value="">{topicos.length ? 'Sem tópico' : 'Sem tópicos ainda'}</option>
                {topicos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.titulo}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-xs text-mu">
              Duração (min)
              <input type="number" min={0} value={duracao} onFocus={(e) => e.target.select()} onChange={(e) => setDuracao(Math.min(1440, lerInteiro(e.target.value)))} className={cx(campoBase, 'num font-bold')} />
            </label>
          </div>

          <Segmentado
            rotulo="Formato das questões"
            valor={formato}
            onChange={setFormato}
            opcoes={[
              { v: 'ce', r: 'Certo ou Errado' },
              { v: 'me', r: 'Múltipla escolha' }
            ]}
          />

          {!preBateria && (
            <label className="flex flex-col gap-1.5 text-xs text-mu">
              Quando estudei (início) — mude se fez em outro momento, como no tablet
              <input type="datetime-local" value={quando ?? agoraCampo} max={agoraCampo} onChange={(e) => setQuando(e.target.value && e.target.value !== agoraCampo ? e.target.value : null)} className={cx(campoBase, 'num w-[240px] celular:w-full')} />
            </label>
          )}

          <div className="grid grid-cols-3 gap-3 toque:gap-2">
            <Contador id="campo-C" rotulo="Certas" cor="text-ok-tx" valor={C} onChange={setC} />
            <Contador id="campo-E" rotulo="Erradas" cor="text-al-tx" valor={E} onChange={setE} />
            <Contador id="campo-B" rotulo="Em branco" cor="text-mu" valor={B} onChange={setB} />
          </div>
          <p className="m-0 -mt-2 text-[13px] leading-[1.5] text-mu">
            O formato padrão vem do perfil ({atual.sigla} {atual.cargo}: {nomeDoFormato(atual.formato).toLowerCase()}). Mude aqui quando a bateria for de outra banca.
          </p>

          <div className="flex flex-wrap gap-5">
            <Segmentado
              rotulo="Revisei o conteúdo antes?"
              valor={revisou}
              onChange={setRevisou}
              opcoes={[
                { v: 'sim', r: 'Sim' },
                { v: 'nao', r: 'Não' }
              ]}
            />
            <Segmentado
              rotulo="Quando vi o gabarito?"
              valor={gabarito}
              onChange={setGabarito}
              opcoes={[
                { v: 'apos_cada', r: 'Após cada questão' },
                { v: 'ao_final', r: 'Ao final' },
                { v: 'nao_consultou', r: 'Não consultei' }
              ]}
            />
          </div>

          <div role="group" aria-label="Por que você errou?" className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 font-titulo text-[15px] font-bold">Por que você errou?</h2>
              <span aria-live="polite" className={cx('num text-xs font-bold', causasOk ? 'text-ok-tx' : 'text-al-tx')}>
                {textoCausas}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 toque:grid-cols-1">
              {CAUSAS.map((c) => toque ? (
                <div key={c} className="flex items-center justify-between gap-2 rounded-md border border-bd py-1.5 pr-1.5 pl-3">
                  <span className="min-w-0 flex-1 text-[13px]">{NOMES_CAUSAS[c]}</span>
                  <CampoContagem rotulo={NOMES_CAUSAS[c]} valor={causas[c]} onChange={(n) => setCausas((x) => ({ ...x, [c]: n }))} />
                </div>
              ) : (
                <div key={c} className="flex items-center gap-2 rounded-md border border-bd py-1.5 pr-1.5 pl-3">
                  <span className="flex-1 text-[13px]">{NOMES_CAUSAS[c]}</span>
                  <button type="button" aria-label={`Diminuir ${NOMES_CAUSAS[c]}`} onClick={() => setCausas((x) => ({ ...x, [c]: Math.max(0, x[c] - 1) }))} className="h-7 w-7 cursor-pointer rounded border border-bd bg-transparent text-tx hover:bg-hv">
                    −
                  </button>
                  <span className="num w-[22px] text-center text-sm font-bold" aria-label={`${NOMES_CAUSAS[c]}: ${causas[c]}`}>
                    {causas[c]}
                  </span>
                  <button type="button" aria-label={`Aumentar ${NOMES_CAUSAS[c]}`} onClick={() => setCausas((x) => ({ ...x, [c]: x[c] + 1 }))} className="h-7 w-7 cursor-pointer rounded border border-bd bg-transparent text-tx hover:bg-hv">
                    +
                  </button>
                </div>
              ))}
            </div>
          </div>

          <CamposAnotacao valor={anotacao} onChange={setAnotacao} comPaginas={comPaginas} />
          <MarcarRevisoes topicoId={topicoId || null} diaEstudo={diaEstudo} marcadas={marcadas} valor={escolha} onChange={setEscolha} />
        </Cartao>

        {formato === 'me' ? (
          <ResultadoME
            C={C}
            N={N}
            acerto={r?.AL ?? null}
            regua={config?.reguaMe ?? 0.7}
            reguaCe={config?.regua ?? 0.6}
            nMin={config?.nMinBateria ?? 10}
            salvando={salvando}
            onSalvar={() => void salvar()}
          />
        ) : (
          <Cartao aria-label={nomeDaCalculadora(atual)} className="col-span-2 flex flex-col gap-4 p-5 celular:col-span-1 celular:p-3.5 toque:min-[640px]:max-[999px]:col-span-1 toque:min-[640px]:max-[999px]:p-3.5">
            <h2 className="m-0 font-titulo text-[15px] font-bold">{nomeDaCalculadora(atual)}</h2>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-mu">Nota líquida (C − E)</span>
              <span className="num text-[56px] leading-[1.05] font-bold tracking-[-2px] text-gold-tx">{C - E}</span>
              <span className="num text-[13px] font-medium text-mu">de {N} itens</span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded bg-bd" aria-hidden>
              <div className="bg-ok" style={{ width: pct(C) }} />
              <div className="bg-al" style={{ width: pct(E) }} />
              <div className="bg-mu" style={{ width: pct(B) }} />
            </div>
            <div className="flex gap-3.5 text-xs text-mu">
              <span>Certas {C}</span>
              <span>Erradas {E}</span>
              <span>Em branco {B}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ['Aproveit. líquido', r ? formatarPct(r.AL) : '—'],
                ['Acerto respondidas', r ? formatarPct(r.TA) : '—'],
                ['Agressividade', r?.IA != null ? r.IA.toFixed(2).replace('.', ',') : '—']
              ].map(([rot, v]) => (
                <div key={rot} className="flex flex-col gap-1 rounded-lg border border-bd bg-sf2 p-2.5">
                  <span className="text-[11px] text-mu">{rot}</span>
                  <span className="num text-lg font-bold">{v}</span>
                </div>
              ))}
            </div>
            {r?.classificacao ? (
              <div className={cx('flex flex-col gap-1.5 rounded-lg px-3.5 py-3', corClasse.split(' ')[0])}>
                <span className={cx('text-[13px] font-bold', corClasse.split(' ')[1])}>{NOMES_CLASSIFICACAO[r.classificacao]}</span>
                <span className="text-[13px] leading-[1.45] text-tx">{r.mensagem}</span>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-bd px-3.5 py-3 text-[13px] text-mu">{N === 0 ? 'Lance o placar para ver a análise.' : r?.mensagem}</div>
            )}
            <Botao variante="primario" tamanho="lg" disabled={salvando} onClick={() => void salvar()}>
              Salvar bateria <Kbd className="border-0 text-sobre-gold opacity-75 toque:hidden">Ctrl Enter</Kbd>
            </Botao>
          </Cartao>
        )}
      </div>

      {baterias.length > 0 && (
        <Cartao className="flex flex-col p-5 pb-2">
          <h2 className="m-0 mb-2 font-titulo text-[15px] font-bold">Baterias de hoje</h2>
          {baterias.map((s) => (
            <div key={s.id} className="flex items-center gap-3 border-t border-bd py-2.5 text-sm celular:flex-wrap celular:gap-y-1">
              <span className="num w-12 text-xs text-mu">{horaSP(s.iniciadaEm)}</span>
              <span className="flex-1 font-medium">{s.disciplina}</span>
              {/* no computador o formato fica na dica do resultado; no toque não há dica */}
              {toque && <span className="text-xs text-mu">{nomeDoFormato(s.formato)}</span>}
              <span className="num text-[13px] text-mu">
                {s.certas} C · {s.erradas} E · {s.brancos} B
              </span>
              <span className="num w-16 text-right font-bold" title={nomeDoFormato(s.formato)}>
                {s.formato === 'me' ? formatarPct((s.certas ?? 0) / Math.max(1, (s.certas ?? 0) + (s.erradas ?? 0) + (s.brancos ?? 0))) : `L ${(s.certas ?? 0) - (s.erradas ?? 0)}`}
              </span>
              <Botao
                variante="fantasma"
                tamanho="sm"
                aria-label={`Excluir bateria de ${s.disciplina} das ${horaSP(s.iniciadaEm)}`}
                onClick={async () => {
                  // 6.4: as revisões marcadas por este registro, ainda por fazer, saem junto
                  const levar = await pf('sessaoPreverEstorno', s.id, null)
                    .then((r) => avisoSaem(r.revisoes))
                    .catch(() => '')
                  if (!window.confirm([`Excluir a bateria de ${s.disciplina} das ${horaSP(s.iniciadaEm)}?`, levar].filter(Boolean).join(' '))) return
                  try {
                    await pf('sessaoExcluir', s.id)
                    await recarregar()
                  } catch (e) {
                    avisar('erro', (e as Error).message)
                  }
                }}
              >
                Excluir
              </Botao>
            </div>
          ))}
        </Cartao>
      )}
    </>
  )
}

/** 6.21: resultado da múltipla escolha: acerto (certas ÷ total) contra a régua própria, sem calculadora de agressividade. */
function ResultadoME({ C, N, acerto, regua, reguaCe, nMin, salvando, onSalvar }: { C: number; N: number; acerto: number | null; regua: number; reguaCe: number; nMin: number; salvando: boolean; onSalvar(): void }) {
  const acima = acerto !== null && acerto >= regua
  const situacao =
    acerto === null ? null : N < nMin ? (
      <>
        <strong className="font-bold text-tx">Poucas questões.</strong> Abaixo de {nMin} a bateria não gera reforço.
      </>
    ) : acima ? (
      <>
        <strong className="font-bold text-ok-tx">Acima da régua.</strong> Sem reforço desta vez.
      </>
    ) : (
      <>
        <strong className="font-bold text-al-tx">Abaixo da régua.</strong> Ao salvar, gera um reforço.
      </>
    )
  return (
    <Cartao aria-label="Resultado" className="col-span-2 flex flex-col gap-4 p-5 celular:col-span-1 celular:p-3.5 toque:min-[640px]:max-[999px]:col-span-1 toque:min-[640px]:max-[999px]:p-3.5">
      <h2 className="m-0 font-titulo text-[15px] font-bold">Resultado</h2>
      <div className="flex flex-col gap-0.5">
        <span className="num text-[56px] leading-[1.05] font-bold tracking-[-2px] text-tx">{acerto === null ? '—' : formatarPct(acerto).replace(',0%', '%')}</span>
        <span className="num text-[13px] font-medium text-mu">
          de acerto · {C} de {N}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="relative h-2.5 rounded bg-bd" aria-hidden>
          <div className={cx('h-full rounded', acima ? 'bg-ok' : 'bg-al')} style={{ width: `${Math.min(100, (acerto ?? 0) * 100)}%` }} />
          <div className="absolute -top-1 h-[18px] w-0.5 bg-tx" style={{ left: `calc(${regua * 100}% - 1px)` }} />
        </div>
        <div className="flex justify-between text-xs text-mu">
          <span className="num">0%</span>
          <span>
            régua da múltipla escolha: <strong className="num font-bold text-tx">{formatarPct(regua).replace(',0%', '%')}</strong>
          </span>
          <span className="num">100%</span>
        </div>
      </div>
      {situacao ? <p className="m-0 text-[13px] leading-[1.45] text-tx">{situacao}</p> : <div className="rounded-lg border border-dashed border-bd px-3.5 py-3 text-[13px] text-mu">Lance o placar para ver o acerto.</div>}
      <p className="m-0 text-[13px] leading-[1.5] text-mu">
        Na múltipla escolha o erro não desconta: o acerto é certas ÷ total, e o em branco conta no total. A régua dela fica em Configurações, separada da de Certo ou Errado ({formatarPct(reguaCe).replace(',0%', '%')} líquido).
      </p>
      <Botao variante="primario" tamanho="lg" disabled={salvando} onClick={onSalvar}>
        Salvar bateria <Kbd className="border-0 text-sobre-gold opacity-75 toque:hidden">Ctrl Enter</Kbd>
      </Botao>
    </Cartao>
  )
}

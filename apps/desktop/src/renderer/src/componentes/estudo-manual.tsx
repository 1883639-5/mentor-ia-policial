// Lançamento manual de estudo feito fora do computador (tablet, papel, aula). Só tempo, com o tipo de estudo;
// para questões, use "Registrar bateria". Com "Teoria + questões" (SPEC 6.42), esta janela não grava: leva à tela de bateria.
import { useEffect, useMemo, useState } from 'react'
import { continuarDe, diaDeEstudo, temPaginas } from '@pf/core-engine'
import type { DisciplinaEdital, UltimaAnotacao } from '../../../shared/canais'
import { anotacaoDe, erroDaAnotacao } from '../anotacao-textos'
import { CamposAnotacao, UltimaVez, useAnotacao } from './anotacao'
import { useBaixa } from './baixa'
import { pf } from '../api'
import { OPCOES_MANUAIS, type OpcaoDeTipo } from '../cronometro'
import { deCampo, horas, paraCampo } from '../formato'
import { useEstado } from '../estado'
import { avisoMarcadas } from '../revisoes-textos'
import { erroDaEscolha, MarcarRevisoes, pedidoDe, SEM_REVISOES, useMarcadas } from './marcar-revisoes'
import { Modal } from './modal'
import { CampoReforco, SeletorTipo, useReforcosAbertos } from './seletor-tipo'
import { Botao, campoBase, cx, lerInteiro } from './ui'

const RAPIDOS = [30, 45, 60, 90, 120]

export function EstudoManual({ onFechar, onSalvo }: { onFechar(): void; onSalvo(): void }) {
  const { disciplinas, avisar, navegar, recarregar, setPreBateria } = useEstado()
  const agora = useMemo(() => paraCampo(new Date().toISOString()), [])
  const [disciplinaId, setDisciplinaId] = useState(disciplinas[0]?.id ?? '')
  const [topicoId, setTopicoId] = useState('')
  const [quando, setQuando] = useState(agora)
  const [duracao, setDuracao] = useState(60)
  const [topicos, setTopicos] = useState<DisciplinaEdital['topicos']>([])
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [tipo, setTipo] = useState<OpcaoDeTipo>('teoria')
  const [reforcoId, setReforcoId] = useState('')
  const { reforcos, reler } = useReforcosAbertos()
  const { avisarEstudo } = useBaixa()
  const daMateria = (reforcos ?? []).filter((r) => r.disciplinaId === disciplinaId)
  const reforco = tipo === 'reforco' ? (daMateria.find((r) => r.itemId === reforcoId) ?? daMateria[0]) : undefined
  const semReforco = reforcos !== null && daMateria.length === 0
  // 6.4: o assunto da revisão é o do registro; o reforço tem o dele
  const assunto = reforco ? reforco.topicoId : topicoId || null
  const marcadas = useMarcadas(disciplinaId, assunto)
  const [escolha, setEscolha] = useState(SEM_REVISOES)
  const diaEstudo = diaDeEstudo(deCampo(quando))
  const misto = tipo === 'misto'
  const comPaginas = tipo !== 'misto' && temPaginas(tipo)
  const [anotacao, setAnotacao] = useAnotacao()
  const [ultima, setUltima] = useState<UltimaAnotacao | null>(null)

  // o reforço é de uma matéria: ao trocar de matéria (ou se ele expirar), o tipo volta a Teoria
  useEffect(() => {
    if (semReforco && tipo === 'reforco') setTipo('teoria')
  }, [semReforco, tipo])

  useEffect(() => {
    void pf('editalProgresso').then((ds) => setTopicos(ds.find((d) => d.id === disciplinaId)?.topicos ?? []))
  }, [disciplinaId])

  const valido = !!disciplinaId && duracao >= (misto ? 2 : 1) && !!quando && (tipo !== 'reforco' || !!reforco)
  // 6.42: o placar, as páginas e as revisões do estudo misto são preenchidos na tela de bateria
  const continuar = () => {
    setPreBateria({ misto: true, disciplinaId, topicoId: topicoId || null, duracaoMin: duracao, iniciadaEm: deCampo(quando), source: 'manual' })
    onFechar()
    navegar('bateria')
  }
  const salvar = () => {
    if (salvando || !valido) return
    if (tipo === 'misto') return continuar()
    const falta = erroDaAnotacao(anotacao, comPaginas) ?? erroDaEscolha(escolha, diaDeEstudo(new Date()), marcadas)
    if (falta) return setErro(falta)
    setSalvando(true)
    setErro(null)
    const iniciadaEm = deCampo(quando)
    const pedido = pedidoDe(escolha, diaEstudo, diaDeEstudo(new Date()), marcadas)
    const revisoes = pedido ? { revisoes: pedido } : {}
    const anotado = anotacaoDe(anotacao, comPaginas)
    const extras = { ...revisoes, ...(anotado ? { anotacao: anotado } : {}) }
    const gravar = reforco
      ? pf('blocoRegistrar', { itemId: reforco.itemId, minutos: duracao, terminou: false, iniciadaEm, source: 'manual', ...extras }).then(() => null)
      : pf('tempoRegistrar', { disciplinaId, ...(topicoId ? { topicoId } : {}), duracaoMin: duracao, iniciadaEm, source: 'manual', tipo, ...extras }).then((r) => r.baixa)
    gravar
      .then((baixa) => {
        avisarEstudo(`Estudo de ${horas(duracao)} lançado.${pedido ? ` ${avisoMarcadas(pedido.datas.length)}` : ''}`, baixa)
        void recarregar()
        onSalvo()
      })
      .catch((e: Error) => (setErro(e.message), setSalvando(false), reler()))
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
        <p className="m-0 -mt-1 text-[13px] leading-normal text-mu">Para o que você estudou fora do computador: tablet, papel, aula. Entra no tempo do dia e do cronograma, na data em que aconteceu.</p>
        <SeletorTipo tipos={OPCOES_MANUAIS} valor={tipo} onChange={setTipo} colunas={4} desligados={semReforco ? ['reforco'] : []} />
        <div className="grid grid-cols-2 gap-3 celular:grid-cols-1">
          <label className={rotulo}>
            Disciplina
            <select value={disciplinaId} onChange={(e) => (setDisciplinaId(e.target.value), setTopicoId(''), setReforcoId(''), tipo === 'reforco' && setTipo('teoria'))} className={campoBase}>
              {disciplinas.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                </option>
              ))}
            </select>
          </label>
          {reforco ? (
            <CampoReforco reforcos={daMateria} valor={reforco.itemId} onChange={setReforcoId} />
          ) : (
            <label className={rotulo}>
              Tópico (opcional)
              <select value={topicoId} disabled={topicos.length === 0} onChange={(e) => setTopicoId(e.target.value)} className={cx(campoBase, 'disabled:opacity-60')}>
                <option value="">Sem tópico</option>
                {topicos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.titulo}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!misto && <UltimaVez disciplinaId={disciplinaId} topicoId={assunto} onUltima={setUltima} className="col-span-2 celular:col-span-1" />}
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
            <button key={m} type="button" aria-pressed={duracao === m} onClick={() => setDuracao(m)} className={cx('h-[30px] cursor-pointer rounded-md border px-3 text-[13px] font-semibold', duracao === m ? 'border-gold bg-gold text-sobre-gold' : 'border-bd bg-transparent text-mu hover:text-tx')}>
              {horas(m)}
            </button>
          ))}
        </div>
        {reforco && (
          <p className="m-0 text-xs text-mu">{duracao < reforco.faltaMin ? `Vão faltar ${reforco.faltaMin - duracao} min; o prazo do reforço não muda.` : 'Com este tempo, o reforço fica concluído.'}</p>
        )}
        {!misto && (
          <>
            <CamposAnotacao valor={anotacao} onChange={setAnotacao} comPaginas={comPaginas} continuar={ultima && continuarDe(ultima)} />
            <MarcarRevisoes topicoId={assunto} diaEstudo={diaEstudo} marcadas={marcadas} valor={escolha} onChange={setEscolha} />
            <button type="button" onClick={() => (onFechar(), navegar('bateria'))} className="cursor-pointer self-start border-0 bg-transparent p-0 text-[13px] text-fed-tx underline">
              Resolveu questões? Registre como bateria, com placar e causas dos erros.
            </button>
          </>
        )}
        {erro && (
          <p role="alert" className="m-0 rounded-lg border border-al bg-al-bg px-3 py-2 text-[13px] text-tx">
            {erro}
          </p>
        )}
        <div className="flex items-center justify-end gap-2.5">
          <span className="flex-1 text-xs text-mu toque:invisible">{misto ? 'Ctrl Enter continua · Esc fecha' : 'Ctrl Enter salva · Esc fecha'}</span>
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" onClick={salvar} disabled={salvando || !valido}>
            {misto ? 'Continuar' : 'Lançar estudo'}
          </Botao>
        </div>
      </div>
    </Modal>
  )
}

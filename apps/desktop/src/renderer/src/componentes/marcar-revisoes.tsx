// SPEC 6.4 — "Revisar este assunto?": a mesma peça no estudo manual, na bateria, no painel do bloco e depois do cronômetro.
import { useEffect, useId, useState } from 'react'
import { diaDeEstudo, DURACOES_REVISAO, opcoesDeRevisao, REVISAO_MAX_DIAS, somarDias, temPaginas } from '@pf/core-engine'
import type { Baixa, DisciplinaEdital } from '../../../shared/canais'
import { anotacaoDe, erroDaAnotacao } from '../anotacao-textos'
import { pf } from '../api'
import { useEstado } from '../estado'
import { horas } from '../formato'
import { avisoMarcadas, erroDaEscolha, erroDoOutro, pedidoDe, resumoRevisoes, SEM_REVISOES, tituloRevisoes, type EscolhaRevisoes } from '../revisoes-textos'
import { CamposAnotacao, useAnotacao } from './anotacao'
import { linhaDaBaixa, useBaixa } from './baixa'
import { Modal } from './modal'
import { Botao, campoBase, cx } from './ui'

export { erroDaEscolha, pedidoDe, SEM_REVISOES, type EscolhaRevisoes }

/** Datas com revisão pendente do assunto. `versao` muda para reler depois de um registro. */
export function useMarcadas(disciplinaId: string, topicoId: string | null, versao = 0): string[] {
  const [datas, setDatas] = useState<string[]>([])
  useEffect(() => {
    setDatas([])
    if (!disciplinaId) return
    let vale = true
    void pf('revisoesDoAssunto', disciplinaId, topicoId)
      .then((d) => vale && setDatas(d))
      .catch(() => {})
    return () => void (vale = false)
  }, [disciplinaId, topicoId, versao])
  return datas
}

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const ddmm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
const rotuloData = (d: string, hoje: string) => `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]} ${ddmm(d)}${d.slice(0, 4) !== hoje.slice(0, 4) ? `/${d.slice(2, 4)}` : ''}`

type Props = {
  topicoId: string | null
  /** dia em que o estudo aconteceu: a conta dos prazos parte dele */
  diaEstudo: string
  marcadas: string[]
  valor: EscolhaRevisoes
  onChange(v: EscolhaRevisoes): void
  titulo?: string
}

export function MarcarRevisoes({ topicoId, diaEstudo, marcadas, valor, onChange, titulo }: Props) {
  const rotulo = useId()
  const hoje = diaDeEstudo(new Date())
  const outroAberto = valor.outro !== null
  const escolheu = valor.intervalos.length > 0 || outroAberto
  const erro = valor.outro ? erroDoOutro(valor.outro, hoje, marcadas) : null
  const pedido = pedidoDe(valor, diaEstudo, hoje, marcadas)

  const opcao = (chave: string, nome: string, detalhe: string, ligada: boolean, desligada: boolean, clicar: () => void) => (
    <button
      key={chave}
      type="button"
      aria-pressed={ligada}
      disabled={desligada}
      onClick={clicar}
      className={cx(
        'flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded border px-2.5 py-1.5 text-left',
        ligada ? 'border-gold bg-gold text-sobre-gold' : 'border-bd2 bg-transparent text-tx hover:bg-hv',
        desligada && 'cursor-not-allowed border-dashed text-mu hover:bg-transparent'
      )}
    >
      <span className="text-sm font-semibold">{nome}</span>
      <span className={cx('num text-xs', !ligada && 'text-mu')}>{detalhe}</span>
    </button>
  )

  return (
    <div role="group" aria-labelledby={rotulo} className="flex flex-col gap-2.5 border-t border-bd pt-3.5">
      <span id={rotulo} className="text-sm font-bold text-tx">
        {titulo ?? tituloRevisoes(!!topicoId)} <span className="font-normal text-mu">(opcional)</span>
      </span>
      {/* as colunas seguem a largura de onde a peça está: 5 na janela, 3 no painel ou num cartão estreito */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2 celular:grid-cols-2">
        {opcoesDeRevisao(diaEstudo, hoje, marcadas).map((o) => {
          const livre = o.situacao === 'livre'
          const ligada = livre && valor.intervalos.includes(o.dias)
          return opcao(String(o.dias), o.dias === 1 ? '24h' : `${o.dias} dias`, o.situacao === 'passou' ? 'já passou' : o.situacao === 'marcada' ? 'já marcada' : rotuloData(o.data, hoje), ligada, !livre, () =>
            onChange({ ...valor, intervalos: ligada ? valor.intervalos.filter((x) => x !== o.dias) : [...valor.intervalos, o.dias] })
          )
        })}
        {opcao('outro', 'Outro dia', valor.outro && !erro ? rotuloData(valor.outro, hoje) : 'você escolhe', outroAberto, false, () => onChange({ ...valor, outro: outroAberto ? null : '' }))}
      </div>
      {outroAberto && (
        <label className="flex flex-col gap-1 text-xs text-mu">
          Dia da revisão
          <input type="date" min={hoje} max={somarDias(hoje, REVISAO_MAX_DIAS)} value={valor.outro ?? ''} onChange={(e) => onChange({ ...valor, outro: e.target.value })} className={cx(campoBase, 'num w-[190px] celular:w-full')} />
        </label>
      )}
      {erro && (
        <p role="alert" className="m-0 text-[13px] text-al-tx">
          {erro}
        </p>
      )}
      {escolheu && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-mu">Duração de cada uma</span>
          <div role="group" aria-label="Duração de cada revisão" className="flex flex-wrap gap-1">
            {DURACOES_REVISAO.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={valor.minutos === m}
                onClick={() => onChange({ ...valor, minutos: m })}
                className={cx('num h-8 min-w-[52px] cursor-pointer rounded-md border px-2 text-xs font-bold', valor.minutos === m ? 'border-gold bg-gold text-sobre-gold' : 'border-bd bg-transparent text-tx hover:bg-hv')}
              >
                {m} min
              </button>
            ))}
          </div>
        </div>
      )}
      {pedido && <p className="m-0 text-[13px] leading-snug text-mu">{resumoRevisoes(pedido.datas.length, pedido.minutos)}</p>}
    </div>
  )
}

type JanelaProps = {
  sessaoId: string
  disciplina: string
  disciplinaId: string
  /** 6.39: o tipo gravado; em Questões não há páginas */
  tipo: string | null
  topicoId: string | null
  minutos: number
  diaEstudo: string
  /** 6.38: o bloco que recebeu o estudo; a linha e o botão se repetem aqui, porque a janela cobre o aviso */
  baixa?: Baixa | null
  onFechar(): void
}

/** O cronômetro grava sem formulário: depois de gravar, abre esta janela pequena. O estudo já está salvo. */
export function JanelaRevisoes({ sessaoId, disciplina, disciplinaId, topicoId: informado, tipo, minutos, diaEstudo, baixa: baixaInicial = null, onFechar }: JanelaProps) {
  const { avisar, recarregar } = useEstado()
  const { desfazer } = useBaixa()
  // 6.38: sem assunto informado, vale o do bloco que recebeu o estudo
  const [baixa, setBaixa] = useState(baixaInicial)
  const [soltando, setSoltando] = useState(false)
  const topicoId = informado ?? baixa?.blocos[0]?.topicoId ?? null
  const [escolha, setEscolha] = useState(SEM_REVISOES)
  const [escolhido, setEscolhido] = useState('')
  const [topicos, setTopicos] = useState<DisciplinaEdital['topicos']>([])
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const assunto = topicoId ?? (escolhido || null)
  const marcadas = useMarcadas(disciplinaId, assunto)
  const hoje = diaDeEstudo(new Date())
  // 6.39: nada vem do "Da última vez" aqui, só o que a pessoa digitar
  const comPaginas = temPaginas(tipo)
  const [anotacao, setAnotacao] = useAnotacao()

  useEffect(() => {
    void pf('editalProgresso')
      .then((ds) => setTopicos(ds.find((d) => d.id === disciplinaId)?.topicos ?? []))
      .catch(() => {})
  }, [disciplinaId])

  const salvar = () => {
    if (salvando) return
    // com "Outro dia" aberto e sem data boa, a janela fica: este estudo não teria outra chance de marcar
    const falta = erroDaAnotacao(anotacao, comPaginas) ?? erroDaEscolha(escolha, hoje, marcadas)
    if (falta) return setErro(falta)
    const anotado = anotacaoDe(anotacao, comPaginas)
    const pedido = pedidoDe(escolha, diaEstudo, hoje, marcadas)
    // o assunto que a pessoa escolheu na janela também se salva, mesmo sozinho
    const soAssunto = !pedido && !anotado && !topicoId && !!escolhido
    if (!pedido && !anotado && !soAssunto) return (avisar('ok', 'Nenhuma revisão marcada.'), onFechar())
    setSalvando(true)
    setErro(null)
    void (async () => {
      if (anotado || soAssunto) await pf('sessaoAnotar', sessaoId, anotado ?? {}, assunto)
      if (pedido) {
        const r = await pf('revisoesMarcar', { sessaoId, topicoId: assunto, pedido })
        avisar('ok', avisoMarcadas(r.marcadas))
        void recarregar()
      } else avisar('ok', soAssunto ? 'Assunto salvo.' : 'Anotação salva.')
      onFechar()
    })().catch((e: Error) => (setErro(e.message), setSalvando(false)))
  }

  // um Esc por engano não pode levar o que foi digitado
  const sair = () => {
    const digitado = comPaginas ? anotacao.de + anotacao.ate + anotacao.quantas + anotacao.observacao.trim() : anotacao.observacao.trim()
    if (digitado && !window.confirm('Descartar a anotação? O estudo continua gravado.')) return
    onFechar()
  }

  return (
    <Modal titulo="Estudo gravado" onFechar={sair} largura={520} focoNaCaixa>
      <p className="m-0 text-sm">
        <strong className="num">{horas(minutos)}</strong> de <strong>{disciplina}</strong>, {diaEstudo === hoje ? 'hoje' : `em ${ddmm(diaEstudo)}`}.
      </p>
      {baixa && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-bd bg-sf2 px-3 py-2.5 text-[13px]">
          <span className="min-w-0 flex-[1_1_200px]">{linhaDaBaixa(baixa)}</span>
          <Botao
            tamanho="sm"
            disabled={soltando || salvando}
            onClick={() => {
              setSoltando(true)
              void desfazer(baixa.sessaoIds).then((ok) => (ok && setBaixa(null), setSoltando(false)))
            }}
          >
            Não era esse
          </Botao>
        </div>
      )}
      {!topicoId && (
        <label className="flex flex-col gap-1.5 text-[13px] text-mu">
          Tópico (opcional)
          <select value={escolhido} disabled={topicos.length === 0} onChange={(e) => setEscolhido(e.target.value)} className={cx(campoBase, 'disabled:opacity-60')}>
            <option value="">Sem tópico</option>
            {topicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.titulo}
              </option>
            ))}
          </select>
        </label>
      )}
      <CamposAnotacao valor={anotacao} onChange={setAnotacao} comPaginas={comPaginas} />
      <MarcarRevisoes topicoId={assunto} diaEstudo={diaEstudo} marcadas={marcadas} valor={escolha} onChange={setEscolha} />
      {erro && (
        <p role="alert" className="m-0 rounded-lg border border-al bg-al-bg px-3 py-2 text-[13px] text-tx">
          {erro}
        </p>
      )}
      <div className="flex justify-end gap-2.5 celular:[&>button]:flex-1">
        <Botao onClick={sair}>Agora não</Botao>
        <Botao variante="primario" onClick={salvar} disabled={salvando}>
          Salvar
        </Botao>
      </div>
    </Modal>
  )
}

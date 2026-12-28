// SPEC 6.36 — o cartão "Baralhos do Anki" em Cards: os do concurso aberto, os de outros concursos e o espaço da conta.
import { diaDeEstudo } from '@pf/core-engine'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BaralhoVisao, DisciplinaEdital, SituacaoDosBaralhos } from '../../../../shared/canais'
import { pf } from '../../api'
import { espacoUsado, inteiro, resumoDoBaralho, situacaoDoBaralho } from '../../baralho-textos'
import { useEstado } from '../../estado'
import { dataBR } from '../../formato'
import { usePerfis } from '../../perfil'
import { Modal } from '../modal'
import { Botao, Cartao, cx } from '../ui'
import { AssuntosDoBaralho } from './assuntos'
import { AVISO_DE_DIREITOS, Importacao, type Lido } from './importar'
import { marcaDosBaralhos, useSituacaoDosBaralhos } from './situacao'

export const AO_REMOVER = 'Os cards deste baralho e as respostas deles serão apagados, na conta e neste aparelho. O tempo de estudo fica.'
export const FALTA_NA_CONTA = 'O baralho não está nesta conta. Importe o arquivo de novo: o seu progresso continua.'

type NaConta = SituacaoDosBaralhos['baralhos'][number]
type Entrada = { id: string; nome: string; banco: BaralhoVisao | undefined; conta: NaConta | undefined }

export function ListaDeBaralhos({ aoMudar }: { aoMudar(): void }) {
  const { avisar } = useEstado()
  const { atual, disponiveis } = usePerfis()
  const situacao = useSituacaoDosBaralhos()!
  const [banco, setBanco] = useState<BaralhoVisao[] | null>(null)
  const [materias, setMaterias] = useState<DisciplinaEdital[]>([])
  const [lendo, setLendo] = useState(false)
  const [lido, setLido] = useState<Lido | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [assuntosDe, setAssuntosDe] = useState<string | null>(null)
  const [removendo, setRemovendo] = useState<{ id: string; nome: string } | null>(null)
  const [apagando, setApagando] = useState(false)

  const ler = useCallback(
    () =>
      pf('baralhosLer')
        .then(setBanco)
        .catch((e: Error) => avisar('erro', e.message)),
    [avisar]
  )
  const marca = marcaDosBaralhos(situacao)
  const primeira = useRef(true)
  const avisarPai = useRef(aoMudar)
  avisarPai.current = aoMudar
  useEffect(() => {
    void ler()
    // o baralho que chega de outro aparelho muda a fila e as contagens
    if (!primeira.current) avisarPai.current()
    primeira.current = false
  }, [ler, marca])

  const mudou = () => ler().then(() => avisarPai.current())
  const comMaterias = () => pf('editalProgresso').then(setMaterias)

  const importar = () => {
    // antes de qualquer espera: o navegador só abre o seletor dentro do clique
    const pedido = window.pf.baralhoAnki!.escolher()
    setErro(null)
    setLendo(true)
    void pedido
      .then(async (r) => {
        if (!r.ok) return setErro(r.erro)
        if (!r.valor) return
        await comMaterias()
        setLido(r.valor)
      })
      .catch((e: Error) => setErro(e.message))
      .finally(() => setLendo(false))
  }

  const desistir = () => {
    setLido(null)
    void window.pf.baralhoAnki!.descartar()
  }

  const remover = (id: string) => {
    setApagando(true)
    void window.pf.baralhoAnki!.remover(id).then((r) => {
      setApagando(false)
      setRemovendo(null)
      if (!r.ok) return avisar('erro', r.erro)
      avisar('ok', 'Baralho removido.')
      void mudou()
    })
  }

  const aqui = situacao.baralhos.filter((b) => b.concurso === atual.id || banco?.some((x) => x.id === b.id))
  const entradas: Entrada[] = [...(banco ?? []).map((b) => ({ id: b.id, nome: b.nome, banco: b, conta: situacao.baralhos.find((x) => x.id === b.id) })), ...aqui.filter((b) => !banco?.some((x) => x.id === b.id)).map((b) => ({ id: b.id, nome: b.nome, banco: undefined, conta: b }))]
  const deOutros = situacao.baralhos.filter((b) => !aqui.includes(b))
  const nenhum = banco !== null && !entradas.length && !deOutros.length
  const sigla = (id: string) => disponiveis.find((p) => p.id === id)?.sigla ?? 'outro concurso'
  const aberto = banco?.find((b) => b.id === assuntosDe)

  const botaoRemover = (id: string, nome: string) => (
    <Botao tamanho="sm" variante="perigo" className="toque:h-11" disabled={apagando} aria-label={`Remover o baralho ${nome}`} onClick={() => setRemovendo({ id, nome })}>
      Remover
    </Botao>
  )

  return (
    <Cartao aria-label="Baralhos do Anki" className="flex flex-col gap-2.5 px-[18px] py-4">
      <h2 className="m-0 font-titulo text-[15px] font-bold">Baralhos do Anki</h2>
      {nenhum && (
        <>
          <p className="m-0 text-[13px] leading-normal">
            Traga os seus cards para revisar aqui. No Anki, use Exportar, formato <b>Pacote de Baralho do Anki (.apkg)</b>, com <b>Incluir mídia</b> marcado.
          </p>
          <p className="m-0 text-xs leading-normal text-mu">{AVISO_DE_DIREITOS}</p>
        </>
      )}

      {entradas.length > 0 && <p className="m-0 text-xs leading-normal text-mu">Os cards do baralho aparecem na lista ao lado depois de respondidos.</p>}
      {entradas.map(({ id, nome, banco: v, conta }) => {
        const resumo = v && resumoDoBaralho(v)
        const semPacote = !conta && situacao.lida
        const semAssuntos = !v && banco !== null && conta?.fase === 'guardado'
        return (
          <section key={id} aria-label={nome} className="flex flex-col gap-1.5 border-t border-bd pt-2.5">
            <b className="text-sm [overflow-wrap:anywhere]">{nome}</b>
            {resumo && (
              <span className="num text-xs text-mu">
                {inteiro(resumo.cards)} cards · {inteiro(resumo.vistos)} vistos · importado em {dataBR(diaDeEstudo(v.importadoEm))}
              </span>
            )}
            {conta && <span className={cx('text-xs', conta.fase === 'estragado' || conta.fase === 'sem-espaco' ? 'text-al-tx' : 'text-mu')}>{situacaoDoBaralho(conta)}</span>}
            {!conta && !situacao.lida && <span className="text-xs text-mu">Conferindo na sua conta…</span>}
            {semPacote && <span className="text-xs leading-snug text-al-tx">{FALTA_NA_CONTA}</span>}
            {semAssuntos && <span className="text-xs leading-snug text-al-tx">Os assuntos deste baralho não estão neste aparelho. Importe o arquivo de novo ou remova.</span>}
            <div className="flex flex-wrap gap-1.5">
              {v && (
                <Botao tamanho="sm" className="toque:h-11" aria-label={`Assuntos do baralho ${nome}`} onClick={() => void comMaterias().then(() => setAssuntosDe(id)).catch((e: Error) => avisar('erro', e.message))}>
                  Assuntos
                </Botao>
              )}
              {(semPacote || semAssuntos || conta?.fase === 'estragado') && (
                <Botao tamanho="sm" className="toque:h-11" disabled={lendo} onClick={importar}>
                  Importar de novo
                </Botao>
              )}
              {botaoRemover(id, nome)}
            </div>
          </section>
        )
      })}

      {deOutros.map((b) => (
        <section key={b.id} aria-label={b.nome} className="flex flex-wrap items-center justify-between gap-2 border-t border-bd pt-2.5">
          <span className="flex min-w-0 flex-col">
            <b className="text-sm [overflow-wrap:anywhere]">{b.nome}</b>
            <span className="text-xs text-mu">Do concurso {sigla(b.concurso)}</span>
          </span>
          {botaoRemover(b.id, b.nome)}
        </section>
      ))}

      {situacao.lida && situacao.usado > 0 && (
        <div className="flex flex-col gap-1 border-t border-bd pt-2.5">
          <div className="h-1.5 rounded bg-neutro-bg" aria-hidden>
            <div className="h-1.5 rounded bg-gold" style={{ width: `${Math.min(100, (situacao.usado / situacao.limite) * 100)}%` }} />
          </div>
          <span className="num text-xs text-mu">{espacoUsado(situacao.usado, situacao.limite)} na sua conta</span>
        </div>
      )}

      <Botao variante="primario" tamanho="sm" className="self-start toque:h-11" disabled={lendo || !!lido} onClick={importar}>
        {lendo ? 'Lendo o arquivo…' : entradas.length ? 'Importar outro baralho' : 'Importar baralho'}
      </Botao>
      <span role="status" className="sr-only">
        {lendo ? 'Lendo o arquivo…' : ''}
      </span>

      {lido && (
        <Importacao
          lido={lido}
          materias={materias}
          onFechar={desistir}
          onImportado={() => {
            setLido(null)
            void mudou()
          }}
        />
      )}
      {erro && (
        <Modal titulo="Não deu para importar" largura={520} onFechar={() => setErro(null)} focoNaCaixa>
          <p className="m-0 text-sm leading-normal">{erro}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={() => setErro(null)}>Fechar</Botao>
            <Botao variante="primario" onClick={importar}>
              Escolher outro arquivo
            </Botao>
          </div>
        </Modal>
      )}
      {aberto && <AssuntosDoBaralho baralho={aberto} materias={materias} onMudou={mudou} onFechar={() => setAssuntosDe(null)} />}
      {removendo && (
        <Modal titulo="Remover este baralho?" largura={480} onFechar={() => setRemovendo(null)} focoNaCaixa>
          <p className="m-0 text-sm font-semibold [overflow-wrap:anywhere]">{removendo.nome}</p>
          <p className="m-0 text-sm leading-normal">{AO_REMOVER}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={() => setRemovendo(null)}>Cancelar</Botao>
            <Botao variante="perigo" disabled={apagando} onClick={() => remover(removendo.id)}>
              {apagando ? 'Removendo…' : 'Remover'}
            </Botao>
          </div>
        </Modal>
      )}
    </Cartao>
  )
}

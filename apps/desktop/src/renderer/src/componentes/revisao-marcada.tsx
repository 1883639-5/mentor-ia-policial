// 6.4: o conteúdo do painel de um card que é revisão marcada. Fazer, remarcar, mover ou excluir; não tem tipo, tópico nem bandeja.
import { continuarDe, diaDeEstudo, REVISAO_MAX_DIAS, somarDias, temPaginas } from '@pf/core-engine'
import { Trash2, Undo2, X } from 'lucide-react'
import { useState } from 'react'
import type { DetalheBloco, UltimaAnotacao } from '../../../shared/canais'
import { anotacaoDe, erroDaAnotacao } from '../anotacao-textos'
import { pf } from '../api'
import { diaMes } from '../calendario'
import { useEstado } from '../estado'
import { dataCurta, horas } from '../formato'
import { chipItem } from '../itens'
import { avisoMarcadas, avisoSaem } from '../revisoes-textos'
import { AnotacaoDaSessao, CamposAnotacao, UltimaVez, useAnotacao } from './anotacao'
import { erroDaEscolha, MarcarRevisoes, pedidoDe, SEM_REVISOES, useMarcadas } from './marcar-revisoes'
import { MoverPara } from './mover-para'
import { Botao, campoBase, cx, lerInteiro } from './ui'

const RAPIDOS = [10, 15, 20]

export const MATERIA_DO_CARD_EXCLUIDA = 'A matéria deste card foi excluída: não dá para registrar estudo nele.'
export const AVISO_SEM_MATERIA = 'm-0 rounded border border-dashed border-mu px-3 py-2 text-[13px] leading-snug'

type Props = {
  d: DetalheBloco
  hoje: string
  versao: number
  /** painel encostado no calendário; como janela, o Modal já tem o seu fechar */
  encostado: boolean
  onFechar(): void
  /** algo gravado: relê o card e a tela */
  onMudou(): void
  onExcluida(): void
  mover(data: string): void
  /** a matéria do card foi excluída: sem concluir nem mover */
  semMateria: boolean
}

export function RevisaoMarcada({ d, hoje, versao, encostado, onFechar, onMudou, onExcluida, mover, semMateria }: Props) {
  const { avisar, recarregar } = useEstado()
  const item = d.item
  const [minutos, setMinutos] = useState(String(item.duracaoMin))
  const [escolha, setEscolha] = useState(SEM_REVISOES)
  const [anotacao, setAnotacao] = useAnotacao()
  const [ultima, setUltima] = useState<UltimaAnotacao | null>(null)
  const comPaginas = temPaginas(item.activityType)
  const [excluir, setExcluir] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const todas = useMarcadas(item.disciplinaId ?? '', item.topicoId, versao)
  const marcadas = todas.filter((x) => x !== item.data)
  const diaEstudo = diaDeEstudo(new Date())
  const nome = item.topico ?? item.disciplina ?? 'Revisão'
  const feita = item.status === 'concluido'
  const atrasada = !feita && !!item.data && item.data < hoje
  const estudados = lerInteiro(minutos) ?? 0
  const valido = estudados >= 1 && estudados <= 1440

  const concluir = () => {
    if (salvando || !valido) return
    const erro = erroDaAnotacao(anotacao, comPaginas) ?? erroDaEscolha(escolha, diaDeEstudo(new Date()), marcadas)
    if (erro) return avisar('erro', erro)
    const anotado = anotacaoDe(anotacao, comPaginas)
    setSalvando(true)
    const pedido = pedidoDe(escolha, diaEstudo, diaDeEstudo(new Date()), marcadas)
    void pf('blocoRegistrar', { itemId: item.id, minutos: estudados, terminou: true, ...(pedido ? { revisoes: pedido } : {}), ...(anotado ? { anotacao: anotado } : {}) })
      .then(() => {
        avisar('ok', `Revisão concluída: ${horas(estudados)} registrados.${pedido ? ` ${avisoMarcadas(pedido.datas.length)}` : ''}`)
        setEscolha(SEM_REVISOES)
        onMudou()
        void recarregar()
      })
      .catch((e: Error) => avisar('erro', e.message))
      .finally(() => setSalvando(false))
  }

  const desfazer = () => {
    if (d.revisoesPendentes > 0 && !window.confirm(`Desfazer o registro desta revisão? ${avisoSaem(d.revisoesPendentes)}`)) return
    void pf('blocoDesfazer', item.id)
      .then(() => (avisar('ok', 'Registro desfeito. A revisão voltou a pendente.'), onMudou(), recarregar()))
      .catch((e: Error) => avisar('erro', e.message))
  }

  const apagar = () =>
    void pf('itemExcluir', item.id)
      .then(() => (avisar('ok', 'Revisão excluída.'), onExcluida()))
      .catch((e: Error) => avisar('erro', e.message))

  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <h2 className="m-0 font-titulo text-[19px] leading-tight font-bold">{nome}</h2>
        {encostado && (
          <button type="button" onClick={onFechar} className="flex h-7 flex-none cursor-pointer items-center gap-1 rounded-md border border-bd bg-transparent px-2 text-xs text-mu hover:text-tx toque:h-11">
            <X size={13} aria-hidden /> <span className="toque:hidden">Esc</span>
            <span className="hidden toque:inline">Fechar</span>
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={cx('rounded px-2 py-0.5 text-[11px] font-semibold', chipItem(item))}>Revisão · {item.duracaoMin} min</span>
        <span className="num text-[13px] text-mu">
          {item.topico ? `${item.disciplina} · ` : ''}
          {d.marcadaEm ? `marcada no estudo de ${diaMes(d.marcadaEm)}` : 'matéria inteira'}
        </span>
      </div>

      {atrasada && (
        <p className="m-0 rounded border border-dashed border-mu px-3 py-2 text-[13px]">
          <b>Atrasada:</b> era {diaMes(item.data!)}. Ela fica em Hoje até você fazer, mover ou excluir.
        </p>
      )}

      {feita ? (
        <>
          <p className="m-0 rounded border border-dashed border-mu px-3 py-2 text-[13px]">Feita. Conta como Revisão no progresso do edital.</p>
          {d.sessoes.length > 0 && (
            <ul className="num m-0 list-none p-0 text-xs text-mu">
              {d.sessoes.map((s) => (
                <li key={s.id} className="[overflow-wrap:anywhere]">
                  {dataCurta(new Date(s.quando))} · {horas(s.minutos)}
                  <AnotacaoDaSessao a={s} />
                </li>
              ))}
            </ul>
          )}
          {d.podeDesfazer && d.sessoes.length > 0 && (
            <button type="button" onClick={desfazer} className="flex cursor-pointer items-center gap-1 self-start border-0 bg-transparent p-0 text-xs text-mu underline hover:text-tx toque:min-h-11">
              <Undo2 size={12} aria-hidden /> Desfazer registro
            </button>
          )}
          <Botao onClick={onFechar}>Fechar</Botao>
        </>
      ) : (
        <>
          {semMateria ? (
            <p className={AVISO_SEM_MATERIA}>{MATERIA_DO_CARD_EXCLUIDA}</p>
          ) : (
            <>
              {item.disciplinaId && <UltimaVez disciplinaId={item.disciplinaId} topicoId={item.topicoId} onUltima={setUltima} />}
              <div className="flex flex-wrap items-center gap-2 border-t border-bd pt-3">
                <input type="number" inputMode="numeric" min={1} max={1440} aria-label="Minutos estudados" value={minutos} onChange={(e) => setMinutos(e.target.value)} className={cx(campoBase, 'num w-20 toque:h-11')} />
                <span className="text-[13px] text-mu">min</span>
                {RAPIDOS.map((m) => (
                  <Botao key={m} className="px-3!" aria-pressed={estudados === m} onClick={() => setMinutos(String(m))}>
                    {m}
                  </Botao>
                ))}
              </div>
              <CamposAnotacao valor={anotacao} onChange={setAnotacao} comPaginas={comPaginas} continuar={ultima && continuarDe(ultima)} />
              <MarcarRevisoes topicoId={item.topicoId} diaEstudo={diaEstudo} marcadas={marcadas} valor={escolha} onChange={setEscolha} titulo="Revisar de novo?" />
              <Botao variante="primario" onClick={concluir} disabled={!valido || salvando}>
                Concluir revisão
              </Botao>
              <MoverPara key={item.data ?? ''} min={hoje} max={somarDias(hoje, REVISAO_MAX_DIAS)} atual={item.data} nome={nome} legenda="De hoje até um ano à frente." onMover={mover} />
            </>
          )}
          {excluir ? (
            <div className="flex flex-wrap items-center gap-2 rounded border border-dashed border-mu px-3 py-2 text-[13px]">
              <span>Excluir só esta revisão? O estudo fica.</span>
              <Botao tamanho="sm" onClick={() => setExcluir(false)}>
                Manter
              </Botao>
              <Botao tamanho="sm" onClick={apagar}>
                Excluir
              </Botao>
            </div>
          ) : (
            <button type="button" onClick={() => setExcluir(true)} className="flex cursor-pointer items-center gap-1 self-start border-0 bg-transparent p-0 text-xs text-mu underline hover:text-al-tx toque:min-h-11">
              <Trash2 size={12} aria-hidden /> Excluir revisão
            </button>
          )}
        </>
      )}
    </>
  )
}

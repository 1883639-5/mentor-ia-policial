// Caderno de erros do app — prévia aprovada em docs/design/previas/caderno-cronometro (c2 lista, c3 novo erro).
// Os Cadernos de Erros em .docx continuam em Materiais (SPEC 6.14).
import { assuntosParaEscolher } from '@pf/core-engine'
import { Download, Pencil, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { ROTULO_MOTIVO } from '../../../shared/motivos'
import type { DadosErro, DisciplinaEdital, ErroCaderno, FiltroErros, ListaErros, MotivoErro } from '../../../shared/canais'
import { pf } from '../api'
import { ExportarErros } from '../componentes/exportar-erros'
import { comAOpcaoDoRegistro } from '../componentes/extras/contas'
import { Modal } from '../componentes/modal'
import { Botao, Cartao, Titulo, campoBase, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { dataCurta } from '../formato'

export const MOTIVOS: { v: MotivoErro; r: string; cor: string }[] = [
  { v: 'nao_sabia', r: ROTULO_MOTIVO.nao_sabia, cor: 'bg-neutro-bg text-tx' },
  { v: 'confundi', r: ROTULO_MOTIVO.confundi, cor: 'bg-al-bg text-al-tx' },
  { v: 'li_errado', r: ROTULO_MOTIVO.li_errado, cor: 'bg-gold-bg text-gold-tx' },
  { v: 'falta_tempo', r: ROTULO_MOTIVO.falta_tempo, cor: 'bg-fed-bg text-fed-tx' },
  { v: 'chute', r: ROTULO_MOTIVO.chute, cor: 'bg-neutro-bg text-mu' }
]
const motivo = (m: MotivoErro) => MOTIVOS.find((x) => x.v === m)!

const VAZIO: DadosErro = { disciplinaId: '', topicoId: null, motivo: 'nao_sabia', enunciado: '', respostaCerta: '', anotacao: '' }

export function CadernoErros() {
  const { avisar } = useEstado()
  const [edital, setEdital] = useState<DisciplinaEdital[]>([])
  const [filtro, setFiltro] = useState<FiltroErros>({})
  const [lista, setLista] = useState<ListaErros | null>(null)
  const [editando, setEditando] = useState<{ id: string | null; dados: DadosErro; nomes?: NomesDoErro } | null>(null)

  useEffect(() => {
    void pf('editalProgresso').then(setEdital).catch((e) => avisar('erro', (e as Error).message))
  }, [avisar])

  const [exportando, setExportando] = useState(false)

  const carregar = useCallback(() => {
    void pf('errosListar', filtro)
      .then(setLista)
      .catch((e) => avisar('erro', (e as Error).message))
  }, [filtro, avisar])
  useEffect(carregar, [carregar])

  const topicosDaMateria = edital.find((d) => d.id === filtro.disciplinaId)?.topicos ?? []

  const novo = () => setEditando({ id: null, dados: { ...VAZIO, disciplinaId: filtro.disciplinaId ?? edital[0]?.id ?? '', topicoId: filtro.topicoId ?? null } })
  const editar = (e: ErroCaderno) =>
    setEditando({ id: e.id, nomes: { materia: e.disciplina, topico: e.topico }, dados: { disciplinaId: e.disciplinaId, topicoId: e.topicoId, motivo: e.motivo, enunciado: e.enunciado, respostaCerta: e.respostaCerta ?? '', anotacao: e.anotacao ?? '' } })
  const excluir = (e: ErroCaderno) => {
    if (!window.confirm('Excluir este erro do caderno? Não dá para desfazer.')) return
    void pf('erroExcluir', e.id)
      .then(() => (avisar('ok', 'Erro excluído do caderno.'), carregar()))
      .catch((x) => avisar('erro', (x as Error).message))
  }

  return (
    <>
      <Titulo
        acao={
          <div className="flex gap-2">
            <Botao onClick={() => setExportando(true)} disabled={edital.length === 0}>
              <Download size={15} aria-hidden /> Exportar PDF
            </Botao>
            <Botao variante="primario" onClick={novo} disabled={edital.length === 0}>
              + Novo erro
            </Botao>
          </div>
        }
      >
        Caderno de erros
      </Titulo>

      <div className="flex flex-wrap items-center gap-2.5">
        <select aria-label="Filtrar por matéria" value={filtro.disciplinaId ?? ''} onChange={(e) => setFiltro((f) => ({ ...f, disciplinaId: e.target.value || undefined, topicoId: undefined }))} className={cx(campoBase, 'text-[13px]')}>
          <option value="">Todas as matérias</option>
          {edital.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nome}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar por tópico"
          value={filtro.topicoId ?? ''}
          disabled={!filtro.disciplinaId || topicosDaMateria.length === 0}
          title={filtro.disciplinaId ? undefined : 'Escolha a matéria primeiro'}
          onChange={(e) => setFiltro((f) => ({ ...f, topicoId: e.target.value || undefined }))}
          className={cx(campoBase, 'max-w-[320px] text-[13px] disabled:opacity-60')}
        >
          <option value="">Todos os tópicos</option>
          {topicosDaMateria.map((t) => (
            <option key={t.id} value={t.id}>
              {t.titulo}
            </option>
          ))}
        </select>
        <select aria-label="Filtrar por motivo" value={filtro.motivo ?? ''} onChange={(e) => setFiltro((f) => ({ ...f, motivo: (e.target.value || undefined) as MotivoErro | undefined }))} className={cx(campoBase, 'text-[13px]')}>
          <option value="">Todos os motivos</option>
          {MOTIVOS.map((m) => (
            <option key={m.v} value={m.v}>
              {m.r}
            </option>
          ))}
        </select>
        <select aria-label="Ordem" value={filtro.ordem ?? 'recentes'} onChange={(e) => setFiltro((f) => ({ ...f, ordem: e.target.value as 'recentes' | 'antigos' }))} className={cx(campoBase, 'text-[13px]')}>
          <option value="recentes">Mais recentes</option>
          <option value="antigos">Mais antigos</option>
        </select>
        {lista && (
          <span className="ml-auto text-[12.5px] text-mu">
            {lista.total} {lista.total === 1 ? 'erro' : 'erros'} · {lista.ultimos7Dias} nos últimos 7 dias
          </span>
        )}
      </div>

      {lista && (
        <div className="grid grid-cols-5 gap-2.5 celular:grid-cols-2">
          {MOTIVOS.map((m) => (
            <button
              key={m.v}
              type="button"
              aria-pressed={filtro.motivo === m.v}
              onClick={() => setFiltro((f) => ({ ...f, motivo: f.motivo === m.v ? undefined : m.v }))}
              className={cx('flex cursor-pointer items-center justify-between rounded border px-3.5 py-2.5 text-left text-[13px] text-mu', filtro.motivo === m.v ? 'border-gold bg-gold-bg' : 'border-bd bg-sf hover:bg-hv')}
            >
              {m.r}
              <span className="num text-lg font-bold text-tx">{lista.porMotivo[m.v]}</span>
            </button>
          ))}
        </div>
      )}

      {lista && lista.itens.length === 0 && (
        <Cartao className="p-8 text-center text-sm text-mu">
          {lista.total === 0 && !filtro.disciplinaId && !filtro.motivo ? 'Nenhum erro anotado ainda. Use "+ Novo erro" para guardar a questão que você errou, o motivo e a resposta certa.' : 'Nenhum erro com esses filtros.'}
        </Cartao>
      )}

      <div className="flex flex-col gap-2.5">
        {lista?.itens.map((e) => (
          <Cartao key={e.id} className="flex flex-col gap-2.5 px-4 py-3.5" aria-label={`Erro de ${e.disciplina}`}>
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="rounded bg-fed-bg px-2 py-0.5 text-[11px] font-semibold text-fed-tx">{e.disciplina}</span>
                {e.topico && <span className="truncate text-[12.5px] text-mu">{e.topico}</span>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={cx('rounded px-2 py-0.5 text-[11px] font-semibold', motivo(e.motivo).cor)}>{motivo(e.motivo).r}</span>
                <span className="num text-xs text-mu">{dataCurta(new Date(e.criadoEm))}</span>
                <button type="button" aria-label="Editar erro" title="Editar" onClick={() => editar(e)} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-mu hover:bg-hv hover:text-tx">
                  <Pencil size={14} aria-hidden />
                </button>
                <button type="button" aria-label="Excluir erro" title="Excluir" onClick={() => excluir(e)} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-mu hover:bg-al-bg hover:text-al-tx">
                  <Trash2 size={14} aria-hidden />
                </button>
              </div>
            </div>
            <p className="m-0 text-[13.5px] leading-normal whitespace-pre-wrap">{e.enunciado}</p>
            {e.respostaCerta && (
              <div className="rounded-lg bg-ok-bg px-3 py-2 text-[12.5px] text-ok-tx">
                <span className="num mb-0.5 block text-[10.5px]">Resposta certa</span>
                <span className="whitespace-pre-wrap">{e.respostaCerta}</span>
              </div>
            )}
            {e.anotacao && <p className="m-0 border-l-2 border-gold pl-2.5 text-[12.5px] leading-normal whitespace-pre-wrap text-mu">{e.anotacao}</p>}
          </Cartao>
        ))}
      </div>

      {exportando && <ExportarErros edital={edital} inicial={filtro} onFechar={() => setExportando(false)} />}
      {editando && (
        <FormErro
          inicial={editando.dados}
          nomes={editando.nomes}
          novo={editando.id === null}
          edital={edital}
          onFechar={() => setEditando(null)}
          onSalvar={async (d) => {
            if (editando.id) await pf('erroEditar', editando.id, d)
            else await pf('erroRegistrar', d)
            avisar('ok', editando.id ? 'Erro atualizado.' : 'Erro guardado no caderno.')
            setEditando(null)
            carregar()
          }}
        />
      )}
    </>
  )
}

type NomesDoErro = { materia: string; topico: string | null }

function FormErro({ inicial, nomes, novo, edital, onFechar, onSalvar }: { inicial: DadosErro; nomes?: NomesDoErro; novo: boolean; edital: DisciplinaEdital[]; onFechar(): void; onSalvar(d: DadosErro): Promise<void> }) {
  const { avisar } = useEstado()
  const [d, setD] = useState<DadosErro>(inicial)
  const [ocupado, setOcupado] = useState(false)
  // a matéria ou o assunto do erro podem ter sido excluídos: entram como opção, senão o select mostraria outro
  const materias = comAOpcaoDoRegistro(edital, nomes ? inicial.disciplinaId : null, nomes?.materia)
  const doErro = edital.find((x) => x.id === d.disciplinaId)
  const topicos = comAOpcaoDoRegistro(
    assuntosParaEscolher(doErro?.topicos ?? [], doErro?.excluidos ?? [], d.disciplinaId === inicial.disciplinaId ? (inicial.topicoId ?? null) : null).map((t) => ({ id: t.id, nome: t.titulo })),
    d.disciplinaId === inicial.disciplinaId ? inicial.topicoId : null,
    nomes?.topico
  )
  const rotulo = 'flex flex-col gap-1.5 text-xs text-mu'
  const area = 'rounded-md border border-bd bg-sf2 px-2.5 py-2 text-sm leading-normal text-tx'

  const salvar = async () => {
    if (!d.enunciado.trim()) return avisar('erro', 'Escreva o enunciado (ou um resumo) da questão.')
    setOcupado(true)
    try {
      await onSalvar({ ...d, topicoId: d.topicoId || null })
    } catch (e) {
      avisar('erro', (e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Modal titulo={novo ? 'Novo erro' : 'Editar erro'} onFechar={onFechar}>
      <div className="grid grid-cols-2 gap-3">
        <label className={rotulo}>
          Matéria
          <select value={d.disciplinaId} onChange={(e) => setD({ ...d, disciplinaId: e.target.value, topicoId: null })} className={cx(campoBase, 'font-medium')}>
            {materias.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </select>
        </label>
        <label className={rotulo}>
          Tópico do edital
          <select value={d.topicoId ?? ''} disabled={topicos.length === 0} onChange={(e) => setD({ ...d, topicoId: e.target.value || null })} className={cx(campoBase, 'font-medium disabled:opacity-60')}>
            <option value="">{topicos.length ? 'Sem tópico' : 'Sem tópicos nesta matéria'}</option>
            {topicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={rotulo}>
        Por que errei
        <div role="group" aria-label="Por que errei" className="flex flex-wrap gap-2">
          {MOTIVOS.map((m) => (
            <button
              key={m.v}
              type="button"
              aria-pressed={d.motivo === m.v}
              onClick={() => setD({ ...d, motivo: m.v })}
              className={cx('cursor-pointer rounded border px-3 py-1 text-[12.5px] font-semibold', d.motivo === m.v ? 'border-gold bg-gold text-sobre-gold' : 'border-bd bg-transparent text-mu hover:bg-hv hover:text-tx')}
            >
              {m.r}
            </button>
          ))}
        </div>
      </div>
      <label className={rotulo}>
        Enunciado (ou um resumo)
        <textarea rows={3} maxLength={4000} value={d.enunciado} onChange={(e) => setD({ ...d, enunciado: e.target.value })} className={area} />
      </label>
      <label className={rotulo}>
        Resposta certa
        <textarea rows={2} maxLength={4000} value={d.respostaCerta ?? ''} onChange={(e) => setD({ ...d, respostaCerta: e.target.value })} className={area} />
      </label>
      <label className={rotulo}>
        Anotação
        <textarea rows={2} maxLength={4000} value={d.anotacao ?? ''} onChange={(e) => setD({ ...d, anotacao: e.target.value })} className={area} />
      </label>
      <div className="flex justify-end gap-2">
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante="primario" onClick={() => void salvar()} disabled={ocupado}>
          {novo ? 'Salvar erro' : 'Salvar alterações'}
        </Botao>
      </div>
    </Modal>
  )
}

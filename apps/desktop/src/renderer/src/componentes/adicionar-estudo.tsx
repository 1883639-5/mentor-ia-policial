// SPEC 6.16 e 6.17 — "Adicionar estudo": num dia, na bandeja ou numa posição da volta.
import type { TipoAtividade } from '@pf/core-engine'
import { useEffect, useState } from 'react'
import type { DisciplinaEdital, NovoEstudo, SemanaCompleta } from '../../../shared/canais'
import { pf } from '../api'
import { diaMes } from '../calendario'
import { useEstado } from '../estado'
import { pendentesDaVolta } from '../volta-edicao'
import { Modal } from './modal'
import { TravaAviso } from './trava-aviso'
import { Botao, campoBase, cx, lerInteiro } from './ui'

const TIPOS: { v: TipoAtividade; r: string }[] = [
  { v: 'teoria', r: 'Teoria' },
  { v: 'questoes', r: 'Questões' },
  { v: 'revisao', r: 'Revisão' },
  { v: 'lei_seca', r: 'Lei Seca' },
  { v: 'mapeamento', r: 'Mapeamento' },
  { v: 'livre', r: 'Estudo livre' }
]

/** `dia`: o dia que estava aberto no calendário. */
export function AdicionarEstudo({ s, dia, onFechar, onSalvo }: { s: SemanaCompleta; dia: string; onFechar(): void; onSalvo(): void }) {
  const { disciplinas, avisar, recarregar } = useEstado()
  const ciclo = s.ciclo
  const pendentes = ciclo ? pendentesDaVolta(ciclo) : []
  const [disciplinaId, setDisciplinaId] = useState(disciplinas[0]?.id ?? '')
  const [tipo, setTipo] = useState<TipoAtividade>(s.planejamento?.conteudo === 'livre' ? 'livre' : 'teoria')
  const [duracao, setDuracao] = useState(s.planejamento?.blocoMin ?? 60)
  const [topicoId, setTopicoId] = useState('')
  const [topicos, setTopicos] = useState<DisciplinaEdital['topicos']>([])
  const [data, setData] = useState(dia >= s.hoje && dia <= s.fim ? dia : s.hoje)
  const [naBandeja, setNaBandeja] = useState(false)
  /** '' = próxima sessão */
  const [depoisDe, setDepoisDe] = useState('')
  const [trava, setTrava] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    let vale = true
    void pf('editalProgresso')
      .then((ds) => vale && setTopicos(ds.find((d) => d.id === disciplinaId)?.topicos ?? []))
      .catch(() => {})
    return () => void (vale = false)
  }, [disciplinaId])
  // o aviso é da escolha que o causou
  useEffect(() => setTrava(null), [disciplinaId, topicoId, data, naBandeja, tipo])

  const noDia = !ciclo && !naBandeja
  const valido = !!disciplinaId && duracao >= 5 && duracao <= 1440 && (!noDia || (data >= s.hoje && data <= s.fim))
  const lugar: NovoEstudo['lugar'] = ciclo ? { em: 'volta', depoisDe: depoisDe || null } : naBandeja ? { em: 'bandeja' } : { em: 'dia', data }

  const salvar = (confirmado = false) => {
    if (salvando || !valido) return
    setSalvando(true)
    setErro(null)
    setTrava(null)
    void pf('estudoAdicionar', { disciplinaId, topicoId: topicoId || null, tipo, duracaoMin: duracao, lugar, ...(confirmado ? { confirmado } : {}) })
      .then((r) => {
        if (!r.ok) return (r.trava ? setTrava(r.mensagem) : setErro(r.mensagem), setSalvando(false))
        const nome = disciplinas.find((d) => d.id === disciplinaId)?.nome ?? 'Estudo'
        avisar('ok', `${nome} ${ciclo ? 'entrou na volta' : naBandeja ? 'foi para a bandeja' : data === s.hoje ? 'entrou em hoje' : `entrou em ${diaMes(data)}`}.`)
        void recarregar()
        onSalvo()
      })
      .catch((e: Error) => (setErro(e.message), setSalvando(false)))
  }
  const rotulo = 'flex min-w-0 flex-col gap-1.5 text-[13px] text-mu'

  return (
    <Modal titulo="Adicionar estudo" onFechar={onFechar} largura={520}>
      <div onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && (e.preventDefault(), salvar())} className="flex flex-col gap-3.5">
        <label className={rotulo}>
          Matéria
          <select value={disciplinaId} onChange={(e) => (setDisciplinaId(e.target.value), setTopicoId(''))} className={campoBase}>
            {disciplinas.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nome}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={rotulo}>
            Tipo
            <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoAtividade)} className={campoBase}>
              {TIPOS.map((t) => (
                <option key={t.v} value={t.v}>
                  {t.r}
                </option>
              ))}
            </select>
          </label>
          <label className={rotulo}>
            Duração (min)
            <input type="number" min={5} max={1440} step={5} value={duracao || ''} onChange={(e) => setDuracao(lerInteiro(e.target.value))} className={cx(campoBase, 'num')} />
          </label>
        </div>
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
        {ciclo ? (
          <label className={rotulo}>
            Posição
            <select value={depoisDe} onChange={(e) => setDepoisDe(e.target.value)} className={campoBase}>
              <option value="">Próxima sessão</option>
              {pendentes.map((p, i) => (
                <option key={p.ids[0]} value={p.ids.at(-1)}>
                  {i === pendentes.length - 1 ? 'Fim da volta' : `Depois da ${ciclo.sessoes.indexOf(p) + 1}ª, ${p.disciplina}`}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="flex flex-col gap-2">
            <label className={rotulo}>
              Dia
              <input type="date" min={s.hoje} max={s.fim} value={data} disabled={naBandeja} onChange={(e) => setData(e.target.value)} className={cx(campoBase, 'num disabled:opacity-60')} />
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[13px]">
              <input type="checkbox" checked={naBandeja} onChange={(e) => setNaBandeja(e.target.checked)} className="h-4 w-4 accent-[var(--gold)]" />
              Deixar na bandeja, sem dia
            </label>
          </div>
        )}
        {trava && <TravaAviso mensagem={trava} onConfirmar={() => salvar(true)} onEscolher={() => setTrava(null)} />}
        {erro && (
          <p role="alert" className="m-0 rounded-md border border-al bg-al-bg px-3 py-2 text-[13px] text-al-tx">
            {erro}
          </p>
        )}
        <div className="flex justify-end gap-2 celular:[&>button]:flex-1">
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" onClick={() => salvar()} disabled={salvando || !valido}>
            Adicionar
          </Botao>
        </div>
      </div>
    </Modal>
  )
}

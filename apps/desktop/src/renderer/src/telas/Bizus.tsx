// SPEC 4.9 — aba Bizus de Materiais (prévia b3); na web, que não tem Materiais, é uma tela própria.
import { Download, Pencil, Plus, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DisciplinaEdital, FiltroBizus, ResumoBizu } from '../../../shared/canais'
import { pf } from '../api'
import { ExportarBizu } from '../componentes/bizu/exportar'
import { Modal } from '../componentes/modal'
import { Botao, Cartao, Titulo, campoBase, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { quandoEditado } from '../formato'

type Escolha = { disciplinaId: string; topicoId: string }

/** Matéria e assunto: o assunto libera depois da matéria. */
function Filtros({ materias, valor, onChange, vazio, comRotulo }: { materias: DisciplinaEdital[]; valor: Escolha; onChange(v: Escolha): void; vazio: [string, string]; comRotulo?: boolean }) {
  const topicos = materias.find((d) => d.id === valor.disciplinaId)?.topicos ?? []
  const classe = cx(campoBase, comRotulo ? 'w-full' : 'max-w-[260px] text-[13px]', 'disabled:opacity-60')
  const rotulo = (nome: string) => (comRotulo ? <span>{nome}</span> : <span className="sr-only">{nome}</span>)
  return (
    <>
      <label className="flex flex-col gap-1 text-xs text-mu">
        {rotulo('Matéria')}
        <select value={valor.disciplinaId} onChange={(e) => onChange({ disciplinaId: e.target.value, topicoId: '' })} className={classe}>
          <option value="">{vazio[0]}</option>
          {materias.map((d) => (
            <option key={d.id} value={d.id}>{d.nome}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-mu">
        {rotulo('Assunto')}
        <select value={valor.topicoId} disabled={!topicos.length} title={valor.disciplinaId ? undefined : 'Escolha a matéria primeiro'} onChange={(e) => onChange({ ...valor, topicoId: e.target.value })} className={classe}>
          <option value="">{vazio[1]}</option>
          {topicos.map((t) => (
            <option key={t.id} value={t.id}>{t.titulo}</option>
          ))}
        </select>
      </label>
    </>
  )
}

function NovoBizu({ materias, inicial, onFechar }: { materias: DisciplinaEdital[]; inicial: Escolha; onFechar(): void }) {
  const { abrirBizu } = useEstado()
  const [escolha, setEscolha] = useState(inicial)
  return (
    <Modal titulo="Novo Bizu" onFechar={onFechar} largura={520}>
      <Filtros materias={materias} valor={escolha} onChange={setEscolha} vazio={['Escolha…', 'Escolha…']} comRotulo />
      <p className="m-0 text-xs text-mu">Se o assunto já tem Bizu, ele é aberto.</p>
      <div className="flex justify-end gap-2">
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante="primario" disabled={!escolha.topicoId} onClick={() => (onFechar(), abrirBizu({ topicoId: escolha.topicoId }))}>Abrir o Bizu</Botao>
      </div>
    </Modal>
  )
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function TelaBizus() {
  return (
    <>
      <Titulo sub="O material que você escreveu, por assunto">Bizus</Titulo>
      <Bizus />
    </>
  )
}

export function Bizus() {
  const { avisar, abrirBizu, versaoBizu } = useEstado()
  const [materias, setMaterias] = useState<DisciplinaEdital[]>([])
  const [filtro, setFiltro] = useState<Escolha>({ disciplinaId: '', topicoId: '' })
  const [texto, setTexto] = useState('')
  const [lista, setLista] = useState<ResumoBizu[] | null>(null)
  const [novo, setNovo] = useState(false)
  const [exportar, setExportar] = useState<string | null>(null)

  useEffect(() => {
    void pf('editalProgresso')
      .then((ds) => setMaterias(ds.filter((d) => d.topicos.length > 0)))
      .catch((e: Error) => avisar('erro', e.message))
  }, [avisar])
  useEffect(() => {
    let vivo = true
    const f: FiltroBizus = { ...(filtro.disciplinaId && { disciplinaId: filtro.disciplinaId }), ...(filtro.topicoId && { topicoId: filtro.topicoId }), ...(texto.trim() && { texto }) }
    void pf('bizuListar', f)
      .then((r) => vivo && setLista(r))
      .catch((e: Error) => avisar('erro', e.message))
    return () => {
      vivo = false
    }
  }, [filtro, texto, versaoBizu, avisar])

  const filtrando = !!(filtro.disciplinaId || texto.trim())
  const paginas = lista?.reduce((n, b) => n + b.paginas.length, 0) ?? 0
  const th = 'px-4 py-3 text-left text-xs font-normal text-mu'

  return (
    <>
      <p className="m-0 hidden text-[13px] text-mu toque:block">Para editar, prefira o computador.</p>
      <div className="flex flex-wrap items-center gap-2.5">
        <Filtros materias={materias} valor={filtro} onChange={setFiltro} vazio={['Todas as matérias', 'Todos os assuntos']} />
        <label className={cx(campoBase, 'moldura-busca flex min-w-[220px] flex-1 items-center gap-2 toque:h-11')}>
          <Search size={15} className="text-mu" aria-hidden />
          <input type="search" aria-label="Buscar no texto dos Bizus" placeholder="Buscar no texto dos Bizus" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={200} className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-tx outline-none" />
        </label>
        <Botao variante="primario" onClick={() => setNovo(true)}>
          <Plus size={15} aria-hidden /> Novo Bizu
        </Botao>
      </div>

      {lista && !lista.length && (
        <Cartao className="p-6 text-center text-sm text-mu">
          {filtrando ? 'Nenhum Bizu com esses filtros.' : 'Nenhum Bizu ainda. Use "Novo Bizu", ou a lâmpada de um assunto no Edital.'}
        </Cartao>
      )}
      {!!lista?.length && (
        <Cartao className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-bd">
                <th scope="col" className={th}>Matéria</th>
                <th scope="col" className={th}>Assunto</th>
                <th scope="col" className={th}>Páginas</th>
                <th scope="col" className={th}>Última edição</th>
                <th scope="col" className={th}><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((b) => (
                <tr key={b.topicoId} className="border-b border-bd last:border-b-0">
                  <td className="px-4 py-3">{b.disciplina}</td>
                  <td className="w-full max-w-0 px-4 py-3 celular:max-w-none celular:min-w-[200px]">
                    <strong className="block text-[13.5px] leading-snug">{b.topico}</strong>
                    <span className="block truncate text-xs text-mu">{b.paginas.join(' · ')}</span>
                  </td>
                  <td className="num px-4 py-3">{b.paginas.length}</td>
                  <td className="num px-4 py-3 whitespace-nowrap text-mu">{quandoEditado(b.editadoEm)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <Botao tamanho="sm" aria-label={`Abrir o Bizu de ${b.topico}`} onClick={() => abrirBizu({ topicoId: b.topicoId })}>
                      <Pencil size={14} aria-hidden /> Abrir
                    </Botao>{' '}
                    <Botao tamanho="sm" aria-label={`Exportar em PDF o Bizu de ${b.topico}`} onClick={() => setExportar(b.topicoId)}>
                      <Download size={14} aria-hidden /> PDF
                    </Botao>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Cartao>
      )}
      {!!lista?.length && (
        <span className="text-[13px] text-mu" aria-live="polite">
          {plural(lista.length, 'Bizu', 'Bizus')}, {plural(paginas, 'página', 'páginas')}
        </span>
      )}

      {exportar && <ExportarBizu topicoId={exportar} onFechar={() => setExportar(null)} />}
      {novo && <NovoBizu materias={materias} inicial={filtro} onFechar={() => setNovo(false)} />}
    </>
  )
}

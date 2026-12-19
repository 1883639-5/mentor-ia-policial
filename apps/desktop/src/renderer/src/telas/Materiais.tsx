// SPEC 4.9 / 6.14 — busca nos materiais (FTS5) e Caderno de Erros. Prévia da Fase 4 aprovada.
import { FileText, RefreshCw, Search } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { EntradaCaderno, EstadoIndexador, EstadoIndice, ResultadoBusca } from '../../../shared/canais'
import { pf } from '../api'
import { Botao, Cartao, Titulo, campoBase, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { Bizus } from './Bizus'

type Aba = 'busca' | 'bizus' | 'caderno'

const juntar = (pasta: string, rel: string): string => `${pasta.replace(/[\\/]+$/, '')}\\${rel.replace(/\//g, '\\')}`
const paginas = (r: { paginaIni: number; paginaFim: number }): string => (r.paginaIni === r.paginaFim ? `p. ${r.paginaIni}` : `p. ${r.paginaIni}–${r.paginaFim}`)

export function Materiais() {
  const { avisar, config } = useEstado()
  const [aba, setAba] = useState<Aba>('busca')
  const [indice, setIndice] = useState<EstadoIndice | null>(null)
  const [indexador, setIndexador] = useState<EstadoIndexador | null>(null)

  const ler = useCallback(() => {
    pf('materiaisEstado')
      .then((e) => (setIndice(e.indice), setIndexador(e.indexador)))
      .catch((e: Error) => avisar('erro', e.message))
  }, [avisar])
  useEffect(() => {
    ler()
    return window.pf.aoMudarMateriais((e) => {
      setIndexador(e)
      if (!e.rodando) ler()
    })
  }, [ler])

  const reindexar = () => void pf('materiaisReindexar').then((e) => (setIndexador(e), e.erro && avisar('erro', e.erro))).catch((e: Error) => avisar('erro', e.message))
  const p = indexador?.progresso
  const pronto = (indice?.documentos ?? 0) > 0

  return (
    <>
      <Titulo
        sobre="MATERIAIS · SEUS PDFS E DOCUMENTOS"
        acao={
          // contagem e Reindexar são dos arquivos da pasta: não valem para os Bizus
          aba === 'bizus' ? undefined : <div className="flex flex-wrap items-center gap-3">
            <span className="text-[13px] text-mu" aria-live="polite">
              {indexador?.rodando
                ? p && p.total > 0
                  ? `Indexando ${p.feitos} de ${p.total}…`
                  : 'Varrendo a pasta…'
                : indice
                  ? `${indice.documentos} documentos · ${indice.paginas.toLocaleString('pt-BR')} páginas${indice.ultimaIndexacao ? '' : ''}`
                  : ''}
            </span>
            <Botao onClick={reindexar} disabled={indexador?.rodando}>
              <RefreshCw size={15} className={cx(indexador?.rodando && 'animate-spin')} aria-hidden /> Reindexar
            </Botao>
          </div>
        }
      >
        Materiais
      </Titulo>
      {indexador?.rodando && p && p.total > 0 && (
        <div role="progressbar" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.feitos} aria-label="Progresso da indexação" className="h-1.5 rounded-sm bg-neutro-bg">
          <div className="h-1.5 rounded-sm bg-gold" style={{ width: `${(p.feitos / p.total) * 100}%` }} />
        </div>
      )}
      {indexador?.erro && <Cartao className="border-al px-4 py-3 text-sm text-al-tx">{indexador.erro}</Cartao>}
      <nav aria-label="Materiais" className="flex w-fit rounded-lg border border-bd bg-sf p-[3px]">
        {([['busca', 'Busca'], ['bizus', 'Bizus'], ['caderno', 'Cadernos .docx']] as const).map(([id, nome]) => (
          <button key={id} type="button" aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)} className={cx('h-[34px] cursor-pointer rounded-md border-0 px-3.5 text-sm font-semibold', aba === id ? 'bg-gold-bg text-gold-tx' : 'bg-transparent text-mu hover:text-tx')}>
            {nome}
          </button>
        ))}
      </nav>
      {aba === 'busca' && <Busca pasta={config?.pastaMateriais ?? ''} pronto={pronto} indice={indice} />}
      {aba === 'bizus' && <Bizus />}
      {aba === 'caderno' && <Caderno pronto={pronto} />}
    </>
  )
}

function Busca({ pasta, pronto, indice }: { pasta: string; pronto: boolean; indice: EstadoIndice | null }) {
  const { avisar, disciplinas } = useEstado()
  const [texto, setTexto] = useState('')
  const [disc, setDisc] = useState('')
  const [achou, setAchou] = useState<{ resultados: ResultadoBusca[]; total: number; documentos: number; ms: number } | null>(null)

  useEffect(() => {
    if (!texto.trim()) {
      setAchou(null)
      return
    }
    let vivo = true
    const t = setTimeout(() => {
      pf('materiaisBuscar', texto, disc || undefined)
        .then((r) => vivo && setAchou(r))
        .catch((e: Error) => avisar('erro', e.message))
    }, 220)
    return () => {
      vivo = false
      clearTimeout(t)
    }
  }, [texto, disc, avisar])

  const abrir = (rel: string) => void pf('abrirArquivo', juntar(pasta, rel)).catch((e: Error) => avisar('erro', e.message))
  const nome = (rel: string) => rel.split('/').pop() ?? rel
  const precisam = indice ? indice.semTexto.length + indice.pendentesExport.length + indice.comErro.length : 0

  return (
    <>
      <Cartao className="flex flex-wrap items-center gap-3 p-4">
        <label className="relative flex min-w-[260px] flex-1 items-center">
          <span className="sr-only">Buscar nos materiais</span>
          <Search size={16} className="absolute left-3 text-mu" aria-hidden />
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar nos seus materiais (ex.: lavagem de dinheiro, RAID, DHCP)" className={cx(campoBase, 'w-full pl-9')} />
        </label>
        <label className="flex items-center gap-2 text-[13px] text-mu">
          Disciplina
          <select value={disc} onChange={(e) => setDisc(e.target.value)} className={campoBase}>
            <option value="">Todas</option>
            {disciplinas.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nome}
              </option>
            ))}
          </select>
        </label>
      </Cartao>

      {!pronto && (
        <Cartao className="p-8 text-center text-sm text-mu">
          {pasta ? 'Ainda não há documentos indexados. Clique em "Reindexar" para o app ler a pasta de materiais.' : 'Configure a pasta de materiais em Configurações e depois clique em "Reindexar".'}
        </Cartao>
      )}

      {pronto && !texto.trim() && <p className="m-0 text-sm text-mu">Digite um termo. A busca ignora acento e maiúsculas, e a última palavra vale como prefixo.</p>}

      {achou && (
        <>
          <p className="m-0 text-[13px] text-mu" aria-live="polite">
            {achou.total === 0 ? 'Nada encontrado.' : `${achou.total} ${achou.total === 1 ? 'trecho' : 'trechos'} em ${achou.documentos} ${achou.documentos === 1 ? 'documento' : 'documentos'} · ${achou.ms} ms`}
            {achou.total > achou.resultados.length && ` · mostrando os ${achou.resultados.length} melhores`}
          </p>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {achou.resultados.map((r, ix) => (
              <li key={r.chunkId} className="an-lista" style={{ ['--i' as string]: ix }}>
                <Cartao className="an-hover flex flex-col gap-2 px-[18px] py-3.5">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <FileText size={15} className="text-mu" aria-hidden />
                    <b className="min-w-0 truncate">{nome(r.documento)}</b>
                    <span className="num text-mu">{paginas(r)}</span>
                    {r.disciplina && <span className="rounded bg-neutro-bg px-2 py-0.5 text-xs font-semibold">{r.disciplina}</span>}
                    <span className="flex-1" />
                    <Botao tamanho="sm" onClick={() => abrir(r.documento)} disabled={!pasta}>
                      Abrir arquivo
                    </Botao>
                  </div>
                  {r.titulo && <span className="text-[13px] font-semibold text-mu">{r.titulo}</span>}
                  <p className="m-0 text-sm leading-relaxed">
                    {r.partes.map((x, i) => (x.marca ? <mark key={i} className="rounded-sm bg-gold-bg px-0.5 font-semibold text-gold-tx">{x.texto}</mark> : <span key={i}>{x.texto}</span>))}
                  </p>
                </Cartao>
              </li>
            ))}
          </ul>
        </>
      )}

      {precisam > 0 && indice && (
        <Cartao aria-labelledby="h-precisam" className="flex flex-col gap-2 px-5 py-4">
          <h2 id="h-precisam" className="m-0 text-[15px] font-bold">
            Precisam de você
          </h2>
          <p className="m-0 text-[13px] leading-normal text-mu">Esses arquivos ficaram fora da busca. Sem texto, o app não encontra nada neles.</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px]">
            {indice.pendentesExport.map((x) => (
              <li key={x.path}>
                <b>{nome(x.path)}</b> <span className="text-mu">· Google Docs: exporte como .docx ou .pdf para a mesma pasta</span>
              </li>
            ))}
            {indice.semTexto.map((x) => (
              <li key={x.path}>
                <b>{nome(x.path)}</b> <span className="text-mu">· PDF só de imagem: faça o OCR e salve de novo</span>
              </li>
            ))}
            {indice.comErro.map((x) => (
              <li key={x.path}>
                <b>{nome(x.path)}</b> <span className="text-al-tx">· {x.erro ?? 'erro ao ler'}</span>
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </>
  )
}

function Caderno({ pronto }: { pronto: boolean }) {
  const { avisar, disciplinas, versaoMotor } = useEstado()
  const [lista, setLista] = useState<EntradaCaderno[] | null>(null)
  const [disc, setDisc] = useState('')
  const [versao, setVersao] = useState(0)
  useEffect(() => {
    pf('cadernoListar', disc || undefined)
      .then(setLista)
      .catch((e: Error) => avisar('erro', e.message))
  }, [disc, versao, versaoMotor, avisar])

  const virar = (e: EntradaCaderno) =>
    void pf('cadernoRascunho', e.id)
      .then(() => (avisar('ok', `Erro nº ${e.numero} virou rascunho em Arena › Cards. Escreva a pergunta e valide.`), setVersao((v) => v + 1)))
      .catch((x: Error) => avisar('erro', x.message))

  if (!lista) return <div aria-busy="true" className="h-40" />
  return (
    <>
      <Cartao className="flex flex-wrap items-center gap-3 p-4">
        <p className="m-0 min-w-[260px] flex-1 text-[13px] leading-normal text-mu">Questões dos seus Cadernos de Erros (arquivos .docx cuja pasta tem "Caderno de Erros" no nome). O clique cria um rascunho de card com o texto do erro; a pergunta você escreve ao validar.</p>
        <label className="flex items-center gap-2 text-[13px] text-mu">
          Disciplina
          <select value={disc} onChange={(e) => setDisc(e.target.value)} className={campoBase}>
            <option value="">Todas</option>
            {disciplinas.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nome}
              </option>
            ))}
          </select>
        </label>
      </Cartao>
      {lista.length === 0 && <Cartao className="p-8 text-center text-sm text-mu">{pronto ? 'Nenhuma questão de Caderno de Erros indexada.' : 'Indexe os materiais para ver o Caderno de Erros aqui.'}</Cartao>}
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {lista.map((e, ix) => (
          <li key={e.id} className="an-lista" style={{ ['--i' as string]: ix }}>
            <Cartao className="an-hover flex flex-col gap-2 px-[18px] py-3.5">
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <b className="num">nº {e.numero}</b>
                <span className="text-mu">
                  {e.banca} · {e.orgao}
                  {e.cargo ? ` · ${e.cargo}` : ''} · {e.ano}
                </span>
                {e.disciplina && <span className="rounded bg-neutro-bg px-2 py-0.5 text-xs font-semibold">{e.disciplina}</span>}
                <span className="flex-1" />
                {e.virouCard ? (
                  <span className="text-xs font-semibold text-ok-tx">já virou card</span>
                ) : (
                  <Botao tamanho="sm" onClick={() => virar(e)} disabled={!e.disciplinaId}>
                    Virar rascunho
                  </Botao>
                )}
              </div>
              <p className="m-0 line-clamp-5 text-sm leading-relaxed whitespace-pre-line">{e.enunciado}</p>
              <span className="text-xs text-mu">{e.documento.split('/').pop()}</span>
            </Cartao>
          </li>
        ))}
      </ul>
    </>
  )
}

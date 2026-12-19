// SPEC 4.8 — escolher o que vai no PDF do Bizu e para onde (prévia b4).
import { Download, Folder } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Bizu } from '../../../../shared/canais'
import { segmentosDoPdfBizu } from '../../../../shared/pdf-nomes'
import { pf } from '../../api'
import { useEstado } from '../../estado'
import { usePerfis } from '../../perfil'
import { Modal } from '../modal'
import { Botao, cx } from '../ui'

const caixa = 'h-4 w-4 flex-none cursor-pointer accent-gold'

export function ExportarBizu({ topicoId, onFechar }: { topicoId: string; onFechar(): void }) {
  const { avisar, config, salvarConfig } = useEstado()
  const { atual } = usePerfis()
  const [bizu, setBizu] = useState<Bizu | null>(null)
  const [fora, setFora] = useState<ReadonlySet<string>>(new Set())
  const [folhaNova, setFolhaNova] = useState(true)
  const [gerando, setGerando] = useState(false)

  useEffect(() => {
    void pf('bizuAbrir', topicoId)
      .then(setBizu)
      .catch((e: Error) => avisar('erro', e.message))
  }, [topicoId, avisar])

  const pasta = config?.pastaExportacao ?? ''
  const marcadas = bizu?.paginas.filter((p) => !fora.has(p.id)).map((p) => p.id) ?? []
  const destino = bizu ? segmentosDoPdfBizu(atual, bizu.disciplina, bizu.topico).slice(0, -1).join(' › ') : ''

  const trocarPasta = async () => {
    try {
      const p = await pf('escolherPasta', 'Pasta dos PDFs exportados')
      if (p) await salvarConfig({ pastaExportacao: p })
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }
  const exportar = async () => {
    setGerando(true)
    try {
      const { arquivo } = await pf('bizuExportarPdf', topicoId, { paginas: marcadas, folhaNova })
      avisar('ok', `PDF salvo em ${arquivo}`)
      onFechar()
    } catch (e) {
      avisar('erro', (e as Error).message)
      setGerando(false)
    }
  }

  return (
    <Modal titulo="Exportar Bizu em PDF" onFechar={onFechar} largura={560}>
      {bizu && !bizu.paginas.length ? (
        <p className="m-0 text-sm text-mu">Este Bizu ainda não tem texto. Escreva algo antes de exportar.</p>
      ) : (
        <>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-1.5 p-0 text-xs text-mu">Páginas no PDF</legend>
            <div className="flex max-h-[240px] flex-col gap-2 overflow-y-auto">
              {bizu?.paginas.map((p, i) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-2.5 text-[13.5px]">
                  <input
                    type="checkbox"
                    className={caixa}
                    checked={!fora.has(p.id)}
                    onChange={() => setFora((f) => new Set(f.has(p.id) ? [...f].filter((x) => x !== p.id) : [...f, p.id]))}
                  />
                  {i + 1}. {p.titulo}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-center gap-2.5 border-t border-bd pt-3.5 text-[13.5px]">
            <input type="checkbox" className={caixa} checked={folhaNova} onChange={(e) => setFolhaNova(e.target.checked)} />
            Começar cada página em folha nova
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-mu">Salvar em</span>
            <div className="flex items-center gap-2">
              <span className={cx('num flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-bd bg-bg px-3 text-[13px]', !pasta && 'text-mu')} title={pasta}>
                <Folder size={15} className="flex-none text-mu" aria-hidden />
                <span className="truncate">{pasta || 'Nenhuma pasta escolhida'}</span>
              </span>
              <Botao onClick={() => void trocarPasta()}>{pasta ? 'Trocar pasta' : 'Escolher pasta'}</Botao>
            </div>
            <span className="text-xs leading-relaxed text-mu">Vai para {destino}. Se o PDF já existir, a versão nova fica no lugar dele.</span>
          </div>
        </>
      )}
      <div className="flex justify-end gap-2">
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante="primario" disabled={!pasta || !marcadas.length || gerando} onClick={() => void exportar()}>
          <Download size={15} aria-hidden /> {gerando ? 'Gerando…' : 'Exportar PDF'}
        </Botao>
      </div>
    </Modal>
  )
}

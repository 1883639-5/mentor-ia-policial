// Pasta dos PDFs exportados (Bizu e caderno de erros), dentro da janela de exportar.
import { Folder, Printer } from 'lucide-react'
import { pf } from '../api'
import { useEstado } from '../estado'
import { recursos } from '../recursos'
import { Botao, cx } from './ui'

/** `destino` é o caminho dentro da pasta escolhida, para a pessoa saber onde procurar. */
export function SalvarEm({ destino }: { destino: string }) {
  const { avisar, config, salvarConfig } = useEstado()
  const pasta = config?.pastaExportacao ?? ''

  const trocar = async () => {
    try {
      const p = await pf('escolherPasta', 'Pasta dos PDFs exportados')
      if (p) await salvarConfig({ pastaExportacao: p })
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }

  // sem pasta (web): o PDF sai pela impressão do navegador
  if (!recursos().pastas) {
    return (
      <div className="flex items-start gap-2.5 rounded-sm border border-bd bg-sf2 px-3.5 py-3 text-[13.5px]">
        <Printer size={16} className="mt-0.5 flex-none text-mu" aria-hidden />
        <span>O navegador abre a impressão. Em Destino, escolha "Salvar como PDF".</span>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-mu">Salvar em</span>
      <div className="flex items-center gap-2">
        <span className={cx('num flex h-[38px] min-w-0 flex-1 items-center gap-2 rounded-md border border-bd bg-sf2 px-3 text-[13px]', !pasta && 'text-mu')} title={pasta}>
          <Folder size={15} className="flex-none text-mu" aria-hidden />
          <span className="truncate">{pasta || 'Nenhuma pasta escolhida'}</span>
        </span>
        <Botao onClick={() => void trocar()}>{pasta ? 'Trocar pasta' : 'Escolher pasta'}</Botao>
      </div>
      <span className="text-xs leading-relaxed text-mu">Vai para {destino}. Se o PDF já existir, a versão nova fica no lugar dele.</span>
    </div>
  )
}

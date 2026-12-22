// O texto do Bizu que não deu para gravar antes de fechar o app, para a pessoa copiar.
import { campoBase, cx } from '../../../desktop/src/renderer/src/componentes/ui'

export function TextosNaoSalvos({ textos, linhas = 8 }: { textos: string[]; linhas?: number }) {
  if (textos.length === 0) return null
  return (
    <div className="flex w-full flex-col gap-2 text-left text-sm">
      <p id="nao-salvo" role="alert" className="m-0 text-al-tx">
        Não consegui salvar o que você estava escrevendo no Bizu. Copie o texto antes de continuar.
      </p>
      <textarea readOnly aria-labelledby="nao-salvo" rows={linhas} value={textos.join('\n\n')} onFocus={(e) => e.target.select()} className={cx(campoBase, 'h-auto w-full resize-y py-2')} />
    </div>
  )
}

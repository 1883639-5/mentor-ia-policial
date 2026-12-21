// No lugar do app, quando outra aba está com ele aberto (prévia web, 6). Se algum texto não gravou antes de ceder a vez, ele aparece aqui para copiar.
import { useState } from 'react'
import { Logo } from '../../../desktop/src/renderer/src/componentes/logo'
import { Botao, campoBase, cx } from '../../../desktop/src/renderer/src/componentes/ui'
import { PaginaDeAviso } from './pagina-de-aviso'

export function AvisoDeAba({ aoUsar, naoSalvos = [] }: { aoUsar(): void; naoSalvos?: string[] }) {
  const [ocupado, setOcupado] = useState(false)
  return (
    <PaginaDeAviso figura={<Logo tamanho={56} />} titulo="O DelogoCon já está aberto em outra aba">
      <p className="m-0 text-[15px] text-mu">Só uma aba grava por vez, para nada se perder.</p>
      {naoSalvos.length > 0 && (
        <div className="flex w-full flex-col gap-2 text-left text-sm">
          <p id="nao-salvo" role="alert" className="m-0 text-al-tx">
            Não consegui salvar o que você estava escrevendo no Bizu. Copie o texto antes de continuar.
          </p>
          <textarea readOnly aria-labelledby="nao-salvo" rows={8} value={naoSalvos.join('\n\n')} onFocus={(e) => e.target.select()} className={cx(campoBase, 'h-auto w-full resize-y py-2')} />
        </div>
      )}
      <Botao
        variante="primario"
        tamanho="lg"
        disabled={ocupado}
        onClick={() => {
          // a outra aba tem até 3 s para gravar o que falta
          setOcupado(true)
          aoUsar()
        }}
      >
        Usar aqui
      </Botao>
    </PaginaDeAviso>
  )
}

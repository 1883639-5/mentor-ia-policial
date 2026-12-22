// No lugar do app, quando outra aba ou janela está com ele aberto (prévia web, 6). Se algum texto não gravou antes de ceder a vez, ele aparece aqui para copiar.
import { useState } from 'react'
import { Logo } from '../../../desktop/src/renderer/src/componentes/logo'
import { Botao } from '../../../desktop/src/renderer/src/componentes/ui'
import { PaginaDeAviso } from './pagina-de-aviso'
import { TextosNaoSalvos } from './textos-nao-salvos'

export function AvisoDeAba({ aoUsar, naoSalvos = [] }: { aoUsar(): void; naoSalvos?: string[] }) {
  const [ocupado, setOcupado] = useState(false)
  return (
    <PaginaDeAviso figura={<Logo tamanho={56} />} titulo="O DelogoCon já está aberto em outra aba ou janela">
      <p className="m-0 text-[15px] text-mu">Só uma grava por vez, para nada se perder.</p>
      <TextosNaoSalvos textos={naoSalvos} />
      <Botao
        variante="primario"
        tamanho="lg"
        disabled={ocupado}
        onClick={() => {
          // a outra tem até 3 s para gravar o que falta
          setOcupado(true)
          aoUsar()
        }}
      >
        Usar aqui
      </Botao>
    </PaginaDeAviso>
  )
}

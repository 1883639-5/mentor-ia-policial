import type { ReactNode } from 'react'
import { Cartao } from '../../../desktop/src/renderer/src/componentes/ui'

/** Um cartão no meio da página inteira, para quando o app não pode abrir. */
export function PaginaDeAviso({ figura, titulo, children }: { figura: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <main className="flex h-full overflow-y-auto fundo-pontos p-8 text-tx">
      <Cartao className="m-auto flex w-[520px] max-w-full flex-col items-center gap-4 px-8 py-9 text-center">
        {figura}
        <h1 className="m-0 font-titulo text-2xl text-balance">{titulo}</h1>
        {children}
      </Cartao>
    </main>
  )
}

// O `lazy` do React derruba a página inteira quando o arquivo não chega; aqui, só esta parte vira um aviso.
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { carregarParte } from '../carregar'

export function carregarDepois<P extends object>(importar: () => Promise<{ default: ComponentType<P> }>): LazyExoticComponent<ComponentType<P>> {
  return lazy(() =>
    carregarParte(importar).catch((e: Error) => ({
      default: () => (
        <p role="alert" className="m-0 p-8 text-sm text-al-tx">
          {e.message}
        </p>
      )
    }))
  )
}

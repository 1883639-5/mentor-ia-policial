// Os caminhos pelo menu do navegador, conferidos na ajuda do Chrome e do Edge (SPEC 4.17).
import { describe, expect, it } from 'vitest'
import { CAMINHOS } from '../src/renderer/src/componentes/instalacao'

describe('instalar pelo menu do navegador', () => {
  it('diz o caminho do Chrome e o do Edge', () => {
    expect(CAMINHOS).toEqual({
      Chrome: ['Mais (⋮), no alto à direita', 'Transmitir, salvar e compartilhar', 'Instalar esta página como um app…'],
      Edge: ['Configurações e muito mais (…), no alto à direita', 'Mais ferramentas', 'Aplicativos', 'Instale este site como um aplicativo']
    })
  })
})

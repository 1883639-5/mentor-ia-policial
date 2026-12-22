// Os caminhos pelo menu do navegador, conferidos na ajuda do Chrome e do Edge (SPEC 4.17).
import { describe, expect, it } from 'vitest'
import { CAMINHOS, INSTALAR_NO_APARELHO } from '../src/renderer/src/textos'

describe('instalar no celular e no tablet', () => {
  it('diz o que fazer em cada situação', () => {
    expect(INSTALAR_NO_APARELHO).toEqual({
      titulo: 'Instalar no aparelho',
      oferta: 'O DelogoCon ganha ícone na tela inicial e abre sem a barra do navegador. É o mesmo app, com a mesma conta e os mesmos registros.',
      android: 'Se você já instalou, abra o DelogoCon pelo ícone. Se não, instale pelo menu do navegador:',
      passosAndroid: ['Abra o menu do navegador', 'Toque em **Instalar app** ou em **Adicionar à tela inicial**'],
      apple: 'Toque em **Compartilhar** e depois em **Adicionar à Tela de Início**. No app instalado, entre de novo com a sua conta: os registros descem da nuvem. Antes, espere aparecer **Salvo** no alto.',
      instalado: '**Instalado.** Abra o DelogoCon pelo ícone na tela inicial.',
      naJanela: '**Você está no app instalado.** Para desinstalar, segure o ícone na tela inicial. Antes, espere aparecer **Salvo** no alto: o que não subiu se perde.'
    })
  })
})

describe('instalar pelo menu do navegador', () => {
  it('diz o caminho do Chrome e o do Edge', () => {
    expect(CAMINHOS).toEqual({
      Chrome: ['Mais (⋮), no alto à direita', 'Transmitir, salvar e compartilhar', 'Instalar esta página como um app…'],
      Edge: ['Configurações e muito mais (…), no alto à direita', 'Mais ferramentas', 'Aplicativos', 'Instale este site como um aplicativo']
    })
  })
})

// Fontes do Bizu embutidas no PDF (o documento não carrega nada de fora). Só o alfabeto latino.
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff2?inline'
import inter400i from '@fontsource/inter/files/inter-latin-400-italic.woff2?inline'
import inter600 from '@fontsource/inter/files/inter-latin-600-normal.woff2?inline'
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff2?inline'
import inter700i from '@fontsource/inter/files/inter-latin-700-italic.woff2?inline'
import plusJakartaSans700 from '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2?inline'
import plusJakartaSans800 from '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-800-normal.woff2?inline'
import jetbrainsMono400 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2?inline'
import jetbrainsMono700 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2?inline'
import sourceSerif400 from '@fontsource/source-serif-4/files/source-serif-4-latin-400-normal.woff2?inline'
import sourceSerif400i from '@fontsource/source-serif-4/files/source-serif-4-latin-400-italic.woff2?inline'
import sourceSerif700 from '@fontsource/source-serif-4/files/source-serif-4-latin-700-normal.woff2?inline'
import sourceSerif700i from '@fontsource/source-serif-4/files/source-serif-4-latin-700-italic.woff2?inline'
import patrickHand400 from '@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2?inline'

export const FONTES_PDF = [
  ['Inter', 400, 'normal', inter400],
  ['Inter', 400, 'italic', inter400i],
  ['Inter', 600, 'normal', inter600],
  ['Inter', 700, 'normal', inter700],
  ['Inter', 700, 'italic', inter700i],
  ['Plus Jakarta Sans', 700, 'normal', plusJakartaSans700],
  ['Plus Jakarta Sans', 800, 'normal', plusJakartaSans800],
  ['JetBrains Mono', 400, 'normal', jetbrainsMono400],
  ['JetBrains Mono', 700, 'normal', jetbrainsMono700],
  ['Source Serif 4', 400, 'normal', sourceSerif400],
  ['Source Serif 4', 400, 'italic', sourceSerif400i],
  ['Source Serif 4', 700, 'normal', sourceSerif700],
  ['Source Serif 4', 700, 'italic', sourceSerif700i],
  ['Patrick Hand', 400, 'normal', patrickHand400]
].map(([familia, peso, estilo, url]) => `@font-face{font-family:'${familia}';font-weight:${peso};font-style:${estilo};src:url(${url}) format('woff2')}`)
  .join('\n')

// Junta tudo num arquivo só: node juntar.cjs → relogio-em-bits.html
const fs = require('fs'), path = require('path')
const ler = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8')
const fontes = [500, 600].map((p) => `@font-face{font-family:Saira;font-weight:${p};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, `../cenas-pixel/fontes/saira-latin-${p}-normal.woff2`)).toString('base64')}) format('woff2')}`).join('\n')
fs.writeFileSync(path.join(__dirname, 'relogio-em-bits.html'), ler('modelo.html').replace('/*FONTES*/', () => fontes).replace('/*DADOS*/', () => ler('dados.js')).replace('/*RELOGIO*/', () => ler('relogio.js')))

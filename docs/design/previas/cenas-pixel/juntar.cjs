/* Gera cenas-pixel.html, a prévia em arquivo único: node juntar.cjs */
const fs = require('fs');
const ler = (f) => fs.readFileSync(__dirname + '/' + f);
const html = ler('index.html')
  .toString()
  .replace(/url\((fontes\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${ler(f).toString('base64')})`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${ler(f)}</script>`);
fs.writeFileSync(__dirname + '/cenas-pixel.html', html);

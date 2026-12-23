// SPEC 4.8 — o documento que vira PDF: sempre claro, em A4, sem nada carregado de fora.
import { FUSO, type BlocoBizu, type DocBizu, type TrechoBizu } from '@pf/core-engine'
import type { MotivoErro } from './canais'
import { ROTULO_MOTIVO } from './motivos'

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function dataHoraBR(instante: string, fuso = FUSO): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(instante))
}

function trecho(t: TrechoBizu): string {
  if (t.type === 'hardBreak') return '<br>'
  // a primeira marca é a de fora, como na tela
  return [...(t.marks ?? [])].reverse().reduce((dentro, m) => {
    if (m.type === 'bold') return `<b>${dentro}</b>`
    if (m.type === 'italic') return `<i>${dentro}</i>`
    if (m.type === 'underline') return `<u>${dentro}</u>`
    if (m.type === 'marca') return `<mark class="m-${m.attrs.cor}">${dentro}</mark>`
    const { fonte, tamanho, cor } = (m as Extract<typeof m, { type: 'estilo' }>).attrs
    const classes = [fonte && `f-${fonte}`, cor && `c-${cor}`].filter(Boolean).join(' ')
    // 16 px da tela = 12 pt no papel
    return `<span${classes ? ` class="${classes}"` : ''}${tamanho ? ` style="font-size:${tamanho * 0.75}pt"` : ''}>${dentro}</span>`
  }, esc(t.text))
}

function bloco(b: BlocoBizu): string {
  if (b.type === 'bulletList' || b.type === 'orderedList') {
    const itens = b.content.map((i) => `<li>${i.content.map(bloco).join('')}</li>`).join('')
    if (b.type === 'bulletList') return `<ul>${itens}</ul>`
    return `<ol${b.attrs?.start ? ` start="${b.attrs.start}"` : ''}>${itens}</ol>`
  }
  const dentro = b.content?.map(trecho).join('') || '<br>'
  // o título da página é o h2 do papel; os do texto vêm abaixo dele
  const tag = b.type === 'heading' ? (b.attrs.level === 1 ? 'h3' : 'h4') : 'p'
  const alinhar = b.attrs?.alinhar
  return `<${tag}${alinhar ? ` data-alinhar="${alinhar}"` : ''}>${dentro}</${tag}>`
}

// o mesmo desenho de apps/desktop/build/icone.svg; o teste da marca acusa se os dois se separarem
const LOGO =
  '<svg width="40" height="40" viewBox="0 0 512 512"><rect width="512" height="512" rx="72" fill="#211f1c"/><path d="M140 104 H256 A152 152 0 0 1 256 408 H140 Z" fill="none" stroke="#f1eee9" stroke-width="46"/><path d="M202 260 L248 304 L328 206" fill="none" stroke="#d6963a" stroke-width="46"/></svg>'

// cores do tema claro (estilos.css)
const CSS = `*{box-sizing:border-box;margin:0}
body{font:400 12pt/1.6 Inter,sans-serif;color:#0f172a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
header{border-bottom:2px solid #d4af37;padding-bottom:14px;margin-bottom:22px;display:flex;flex-direction:column;gap:14px}
.marca{display:flex;gap:11px;align-items:center}.marca b{font:800 17pt/1.1 'Plus Jakarta Sans',Inter,sans-serif;letter-spacing:-.4px;display:block}.marca b span{color:#6e5200}.marca small{font-size:9.5pt;color:#526071}
dl{display:grid;grid-template-columns:1fr 1fr;gap:7px 34px}dl .larga{grid-column:1/-1}dt{font-size:8.5pt;color:#526071;line-height:1.3}dd{font-weight:600;font-size:10.5pt;line-height:1.35}
.folha{overflow-wrap:anywhere}.folha>*+*,li>*+*{margin-top:8px}.folha+.folha{margin-top:22px}.novas .folha+.folha{margin-top:0;break-before:page}
h2,h3,h4{font-family:'Plus Jakarta Sans',Inter,sans-serif;line-height:1.3;break-after:avoid}h2{font-size:18pt;font-weight:800}h3{font-size:15pt;font-weight:800}h4{font-size:13pt;font-weight:700}
p,h2,h3,h4{white-space:pre-wrap}[data-alinhar=centro]{text-align:center}[data-alinhar=justificado]{text-align:justify}ul,ol{padding-left:22px}ul{list-style:disc}ol{list-style:decimal}li+li{margin-top:4px}li{break-inside:avoid}
.f-serif{font-family:'Source Serif 4',Georgia,serif}.f-mono{font-family:'JetBrains Mono',monospace}.f-mao{font-family:'Patrick Hand',cursive}
.c-vermelho{color:#9f1239}.c-azul{color:#1e40af}.c-verde{color:#065f46}
mark{color:#0f172a;border-radius:3px;padding:0 2px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.m-amarelo{background:#fde68a}.m-verde{background:#bbf7d0}.m-azul{background:#bfdbfe}.m-rosa{background:#fbcfe8}.m-laranja{background:#fed7aa}
.grupo{font-size:13pt;font-weight:700;margin:20px 0 10px}header+.grupo{margin-top:0}.grupo small{font:400 9.5pt Inter,sans-serif;color:#526071;margin-left:8px;white-space:nowrap}
.erro{break-inside:avoid;border:1px solid #d5dce6;border-radius:8px;padding:12px 14px;margin-bottom:10px;font-size:10.5pt;line-height:1.5;overflow-wrap:anywhere;display:flex;flex-direction:column;gap:7px}
.erro .topo{display:flex;justify-content:space-between;font-size:9pt;color:#526071}.erro .topo b{color:#9f1239}.erro p{white-space:pre-wrap}.erro .certa{background:#e7f7f0;color:#065f46;border-radius:6px;padding:6px 10px}.erro .nota{color:#3b4757}`

/** Página HTML com o cabeçalho do app. `linhas` são os pares rótulo/valor; o corpo já vem em HTML. */
export function documentoPdf(d: { tipo: string; linhas: [rotulo: string, valor: string, larga?: boolean][]; corpo: string; fontes: string }): string {
  const linhas = d.linhas.map(([r, v, larga]) => `<div${larga ? ' class="larga"' : ''}><dt>${esc(r)}</dt><dd>${esc(v)}</dd></div>`).join('')
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:"><title>${esc(d.tipo)}</title><style>${d.fontes}\n${CSS}</style></head><body><header><div class="marca">${LOGO}<div><b>Delogo<span>Con</span></b><small>${esc(d.tipo)}</small></div></div><dl>${linhas}</dl></header>${d.corpo}</body></html>`
}

export function htmlDoBizu(d: { concurso: string; materia: string; assunto: string; editadoEm: string; folhaNova: boolean; fontes: string; paginas: { titulo: string; conteudo: DocBizu }[] }): string {
  const folhas = d.paginas
    // "Página 2" é só o nome que o app deu: no papel não informa nada
    .map((p) => `<article class="folha">${/^Página \d+$/.test(p.titulo) ? '' : `<h2>${esc(p.titulo)}</h2>`}${p.conteudo.content.map(bloco).join('')}</article>`)
    .join('')
  return documentoPdf({
    tipo: 'Bizu',
    linhas: [
      ['Concurso', d.concurso],
      ['Matéria', d.materia],
      ['Assunto', d.assunto, true],
      ['Última edição', dataHoraBR(d.editadoEm), true]
    ],
    corpo: `<main class="folhas${d.folhaNova ? ' novas' : ''}">${folhas}</main>`,
    fontes: d.fontes
  })
}

type ErroDoPdf = { motivo: MotivoErro; enunciado: string; respostaCerta: string | null; anotacao: string | null; criadoEm: string }

const contar = (n: number): string => `${n} ${n === 1 ? 'erro' : 'erros'}`

function cartaoDeErro(e: ErroDoPdf): string {
  const topo = `<div class="topo"><b>${ROTULO_MOTIVO[e.motivo]}</b><span>${dataHoraBR(e.criadoEm).slice(0, 10)}</span></div>`
  const certa = e.respostaCerta ? `<p class="certa"><b>Resposta certa:</b> ${esc(e.respostaCerta)}</p>` : ''
  const nota = e.anotacao ? `<p class="nota"><b>Anotação:</b> ${esc(e.anotacao)}</p>` : ''
  return `<div class="erro">${topo}<p>${esc(e.enunciado)}</p>${certa}${nota}</div>`
}

/** `assunto` é o nome do assunto escolhido, ou null para a matéria inteira. */
export function htmlDoCaderno(d: { concurso: string; materia: string; assunto: string | null; geradoEm: string; fontes: string; grupos: { assunto: string | null; erros: ErroDoPdf[] }[] }): string {
  const total = d.grupos.reduce((n, g) => n + g.erros.length, 0)
  const corpo = d.grupos.map((g) => `<h2 class="grupo">${esc(g.assunto ?? 'Sem assunto')}<small>${contar(g.erros.length)}</small></h2>${g.erros.map(cartaoDeErro).join('')}`).join('')
  return documentoPdf({
    tipo: 'Caderno de erros',
    linhas: [
      ['Concurso', d.concurso],
      ['Matéria', d.materia],
      ['Assunto', `${d.assunto ?? 'Todos os assuntos desta matéria'} (${contar(total)})`, true],
      ['Gerado em', dataHoraBR(d.geradoEm), true]
    ],
    corpo,
    fontes: d.fontes
  })
}

/** Rodapé do printToPDF. Ele não enxerga o CSS da página. */
export const rodapeDoPdf = (texto: string): string =>
  `<div style="width:100%;font:8pt Arial,sans-serif;color:#526071;padding:0 18mm;display:flex;justify-content:space-between;gap:12px"><span style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${esc(texto)}</span><span style="white-space:nowrap"><span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`

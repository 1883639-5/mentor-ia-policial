// SPEC 4.8 — do banco ao documento pronto para virar PDF. Quem imprime e grava é cada app.
import { abrirBizu, errosPorAssunto, type Banco, type Perfil } from '@pf/database/web'
import { htmlDoBizu, htmlDoCaderno, rodapeDoPdf } from './pdf-html'
import { segmentosDoPdfBizu, segmentosDoPdfCaderno } from './pdf-nomes'
import { esquemas } from './tratadores'

export type Documento = {
  html: string
  /** HTML do rodapé, no formato do printToPDF */
  rodape: string
  /** pastas e nome do arquivo, dentro da pasta escolhida */
  segmentos: string[]
}

export async function documentoDoBizu(b: Banco, perfil: Perfil, topicoId: unknown, opcoes: unknown, fontes: string): Promise<Documento> {
  const bizu = await abrirBizu(b, esquemas.id.parse(topicoId))
  const o = esquemas.bizuExportar.parse(opcoes)
  const paginas = bizu.paginas.filter((p) => o.paginas.includes(p.id))
  if (!paginas.length || !bizu.editadoEm) throw new Error('Não há página para exportar.')
  const html = htmlDoBizu({
    concurso: `${perfil.instituicao} · ${perfil.cargo}`,
    materia: bizu.disciplina,
    assunto: bizu.topico,
    editadoEm: bizu.editadoEm,
    folhaNova: o.folhaNova,
    fontes,
    paginas
  })
  return { html, rodape: rodapeDoPdf(`DelogoCon · Bizu · ${bizu.disciplina}`), segmentos: segmentosDoPdfBizu(perfil, bizu.disciplina, bizu.topico) }
}

/** `topicoId` null leva a matéria inteira. */
export async function documentoDoCaderno(b: Banco, perfil: Perfil, disciplinaId: unknown, topicoId: unknown, fontes: string, agora: string): Promise<Documento> {
  const topico = topicoId === null ? null : esquemas.id.parse(topicoId)
  const erros = await errosPorAssunto(b, esquemas.id.parse(disciplinaId), topico)
  const assunto = topico !== null ? (erros.grupos[0]?.assunto ?? null) : null
  const html = htmlDoCaderno({ concurso: `${perfil.instituicao} · ${perfil.cargo}`, materia: erros.materia, assunto, geradoEm: agora, fontes, grupos: erros.grupos })
  return { html, rodape: rodapeDoPdf(`DelogoCon · Caderno de erros · ${erros.materia}`), segmentos: segmentosDoPdfCaderno(perfil, erros.materia, assunto) }
}

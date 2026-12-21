// SPEC 4.8 — onde o PDF exportado fica, dentro da pasta escolhida. Usado pela tela (para avisar) e pelo main (para gravar).

/** Nome de arquivo ou pasta que o Windows aceita. */
export function nomeSeguro(nome: string, max = 100): string {
  const limpo = nome
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const curto = [...limpo].slice(0, max).join('').replace(/^[. ]+|[. ]+$/g, '')
  if (!curto) return 'Sem nome'
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(curto) ? `${curto}_` : curto
}

export const pastaDoConcurso = (p: { sigla: string; cargo: string }): string => nomeSeguro(`${p.sigla} - ${p.cargo}`)

export const segmentosDoPdfBizu = (perfil: { sigla: string; cargo: string }, materia: string, assunto: string): string[] => [
  pastaDoConcurso(perfil),
  'Bizus',
  nomeSeguro(materia),
  `${nomeSeguro(assunto)}.pdf`
]

export const segmentosDoPdfCaderno = (perfil: { sigla: string; cargo: string }, materia: string, assunto: string | null): string[] => [
  pastaDoConcurso(perfil),
  'Caderno de erros',
  `${nomeSeguro(materia)}${assunto ? ` - ${nomeSeguro(assunto)}` : ''}.pdf`
]

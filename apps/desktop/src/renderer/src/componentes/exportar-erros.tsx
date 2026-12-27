// Caderno de erros em PDF, por matéria ou por um assunto dela (prévia b5).
import { Download, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DisciplinaEdital, ErroCaderno, FiltroErros } from '../../../shared/canais'
import { segmentosDoPdfCaderno } from '../../../shared/pdf-nomes'
import { pf } from '../api'
import { useEstado } from '../estado'
import { usePerfis } from '../perfil'
import { recursos } from '../recursos'
import { materiasComErro } from './extras/contas'
import { Modal } from './modal'
import { SalvarEm } from './salvar-em'
import { Botao, campoBase } from './ui'

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function ExportarErros({ edital, inicial, onFechar }: { edital: DisciplinaEdital[]; inicial: FiltroErros; onFechar(): void }) {
  const { avisar, config } = useEstado()
  const { atual } = usePerfis()
  const [erros, setErros] = useState<ErroCaderno[] | null>(null)
  const [materiaEscolhida, setMateria] = useState(inicial.disciplinaId ?? '')
  const [assuntoEscolhido, setAssunto] = useState(inicial.topicoId ?? '')
  const [gerando, setGerando] = useState(false)

  useEffect(() => {
    // sem filtro: a janela escolhe a matéria e o assunto por conta própria
    void pf('errosListar', {})
      .then((l) => setErros(l.itens))
      .catch((e: Error) => avisar('erro', e.message))
  }, [avisar])

  // só o que tem erro anotado aparece, na ordem do edital; a matéria excluída, no fim
  const materias = materiasComErro(edital, erros ?? [])
  const materia = materias.find((d) => d.id === materiaEscolhida) ?? materias[0]
  const daMateria = erros?.filter((e) => e.disciplinaId === materia?.id) ?? []
  const assuntos = materia?.topicos.filter((t) => daMateria.some((e) => e.topicoId === t.id)) ?? []
  const assunto = assuntos.find((t) => t.id === assuntoEscolhido)
  const escolhidos = assunto ? daMateria.filter((e) => e.topicoId === assunto.id) : daMateria
  const semAssunto = daMateria.filter((e) => !e.topicoId).length
  const destino = materia ? segmentosDoPdfCaderno(atual, materia.nome, assunto?.titulo ?? null).slice(0, -1).join(' › ') : ''

  const exportar = async () => {
    setGerando(true)
    try {
      const { arquivo } = await pf('errosExportarPdf', materia!.id, assunto?.id ?? null)
      if (arquivo) avisar('ok', `PDF salvo em ${arquivo}`)
      onFechar()
    } catch (e) {
      avisar('erro', (e as Error).message)
      setGerando(false)
    }
  }

  return (
    <Modal titulo="Exportar Caderno de erros em PDF" onFechar={onFechar} largura={560}>
      {erros && !erros.length ? (
        <p className="m-0 text-sm text-mu">Nenhum erro anotado ainda. Não há o que exportar.</p>
      ) : (
        materia && (
          <>
            <label className="flex flex-col gap-1 text-xs text-mu">
              Matéria
              <select value={materia.id} onChange={(e) => (setMateria(e.target.value), setAssunto(''))} className={campoBase}>
                {materias.map((d) => (
                  <option key={d.id} value={d.id}>{d.nome}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-mu">
              Assunto
              <select value={assunto?.id ?? ''} onChange={(e) => setAssunto(e.target.value)} className={campoBase}>
                <option value="">Todos os assuntos desta matéria</option>
                {assuntos.map((t) => (
                  <option key={t.id} value={t.id}>{t.titulo}</option>
                ))}
              </select>
            </label>
            <p className="m-0 text-[13.5px]" aria-live="polite">
              O PDF terá <b>{plural(escolhidos.length, 'erro', 'erros')}</b>
              {assunto
                ? ' deste assunto.'
                : assuntos.length
                  ? ` em ${plural(assuntos.length, 'assunto', 'assuntos')}${semAssunto ? ` (${semAssunto} sem assunto)` : ''}, separados por assunto.`
                  : ' sem assunto.'}
            </p>
            <SalvarEm destino={destino} />
          </>
        )
      )}
      <div className="flex justify-end gap-2">
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante="primario" disabled={(recursos().pastas && !config?.pastaExportacao) || !escolhidos.length || gerando} onClick={() => void exportar()}>
          {recursos().pastas ? <Download size={15} aria-hidden /> : <Printer size={15} aria-hidden />} {gerando ? 'Gerando…' : recursos().pastas ? 'Exportar PDF' : 'Abrir impressão'}
        </Botao>
      </div>
    </Modal>
  )
}

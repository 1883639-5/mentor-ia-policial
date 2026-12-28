// SPEC 6.36 — Tirar da fila: suspenso, errado ou desatualizado, com uma anotação opcional.
import { useState } from 'react'
import type { MotivoSaida } from '../../../../shared/canais'
import { Modal } from '../modal'
import { Botao, campoBase, cx } from '../ui'

export const MOTIVOS: { v: MotivoSaida; nome: string; plural: string; texto: string }[] = [
  { v: 'suspenso', nome: 'Suspenso', plural: 'Suspensos', texto: 'Não quero ver agora. As respostas continuam na estatística, e ele volta de onde parou.' },
  { v: 'errado', nome: 'Errado', plural: 'Errados', texto: 'O gabarito ou a explicação está errado. As respostas saem do acerto.' },
  { v: 'desatualizado', nome: 'Desatualizado', plural: 'Desatualizados', texto: 'A lei ou o entendimento mudou. As respostas saem do acerto.' }
]

export function TirarDaFila({ onTirar, onFechar }: { onTirar(s: { motivo: MotivoSaida; nota?: string }): Promise<unknown>; onFechar(): void }) {
  const [motivo, setMotivo] = useState<MotivoSaida>('suspenso')
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const tirar = () => {
    setOcupado(true)
    // dando certo, quem chamou fecha a janela
    void onTirar({ motivo, ...(nota.trim() && { nota: nota.trim() }) }).finally(() => setOcupado(false))
  }
  return (
    <Modal titulo="Tirar este card da fila?" largura={520} onFechar={onFechar} focoNaCaixa>
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="sr-only">Motivo</legend>
        {MOTIVOS.map((m) => (
          <label key={m.v} className={cx('flex cursor-pointer gap-3 rounded border px-3.5 py-3', motivo === m.v ? 'border-gold bg-gold-bg' : 'border-bd hover:bg-hv')}>
            <input type="radio" name="motivo" value={m.v} checked={motivo === m.v} onChange={() => setMotivo(m.v)} className="mt-0.5 h-4 w-4 flex-none cursor-pointer accent-gold" />
            <span className="flex flex-col gap-0.5">
              <strong className="text-sm">{m.nome}</strong>
              <span className="text-xs leading-normal text-mu">{m.texto}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1 text-xs text-mu">
        Anotação (opcional)
        <textarea rows={2} maxLength={500} placeholder="Ex.: o prazo mudou em 2026" value={nota} onChange={(e) => setNota(e.target.value)} className={cx(campoBase, 'h-auto py-2')} />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante="primario" disabled={ocupado} onClick={tirar}>
          Tirar da fila
        </Botao>
      </div>
    </Modal>
  )
}

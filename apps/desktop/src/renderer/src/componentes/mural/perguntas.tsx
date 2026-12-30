// SPEC 6.43 — levar de volta para A fazer um bloco com tempo no relógio.
import { horas } from '../../formato'
import { Modal } from '../modal'
import { Botao } from '../ui'

export function PerguntaLargar({ materia, minutos, onRegistrar, onDescartar, onFechar }: { materia: string; minutos: number; onRegistrar(): void; onDescartar(): void; onFechar(): void }) {
  return (
    <Modal titulo="Há tempo no cronômetro" onFechar={onFechar} largura={420} folha>
      <p className="num m-0 text-sm">
        {materia} está com {horas(minutos)} no cronômetro. O que fazer com esse tempo?
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2.5 celular:flex-col">
        <Botao variante="perigo" onClick={onDescartar} className="toque:min-h-11">
          Descartar
        </Botao>
        <Botao variante="primario" onClick={onRegistrar} className="toque:min-h-11">
          Registrar o tempo
        </Botao>
      </div>
    </Modal>
  )
}

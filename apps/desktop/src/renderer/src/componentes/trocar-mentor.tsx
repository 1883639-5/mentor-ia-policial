// SPEC 4.14 e 6.23 — quando o mentor escolhido começa. Prévia aprovada em docs/design/previas/oito-pedidos.
import { MENTORES, REGRAS_REFORCO, diaDeEstudo, type NivelMentor } from '@pf/core-engine'
import { useEffect, useState, type ReactNode } from 'react'
import type { PreviaDaTroca } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { dataBR, horas } from '../formato'
import { Modal } from './modal'
import { Botao, Opcao } from './ui'

const plural = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`
const onde = (x: { disciplina: string; topico: string | null }): string => (x.topico ? `${x.disciplina}, ${x.topico}` : x.disciplina)

/** Mostra até três e diz quantos faltam: a janela tem de caber no celular. */
function Lista<T>({ de, linha }: { de: T[]; linha(x: T): ReactNode }) {
  return (
    <ul className="m-0 flex flex-col gap-0.5 pl-4 text-mu">
      {de.slice(0, 3).map((x, i) => (
        <li key={i}>{linha(x)}</li>
      ))}
      {de.length > 3 && <li>e mais {de.length - 3}</li>}
    </ul>
  )
}

export function TrocarMentor({ de, para, previa, onFechar }: { de: NivelMentor; para: NivelMentor; previa: PreviaDaTroca; onFechar(): void }) {
  const { avisar, recarregar } = useEstado()
  const [quando, setQuando] = useState<'agora' | 'fim'>('agora')
  const [salvando, setSalvando] = useState(false)
  const [a, d] = [MENTORES[de], MENTORES[para]]
  const trocar = async (): Promise<void> => {
    setSalvando(true)
    try {
      await pf('mentorEscolher', para, quando)
      await recarregar()
      avisar('ok', quando === 'agora' ? `O ${d.nome} assumiu.` : `O ${d.nome} assume quando o planejamento atual terminar.`)
      onFechar()
    } catch (e) {
      avisar('erro', (e as Error).message)
      setSalvando(false)
    }
  }
  const nada = !previa.novos.length && !previa.mudam.length && !previa.saem.length
  return (
    <Modal titulo={`Trocar o mentor: ${a.nome} para ${d.nome}`} largura={600} onFechar={onFechar}>
      <div role="radiogroup" aria-label="Quando trocar" className="flex flex-col gap-2.5">
        <Opcao on={quando === 'agora'} titulo="Agora" texto={`O ${d.nome} assume hoje e reavalia as suas baterias deste planejamento.`} onClick={() => setQuando('agora')} />
        <Opcao
          on={quando === 'fim'}
          titulo="Quando o planejamento atual terminar"
          texto={`O ${a.nome} fica até ${dataBR(previa.fim!)}, ou até você encerrar antes. O próximo já começa com o ${d.nome}.`}
          onClick={() => setQuando('fim')}
        />
      </div>
      {quando === 'agora' && (
        <div className="flex flex-col gap-2 rounded border border-bd bg-sf2 px-4 py-3 text-[13px] leading-normal" data-previa-da-troca>
          <b>O que muda ao trocar agora</b>
          {previa.novos.length > 0 && (
            <div>
              <b className="num">{plural(previa.novos.length, 'reforço novo', 'reforços novos')}</b>, que o {a.nome} deixou passar:
              <Lista de={previa.novos} linha={(x) => `${onde(x)}: ${Math.round(x.desempenho * 100)}%, ${REGRAS_REFORCO[x.nivel].nome}`} />
            </div>
          )}
          {previa.mudam.length > 0 && (
            <div>
              <b className="num">{plural(previa.mudam.length, 'reforço aberto muda', 'reforços abertos mudam')}</b>, com o prazo contado de hoje:
              <Lista
                de={previa.mudam}
                linha={(x) => `${onde(x)}: ${x.deQuestoes === x.paraQuestoes ? `${x.paraQuestoes} questões` : `de ${x.deQuestoes} para ${x.paraQuestoes} questões`}, vence em ${dataBR(diaDeEstudo(x.expiraEm))}`}
              />
            </div>
          )}
          {previa.saem.length > 0 && (
            <div>
              <b className="num">{plural(previa.saem.length, 'reforço não começado sai', 'reforços não começados saem')}</b>, porque o {d.nome} não os abriria:
              <Lista de={previa.saem} linha={onde} />
            </div>
          )}
          {nada && <span>Nenhum reforço muda: as suas baterias já atendem à regra do {d.nome}.</span>}
          <span>{d.extraMin ? `Até ${horas(d.extraMin)} por semana pode ser somada ao seu tempo, só para o que o mentor pede.` : 'O mentor deixa de somar tempo à sua semana.'}</span>
          <span className="text-mu">O que você já estudou, a volta em andamento e as matérias não mudam.</span>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante="primario" disabled={salvando} onClick={() => void trocar()}>
          {quando === 'agora' ? 'Trocar agora' : 'Trocar no fim'}
        </Botao>
      </div>
    </Modal>
  )
}

/** No cartão, a troca que espera o planejamento terminar, com o dia. */
export function TrocaMarcada({ atual, proximo, desde, onDesfazer }: { atual: NivelMentor; proximo: NivelMentor; desde: string; onDesfazer(): void }) {
  const [fim, setFim] = useState<string | null>(null)
  useEffect(() => {
    if (desde === 'fim') void pf('mentorPrevia', proximo).then((p) => setFim(p.fim), () => setFim(null))
  }, [desde, proximo])
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-mu">
      <span>
        Hoje: {MENTORES[atual].nome}. {MENTORES[proximo].nome} começa {desde === 'fim' ? `quando o planejamento atual terminar${fim ? `, em ${dataBR(fim)}` : ''}` : `em ${dataBR(desde)}`}.
      </span>
      <Botao onClick={onDesfazer}>Desfazer</Botao>
    </span>
  )
}

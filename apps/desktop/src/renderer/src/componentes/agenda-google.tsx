// SPEC 6.32 — Google Agenda: o quadro de Configurações, as janelas de ligar e desligar e a faixa do Cronograma (prévia agenda). Só na web.
import type { OpcoesAgenda } from '@pf/core-engine'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { AgendaDaPessoa, EstadoDaAgenda, Resposta } from '../../../shared/canais'
import { avisoDaAgenda, CORES_DO_GOOGLE, erroDaJanela, type AvisoDaAgenda } from '../agenda-textos'
import { pf } from '../api'
import { useEstado } from '../estado'
import { Modal } from './modal'
import { Botao, campoBase, Cartao, cx, Opcao } from './ui'

/** Para quem leva a pessoa até o botão Desligar (a janela de apagar os dados). */
export const ID_DESLIGAR = 'agenda-desligar'

/** null onde não há agenda, e até a primeira leitura. */
export function useAgenda(): EstadoDaAgenda | null {
  const [estado, setEstado] = useState(() => window.pf.agenda?.estado() ?? null)
  useEffect(() => {
    const agenda = window.pf.agenda
    if (!agenda) return
    const cancelar = agenda.aoMudar(setEstado)
    setEstado(agenda.estado())
    return cancelar
  }, [])
  return estado
}

/** Entre o clique e o fim do envio. O pedido sai no próprio clique: fora dele, o navegador não abre a janela do Google. */
function useOcupado(): [boolean, (pedido: Promise<Resposta<null>>, dandoCerto?: () => void) => void] {
  const [ocupado, setOcupado] = useState(false)
  return [
    ocupado,
    (pedido, dandoCerto) => {
      setOcupado(true)
      // como terminou, quem diz é o estado da agenda
      void pedido.then((r) => {
        setOcupado(false)
        if (r.ok) dandoCerto?.()
      })
    }
  ]
}

const retomar = (agenda: AgendaDaPessoa, e: EstadoDaAgenda): Promise<Resposta<null>> => (e.falha?.tipo === 'excluida' ? agenda.ligar(e.opcoes) : agenda.atualizar())

function Faixa({ aviso, ocupado, onClick, children }: { aviso: AvisoDaAgenda; ocupado: boolean; onClick(): void; children?: ReactNode }) {
  const { tom, titulo, texto, botao } = aviso
  return (
    <div
      className={cx(
        'flex flex-wrap items-center justify-between gap-3 rounded border px-4 py-3',
        tom === 'neutro' && 'border-bd2 bg-sf2',
        tom === 'atencao' && 'border-gold bg-gold-bg',
        tom === 'erro' && 'border-al bg-sf2'
      )}
    >
      <p className="num m-0 min-w-0 flex-[1_1_260px]">
        <b className="block font-semibold">{titulo}</b>
        <span className="text-mu">{texto}</span>
      </p>
      {botao && (
        <span className="flex flex-wrap gap-2 celular:w-full">
          <Botao variante={tom === 'neutro' ? 'secundario' : 'primario'} disabled={ocupado} onClick={onClick} className="celular:w-full">
            {ocupado ? 'Esperando o Google…' : botao}
          </Botao>
          {children}
        </span>
      )}
    </div>
  )
}

/** A cada evento enviado o número muda: o leitor de tela ouve só o começo e como terminou. */
const Falado = ({ estado, aviso }: { estado: EstadoDaAgenda; aviso: AvisoDaAgenda | null }) => (
  <span role="status" className="sr-only">
    {estado.andamento ? 'Enviando para o Google Agenda' : aviso ? `${aviso.titulo}. ${aviso.texto}` : ''}
  </span>
)

/** No alto do Cronograma, só com aviso. */
export function FaixaDaAgenda() {
  const estado = useAgenda()
  const [ocupado, esperar] = useOcupado()
  const agenda = window.pf.agenda
  if (!agenda || !estado) return null
  const aviso = avisoDaAgenda(estado, 'cronograma')
  return (
    <>
      {aviso && <Faixa aviso={aviso} ocupado={ocupado} onClick={() => esperar(retomar(agenda, estado))} />}
      <Falado estado={estado} aviso={aviso} />
    </>
  )
}

const LEMBRETES: { v: OpcoesAgenda['lembrete']; r: string }[] = [
  { v: 0, r: 'Sem lembrete' },
  { v: 5, r: '5 min antes' },
  { v: 10, r: '10 min antes' },
  { v: 15, r: '15 min antes' },
  { v: 30, r: '30 min antes' }
]

function Escolhas({ valor, onChange }: { valor: OpcoesAgenda; onChange(o: OpcoesAgenda): void }) {
  const id = useId()
  return (
    <div className="flex flex-col">
      <fieldset className="m-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-0 border-t border-bd p-0 py-3">
        <legend className="sr-only">Cor dos eventos, com as cores do Google Agenda</legend>
        <span aria-hidden>
          <b className="block font-semibold">Cor dos eventos</b>
          <span className="text-[12.5px] text-mu">As cores do Google Agenda</span>
        </span>
        <div className="flex flex-wrap gap-1.5">
          {CORES_DO_GOOGLE.map((c) => (
            <label
              key={c.nome}
              className={cx(
                'relative inline-flex min-h-8 toque:min-h-11 cursor-pointer items-center gap-2 rounded border py-1 pr-2.5 pl-2 text-[12.5px] font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold-tx',
                valor.cor === c.id ? 'border-gold bg-gold-bg' : 'border-bd2 hover:bg-hv'
              )}
            >
              <input type="radio" name={`${id}-cor`} className="absolute inset-0 m-0 cursor-pointer opacity-0" checked={valor.cor === c.id} onChange={() => onChange({ ...valor, cor: c.id })} />
              <span className="h-3.5 w-3.5 flex-none rounded-full" style={{ background: c.amostra }} aria-hidden />
              {c.nome}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-bd py-3 font-semibold">
        Lembrete
        <select value={valor.lembrete} onChange={(e) => onChange({ ...valor, lembrete: +e.target.value as OpcoesAgenda['lembrete'] })} className={cx(campoBase, 'font-medium celular:w-full')}>
          {LEMBRETES.map((l) => (
            <option key={l.v} value={l.v}>
              {l.r}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-col border-t border-bd py-1.5">
        {(
          [
            ['arena', 'Incluir a Arena', 'No fim da última faixa do dia'],
            ['revisoes', 'Incluir as revisões marcadas', 'Como evento de dia inteiro, sem lembrete']
          ] as const
        ).map(([k, titulo, texto]) => (
          <label key={k} className="flex cursor-pointer items-start gap-2.5 py-1.5">
            <input type="checkbox" className="mt-0.5 h-4 w-4 flex-none cursor-pointer accent-gold" checked={valor[k]} onChange={(e) => onChange({ ...valor, [k]: e.target.checked })} />
            <span>
              <b className="block font-semibold">{titulo}</b>
              <span className="text-mu">{texto}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  )
}

const Erro = ({ texto }: { texto: string }) => (
  <p role="alert" className="m-0 rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">
    {texto}
  </p>
)
const NAO_DEU = 'Não deu certo. Tente de novo.'

function JanelaDeLigar({ agenda, estado, aoFechar }: { agenda: AgendaDaPessoa; estado: EstadoDaAgenda; aoFechar(): void }) {
  const [opcoes, setOpcoes] = useState(estado.opcoes)
  const [ocupado, esperar] = useOcupado()
  const [tentou, setTentou] = useState(false)
  const topico = 'm-0 text-[14.5px] font-bold'
  return (
    <Modal titulo="Ligar ao Google Agenda" largura={560} focoNaCaixa onFechar={() => !ocupado && aoFechar()}>
      <p className="m-0">
        O app cria no seu Google a agenda <b className="font-semibold">{estado.nome}</b> e manda para ela os blocos dos próximos 28 dias.
      </p>
      <h3 className={topico}>O que vai para o Google</h3>
      <ul className="m-0 -mt-1.5 list-disc pl-[18px]">
        <li>Matéria, assunto, horário e duração dos blocos e das revisões.</li>
      </ul>
      <h3 className={topico}>O que o app não faz</h3>
      <ul className="m-0 -mt-1.5 flex list-disc flex-col gap-1 pl-[18px]">
        <li>Não vê nem muda os seus outros compromissos.</li>
        <li>Não manda notas, erros nem desempenho.</li>
      </ul>
      <Escolhas valor={opcoes} onChange={setOpcoes} />
      <p className="m-0 border-t border-bd pt-3 text-[13px] text-mu">O Google vai pedir a sua permissão numa janela. Use a mesma conta com que você entrou aqui.</p>
      {tentou && !ocupado && <Erro texto={erroDaJanela(estado) ?? NAO_DEU} />}
      <div className="flex flex-wrap justify-end gap-2">
        {/* desistir com a janela do Google aberta é fechá-la: senão a agenda ligaria depois do Cancelar */}
        <Botao disabled={ocupado} onClick={aoFechar}>
          Cancelar
        </Botao>
        <Botao
          variante="primario"
          disabled={ocupado}
          onClick={() => {
            esperar(agenda.ligar(opcoes))
            setTentou(true)
          }}
        >
          {ocupado ? 'Esperando o Google…' : 'Continuar com o Google'}
        </Botao>
      </div>
    </Modal>
  )
}

function JanelaDeDesligar({ agenda, estado, aoFechar }: { agenda: AgendaDaPessoa; estado: EstadoDaAgenda; aoFechar(): void }) {
  const [excluir, setExcluir] = useState(true)
  const [ocupado, esperar] = useOcupado()
  const [tentou, setTentou] = useState(false)
  return (
    <Modal titulo="Desligar o Google Agenda?" largura={560} onFechar={() => !ocupado && aoFechar()}>
      <p className="m-0">O app para de atualizar a agenda. O seu cronograma aqui não muda.</p>
      <div role="radiogroup" aria-label="O que fazer com a agenda" className="flex flex-col gap-2.5">
        <Opcao on={excluir} titulo="Excluir a agenda DelogoCon do Google" texto="Some com todos os eventos dela, os passados também. Não dá para desfazer." onClick={() => setExcluir(true)} />
        <Opcao on={!excluir} titulo="Deixar como está" texto="Os eventos ficam no Google, sem atualização." onClick={() => setExcluir(false)} />
      </div>
      <p className="m-0 text-[13px] text-mu">Para retirar também a permissão, abra a sua Conta Google › Segurança › Conexões com apps de terceiros.</p>
      {tentou && !ocupado && <Erro texto={`A agenda continua ligada. ${erroDaJanela(estado) ?? NAO_DEU}`} />}
      <div className="flex flex-wrap justify-end gap-2">
        <Botao disabled={ocupado} onClick={aoFechar}>
          Cancelar
        </Botao>
        <Botao
          variante="primario"
          disabled={ocupado}
          onClick={() => {
            esperar(agenda.desligar(excluir), aoFechar)
            setTentou(true)
          }}
        >
          {ocupado ? 'Esperando o Google…' : excluir ? 'Excluir e desligar' : 'Desligar'}
        </Botao>
      </div>
    </Modal>
  )
}

/** O quadro de Configurações. `aoEscolherHorarios` leva ao quadro do tempo disponível. */
export function QuadroDaAgenda({ aoEscolherHorarios }: { aoEscolherHorarios(): void }) {
  const estado = useAgenda()
  const { avisar, navegar, setPlanejamentoAberto } = useEstado()
  const [janela, setJanela] = useState<'ligar' | 'desligar' | null>(null)
  const [ocupado, esperar] = useOcupado()
  /** o que a pessoa acabou de marcar, até o banco responder */
  const [marcadas, setMarcadas] = useState<OpcoesAgenda | null>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const agenda = window.pf.agenda
  const ligada = !!estado && estado.situacao !== 'desligada' && estado.situacao !== 'sem-hora'

  /** O botão clicado some com a mudança do quadro: o foco volta para o título, e só se ninguém o levou para outro lugar. */
  const focarTitulo = (): void => void setTimeout(() => document.activeElement === document.body && titulo.current?.focus({ preventScroll: true }))
  // o Google deu a permissão, e o envio começou: quem mostra o andamento é o quadro
  useEffect(() => {
    if (!ligada || janela !== 'ligar') return
    setJanela(null)
    focarTitulo()
  }, [ligada, janela])
  // só depois de um clique na faixa: o envio que começa sozinho não mexe no foco
  const clicou = useRef(false)
  const enviando = !!estado?.andamento
  useEffect(() => {
    if (enviando && clicou.current) focarTitulo()
    clicou.current = false
  }, [enviando])

  if (!agenda || !estado) return null
  const aviso = avisoDaAgenda(estado, 'config')

  const escolherHorarios = (): void => {
    void pf('tempoLer')
      .then((t) => {
        if (!t.ativo) return aoEscolherHorarios()
        // as horas já existem, e o que falta é um planejamento Por dia
        setPlanejamentoAberto(true)
        navegar('semana')
      })
      .catch((e: Error) => avisar('erro', e.message))
  }
  const mudarOpcoes = (o: OpcoesAgenda): void => {
    setMarcadas(o)
    void agenda.opcoes(o).then((r) => {
      if (!r.ok) avisar('erro', r.erro)
      setMarcadas((m) => (m === o ? null : m))
    })
  }
  const desligou = (): void => {
    setJanela(null)
    focarTitulo()
  }
  const desligar = (
    <Botao id={ID_DESLIGAR} disabled={ocupado} onClick={() => setJanela('desligar')} className="celular:w-full">
      Desligar
    </Botao>
  )

  return (
    <Cartao aria-labelledby="titulo-agenda" className="flex flex-col gap-3 p-5 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 ref={titulo} tabIndex={-1} id="titulo-agenda" className="m-0 font-titulo text-base font-bold outline-none">
          Google Agenda
        </h2>
        <span className={cx('border px-2.5 py-0.5 text-xs font-bold', ligada ? 'border-gold text-gold-tx' : 'border-bd2')}>{ligada ? 'Ligada' : 'Desligada'}</span>
      </div>

      {estado.situacao === 'sem-hora' && (
        <>
          <p className="m-0 text-mu">Mande os blocos do cronograma para o seu Google Agenda. Para isso, eles precisam ter hora: ligue antes os Horários fixos, num planejamento Por dia.</p>
          <Botao className="self-start celular:w-full" onClick={escolherHorarios}>
            Escolher horários
          </Botao>
        </>
      )}
      {estado.situacao === 'desligada' && (
        <>
          <p className="m-0 text-mu">Veja os blocos de estudo ao lado dos seus compromissos e receba o lembrete no celular. O app cria uma agenda só dele e não vê as outras.</p>
          {aviso && !janela && <Faixa aviso={{ ...aviso, botao: null }} ocupado={false} onClick={() => undefined} />}
          <Botao variante="primario" className="self-start celular:w-full" onClick={() => setJanela('ligar')}>
            Ligar ao Google Agenda
          </Botao>
        </>
      )}

      {ligada && (
        <p className="m-0 text-mu">
          Agenda <b className="font-semibold text-tx">{estado.nome}</b>, na conta em que você entrou.
        </p>
      )}
      {ligada && estado.andamento && aviso && (
        <div>
          <b className="num font-semibold">{aviso.titulo}</b>
          <div role="progressbar" aria-label="Envio para o Google Agenda" aria-valuemin={0} aria-valuemax={estado.andamento.total} aria-valuenow={estado.andamento.feitos} className="mt-3 mb-1.5 h-2 bg-bd">
            <div className="h-full bg-gold" style={{ width: `${(estado.andamento.feitos / estado.andamento.total) * 100}%` }} />
          </div>
          <p className="m-0 text-[13px] text-mu">{aviso.texto}</p>
        </div>
      )}
      {ligada && (
        <>
          {aviso && !estado.andamento && (
            <Faixa aviso={aviso} ocupado={ocupado} onClick={() => {
              clicou.current = true
              // sem nada a enviar, não há andamento que gaste a marca
              esperar(retomar(agenda, estado).finally(() => void (clicou.current = false)))
            }}>
              {estado.falha?.tipo === 'excluida' && desligar}
            </Faixa>
          )}
          <Escolhas valor={marcadas ?? estado.opcoes} onChange={mudarOpcoes} />
          <p className="m-0 border-t border-bd pt-3 text-[13px] text-mu">O caminho é só de ida: um bloco mudado ou apagado no Google volta ao lugar na próxima atualização. Os dias passados não mudam.</p>
          {estado.falha?.tipo !== 'excluida' && <div>{desligar}</div>}
        </>
      )}

      <Falado estado={estado} aviso={aviso} />
      {janela === 'ligar' && <JanelaDeLigar agenda={agenda} estado={estado} aoFechar={() => setJanela(null)} />}
      {janela === 'desligar' && <JanelaDeDesligar agenda={agenda} estado={estado} aoFechar={desligou} />}
    </Cartao>
  )
}

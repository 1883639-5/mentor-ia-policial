// Backup em arquivo, só na web (SPEC 6.35; prévia docs/design/previas/backup).
import { Check, Download, FolderUp } from 'lucide-react'
import { useRef, useState } from 'react'
import type { BackupEscolhido, BackupFeito, LinhaDoArquivo, Resposta } from '../../../shared/canais'
import { avisoDaSubstituicao, botaoDeCarregar, estudoAte, ficamComoEstao, MOTIVOS, RECUSAS, tamanhoEmMB } from '../backup-textos'
import { useEstado } from '../estado'
import { dataBR, hojeISO, horaSP, quandoFoi } from '../formato'
import { chaveLocal } from '../recursos'
import { Modal } from './modal'
import { Botao, Cartao, cx } from './ui'

type Pronto = Extract<BackupEscolhido, { recusa: null }>
type Janela = { tipo: 'recusa'; motivo: NonNullable<BackupEscolhido['recusa']> } | { tipo: 'conferir'; backup: Pronto } | { tipo: 'sem-internet'; backup: Pronto; ids: string[] }

const CHAVE = 'pf.backup'

function ultimoFeito(): BackupFeito | null {
  try {
    return JSON.parse(localStorage.getItem(chaveLocal(CHAVE)) ?? 'null') as BackupFeito | null
  } catch {
    return null
  }
}

async function abrir<T>(r: Promise<Resposta<T>>): Promise<T> {
  const lido = await r
  if (!lido.ok) throw new Error(lido.erro)
  return lido.valor
}

function Lado({ rotulo, resumo, vazio, hoje, className }: { rotulo: string; resumo: LinhaDoArquivo['agora']; vazio: string; hoje: string; className?: string }) {
  const texto = resumo ? estudoAte(resumo, hoje) : { dias: vazio, resto: '' }
  return (
    <span className={className}>
      <span className="block text-xs text-mu">{rotulo}</span>
      {texto.dias}
      {texto.resto && <span className="block text-[13px] text-mu">{texto.resto}</span>}
    </span>
  )
}

function Conferir({ backup, onFechar, onCarregar }: { backup: Pronto; onFechar(): void; onCarregar(ids: string[]): void }) {
  const [marcados, setMarcados] = useState(() => backup.linhas.filter((l) => l.destino !== null).map((l) => l.id))
  const hoje = hojeISO()
  const escolhidas = backup.linhas.filter((l) => marcados.includes(l.id))
  const ficam = ficamComoEstao(backup.ficam)
  const substituicao = avisoDaSubstituicao(escolhidas.flatMap((l) => (l.guardadaDe ? [{ nome: l.nome, guardadaDe: l.guardadaDe }] : [])))
  return (
    <Modal titulo="Carregar este backup?" largura={680} onFechar={onFechar} focoNaCaixa>
      {backup.outraConta && (
        <p className="m-0 rounded bg-al-bg px-3.5 py-2.5 text-al-tx">
          <b>Este arquivo foi feito em outra conta.</b> Carregue só se ele for seu.
        </p>
      )}
      <p className="num m-0">
        Feito em{' '}
        <b>
          {dataBR(hojeISO(new Date(backup.feitoEm)))}, às {horaSP(backup.feitoEm).replace(':', 'h')}
        </b>
        . Nos concursos marcados, o que está no app agora será <b>trocado</b> pelo que está no arquivo.
      </p>
      <ul className="num m-0 list-none border-t border-bd p-0">
        {backup.linhas.map((l) => (
          <li key={l.id} className="border-b border-bd py-3">
            <label className={cx('grid grid-cols-[24px_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-x-3.5 gap-y-1 celular:grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)]', l.destino !== null && 'cursor-pointer')}>
              <input
                type="checkbox"
                className="mt-0.5 h-4.5 w-4.5 accent-gold toque:h-5.5 toque:w-5.5"
                disabled={l.destino === null}
                checked={marcados.includes(l.id)}
                onChange={(e) => setMarcados(e.target.checked ? [...marcados, l.id] : marcados.filter((x) => x !== l.id))}
              />
              <span className="min-w-0 celular:col-span-2">
                <b className={cx('block font-semibold [overflow-wrap:anywhere]', l.motivo && 'text-mu')}>{l.nome}</b>
                {l.motivo && <span className="block text-[13px] text-mu">{MOTIVOS[l.motivo]}</span>}
              </span>
              <Lado rotulo="Agora" resumo={l.agora} vazio={l.estaAqui ? 'Não abre neste aparelho' : 'Não está no app'} hoje={hoje} className="celular:col-start-2" />
              <Lado rotulo="No backup" resumo={l.noBackup} vazio="" hoje={hoje} />
            </label>
          </li>
        ))}
      </ul>
      {ficam && <p className="m-0 text-[13px] text-mu">{ficam}</p>}
      {escolhidas.some((l) => l.estaAqui) && (
        <p className="m-0">
          O que você tem agora vira a <b>Cópia guardada</b> de cada concurso, e dá para desfazer em Conta.
        </p>
      )}
      {substituicao && <p className="num m-0 rounded bg-al-bg px-3.5 py-2.5 text-al-tx">{substituicao}</p>}
      <div className="flex flex-wrap justify-end gap-2 celular:[&>button]:flex-auto">
        <Botao onClick={onFechar}>Cancelar</Botao>
        <Botao variante="primario" disabled={!marcados.length} onClick={() => onCarregar(marcados)}>
          {botaoDeCarregar(marcados.length)}
        </Botao>
      </div>
    </Modal>
  )
}

/** Não fecha: no meio da troca, não há o que cancelar. */
function Carregando({ quantos, guardado }: { quantos: number; guardado: boolean }) {
  const passos = [
    { feito: guardado, texto: guardado ? 'O que você tem agora está guardado na nuvem' : 'Guardando na nuvem o que você tem agora' },
    { feito: false, texto: quantos === 1 ? 'Trocando 1 concurso' : `Trocando ${quantos} concursos` }
  ]
  return (
    <Modal titulo="Carregando o backup" largura={560} onFechar={() => undefined}>
      <div className="h-2 bg-bd" aria-hidden>
        <div className={cx('h-full bg-gold transition-[width]', guardado ? 'w-1/2' : 'w-[8%]')} />
      </div>
      <ul role="status" className="m-0 grid list-none gap-1.5 p-0">
        {passos.map((p) => (
          <li key={p.texto} className={cx('flex items-center gap-2.5', !p.feito && 'text-mu')}>
            {p.feito ? <Check size={16} className="shrink-0 text-gold-tx" aria-hidden /> : <span className="w-4 shrink-0 text-center" aria-hidden>…</span>}
            {p.texto}
          </li>
        ))}
      </ul>
      <p className="m-0 text-[13px] text-mu">Se o app fechar agora, nada fica pela metade: ou troca tudo, ou nada.</p>
    </Modal>
  )
}

export function CartaoBackupEmArquivo() {
  const { avisar } = useEstado()
  const [ultimo, setUltimo] = useState(ultimoFeito)
  const [ocupado, setOcupado] = useState<'baixar' | 'escolher' | null>(null)
  const [janela, setJanela] = useState<Janela | null>(null)
  const [carregando, setCarregando] = useState<{ quantos: number; guardado: boolean } | null>(null)
  const botaoCarregar = useRef<HTMLButtonElement | null>(null)
  const api = window.pf.backupEmArquivo
  if (!api) return null

  const fechar = () => {
    setJanela(null)
    // o botão estava desativado quando a janela abriu: ela não sabe para onde devolver o foco
    setTimeout(() => botaoCarregar.current?.focus())
  }

  const baixar = async () => {
    setOcupado('baixar')
    try {
      const feito = await abrir(api.baixar())
      if (feito) {
        setUltimo(feito)
        try {
          localStorage.setItem(chaveLocal(CHAVE), JSON.stringify(feito))
        } catch {
          // sem espaço para lembrar: o arquivo já saiu
        }
        avisar('ok', 'Backup feito. Confira se o arquivo foi salvo.')
      }
    } catch (e) {
      avisar('erro', (e as Error).message)
    } finally {
      setOcupado(null)
    }
  }

  // o seletor abre aqui, antes de qualquer espera
  const escolher = async () => {
    const escolhido = api.escolher()
    setJanela(null)
    setOcupado('escolher')
    try {
      const b = await abrir(escolhido)
      if (b) setJanela(b.recusa === null ? { tipo: 'conferir', backup: b } : { tipo: 'recusa', motivo: b.recusa })
    } catch (e) {
      avisar('erro', (e as Error).message)
    } finally {
      setOcupado(null)
    }
  }

  const carregar = async (backup: Pronto, ids: string[]) => {
    setJanela(null)
    setCarregando({ quantos: ids.length, guardado: false })
    try {
      const { guardou } = await abrir(api.guardar())
      if (!guardou) {
        setCarregando(null)
        return setJanela({ tipo: 'sem-internet', backup, ids })
      }
      setCarregando({ quantos: ids.length, guardado: true })
      // dando certo, o app fecha, abre de novo e avisa
      await abrir(api.carregar(ids))
    } catch (e) {
      setCarregando(null)
      avisar('erro', (e as Error).message)
    }
  }

  return (
    <Cartao aria-labelledby="titulo-backup-arquivo" className="flex flex-col gap-3.5 p-5">
      <h2 id="titulo-backup-arquivo" className="m-0 font-titulo text-base font-bold">
        Backup em arquivo
      </h2>
      <p className="m-0">Guarde uma cópia sua de todos os concursos: questões, tempo, cronograma, avaliações do mentor, conquistas, Bizus e cards.</p>
      {ultimo ? (
        <p className="num m-0">
          <b>Último backup neste aparelho:</b> {quandoFoi(ultimo.feitoEm, new Date().toISOString())}.
          <span className="block text-[13px] text-mu [overflow-wrap:anywhere]">
            {ultimo.nome}, {tamanhoEmMB(ultimo.tamanho)}
          </span>
        </p>
      ) : (
        <p className="m-0 text-[13px] text-mu">Nenhum backup feito neste aparelho.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Botao variante="primario" disabled={ocupado !== null} onClick={() => void baixar()}>
          <Download size={14} aria-hidden /> {ocupado === 'baixar' ? 'Preparando…' : 'Baixar backup'}
        </Botao>
        <Botao
          disabled={ocupado !== null}
          onClick={(e) => {
            botaoCarregar.current = e.currentTarget
            void escolher()
          }}
        >
          <FolderUp size={14} aria-hidden /> {ocupado === 'escolher' ? 'Conferindo…' : 'Carregar backup'}
        </Botao>
      </div>
      <p className="m-0 text-[13px] text-mu">O arquivo não tem senha: quem o abrir no DelogoCon vê os seus registros.</p>

      {janela?.tipo === 'recusa' && (
        <Modal titulo={RECUSAS[janela.motivo].titulo} largura={560} onFechar={fechar}>
          <p className="m-0">{RECUSAS[janela.motivo].texto}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={fechar}>Fechar</Botao>
            {janela.motivo === 'versao-nova' ? (
              <Botao variante="primario" onClick={() => location.reload()}>
                Recarregar
              </Botao>
            ) : (
              <Botao variante="primario" onClick={() => void escolher()}>
                Escolher outro arquivo
              </Botao>
            )}
          </div>
        </Modal>
      )}
      {janela?.tipo === 'conferir' && <Conferir backup={janela.backup} onFechar={fechar} onCarregar={(ids) => void carregar(janela.backup, ids)} />}
      {janela?.tipo === 'sem-internet' && (
        <Modal titulo="Preciso de internet para carregar" largura={560} onFechar={fechar}>
          <p className="m-0">Antes de trocar, o app guarda na nuvem o que você tem agora. Sem isso, não daria para desfazer. Nada foi trocado.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={fechar}>Fechar</Botao>
            <Botao variante="primario" onClick={() => void carregar(janela.backup, janela.ids)}>
              Tentar de novo
            </Botao>
          </div>
        </Modal>
      )}
      {carregando && <Carregando {...carregando} />}
    </Cartao>
  )
}

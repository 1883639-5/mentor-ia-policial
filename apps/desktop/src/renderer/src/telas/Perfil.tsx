// SPEC 4.15 — Perfil: nome, avatar, números de todos os concursos, insígnias e brevês.
import { BICHOS_AVATAR } from '@pf/core-engine'
import { Camera } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { pf } from '../api'
import { AVATARES } from '../arte/avatares'
import { useDesafios } from '../componentes/desafio'
import { Avatar, Breve, Insignia } from '../componentes/mentor'
import { useConquistas } from '../componentes/premio'
import { Botao, Cartao, campoBase, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { dataBR, formatarNumero, horas } from '../formato'
import { recursos } from '../recursos'
import { FaixaPatente } from './Conquistas'

function Vitrine({ titulo, ver, aoVer, vazio, larga = false, children }: { titulo: string; ver: string; aoVer(): void; vazio: string | null; larga?: boolean; children: ReactNode }) {
  return (
    <Cartao className="p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="m-0 font-titulo text-lg">{titulo}</h2>
        <button type="button" onClick={aoVer} className="cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-gold-tx underline-offset-2 hover:underline">
          {ver}
        </button>
      </div>
      {vazio ? <p className="m-0 pt-3 text-sm text-mu">{vazio}</p> : <ul className={cx('m-0 mt-4 grid list-none gap-x-3 gap-y-5 p-0', larga ? 'grid-cols-[repeat(auto-fill,minmax(136px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(88px,1fr))]')}>{children}</ul>}
    </Cartao>
  )
}

export function Perfil() {
  const { config, salvarConfig, recarregar, avisar, navegar, setAbaConquistas } = useEstado()
  const c = useConquistas()
  const { dados } = useDesafios()
  const [editando, setEditando] = useState(false)
  if (!config || !c) return null

  const ver = (aba: 'insignias' | 'desafios') => {
    setAbaConquistas(aba)
    navegar('conquistas')
  }
  const foto = () =>
    void pf('fotoEscolher')
      .then(() => recarregar())
      .catch((e: Error) => avisar('erro', e.message))
  const ganhas = c.trilhas.filter((t) => t.nivel > 0).sort((a, b) => b.nivel - a.nivel)
  const numeros = [
    ['estudadas', horas(c.totais.minutos)],
    ['questões', formatarNumero(c.totais.questoes)],
    ['maior sequência', `${c.totais.diasNaSequencia} ${c.totais.diasNaSequencia === 1 ? 'dia' : 'dias'}`],
    ['tópicos concluídos', formatarNumero(c.totais.edital)]
  ] as const

  return (
    <>
      <Cartao aria-label="Perfil" className="grid grid-cols-[132px_minmax(0,1fr)] gap-8 p-6 celular:grid-cols-1 celular:gap-5 celular:p-4">
        <div className="flex flex-col gap-3 celular:flex-row celular:items-end">
          <Avatar tamanho={132} />
          <Botao tamanho="sm" aria-expanded={editando} onClick={() => setEditando(!editando)}>
            {editando ? 'Concluir' : 'Editar perfil'}
          </Botao>
        </div>
        <div className="min-w-0">
          <h1 className="m-0 font-titulo text-[30px] break-words">{config.nome || 'Seu nome'}</h1>
          <p className="m-0 text-[15px] text-mu">
            {c.patente.nome}, com {c.divisas} {c.divisas === 1 ? 'divisa' : 'divisas'}.{c.desde && ` Estuda com o app desde ${dataBR(c.desde)}.`}
          </p>
          {editando ? (
            <div className="mt-5 flex flex-col gap-5">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Nome
                <input className={cx(campoBase, 'w-full max-w-[360px]')} maxLength={30} placeholder="Como o mentor deve chamar você" defaultValue={config.nome} onBlur={(e) => e.target.value.trim() !== config.nome && void salvarConfig({ nome: e.target.value.trim() })} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
              </label>
              <div role="group" aria-label="Avatar" className="flex flex-wrap gap-2 celular:grid celular:grid-cols-3">
                {BICHOS_AVATAR.map((a) => (
                  <button key={a} type="button" aria-pressed={config.avatar === a} onClick={() => void salvarConfig({ avatar: a })} className={cx('flex w-[100px] celular:w-full cursor-pointer flex-col items-center gap-1.5 border-2 bg-transparent px-1 py-2 text-xs text-tx hover:bg-hv', config.avatar === a ? 'border-gold-tx' : 'border-transparent')}>
                    <Avatar escolha={a} tamanho={72} />
                    {AVATARES[a][0]}
                  </button>
                ))}
                <button type="button" aria-pressed={config.avatar === 'foto'} onClick={foto} className={cx('flex w-[100px] celular:w-full cursor-pointer flex-col items-center gap-1.5 border-2 bg-transparent px-1 py-2 text-xs text-tx hover:bg-hv', config.avatar === 'foto' ? 'border-gold-tx' : 'border-transparent')}>
                  {config.fotoAvatar ? (
                    <img src={config.fotoAvatar} width={72} height={72} alt="" />
                  ) : (
                    <span className="flex size-[72px] items-center justify-center border border-dashed border-bd2 bg-sf2 text-mu">
                      <Camera size={24} aria-hidden />
                    </span>
                  )}
                  {config.fotoAvatar ? 'Trocar foto' : 'Sua foto'}
                </button>
              </div>
              <p className="m-0 text-xs text-mu">{recursos().nuvem ? 'A foto fica guardada com os seus registros, na nuvem.' : 'A foto fica só no seu computador.'}</p>
            </div>
          ) : (
            <dl className="m-0 mt-6 flex flex-wrap gap-x-12 gap-y-4">
              {numeros.map(([r, v]) => (
                <div key={r} className="flex flex-col-reverse justify-end">
                  <dt className="text-sm text-mu">{r}</dt>
                  <dd className="num m-0 text-[26px] leading-tight font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Cartao>
      <FaixaPatente c={c} />
      <div className="grid grid-cols-[1.5fr_1fr] items-start gap-4 max-[1180px]:grid-cols-1">
        <Vitrine titulo="Insígnias" ver="Ver todas" aoVer={() => ver('insignias')} vazio={ganhas.length ? null : 'Nenhuma ainda.'}>
          {ganhas.map((t) => (
            <li key={t.id} className="flex flex-col items-center gap-2 text-center text-xs">
              <Insignia trilha={t.id} nivel={t.nivel} rotulo={t.nome} className="w-[72px]" />
              {t.nome}
            </li>
          ))}
        </Vitrine>
        <Vitrine larga titulo="Brevês" ver="Ver desafios" aoVer={() => ver('desafios')} vazio={dados?.cumpridos.length ? null : 'Cumpra um desafio para ganhar o primeiro.'}>
          {dados?.cumpridos.slice(0, 8).map((d) => (
            <li key={d.id} className="flex flex-col items-center gap-2 text-center text-xs">
              <Breve desafio={d.desafio} className="w-[168px] max-w-full" />
              {d.desafio.nome}
            </li>
          ))}
        </Vitrine>
      </div>
    </>
  )
}

// Aparecer para os colegas, e o cartão de quem já aparece (SPEC 6.37; prévia perfis-e-recados, 1 e 5).
import { APELIDO_MAX, apelidoSugerido, conferirApelido, FRASE_MAX } from '@pf/core-engine'
import type { CartaoDeColega, ConteudoDaFicha } from '@pf/servicos/canais'
import { useState, type ReactNode } from 'react'
import { aparecendoPara, conversasQueSomem } from '../../../../desktop/src/renderer/src/colegas-textos'
import { Modal } from '../../../../desktop/src/renderer/src/componentes/modal'
import { Botao, campoBase, Cartao, cx, Titulo } from '../../../../desktop/src/renderer/src/componentes/ui'
import { useEstado } from '../../../../desktop/src/renderer/src/estado'
import { useColegas } from '../../../../desktop/src/renderer/src/colegas'
import { Ficha } from './ficha'
import { useMeuConteudo } from './meu-conteudo'
import { Retrato } from './retrato'

export const QUEM_LE = 'Quem administra o Firebase tem como abrir os dados no painel do Google.'

export function Marca({ valor, onChange, children }: { valor: boolean; onChange(v: boolean): void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-[15px] toque:min-h-11 toque:items-center">
      <input type="checkbox" checked={valor} onChange={(e) => onChange(e.target.checked)} className="mt-[3px] size-[18px] flex-none accent-gold toque:mt-0" />
      <span>{children}</span>
    </label>
  )
}

/** Apelido, frase e o que mostrar. `botoes` recebe o envio. */
function Formulario({ inicial, temFoto, foco, rotulo, aoMudar, aoSalvar, aoCancelar, nota }: {
  inicial: CartaoDeColega
  temFoto: boolean
  foco: string | null
  rotulo: string
  aoMudar?(c: CartaoDeColega): void
  aoSalvar(c: CartaoDeColega): Promise<string | null>
  aoCancelar(): void
  nota?: ReactNode
}) {
  const [c, setC] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const mudar = (m: Partial<CartaoDeColega>) => {
    const novo = { ...c, ...m }
    setC(novo)
    setErro(null)
    aoMudar?.(novo)
  }
  const enviar = async () => {
    setSalvando(true)
    const e = await aoSalvar(c)
    setSalvando(false)
    setErro(e)
  }
  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault()
        void enviar()
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Apelido
        <input className={cx(campoBase, 'w-full toque:h-11')} maxLength={APELIDO_MAX} autoComplete="off" value={c.apelido} onChange={(e) => mudar({ apelido: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Frase (opcional)
        <input className={cx(campoBase, 'w-full toque:h-11')} maxLength={FRASE_MAX} autoComplete="off" value={c.frase} onChange={(e) => mudar({ frase: e.target.value })} />
      </label>
      <Marca valor={c.comFoco} onChange={(comFoco) => mudar({ comFoco })}>
        Mostrar o concurso em foco{foco && ` (${foco})`}
      </Marca>
      {temFoto && (
        <Marca valor={c.comFoto} onChange={(comFoto) => mudar({ comFoto })}>
          Mostrar a minha foto no lugar do bicho
        </Marca>
      )}
      {nota}
      {erro && (
        <p role="alert" className="m-0 text-sm font-semibold text-al-tx">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Botao onClick={aoCancelar} className="toque:h-11">
          {rotulo === 'Aparecer' ? 'Agora não' : 'Cancelar'}
        </Botao>
        <Botao type="submit" variante="primario" disabled={salvando || 'erro' in conferirApelido(c.apelido)} className="toque:h-11">
          {salvando ? 'Salvando…' : rotulo}
        </Botao>
      </div>
    </form>
  )
}

const amostraDe = (c: CartaoDeColega, m: ConteudoDaFicha) => ({
  ...m,
  apelido: c.apelido.trim() || 'Seu apelido',
  frase: c.frase.trim(),
  foto: c.comFoto ? m.foto : null,
  foco: c.comFoco ? m.foco : null
})

export function Entrada({ aoEntrar }: { aoEntrar(): void }) {
  const { config, navegar } = useEstado()
  const meu = useMeuConteudo()
  const [c, setC] = useState<CartaoDeColega>({ apelido: apelidoSugerido(config?.nome ?? '', window.pf.recursos.conta?.nome ?? ''), frase: '', comFoto: false, comFoco: true })
  if (!meu)
    return (
      <p role="status" className="m-0 text-mu">
        Carregando…
      </p>
    )
  return (
    <>
      <Titulo sub="Perfis e recados de quem também usa o app">Colegas</Titulo>
      <div className="grid grid-cols-2 items-start gap-4 max-[900px]:grid-cols-1">
        <Cartao className="flex flex-col gap-3.5 p-5 celular:p-4">
          <h2 className="m-0 font-titulo text-lg">Aparecer para os colegas</h2>
          <p className="m-0">Você saiu de Colegas, e ninguém vê nada seu. Voltando, você vê o perfil de quem aparece e pode deixar recados.</p>
          <Formulario
            inicial={c}
            temFoto={meu.foto !== null}
            foco={meu.foco}
            rotulo="Aparecer"
            aoMudar={setC}
            aoCancelar={() => navegar('briefing')}
            aoSalvar={async (cartao) => {
              const r = await window.pf.colegas!.salvarCartao(cartao)
              if (r.ok) aoEntrar()
              return r.ok ? null : r.erro
            }}
            nota={
              <>
                <p className="m-0 text-sm text-mu">
                  <strong className="font-semibold">Nunca aparecem:</strong> acertos, erros, matérias, anotações, e-mail e se você está com o app aberto.
                </p>
                <p className="m-0 rounded bg-al-bg px-3.5 py-2.5 text-sm text-al-tx">Os recados são só de quem escreve e de quem recebe: nenhum outro colega lê. {QUEM_LE}</p>
              </>
            }
          />
        </Cartao>
        <Cartao aria-label="Exemplo do seu perfil" className="flex flex-col gap-3.5 p-5 celular:p-4">
          <p className="m-0 text-sm text-mu">É assim que os colegas vão ver você:</p>
          <Ficha p={amostraDe(c, meu)} />
        </Cartao>
      </div>
    </>
  )
}

export function SeuCartao({ onFechar }: { onFechar(): void }) {
  const e = useColegas()
  const meu = useMeuConteudo()
  const { avisar } = useEstado()
  const [modo, setModo] = useState<'ver' | 'editar' | 'sair'>('ver')
  const [saindo, setSaindo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  if (!e?.meu || !meu) return null
  const { meu: cartao } = e
  const amostra = amostraDe(cartao, meu)

  if (modo === 'sair')
    return (
      <Modal titulo="Deixar de aparecer?" onFechar={() => !saindo && setModo('ver')} largura={440}>
        <div className="flex flex-col gap-3.5">
          <p className="m-0">O seu perfil some para os colegas, e você não volta a aparecer sozinho. {conversasQueSomem(e.conversas)} Os seus registros de estudo não mudam.</p>
          {erro && (
            <p role="alert" className="m-0 text-sm font-semibold text-al-tx">
              {erro}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Botao disabled={saindo} onClick={() => setModo('ver')} className="toque:h-11">
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              disabled={saindo}
              className="toque:h-11"
              onClick={() => {
                setSaindo(true)
                void window.pf.colegas!.deixarDeAparecer().then((r) => {
                  setSaindo(false)
                  if (!r.ok) return setErro(r.erro)
                  avisar('ok', 'Você não aparece mais para os colegas.')
                  onFechar()
                })
              }}
            >
              {saindo ? 'Apagando…' : 'Deixar de aparecer'}
            </Botao>
          </div>
        </div>
      </Modal>
    )
  return (
    <Modal titulo="Seu cartão" onFechar={onFechar} largura={460} focoNaCaixa>
      {modo === 'editar' ? (
        <Formulario
          inicial={cartao}
          temFoto={meu.foto !== null}
          foco={meu.foco}
          rotulo="Salvar"
          aoCancelar={() => setModo('ver')}
          aoSalvar={async (c) => {
            const r = await window.pf.colegas!.salvarCartao(c)
            if (r.ok) setModo('ver')
            return r.ok ? null : r.erro
          }}
        />
      ) : (
        <div className="flex flex-col gap-3.5">
          <div className="flex items-center gap-3.5">
            <Retrato bicho={amostra.bicho} foto={amostra.foto} tamanho={56} />
            <div className="min-w-0 flex-1">
              <strong className="block font-semibold [overflow-wrap:anywhere]">{cartao.apelido}</strong>
              {cartao.frase && <span className="block text-sm [overflow-wrap:anywhere]">{cartao.frase}</span>}
              <span className="block text-sm text-mu">{aparecendoPara((e.lista ?? []).filter((l) => l.perfil).length)}</span>
            </div>
          </div>
          <Marca valor={e.avisarNaTela} onChange={(v) => window.pf.colegas!.avisarNaTela(v)}>
            Avisar na tela quando chegar recado
          </Marca>
          <p className="m-0 text-sm text-mu">Vale para este aparelho. O número no menu continua.</p>
          <div className="flex flex-wrap gap-2">
            <Botao onClick={() => setModo('editar')} className="toque:h-11">
              Editar
            </Botao>
            <Botao variante="perigo" onClick={() => setModo('sair')} className="toque:h-11">
              Deixar de aparecer
            </Botao>
          </div>
        </div>
      )}
    </Modal>
  )
}

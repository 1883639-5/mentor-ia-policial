// SPEC 4.1 — primeiro uso: concurso, pastas, diagnóstico (níveis e tempo) e régua.
import { paraIndice, paraOrdemDaTela } from '@pf/core-engine'
import { FolderOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { pf } from '../api'
import { Botao, Cartao, cx, lerInteiro } from '../componentes/ui'
import { CHAVE_ESCOLHIDO, useEstado } from '../estado'
import { formatarPct, horas } from '../formato'
import { Brasao, usePerfis } from '../perfil'
import { etapasDoComeco, recursos } from '../recursos'
import { DIAS_SEMANA, NOME_DO_APP } from '../textos'
import { EscolhaConcurso } from './EscolhaConcurso'

const NIVEIS = ['Nunca vi', 'Teoria incompleta', 'Sem confiança', 'Aparar arestas']
/** Pelo índice gravado (0 = segunda … 6 = domingo); na tela vão de domingo a sábado, por `paraOrdemDaTela`. */
export function SeletorNivel({ nome, valor, onChange }: { nome: string; valor: number | null; onChange(n: number): void }) {
  return (
    <div role="radiogroup" aria-label={`Nível em ${nome}`} className="flex gap-1">
      {[1, 2, 3, 4].map((v) => {
        const on = valor === v
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${v}: ${NIVEIS[v - 1]}`}
            title={NIVEIS[v - 1]}
            onClick={() => onChange(v)}
            className={cx('num h-8 w-9 cursor-pointer rounded-md border text-[13px] font-bold', on ? 'border-gold bg-gold text-sobre-gold' : 'border-bd bg-transparent text-tx hover:bg-hv')}
          >
            {v}
          </button>
        )
      })}
    </div>
  )
}

export function LegendaNiveis() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 py-2.5 text-xs text-mu">
      {NIVEIS.map((n, i) => (
        <span key={n}>
          <b className="num text-tx">{i + 1}</b> {n}
        </span>
      ))}
    </div>
  )
}

function CampoPasta({ rotulo, ajuda, valor, onChange }: { rotulo: string; ajuda: string; valor: string; onChange(v: string): void }) {
  const { avisar } = useEstado()
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold">{rotulo}</span>
      <div className="flex items-center gap-2">
        <span className={cx('num flex h-10 min-w-0 flex-1 items-center truncate rounded-md border border-bd bg-sf2 px-3 text-[13px]', !valor && 'text-mu')}>{valor || 'Nenhuma pasta escolhida'}</span>
        <Botao
          onClick={async () => {
            try {
              const p = await pf('escolherPasta', rotulo)
              if (p) onChange(p)
            } catch (e) {
              avisar('erro', (e as Error).message)
            }
          }}
        >
          <FolderOpen size={14} aria-hidden /> Escolher
        </Botao>
      </div>
      <span className="text-xs text-mu">{ajuda}</span>
    </div>
  )
}

export function Onboarding() {
  const { disciplinas: todas, avisar, recarregar, trocarPerfil } = useEstado()
  // o começo é sobre a prova do concurso: matéria extra não entra
  const disciplinas = todas.filter((d) => !d.extra)
  const { ativo, atual } = usePerfis()
  // 6.21: num perfil de múltipla escolha, o passo da régua ajusta a régua dela (acerto)
  const me = atual.formato === 'me'
  const [etapa, setEtapa] = useState(() => (sessionStorage.getItem(CHAVE_ESCOLHIDO) === ativo ? 1 : 0))
  useEffect(() => sessionStorage.removeItem(CHAVE_ESCOLHIDO), [])
  const [pastaMateriais, setPastaMateriais] = useState('')
  const [pastaBackup, setPastaBackup] = useState('')
  const [niveis, setNiveis] = useState<Record<string, number>>({})
  const [minutos, setMinutos] = useState([150, 150, 150, 150, 150, 270, 180])
  const [regua, setRegua] = useState(me ? 70 : 60)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    void pf('disponibilidadeLer').then((m) => m.some(Boolean) && setMinutos(m)).catch(() => undefined)
  }, [])

  const soma = minutos.reduce((a, b) => a + b, 0)
  const faltamNiveis = disciplinas.filter((d) => !niveis[d.id]).length
  const comPastas = recursos().pastas
  const etapas = etapasDoComeco(recursos())
  // a etapa é escolhida pelo nome: sem Pastas, o número de cada uma muda
  const nomeDaEtapa = etapas[etapa]
  const podeAvancar = nomeDaEtapa === 'Pastas' ? !!pastaBackup : nomeDaEtapa === 'Diagnóstico' ? faltamNiveis === 0 && soma > 0 : true

  const escolher = async (id: string): Promise<void> => {
    if (id === ativo) return setEtapa(1)
    await trocarPerfil(id)
  }

  const concluir = async () => {
    setSalvando(true)
    try {
      await pf('onboardingConcluir', { pastaMateriais: comPastas ? pastaMateriais : '', pastaBackup: comPastas ? pastaBackup : '', ...(me ? { regua: 0.6, reguaMe: regua / 100 } : { regua: regua / 100 }), niveis, disponibilidade: minutos })
      await recarregar()
    } catch (e) {
      avisar('erro', (e as Error).message)
      setSalvando(false)
    }
  }

  if (etapa === 0) return <EscolhaConcurso passos={etapas.length} aoContinuar={escolher} />

  return (
    <main className="flex h-full flex-col overflow-y-auto fundo-pontos text-tx toque:pt-[env(safe-area-inset-top)] toque:pr-[env(safe-area-inset-right)] toque:pb-[env(safe-area-inset-bottom)] toque:pl-[env(safe-area-inset-left)]">
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-[22px] px-10 py-7 celular:px-3.5 celular:py-4">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Brasao id={ativo} className="h-9 w-8" />
            <span className="font-titulo text-base font-extrabold">{NOME_DO_APP}</span>
          </div>
          <ol aria-label="Etapas" className="m-0 flex list-none gap-2 p-0 celular:flex-wrap">
            {etapas.map((nome, i) => {
              const atual = i === etapa
              const feito = i < etapa
              return (
                <li
                  key={nome}
                  aria-current={atual ? 'step' : undefined}
                  className={cx('flex h-8 items-center gap-2 rounded border px-3 text-[13px] font-semibold', atual ? 'border-gold bg-gold text-sobre-gold' : feito ? 'border-bd text-ok-tx' : 'border-bd text-mu')}
                >
                  <span className="num text-xs font-bold">{feito ? '✓' : i + 1}</span>
                  {nome}
                </li>
              )
            })}
          </ol>
        </header>

        {nomeDaEtapa === 'Pastas' && (
          <>
            <div className="flex flex-col gap-1.5">
              <h1 className="m-0 font-titulo text-[28px] font-extrabold tracking-[-0.5px]">Onde ficam os seus arquivos?</h1>
              <p className="m-0 text-sm text-mu">O app não guarda caminho fixo: você escolhe as pastas e pode trocá-las depois em Configurações.</p>
            </div>
            <Cartao className="flex max-w-[760px] flex-col gap-6 p-6">
              <CampoPasta rotulo="Pasta de materiais" ajuda="Onde estão os PDFs do curso. É usada para abrir o material do bloco; a busca nos materiais vem depois." valor={pastaMateriais} onChange={setPastaMateriais} />
              <CampoPasta rotulo="Pasta de backup (obrigatória)" ajuda="Uma cópia do banco é feita por dia e as 14 mais recentes ficam guardadas. Uma pasta sincronizada com a nuvem é a melhor escolha." valor={pastaBackup} onChange={setPastaBackup} />
            </Cartao>
          </>
        )}

        {nomeDaEtapa === 'Diagnóstico' && (
          <>
            <div className="flex flex-col gap-1.5">
              <h1 className="m-0 font-titulo text-[28px] font-extrabold tracking-[-0.5px]">Onde você está em cada disciplina?</h1>
              <p className="m-0 text-sm text-mu">Seja honesto: o Inspetor Coruja confere com as suas baterias e rebaixa o nível se for falso domínio.</p>
            </div>
            <div className="flex flex-wrap items-start gap-5">
              <Cartao className="flex flex-[3_1_560px] flex-col px-[18px] pt-2 pb-3 celular:min-w-0 celular:basis-full celular:px-3">
                <LegendaNiveis />
                {disciplinas.map((d) => (
                  <div key={d.id} className="flex items-center gap-3 border-t border-bd py-1.5 celular:flex-wrap celular:gap-y-1">
                    <span className="min-w-0 flex-1 text-sm font-medium celular:basis-full">{d.nome}</span>
                    <span className="num w-16 text-[11px] font-medium text-mu">Bloco {d.bloco}</span>
                    <SeletorNivel nome={d.nome} valor={niveis[d.id] ?? null} onChange={(n) => setNiveis((x) => ({ ...x, [d.id]: n }))} />
                  </div>
                ))}
              </Cartao>
              <Cartao className="flex flex-[2_1_300px] flex-col gap-2.5 p-[18px] celular:basis-full">
                <h2 className="m-0 font-titulo text-base font-bold">Tempo disponível por dia</h2>
                {paraOrdemDaTela(DIAS_SEMANA).map((nome, i) => (
                  <label key={nome} className="flex items-center gap-2.5 text-sm">
                    <span className="flex-1">{nome}</span>
                    <input
                      type="number"
                      min={0}
                      max={1440}
                      step={15}
                      value={paraOrdemDaTela(minutos)[i]}
                      onChange={(e) => setMinutos((m) => paraIndice(paraOrdemDaTela(m).map((x, j) => (j === i ? Math.min(1440, lerInteiro(e.target.value)) : x))))}
                      className="num h-8 w-20 rounded-md border border-bd bg-sf2 px-2 text-right text-sm font-bold text-tx"
                    />
                    <span className="w-6 text-xs text-mu">min</span>
                  </label>
                ))}
                <div className="flex items-baseline justify-between border-t border-bd pt-2.5">
                  <span className="text-[13px] text-mu">Total na semana</span>
                  <span className="num text-[22px] font-bold text-gold-tx">{horas(soma)}</span>
                </div>
                <p className="m-0 text-xs leading-[1.45] text-mu">15 min por dia ficam reservados para a Arena. O resto vira blocos de 60 min.</p>
              </Cartao>
            </div>
          </>
        )}

        {nomeDaEtapa === 'Régua e revisão' && (
          <>
            <div className="flex flex-col gap-1.5">
              <h1 className="m-0 font-titulo text-[28px] font-extrabold tracking-[-0.5px]">Qual é a sua régua?</h1>
              <p className="m-0 text-sm text-mu">
                {me ? 'É o acerto mínimo que você aceita numa bateria de múltipla escolha' : 'É o aproveitamento líquido mínimo que você aceita numa bateria'}. Abaixo dela, o motor da mentoria cria um reforço.
              </p>
            </div>
            <div className="flex flex-wrap items-start gap-5">
              <Cartao className="flex flex-[1_1_360px] flex-col gap-4 p-6 celular:min-w-0 celular:basis-full celular:p-4">
                <label htmlFor="regua" className="text-sm font-semibold">
                  {me ? 'Régua da múltipla escolha (acerto)' : 'Régua de aproveitamento líquido'}
                </label>
                <div className="flex items-center gap-4">
                  <input id="regua" type="range" min={40} max={85} step={5} value={regua} onChange={(e) => setRegua(+e.target.value)} className="flex-1 accent-gold" />
                  <span className="num w-20 text-right text-[28px] font-bold text-gold-tx">{regua}%</span>
                </div>
                <p className="m-0 text-xs text-mu">
                  {me ? 'Padrão: 70%. Exemplo: 14 certas, 4 erradas e 2 em branco em 20 dão 70% de acerto (o erro não desconta). A régua de Certo ou Errado fica em Configurações.' : 'Padrão: 60%. Exemplo: 14 certas, 4 erradas e 2 em branco em 20 dão 50% líquido.'}
                </p>
              </Cartao>
              <Cartao className="flex flex-[1_1_360px] flex-col gap-2 p-6 text-sm celular:basis-full celular:p-4">
                <h2 className="m-0 mb-1 font-titulo text-base font-bold">Resumo</h2>
                {comPastas && (
                  <>
                    <p className="m-0">
                      <span className="text-mu">Materiais:</span> {pastaMateriais || 'não escolhida'}
                    </p>
                    <p className="m-0">
                      <span className="text-mu">Backup:</span> {pastaBackup}
                    </p>
                  </>
                )}
                <p className="m-0">
                  <span className="text-mu">Semana:</span> {horas(soma)} de estudo
                </p>
                <p className="m-0">
                  <span className="text-mu">Régua:</span> {formatarPct(regua / 100)}
                </p>
              </Cartao>
            </div>
          </>
        )}

        <div className="flex-1" />
        <footer className="flex items-center justify-between gap-3 celular:flex-wrap">
          <Botao tamanho="lg" onClick={() => setEtapa((e) => e - 1)}>
            Voltar
          </Botao>
          <div className="flex items-center gap-4 celular:w-full celular:flex-wrap celular:[&>button]:flex-auto">
            {!podeAvancar && (
              <span className="text-[13px] text-mu">{nomeDaEtapa === 'Pastas' ? 'Escolha a pasta de backup para continuar.' : faltamNiveis ? `Falta o nível de ${faltamNiveis} ${faltamNiveis === 1 ? 'disciplina' : 'disciplinas'}.` : 'Informe ao menos um dia com tempo.'}</span>
            )}
            {etapa < etapas.length - 1 ? (
              <Botao variante="primario" tamanho="lg" disabled={!podeAvancar} onClick={() => setEtapa((e) => e + 1)}>
                Continuar: {etapas[etapa + 1]!.toLowerCase()}
              </Botao>
            ) : (
              <Botao variante="primario" tamanho="lg" disabled={salvando} onClick={() => void concluir()}>
                Começar a estudar
              </Botao>
            )}
          </div>
        </footer>
      </div>
    </main>
  )
}

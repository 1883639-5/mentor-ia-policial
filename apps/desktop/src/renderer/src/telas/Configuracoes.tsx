// SPEC 4.1 e 11 — pastas, régua, tempo disponível, tema e backup.
import { FolderOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { pf } from '../api'
import { Botao, Cartao, Segmentado, Titulo, campoBase, cx, lerInteiro } from '../componentes/ui'
import { useEstado } from '../estado'
import { horas } from '../formato'
import { DIAS_SEMANA } from './Onboarding'

function quando(iso: string): string {
  if (!iso) return 'nunca'
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

export function Configuracoes() {
  const { config, salvarConfig, avisar, recarregar } = useEstado()
  const [minutos, setMinutos] = useState<number[] | null>(null)
  const [backupando, setBackupando] = useState(false)

  useEffect(() => {
    void pf('disponibilidadeLer')
      .then(setMinutos)
      .catch((e) => avisar('erro', (e as Error).message))
  }, [avisar])

  if (!config) return null

  const pasta = async (chave: 'pastaMateriais' | 'pastaBackup' | 'pastaFlashcards' | 'pastaExportacao', titulo: string) => {
    try {
      const p = await pf('escolherPasta', titulo)
      if (p) await salvarConfig({ [chave]: p })
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }

  const salvarMinutos = async () => {
    if (!minutos) return
    try {
      await pf('disponibilidadeSalvar', minutos)
      await recarregar()
      avisar('ok', 'Tempo disponível atualizado.')
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }

  return (
    <>
      <Titulo sobre="CONFIGURAÇÕES">Configurações</Titulo>

      <div className="grid grid-cols-2 items-start gap-4">
        <Cartao className="flex flex-col gap-5 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Pastas</h2>
          {(
            [
              ['pastaMateriais', 'Pasta de materiais'],
              ['pastaBackup', 'Pasta de backup'],
              ['pastaFlashcards', 'Pasta dos flashcards (CSV)'],
              ['pastaExportacao', 'Pasta dos PDFs exportados']
            ] as const
          ).map(([k, rot]) => (
            <div key={k} className="flex flex-col gap-1.5">
              <span className="text-xs text-mu">{rot}</span>
              <div className="flex items-center gap-2">
                <span className={cx('num flex h-9 min-w-0 flex-1 items-center truncate rounded-md border border-bd bg-bg px-3 text-[13px]', !config[k] && 'text-mu')} title={config[k]}>
                  {config[k] || (k === 'pastaFlashcards' ? 'A - EXTRA\\Flashcards, dentro dos materiais' : 'Nenhuma pasta escolhida')}
                </span>
                <Botao onClick={() => void pasta(k, rot)}>
                  <FolderOpen size={14} aria-hidden /> Trocar
                </Botao>
              </div>
            </div>
          ))}
        </Cartao>

        <Cartao className="flex flex-col gap-4 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Backup</h2>
          <p className="m-0 text-sm">
            <span className="text-mu">Último backup:</span> <span className="num">{quando(config.ultimoBackupEm)}</span>
          </p>
          <p className="m-0 text-xs text-mu">Feito ao abrir o app quando o último tem mais de 24 h. As {config.backupsMantidos} cópias mais recentes ficam guardadas.</p>
          <Botao
            className="self-start"
            disabled={backupando}
            onClick={async () => {
              setBackupando(true)
              try {
                const r = await pf('backupAgora')
                await recarregar()
                avisar('ok', `Backup criado em ${r.arquivo}.`)
              } catch (e) {
                avisar('erro', (e as Error).message)
              } finally {
                setBackupando(false)
              }
            }}
          >
            Fazer backup agora
          </Botao>
        </Cartao>

        <Cartao className="flex flex-col gap-4 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Régua e aparência</h2>
          <label className="flex flex-col gap-2 text-xs text-mu">
            Régua de Certo ou Errado (aproveitamento líquido)
            <div className="flex items-center gap-4">
              <input type="range" min={40} max={85} step={5} value={Math.round(config.regua * 100)} onChange={(e) => void salvarConfig({ regua: +e.target.value / 100 })} className="flex-1 accent-gold" />
              <span className="num w-16 text-right text-xl font-bold text-gold-tx">{Math.round(config.regua * 100)}%</span>
            </div>
          </label>
          {/* SPEC 6.21: régua própria da múltipla escolha (acerto = certas ÷ total) */}
          <label className="flex flex-col gap-2 text-xs text-mu">
            Régua da múltipla escolha (acerto)
            <div className="flex items-center gap-4">
              <input type="range" min={40} max={85} step={5} value={Math.round(config.reguaMe * 100)} onChange={(e) => void salvarConfig({ reguaMe: +e.target.value / 100 })} className="flex-1 accent-gold" />
              <span className="num w-16 text-right text-xl font-bold text-gold-tx">{Math.round(config.reguaMe * 100)}%</span>
            </div>
            <span className="leading-[1.45]">
              Cada bateria usa a régua do seu formato: o reforço, o falso domínio (régua + 10) e as faixas da avaliação. Na múltipla escolha o erro não desconta.
            </span>
          </label>
          <Segmentado
            rotulo="Tema"
            valor={config.tema}
            onChange={(t) => void salvarConfig({ tema: t })}
            opcoes={[
              { v: 'escuro', r: 'Escuro · Operação Noturna' },
              { v: 'claro', r: 'Claro · Dossiê Oficial' }
            ]}
          />
        </Cartao>

        <Cartao className="flex flex-col gap-4 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Mentoria</h2>
          <label className="flex flex-col gap-1.5 text-xs text-mu">
            Fechar a primeira passada pelo edital até
            <input
              type="date"
              className={cx(campoBase, 'num w-[180px]')}
              defaultValue={config.fimPrimeiraPassada}
              onBlur={(e) => e.target.value && e.target.value !== config.fimPrimeiraPassada && void salvarConfig({ fimPrimeiraPassada: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-mu">
            Seu contexto (o Coruja leva em conta no tom)
            <textarea
              rows={3}
              maxLength={1000}
              placeholder="Ex.: trabalho de dia e estudo à noite e no fim de semana."
              className={cx(campoBase, 'h-auto resize-y py-2 leading-normal')}
              defaultValue={config.contextoPessoal}
              onBlur={(e) => e.target.value !== config.contextoPessoal && void salvarConfig({ contextoPessoal: e.target.value })}
            />
          </label>
        </Cartao>

        <Cartao className="flex flex-col gap-2.5 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Tempo disponível por dia</h2>
          {minutos &&
            DIAS_SEMANA.map((nome, i) => (
              <label key={nome} className="flex items-center gap-2.5 text-sm">
                <span className="flex-1">{nome}</span>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  step={15}
                  value={minutos[i]}
                  onChange={(e) => setMinutos((m) => m!.map((x, j) => (j === i ? Math.min(1440, lerInteiro(e.target.value)) : x)))}
                  className="num h-8 w-20 rounded-md border border-bd bg-bg px-2 text-right text-sm font-bold text-tx"
                />
                <span className="w-6 text-xs text-mu">min</span>
              </label>
            ))}
          <div className="flex items-center justify-between border-t border-bd pt-2.5">
            <span className="num text-sm font-bold text-gold-tx">{horas((minutos ?? []).reduce((a, b) => a + b, 0))} por semana</span>
            <Botao variante="primario" tamanho="sm" onClick={() => void salvarMinutos()}>
              Salvar tempo
            </Botao>
          </div>
        </Cartao>
      </div>
    </>
  )
}

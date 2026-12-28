// Subir edital, passo 1: escolher o PDF, e a espera da leitura (prévia subir-edital, tela 3).
import type { Rascunho } from '../../../../shared/canais'
import { Botao, cx } from '../ui'
import { Destaque, Fim } from './moldura'
import { detalheDoArquivo } from './textos'

function Arquivo({ nome, detalhe, onTrocar }: { nome: string; detalhe: string; onTrocar?: () => void }) {
  return (
    <div className="flex items-center gap-2.5 rounded border border-bd2 bg-sf2 px-4 py-3">
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <b className="block">{nome}</b>
        <span className="num text-[13px] text-mu">{detalhe}</span>
      </span>
      {onTrocar && (
        <Botao tamanho="sm" onClick={onTrocar}>
          Trocar
        </Botao>
      )}
    </div>
  )
}

export function EscolherPdf({ adulto, onAdulto, onEscolher }: { adulto: { confirmado: boolean; marcado: boolean }; onAdulto(v: boolean): void; onEscolher(): void }) {
  return (
    <>
      <p className="m-0">O app encontra no edital as matérias, as questões e os assuntos do seu cargo. Você confere tudo antes de o concurso ser criado.</p>
      <div className="flex flex-col items-center gap-2.5 rounded border border-bd2 bg-sf2 px-[18px] py-[26px] text-center">
        <b className="toque:hidden">Solte o PDF aqui</b>
        <span className="text-[13px] text-mu">Até 300 páginas</span>
        <Botao variante="primario" disabled={!adulto.marcado} aria-describedby={adulto.marcado ? undefined : 'pede-idade'} onClick={onEscolher}>
          Escolher o PDF
        </Botao>
      </div>
      {!adulto.confirmado && (
        <label id="pede-idade" className="flex cursor-pointer items-start gap-2.5 toque:items-center">
          <input type="checkbox" checked={adulto.marcado} onChange={(e) => onAdulto(e.target.checked)} className="mt-0.5 size-[17px] shrink-0 accent-gold toque:mt-0" />
          <span>
            Tenho 18 anos ou mais. <span className="text-mu">O Google exige isso para usar a leitura.</span>
          </span>
        </label>
      )}
      <Destaque>
        <b>Envie só o edital, nunca documentos seus.</b> O texto vai para o Gemini, do Google, que pode usá-lo para melhorar os produtos dele e mostrá-lo a revisores.
      </Destaque>
      <p className="m-0 text-xs text-mu">Este site é protegido pelo reCAPTCHA.</p>
    </>
  )
}

/** Já há um PDF aberto, e a leitura não começou, parou ou já tem os cargos. */
export function PdfAberto({ r, onTrocar, onDescartar, onLer }: { r: Rascunho; onTrocar(): void; onDescartar(): void; onLer(): void }) {
  return (
    <>
      <Arquivo nome={r.arquivo} detalhe={detalheDoArquivo(r.paginas.length)} onTrocar={onTrocar} />
      {r.digitalizado && (
        <>
          <Destaque>
            <b>Este PDF é uma imagem, sem texto.</b> A leitura funciona, mas o app não consegue comparar o resultado com o PDF. Você vai conferir cada matéria à mão.
            <br />
            Se houver uma versão com texto no site da banca, prefira essa.
          </Destaque>
          <p className="m-0 text-[13px] text-mu">O arquivo inteiro vai para o Gemini, do Google.</p>
        </>
      )}
      <Fim>
        <Botao onClick={onDescartar}>Descartar</Botao>
        <Botao variante="primario" onClick={onLer}>
          {r.cargos ? 'Continuar' : r.digitalizado ? 'Ler assim mesmo' : 'Ler o edital'}
        </Botao>
      </Fim>
    </>
  )
}

/** 0: o texto, neste aparelho. 1: os cargos. 2: o conteúdo do cargo. */
export type Fase = 0 | 1 | 2

export function Lendo({ r, fase, onCancelar }: { r: Rascunho | null; fase: Fase; onCancelar(): void }) {
  const etapas = [
    r && fase > 0 ? (r.digitalizado ? 'Arquivo aberto neste aparelho' : `Texto do edital lido neste aparelho`) : 'Abrindo o PDF neste aparelho',
    'Procurando os cargos',
    'Copiando as matérias, as questões e os assuntos do seu cargo',
    'Comparando tudo com o PDF'
  ]
  return (
    <>
      {r && fase > 0 && <Arquivo nome={r.arquivo} detalhe={detalheDoArquivo(r.paginas.length)} />}
      <div role="progressbar" aria-label="Lendo o edital" aria-valuetext={etapas[fase]} className="h-1 overflow-hidden bg-bd">
        <div className="h-full bg-gold transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${[8, 30, 62][fase]}%` }} />
      </div>
      <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
        {etapas.map((t, i) => (
          <li key={i} aria-current={i === fase ? 'step' : undefined} className={cx('flex items-baseline gap-2.5', i < fase ? 'text-tx' : i === fase ? 'font-semibold text-tx' : 'text-mu')}>
            <span aria-hidden className={cx('size-[9px] shrink-0 rounded-full border-2', i < fase ? 'border-gold bg-gold' : i === fase ? 'border-gold' : 'border-bd2')} />
            {t}
          </li>
        ))}
      </ol>
      <p role="status" className="sr-only">
        {etapas[fase]}
      </p>
      {fase > 0 && <p className="m-0 text-[13px] text-mu">Pode levar alguns minutos. Deixe esta tela aberta.</p>}
      <Fim>
        <Botao onClick={onCancelar}>Cancelar</Botao>
      </Fim>
    </>
  )
}

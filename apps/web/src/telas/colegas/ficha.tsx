// O perfil como os colegas o veem (SPEC 6.37; prévia perfis-e-recados, 1 e 2).
import { patenteDe, TRILHAS } from '@pf/core-engine'
import type { PerfilDeColega } from '@pf/servicos/canais'
import { graduacaoEmTexto, numerosDaFicha } from '../../../../desktop/src/renderer/src/colegas-textos'
import { Breve, Graduacao, Insignia } from '../../../../desktop/src/renderer/src/componentes/mentor'
import { Retrato } from './retrato'

export function Ficha({ p, nivel: Nivel = 'h2' }: { p: Omit<PerfilDeColega, 'uid'>; nivel?: 'h1' | 'h2' }) {
  const ganhas = TRILHAS.flatMap((t) => (p.numeros.medalhas[t.id] ? [{ ...t, nivel: p.numeros.medalhas[t.id]! }] : []))
  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-[18px] celular:gap-3">
        <Retrato bicho={p.bicho} foto={p.foto} tamanho={84} />
        <div className="min-w-0">
          <Nivel className="m-0 font-titulo text-[25px] leading-tight [overflow-wrap:anywhere] celular:text-[21px]">{p.apelido}</Nivel>
          {p.frase && <p className="m-0 [overflow-wrap:anywhere]">{p.frase}</p>}
          <p className="m-0 text-sm text-mu">
            {graduacaoEmTexto(p.numeros.divisas)}.{p.foco && ` Estuda para ${p.foco}.`}
          </p>
        </div>
        <span aria-hidden className="w-[54px] celular:w-[42px]">
          <Graduacao indice={patenteDe(p.numeros.divisas).indice} />
        </span>
      </div>
      <dl className="m-0 flex flex-wrap gap-x-[34px] gap-y-3.5">
        {numerosDaFicha(p.numeros).map(([r, v]) => (
          <div key={r} className="flex flex-col-reverse justify-end">
            <dt className="text-[13.5px] text-mu">{r}</dt>
            <dd className="num m-0 text-[23px] leading-tight font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <h3 className="m-0 font-titulo text-base font-bold">Medalhas</h3>
      {ganhas.length ? (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-x-2.5 gap-y-3.5 p-0">
          {ganhas.map((t) => (
            <li key={t.id} className="flex flex-col items-center gap-1.5 text-center text-xs">
              <Insignia trilha={t.id} nivel={t.nivel} rotulo={t.nome} className="w-16" />
              {t.nome}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-mu">Nenhuma ainda.</p>
      )}
      <h3 className="m-0 font-titulo text-base font-bold">Brevês</h3>
      {p.numeros.breves.length ? (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-x-2.5 gap-y-3.5 p-0">
          {p.numeros.breves.map((b, i) => (
            <li key={i} className="flex flex-col items-center gap-1.5 text-center text-xs">
              <Breve desafio={b} className="w-[150px] max-w-full" />
              {b.nome}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-mu">Nenhum ainda.</p>
      )}
    </div>
  )
}

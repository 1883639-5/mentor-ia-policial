// SPEC 4.8 — editor de Bizu (Markdown) de um tópico ou de um bloco da meta.
import { useEffect, useState } from 'react'
import type { AlvoBizu } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { Markdown } from './markdown'
import { Botao, Kbd, campoBase, cx } from './ui'

export function EditorBizu({ alvo, onSalvo }: { alvo: AlvoBizu; onSalvo?(): void }) {
  const { avisar } = useEstado()
  const [md, setMd] = useState<string | null>(null)
  const chave = 'topicoId' in alvo ? `t:${alvo.topicoId}` : `m:${alvo.metaItemId}`

  useEffect(() => {
    let vivo = true
    setMd(null)
    const ler = 'topicoId' in alvo ? pf('bizuLer', alvo) : pf('bizuDoItem', alvo.metaItemId).then((r) => r.md)
    void ler.then((t) => vivo && setMd(t)).catch((e: Error) => avisar('erro', e.message))
    return () => {
      vivo = false
    }
  }, [chave, avisar])

  const salvar = () => {
    if (md === null) return
    void pf('bizuSalvar', alvo, md)
      .then(() => (avisar('ok', 'Bizu salvo.'), onSalvo?.()))
      .catch((e: Error) => avisar('erro', e.message))
  }

  if (md === null) return <span className="text-sm text-mu">Carregando…</span>
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-xs text-mu">
        Markdown
        <textarea
          rows={7}
          value={md}
          onChange={(e) => setMd(e.target.value)}
          onKeyDown={(e) => e.ctrlKey && e.key === 'Enter' && (e.preventDefault(), salvar())}
          className={cx(campoBase, 'num h-auto resize-y py-2.5 text-[13px] leading-relaxed')}
        />
      </label>
      {md.trim() && (
        <div className="flex flex-col gap-1.5 rounded-lg border border-bd bg-bg px-3.5 py-3">
          <span className="text-[11px] font-semibold tracking-[0.4px] text-mu">COMO FICA</span>
          <Markdown texto={md} />
        </div>
      )}
      <div className="flex items-center gap-2">
        <Botao variante="primario" onClick={salvar}>
          Salvar Bizu
        </Botao>
        <Kbd>Ctrl Enter</Kbd>
      </div>
    </div>
  )
}

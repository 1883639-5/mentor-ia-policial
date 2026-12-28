import { Command } from 'cmdk'
import { Search } from 'lucide-react'
import { useEffect } from 'react'
import { artigosDaAjuda, artigosDisponiveis } from '../ajuda/artigos'
import { useEstado, type Tela } from '../estado'
import { useVoltar } from '../voltar'
import { usePerfis } from '../perfil'
import { recursos } from '../recursos'
import { Kbd } from './ui'

type Item = { id: string; nome: string; dica: string; atalho?: string; acao(): void }

/** Paleta Ctrl+K (SPEC 8: cmdk). */
export function Paleta() {
  const { paletaAberta, setPaletaAberta, navegar, alternarTema, config, setPlanejamentoAberto, abrirAvaliacao, abrirAjuda } = useEstado()
  const { atual } = usePerfis()
  const ir = (t: Tela) => () => navegar(t)
  const escuro = (config?.tema ?? 'escuro') === 'escuro'

  const r = recursos()
  const grupos: { nome: string; itens: Item[] }[] = [
    {
      nome: 'Ações',
      itens: [
        { id: 'bateria', nome: 'Registrar bateria', dica: 'abre o formulário', atalho: 'Ctrl B', acao: ir('bateria') },
        { id: 'caderno', nome: 'Caderno de erros', dica: 'anote e filtre os erros por matéria e tópico', atalho: 'Ctrl E', acao: ir('caderno') },
        { id: 'simulado', nome: 'Lançar placar de simulado', dica: 'por disciplina', atalho: 'Ctrl S', acao: ir('simulados') },
        { id: 'foco', nome: 'Iniciar cronômetro', dica: 'bloco de foco', atalho: 'Ctrl 2', acao: ir('foco') },
        { id: 'planejamento', nome: 'Novo planejamento', dica: 'ciclo ou cronograma, matérias e conteúdo', acao: () => (setPlanejamentoAberto(true), navegar('semana')) },
        { id: 'arena', nome: 'Revisar flashcards', dica: 'Arena do dia', atalho: 'Ctrl 4', acao: ir('arena') }
      ]
    },
    {
      nome: 'Ir para',
      itens: [
        { id: 'briefing', nome: 'Briefing', dica: 'ordem do dia', atalho: 'Ctrl 1', acao: ir('briefing') },
        { id: 'semana', nome: 'Cronograma', dica: 'calendário, bandeja e prioridades', atalho: 'Ctrl 3', acao: ir('semana') },
        { id: 'paineis', nome: 'Painéis', dica: 'benchmark, desempenho, erros, jornada', atalho: 'Ctrl 5', acao: ir('paineis') },
        { id: 'avaliacao', nome: 'Avaliação do Coruja', dica: 'o cronograma, os compromissos e as orientações', acao: () => abrirAvaliacao() },
        { id: 'conquistas', nome: 'Conquistas', dica: 'insígnias, graduação e desafios', atalho: '', acao: ir('conquistas') },

        { id: 'perfil', nome: 'Perfil', dica: 'nome, avatar e números', atalho: '', acao: ir('perfil') },

        { id: 'materiais', ...(r.materiais ? { nome: 'Materiais', dica: 'busca nos PDFs, Bizus e Cadernos .docx' } : { nome: 'Bizus', dica: 'todos os seus Bizus, com busca no texto' }), atalho: 'Ctrl 6', acao: ir('materiais') },
        { id: 'historico', nome: 'Histórico', dica: 'lista, filtros e edição das baterias', atalho: 'Ctrl 7', acao: ir('historico') },
        { id: 'concurso', nome: 'Concurso', dica: 'banca, prova, peso das matérias e o que mais cai', acao: ir('concurso') },
        { id: 'edital', nome: 'Edital', dica: 'conclusão, níveis e Bizu', acao: ir('edital') },
        ...(r.administracao ? [{ id: 'administracao', nome: 'Administração', dica: 'pessoas e dossiês', acao: ir('administracao') }] : []),
        { id: 'config', nome: 'Configurações', dica: r.pastas ? 'pastas, régua, backup' : 'régua e preferências', acao: ir('config') },
        { id: 'atualizacoes', nome: 'Atualizações', dica: r.atualizacao ? 'versão nova, o que mudou' : 'o que mudou', acao: ir('atualizacoes') }
      ]
    },
    {
      nome: 'Ajuda',
      itens: artigosDisponiveis(artigosDaAjuda(atual, r), r).map((a) => ({ id: `ajuda-${a.id}`, nome: a.titulo, dica: `Ajuda · ${a.grupo}`, ...(a.id === 'o-que-e' ? { atalho: 'F1' } : {}), acao: () => abrirAjuda(a.id) }))
    },
    {
      nome: 'Aparência',
      itens: [{ id: 'tema', nome: 'Alternar tema claro/escuro', dica: escuro ? 'agora: escuro' : 'agora: claro', atalho: 'Ctrl Shift L', acao: alternarTema }]
    }
  ]

  useEffect(() => {
    if (!paletaAberta) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setPaletaAberta(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [paletaAberta, setPaletaAberta])

  useVoltar(paletaAberta, () => setPaletaAberta(false))

  if (!paletaAberta) return null
  return (
    <div role="dialog" aria-modal="true" aria-label="Paleta de comandos" className="fixed inset-0 z-50 flex items-start justify-center bg-veu pt-[110px] celular:pt-[calc(12px+env(safe-area-inset-top))]" onMouseDown={(e) => e.target === e.currentTarget && setPaletaAberta(false)}>
      <Command label="Paleta de comandos" loop className="flex w-[640px] max-w-[92%] flex-col overflow-hidden rounded-xl border border-bd bg-sf text-tx shadow-sombra">
        <div className="flex h-[54px] items-center gap-2.5 border-b border-bd px-4">
          <Search size={18} className="text-mu" aria-hidden />
          <Command.Input autoFocus placeholder="Digite um comando ou busque…" className="flex-1 border-0 bg-transparent text-base font-medium text-tx outline-none placeholder:text-mu focus-visible:outline-none" />
          <span className="contents toque:hidden">
            <Kbd>Esc</Kbd>
          </span>
        </div>
        <Command.List className="max-h-[420px] overflow-y-auto p-2">
          <Command.Empty className="px-2.5 py-6 text-center text-sm text-mu">Nenhum comando encontrado.</Command.Empty>
          {grupos.map((g) => (
            <Command.Group
              key={g.nome}
              heading={g.nome}
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[1px] [&_[cmdk-group-heading]]:text-mu"
            >
              {g.itens.map((i) => (
                <Command.Item
                  key={i.id}
                  value={`${i.nome} ${i.dica}`}
                  onSelect={() => {
                    setPaletaAberta(false)
                    i.acao()
                  }}
                  className="flex h-10 cursor-pointer items-center gap-3 rounded-md px-2.5 text-tx data-[selected=true]:bg-gold-bg data-[selected=true]:text-gold-tx toque:h-11"
                >
                  <span className="flex-1 text-sm font-medium">{i.nome}</span>
                  <span className="text-xs text-mu">{i.dica}</span>
                  {i.atalho && <kbd className="num text-[11px] font-medium text-mu toque:hidden">{i.atalho}</kbd>}
                </Command.Item>
              ))}
            </Command.Group>
          ))}
        </Command.List>
        <div className="flex gap-4 border-t border-bd px-4 py-2.5 text-xs text-mu toque:hidden">
          <span>↑ ↓ navegar</span>
          <span>Enter executar</span>
          <span>Ctrl K abrir de qualquer tela</span>
        </div>
      </Command>
    </div>
  )
}

# Backup em arquivo: plano

> **Para quem executa:** use superpowers:executing-plans, tarefa por tarefa. Execução escolhida: nesta sessão, sem subagentes; o usuário pediu para seguir do plano ao código, **sem publicar**.

**Objetivo:** baixar todos os concursos num arquivo e carregá-lo de volta, com como desfazer.

**Arquitetura:** a decisão de cada linha é pura (`core-engine/backup.ts`). O Worker monta, confere e troca os bancos numa gravação só. A página guarda antes o que falta na nuvem, escolhe e entrega o arquivo, e reabre o app.

**Desenho:** `docs/superpowers/specs/2026-12-28-backup-em-arquivo-design.md`. **Prévia:** `docs/design/previas/backup/`.

## Vale para todas as tarefas

- Só na web: `recursos.backupEmArquivo` e `window.pf.backupEmArquivo`; no Windows, nenhum dos dois.
- Nenhum concurso é trocado se algo do arquivo, da nuvem ou da gravação falhar.
- O que havia vira a Cópia guardada (`guardarAnterior: true`), e só se havia algo.
- A ligação da Google Agenda (`config.agenda`) é a de agora, nunca a do arquivo.
- Português do Brasil, cores por tokens, `celular:` e `toque:` para o celular.

## Onde a pessoa pode se machucar (cada uma com teste)

1. Arquivo cortado ou trocado por outro qualquer: recusa, sem tocar em nada (tarefa 2).
2. Um banco daqui não abre: o backup não sai incompleto em silêncio (tarefa 2).
3. A pessoa mudou algo entre guardar na nuvem e trocar: a troca é recusada (tarefa 3).
4. Dois concursos da pessoa com o mesmo nome: cada um acha o seu, sem duplicar (tarefa 1).
5. Vaga ocupada em outro aparelho e ainda não baixada: não é tratada como livre (tarefa 1).

## Tarefa 1: as decisões

**Arquivos:** criar `packages/core-engine/src/backup.ts` e `test/backup.test.ts`; exportar em `index.ts`.

**Produz:**
```ts
FORMATO_BACKUP = 1
type ResumoDoBackup = { dias: number; questoes: number; ate: string | null } // ate: AAAA-MM-DD
type ConcursoNoBackup = { id: string; nome: string; identidade: string | null; resumo: ResumoDoBackup; tamanho: number; sha256: string }
type CabecalhoDoBackup = { formato: number; versao: string; feitoEm: string; conta: string; concursos: ConcursoNoBackup[] }
type ConcursoAqui = { id: string; nome: string; identidade: string | null; resumo: ResumoDoBackup | null }
type LinhaDoBackup = { id; nome; destino: string | null; motivo: 'sem-vaga' | 'desconhecido' | null; estaAqui: boolean; agora: ResumoDoBackup | null; noBackup: ResumoDoBackup }
identidadeDoConcurso(cargo, instituicao): string
lerCabecalhoDoBackup(x: unknown, versaoDoApp: string): CabecalhoDoBackup | 'versao-nova' | null
planejarBackup({ cabecalho, aqui, doApp, livres }): { linhas: LinhaDoBackup[]; ficam: string[] }
```

- [ ] Testes com EX-215, EX-216, EX-217 e os casos 4 e 5 da lista; ver falhar.
- [ ] Implementar; `pnpm --filter @pf/core-engine test` passa; commit.

## Tarefa 2: montar e ler o arquivo

**Arquivos:** criar `apps/web/src/worker/arquivo-de-backup.ts` (formato) e `backup-local.ts` (concursos); `packages/database/src/mentoria.ts` ganha `resumoDoBackup(raw)`; testes `apps/web/test/arquivo-de-backup.test.ts` e `backup-local.test.ts`.

**Formato:** 8 bytes `DELOGOBK`; tamanho do cabeçalho (uint32, little-endian); SHA-256 do cabeçalho (32 bytes); cabeçalho em JSON; os bancos em gzip, na ordem do cabeçalho.

**Produz:**
```ts
type ArquivoLido = { cabecalho: CabecalhoDoBackup; banco(i: number): Uint8Array } // já conferidos e descomprimidos
montarArquivo(c: Omit<CabecalhoDoBackup, 'formato'|'concursos'>, concursos: { id, nome, identidade, resumo, banco }[]): Promise<Uint8Array>
abrirArquivo(bytes, versaoDoApp): Promise<ArquivoLido | MotivoDaRecusa> // 'incompleto' | 'outro-arquivo' | 'versao-nova'
BackupLocal = {
  montarBackup(versao): Promise<{ arquivo: Uint8Array; feitoEm: string }>
  lerBackup(arquivo, versao, ocupadas: string[]): Promise<VisaoDoArquivo | { recusa: MotivoDaRecusa }>
  trocarPorBackup(arquivo, versao, ocupadas: string[], ids: string[]): Promise<{ trocados: number; comCopia: number }>
}
```

- [ ] Testes: ida e volta tabela por tabela; EX-214 (byte trocado, arquivo cortado); arquivo qualquer; banco daqui que não abre; vaga vazia não entra.
- [ ] Implementar; testes passam; commit.

## Tarefa 3: trocar

**Arquivos:** `armazem.ts` (`gravar(chave, dados, ...junto)`), `perfis-web.ts` (exporta o que a troca usa), `sessao.ts`, `index.ts`, `ponte.ts`, `sincronizador.ts` (`guardadas()`), `app-aberto.ts`, `arquivos.ts` (`entregarArquivo`), `packages/servicos/src/canais.ts`.

**Produz, em `window.pf`:**
```ts
backupEmArquivo?: {
  baixar(): Promise<Resposta<{ nome: string; tamanho: number; feitoEm: string } | null>> // null: a pessoa desistiu
  escolher(): Promise<Resposta<BackupEscolhido | null>>
  guardar(): Promise<Resposta<{ guardou: boolean }>> // false: sem internet
  carregar(ids: string[]): Promise<Resposta<null>>   // dando certo, o app fecha e abre de novo
}
```

- [ ] Testes: EX-218, EX-219, caso 3, agenda de agora mantida, versão antiga migrada, dois aparelhos com desfazer pela Cópia guardada em dois concursos, aviso ao reabrir.
- [ ] Implementar; testes da web passam; commit.

## Tarefa 4: telas

**Arquivos:** criar `apps/desktop/src/renderer/src/componentes/backup-em-arquivo.tsx` e `backup-textos.ts` (com teste); `Configuracoes.tsx` mostra o cartão abaixo de Conta.

- [ ] Testes dos textos (singular e plural, "até hoje", tamanho em MB com vírgula, motivos).
- [ ] Implementar pela prévia; `pnpm typecheck`; ver nos dois temas e no celular; commit.

## Tarefa 5: documentos e fumaças

- [ ] SPEC 4.1, nova 6.35 e 6.32 (agenda); Ajuda; `novidades.json` 1.11.0; parada `backup` nas duas fumaças (baixar, mudar, carregar, desfazer).
- [ ] `pnpm test`, `pnpm typecheck`, `fumaca` e `fumaca:toque` completas; commit. **Não publicar.**

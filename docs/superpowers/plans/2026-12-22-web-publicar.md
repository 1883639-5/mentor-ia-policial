# Versão web no ar: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** publicar a versão web no Firebase Hosting com um comando.
**Architecture:** configuração em `apps/web/firebase.json`; conferência do pacote numa função só, usada pela fumaça e pelo comando; o comando chama o `firebase-tools` já instalado.
**Tech Stack:** o que já existe; nenhuma dependência nova.
**Spec:** [desenho](../specs/2026-12-22-web-publicar-design.md)

## Global Constraints
- Repositório público: nenhum nome de projeto, chave, e-mail ou uid. Sem push, PR nem publicação sem o usuário.
- Quem publica é o usuário, com o `firebase login` dele.
- Plano Spark; `--only hosting`.

## Review Focus
1. Cabeçalho da página aplicado a `/__/auth/` quebraria o login (tarefa 1).
2. Publicar com `.env.local` ausente ou com mudança sem commit (tarefa 3).
3. Parte carregada depois que não existe mais no servidor (tarefa 2).

### Task 1: Configuração do Hosting
**Files:** `apps/web/firebase.json`, `apps/web/test/hospedagem.test.ts`
- [x] Teste: para cada endereço, os cabeçalhos das regras (`regex`) que casam. `/` e `/index.html`: `no-cache`, `frame-ancestors 'none'`, `DENY`, `nosniff`. `/assets/x.js`: `public, max-age=31536000, immutable`, `nosniff`. `/__/auth/handler` e `/__/auth/iframe`: nenhum. Nenhuma regra tem `Cross-Origin-Opener-Policy`. Ver falhar.
- [x] `hosting`: `public: dist`, `ignore: ["**/.*"]`, os dois grupos por `regex`. Conferir também no emulador do Hosting.

### Task 2: Parte que não carregou
**Files:** `apps/web/src/carregar.ts`, `src/telas/carregar-depois.tsx`, `src/main.tsx`, `src/worker/sessao.ts`, `apps/web/test/carregar.test.ts`, `scripts/fumaca-web.mjs`
**Interfaces:** `carregarParte<T>(importar: () => Promise<T>): Promise<T>`, que rejeita com `Error(NAO_CARREGOU)`; `carregarDepois(importar)`, igual a `lazy`, mas mostra `NAO_CARREGOU` numa linha com `role="alert"`.
- [x] Teste das duas; ver falhar; implementar; parada nova na fumaça com os arquivos `.js` barrados.

### Task 3: Comando de publicar
**Files:** `apps/web/scripts/pacote.mjs`, `scripts/publicar.mjs`, `apps/web/test/pacote.test.ts`, `scripts/fumaca-web.mjs`, `package.json` (raiz e web)
**Interfaces:** `problemasDoPacote(pasta: string): string[]`, vazio quando pode publicar.
- [x] Teste com pastas temporárias: vazia, sem `index.html`, com `demo-delogocon`, com `127.0.0.1:9099`, com `Entrar como`, com `incidenciaFonte: "x"` num `.js`, com `%POLITICA%` por trocar, e uma boa. Ver falhar; implementar; a fumaça passa a usar a função.
- [x] `publicar.mjs` conforme o desenho; `pnpm publicar:web --ensaio` passa.

### Task 4: Documentos e conferência
- [x] Roteiro (passo 8), Ajuda ("Sem internet"), SPEC 11 e 12, `decisoes.md`, README, CLAUDE.md. Testes, tipos e fumaças. Commit.

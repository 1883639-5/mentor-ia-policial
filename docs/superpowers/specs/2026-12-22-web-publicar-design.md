# Versão web no ar: Firebase Hosting

Data: 2026-12-22. Situação: **aprovado em 2026-12-22**. Antecipa parte da etapa 4 do [desenho da etapa 1](2026-12-21-app-no-navegador-design.md), antes da etapa 3 (nuvem dos registros).

## Para que serve
Até 10 pessoas abrirem o DelogoCon por um endereço na internet, com o login da etapa 2. Publicar e atualizar tem de ser um comando só, que quem não programa consiga rodar.

**Fora:** botão "Instalar", abrir o site sem internet, celular, domínio próprio, nuvem dos registros.

**Seria fracasso:** gastar dinheiro; publicar o que não foi testado ou com marca do emulador ou dado de dossiê; uma versão nova derrubar a tela de quem está usando; a proteção da página quebrar o login.

## Caminhos considerados
| Caminho | A favor | Contra |
|---|---|---|
| **Firebase Hosting (escolhido)** | Mesmo projeto do login, plano grátis, aceita cabeçalhos próprios, publica direto deste computador | Voltar versão é pelo console, não por comando |
| GitHub Pages | Grátis | Não aceita cabeçalhos; exige enviar o ramo |
| Cloudflare Pages | Grátis, aceita cabeçalhos | Outra conta e outro endereço para autorizar no login |

## Como fica
- **Endereço:** `<projeto>.web.app`, que o Firebase já põe nos domínios autorizados. O projeto vem de `.env.local`; nenhum nome de projeto entra no repositório.
- **Cabeçalhos** (`apps/web/firebase.json`):
  - a página (`/` e `/index.html`): `Cache-Control: no-cache`, para a versão nova valer na próxima abertura, e proibição de ser embutida em outra página (`frame-ancestors 'none'` e `X-Frame-Options: DENY`);
  - `/assets/`: guardado por 1 dia (era 1 ano; a falta de um arquivo recebe o mesmo cabeçalho, medido no ar);
  - `/__/auth/`, que o login do Google embute, **não** recebe nenhum deles. Nada de `Cross-Origin-Opener-Policy`: ela corta a janela do Google.
- **`pnpm publicar:web`:** para se houver mudança sem commit; roda os testes; constrói; confere o pacote (sem marca do emulador, sem incidência); publica só o Hosting; confere o endereço no ar. `--ensaio` faz o mesmo, menos olhar o git e publicar. As regras do Firestore continuam publicadas à parte.
- **Voltar uma versão:** console › Hosting › histórico de versões › Reverter.
- **Aba aberta durante uma publicação:** os arquivos antigos somem do servidor. As partes que só carregam quando são usadas (Administração, dados estragados, fontes do PDF) avisam para recarregar, em vez de derrubar a tela. O aviso é a linha de erro que o app já usa: não há tela nova.

## Limites que ficam
- Abrir o site exige internet. Com ele já aberto, os 7 dias da SPEC 6.27 continuam valendo.
- Até a etapa 3, os registros ficam só no navegador de cada pessoa.
- `localhost` fica nos domínios autorizados enquanto o app for testado neste computador.

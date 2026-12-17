# Mentor-IA Policial

App de estudo para concursos policiais, para Windows. Organiza a semana de estudo, registra baterias de questões e simulados, revisa com flashcards e mostra o que mais cai em cada matéria.

Concursos disponíveis: **Agente da PF**, **PRF**, **Delegado PC-PR** e **Cadete PM-PR**.

> **App independente, sem vínculo com a PF, a PRF, a PC-PR ou a PM-PR.** Os brasões aparecem só para identificar o concurso escolhido. Não é um app oficial.

## Como instalar

1. Abra a página de [versões (Releases)](https://github.com/1883639-5/mentor-ia-policial/releases/latest).
2. Em **Assets**, baixe o arquivo `Mentor-IA-Policial-Setup-<versão>.exe`.
3. Abra o arquivo baixado.
4. O Windows pode mostrar a tela azul **"O Windows protegeu o computador"**. Ela aparece porque o instalador não tem assinatura digital (um certificado pago), não porque haja algo errado. Clique em **Mais informações** e depois em **Executar assim mesmo**.
5. Na primeira abertura, escolha o concurso e siga o passo a passo.

O aviso do Windows aparece só na primeira instalação.

## Atualizações

O app procura versão nova sozinho ao abrir e a cada 6 horas. Quando baixa uma, avisa na tela **Atualizações**. Ela é instalada quando você clica em **Reiniciar e atualizar** ou quando fecha o app. Antes de instalar, o app faz um backup dos seus dados.

## Seus dados

Tudo fica no seu computador, em `%APPDATA%\pf-mentor-os`. O app não envia seus estudos para nenhum servidor. A pasta do backup é escolhida em **Configurações**.

## Para quem programa

As regras e decisões estão em [`SPEC.md`](SPEC.md), [`CLAUDE.md`](CLAUDE.md) e [`docs/decisoes.md`](docs/decisoes.md).

```
pnpm install
pnpm dev
pnpm test
```

# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Uma pessoa só: o dono do app, estudando para Agente da Polícia Federal (banca Cebraspe). Usa no computador com Windows, em sessões de estudo diárias; estuda também no tablet e no papel e lança depois no computador. Não usa celular para estudar.

## Product Purpose
Mentor diário de estudo para o concurso: monta o planejamento da semana a partir do edital, do nível em cada disciplina e das horas disponíveis; registra baterias de questões e simulados com a nota líquida Cebraspe (certas − erradas) e as causas dos erros; reage ao desempenho com reforços com prazo, Falso Domínio e Modo Atraso. Sucesso é chegar à prova com o edital coberto, os pontos fracos reforçados e a nota projetada acima do corte.

## Positioning
Não é um cronograma pronto nem uma planilha de horas: o plano se refaz com o que acontece nos registros (reforço quando o acerto líquido fica abaixo da régua, rebaixamento de nível por Falso Domínio, trava didática que impede estudar um tópico antes do pré-requisito).

## Operating Context
Mesa de estudo, sessões de 1 a 4 horas, muitas vezes à noite. Fluxo diário: Briefing → Semana (calendário de blocos) → Cronômetro ou registro de bateria → Arena de flashcards. Materiais em PDF/DOCX numa pasta do Google Drive (cursos do Gran), indexados para busca. Relatórios de mentoria pedidos ao Claude Code fora do app.

## Capabilities and Constraints
- App desktop Electron, off-line, dados locais em SQLite; sem nuvem, sem multiusuário.
- Telas: Briefing, Semana, Cronômetro, Arena, Painéis, Materiais, Histórico, Registrar bateria, Simulados, Edital, Configurações; paleta Ctrl K e atalhos Ctrl 1–7.
- Termos do produto: bloco, bateria, simulado, reforço (leve, médio, intenso), Falso Domínio, Modo Atraso, trava didática, régua, Bizu, Arena, Inspetor Coruja, Caderno de Erros.
- Edital 2025 com 195 tópicos; o edital só diz os itens de cada bloco, divididos por igual entre as matérias; a incidência por tópico vem do dossiê que a pessoa importa ou do ajuste dela (SPEC 6.26).
- Interface em português do Brasil, números com vírgula decimal; instantes em UTC, dia de estudo em America/Sao_Paulo.
- Simulados guardam só o placar por disciplina (sem gabaritos).

## Brand Commitments
- Dois temas, claro e escuro, alternáveis, ambos completos em toda tela.
- Nome do produto: DelogoCon (sobrenome do autor + "Con" de Concurso); personagem Inspetor Coruja.

## Evidence on Hand
- Edital oficial 2025 em `data/perfis/pf-agente/edital.json`; aulas na pasta de materiais do usuário.
- Sem depoimentos, métricas de terceiros ou números de aprovação: não inventar.

## Product Principles
- O plano obedece ao desempenho real, não ao calendário ideal.
- Registrar tem que ser mais rápido que pular o registro.
- Toda regra do motor é explicada na tela onde age (por que este reforço, por que este bloco).
- Uso pessoal e privado: nada sai do computador.

## Accessibility & Inclusion
Contraste mínimo 4,5:1 nos dois temas; navegação completa por teclado; cor nunca é o único sinal; respeitar "reduzir movimento".

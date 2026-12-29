# Observação e páginas lidas no registro de estudo

Data: 2026-12-28. Situação: **desenho e prévia aprovados pelo usuário em 2026-12-28**, com os itens ◆, tirando o "Da última vez" do cronômetro. Prévia em `docs/design/previas/observacao-paginas/index.html`. Plano em `docs/superpowers/plans/2026-12-28-observacao-e-paginas.md`. Sem código. Etapa 2 dos nove pedidos (itens 4 e 5). Os itens com ◆ são propostas deste desenho, não pedidos do usuário.

Mudança **média**: banco (quatro colunas) e telas. Só na versão web.

## 1. Para que serve

Quem estuda por PDF ou livro precisa anotar até onde leu e o que ficou pendente. Hoje o registro guarda só o tempo.

**Seria fracasso:** virar campo obrigatório; dar um passo a mais a quem não quer anotar; as páginas contarem duas vezes; a anotação sumir onde a pessoa não a procura.

**Fora desta entrega:** vários intervalos num registro só; cadastro de material com total de páginas e porcentagem lida; busca no texto das observações; observação em simulado e na Arena.

## 2. Os dois campos

Os dois são **opcionais**.

**Páginas lidas**, com duas formas de informar:

- **De X a Y:** duas caixas. O app mostra a conta: 42 a 57 = 16 páginas (as duas pontas contam).
- **Só a quantidade:** uma caixa.

◆ A forma usada por último volta escolhida, neste aparelho. O fim não pode ser menor que o começo. Valores de 1 a 99.999; a quantidade, de 1 a 9.999. Uma caixa de intervalo sozinha não vale: o app pede a outra.

◆ Aparecem em todo registro de tempo, **menos no tipo Questões**.

**Observação:** texto livre de até 500 caracteres, em todos os registros de estudo, inclusive na bateria.

## 3. Onde a pessoa preenche

| Tela | Onde ficam os campos |
|---|---|
| Cronômetro | Na janela **Estudo gravado**, que já abre ao concluir o bloco, acima das revisões. Sem tela nova. |
| Registrar estudo manual | Abaixo da duração |
| Painel do bloco, ao registrar | Abaixo dos minutos |
| Registrar bateria | Abaixo de "Por que você errou?" |
| Revisão marcada, ao registrar | Abaixo dos minutos |

◆ Na janela **Estudo gravado**, um botão só, **Salvar**, guarda a anotação e as revisões escolhidas. Fechar sem salvar não perde o estudo, que já está gravado.

## 4. Onde a pessoa vê

- **Histórico:** cada registro ganha uma segunda linha com "p. 42–57 · 16 páginas" (ou "16 páginas") e a observação. **Editar** muda os dois.
- ◆ No alto do Histórico, o cartão **Tempo** soma as páginas do período: "3 dias com registro · 46 páginas".
- ◆ **Exportar CSV** ganha as colunas Página inicial, Página final, Páginas e Observação.
- **Painel do bloco:** a lista do que já foi registrado nele mostra os dois.

## 5. ◆ "Da última vez"

Quando houver anotação anterior da mesma matéria, o app a mostra **antes** de a pessoa estudar:

> **Da última vez (22/12):** parou na p. 57 · "Faltam as súmulas do fim do capítulo."

- Aparece no **painel do bloco** e no **registro manual**.
- **Não aparece no cronômetro** (decidido pelo usuário em 2026-12-28): nem a linha na tela, nem o botão na janela Estudo gravado.
- Vale o registro mais recente, com páginas ou observação, do **mesmo tópico**. Sem tópico, o da mesma matéria.
- Onde há caixa de páginas, o botão **Continuar da 58** preenche o "De". O app nunca preenche sozinho: a matéria pode ter mais de um PDF.

## 6. O que o app grava

1. Quatro colunas em `study_sessions`: página inicial, página final, quantidade e observação. Todas podem ficar vazias. Com intervalo, a quantidade é calculada.
2. A regra de validação fica em `packages/core-engine`, teste primeiro.
3. **Estudo dividido entre blocos** (baixa automática, 6.38): a anotação fica só na primeira parte, para as páginas não contarem em dobro. **Não era esse**, que junta as partes, a mantém.
4. Excluir o registro exclui a anotação. O Histórico não muda o tipo de um estudo; num registro do tipo Questões, ele não mostra as páginas.
5. A cópia de segurança e a nuvem levam as colunas junto com o banco, sem mudar as regras do Firestore.

## 7. Caminhos considerados

- **(a) Campos nos registros que já existem.** Sem tela nova, e a anotação nasce presa ao estudo.
- **(b) Campo para anotar durante o cronômetro.** Ajudaria a anotar na hora, mas o fim da leitura só se sabe ao concluir, e seriam dois lugares para a mesma coisa.
- **(c) Cadastro de materiais (PDF, livro) com marcador de página.** Daria porcentagem lida e sugestão certa mesmo com dois PDFs, mas obriga a cadastrar antes e é bem maior.

Escolhido: **a**. ◆ Recomendação do Claude. (c) pode vir depois sem refazer (a).

## 8. Junto com o estudo misto

O desenho do estudo misto (`2026-12-28-estudo-misto-design.md`) já está aprovado e mexe nos mesmos formulários. Os dois não devem ser codados ao mesmo tempo. No estudo misto, páginas e observação ficam no registro de **Teoria**.

## 9. Exemplos (viram testes)

Os números EX saem do `main` na hora do plano.

- De 42 a 57 → 16 páginas. De 10 a 10 → 1.
- De 57 a 42 → recusado. Só o "De" preenchido → recusado.
- Só a quantidade 16 → 16 páginas, sem começo nem fim.
- Nada preenchido → registro igual ao de hoje.
- Observação só com espaços → vazia. Com 501 caracteres → recusada.
- Estudo de 90 min dividido em dois blocos, 16 páginas → o total do período continua 16.
- "Não era esse" no estudo dividido → um registro, com as 16 páginas e a observação.
- Última anotação do tópico p. 42–57 → "parou na p. 57" e "Continuar da 58".
- Última anotação só com quantidade → "leu 16 páginas", sem "Continuar".

## 10. Conferência

Seções 2, 5 e 6 escritas teste primeiro. Prévia nos dois temas aprovada antes do código. Durante o trabalho, só as partes afetadas da fumaça; antes de publicar, `pnpm test`, `pnpm typecheck` e as duas fumaças completas.

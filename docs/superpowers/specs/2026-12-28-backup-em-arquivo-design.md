# Backup em arquivo

Data: 2026-12-28. Situação: **aprovado pelo usuário em 2026-12-28**, com a prévia (`docs/design/previas/backup/`). Plano: `docs/superpowers/plans/2026-12-28-backup-em-arquivo.md`.

**Ajuste do plano:** os concursos escolhidos são trocados numa gravação só. Ou troca tudo, ou nada muda: não há meio do caminho para retomar (seção 6 e EX-219).

Mudança **média**: uma tela, uma regra nova e a troca de bancos no navegador. Não muda as tabelas nem as regras do Firestore. Mexe nas seções 4.1 (Configurações) e 6.28 do SPEC e cria uma nova. Só na versão web; o backup diário do Windows (seção 11) fica como está.

## 1. Para que serve

Hoje os registros moram na nuvem e no aparelho. A pessoa quer também uma cópia que seja dela, num arquivo, e poder voltar a ela.

**Objetivos**

- Baixar tudo num arquivo só, com um toque.
- Carregar esse arquivo e voltar exatamente ao que havia nele: questões, tempo, cronograma, avaliações, reforços, desafios, conquistas, Bizus, cards e configurações.
- Nunca perder o que está no app ao carregar: dá para desfazer.

**Fora desta entrega:** backup automático ou com lembrete; senha no arquivo; juntar o arquivo com o que está no app (carregar **troca**, não soma); abrir os `.db` do Windows; planilha ou PDF para ler fora do app.

**Seria fracasso:** carregar um arquivo e ficar com metade dos dados; perder o que havia sem como voltar; o arquivo parecer salvo sem estar inteiro.

## 2. O que foi decidido

- **Do usuário, em 2026-12-28:** backup do histórico e da mentoria em arquivo, além da nuvem, com a opção de carregar.
- **Aprovadas com este documento:** as seções 3 a 7.

## 3. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **A. Um arquivo com todos os concursos** (proposto) | Um toque para guardar tudo; ao carregar, a pessoa escolhe quais concursos trocar | Arquivo só o app abre |
| B. Um arquivo por concurso | Mais simples por dentro | Fácil esquecer um; foto e conquistas somam todos e ficariam desencontradas |
| C. Planilha legível | Abre em qualquer lugar | Não volta para o app sem perder cronograma, avaliações e ligações entre os registros |

O A guarda a cópia exata de cada banco, a mesma que já sobe para a nuvem. Por isso voltar é fiel, e não há tradução para manter a cada tabela nova.

## 4. O arquivo

- Nome: `DelogoCon-backup-2026-12-28.delogocon`. No computador vai para Downloads; no celular, abre o Compartilhar quando o aparelho deixa, para salvar em Arquivos ou no Drive.
- Conteúdo, comprimido: um cabeçalho e os bancos.
- Cabeçalho: marca do formato, versão do app, data e hora e, por concurso, o nome, um resumo (dias de estudo, questões, última mudança), o tamanho e a conferência (SHA-256). Leva também um código da conta, que não mostra o e-mail nem o identificador, só para avisar quando o arquivo é de outra conta.
- **Vai:** todos os concursos já abertos, inclusive os criados pela pessoa, com a foto e as configurações.
- **Não vai:** a chave da Google Agenda (nunca esteve no banco), o cronômetro em andamento e o rascunho de edital ainda não criado.
- **Sem senha.** Quem tiver o arquivo vê os registros. A tela diz isso. Senha esquecida deixaria o backup inútil.

## 5. Baixar

Em **Configurações**, um cartão **Backup em arquivo**, logo abaixo de Conta, com **Baixar backup** e **Carregar backup**. Funciona sem internet. O app grava o que estiver pendente, monta o arquivo, **confere o arquivo pronto** e só então entrega. O cartão mostra quando foi o último backup feito neste aparelho.

## 6. Carregar

1. **Escolher o arquivo.** O app confere tudo antes de mostrar qualquer coisa. Com problema, diz qual é e nada muda.
2. **Conferir.** Uma linha por concurso, com o que há **agora** e o que há **no backup**. Todos vêm marcados; dá para desmarcar. Concurso que não está no arquivo fica como está.
3. **Trocar.** O app envia à nuvem o que falta, guarda o estado atual como **Cópia guardada**, põe os bancos do arquivo no lugar e recarrega.
4. **Pronto.** Um aviso diz o que voltou e onde desfazer: Conta > Cópia guardada, em cada concurso.

**Precisa de internet**, e de o app estar com a vez neste aparelho: sem isso, o que está no app agora poderia não ter cópia. Sem conexão, nada muda.

**A cópia guardada é uma por concurso.** Se já houver uma, ela é substituída, e a tela avisa antes.

**No meio do caminho:** todos os concursos escolhidos entram na mesma gravação. Se o app fechar antes do fim, nada foi trocado.

**Os casos especiais**

| Caso | O que acontece |
|---|---|
| Concurso criado pela pessoa, e o mesmo (cargo e instituição) existe no app | Troca aquele |
| Concurso que não está no app | Entra (o criado pela pessoa, numa vaga livre). Não havia nada antes, então não gera cópia guardada |
| Sem vaga livre (são 5) | A linha vem desmarcada e travada, com o motivo |
| Google Agenda ligada | A ligação de **agora** fica; o arquivo não traz a antiga. O app reenvia os blocos do plano que voltou |
| Arquivo de versão anterior do app | Carrega, e o app atualiza o banco como sempre faz ao abrir |
| Arquivo de versão mais nova | Não carrega: pede para recarregar a página |
| Arquivo de outra conta | Avisa em destaque e deixa carregar (a pessoa pode ter trocado de conta) |

**Depois de carregar**, o Modo Atraso e os prazos são contados pela data de hoje, como se o app tivesse ficado fechado desde o backup.

## 7. Regras (viram exemplos no SPEC, teste primeiro)

- **EX-214** Um dos bancos não bate com a conferência: "Este arquivo está incompleto", e nenhum concurso é trocado, nem os que estavam bons.
- **EX-215** Arquivo com PF e PRF, app com PF, PRF e PC-PR: a PC-PR fica como está.
- **EX-216** Concurso da pessoa com o mesmo cargo e instituição, em outra vaga: troca o que existe, não duplica. Diferente: vai para a primeira vaga livre. Sem vaga: não pode ser marcado.
- **EX-217** Arquivo de uma versão mais nova do app: não carrega. De uma versão anterior: carrega.
- **EX-218** Sem internet, ou com envio que falhou: nada muda.
- **EX-219** Dois concursos marcados e a gravação falha (sem espaço, app fechado): nenhum dos dois é trocado.
- **EX-220** Arquivo de outra conta: avisa e permite.

## 8. Onde mexe

- `core-engine/src/backup.ts` (novo): lê o cabeçalho, compara com o que há no app e decide cada linha. Puro.
- `apps/web/src/worker/`: montar e ler o arquivo, com a mesma compressão e conferência do envio à nuvem; trocar os bancos com a peça que já existe para recomeçar um concurso.
- `apps/web/src/nuvem/sincronizador.ts`: "enviar tudo antes", que a volta à cópia guardada já faz.
- `apps/web/src/telas/`: o cartão e as janelas. No Windows não aparecem.

## 9. Como provar

- Os exemplos da seção 7.
- **Ida e volta:** baixar, mudar tudo, carregar, e conferir que o banco tem o mesmo conteúdo de antes, tabela por tabela.
- Desfazer pela Cópia guardada, em dois concursos.
- Fumaça do computador e do toque com uma parada cada.
- No aparelho de verdade: baixar e carregar no iPhone, com o app instalado. O simulado não prova isso.

## 10. Riscos

- **iPhone:** o Compartilhar com arquivo de extensão própria pode ser recusado. O caminho de reserva é o download comum. Só o aparelho de verdade responde.
- **Espaço no navegador:** sem espaço para a gravação, nada é trocado, e o app diz por quê.

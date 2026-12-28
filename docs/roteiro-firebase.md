# Roteiro do Firebase: ligar o login no seu projeto

Este é o passo a passo para o DelogoCon do navegador funcionar com o **seu** projeto no Firebase. Faça na ordem, um passo por vez. Leva uns 30 minutos.

**Antes de começar**

- Senhas, chaves, e-mails e identificadores **quem digita é você**, no console do Firebase ou no seu computador. Não cole nenhum deles na conversa com o assistente, nem em arquivo do repositório (o repositório é público).
- Tenha à mão duas contas Google: a sua, que vai administrar, e uma segunda, para testar como outra pessoa vê.
- O console é o site [console.firebase.google.com](https://console.firebase.google.com). Os nomes de menus abaixo estão em inglês, como na documentação; se o seu aparecer em português, o lugar é o mesmo. O Google muda esses menus de vez em quando.
- Os comandos são para o **PowerShell**, aberto na pasta do projeto.

---

## 1. Criar o projeto (plano Spark, sem Analytics)

1. No console, clique em **Criar um projeto** (*Create a project*).
2. Escolha um nome. O Firebase mostra logo abaixo o **ID do projeto** (algo como `meu-nome-12345`). Anote: você vai usá-lo no passo 5.
3. Quando perguntar sobre o **Google Analytics**, **desligue**.
4. Espere o projeto ser criado e abra-o.

**O que deve aparecer:** a página do projeto, com o plano **Spark** (grátis) escrito no canto de baixo da barra lateral ou em *Usage and billing*. **Confira.** Se aparecer *Blaze*, pare: o DelogoCon não precisa de plano pago. Nunca cadastre cartão para este app.

## 2. Ligar o login com Google

1. Na barra lateral, **Security** (Segurança) › **Authentication**. Se aparecer um botão **Começar** (*Get started*), clique.
2. Aba **Sign-in method** (Método de login) › **Google** › ligue a chave **Ativar** › escolha o seu e-mail de suporte › **Salvar**.

**O que deve aparecer:** Google na lista, como **Ativado**.

3. Aba **Settings** (Configurações) › **Authorized domains** (Domínios autorizados) › **Add domain** (Adicionar domínio) › digite `localhost` › **Add**.

**O que deve aparecer:** `localhost` na lista. Sem isso, a janela do Google responde que o domínio não está autorizado.

## 3. Criar o banco de dados (Firestore, em São Paulo)

1. Barra lateral, **Databases & Storage** (Bancos de dados e armazenamento) › **Firestore**.
2. **Criar banco de dados** (*Add database* ou *Create database*).
3. Edição: **Standard**.
4. ID do banco: deixe `(default)`.
5. Local: **southamerica-east1 (São Paulo)**. **Atenção: a região não pode ser trocada depois.** Confira antes de continuar.
6. Regras: escolha **modo de produção** (*production mode*). Ele começa fechado para todo mundo.

**O que deve aparecer:** a tela do banco, vazia, com as abas **Data** (Dados) e **Rules** (Regras).

## 4. Registrar o app da web e guardar as quatro chaves

1. No console, abra as **Configurações do projeto** (engrenagem) › aba **General** (Geral).
2. Em **Your apps** (Seus apps), clique no ícone da **Web** (`</>`).
3. Dê um apelido, **não** marque Firebase Hosting, e clique em **Registrar app**.
4. Vai aparecer um bloco de código com `firebaseConfig`. Você só precisa de quatro linhas dele. (Ele fica sempre disponível nessa mesma tela.)
5. No PowerShell, crie o seu arquivo de chaves e abra-o:

```powershell
Copy-Item apps/web/.env.exemplo apps/web/.env.local
```

```powershell
notepad apps/web/.env.local
```

6. Preencha, sem aspas, sem vírgula e sem espaço:

| No console (`firebaseConfig`) | No arquivo `.env.local` |
|---|---|
| `apiKey` | `VITE_FIREBASE_API_KEY=` |
| `authDomain` | `VITE_FIREBASE_AUTH_DOMAIN=` (só o domínio, sem `https://`) |
| `projectId` | `VITE_FIREBASE_PROJECT_ID=` |
| `appId` | `VITE_FIREBASE_APP_ID=` |

7. Salve e feche. O arquivo `.env.local` fica **só no seu computador**: o git o ignora.

**O que deve aparecer:** nada ainda. Você confere no passo 6.

## 5. Publicar as regras de segurança

As regras dizem quem pode ler e gravar o quê. Sem este passo, o banco continua fechado e ninguém consegue nem pedir acesso. Escolha **um** dos dois jeitos.

**Jeito A, pelo terminal** (o login é seu, numa janela do navegador):

```powershell
pnpm --filter @pf/web exec firebase login
```

Depois, trocando `ID-DO-PROJETO` pelo ID do passo 1:

```powershell
pnpm --filter @pf/web exec firebase deploy --only firestore:rules --project ID-DO-PROJETO
```

**O que deve aparecer:** no fim, **Deploy complete!**

**Jeito B, colando no console:**

1. Abra o arquivo `apps/web/firestore.rules` no Bloco de Notas, selecione tudo (Ctrl A) e copie (Ctrl C).
2. No console, **Firestore** › aba **Rules** (Regras): apague o que está lá, cole e clique em **Publish** (Publicar).

**O que deve aparecer:** a confirmação de que as regras foram publicadas.

## 6. Entrar no app e virar administrador

1. No PowerShell:

```powershell
pnpm dev:web:projeto
```

2. Abra o endereço que ele mostrar (`http://localhost:5174`) no Chrome ou no Edge.
3. Clique em **Entrar com Google** e escolha a **sua** conta. Se o navegador avisar que bloqueou a janela, libere pop-ups para `localhost` e clique de novo.

**O que deve aparecer:** **Aguardando liberação**, com o seu e-mail.

4. Clique em **Copiar meu identificador**.
5. No console, **Firestore** › aba **Data** (Dados) › **Start collection** (Iniciar coleção):
   - ID da coleção: `administradores`
   - ID do documento: cole o seu identificador (Ctrl V), sem espaços
   - **Nenhum campo**: apague a linha de campo que vier em branco e salve. (Se o console não deixar salvar sem campo, crie um qualquer; o app só olha se o documento existe.)
6. Volte ao app e clique em **Conferir de novo**.

**O que deve aparecer:** o app abre, no começo do uso. Depois de terminar, o menu tem **Administração**.

## 7. Testar com a segunda conta e publicar os dossiês

1. Abra uma **janela anônima** (Ctrl Shift N) e o mesmo endereço. Entre com a **segunda** conta. Deve aparecer **Aguardando liberação**.
2. Na sua janela, **Administração** › **Pessoas** › **Atualizar** › **Liberar** a pessoa.
3. Na janela anônima, **Conferir de novo**: o app abre.
4. Na sua janela, **Administração** › **Dossiês**: escolha o concurso, **Baixar lista de tópicos**, preencha, **Escolher arquivo**, confira e **Publicar**. Faça para cada concurso que tiver dossiê.
5. Na janela anônima, recarregue a página e abra **Concurso**: os temas do dossiê aparecem.
6. Para testar o bloqueio: na sua janela, **Bloquear** a segunda conta; na anônima, recarregue. Deve aparecer **Acesso bloqueado**. Depois use **Remover**.

## 8. Colocar o site no ar

**Antes de publicar uma versão que mudou `firestore.rules`** (a da nuvem dos registros mudou), publique as regras pelo passo 5. O site novo com as regras antigas não consegue salvar na nuvem; por isso o `publicar:web` confere as regras primeiro e para se forem diferentes, mostrando o comando pronto. Prefira o Jeito A: colando no console, é fácil publicar uma cópia antiga.

1. No PowerShell, na pasta do projeto:

   ```powershell
   pnpm publicar:web
   ```

   Ele roda os testes, monta a versão final, confere o pacote, publica e confere o endereço. Leva alguns minutos. Se algo falhar **antes** da publicação, nada vai ao ar.

**O que deve aparecer, na última linha:** `Tudo certo. Site no ar: https://` e o seu endereço, que termina em `.web.app`. Se aparecer `Parei:`, algo não está certo, mesmo que o site abra: copie essa linha e peça ajuda.

- Se aparecer que falta login (*Failed to authenticate*), rode `pnpm --filter @pf/web exec firebase login`, entre com a conta do projeto e publique de novo.
- Se perguntar sobre plano pago (*Blaze*) ou cartão, pare: publicar o site não precisa disso.

2. Abra o endereço e entre com a sua conta. O app começa do zero, porque o navegador guarda os registros por endereço.
3. Se a janela do Google disser que o endereço não é autorizado: **Authentication** › **Settings** › **Authorized domains** › **Add domain**, com o seu endereço, sem `https://`.
4. **Antes de convidar alguém**, faça no endereço novo o teste do passo 7: liberar, **Bloquear**, **Liberar** e **Remover** a segunda conta.

## 9. Ligar a leitura de editais (Outro concurso)

Só depois do passo 8, com o site no ar. Leva uns 20 minutos. Enquanto você não fizer isto, a opção **Outro concurso** não aparece, e o resto do app funciona igual.

**Pare se aparecer *Blaze*, *billing* ou pedido de cartão.** Nada aqui precisa disso. Não aceite: volte e mostre a tela, sem dados pessoais.

**9.1. Ligar o AI Logic**

1. No console do Firebase, menu **AI Services** › **AI Logic** › **Get started** (Começar).
2. Quando perguntar o provedor, escolha **Gemini Developer API**. **Não** escolha *Agent Platform Gemini API* (antes, *Vertex AI*): essa cobra.
3. Siga até o fim. Se mostrar uma chave do Gemini ou um trecho de código, não copie: o app não usa.

**O que deve aparecer:** a página do AI Logic com as abas do serviço, e o projeto ainda no plano **Spark**.

**9.2. Criar a chave do reCAPTCHA**

1. Abra o [Google Cloud](https://console.cloud.google.com) e confira, no alto, se o projeto é o mesmo.
2. Procure por **reCAPTCHA** (o menu pode se chamar **Fraud Defense**). Se pedir, ative a **reCAPTCHA Enterprise API**.
3. **Create key** (Criar chave), do tipo **Web**. Em domínios, ponha os dois endereços do seu site, sem `https://`: o que termina em `.web.app` e o que termina em `.firebaseapp.com`. **Não** ponha `localhost`.
4. Deixe **desmarcada** a opção *Use checkbox challenge*. Crie e copie o identificador da chave (*key ID*).

**9.3. Registrar o site no App Check**

1. No console do Firebase, **Security** › **App Check** › aba **Apps**. Abra o seu app da web, escolha **reCAPTCHA Enterprise**, cole o identificador e salve.
2. Na aba **APIs**, veja a linha **Firebase AI Logic**. Se disser **Unenforced**, clique nela › **Set up** › em *Baseline protection*, **Enforced** › em *Replay protection*, **Disabled** › **Continue**.
3. **Não** exija o App Check em **Cloud Firestore** nem em **Authentication**. O app só o liga na tela de subir edital: com a exigência, ninguém mais entraria.

**9.4. Exigir login**

**AI Services** › **AI Logic** › aba **Settings** › **Authenticated-users mode**: mude para **Enforced** e confirme.

**9.5. Baixar o limite por pessoa**

1. No Google Cloud, procure por **Firebase AI Logic API** › **Manage** (Gerenciar) › aba **Quotas & System Limits**.
2. Filtre por **Generate content requests**. São as linhas por pessoa e por minuto (*per user*), que começam em 100. Ignore a linha *(default)*.
3. Marque essas linhas › três pontinhos › **Edit quota** › **5** › **Done** › **Submit request**. Se só der para mudar uma por vez, repita.

**9.6. Guardar a chave e publicar**

1. Abra o arquivo de chaves:

```powershell
notepad apps/web/.env.local
```

2. Acrescente a linha `VITE_RECAPTCHA_ENTERPRISE=` com o identificador do passo 9.2, sem aspas nem espaço. Salve.
3. Publique de novo, como no passo 8. No endereço `localhost` a leitura não funciona, porque a chave só vale para o seu site.

**O que deve aparecer:** no site, clique no nome do concurso, no alto: a última opção é **Outro concurso**. Suba um edital de verdade e confira.

- **A opção não aparece:** falta a chave no `.env.local`, ou a página está na versão antiga. Recarregue.
- **A leitura falha logo no começo:** espere 15 minutos, porque o App Check demora a valer. Depois confira os domínios do passo 9.2 e o registro do 9.3.
- **"A leitura de editais esgotou por hoje":** a cota grátis acabou. Volta no dia seguinte, sem cobrança.

---

## Depois, quando precisar

- **Apagar de vez o login de quem foi removido:** o botão **Remover** apaga o cadastro, mas o login continua guardado no Firebase. Para apagar: **Authentication** › aba **Users** (Usuários) › os três pontinhos da linha › **Delete account** (Excluir conta).
- **Apagar os registros de estudo de alguém:** **Remover** não apaga. No console, **Firestore** › aba **Data** (Dados) › coleção `registros` › o documento com o identificador da pessoa (ele está em `pessoas` enquanto o cadastro existir: anote antes de remover). Apague a subcoleção `partes` **e** o documento; apagar só o documento deixa as partes guardadas. A cópia que estiver no computador da pessoa volta a subir se ela for liberada e entrar de novo.
- **Ver o uso do dia:** **Firestore** › aba **Usage** (Uso): leituras, gravações e espaço. O plano grátis dá 20 mil gravações e 50 mil leituras por dia e 1 GiB guardado; passou disso, o app continua salvando no computador e mostra **Não enviou** até o dia seguinte.
- **Avise as pessoas** de que os registros ficam no seu projeto e que você pode vê-los pelo console.
- **Publicar uma versão nova:** escreva o que mudou em `apps/web/novidades.json`, com a data do dia, faça o commit e rode o mesmo `pnpm publicar:web`. Sem a data na versão do topo, ele para antes de publicar. Quem estiver com o site aberto continua na versão antiga até recarregar.
- **Voltar para a versão anterior:** no console, **Hosting** › **Release history** (Histórico de versões) › os três pontinhos da versão que funcionava › **Roll back** (Reverter). **Não volte para antes da 1.9.0** depois que alguém criar um concurso próprio, nem para antes da 1.8.0 depois que alguém tiver matéria extra: a versão antiga não conhece esses registros. Nesses casos, peça uma versão nova com a correção.
- **Mudou `firestore.rules`?** O `publicar:web` não publica as regras, e para enquanto as do ar forem diferentes: repita o passo 5.
- **Quando não testar mais o app neste computador:** tire o `localhost` de **Authorized domains**.
- **Trocar a região do banco** não é possível: seria preciso criar outro projeto.
- **Nunca** coloque e-mail, identificador ou chave no repositório, em print publicado ou em issue do GitHub.

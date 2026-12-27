# Site da loja Joceone Brandão

Loja virtual com vitrine, carrinho animado e painel para o dono cadastrar produtos e preços. Os pedidos saem do carrinho direto para o WhatsApp da loja.

- **Vitrine:** `index.html` (o que o cliente vê)
- **Painel do dono:** `admin.html` (login com e-mail e senha)
- **Hospedagem:** GitHub Pages (grátis)
- **Banco de dados e login:** Firebase, plano gratuito (Spark), sem cartão de crédito

Sem configurar o Firebase, o site abre em **modo demonstração**: funciona inteiro, mas os dados ficam só no navegador de quem está usando. Serve para testar antes de publicar.

---

## 1. Testar antes de publicar (opcional)

Dê dois cliques em `index.html`. No modo demonstração, o painel fica em `admin.html` com o e-mail `demo@loja.com` e a senha `demo123`.

Aberto direto pelo arquivo, o navegador bloqueia as fontes do site, então o visual muda um pouco. No GitHub Pages fica igual ao projeto. Para ver exatamente igual no computador, use a extensão **Live Server** do VS Code (botão direito em `index.html` > *Open with Live Server*).

---

## 2. Criar o banco e o login (Firebase)

Faça isso com a conta Google do dono da loja ou a sua.

1. Entre em <https://console.firebase.google.com> e clique em **Criar um projeto**. Dê um nome (ex.: `loja-brandao`). Pode desativar o Google Analytics.
2. No menu da esquerda, abra **Criação** (Build) > **Authentication** > **Vamos começar**. Na aba **Sign-in method**, escolha **E-mail/senha**, ative e salve.
3. Ainda em Authentication, abra a aba **Usuários** e clique em **Adicionar usuário**. Coloque o e-mail e uma senha forte do dono. **Esse é o login do painel.**
4. Na tabela de usuários, copie o valor da coluna **UID do usuário** (uma sequência de letras e números). Você vai usar no passo 6.
5. No menu, abra **Firestore Database** > **Criar banco de dados**. Escolha a localização **southamerica-east1 (São Paulo)** e inicie em **modo de produção**. Se aparecer a escolha de edição, fique com a padrão (gratuita).
6. Abra a aba **Regras** do Firestore. Apague tudo, cole o conteúdo do arquivo `firestore.rules` deste projeto e **troque `COLE_AQUI_O_UID_DO_DONO` pelo UID copiado no passo 4** (mantenha as aspas). Clique em **Publicar**.
   Essas regras deixam qualquer pessoa ver a vitrine, mas só o dono altera produtos e preços.
7. Clique na engrenagem ao lado de **Visão geral do projeto** > **Configurações do projeto**. Em **Seus apps**, clique no ícone **`</>`** (Web), registre o app com qualquer nome (não precisa marcar o Hosting) e copie o bloco `firebaseConfig`.
8. Abra o arquivo `config.js`, troque cada `COLE_AQUI...` pelos valores correspondentes e salve. **Não cole o código pronto que o Firebase mostra (o que começa com `import`):** ele não funciona neste site. Copie só os valores e mantenha o formato abaixo:

```js
window.SHOP_CONFIG = {
  firebase: {
    apiKey: "AIza...",
    authDomain: "loja-brandao.firebaseapp.com",
    projectId: "loja-brandao",
    storageBucket: "loja-brandao.appspot.com",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abcdef"
  }
};
```

Essas chaves podem ficar públicas no GitHub. Quem protege os dados são as regras do passo 6.

---

## 3. Publicar no GitHub Pages

**Regra de ouro: todos os arquivos ficam soltos na raiz do repositório. Não existe nenhuma pasta no projeto, e você não deve criar pastas.** Se faltar um arquivo, o site abre um aviso dizendo qual é.

1. Em <https://github.com/new>, crie um repositório **público** (ex.: `loja-brandao`).
2. Extraia o `.zip` no computador (o GitHub não abre `.zip` sozinho). Abra a pasta extraída, selecione **todos** os arquivos (Ctrl+A) e arraste para a página do repositório, depois de clicar em **Add file** > **Upload files**.
3. Espere todos os arquivos aparecerem na lista (são 17) e clique em **Commit changes**.
4. Vá em **Settings** > **Pages**. Em **Source**, escolha **Deploy from a branch**, branch **main**, pasta **/ (root)**, e clique em **Save**.
5. Em cerca de 1 minuto o endereço aparece na mesma tela: `https://SEU-USUARIO.github.io/loja-brandao/`.
   - Loja: esse endereço.
   - Painel do dono: esse endereço + `admin.html`.

**Para atualizar um site que já está no ar:** repita os passos 2 e 3 no mesmo repositório. Os arquivos com o mesmo nome são substituídos. Depois do `config.js` preenchido, envie só ele de novo sempre que mudar as chaves.

**Prévia do link no WhatsApp:** a imagem `og.png` é a que aparece quando alguém recebe o link da loja. O endereço dela está nas linhas `og:image` do `index.html`. Se o nome do seu repositório for diferente de `J.A-comercial-`, troque esse endereço pelo seu.

Se o login do painel mostrar erro de domínio não autorizado, no Firebase abra **Authentication** > **Configurações** > **Domínios autorizados** e adicione `SEU-USUARIO.github.io`.

---

## 4. Primeiro uso (dono da loja)

1. Abra `.../admin.html` e entre com o e-mail e a senha criados no passo 3 do Firebase.
2. Em **Configurações**, preencha:
   - **WhatsApp** com DDD (é para onde chegam os pedidos),
   - nome da loja, Instagram, endereço e horário,
   - textos da página e **cores** (há pares prontos).
3. Em **Produtos**, toque em **Novo produto** e informe foto (até 4), nome, categoria, preço e, se quiser, preço promocional, estoque, opções (tamanho, cor, medida) e **detalhes técnicos** (uma linha para cada, no formato `Marca: Pirelli`). Os detalhes viram uma tabela na página do produto.
4. Na lista, o **preço** e o **estoque** podem ser mudados direto no campo: digite o valor e aperte Enter. O botão **Visível** esconde o produto da vitrine sem apagar.
5. Copie o link da loja em **Configurações** e coloque na bio do Instagram.

O painel funciona bem no celular.

---

## 5. Como funciona o pedido

O cliente escolhe os produtos, monta o carrinho e informa nome, retirada ou entrega e forma de pagamento. O site abre o WhatsApp da loja com o pedido pronto (itens, quantidades, total e dados do cliente). Quem confirma, cobra e combina a entrega é a loja, pelo WhatsApp. O site não processa pagamento.

---

## 6. Limites do plano gratuito

O plano gratuito do Firebase permite 50 mil leituras e 20 mil gravações por dia e 1 GB de dados. Para uma loja pequena sobra bastante. As fotos são reduzidas automaticamente ao cadastrar (a vitrine usa uma versão leve e a foto maior só carrega ao abrir o produto).

---

## 7. Problemas comuns

| Problema | O que fazer |
| --- | --- |
| A loja abre com o aviso "Modo demonstração" | O `config.js` ainda está com `COLE_AQUI`. Refaça o passo 8 da parte 2 e envie o arquivo de novo ao GitHub. |
| Entrei no painel e apareceu uma caixa vermelha com um código | É o UID da sua conta. Clique em **Copiar UID**, abra Firestore Database > Regras, troque `COLE_AQUI_O_UID_DO_DONO` por esse código (mantenha as aspas) e clique em **Publicar**. Atualize o painel. |
| O painel fica em "Carregando" ou aparece o modo demonstração | O `config.js` está fora do formato. Use o arquivo `config.js` do pacote, só com as suas chaves. |
| "E-mail ou senha incorretos" | Confira o usuário em Authentication > Usuários. Use "Esqueci minha senha" para receber um e-mail de redefinição. |
| A vitrine mostra "Não deu para carregar" | Confira as chaves do `config.js` e se o Firestore foi criado. |
| Mudei um arquivo e o site não mudou | Espere 1 a 2 minutos e atualize com Ctrl+F5. O GitHub Pages demora um pouco. |

---

## Estrutura dos arquivos

Todos na raiz do repositório, sem pastas.

```
index.html        vitrine
admin.html        painel do dono
config.js         chaves do Firebase (único arquivo a editar)
core.js           funções comuns e acesso ao banco
fx.js             animações do carrinho
cart.js           carrinho e envio do pedido
store.js          vitrine
admin.js          painel do dono
base.css          estilos comuns
store.css         estilos da vitrine
admin.css         estilos do painel
firestore.rules   regras de segurança do banco (colar no Firebase)
favicon.svg       ícone da aba
og.png            imagem que aparece na prévia do link
*.woff2           fontes Archivo e Figtree (licença OFL)
README.md         este guia
```

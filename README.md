# Site da loja Joceone Brandão

Loja virtual com vitrine, carrinho animado e painel para o dono cadastrar produtos e preços. Os pedidos saem do carrinho direto para o WhatsApp da loja.

- **Vitrine:** `index.html` (o que o cliente vê)
- **Painel do dono:** `admin.html` (login com e-mail e senha)
- **Hospedagem:** GitHub Pages (grátis)
- **Banco de dados e login:** Firebase, plano gratuito (Spark), sem cartão de crédito

Sem configurar o Firebase, o site abre em **modo demonstração**: funciona inteiro, mas os dados ficam só no navegador de quem está usando. Serve para testar antes de publicar.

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

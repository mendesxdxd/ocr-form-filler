# Como fazer deploy do Worker no Cloudflare

## Pré-requisitos
- Node.js instalado
- Wrangler instalado e logado (`wrangler login`)
- Conta Cloudflare ativa

## Passo a passo

### 1. Configurar a API Key do Gemini como secret

```bash
cd worker
npx wrangler secret put GEMINI_API_KEY
```

Cole a chave quando solicitado. Ela fica criptografada nos servidores da Cloudflare.

### 2. Fazer deploy

```bash
cd worker
npx wrangler deploy
```

O Wrangler vai mostrar a URL do Worker (ex: `https://ocr-form-filler.seu-usuario.workers.dev`).

### 3. Atualizar a URL na extensão

1. Abra a extensão no Chrome
2. Clique em "Configurações"
3. Cole a URL do Worker em produção
4. Clique em "Salvar"

### 4. (Opcional) Restringir CORS em produção

No arquivo `worker/src/index.js`, descomente o bloco de verificação de origem
e adicione o ID da sua extensão Chrome:

```js
if (!origemPermitida(origin)) {
  return respostaJson({ sucesso: false, erro: 'Origem não autorizada.' }, 403, origin);
}
```

O ID da extensão aparece em `chrome://extensions/` após carregar a extensão.

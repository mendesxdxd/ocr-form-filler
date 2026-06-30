# Como instalar a extensão localmente

## Pré-requisitos
- Mozilla Firefox atualizado (versão 109+)
- Worker rodando (local ou em produção)

## Instalação no Firefox (modo desenvolvedor)

1. Abra o Firefox e acesse `about:debugging#/runtime/this-firefox`
2. Clique em **Carregar extensão temporária...**
3. Navegue até a pasta `botabm/extension/` e selecione o arquivo `manifest.json`
4. A extensão vai aparecer na barra do Firefox com o ícone azul

**Nota:** extensões temporárias são removidas ao fechar o Firefox. 
Será necessário recarregar a cada sessão até publicarmos a extensão.

## Testando

1. Certifique-se de que o Worker está rodando:
   ```
   cd worker
   npx wrangler dev --port 8787
   ```
2. Acesse `http://sistema-exemplo.local/motoristas/create`
3. Clique no ícone da extensão na barra de ferramentas
4. O popup deve mostrar "Formulário de Motorista detectado"
5. Anexe a CNH e clique em "Extrair e preencher"

## Após alterações no código

- Acesse `about:debugging#/runtime/this-firefox`
- Clique em **Recarregar** na extensão "Risk Manager - Preenchimento Automático"
- Recarregue também a página da Risk Manager (F5)

## Possíveis problemas

- **Popup não abre:** verifique se a extensão aparece em `about:debugging`. Se não, recarregue.
- **"Recarregue a página":** após instalar a extensão, é preciso recarregar (F5) a página do sistema que já estava aberta.
- **Erro de CORS:** certifique-se de que o Worker está rodando na porta 8787.

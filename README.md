# OCR Form Filler — Extensão de navegador + Cloudflare Worker

Extensão de navegador (Manifest V3) que automatiza o preenchimento de cadastros a partir
de documentos (CNH, CRLV, ANTT, comprovante de endereço), usando **OCR com visão
computacional** via API do **Google Gemini**, intermediada por um **Cloudflare Worker**
que mantém a chave de API protegida no servidor.

> O sistema-alvo é referenciado de forma genérica ("Risk Manager") e todos os dados de
> exemplo são fictícios. Projeto de portfólio baseado em uma automação real de uso interno.

## Como funciona

```
[Usuário]
  → Abre a página de cadastro no sistema
  → Clica no ícone da extensão e anexa o(s) documento(s)
  → A extensão envia a imagem/PDF ao Cloudflare Worker (HTTPS)
  → O Worker chama a API do Gemini com o prompt do tipo de documento
  → O Worker retorna um JSON estruturado com os campos extraídos
  → A extensão preenche o formulário e destaca campos não identificados
```

## Stack

| Camada | Tecnologia |
|---|---|
| Extensão | JavaScript vanilla, Manifest V3 (Chrome/Firefox) |
| Proxy/Backend | Cloudflare Workers |
| OCR / IA | Google Gemini (visão computacional) |
| Tooling | Wrangler |

## Funcionalidades

- **OCR de documentos** — extração de dados de CNH, CRLV, ANTT e comprovante de endereço
- **Detecção automática de formulário** — identifica se é cadastro de motorista, veículo ou carreta
- **Preenchimento inteligente** — máscaras (CPF, CNPJ, CEP, telefone, datas) e validação de dígito verificador
- **Detecção PF/PJ** — marca Física/Jurídica conforme CPF (11 díg.) ou CNPJ (14 díg.)
- **Destaque de pendências** — campos não identificados ficam realçados para revisão manual
- **Retry/fallback de modelo** — troca de modelo e mensagens de erro claras

## Segurança

- **Chave da API nunca no cliente** — fica como secret no Cloudflare Worker (`wrangler secret put`)
- **Dados pessoais processados só em memória** — sem `localStorage`, IndexedDB ou cookies
- **Sem logs de dados pessoais** — o Worker registra apenas o tipo de erro
- **CORS restrito** — aceita apenas origens de extensão e localhost
- **Rate limiting por IP** no Worker
- **Validação de entrada** — tipo de documento, MIME type, tamanho de payload (limite 10 MB) e formato base64
- **Permissões mínimas** no `manifest.json`

## Estrutura

```
extension/
├── manifest.json
├── background/        # service worker
├── content/           # content script + estilos injetados
├── lib/               # validators, formatters, form-detector, field-mapper
└── popup/             # UI da extensão
worker/
├── src/
│   ├── index.js       # entry point (POST /extract)
│   ├── gemini-client.js
│   ├── prompts.js     # prompts por tipo de documento
│   └── rate-limiter.js
└── wrangler.toml
docs/
├── INSTALL.md         # instalar a extensão localmente
└── DEPLOY.md          # deploy do Worker
ESPECIFICACAO.md       # especificação técnica detalhada
```

## Rodando localmente

```bash
# 1. Worker
cd worker
npm install
npx wrangler secret put GEMINI_API_KEY   # configure sua chave
npx wrangler dev --port 8787

# 2. Extensão — veja docs/INSTALL.md
```

Detalhes em [`docs/INSTALL.md`](docs/INSTALL.md) e [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Licença

MIT — veja [LICENSE](LICENSE).

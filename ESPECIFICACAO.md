# Projeto: Extensão Chrome para Automação de Cadastros na Risk Manager

## Sobre este documento

Especificação técnica do projeto: contexto, arquitetura, mapeamento de campos dos
formulários, regras de validação e fases de implementação. Os dados de exemplo são
fictícios e o sistema-alvo está referenciado de forma genérica ("Risk Manager").

---

## 1. Contexto e objetivo

Sou um operador de uma transportadora (**Transportadora Exemplo Ltda**) e faço diariamente cadastros de motoristas, veículos (cavalo/truck) e carretas no sistema da gerenciadora de risco **Risk Manager** (acessado via navegador).

Hoje o cadastro é manual: recebo documentos (CNH, CRLV, ANTT, comprovante de endereço) em imagem ou PDF e digito tudo campo a campo no sistema. Isso consome muito tempo.

**Objetivo:** construir uma extensão Chrome que lê os documentos via OCR (usando a API do **Gemini** com visão computacional) e preenche automaticamente os campos obrigatórios do formulário da Risk Manager.

---

## 2. Stack técnica obrigatória

| Camada | Tecnologia |
|---|---|
| Frontend | Extensão Chrome (Manifest V3) — HTML + CSS + JavaScript vanilla |
| Backend (proxy seguro) | Cloudflare Workers (gratuito, sem cold start) |
| OCR / Extração | **API Google Gemini** — modelo `gemini-2.5-flash` (visão, plano gratuito) |
| Comunicação | HTTPS + JSON |
| Armazenamento | Memória local da extensão (dados descartados após uso) |

**Por que essa stack:**
- Cloudflare Workers protege a API Key do Gemini (nunca exposta no código da extensão)
- Gemini 2.5 Flash tem plano gratuito (1.500 requisições/dia, 15/min) — suficiente para uso diário
- Manifest V3 é o padrão atual exigido pelo Chrome
- Sem necessidade de framework — código simples e auditável

**Documentação Gemini:**
- API geral: https://ai.google.dev/gemini-api/docs
- Visão (image input): https://ai.google.dev/gemini-api/docs/vision
- Structured output (JSON): https://ai.google.dev/gemini-api/docs/structured-output

---

## 3. Segurança (CRÍTICO)

### Regras obrigatórias:

1. **API Key do Gemini NUNCA no código da extensão** — sempre via Cloudflare Worker (usar `wrangler secret put GEMINI_API_KEY`)
2. **Dados sensíveis (CPF, CNH, dados pessoais) processados em memória apenas** — nunca salvos em localStorage, IndexedDB ou cookies
3. **Sem logs de dados pessoais em produção** — `console.log` apenas em modo dev
4. **Comunicação HTTPS obrigatória** com o Worker
5. **Permissões mínimas no manifest:**
   - `activeTab` (só aba ativa)
   - Host permission apenas para o domínio da Risk Manager
   - `storage` apenas para configurações da extensão (não dados pessoais)
6. **CORS configurado no Worker** para aceitar apenas a origem da extensão
7. **Rate limiting no Worker** (ex: máx 100 requisições/hora por IP)
8. **Validação de entrada no Worker** — rejeitar payloads suspeitos ou muito grandes (limite 10MB)
9. **Após preencher os campos, limpar a memória** (zerar variáveis com os dados extraídos)

---

## 4. Arquitetura

```
[Usuário operador] 
  → Abre página de cadastro na Risk Manager
  → Clica no ícone da extensão
  → Anexa documento(s): CNH, CRLV, ANTT, comprovante de endereço
  → Extensão envia para Cloudflare Worker (HTTPS)
  → Worker chama Gemini API com a imagem/PDF
  → Worker retorna JSON estruturado com os dados extraídos
  → Extensão preenche os campos via content script
  → Campos não identificados ficam destacados em amarelo
  → Dados descartados da memória após preenchimento
  → Usuário revisa, completa campos faltantes e submete
```

---

## 5. Tipos de formulário suportados

A extensão deve detectar automaticamente em qual formulário o usuário está, baseado na URL ou estrutura da página:

1. **Cadastro de Motorista** (Dados Motorista)
2. **Cadastro de Veículo — Proprietário PF** (Dados Veículo + campos extras de PF)
3. **Cadastro de Veículo — Proprietário PJ** (Dados Veículo, sem campos extras)
4. **Cadastro de Carreta** (Dados Carreta)

---

## 6. Mapeamento campo a campo

### 6.1 Formulário MOTORISTA

**Documentos necessários:** CNH + Comprovante de endereço

**Campos OBRIGATÓRIOS:**

| Campo do sistema | Origem | Tipo | Validação/Formato | Preenchimento |
|---|---|---|---|---|
| Cliente | FIXO | Texto | `Transportadora Exemplo Ltda` | Automático |
| Nome | CNH | Texto | Conforme CNH (maiúsculas) | OCR |
| Tipo Motorista | MANUAL | Dropdown | Usuário seleciona | Manual |
| Senha | FIXO | Texto | `0` | Automático |
| RG | CNH | Texto | Só números | OCR |
| Orgão Expedidor | CNH | Texto | Ex: SSP | OCR |
| Estado RG | CNH | Dropdown | Nome do estado (ex: São Paulo) | OCR |
| CPF | CNH | Texto | `000.000.000-00` | OCR + máscara |
| Sexo | CNH | Dropdown | Masculino/Feminino | OCR |
| Estado Civil | FIXO | Dropdown | `Solteiro` | Automático |
| Dt. Nascimento | CNH | Data | `dd/mm/aaaa` | OCR |
| CNH | CNH | Texto | Só números (11 dígitos) | OCR |
| Vencimento CNH | CNH | Data | `dd/mm/aaaa` | OCR |
| Categoria | CNH | Dropdown | A, B, C, D, E, AB, AC, AD, AE | OCR |
| Nome do Pai | CNH | Texto | Filiação linha 1 | OCR — se vazio: `NÃO CONSTA` |
| Nome da Mãe | CNH | Texto | Filiação linha 2 | OCR |
| Endereço | Comprovante | Texto | Logradouro + número | OCR |
| Telefone | MANUAL | Texto | `(00)00000-0000` | Usuário digita uma vez |
| Celular | MANUAL | Texto | **Mesmo valor do Telefone (replicar automaticamente)** | Auto-replicar |
| Ativo | FIXO | Checkbox | `true` (marcado) | Automático |

---

### 6.2 Formulário VEÍCULO — Proprietário PF (Pessoa Física)

**Documentos necessários:** CRLV + CNH do proprietário + ANTT

**Campos OBRIGATÓRIOS:**

| Campo do sistema | Origem | Tipo | Validação/Formato | Preenchimento |
|---|---|---|---|---|
| Cliente | FIXO | Texto | `Transportadora Exemplo Ltda` | Automático |
| Placa | CRLV | Texto | `ABC1D23` (sem traço, maiúsculo) | OCR |
| Tipo de Contrato | MANUAL | Dropdown | Usuário seleciona | Manual |
| Estado | CRLV | Dropdown | Nome do estado | OCR |
| Cidade | CRLV | Dropdown | Município | OCR |
| Tipo | CRLV | Dropdown | TRUCK, CAVALO, etc. | OCR |
| Marca | CRLV | Dropdown | Ex: VOLVO, SCANIA | OCR |
| Modelo | CRLV | Dropdown | Ex: VOLVO/VM 260 6X2R | OCR |
| Ano | CRLV | Número | `aaaa` (ano fabricação) | OCR |
| Cor | CRLV | Dropdown | Cor predominante | OCR |
| Chassi | CRLV | Texto | 17 caracteres, maiúsculo | OCR |
| Renavam | CRLV | Texto | Só números | OCR |
| RNTRC | ANTT | Texto | **Número após "TAC" no documento ANTT** (documento separado do CRLV) | OCR |
| Licenciamento | CRLV | Data | `dd/mm/aaaa` | OCR |
| Proprietário | CRLV | Texto | Nome do proprietário | OCR |
| Tipo (PF/PJ) | DETECTADO | Dropdown | `Física` se CPF (11 díg) / `Jurídica` se CNPJ (14 díg) | Automático |
| CNPJ/CPF Proprietário | CRLV | Texto | `000.000.000-00` ou `00.000.000/0000-00` | OCR + máscara |
| Ativo | FIXO | Checkbox | `true` | Automático |

**Campos extras quando Proprietário é PF:**

| Campo do sistema | Origem | Validação/Formato |
|---|---|---|
| RG Proprietário | CNH do proprietário | Só números |
| Dt. Nasc. Proprietário | CNH do proprietário | `dd/mm/aaaa` |
| Local Nasc. Proprietário | CNH do proprietário | `CIDADE/UF` |
| Endereço Proprietário | CNH do proprietário (verso) ou comprovante | Endereço completo |
| Mãe Proprietário | CNH do proprietário | Filiação linha 2 |
| Pai Proprietário | CNH do proprietário | Filiação linha 1 |
| CNH Proprietário | CNH do proprietário | Nº Registro |
| Val. CNH Proprietário | CNH do proprietário | `dd/mm/aaaa` |
| Categ. CNH Proprietário | CNH do proprietário | A, B, C, D, E, AB, AC, AD, AE |

---

### 6.3 Formulário VEÍCULO — Proprietário PJ (Pessoa Jurídica)

**Documentos necessários:** CRLV + ANTT

**Campos OBRIGATÓRIOS:** mesmos do Veículo PF, **menos os 9 campos extras de PF**.

A detecção é automática: se o documento do proprietário tiver 14 dígitos (CNPJ), o sistema marca `Jurídica` e não exibe os campos extras.

---

### 6.4 Formulário CARRETA

**Documentos necessários:** CRLV da carreta + ANTT (se aplicável)

**Campos OBRIGATÓRIOS:**

| Campo do sistema | Origem | Validação/Formato |
|---|---|---|
| Cliente | FIXO | `Transportadora Exemplo Ltda` |
| Placa | CRLV | `ABC1D23` |
| Tipo Carreta | MANUAL | Usuário seleciona |
| Ano | CRLV | `aaaa` |
| Tipo de Contrato | MANUAL | Usuário seleciona |
| Estado | CRLV | Nome do estado |
| Cidade | CRLV | Município |
| Marca | CRLV | Dropdown |
| Modelo | CRLV | Dropdown |
| Cor | CRLV | Dropdown |
| Chassi | CRLV | 17 caracteres, maiúsculo |
| Renavam | CRLV | Só números |
| RNTRC | ANTT | Número após "TAC" |
| Licenciamento | CRLV | `dd/mm/aaaa` |
| Proprietário | CRLV | Nome |
| Tipo (PF/PJ) | DETECTADO | Automático |
| CNPJ/CPF Proprietário | CRLV | Com máscara |
| Ativo | FIXO | `true` |

---

## 7. Regras de validação e formatação

### Datas
- **Sempre converter para `dd/mm/aaaa`**, independente de como vem no documento
- Validar se é uma data plausível (não aceitar 00/00/0000)
- Alertar visualmente se Vencimento CNH ou Licenciamento estiver vencido ou vence em menos de 30 dias

### CPF
- Aplicar máscara `000.000.000-00`
- Validar dígito verificador
- 11 dígitos numéricos

### CNPJ
- Aplicar máscara `00.000.000/0000-00`
- Validar dígito verificador
- 14 dígitos numéricos

### Detecção PF/PJ
- 11 dígitos numéricos → CPF → marca `Física`
- 14 dígitos numéricos → CNPJ → marca `Jurídica`

### Placa
- Aceitar formato antigo `ABC1234` e Mercosul `ABC1D23`
- Sempre maiúsculo, sem traços, sem espaços

### Chassi
- Exatamente 17 caracteres
- Sempre maiúsculo
- Sem espaços
- Não pode conter as letras I, O, Q (regra de fabricação)

### CEP
- Formato `00000-000`

### Telefone/Celular
- Formato `(00)00000-0000` ou `(00)0000-0000`
- **Replicar automaticamente o mesmo número em Telefone e Celular** (o operador digita uma vez)

### RNTRC
- Número após "TAC" no documento ANTT
- Geralmente 8 dígitos numéricos
- Aceitar PDF, imagem (foto carteirinha) ou print do PDF

### Textos (Nome, Endereço, etc.)
- Manter exatamente como está no documento
- Não "corrigir" acentuação, não completar abreviações
- Maiúsculas conforme o documento

---

## 8. Comportamento em falha de OCR

**Regra principal definida pelo operador:** preencher o que conseguiu ler + destacar em amarelo os campos faltantes para ele completar manualmente.

### Cenário 1 — OCR leu tudo com confiança alta
- Preenche todos os campos automaticamente
- Mostra notificação verde: "Cadastro preenchido com sucesso"

### Cenário 2 — OCR leu parcialmente
- Preenche apenas os campos identificados com alta confiança
- **Destaca em amarelo** os campos não identificados ou com baixa confiança
- Mostra notificação amarela: "Campos não identificados: [lista]. Preencha manualmente."

### Cenário 3 — OCR falhou completamente
- Não preenche nada
- Mostra erro: "Não foi possível ler o documento. Anexe uma imagem com melhor qualidade."
- Sugere: documento bem iluminado, sem reflexos, alinhado, alta resolução

### Cenário 4 — Documento errado anexado
- Detecta se o documento condiz com o formulário (ex: CNH em formulário de veículo)
- Mostra aviso: "O documento anexado parece ser uma [tipo]. Confirme se está correto."

### Cenário 5 — Documento vencido
- Para CNH e CRLV: ainda preenche, mas alerta o usuário
- Notificação laranja: "Atenção: documento vencido em [data]"

---

## 9. Fluxo de uso (passo a passo do usuário)

1. Abro a página de cadastro na Risk Manager (motorista, veículo ou carreta)
2. Clico no ícone da extensão
3. A extensão detecta qual formulário estou
4. Anexo os documentos necessários (CNH, CRLV, ANTT, comprovante)
5. Clico em "Extrair e preencher"
6. Aguardo 3-8 segundos enquanto o OCR processa
7. Os campos são preenchidos automaticamente
8. Campos faltantes ficam destacados em amarelo
9. Eu preencho manualmente: Tipo Motorista / Tipo de Contrato / Celular
10. Reviso tudo
11. Clico em "Enviar" no próprio formulário da Sistema
12. Extensão limpa os dados da memória automaticamente

---

## 10. Estrutura de pastas sugerida

```
ocr-form-bot/
├── extension/                  # Código da extensão Chrome
│   ├── manifest.json
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.css
│   │   └── popup.js
│   ├── content/
│   │   ├── content.js          # Script injetado nas páginas da Sistema
│   │   └── content.css
│   ├── background/
│   │   └── service-worker.js
│   ├── lib/
│   │   ├── validators.js       # Validação CPF, CNPJ, datas, etc.
│   │   ├── formatters.js       # Máscaras de CPF, CNPJ, telefone, etc.
│   │   ├── field-mapper.js     # Mapeamento campo a campo
│   │   └── form-detector.js    # Detecta qual formulário está ativo
│   └── icons/
│       ├── icon-16.png
│       ├── icon-48.png
│       └── icon-128.png
│
├── worker/                     # Cloudflare Worker
│   ├── src/
│   │   ├── index.js            # Entry point
│   │   ├── gemini-client.js    # Chamadas à API Gemini
│   │   ├── prompts.js          # Prompts de extração por tipo de documento
│   │   └── rate-limiter.js
│   ├── wrangler.toml
│   └── package.json
│
├── docs/
│   ├── INSTALL.md              # Como instalar a extensão localmente
│   ├── DEPLOY.md               # Como fazer deploy do Worker no Cloudflare
│   └── PROMPTS.md              # Documentação dos prompts de extração
│
├── ESPECIFICACAO.md        # Este arquivo
└── README.md
```

---

## 11. Prompts de extração (para cada tipo de documento)

### Prompt CNH

```
Você é um extrator de dados de CNH (Carteira Nacional de Habilitação) brasileira.

Analise a imagem e retorne APENAS um JSON válido com a seguinte estrutura:

{
  "tipo_documento": "CNH",
  "nome": "string",
  "rg": "string (só números)",
  "orgao_expedidor": "string (ex: SSP)",
  "estado_rg": "string (nome completo do estado, ex: São Paulo)",
  "cpf": "string (formato 000.000.000-00)",
  "sexo": "Masculino" | "Feminino",
  "dt_nascimento": "string (dd/mm/aaaa)",
  "cnh_numero": "string (só números, 11 dígitos)",
  "vencimento_cnh": "string (dd/mm/aaaa)",
  "categoria": "string (A, B, C, D, E, AB, AC, AD, AE)",
  "nome_pai": "string (se não constar, retorne 'NÃO CONSTA')",
  "nome_mae": "string",
  "endereco": "string (se visível no verso, senão null)",
  "confianca": {
    "nome": "alta" | "media" | "baixa",
    "cpf": "alta" | "media" | "baixa",
    ...para cada campo
  }
}

REGRAS CRÍTICAS:
- Mantenha o texto EXATAMENTE como está no documento (maiúsculas, acentos)
- NÃO invente nada. Se não conseguir ler um campo, retorne null
- Datas SEMPRE em dd/mm/aaaa
- Para campos não legíveis, marque confiança como "baixa"
- Se a imagem não for uma CNH, retorne {"erro": "Documento não é CNH"}
```

### Prompt CRLV

```
Você é um extrator de dados de CRLV (Certificado de Registro e Licenciamento de Veículo) brasileiro.

Analise a imagem e retorne APENAS um JSON válido:

{
  "tipo_documento": "CRLV",
  "placa": "string (formato ABC1D23, sem traço, maiúsculo)",
  "renavam": "string (só números)",
  "chassi": "string (17 caracteres maiúsculos)",
  "marca": "string",
  "modelo": "string",
  "ano_fabricacao": "string (aaaa)",
  "ano_modelo": "string (aaaa)",
  "cor": "string",
  "categoria": "string",
  "especie": "string",
  "tipo_veiculo": "string (TRUCK, CAVALO, CARRETA, etc.)",
  "capacidade": "string",
  "eixos": "número",
  "licenciamento": "string (dd/mm/aaaa)",
  "estado": "string (nome do estado)",
  "cidade": "string (município)",
  "proprietario_nome": "string",
  "proprietario_documento": "string (CPF ou CNPJ com máscara)",
  "proprietario_tipo": "Física" | "Jurídica",
  "confianca": { ...por campo }
}

REGRAS CRÍTICAS:
- Chassi sempre maiúsculo, exatamente 17 caracteres
- Placa sem traço, sempre maiúscula
- Datas em dd/mm/aaaa
- Detectar PF/PJ pelo tamanho do documento (11 = CPF / 14 = CNPJ)
- Se não for CRLV, retornar {"erro": "Documento não é CRLV"}
```

### Prompt ANTT (RNTRC)

```
Você é um extrator do número RNTRC de documentos da ANTT brasileira.

O documento pode ser:
- Carteirinha plastificada com "TAC" seguido de número
- PDF do certificado ANTT
- Print do sistema da ANTT

Retorne APENAS:

{
  "tipo_documento": "ANTT",
  "rntrc": "string (número após TAC, geralmente 8 dígitos)",
  "nome_transportador": "string (se visível)",
  "cpf_cnpj": "string (se visível)",
  "confianca": "alta" | "media" | "baixa"
}

Se não for documento da ANTT: {"erro": "Documento não é ANTT"}
```

### Prompt Comprovante de Endereço

```
Você é um extrator de endereços de comprovantes brasileiros (conta de luz, água, internet, etc.).

Retorne APENAS:

{
  "tipo_documento": "Comprovante de endereço",
  "endereco_completo": "string",
  "logradouro": "string",
  "numero": "string",
  "complemento": "string (se houver)",
  "bairro": "string",
  "cep": "string (formato 00000-000)",
  "cidade": "string",
  "estado": "string (sigla UF)",
  "confianca": { ... }
}
```

---

## 12. Configuração do Cloudflare Worker

### Variáveis de ambiente (secrets):
- `GEMINI_API_KEY` — chave da API do Google AI Studio (já tenho, vou passar quando precisar)

### Comando para configurar:
```bash
cd worker
wrangler secret put GEMINI_API_KEY
```

### Endpoint que o Worker deve expor:

`POST /extract`

**Body (JSON):**
```json
{
  "tipo_documento": "CNH" | "CRLV" | "ANTT" | "COMPROVANTE",
  "imagem_base64": "string (imagem em base64)",
  "mime_type": "image/jpeg" | "image/png" | "application/pdf"
}
```

**Resposta:**
```json
{
  "sucesso": true,
  "dados": { ... estrutura conforme o tipo ... },
  "tempo_ms": 2400
}
```

**Em caso de erro:**
```json
{
  "sucesso": false,
  "erro": "mensagem clara em português"
}
```

### Worker deve:
- Validar `Origin` header (aceitar apenas a origem da extensão)
- Aplicar rate limit (100 req/h por IP)
- Limitar tamanho do payload a 10MB
- Logar apenas metadados (não logar dados pessoais)

---

## 13. Plano de implementação em fases

### **Fase 1 — MVP (FAZER PRIMEIRO E PARAR PARA EU TESTAR)**

Objetivo: conseguir cadastrar **um motorista completo** usando CNH + comprovante de endereço, com a extensão lendo via Gemini e preenchendo o formulário.

Entregáveis:
- [ ] Setup do Cloudflare Worker funcionando localmente (`wrangler dev`)
- [ ] Worker chamando a API do Gemini e retornando JSON estruturado
- [ ] Prompt da CNH funcionando e devolvendo dados corretos
- [ ] Prompt do Comprovante de Endereço funcionando
- [ ] Manifest V3 da extensão configurado com permissões mínimas
- [ ] Popup básico da extensão com:
  - Upload de CNH
  - Upload de comprovante de endereço
  - Botão "Extrair e preencher"
- [ ] Detecção de qual formulário está ativo (apenas Motorista nesta fase)
- [ ] Content script preenchendo os campos do formulário Motorista
- [ ] Validações e máscaras (CPF, datas dd/mm/aaaa)
- [ ] Highlight amarelo em campos não identificados
- [ ] Campos fixos preenchidos automaticamente (Cliente, Senha 0, Estado Civil Solteiro, Ativo)
- [ ] Telefone = Celular replicando automaticamente
- [ ] Documentação em `docs/INSTALL.md` (como instalar a extensão localmente)
- [ ] Documentação em `docs/DEPLOY.md` (como fazer deploy do Worker)

**Critério de aceitação da Fase 1:**
- Eu consigo abrir o formulário de Motorista da Sistema, clicar na extensão, anexar uma CNH + comprovante, e os campos são preenchidos corretamente.

### **Fase 2 — Cobertura completa (só depois da Fase 1 aprovada)**
- Extração de CRLV
- Extração de ANTT (imagem e PDF)
- Preenchimento dos 3 formulários de veículo (PF, PJ, Carreta)
- Detecção automática PF/PJ pelo documento

### **Fase 3 — Robustez e UX**
- Tratamento de erros e mensagens claras
- Alerta de documentos vencidos
- Validação de chassi (17 caracteres, sem I/O/Q)
- Modo dev com logs detalhados (apenas em desenvolvimento)
- Rate limiting do Worker em produção

### **Fase 4 — Melhorias futuras (opcional)**
- Suporte a múltiplos clientes (não só Transportadora Exemplo)
- Suporte a outras gerenciadoras de risco
- Publicação na Chrome Web Store

---

## 14. Dados de exemplo (já anonimizados, para teste)

**Motorista exemplo (dados fictícios):**
- Nome: JOÃO DA SILVA EXEMPLO
- CPF: 123.456.789-09
- CNH: 00000000000
- Categoria: E
- Vencimento CNH: 01/01/2030

**Veículo PF exemplo (dados fictícios):**
- Placa: ABC1D23
- Marca/Modelo: MARCA/MODELO EXEMPLO
- Ano: 2010
- Cor: BRANCA
- Chassi: 00000000000000000
- Renavam: 00000000000
- Proprietário: MARIA EXEMPLO SANTOS (CPF 987.654.321-00)

**Veículo PJ exemplo (dados fictícios):**
- Placa: ABC4E56
- Marca/Modelo: MARCA/MODELO EXEMPLO
- Proprietário: EMPRESA EXEMPLO LTDA (CNPJ 12.345.678/0001-90)

**RNTRC exemplo:** 00000000

---

## 15. Ambiente de desenvolvimento

- ✅ Windows 11 com PowerShell
- ✅ Node.js v24.14.0 instalado
- ✅ Wrangler instalado e logado (`wrangler login`)
- ✅ Conta Cloudflare ativa
- ✅ API Key do Gemini configurada via `wrangler secret put`
- ✅ Editor aberto na pasta do projeto
- ⏳ Chrome para testar a extensão em modo desenvolvedor

---

## 16. Roteiro de implementação

A implementação seguiu fases incrementais: começando pelo MVP (Fase 1, seção 13) e
evoluindo conforme validação, com foco em código simples, comentado e de fácil manutenção.

// Prompts de extração para cada tipo de documento
// Cada prompt instrui o Gemini a retornar JSON estruturado

const PROMPT_CNH = `Você é um extrator de dados de CNH (Carteira Nacional de Habilitação) brasileira.

Analise a imagem e retorne APENAS um JSON válido com a seguinte estrutura:

{
  "tipo_documento": "CNH",
  "nome": "string",
  "rg": "string (só números)",
  "orgao_expedidor": "string (ex: SSP)",
  "estado_rg": "string (sigla UF, ex: SP)",
  "cpf": "string (só números, 11 dígitos)",
  "sexo": "M" ou "F",
  "dt_nascimento": "string (dd/mm/aaaa)",
  "cnh_numero": "string (só números, 11 dígitos)",
  "vencimento_cnh": "string (dd/mm/aaaa)",
  "categoria": "string (A, B, C, D, E, AB, AC, AD, AE)",
  "nome_pai": "string (se não constar, retorne NÃO CONSTA)",
  "nome_mae": "string",
  "endereco": "string (se visível no verso, senão null)",
  "confianca": {
    "nome": "alta" | "media" | "baixa",
    "rg": "alta" | "media" | "baixa",
    "orgao_expedidor": "alta" | "media" | "baixa",
    "estado_rg": "alta" | "media" | "baixa",
    "cpf": "alta" | "media" | "baixa",
    "sexo": "alta" | "media" | "baixa",
    "dt_nascimento": "alta" | "media" | "baixa",
    "cnh_numero": "alta" | "media" | "baixa",
    "vencimento_cnh": "alta" | "media" | "baixa",
    "categoria": "alta" | "media" | "baixa",
    "nome_pai": "alta" | "media" | "baixa",
    "nome_mae": "alta" | "media" | "baixa",
    "endereco": "alta" | "media" | "baixa"
  }
}

REGRAS CRÍTICAS:
- Mantenha o texto EXATAMENTE como está no documento (maiúsculas, acentos)
- NÃO invente nada. Se não conseguir ler um campo, retorne null
- Datas SEMPRE em dd/mm/aaaa
- CPF: retorne APENAS os 11 dígitos numéricos, sem pontos ou traço
- RG: retorne APENAS números
- estado_rg: retorne a SIGLA do estado (SP, RJ, MG, etc.), não o nome completo
- sexo: retorne "M" para Masculino ou "F" para Feminino
- Para campos não legíveis, marque confiança como "baixa"
- Se a imagem não for uma CNH, retorne {"erro": "Documento não é CNH"}
- Retorne APENAS o JSON, sem markdown, sem texto extra`;

const PROMPT_COMPROVANTE = `Você é um extrator de endereços de comprovantes de endereço brasileiros (conta de luz, água, internet, telefone, etc.).

Analise a imagem e retorne APENAS um JSON válido:

{
  "tipo_documento": "COMPROVANTE",
  "endereco_completo": "string (logradouro + número + complemento)",
  "logradouro": "string",
  "numero": "string",
  "complemento": "string (se houver, senão null)",
  "bairro": "string",
  "cep": "string (só números, 8 dígitos)",
  "cidade": "string",
  "estado": "string (sigla UF, ex: SP)",
  "confianca": {
    "endereco_completo": "alta" | "media" | "baixa",
    "logradouro": "alta" | "media" | "baixa",
    "numero": "alta" | "media" | "baixa",
    "complemento": "alta" | "media" | "baixa",
    "bairro": "alta" | "media" | "baixa",
    "cep": "alta" | "media" | "baixa",
    "cidade": "alta" | "media" | "baixa",
    "estado": "alta" | "media" | "baixa"
  }
}

REGRAS CRÍTICAS:
- Mantenha o texto EXATAMENTE como está no documento
- NÃO invente dados. Se não conseguir ler, retorne null
- CEP: retorne APENAS os 8 dígitos numéricos, sem traço
- estado: retorne a SIGLA (SP, RJ, etc.)
- Se não for um comprovante de endereço, retorne {"erro": "Documento não é comprovante de endereço"}
- Retorne APENAS o JSON, sem markdown, sem texto extra`;

const PROMPT_CRLV = `Você é um extrator de dados de CRLV (Certificado de Registro e Licenciamento de Veículo) brasileiro.

Analise a imagem e retorne APENAS um JSON válido:

{
  "tipo_documento": "CRLV",
  "placa": "string (formato ABC1D23 ou ABC1234, sem traço, maiúsculo)",
  "renavam": "string (só números)",
  "chassi": "string (17 caracteres maiúsculos)",
  "marca_modelo": "string (ex: VOLVO/VM 260 6X2R)",
  "ano_fabricacao": "string (aaaa)",
  "ano_modelo": "string (aaaa)",
  "cor": "string (maiúsculo, ex: BRANCA, PRETA, PRATA)",
  "categoria": "string",
  "especie": "string",
  "tipo_veiculo": "string (ex: CAMINHAO TRATOR, REBOQUE, SEMI-REBOQUE, CAMINHONETE)",
  "capacidade": "string (tonelagem ou passageiros)",
  "eixos": "número ou null",
  "licenciamento": "string (dd/mm/aaaa)",
  "estado": "string (sigla UF, ex: SP)",
  "cidade": "string (município)",
  "proprietario_nome": "string",
  "proprietario_documento": "string (só números, CPF 11 dígitos ou CNPJ 14 dígitos)",
  "confianca": {
    "placa": "alta" | "media" | "baixa",
    "renavam": "alta" | "media" | "baixa",
    "chassi": "alta" | "media" | "baixa",
    "marca_modelo": "alta" | "media" | "baixa",
    "ano_fabricacao": "alta" | "media" | "baixa",
    "ano_modelo": "alta" | "media" | "baixa",
    "cor": "alta" | "media" | "baixa",
    "tipo_veiculo": "alta" | "media" | "baixa",
    "licenciamento": "alta" | "media" | "baixa",
    "proprietario_nome": "alta" | "media" | "baixa",
    "proprietario_documento": "alta" | "media" | "baixa"
  }
}

REGRAS CRÍTICAS:
- Chassi: SEMPRE maiúsculo, exatamente 17 caracteres, sem espaços
- Placa: SEMPRE maiúscula, sem traços, sem espaços (formatos: ABC1234 ou ABC1D23)
- Datas SEMPRE em dd/mm/aaaa
- proprietario_documento: retorne APENAS dígitos (11 para CPF, 14 para CNPJ)
- Mantenha textos EXATAMENTE como estão no documento (maiúsculas, acentos)
- NÃO invente dados. Se não conseguir ler um campo, retorne null
- marca_modelo: incluir marca/modelo completo como aparece (ex: "VOLVO/VM 260 6X2R")
- cor: retorne maiúscula (BRANCA, PRETA, VERMELHA, PRATA, AZUL, etc.)
- Se a imagem não for um CRLV, retorne {"erro": "Documento não é CRLV"}
- Retorne APENAS o JSON, sem markdown, sem texto extra`;

const PROMPT_ANTT = `Você é um extrator do número RNTRC de documentos da ANTT brasileira.

O documento pode ser:
- Carteirinha plastificada com "TAC" seguido de número
- PDF do certificado ANTT
- Print do sistema da ANTT

Analise a imagem e retorne APENAS um JSON válido:

{
  "tipo_documento": "ANTT",
  "rntrc": "string (número após TAC, geralmente 8 dígitos, só números)",
  "nome_transportador": "string (se visível, senão null)",
  "cpf_cnpj": "string (só números, se visível, senão null)",
  "confianca": "alta" | "media" | "baixa"
}

REGRAS CRÍTICAS:
- rntrc: retorne APENAS os dígitos numéricos (geralmente 8 dígitos)
- O número RNTRC normalmente aparece após "TAC" ou "RNTRC"
- NÃO invente dados. Se não conseguir identificar o número, retorne null
- cpf_cnpj: se visível, retorne APENAS dígitos
- Se não for documento da ANTT, retorne {"erro": "Documento não é ANTT"}
- Retorne APENAS o JSON, sem markdown, sem texto extra`;

// Mapa de prompts por tipo de documento
const PROMPTS = {
  CNH: PROMPT_CNH,
  COMPROVANTE: PROMPT_COMPROVANTE,
  CRLV: PROMPT_CRLV,
  ANTT: PROMPT_ANTT
};

export { PROMPTS };

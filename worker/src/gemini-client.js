// Cliente para a API do Google Gemini (visão computacional)
// Envia imagem em base64 e recebe JSON estruturado

// Modelos em ordem de preferência. Se o principal estiver sobrecarregado (503) ou
// sem cota (429), caímos para o próximo. O flash-lite tem cota gratuita SEPARADA,
// então funciona como segundo "balde" quando o flash atinge o limite do free tier.
const MODELOS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];

// Status HTTP do Gemini que valem nova tentativa (instabilidade/sobrecarga temporária).
const STATUS_RETRY = new Set([429, 500, 502, 503, 504]);

// Esperas (ms) ANTES de cada re-tentativa do mesmo modelo. 2 esperas = 3 tentativas por modelo.
const ESPERAS_MS = [1000, 2500];

/**
 * Faz o parse do JSON retornado pelo Gemini, limpando markdown se vier com ```json ... ```
 */
function parsearJson(texto) {
  try {
    return JSON.parse(texto);
  } catch (e) {
    const limpo = texto.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
    return JSON.parse(limpo);
  }
}

/**
 * Envia uma imagem para o Gemini e retorna os dados extraídos.
 * Tenta múltiplas vezes e troca de modelo em caso de sobrecarga temporária do Google.
 * @param {string} apiKey - Chave da API do Gemini
 * @param {string} imagemBase64 - Imagem codificada em base64
 * @param {string} mimeType - Tipo MIME (image/jpeg, image/png, image/webp, application/pdf)
 * @param {string} prompt - Prompt de extração específico para o tipo de documento
 * @returns {object} Dados extraídos em JSON
 */
async function extrairDados(apiKey, imagemBase64, mimeType, prompt) {
  const corpo = {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: mimeType,
              data: imagemBase64
            }
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json'
    }
  };

  let ultimoErro = '';
  let foiCota = false; // último erro foi limite de cota (429)?

  for (const modelo of MODELOS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`;

    for (let tentativa = 0; tentativa <= ESPERAS_MS.length; tentativa++) {
      let resposta = null;
      try {
        resposta = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(corpo)
        });
      } catch (e) {
        // Falha de rede — vale re-tentar
        ultimoErro = `Falha de rede ao chamar o Gemini: ${e.message}`;
      }

      // Sucesso HTTP — tenta extrair o texto da resposta
      if (resposta && resposta.ok) {
        const resultado = await resposta.json();
        const texto = resultado?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (texto) {
          return parsearJson(texto);
        }
        // 200 sem texto (raro): trata como falha temporária e re-tenta
        ultimoErro = 'Resposta vazia do Gemini';
      } else if (resposta) {
        const status = resposta.status;
        ultimoErro = `Erro na API Gemini (${status}): ${await resposta.text()}`;
        foiCota = status === 429;

        // Erro de documento ilegível / credencial: não adianta repetir nem trocar de modelo
        if (status === 400 || status === 401 || status === 403) {
          throw new Error(ultimoErro);
        }
        // Status não-retentável (ex: 404 modelo indisponível): pula direto pro próximo modelo
        if (!STATUS_RETRY.has(status)) {
          break;
        }
      }

      // Espera crescente (com jitter) antes da próxima tentativa deste modelo
      if (tentativa < ESPERAS_MS.length) {
        const jitter = Math.floor(Math.random() * 300);
        await new Promise((r) => setTimeout(r, ESPERAS_MS[tentativa] + jitter));
      }
    }
    // Esgotou as tentativas deste modelo → tenta o próximo da lista (fallback)
  }

  // Mensagem amigável quando o que esgotou foi a cota gratuita (429)
  if (foiCota) {
    throw new Error('Limite gratuito do Gemini atingido. Aguarde cerca de 20 segundos e tente novamente.');
  }
  throw new Error(ultimoErro || 'Erro na API Gemini após múltiplas tentativas');
}

export { extrairDados };

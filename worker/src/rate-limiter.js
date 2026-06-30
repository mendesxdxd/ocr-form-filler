// Rate limiter simples em memória para o Cloudflare Worker
// Limite: 100 requisições por hora por IP
// Nota: como Workers podem ter múltiplas instâncias, este limite é por instância.
// Para produção robusta, usar Cloudflare KV ou Durable Objects.

const LIMITE_POR_HORA = 100;
const JANELA_MS = 60 * 60 * 1000; // 1 hora em milissegundos

// Armazena contadores por IP: { ip: { contagem, inicioJanela } }
const contadores = new Map();

/**
 * Verifica se o IP excedeu o limite de requisições
 * @param {string} ip - Endereço IP do cliente
 * @returns {object} { permitido: boolean, restante: number }
 */
function verificarLimite(ip) {
  const agora = Date.now();
  const registro = contadores.get(ip);

  // Primeiro acesso ou janela expirou
  if (!registro || (agora - registro.inicioJanela) > JANELA_MS) {
    contadores.set(ip, { contagem: 1, inicioJanela: agora });
    return { permitido: true, restante: LIMITE_POR_HORA - 1 };
  }

  // Incrementar contagem
  registro.contagem++;

  if (registro.contagem > LIMITE_POR_HORA) {
    return { permitido: false, restante: 0 };
  }

  return { permitido: true, restante: LIMITE_POR_HORA - registro.contagem };
}

/**
 * Limpa registros antigos para evitar memory leak
 */
function limparRegistrosAntigos() {
  const agora = Date.now();
  for (const [ip, registro] of contadores) {
    if ((agora - registro.inicioJanela) > JANELA_MS) {
      contadores.delete(ip);
    }
  }
}

export { verificarLimite, limparRegistrosAntigos };

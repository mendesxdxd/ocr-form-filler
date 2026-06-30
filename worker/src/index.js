// Entry point do Cloudflare Worker
// Endpoint POST /extract — recebe documento em base64 e retorna dados extraídos via Gemini

import { PROMPTS } from './prompts.js';
import { extrairDados } from './gemini-client.js';
import { verificarLimite, limparRegistrosAntigos } from './rate-limiter.js';

// Tamanho máximo do payload: 10MB
const TAMANHO_MAXIMO = 10 * 1024 * 1024;

// Tipos de documento aceitos
const TIPOS_VALIDOS = ['CNH', 'COMPROVANTE', 'CRLV', 'ANTT'];

// Tipos MIME aceitos
const MIME_TYPES_VALIDOS = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

// Origens permitidas: extensões Firefox/Chrome e localhost (dev)
function origemPermitida(origin) {
  if (!origin) return false;
  // Aceitar extensões Chrome e Firefox
  if (origin.startsWith('chrome-extension://')) return true;
  if (origin.startsWith('moz-extension://')) return true;
  // Aceitar localhost para desenvolvimento
  if (origin.includes('localhost') || origin.includes('127.0.0.1')) return true;
  return false;
}

/**
 * Retorna headers CORS para a resposta
 */
function headersCors(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  };
}

/**
 * Resposta JSON padronizada
 */
function respostaJson(dados, status = 200, origin = '*') {
  return new Response(JSON.stringify(dados), {
    status,
    headers: headersCors(origin)
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    // Preflight CORS
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: headersCors(origin) });
    }

    // Apenas POST aceito
    if (request.method !== 'POST') {
      return respostaJson({ sucesso: false, erro: 'Método não permitido. Use POST.' }, 405, origin);
    }

    // Verificar URL — aceitar /extract ou /
    const url = new URL(request.url);
    if (url.pathname !== '/extract' && url.pathname !== '/') {
      return respostaJson({ sucesso: false, erro: 'Endpoint não encontrado. Use POST /extract.' }, 404, origin);
    }

    // Verificar origem
    if (origin && !origemPermitida(origin)) {
      return respostaJson({ sucesso: false, erro: 'Origem não autorizada.' }, 403, origin);
    }

    // Rate limiting por IP
    const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown';
    const limite = verificarLimite(ip);
    if (!limite.permitido) {
      return respostaJson(
        { sucesso: false, erro: 'Limite de requisições excedido. Tente novamente em 1 hora.' },
        429,
        origin
      );
    }

    // Limpar registros antigos periodicamente
    limparRegistrosAntigos();

    // Verificar tamanho do payload
    const contentLength = parseInt(request.headers.get('Content-Length') || '0');
    if (contentLength > TAMANHO_MAXIMO) {
      return respostaJson(
        { sucesso: false, erro: 'Payload muito grande. Limite: 10MB.' },
        413,
        origin
      );
    }

    // Parsear body
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return respostaJson({ sucesso: false, erro: 'JSON inválido no corpo da requisição.' }, 400, origin);
    }

    // Validar campos obrigatórios
    const { tipo_documento, imagem_base64, mime_type } = body;

    if (!tipo_documento || !imagem_base64 || !mime_type) {
      return respostaJson(
        { sucesso: false, erro: 'Campos obrigatórios: tipo_documento, imagem_base64, mime_type.' },
        400,
        origin
      );
    }

    // Validar tipo de documento
    if (!TIPOS_VALIDOS.includes(tipo_documento)) {
      return respostaJson(
        { sucesso: false, erro: `Tipo de documento inválido. Aceitos: ${TIPOS_VALIDOS.join(', ')}` },
        400,
        origin
      );
    }

    // Validar MIME type
    if (!MIME_TYPES_VALIDOS.includes(mime_type)) {
      return respostaJson(
        { sucesso: false, erro: `Tipo MIME inválido. Aceitos: ${MIME_TYPES_VALIDOS.join(', ')}` },
        400,
        origin
      );
    }

    // Validar que imagem_base64 é string e tem formato válido
    if (typeof imagem_base64 !== 'string' || imagem_base64.length < 100) {
      return respostaJson(
        { sucesso: false, erro: 'imagem_base64 inválida ou muito pequena.' },
        400,
        origin
      );
    }

    // Verificar se contém apenas caracteres base64 válidos
    if (!/^[A-Za-z0-9+/=]+$/.test(imagem_base64)) {
      return respostaJson(
        { sucesso: false, erro: 'imagem_base64 contém caracteres inválidos.' },
        400,
        origin
      );
    }

    // Verificar se a API Key está configurada
    if (!env.GEMINI_API_KEY) {
      return respostaJson(
        { sucesso: false, erro: 'API Key do Gemini não configurada no Worker.' },
        500,
        origin
      );
    }

    // Buscar o prompt correto
    const prompt = PROMPTS[tipo_documento];
    if (!prompt) {
      return respostaJson(
        { sucesso: false, erro: `Prompt não encontrado para tipo: ${tipo_documento}` },
        500,
        origin
      );
    }

    // Chamar a API do Gemini
    const inicioMs = Date.now();
    try {
      const dados = await extrairDados(env.GEMINI_API_KEY, imagem_base64, mime_type, prompt);
      const tempoMs = Date.now() - inicioMs;

      // Verificar se o Gemini retornou erro (documento errado)
      if (dados.erro) {
        return respostaJson({ sucesso: false, erro: dados.erro, tempo_ms: tempoMs }, 200, origin);
      }

      return respostaJson({ sucesso: true, dados, tempo_ms: tempoMs }, 200, origin);
    } catch (erro) {
      const tempoMs = Date.now() - inicioMs;
      // Não logar dados pessoais — apenas o tipo de erro
      console.error(`Erro ao processar ${tipo_documento}: ${erro.message}`);
      return respostaJson(
        { sucesso: false, erro: `Erro ao processar documento: ${erro.message}`, tempo_ms: tempoMs },
        500,
        origin
      );
    }
  }
};

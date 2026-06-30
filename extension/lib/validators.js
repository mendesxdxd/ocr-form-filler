// Funções de validação para CPF, CNPJ, datas, chassi, etc.
// Usado pelo content script para validar dados extraídos pelo OCR

/**
 * Valida CPF (11 dígitos + dígito verificador)
 * @param {string} cpf - CPF somente números
 * @returns {boolean}
 */
function validarCPF(cpf) {
  // Remover caracteres não numéricos
  cpf = cpf.replace(/\D/g, '');

  if (cpf.length !== 11) return false;

  // Rejeitar CPFs com todos os dígitos iguais (ex: 111.111.111-11)
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  // Calcular primeiro dígito verificador
  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpf[i]) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== parseInt(cpf[9])) return false;

  // Calcular segundo dígito verificador
  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpf[i]) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== parseInt(cpf[10])) return false;

  return true;
}

/**
 * Valida CNPJ (14 dígitos + dígito verificador)
 * @param {string} cnpj - CNPJ somente números
 * @returns {boolean}
 */
function validarCNPJ(cnpj) {
  cnpj = cnpj.replace(/\D/g, '');

  if (cnpj.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(cnpj)) return false;

  const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  let soma = 0;
  for (let i = 0; i < 12; i++) soma += parseInt(cnpj[i]) * pesos1[i];
  let resto = soma % 11;
  if (resto < 2) resto = 0; else resto = 11 - resto;
  if (resto !== parseInt(cnpj[12])) return false;

  soma = 0;
  for (let i = 0; i < 13; i++) soma += parseInt(cnpj[i]) * pesos2[i];
  resto = soma % 11;
  if (resto < 2) resto = 0; else resto = 11 - resto;
  if (resto !== parseInt(cnpj[13])) return false;

  return true;
}

/**
 * Valida data no formato dd/mm/aaaa
 * @param {string} data - Data em dd/mm/aaaa
 * @returns {boolean}
 */
function validarData(data) {
  if (!data) return false;
  const partes = data.split('/');
  if (partes.length !== 3) return false;

  const dia = parseInt(partes[0]);
  const mes = parseInt(partes[1]);
  const ano = parseInt(partes[2]);

  if (isNaN(dia) || isNaN(mes) || isNaN(ano)) return false;
  if (ano < 1900 || ano > 2100) return false;
  if (mes < 1 || mes > 12) return false;
  if (dia < 1 || dia > 31) return false;

  // Verificar data válida
  const dateObj = new Date(ano, mes - 1, dia);
  return dateObj.getFullYear() === ano &&
         dateObj.getMonth() === mes - 1 &&
         dateObj.getDate() === dia;
}

/**
 * Verifica se documento está vencido ou vence em menos de 30 dias
 * @param {string} dataVencimento - Data em dd/mm/aaaa
 * @returns {object} { vencido: boolean, alertaProximo: boolean, diasRestantes: number }
 */
function verificarVencimento(dataVencimento) {
  if (!dataVencimento || !validarData(dataVencimento)) {
    return { vencido: false, alertaProximo: false, diasRestantes: null };
  }

  const partes = dataVencimento.split('/');
  const dataVenc = new Date(parseInt(partes[2]), parseInt(partes[1]) - 1, parseInt(partes[0]));
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const diffMs = dataVenc.getTime() - hoje.getTime();
  const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  return {
    vencido: diasRestantes < 0,
    alertaProximo: diasRestantes >= 0 && diasRestantes <= 30,
    diasRestantes
  };
}


// Funções de formatação — máscaras para CPF, CNPJ, CEP, telefone, datas

/**
 * Aplica máscara de CPF: 000.000.000-00
 * @param {string} cpf - CPF somente números
 * @returns {string}
 */
function formatarCPF(cpf) {
  cpf = cpf.replace(/\D/g, '');
  if (cpf.length !== 11) return cpf;
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

/**
 * Aplica máscara de CNPJ: 00.000.000/0000-00
 * @param {string} cnpj - CNPJ somente números
 * @returns {string}
 */
function formatarCNPJ(cnpj) {
  cnpj = cnpj.replace(/\D/g, '');
  if (cnpj.length !== 14) return cnpj;
  return cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
}

/**
 * Aplica máscara de CEP: 00000-000
 * @param {string} cep - CEP somente números
 * @returns {string}
 */
function formatarCEP(cep) {
  cep = cep.replace(/\D/g, '');
  if (cep.length !== 8) return cep;
  return cep.replace(/(\d{5})(\d{3})/, '$1-$2');
}

/**
 * Converte data de dd/mm/aaaa para yyyy-mm-dd (formato do input type="date")
 * @param {string} data - Data em dd/mm/aaaa
 * @returns {string} Data em yyyy-mm-dd
 */
function dataBrParaIso(data) {
  if (!data) return '';
  const partes = data.split('/');
  if (partes.length !== 3) return '';
  const dia = partes[0].padStart(2, '0');
  const mes = partes[1].padStart(2, '0');
  const ano = partes[2];
  return `${ano}-${mes}-${dia}`;
}


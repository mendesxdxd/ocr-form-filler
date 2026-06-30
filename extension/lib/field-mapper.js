// Mapeamento entre os dados extraídos pelo OCR e os campos do formulário Risk Manager
// Suporta: Motorista, Veículo e Carreta

// Mapa de estados: sigla -> nome (para busca AJAX no select2 de estado_id)
const ESTADOS_BR = {
  'AC': 'Acre', 'AL': 'Alagoas', 'AP': 'Amapá', 'AM': 'Amazonas',
  'BA': 'Bahia', 'CE': 'Ceará', 'DF': 'Distrito Federal', 'ES': 'Espírito Santo',
  'GO': 'Goiás', 'MA': 'Maranhão', 'MT': 'Mato Grosso', 'MS': 'Mato Grosso do Sul',
  'MG': 'Minas Gerais', 'PA': 'Pará', 'PB': 'Paraiba', 'PR': 'Paraná',
  'PE': 'Pernambuco', 'PI': 'Piauí', 'RJ': 'Rio de Janeiro', 'RN': 'Rio Grande do Norte',
  'RS': 'Rio Grande do Sul', 'RO': 'Rondônia', 'RR': 'Roraima', 'SC': 'Santa Catarina',
  'SP': 'São Paulo', 'SE': 'Sergipe', 'TO': 'Tocantins'
};

/**
 * Preenche um campo de texto simples (input)
 * @param {string} seletor - ID do campo
 * @param {string} valor - Valor a preencher
 * @returns {boolean} true se preencheu
 */
function preencherTexto(seletor, valor) {
  const campo = document.getElementById(seletor);
  if (!campo || valor === null || valor === undefined) return false;

  campo.value = valor;
  // Disparar evento de mudança para que o sistema detecte
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  campo.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

/**
 * Preenche um select2 simples (não AJAX)
 * Seta o value e dispara trigger('change') via jQuery
 * @param {string} seletor - ID do select
 * @param {string} valor - Value da option
 * @returns {boolean} true se preencheu
 */
function preencherSelect2(seletor, valor) {
  const campo = document.getElementById(seletor);
  if (!campo || valor === null || valor === undefined) return false;

  // Verificar se a option existe
  const options = campo.querySelectorAll('option');
  let encontrou = false;
  for (const opt of options) {
    if (opt.value === valor) {
      encontrou = true;
      break;
    }
  }

  if (!encontrou) return false;

  campo.value = valor;

  // Usar jQuery/Select2 se disponível na página
  if (window.jQuery && window.jQuery.fn.select2) {
    window.jQuery('#' + seletor).val(valor).trigger('change');
  } else {
    campo.dispatchEvent(new Event('change', { bubbles: true }));
  }

  return true;
}

/**
 * Preenche um select2 com AJAX (cria option dinamicamente)
 * Usado para estado_id e cidade_id que carregam dados via AJAX
 * @param {string} seletor - ID do select
 * @param {string} valor - Value da option
 * @param {string} texto - Texto visível da option
 * @returns {boolean} true se preencheu
 */
function preencherSelect2Ajax(seletor, valor, texto) {
  const campo = document.getElementById(seletor);
  if (!campo || valor === null || valor === undefined) return false;

  // Criar a option dinamicamente
  const option = new Option(texto, valor, true, true);
  campo.appendChild(option);

  // Disparar change via jQuery/Select2
  if (window.jQuery && window.jQuery.fn.select2) {
    window.jQuery('#' + seletor).val(valor).trigger('change');
  } else {
    campo.dispatchEvent(new Event('change', { bubbles: true }));
  }

  return true;
}

/**
 * Preenche um checkbox
 * @param {string} seletor - ID do checkbox
 * @param {boolean} marcado - true para marcar, false para desmarcar
 * @returns {boolean} true se preencheu
 */
function preencherCheckbox(seletor, marcado) {
  const campo = document.getElementById(seletor);
  if (!campo) return false;
  campo.checked = marcado;
  campo.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

/**
 * Destaca campo não preenchido com borda amarela
 * @param {string} seletor - ID do campo
 */
function destacarCampo(seletor) {
  const campo = document.getElementById(seletor);
  if (!campo) return;
  campo.classList.add('sf-campo-faltante');

  // Para select2, destacar o container visual também
  const container = campo.closest('.form-group');
  if (container) {
    container.classList.add('sf-grupo-faltante');
  }
}

/**
 * Remove destaque de todos os campos
 */
function limparDestaques() {
  document.querySelectorAll('.sf-campo-faltante').forEach(el => {
    el.classList.remove('sf-campo-faltante');
  });
  document.querySelectorAll('.sf-grupo-faltante').forEach(el => {
    el.classList.remove('sf-grupo-faltante');
  });
}

/**
 * Busca o ID do estado via AJAX do próprio sistema
 * @param {string} siglaEstado - Sigla do estado (ex: SP)
 * @returns {Promise<{id: string, texto: string}|null>}
 */
async function buscarEstadoSistema(siglaEstado) {
  const nomeEstado = ESTADOS_BR[siglaEstado];
  if (!nomeEstado) return null;

  try {
    const resp = await fetch(`/estados/busca?estado=${encodeURIComponent(nomeEstado)}`);
    const dados = await resp.json();
    if (dados && dados.length > 0) {
      // Buscar o estado que corresponde à sigla
      const estado = dados.find(e => e.sigla === siglaEstado) || dados[0];
      return { id: String(estado.id), texto: estado.sigla + ' - ' + estado.nome };
    }
  } catch (e) {
    console.error('Erro ao buscar estado:', e);
  }
  return null;
}

/**
 * Busca o ID da cidade via AJAX do próprio sistema
 * @param {string} estadoId - ID do estado no sistema
 * @param {string} nomeCidade - Nome da cidade
 * @returns {Promise<{id: string, texto: string}|null>}
 */
async function buscarCidadeSistema(estadoId, nomeCidade) {
  if (!estadoId || !nomeCidade) return null;

  try {
    const resp = await fetch(`/cidades/busca?estado=${estadoId}&cidade=${encodeURIComponent(nomeCidade)}`);
    const dados = await resp.json();
    if (dados && dados.length > 0) {
      // Buscar cidade que mais se aproxima
      const cidade = dados.find(c => c.nome.toUpperCase() === nomeCidade.toUpperCase()) || dados[0];
      return { id: String(cidade.iso), texto: cidade.nome };
    }
  } catch (e) {
    console.error('Erro ao buscar cidade:', e);
  }
  return null;
}

/**
 * Preenche todos os campos do formulário Motorista com os dados extraídos
 * @param {object} dadosCNH - Dados extraídos da CNH
 * @param {object} dadosComprovante - Dados extraídos do comprovante (pode ser null)
 * @returns {object} { preenchidos: string[], faltantes: string[], avisos: string[] }
 */
async function preencherMotorista(dadosCNH, dadosComprovante, dadosExtras) {
  const preenchidos = [];
  const faltantes = [];
  const avisos = [];

  // Limpar destaques anteriores
  limparDestaques();

  // === CAMPOS FIXOS ===

  // Cliente: Transportadora Exemplo Ltda (value 3485)
  if (preencherSelect2('client_id', '3485')) {
    preenchidos.push('Cliente');
  }

  // Senha: fixo "0"
  if (preencherTexto('senha', '0')) {
    preenchidos.push('Senha');
  }

  // Estado Civil: Solteiro (value "S")
  if (preencherSelect2('estado_civil', 'S')) {
    preenchidos.push('Estado Civil');
  }

  // Ativo: marcado
  if (preencherCheckbox('ativo', true)) {
    preenchidos.push('Ativo');
  }

  // País: Brasil (value "1058")
  const paisSelect = document.getElementById('pais_id');
  if (paisSelect) {
    paisSelect.value = '1058';
    paisSelect.dispatchEvent(new Event('change', { bubbles: true }));
    preenchidos.push('País');
  }

  // === CAMPOS DA CNH ===
  if (dadosCNH) {
    // Nome
    if (dadosCNH.nome && preencherTexto('nome', dadosCNH.nome)) {
      preenchidos.push('Nome');
    } else {
      faltantes.push('Nome');
      destacarCampo('nome');
    }

    // RG
    if (dadosCNH.rg && preencherTexto('rg', dadosCNH.rg)) {
      preenchidos.push('RG');
    } else {
      faltantes.push('RG');
      destacarCampo('rg');
    }

    // Orgão Expedidor
    if (dadosCNH.orgao_expedidor && preencherTexto('rg_emissor', dadosCNH.orgao_expedidor)) {
      preenchidos.push('Orgão Expedidor');
    } else {
      faltantes.push('Orgão Expedidor');
      destacarCampo('rg_emissor');
    }

    // Estado RG (select2 simples — value é a sigla: SP, RJ, etc.)
    if (dadosCNH.estado_rg && preencherSelect2('rg_estado', dadosCNH.estado_rg)) {
      preenchidos.push('Estado RG');
    } else {
      faltantes.push('Estado RG');
      destacarCampo('rg_estado');
    }

    // CPF (com máscara)
    if (dadosCNH.cpf) {
      const cpfNumeros = dadosCNH.cpf.replace(/\D/g, '');
      if (validarCPF(cpfNumeros)) {
        const cpfFormatado = formatarCPF(cpfNumeros);
        if (preencherTexto('cpf', cpfFormatado)) {
          preenchidos.push('CPF');
        }
      } else {
        avisos.push('CPF extraído é inválido: ' + dadosCNH.cpf);
        faltantes.push('CPF');
        destacarCampo('cpf');
      }
    } else {
      faltantes.push('CPF');
      destacarCampo('cpf');
    }

    // Sexo (select2 — value M ou F)
    if (dadosCNH.sexo && preencherSelect2('sexo', dadosCNH.sexo)) {
      preenchidos.push('Sexo');
    } else {
      faltantes.push('Sexo');
      destacarCampo('sexo');
    }

    // Data de Nascimento (converter dd/mm/aaaa -> yyyy-mm-dd para input type="date")
    if (dadosCNH.dt_nascimento && validarData(dadosCNH.dt_nascimento)) {
      const dataIso = dataBrParaIso(dadosCNH.dt_nascimento);
      if (preencherTexto('nascimento', dataIso)) {
        preenchidos.push('Dt. Nascimento');
      }
    } else {
      faltantes.push('Dt. Nascimento');
      destacarCampo('nascimento');
    }

    // CNH (número)
    if (dadosCNH.cnh_numero && preencherTexto('cnh', dadosCNH.cnh_numero)) {
      preenchidos.push('CNH');
    } else {
      faltantes.push('CNH');
      destacarCampo('cnh');
    }

    // Vencimento CNH (converter para yyyy-mm-dd)
    if (dadosCNH.vencimento_cnh && validarData(dadosCNH.vencimento_cnh)) {
      const dataIso = dataBrParaIso(dadosCNH.vencimento_cnh);
      if (preencherTexto('vencimentocnh', dataIso)) {
        preenchidos.push('Vencimento CNH');
      }

      // Verificar vencimento
      const venc = verificarVencimento(dadosCNH.vencimento_cnh);
      if (venc.vencido) {
        avisos.push(`CNH VENCIDA em ${dadosCNH.vencimento_cnh}`);
      } else if (venc.alertaProximo) {
        avisos.push(`CNH vence em ${venc.diasRestantes} dias (${dadosCNH.vencimento_cnh})`);
      }
    } else {
      faltantes.push('Vencimento CNH');
      destacarCampo('vencimentocnh');
    }

    // Categoria (select2 — value ex: "E", "AE")
    if (dadosCNH.categoria && preencherSelect2('cnh_categoria', dadosCNH.categoria.toUpperCase())) {
      preenchidos.push('Categoria');
    } else {
      faltantes.push('Categoria');
      destacarCampo('cnh_categoria');
    }

    // Nome do Pai
    const nomePai = dadosCNH.nome_pai || 'NÃO CONSTA';
    if (preencherTexto('nomepai', nomePai)) {
      preenchidos.push('Nome do Pai');
    }

    // Nome da Mãe
    if (dadosCNH.nome_mae && preencherTexto('nomemae', dadosCNH.nome_mae)) {
      preenchidos.push('Nome da Mãe');
    } else {
      faltantes.push('Nome da Mãe');
      destacarCampo('nomemae');
    }
  }

  // === CAMPOS DO COMPROVANTE DE ENDEREÇO ===
  // Só usa comprovante OCR se NÃO tiver CEP informado nos dados extras
  const temCEPExtras = dadosExtras && dadosExtras.cep;
  if (dadosComprovante && !temCEPExtras) {
    // Endereço completo (logradouro + número)
    let enderecoCompleto = dadosComprovante.endereco_completo || '';
    if (!enderecoCompleto && dadosComprovante.logradouro) {
      enderecoCompleto = dadosComprovante.logradouro;
      if (dadosComprovante.numero) enderecoCompleto += ', ' + dadosComprovante.numero;
    }
    if (enderecoCompleto && preencherTexto('endereco', enderecoCompleto)) {
      preenchidos.push('Endereço');
    } else {
      faltantes.push('Endereço');
      destacarCampo('endereco');
    }

    // CEP (com máscara)
    if (dadosComprovante.cep) {
      const cepFormatado = formatarCEP(dadosComprovante.cep);
      if (preencherTexto('cep', cepFormatado)) {
        preenchidos.push('CEP');
      }
    }

    // Bairro
    if (dadosComprovante.bairro && preencherTexto('bairro', dadosComprovante.bairro)) {
      preenchidos.push('Bairro');
    }

    // Complemento
    if (dadosComprovante.complemento && preencherTexto('complemento', dadosComprovante.complemento)) {
      preenchidos.push('Complemento');
    }

    // Estado (select2 AJAX — buscar ID no sistema)
    if (dadosComprovante.estado) {
      const estadoResult = await buscarEstadoSistema(dadosComprovante.estado);
      if (estadoResult) {
        if (preencherSelect2Ajax('estado_id', estadoResult.id, estadoResult.texto)) {
          preenchidos.push('Estado');

          // Cidade (depende do estado — buscar via AJAX)
          if (dadosComprovante.cidade) {
            // Pequeno delay para o sistema processar o estado
            await new Promise(r => setTimeout(r, 500));
            const cidadeResult = await buscarCidadeSistema(estadoResult.id, dadosComprovante.cidade);
            if (cidadeResult) {
              if (preencherSelect2Ajax('cidade_id', cidadeResult.id, cidadeResult.texto)) {
                preenchidos.push('Cidade');
              }
            } else {
              faltantes.push('Cidade');
              destacarCampo('cidade_id');
            }
          }
        }
      } else {
        faltantes.push('Estado');
        destacarCampo('estado_id');
      }
    }
  } else if (!temCEPExtras) {
    // Sem comprovante e sem CEP — destacar campo de endereço
    faltantes.push('Endereço (sem comprovante e sem CEP)');
    destacarCampo('endereco');
  }

  // === DADOS EXTRAS (tipo motorista, telefone, CEP) ===
  if (dadosExtras) {
    // Tipo Motorista (1=Agregado/Parceiro, 3=Terceiro/Novato)
    if (dadosExtras.tipoMotoristaValue) {
      if (preencherSelect2('tipomotorista_id', dadosExtras.tipoMotoristaValue)) {
        preenchidos.push('Tipo Motorista');
        // Disparar onchange nativo do sistema (verificaTipoMotorista)
        const selectTipo = document.getElementById('tipomotorista_id');
        if (selectTipo && selectTipo.onchange) {
          selectTipo.onchange({ target: selectTipo });
        }
      } else {
        faltantes.push('Tipo Motorista');
        destacarCampo('tipomotorista_id');
      }
    }

    // Telefone e Celular (mesmo valor — enviar só dígitos para a máscara do sistema)
    if (dadosExtras.telefone) {
      const telDigitos = dadosExtras.telefone.replace(/\D/g, '');
      if (preencherTexto('telefone', telDigitos)) {
        preenchidos.push('Telefone');
      }
      if (preencherTexto('celular', telDigitos)) {
        preenchidos.push('Celular');
      }
    } else {
      faltantes.push('Telefone/Celular');
      destacarCampo('telefone');
      destacarCampo('celular');
    }

    // Endereço via CEP (prioridade sobre comprovante OCR)
    if (dadosExtras.cep) {
      const cep = dadosExtras.cep;

      // CEP formatado
      if (cep.cep) {
        const cepFormatado = formatarCEP(cep.cep);
        if (preencherTexto('cep', cepFormatado)) {
          preenchidos.push('CEP');
        }
      }

      // Logradouro
      if (cep.logradouro && preencherTexto('endereco', cep.logradouro)) {
        preenchidos.push('Endereço');
      }

      // Bairro
      if (cep.bairro && preencherTexto('bairro', cep.bairro)) {
        preenchidos.push('Bairro');
      }

      // Complemento
      if (cep.complemento && preencherTexto('complemento', cep.complemento)) {
        preenchidos.push('Complemento');
      }

      // Estado (select2 AJAX)
      if (cep.estado) {
        const estadoResult = await buscarEstadoSistema(cep.estado);
        if (estadoResult) {
          if (preencherSelect2Ajax('estado_id', estadoResult.id, estadoResult.texto)) {
            preenchidos.push('Estado');

            // Cidade (depende do estado)
            if (cep.cidade) {
              await new Promise(r => setTimeout(r, 500));
              const cidadeResult = await buscarCidadeSistema(estadoResult.id, cep.cidade);
              if (cidadeResult) {
                if (preencherSelect2Ajax('cidade_id', cidadeResult.id, cidadeResult.texto)) {
                  preenchidos.push('Cidade');
                }
              } else {
                faltantes.push('Cidade');
                destacarCampo('cidade_id');
              }
            }
          }
        } else {
          faltantes.push('Estado');
          destacarCampo('estado_id');
        }
      }
    }
  } else {
    // Sem dados extras — destacar campos manuais
    faltantes.push('Tipo Motorista');
    destacarCampo('tipomotorista_id');
    faltantes.push('Telefone/Celular');
    destacarCampo('telefone');
    destacarCampo('celular');
  }

  return { preenchidos, faltantes, avisos };
}

// ============================
// FASE 2: Veículo e Carreta
// ============================

/**
 * Mapeia a cor do CRLV para o value do select cor_id no sistema
 */
function mapearCor(corCRLV) {
  if (!corCRLV) return null;
  const cor = corCRLV.toUpperCase().trim();
  const mapa = {
    'AMARELO': '1', 'AMARELA': '71',
    'AZUL': '2',
    'BEGE': '3',
    'BORDO': '4',
    'CINZA': '6',
    'DOURADO': '7', 'DOURADA': '1241',
    'GRENA': '8',
    'LARANJA': '9',
    'MARROM': '10',
    'PRATA': '11',
    'PRETO': '12', 'PRETA': '86',
    'ROXO': '13', 'ROXA': '1256',
    'VERDE': '14',
    'VERMELHO': '15', 'VERMELHA': '56',
    'BRANCA': '41', 'BRANCO': '941',
    'INOX': '626',
    'FANTASIA': '1257',
    'ROSA': '1259'
  };
  return mapa[cor] || null;
}

/**
 * Mapeia a marca do CRLV para o value do select marca_id no sistema
 * Tenta match parcial no nome da marca
 */
function mapearMarca(marcaModelo) {
  if (!marcaModelo) return null;
  const texto = marcaModelo.toUpperCase().trim();

  // Extrair a marca (primeira parte antes da /)
  const partes = texto.split('/');
  const marca = partes[0].trim();

  const mapa = {
    'FIAT': '1', 'FORD': '2', 'GMC': '3', 'IVECO': '4', 'KIA': '5',
    'SCANIA': '6', 'VOLVO': '7', 'VOLKSWAGEN': '8', 'VW': '8',
    'CHEVROLET': '9', 'CHEV': '9', 'GM': '9',
    'MERCEDES BENZ': '10', 'MERCEDES': '10', 'MB': '10', 'M.BENZ': '10',
    'RENAULT': '11', 'PEUGEOT': '12', 'AGRALE': '13',
    'INTERNACIONAL': '14', 'INTERNATIONAL': '14',
    'HYUNDAI': '15', 'SINOTRUK': '17', 'JAC': '19', 'JMC': '20',
    'RANDON': '22', 'GUERRA': '23', 'FACCHINI': '24',
    'DAF': '16656', 'MAN': '16764',
    'TOYOTA': '61911', 'MITSUBISHI': '61910', 'HONDA': '61924',
    'NISSAN': '61928', 'YAMAHA': '61927', 'DODGE': '61976',
    'SUZUKI': '61958', 'BYD': '62203'
  };

  // Tentar match exato
  if (mapa[marca]) return mapa[marca];

  // Tentar match parcial
  for (const [chave, valor] of Object.entries(mapa)) {
    if (marca.includes(chave) || chave.includes(marca)) return valor;
  }

  return null;
}

/**
 * Mapeia estado por sigla UF para o ID usado no formulário de Carreta
 * (IDs baseados no código IBGE)
 */
function mapearEstadoCarreta(uf) {
  if (!uf) return null;
  const mapa = {
    'RO': '11', 'AC': '12', 'AM': '13', 'RR': '14', 'PA': '15',
    'AP': '16', 'TO': '17', 'MA': '21', 'PI': '22', 'CE': '23',
    'RN': '24', 'PB': '25', 'PE': '26', 'AL': '27', 'SE': '28',
    'BA': '29', 'MG': '31', 'ES': '32', 'RJ': '33', 'SP': '35',
    'PR': '41', 'SC': '42', 'RS': '43', 'MS': '50', 'MT': '51',
    'GO': '52', 'DF': '53'
  };
  return mapa[uf.toUpperCase().trim()] || null;
}

/**
 * Detecta PF ou PJ pelo tamanho do documento do proprietário
 */
function detectarTipoProprietario(documento) {
  if (!documento) return null;
  const digitos = documento.replace(/\D/g, '');
  if (digitos.length === 11) return 'F';
  if (digitos.length === 14) return 'J';
  return null;
}

/**
 * Preenche o formulário de Veículo com dados do CRLV + ANTT + CNH proprietário (PF)
 */
async function preencherVeiculo(dadosCRLV, dadosANTT, dadosCNHProp, tipoContrato) {
  const preenchidos = [];
  const faltantes = [];
  const avisos = [];

  limparDestaques();

  // === CAMPOS FIXOS ===
  if (preencherSelect2('client_id', '3485')) {
    preenchidos.push('Cliente');
  }

  // Ativo
  if (preencherCheckbox('ativo', true)) {
    preenchidos.push('Ativo');
  }

  // === CAMPOS DO CRLV ===
  if (dadosCRLV) {
    // Placa
    if (dadosCRLV.placa) {
      const placa = dadosCRLV.placa.replace(/[-\s]/g, '').toUpperCase();
      if (preencherTexto('placa', placa)) {
        preenchidos.push('Placa');
      }
    } else {
      faltantes.push('Placa');
      destacarCampo('placa');
    }

    // Ano
    if (dadosCRLV.ano_fabricacao && preencherTexto('ano', dadosCRLV.ano_fabricacao)) {
      preenchidos.push('Ano');
    } else {
      faltantes.push('Ano');
      destacarCampo('ano');
    }

    // Cor
    if (dadosCRLV.cor) {
      const corValue = mapearCor(dadosCRLV.cor);
      if (corValue) {
        const corSelect = document.getElementById('cor_id');
        if (corSelect) {
          corSelect.value = corValue;
          corSelect.dispatchEvent(new Event('change', { bubbles: true }));
          preenchidos.push('Cor');
        }
      } else {
        faltantes.push('Cor (não mapeada: ' + dadosCRLV.cor + ')');
        destacarCampo('cor_id');
      }
    } else {
      faltantes.push('Cor');
      destacarCampo('cor_id');
    }

    // Chassi
    if (dadosCRLV.chassi) {
      const chassi = dadosCRLV.chassi.toUpperCase().replace(/\s/g, '');
      if (chassi.length === 17) {
        if (preencherTexto('chassi', chassi)) {
          preenchidos.push('Chassi');
        }
      } else {
        avisos.push('Chassi extraído não tem 17 caracteres: ' + chassi);
        if (preencherTexto('chassi', chassi)) {
          preenchidos.push('Chassi (verificar)');
        }
      }
    } else {
      faltantes.push('Chassi');
      destacarCampo('chassi');
    }

    // Renavam
    if (dadosCRLV.renavam) {
      const renavam = dadosCRLV.renavam.replace(/\D/g, '');
      if (preencherTexto('renavam', renavam)) {
        preenchidos.push('Renavam');
      }
    } else {
      faltantes.push('Renavam');
      destacarCampo('renavam');
    }

    // Licenciamento (datepicker dd/mm/aaaa)
    if (dadosCRLV.licenciamento && validarData(dadosCRLV.licenciamento)) {
      if (preencherTexto('licenciamento', dadosCRLV.licenciamento)) {
        preenchidos.push('Licenciamento');
      }
    } else {
      faltantes.push('Licenciamento');
      destacarCampo('licenciamento');
    }

    // Marca
    if (dadosCRLV.marca_modelo) {
      const marcaValue = mapearMarca(dadosCRLV.marca_modelo);
      if (marcaValue) {
        if (preencherSelect2('marca_id', marcaValue)) {
          preenchidos.push('Marca');
        }
      } else {
        faltantes.push('Marca (não mapeada: ' + dadosCRLV.marca_modelo + ')');
        destacarCampo('marca_id');
      }
    } else {
      faltantes.push('Marca');
      destacarCampo('marca_id');
    }

    // Modelo — select2 AJAX, destacar para seleção manual após marca
    faltantes.push('Modelo (selecionar após marca)');
    destacarCampo('modelo_id');

    // Tipo Veículo — MANUAL
    faltantes.push('Tipo Veículo (selecionar manualmente)');
    destacarCampo('tipoveiculo_id');

    // Capacidade
    if (dadosCRLV.capacidade && preencherTexto('capacidade', dadosCRLV.capacidade)) {
      preenchidos.push('Capacidade');
    }

    // Eixos
    if (dadosCRLV.eixos && preencherTexto('eixos', String(dadosCRLV.eixos))) {
      preenchidos.push('Eixos');
    }

    // Proprietário
    if (dadosCRLV.proprietario_nome && preencherTexto('proprietario', dadosCRLV.proprietario_nome)) {
      preenchidos.push('Proprietário');
    } else {
      faltantes.push('Proprietário');
      destacarCampo('proprietario');
    }

    // Tipo Proprietário (PF/PJ) + Documento
    if (dadosCRLV.proprietario_documento) {
      const tipo = detectarTipoProprietario(dadosCRLV.proprietario_documento);
      if (tipo) {
        if (preencherSelect2('tipo_proprietario', tipo)) {
          preenchidos.push('Tipo Proprietário');
          // Disparar mask() para ajustar máscara
          const selectTipo = document.getElementById('tipo_proprietario');
          if (selectTipo && selectTipo.onchange) {
            selectTipo.onchange({ target: selectTipo });
          }
          // Trigger de mask manual via jQuery se disponível
          if (window.$ && window.$.fn.mask) {
            if (tipo === 'J') {
              $('.cpfOuCnpj').mask('00.000.000/0000-00');
            } else {
              $('.cpfOuCnpj').mask('000.000.000-00');
            }
          }
          // Mostrar/ocultar dados proprietário PF
          if (tipo === 'F') {
            const dadosPropDiv = document.getElementById('dados_proprietario');
            if (dadosPropDiv) dadosPropDiv.style.display = '';
          }
        }

        // CPF/CNPJ formatado
        const doc = dadosCRLV.proprietario_documento.replace(/\D/g, '');
        let docFormatado = doc;
        if (tipo === 'F' && doc.length === 11) {
          docFormatado = formatarCPF(doc);
        } else if (tipo === 'J' && doc.length === 14) {
          docFormatado = formatarCNPJ(doc);
        }
        if (preencherTexto('cnpj_proprietario', docFormatado)) {
          preenchidos.push('CPF/CNPJ Proprietário');
        }
      }
    } else {
      faltantes.push('CPF/CNPJ Proprietário');
      destacarCampo('cnpj_proprietario');
    }

    // Estado e Cidade (select2 AJAX — mesmo do motorista)
    if (dadosCRLV.estado) {
      const estadoResult = await buscarEstadoSistema(dadosCRLV.estado);
      if (estadoResult) {
        if (preencherSelect2Ajax('estado_id', estadoResult.id, estadoResult.texto)) {
          preenchidos.push('Estado');

          if (dadosCRLV.cidade) {
            await new Promise(r => setTimeout(r, 500));
            const cidadeResult = await buscarCidadeSistema(estadoResult.id, dadosCRLV.cidade);
            if (cidadeResult) {
              if (preencherSelect2Ajax('cidade_id', cidadeResult.id, cidadeResult.texto)) {
                preenchidos.push('Cidade');
              }
            } else {
              faltantes.push('Cidade');
              destacarCampo('cidade_id');
            }
          }
        }
      } else {
        faltantes.push('Estado');
        destacarCampo('estado_id');
      }
    }
  }

  // === RNTRC (ANTT) ===
  if (dadosANTT && dadosANTT.rntrc) {
    if (preencherTexto('rntrc', dadosANTT.rntrc)) {
      preenchidos.push('RNTRC');
    }
  } else {
    faltantes.push('RNTRC');
    destacarCampo('rntrc');
  }

  // === CAMPOS PROPRIETÁRIO PF (dados da CNH do proprietário) ===
  const tipoProp = detectarTipoProprietario(dadosCRLV ? dadosCRLV.proprietario_documento : null);
  if (tipoProp === 'F' && dadosCNHProp) {
    if (dadosCNHProp.rg && preencherTexto('rg_proprietario', dadosCNHProp.rg)) {
      preenchidos.push('RG Proprietário');
    }
    if (dadosCNHProp.dt_nascimento && validarData(dadosCNHProp.dt_nascimento)) {
      if (preencherTexto('nascimento_proprietario', dadosCNHProp.dt_nascimento)) {
        preenchidos.push('Dt. Nasc. Proprietário');
      }
    }
    if (dadosCNHProp.nome_mae && preencherTexto('mae_proprietario', dadosCNHProp.nome_mae)) {
      preenchidos.push('Mãe Proprietário');
    }
    if (dadosCNHProp.nome_pai && preencherTexto('pai_proprietario', dadosCNHProp.nome_pai)) {
      preenchidos.push('Pai Proprietário');
    }
    if (dadosCNHProp.cnh_numero && preencherTexto('cnh_proprietario', dadosCNHProp.cnh_numero)) {
      preenchidos.push('CNH Proprietário');
    }
    if (dadosCNHProp.vencimento_cnh && validarData(dadosCNHProp.vencimento_cnh)) {
      if (preencherTexto('validade_cnh_proprietario', dadosCNHProp.vencimento_cnh)) {
        preenchidos.push('Val. CNH Proprietário');
      }
    }
    if (dadosCNHProp.categoria) {
      if (preencherSelect2('categoria_cnh_proprietario', dadosCNHProp.categoria.toUpperCase())) {
        preenchidos.push('Categ. CNH Proprietário');
      }
    }
  }

  // Tipo de Contrato
  if (tipoContrato) {
    const selectContrato = document.getElementById('tipocontrato_id');
    if (selectContrato) {
      selectContrato.value = tipoContrato;
      selectContrato.dispatchEvent(new Event('change', { bubbles: true }));
      preenchidos.push('Tipo de Contrato');
    }
  }

  return { preenchidos, faltantes, avisos };
}

/**
 * Preenche o formulário de Carreta com dados do CRLV + ANTT
 */
async function preencherCarreta(dadosCRLV, dadosANTT, tipoContrato) {
  const preenchidos = [];
  const faltantes = [];
  const avisos = [];

  limparDestaques();

  // === CAMPOS FIXOS ===
  if (preencherSelect2('client_id', '3485')) {
    preenchidos.push('Cliente');
  }

  if (preencherCheckbox('ativo', true)) {
    preenchidos.push('Ativo');
  }

  // === CAMPOS DO CRLV ===
  if (dadosCRLV) {
    // Placa
    if (dadosCRLV.placa) {
      const placa = dadosCRLV.placa.replace(/[-\s]/g, '').toUpperCase();
      if (preencherTexto('placa', placa)) {
        preenchidos.push('Placa');
      }
    } else {
      faltantes.push('Placa');
      destacarCampo('placa');
    }

    // Ano
    if (dadosCRLV.ano_fabricacao && preencherTexto('ano', dadosCRLV.ano_fabricacao)) {
      preenchidos.push('Ano');
    } else {
      faltantes.push('Ano');
      destacarCampo('ano');
    }

    // Cor
    if (dadosCRLV.cor) {
      const corValue = mapearCor(dadosCRLV.cor);
      if (corValue) {
        if (preencherSelect2('cor_id', corValue)) {
          preenchidos.push('Cor');
        }
      } else {
        faltantes.push('Cor (não mapeada: ' + dadosCRLV.cor + ')');
        destacarCampo('cor_id');
      }
    } else {
      faltantes.push('Cor');
      destacarCampo('cor_id');
    }

    // Chassi
    if (dadosCRLV.chassi) {
      const chassi = dadosCRLV.chassi.toUpperCase().replace(/\s/g, '');
      if (chassi.length === 17) {
        if (preencherTexto('chassi', chassi)) {
          preenchidos.push('Chassi');
        }
      } else {
        avisos.push('Chassi extraído não tem 17 caracteres: ' + chassi);
        if (preencherTexto('chassi', chassi)) {
          preenchidos.push('Chassi (verificar)');
        }
      }
    } else {
      faltantes.push('Chassi');
      destacarCampo('chassi');
    }

    // Renavam
    if (dadosCRLV.renavam) {
      const renavam = dadosCRLV.renavam.replace(/\D/g, '');
      if (preencherTexto('renavam', renavam)) {
        preenchidos.push('Renavam');
      }
    } else {
      faltantes.push('Renavam');
      destacarCampo('renavam');
    }

    // Licenciamento (datepicker dd/mm/aaaa)
    if (dadosCRLV.licenciamento && validarData(dadosCRLV.licenciamento)) {
      if (preencherTexto('licenciamento', dadosCRLV.licenciamento)) {
        preenchidos.push('Licenciamento');
      }
    } else {
      faltantes.push('Licenciamento');
      destacarCampo('licenciamento');
    }

    // Marca
    if (dadosCRLV.marca_modelo) {
      const marcaValue = mapearMarca(dadosCRLV.marca_modelo);
      if (marcaValue) {
        if (preencherSelect2('marca_id', marcaValue)) {
          preenchidos.push('Marca');
        }
      } else {
        faltantes.push('Marca (não mapeada: ' + dadosCRLV.marca_modelo + ')');
        destacarCampo('marca_id');
      }
    } else {
      faltantes.push('Marca');
      destacarCampo('marca_id');
    }

    // Modelo — select2 AJAX
    faltantes.push('Modelo (selecionar após marca)');
    destacarCampo('modelo_id');

    // Proprietário
    if (dadosCRLV.proprietario_nome && preencherTexto('proprietario', dadosCRLV.proprietario_nome)) {
      preenchidos.push('Proprietário');
    } else {
      faltantes.push('Proprietário');
      destacarCampo('proprietario');
    }

    // Tipo Proprietário (PF/PJ) + Documento
    if (dadosCRLV.proprietario_documento) {
      const tipo = detectarTipoProprietario(dadosCRLV.proprietario_documento);
      if (tipo) {
        if (preencherSelect2('tipo_proprietario', tipo)) {
          preenchidos.push('Tipo Proprietário');
          if (window.$ && window.$.fn.mask) {
            if (tipo === 'J') {
              $('.cpfOuCnpj').mask('00.000.000/0000-00');
            } else {
              $('.cpfOuCnpj').mask('000.000.000-00');
            }
          }
        }

        const doc = dadosCRLV.proprietario_documento.replace(/\D/g, '');
        let docFormatado = doc;
        if (tipo === 'F' && doc.length === 11) {
          docFormatado = formatarCPF(doc);
        } else if (tipo === 'J' && doc.length === 14) {
          docFormatado = formatarCNPJ(doc);
        }
        if (preencherTexto('cnpj_proprietario', docFormatado)) {
          preenchidos.push('CPF/CNPJ Proprietário');
        }
      }
    } else {
      faltantes.push('CPF/CNPJ Proprietário');
      destacarCampo('cnpj_proprietario');
    }

    // Estado (select2 com opções estáticas IBGE na carreta)
    if (dadosCRLV.estado) {
      const estadoValue = mapearEstadoCarreta(dadosCRLV.estado);
      if (estadoValue) {
        if (preencherSelect2('estado_id', estadoValue)) {
          preenchidos.push('Estado');

          // Cidade — select2 com opções, buscar pelo texto
          if (dadosCRLV.cidade) {
            await new Promise(r => setTimeout(r, 500));
            const cidadeResult = await buscarCidadeSistema(estadoValue, dadosCRLV.cidade);
            if (cidadeResult) {
              if (preencherSelect2Ajax('cidade_id', cidadeResult.id, cidadeResult.texto)) {
                preenchidos.push('Cidade');
              }
            } else {
              faltantes.push('Cidade');
              destacarCampo('cidade_id');
            }
          }
        }
      } else {
        faltantes.push('Estado');
        destacarCampo('estado_id');
      }
    }
  }

  // === RNTRC (ANTT) ===
  if (dadosANTT && dadosANTT.rntrc) {
    if (preencherTexto('rntrc', dadosANTT.rntrc)) {
      preenchidos.push('RNTRC');
    }
  } else {
    faltantes.push('RNTRC');
    destacarCampo('rntrc');
  }

  // Tipo de Contrato
  if (tipoContrato) {
    const selectContrato = document.getElementById('tipocontrato_id');
    if (selectContrato) {
      selectContrato.value = tipoContrato;
      selectContrato.dispatchEvent(new Event('change', { bubbles: true }));
      preenchidos.push('Tipo de Contrato');
    }
  }

  // Campos MANUAIS
  faltantes.push('Tipo Carreta (selecionar manualmente)');
  destacarCampo('tipocarreta_id');

  return { preenchidos, faltantes, avisos };
}

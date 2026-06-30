// Content script — injetado nas páginas da Risk Manager
// Recebe dados do popup via mensagem e preenche o formulário

// Firefox suporta chrome.* com callbacks — usar diretamente

/**
 * Sanitiza texto para prevenir XSS ao inserir no DOM
 */
function sanitizarTexto(texto) {
  if (!texto) return '';
  const el = document.createElement('span');
  el.textContent = texto;
  return el.innerHTML;
}

/**
 * Exibe notificação flutuante na página
 * @param {string} tipo - 'sucesso', 'aviso', 'erro', 'alerta'
 * @param {string} titulo - Título da notificação
 * @param {string|string[]} mensagem - Mensagem ou lista de itens
 * @param {number} duracao - Duração em ms (0 = não fecha automaticamente)
 */
function exibirNotificacao(tipo, titulo, mensagem, duracao = 8000) {
  // Remover notificações anteriores
  document.querySelectorAll('.abm-notificacao').forEach(el => el.remove());

  const div = document.createElement('div');
  div.className = `abm-notificacao abm-notificacao-${tipo}`;

  let html = `<div class="abm-notificacao-titulo">${sanitizarTexto(titulo)}</div>`;

  if (Array.isArray(mensagem) && mensagem.length > 0) {
    html += '<ul class="abm-notificacao-lista">';
    mensagem.forEach(item => {
      html += `<li>${sanitizarTexto(item)}</li>`;
    });
    html += '</ul>';
  } else if (mensagem) {
    html += `<div>${sanitizarTexto(mensagem)}</div>`;
  }

  div.innerHTML = html;

  // Fechar ao clicar
  div.addEventListener('click', () => {
    div.style.animation = 'abm-slide-out 0.3s ease-in forwards';
    setTimeout(() => div.remove(), 300);
  });

  document.body.appendChild(div);

  // Fechar automaticamente
  if (duracao > 0) {
    setTimeout(() => {
      if (div.parentNode) {
        div.style.animation = 'abm-slide-out 0.3s ease-in forwards';
        setTimeout(() => div.remove(), 300);
      }
    }, duracao);
  }
}

/**
 * Configura a replicação automática Telefone -> Celular
 */
function configurarReplicacaoTelefone() {
  const telefone = document.getElementById('telefone');
  const celular = document.getElementById('celular');

  if (telefone && celular) {
    telefone.addEventListener('input', function () {
      celular.value = telefone.value;
      celular.dispatchEvent(new Event('input', { bubbles: true }));
      celular.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // Se o telefone já tem valor (preenchido pela extensão), replicar
    if (telefone.value && !celular.value) {
      celular.value = telefone.value;
    }
  }
}

/**
 * Limpa dados sensíveis da memória após preenchimento
 * @param {object} dados - Objeto com dados extraídos
 */
function limparDadosMemoria(dados) {
  if (!dados) return;
  // Sobrescrever cada propriedade com string vazia
  for (const chave in dados) {
    if (typeof dados[chave] === 'object' && dados[chave] !== null) {
      limparDadosMemoria(dados[chave]);
    } else {
      dados[chave] = '';
    }
  }
}

/**
 * Exibe notificação de resultado do preenchimento
 */
function exibirResultadoPreenchimento(resultado) {
  if (resultado.faltantes.length === 0 && resultado.avisos.length === 0) {
    exibirNotificacao('sucesso', 'Cadastro preenchido com sucesso!',
      `${resultado.preenchidos.length} campos preenchidos automaticamente.`);
  } else {
    const mensagens = [];
    if (resultado.faltantes.length > 0) {
      mensagens.push(...resultado.faltantes.map(c => `Preencher: ${c}`));
    }
    if (resultado.avisos.length > 0) {
      mensagens.push(...resultado.avisos);
    }

    const tipo = resultado.avisos.some(a => a.includes('VENCID')) ? 'alerta' : 'aviso';
    exibirNotificacao(tipo,
      `${resultado.preenchidos.length} campos preenchidos. Completar ${resultado.faltantes.length} campo(s):`,
      mensagens, 15000);
  }
}

// Escutar mensagens do popup via chrome.runtime
chrome.runtime.onMessage.addListener((mensagem, remetente, enviarResposta) => {
  // Validar que a mensagem vem da própria extensão
  if (!remetente || remetente.id !== chrome.runtime.id) {
    return false;
  }

  // Mensagem para preencher formulário
  if (mensagem.acao === 'preencher_formulario') {
    (async () => {
      try {
        const tipoForm = detectarFormulario();

        if (!tipoForm) {
          exibirNotificacao('erro', 'Formulário não detectado',
            'Abra um formulário de cadastro na Risk Manager antes de usar a extensão.');
          enviarResposta({ sucesso: false, erro: 'Formulário não encontrado' });
          return;
        }

        let resultado;

        if (tipoForm === 'MOTORISTA') {
          const dadosCNH = mensagem.dadosCNH || null;
          const dadosComprovante = mensagem.dadosComprovante || null;
          const dadosExtras = mensagem.dadosExtras || null;

          if (!dadosCNH) {
            exibirNotificacao('erro', 'Dados insuficientes', 'Nenhum dado da CNH foi recebido.');
            enviarResposta({ sucesso: false, erro: 'Sem dados da CNH' });
            return;
          }

          resultado = await preencherMotorista(dadosCNH, dadosComprovante, dadosExtras);
          configurarReplicacaoTelefone();
          limparDadosMemoria(dadosCNH);
          limparDadosMemoria(dadosComprovante);

        } else if (tipoForm === 'VEICULO') {
          const dadosCRLV = mensagem.dadosCRLV || null;
          const dadosANTT = mensagem.dadosANTT || null;
          const dadosCNHProp = mensagem.dadosCNHProprietario || null;
          const tipoContrato = mensagem.tipoContratoValue || '1';

          if (!dadosCRLV) {
            exibirNotificacao('erro', 'Dados insuficientes', 'Nenhum dado do CRLV foi recebido.');
            enviarResposta({ sucesso: false, erro: 'Sem dados do CRLV' });
            return;
          }

          resultado = await preencherVeiculo(dadosCRLV, dadosANTT, dadosCNHProp, tipoContrato);
          limparDadosMemoria(dadosCRLV);
          limparDadosMemoria(dadosANTT);
          limparDadosMemoria(dadosCNHProp);

        } else if (tipoForm === 'CARRETA') {
          const dadosCRLV = mensagem.dadosCRLV || null;
          const dadosANTT = mensagem.dadosANTT || null;
          const tipoContrato = mensagem.tipoContratoValue || '1';

          if (!dadosCRLV) {
            exibirNotificacao('erro', 'Dados insuficientes', 'Nenhum dado do CRLV foi recebido.');
            enviarResposta({ sucesso: false, erro: 'Sem dados do CRLV' });
            return;
          }

          resultado = await preencherCarreta(dadosCRLV, dadosANTT, tipoContrato);
          limparDadosMemoria(dadosCRLV);
          limparDadosMemoria(dadosANTT);
        }

        exibirResultadoPreenchimento(resultado);
        enviarResposta({ sucesso: true, resultado });
      } catch (erro) {
        console.error('Erro ao preencher formulário:', erro);
        exibirNotificacao('erro', 'Erro ao preencher', erro.message);
        enviarResposta({ sucesso: false, erro: erro.message });
      }
    })();

    return true;
  }

  // Mensagem para verificar se o content script está ativo
  if (mensagem.acao === 'verificar_pagina') {
    const tipoForm = detectarFormulario();
    enviarResposta({ ativo: true, formulario: tipoForm });
    return false;
  }
});

// Ao carregar, configurar replicação telefone->celular (motorista)
configurarReplicacaoTelefone();

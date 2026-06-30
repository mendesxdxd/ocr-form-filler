// Lógica do popup/painel da extensão Risk Manager
// Firefox fecha o popup ao abrir diálogo de arquivo, então abrimos como aba
//
// Fluxo:
// 1. Usuário clica no ícone da extensão → popup abre
// 2. Popup salva o ID da aba Risk Manager e abre esta mesma página como aba
// 3. Na aba, file inputs funcionam normalmente
// 4. Ao clicar "Extrair e preencher", envia mensagem para a aba do sistema salva

const WORKER_URL_PADRAO = 'http://127.0.0.1:8787';

// Detectar se estamos rodando como popup ou como aba
const urlParams = new URLSearchParams(window.location.search);
const modoAba = urlParams.get('mode') === 'tab';

if (!modoAba) {
  // === MODO POPUP: salvar tab ID e abrir como aba ===
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab) {
      document.getElementById('status-pagina').textContent = 'Nenhuma aba ativa encontrada.';
      document.getElementById('status-pagina').className = 'status status-erro';
      return;
    }

    // Salvar o ID e URL da aba do sistema para uso posterior
    chrome.storage.local.set({ sistemaTabId: tab.id, sistemaTabUrl: tab.url || '' }, () => {
      // Abrir esta mesma página como aba do navegador
      const pageUrl = chrome.runtime.getURL('popup/popup.html?mode=tab');
      chrome.tabs.create({ url: pageUrl });
      // Fechar o popup
      window.close();
    });
  });
} else {
  // === MODO ABA: interface completa ===
  document.body.classList.add('modo-aba');
  inicializarUI();
}

function inicializarUI() {
  // Elementos do DOM
  const statusPagina = document.getElementById('status-pagina');
  const areaUploads = document.getElementById('area-uploads');
  const secaoMotorista = document.getElementById('secao-motorista');
  const secaoVeiculo = document.getElementById('secao-veiculo');
  const inputCNH = document.getElementById('input-cnh');
  const inputComprovante = document.getElementById('input-comprovante');
  const nomeCNH = document.getElementById('nome-cnh');
  const nomeComprovante = document.getElementById('nome-comprovante');
  const btnLimparCNH = document.getElementById('btn-limpar-cnh');
  const btnLimparComprovante = document.getElementById('btn-limpar-comprovante');
  const inputCRLV = document.getElementById('input-crlv');
  const inputANTT = document.getElementById('input-antt');
  const inputCNHProp = document.getElementById('input-cnh-prop');
  const nomeCRLV = document.getElementById('nome-crlv');
  const nomeANTT = document.getElementById('nome-antt');
  const nomeCNHProp = document.getElementById('nome-cnh-prop');
  const btnLimparCRLV = document.getElementById('btn-limpar-crlv');
  const btnLimparANTT = document.getElementById('btn-limpar-antt');
  const btnLimparCNHProp = document.getElementById('btn-limpar-cnh-prop');
  const grupoCNHProp = document.getElementById('grupo-cnh-prop');
  const btnExtrair = document.getElementById('btn-extrair');
  const progresso = document.getElementById('progresso');
  const progressoFill = document.getElementById('progresso-fill');
  const progressoTexto = document.getElementById('progresso-texto');
  const resultado = document.getElementById('resultado');
  const workerUrlInput = document.getElementById('worker-url');
  const btnSalvarConfig = document.getElementById('btn-salvar-config');

  const inputTelefone = document.getElementById('input-telefone');
  const inputCEP = document.getElementById('input-cep');
  const cepStatus = document.getElementById('cep-status');
  const cepEndereco = document.getElementById('cep-endereco');

  // Arquivos selecionados em base64
  let arquivoCNH = null;
  let arquivoComprovante = null;
  let arquivoCRLV = null;
  let arquivoANTT = null;
  let arquivoCNHProp = null;

  // Dados do CEP buscado via ViaCEP
  let dadosCEP = null;

  // Tipo de formulário detectado
  let formularioDetectado = null;

  // ID da aba Risk Manager (salvo pelo popup)
  let sistemaTabId = null;

  // Carregar configurações salvas
  chrome.storage.local.get(['workerUrl', 'sistemaTabId', 'sistemaTabUrl'], (data) => {
    workerUrlInput.value = data.workerUrl || WORKER_URL_PADRAO;
    sistemaTabId = data.sistemaTabId || null;
    const sistemaUrl = data.sistemaTabUrl || '';

    // Verificar se a aba do sistema está no domínio correto
    if (!sistemaUrl.includes('sistema-exemplo.local')) {
      mostrarStatus('erro', 'Abra o formulário de cadastro na Risk Manager e clique no ícone da extensão novamente.');
      return;
    }

    // Verificar se a aba ainda existe e tem o content script
    chrome.tabs.sendMessage(sistemaTabId, { acao: 'verificar_pagina' }, (resposta) => {
      if (chrome.runtime.lastError) {
        mostrarStatus('erro', 'Recarregue a página da Risk Manager (F5) e clique no ícone da extensão novamente.');
        return;
      }

      if (resposta && resposta.ativo) {
        formularioDetectado = resposta.formulario;

        if (formularioDetectado === 'MOTORISTA') {
          mostrarStatus('ok', 'Formulário de Motorista detectado');
          areaUploads.style.display = 'block';
          secaoMotorista.style.display = 'block';
          secaoVeiculo.style.display = 'none';
        } else if (formularioDetectado === 'VEICULO') {
          mostrarStatus('ok', 'Formulário de Veículo detectado');
          areaUploads.style.display = 'block';
          secaoMotorista.style.display = 'none';
          secaoVeiculo.style.display = 'block';
          grupoCNHProp.style.display = '';
        } else if (formularioDetectado === 'CARRETA') {
          mostrarStatus('ok', 'Formulário de Carreta detectado');
          areaUploads.style.display = 'block';
          secaoMotorista.style.display = 'none';
          secaoVeiculo.style.display = 'block';
          grupoCNHProp.style.display = 'none';
        } else {
          mostrarStatus('erro', 'Formulário de cadastro não detectado. Abra a página de novo cadastro.');
        }
      }
    });
  });

  // --- FUNÇÕES ---

  function mostrarStatus(tipo, mensagem) {
    statusPagina.className = 'status status-' + tipo;
    statusPagina.textContent = mensagem;
  }

  function arquivoParaBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result.split(',')[1];
        resolve({ base64, mimeType: file.type });
      };
      reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * Valida se a URL do Worker é segura (localhost ou *.workers.dev)
   */
  function validarWorkerUrl(url) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname;
      if (host === '127.0.0.1' || host === 'localhost') return true;
      if (host.endsWith('.workers.dev')) return true;
      return false;
    } catch (e) {
      return false;
    }
  }

  async function enviarParaWorker(tipoDocumento, base64, mimeType) {
    const workerUrl = workerUrlInput.value || WORKER_URL_PADRAO;

    if (!validarWorkerUrl(workerUrl)) {
      throw new Error('URL do Worker inválida. Use localhost ou *.workers.dev');
    }

    const url = workerUrl.replace(/\/$/, '') + '/extract';

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo_documento: tipoDocumento,
        imagem_base64: base64,
        mime_type: mimeType
      })
    });

    if (!resp.ok) {
      // Tenta ler a mensagem real que o Worker devolve no corpo, em vez de só o status.
      let detalhe = '';
      try {
        const corpoErro = await resp.json();
        if (corpoErro && corpoErro.erro) detalhe = corpoErro.erro;
      } catch (e) {
        // corpo não era JSON — fica só o status
      }
      if (resp.status >= 500) {
        detalhe = (detalhe ? detalhe + ' ' : '') + '(serviço temporariamente indisponível — tente novamente em alguns segundos)';
      }
      throw new Error(detalhe || ('Erro HTTP ' + resp.status));
    }

    return await resp.json();
  }

  function atualizarBotao() {
    if (formularioDetectado === 'MOTORISTA') {
      btnExtrair.disabled = !arquivoCNH;
    } else if (formularioDetectado === 'VEICULO' || formularioDetectado === 'CARRETA') {
      btnExtrair.disabled = !arquivoCRLV || !arquivoANTT;
    } else {
      btnExtrair.disabled = true;
    }
  }

  function mostrarResultado(tipo, mensagem) {
    resultado.style.display = 'block';
    resultado.className = 'resultado resultado-' + tipo;
    resultado.textContent = mensagem;
  }

  /**
   * Encontra o label associado a um input file
   */
  function getLabelDoInput(inputEl) {
    return inputEl.closest('.upload-grupo').querySelector('.upload-label');
  }

  // --- MÁSCARAS ---

  // Máscara de telefone: (XX) XXXXX-XXXX
  inputTelefone.addEventListener('input', () => {
    let v = inputTelefone.value.replace(/\D/g, '').substring(0, 11);
    if (v.length > 6) {
      v = '(' + v.substring(0, 2) + ') ' + v.substring(2, 7) + '-' + v.substring(7);
    } else if (v.length > 2) {
      v = '(' + v.substring(0, 2) + ') ' + v.substring(2);
    } else if (v.length > 0) {
      v = '(' + v;
    }
    inputTelefone.value = v;
  });

  // Máscara de CEP: XXXXX-XXX + busca automática
  inputCEP.addEventListener('input', () => {
    let v = inputCEP.value.replace(/\D/g, '').substring(0, 8);
    if (v.length > 5) {
      v = v.substring(0, 5) + '-' + v.substring(5);
    }
    inputCEP.value = v;

    // Buscar quando tiver 8 dígitos
    if (v.replace(/\D/g, '').length === 8) {
      buscarCEP(v.replace(/\D/g, ''));
    } else {
      dadosCEP = null;
      cepStatus.textContent = '';
      cepStatus.className = 'cep-status';
      cepEndereco.style.display = 'none';
    }
  });

  /**
   * Busca endereço pelo CEP via API ViaCEP (gratuita)
   */
  async function buscarCEP(cep) {
    cepStatus.textContent = 'Buscando...';
    cepStatus.className = 'cep-status buscando';
    cepEndereco.style.display = 'none';

    try {
      const resp = await fetch('https://viacep.com.br/ws/' + cep + '/json/');
      const data = await resp.json();

      if (data.erro) {
        cepStatus.textContent = 'CEP não encontrado';
        cepStatus.className = 'cep-status erro';
        dadosCEP = null;
        return;
      }

      dadosCEP = {
        cep: data.cep,
        logradouro: data.logradouro || '',
        bairro: data.bairro || '',
        cidade: data.localidade || '',
        estado: data.uf || '',
        complemento: data.complemento || ''
      };

      cepStatus.textContent = 'OK';
      cepStatus.className = 'cep-status ok';
      cepEndereco.style.display = 'block';
      cepEndereco.textContent = dadosCEP.logradouro + ', ' + dadosCEP.bairro + ' - ' + dadosCEP.cidade + '/' + dadosCEP.estado;
    } catch (err) {
      cepStatus.textContent = 'Erro na busca';
      cepStatus.className = 'cep-status erro';
      dadosCEP = null;
    }
  }

  // --- EVENT LISTENERS ---

  // Helper genérico para configurar upload
  function configurarUpload(inputEl, nomeEl, btnLimparEl, setArquivo) {
    inputEl.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dados = await arquivoParaBase64(file);
        setArquivo(dados);
        nomeEl.textContent = file.name;
        getLabelDoInput(inputEl).classList.add('tem-arquivo');
        btnLimparEl.style.display = 'block';
        atualizarBotao();
      } catch (err) {
        nomeEl.textContent = 'Erro ao ler arquivo';
      }
    });

    btnLimparEl.addEventListener('click', (e) => {
      e.stopPropagation();
      setArquivo(null);
      inputEl.value = '';
      nomeEl.textContent = '';
      getLabelDoInput(inputEl).classList.remove('tem-arquivo');
      btnLimparEl.style.display = 'none';
      atualizarBotao();
    });
  }

  // Upload CNH (motorista)
  configurarUpload(inputCNH, nomeCNH, btnLimparCNH, (v) => { arquivoCNH = v; });

  // Upload Comprovante (motorista)
  configurarUpload(inputComprovante, nomeComprovante, btnLimparComprovante, (v) => { arquivoComprovante = v; });

  // Upload CRLV (veículo/carreta)
  configurarUpload(inputCRLV, nomeCRLV, btnLimparCRLV, (v) => { arquivoCRLV = v; });

  // Upload ANTT (veículo/carreta)
  configurarUpload(inputANTT, nomeANTT, btnLimparANTT, (v) => { arquivoANTT = v; });

  // Upload CNH Proprietário (veículo PF)
  configurarUpload(inputCNHProp, nomeCNHProp, btnLimparCNHProp, (v) => { arquivoCNHProp = v; });

  // Botão Extrair e Preencher
  btnExtrair.addEventListener('click', async () => {
    if (!sistemaTabId) return;

    btnExtrair.disabled = true;
    btnExtrair.textContent = 'Processando...';
    progresso.style.display = 'block';
    resultado.style.display = 'none';
    progressoFill.style.width = '10%';

    try {
      if (formularioDetectado === 'MOTORISTA') {
        await processarMotorista();
      } else if (formularioDetectado === 'VEICULO' || formularioDetectado === 'CARRETA') {
        await processarVeiculoCarreta();
      }
    } catch (erro) {
      progressoFill.style.width = '0%';
      progresso.style.display = 'none';
      mostrarResultado('erro', erro.message);
    }

    btnExtrair.textContent = 'Extrair e preencher';
    atualizarBotao();
  });

  /**
   * Processa extração e preenchimento para Motorista
   */
  async function processarMotorista() {
    if (!arquivoCNH) return;

    progressoTexto.textContent = 'Enviando CNH para extração...';
    progressoFill.style.width = '20%';

    const resultadoCNH = await enviarParaWorker('CNH', arquivoCNH.base64, arquivoCNH.mimeType);
    if (!resultadoCNH.sucesso) {
      throw new Error(resultadoCNH.erro || 'Falha ao extrair dados da CNH');
    }

    let dadosCNH = resultadoCNH.dados;
    let dadosComprovante = null;
    progressoFill.style.width = '50%';

    if (arquivoComprovante) {
      progressoTexto.textContent = 'Extraindo comprovante de endereço...';
      progressoFill.style.width = '60%';
      const resultadoComp = await enviarParaWorker('COMPROVANTE', arquivoComprovante.base64, arquivoComprovante.mimeType);
      if (resultadoComp.sucesso) {
        dadosComprovante = resultadoComp.dados;
      }
    }

    progressoFill.style.width = '80%';
    progressoTexto.textContent = 'Preenchendo formulário...';

    const tipoMotorista = document.querySelector('input[name="tipo-motorista"]:checked');
    const dadosExtras = {
      tipoMotoristaValue: tipoMotorista ? tipoMotorista.value : '3',
      telefone: inputTelefone.value.trim(),
      cep: dadosCEP
    };

    enviarPreenchimento({
      acao: 'preencher_formulario',
      dadosCNH: dadosCNH,
      dadosComprovante: dadosComprovante,
      dadosExtras: dadosExtras
    });
  }

  /**
   * Processa extração e preenchimento para Veículo ou Carreta
   */
  async function processarVeiculoCarreta() {
    if (!arquivoCRLV || !arquivoANTT) return;

    progressoTexto.textContent = 'Enviando CRLV para extração...';
    progressoFill.style.width = '20%';

    const resultadoCRLV = await enviarParaWorker('CRLV', arquivoCRLV.base64, arquivoCRLV.mimeType);
    if (!resultadoCRLV.sucesso) {
      throw new Error(resultadoCRLV.erro || 'Falha ao extrair dados do CRLV');
    }

    let dadosCRLV = resultadoCRLV.dados;
    progressoFill.style.width = '40%';

    progressoTexto.textContent = 'Extraindo ANTT/RNTRC...';
    progressoFill.style.width = '50%';

    const resultadoANTT = await enviarParaWorker('ANTT', arquivoANTT.base64, arquivoANTT.mimeType);
    let dadosANTT = null;
    if (resultadoANTT.sucesso) {
      dadosANTT = resultadoANTT.dados;
    }

    progressoFill.style.width = '70%';

    // CNH Proprietário (apenas veículo PF)
    let dadosCNHProprietario = null;
    if (formularioDetectado === 'VEICULO' && arquivoCNHProp) {
      progressoTexto.textContent = 'Extraindo CNH do proprietário...';
      progressoFill.style.width = '80%';
      const resultadoCNHProp = await enviarParaWorker('CNH', arquivoCNHProp.base64, arquivoCNHProp.mimeType);
      if (resultadoCNHProp.sucesso) {
        dadosCNHProprietario = resultadoCNHProp.dados;
      }
    }

    progressoFill.style.width = '90%';
    progressoTexto.textContent = 'Preenchendo formulário...';

    const tipoContrato = document.querySelector('input[name="tipo-contrato"]:checked');

    enviarPreenchimento({
      acao: 'preencher_formulario',
      dadosCRLV: dadosCRLV,
      dadosANTT: dadosANTT,
      dadosCNHProprietario: dadosCNHProprietario,
      tipoContratoValue: tipoContrato ? tipoContrato.value : '1'
    });
  }

  /**
   * Envia mensagem de preenchimento para o content script
   */
  function enviarPreenchimento(mensagem) {
    chrome.tabs.sendMessage(sistemaTabId, mensagem, (resposta) => {
      progressoFill.style.width = '100%';

      if (chrome.runtime.lastError) {
        mostrarResultado('erro', 'Erro ao comunicar com a página do sistema. Recarregue e tente novamente.');
        return;
      }

      if (resposta && resposta.sucesso) {
        const r = resposta.resultado;
        const msg = r.preenchidos.length + ' campos preenchidos.' +
          (r.faltantes.length > 0 ? ' ' + r.faltantes.length + ' campo(s) para completar manualmente.' : '');
        mostrarResultado(r.faltantes.length > 2 ? 'aviso' : 'sucesso', msg);
      } else {
        mostrarResultado('erro', (resposta && resposta.erro) || 'Erro desconhecido ao preencher.');
      }

      // Limpar dados sensíveis
      arquivoCNH = null;
      arquivoComprovante = null;
      arquivoCRLV = null;
      arquivoANTT = null;
      arquivoCNHProp = null;
    });
  }

  // Salvar configuração do Worker URL
  btnSalvarConfig.addEventListener('click', () => {
    const url = workerUrlInput.value.trim();
    if (!url) return;

    if (!validarWorkerUrl(url)) {
      btnSalvarConfig.textContent = 'URL inválida!';
      btnSalvarConfig.style.color = '#e74c3c';
      setTimeout(() => {
        btnSalvarConfig.textContent = 'Salvar';
        btnSalvarConfig.style.color = '';
      }, 2000);
      return;
    }

    chrome.storage.local.set({ workerUrl: url }, () => {
      btnSalvarConfig.textContent = 'Salvo!';
      setTimeout(() => { btnSalvarConfig.textContent = 'Salvar'; }, 1500);
    });
  });
}

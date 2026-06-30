// Detecta qual formulário está ativo na página da Risk Manager

/**
 * Detecta o tipo de formulário baseado na URL e estrutura da página
 * @returns {string|null} Tipo do formulário: 'MOTORISTA', 'VEICULO', 'CARRETA' ou null
 */
function detectarFormulario() {
  const url = window.location.href.toLowerCase();

  // Detectar formulário de Motorista pela URL
  if (url.includes('/motoristas/create') || url.includes('/motoristas/novo')) {
    return 'MOTORISTA';
  }

  // Detectar formulário de Veículo pela URL
  if (url.includes('/veiculos/create') || url.includes('/veiculos/novo')) {
    return 'VEICULO';
  }

  // Detectar formulário de Carreta pela URL
  if (url.includes('/carretas/create') || url.includes('/carretas/novo')) {
    return 'CARRETA';
  }

  // Detectar pelo action do form (fallback)
  const form = document.getElementById('form');
  if (form) {
    const action = form.getAttribute('action') || '';
    if (action.includes('/motoristas')) {
      return 'MOTORISTA';
    }
    if (action.includes('/veiculos')) {
      return 'VEICULO';
    }
    if (action.includes('/carretas')) {
      return 'CARRETA';
    }
  }

  return null;
}

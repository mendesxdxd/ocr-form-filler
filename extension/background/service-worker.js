// Background script da extensão
// Configura valores padrão na instalação

// Listener para instalação da extensão
chrome.runtime.onInstalled.addListener(() => {
  // Configurar URL padrão do Worker no storage
  chrome.storage.local.get(['workerUrl'], (data) => {
    if (!data.workerUrl) {
      chrome.storage.local.set({ workerUrl: 'http://127.0.0.1:8787' });
    }
  });
});

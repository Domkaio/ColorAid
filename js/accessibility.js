/**
 * ColorAid — Recursos de Acessibilidade (accessibility.js)
 * Abstração segura para leitura por voz (Web Speech API) e anúncios textuais acessíveis.
 * Desacoplado de elementos específicos do DOM e resiliente a WebViews sem síntese de voz.
 */

let announcerHandler = null;

/**
 * Verifica se a síntese de voz nativa está disponível no ambiente atual.
 */
export function isSpeechSupported() {
  return (
    typeof globalThis !== 'undefined' &&
    'speechSynthesis' in globalThis &&
    typeof globalThis.SpeechSynthesisUtterance === 'function'
  );
}

/**
 * Interrompe qualquer leitura de voz em andamento.
 */
export function stopSpeaking() {
  if (!isSpeechSupported()) {
    return;
  }
  try {
    globalThis.speechSynthesis.cancel();
  } catch {
    // Silencia falhas ocasionais de WebViews móveis ao cancelar fila vazia.
  }
}

/**
 * Lê um texto em português (Brasil) usando Web Speech API.
 * Retorna um objeto padronizado indicando sucesso ou motivo de indisponibilidade.
 */
export function speakText(text, { lang = 'pt-BR', rate = 1 } = {}) {
  const normalized = typeof text === 'string' ? text.trim() : '';
  if (!normalized) {
    return { spoken: false, reason: 'empty' };
  }

  if (!isSpeechSupported()) {
    return { spoken: false, reason: 'unsupported' };
  }

  try {
    globalThis.speechSynthesis.cancel();
    const utterance = new globalThis.SpeechSynthesisUtterance(normalized);
    utterance.lang = lang;
    utterance.rate = rate;
    globalThis.speechSynthesis.speak(utterance);
    return { spoken: true, reason: null };
  } catch {
    return { spoken: false, reason: 'error' };
  }
}

/**
 * Registra o manipulador responsável por publicar anúncios na região ARIA da interface.
 */
export function setAnnouncerHandler(handler) {
  announcerHandler = typeof handler === 'function' ? handler : null;
}

/**
 * Emite um anúncio textual acessível para leitores de tela.
 */
export function announce(message) {
  if (announcerHandler && typeof message === 'string' && message.trim()) {
    announcerHandler(message.trim());
  }
}

export function initAccessibility(handler) {
  if (handler) {
    setAnnouncerHandler(handler);
  }
  return {
    speechSupported: isSpeechSupported(),
  };
}

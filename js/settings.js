/**
 * ColorAid — Configurações e Preferências (settings.js)
 * Módulo independente de DOM/interface, preparado para navegadores Android e WebViews (Capacitor).
 * Persiste preferências simples em LocalStorage com fallback seguro em memória.
 */

const STORAGE_KEY = 'coloraid.settings.v1';

export const VALID_THEMES = Object.freeze(['light', 'dark']);
export const VALID_RETICLE_SIZES = Object.freeze(['small', 'medium', 'large']);

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'light',
  voiceEnabled: true,
  reticleSize: 'medium',
  continuousDetection: true,
});

/**
 * Cria um adaptador de armazenamento seguro que usa localStorage quando disponível
 * e recua automaticamente para memória em ambientes restritos.
 */
function createSafeStorageAdapter() {
  const memoryFallback = new Map();

  function canUseLocalStorage() {
    try {
      if (typeof globalThis === 'undefined' || !globalThis.localStorage) {
        return false;
      }
      const probeKey = '__coloraid_probe__';
      globalThis.localStorage.setItem(probeKey, '1');
      globalThis.localStorage.removeItem(probeKey);
      return true;
    } catch {
      return false;
    }
  }

  const useLocal = canUseLocalStorage();

  return {
    getItem(key) {
      if (useLocal) {
        try {
          return globalThis.localStorage.getItem(key);
        } catch {
          return memoryFallback.get(key) ?? null;
        }
      }
      return memoryFallback.get(key) ?? null;
    },
    setItem(key, value) {
      if (useLocal) {
        try {
          globalThis.localStorage.setItem(key, value);
          return;
        } catch {
          memoryFallback.set(key, value);
          return;
        }
      }
      memoryFallback.set(key, value);
    },
    removeItem(key) {
      if (useLocal) {
        try {
          globalThis.localStorage.removeItem(key);
          return;
        } catch {
          memoryFallback.delete(key);
          return;
        }
      }
      memoryFallback.delete(key);
    },
  };
}

/**
 * Sanitiza um objeto de configurações garantindo valores válidos.
 */
export function sanitizeSettings(raw) {
  const candidate = raw && typeof raw === 'object' ? raw : {};

  return {
    theme: VALID_THEMES.includes(candidate.theme)
      ? candidate.theme
      : DEFAULT_SETTINGS.theme,
    voiceEnabled:
      typeof candidate.voiceEnabled === 'boolean'
        ? candidate.voiceEnabled
        : DEFAULT_SETTINGS.voiceEnabled,
    reticleSize: VALID_RETICLE_SIZES.includes(candidate.reticleSize)
      ? candidate.reticleSize
      : DEFAULT_SETTINGS.reticleSize,
    continuousDetection:
      typeof candidate.continuousDetection === 'boolean'
        ? candidate.continuousDetection
        : DEFAULT_SETTINGS.continuousDetection,
  };
}

/**
 * Fábrica de store de configurações (desacoplada do DOM para testes e reuso em Capacitor).
 */
export function createSettingsStore(storageAdapter = createSafeStorageAdapter()) {
  let state = loadFromStorage();
  const listeners = new Set();

  function loadFromStorage() {
    const raw = storageAdapter.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      return sanitizeSettings(JSON.parse(raw));
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function persist() {
    storageAdapter.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function notify() {
    const snapshot = { ...state };
    listeners.forEach((listener) => listener(snapshot));
  }

  return {
    getState() {
      return { ...state };
    },

    update(partial) {
      const next = sanitizeSettings({ ...state, ...partial });
      state = next;
      persist();
      notify();
      return { ...state };
    },

    reset() {
      state = { ...DEFAULT_SETTINGS };
      storageAdapter.removeItem(STORAGE_KEY);
      notify();
      return { ...state };
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const settingsStore = createSettingsStore();

export function initSettings() {
  return settingsStore.getState();
}

export function getSettings() {
  return settingsStore.getState();
}

export function updateSetting(key, value) {
  return settingsStore.update({ [key]: value });
}

export function resetSettings() {
  return settingsStore.reset();
}

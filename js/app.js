/**
 * ColorAid — Orquestrador Principal da Interface (app.js)
 * Conecta os módulos independentes de domínio (motor cromático, câmera, color picker,
 * IndexedDB, favoritos, navegação, configurações e acessibilidade) ao DOM.
 */

import {
  settingsStore,
  updateSetting,
  resetSettings,
  initSettings,
} from './settings.js';
import {
  router,
  ROUTES,
  parseRouteFromHash,
  initNavigation,
} from './navigation.js';
import {
  initAccessibility,
  speakText,
  stopSpeaking,
  announce,
} from './accessibility.js';
import { validateHex } from './color-converter.js';
import { analyzeColor } from './color-engine.js';
import { colorStorage, initColorStorage, validateBackupPayload } from './color-storage.js';
import { favoritesService } from './favorites.js';
import { initCamera } from './camera.js';
import { initImagePicker } from './image-picker.js';
import {
  renderSampleList,
  renderColorDetails,
  renderComparisonResult,
  formatColorSpeech,
  copyTextToClipboard,
} from './color-views.js';

const RETICLE_LABELS = Object.freeze({
  small: 'Pequena',
  medium: 'Média',
  large: 'Grande',
});

const THEME_COLORS = Object.freeze({
  light: '#F6F5FF',
  dark: '#0B0A1A',
});

let toastTimerId = null;
let cameraController = null;
let pickerController = null;
let activeDetailsData = null;
let activeHistoryTab = 'all';
let modalResolver = null;
let previousFocusedElement = null;
let historyRefreshSeq = 0;

/**
 * Exibe toast acessível e anuncia para leitores de tela.
 */
function showToast(message) {
  const region = document.getElementById('toast-region');
  if (!region || !message) return;

  region.textContent = '';
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  region.appendChild(toast);

  announce(message);

  if (toastTimerId !== null) {
    window.clearTimeout(toastTimerId);
  }
  toastTimerId = window.setTimeout(() => {
    region.textContent = '';
    toastTimerId = null;
  }, 3400);
}

/**
 * Modal de confirmação acessível para ações destrutivas ou escolha de modo de importação.
 */
function openConfirmModal({
  title,
  message,
  confirmLabel = 'Confirmar',
  secondaryLabel = null,
  cancelLabel = 'Cancelar',
  danger = false,
}) {
  const backdrop = document.getElementById('confirm-modal');
  const titleEl = document.getElementById('confirm-modal-title');
  const msgEl = document.getElementById('confirm-modal-message');
  const cancelBtn = document.getElementById('btn-modal-cancel');
  const secondaryBtn = document.getElementById('btn-modal-secondary');
  const confirmBtn = document.getElementById('btn-modal-confirm');

  if (!backdrop || !titleEl || !msgEl || !cancelBtn || !confirmBtn) {
    return Promise.resolve('cancel');
  }

  titleEl.textContent = title;
  msgEl.textContent = message;
  cancelBtn.textContent = cancelLabel;
  confirmBtn.textContent = confirmLabel;
  confirmBtn.className = danger ? 'btn btn--danger-outline btn--sm' : 'btn btn--primary btn--sm';

  if (secondaryBtn) {
    if (secondaryLabel) {
      secondaryBtn.textContent = secondaryLabel;
      secondaryBtn.hidden = false;
    } else {
      secondaryBtn.hidden = true;
    }
  }

  previousFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  backdrop.hidden = false;
  confirmBtn.focus();

  return new Promise((resolve) => {
    modalResolver = resolve;
  });
}

function closeConfirmModal(result) {
  const backdrop = document.getElementById('confirm-modal');
  if (backdrop) {
    backdrop.hidden = true;
  }
  const restoreTarget = previousFocusedElement;
  previousFocusedElement = null;
  if (restoreTarget && typeof restoreTarget.focus === 'function' && document.contains(restoreTarget)) {
    restoreTarget.focus();
  }
  if (modalResolver) {
    const fn = modalResolver;
    modalResolver = null;
    fn(result);
  }
}

function speakIfEnabled(text) {
  const { voiceEnabled } = settingsStore.getState();
  if (!voiceEnabled) {
    showToast('A leitura por voz está desativada. Ative em Ajustes para ouvir.');
    return;
  }
  const result = speakText(text);
  if (result.spoken) {
    showToast('Lendo informações da cor em voz alta.');
  } else {
    showToast('Síntese de voz indisponível neste dispositivo. As informações permanecem visíveis em texto.');
  }
}

/**
 * Atualiza a leitura de cor exibida na Câmera ou no Color Picker.
 */
function updateReadoutUI(prefix, analysis) {
  const swatch = document.getElementById(`${prefix}-readout-swatch`);
  const nameEl = document.getElementById(`${prefix}-readout-name`);
  const codesEl = document.getElementById(`${prefix}-readout-codes`);
  const noteEl = document.getElementById(`${prefix}-readout-note`);

  if (!analysis) {
    if (swatch) {
      swatch.style.backgroundColor = '';
      swatch.style.color = '';
      swatch.textContent = '—';
    }
    if (nameEl) nameEl.textContent = 'Nenhuma cor capturada';
    if (codesEl) codesEl.textContent = 'HEX: — · RGB: —';
    if (noteEl) noteEl.textContent = 'Aguardando leitura.';
    return;
  }

  if (swatch) {
    swatch.style.backgroundColor = analysis.hex;
    swatch.style.color = analysis.contrast.recommendedText.hex;
    swatch.textContent = '';
  }
  if (nameEl) {
    nameEl.textContent = analysis.shortLabel || analysis.name;
  }
  if (codesEl) {
    codesEl.textContent = `${analysis.hex} · RGB(${analysis.rgb.r}, ${analysis.rgb.g}, ${analysis.rgb.b})`;
  }
  if (noteEl) {
    noteEl.textContent = analysis.description || `Família ${analysis.category} · ${analysis.temperature.label}`;
  }
}

/**
 * Sincroniza as preferências salvas com toda a UI e controladores ativos.
 */
function applySettingsToUI(settings) {
  document.documentElement.setAttribute('data-theme', settings.theme);
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', THEME_COLORS[settings.theme] || THEME_COLORS.light);
  }

  const quickThemeBtn = document.getElementById('btn-quick-theme');
  const quickThemeLabel = document.getElementById('quick-theme-label');
  const isDark = settings.theme === 'dark';
  if (quickThemeBtn) quickThemeBtn.setAttribute('aria-pressed', String(isDark));
  if (quickThemeLabel) quickThemeLabel.textContent = isDark ? 'Claro' : 'Escuro';

  document.querySelectorAll('[data-setting-theme]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-setting-theme') === settings.theme));
  });

  const voiceToggle = document.getElementById('toggle-voice');
  const voiceState = document.getElementById('toggle-voice-state');
  if (voiceToggle) voiceToggle.setAttribute('aria-checked', String(settings.voiceEnabled));
  if (voiceState) voiceState.textContent = settings.voiceEnabled ? 'Ativado' : 'Desativado';

  const continuousToggle = document.getElementById('toggle-continuous');
  const continuousState = document.getElementById('toggle-continuous-state');
  if (continuousToggle) continuousToggle.setAttribute('aria-checked', String(settings.continuousDetection));
  if (continuousState) continuousState.textContent = settings.continuousDetection ? 'Ativado' : 'Desativado';

  document.querySelectorAll('[data-setting-reticle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-setting-reticle') === settings.reticleSize));
  });

  const reticlePreview = document.getElementById('camera-reticle-preview');
  const reticleLabel = document.getElementById('camera-reticle-size-label');
  if (reticlePreview) {
    reticlePreview.classList.remove(
      'camera-reticle--small',
      'camera-reticle--medium',
      'camera-reticle--large'
    );
    reticlePreview.classList.add(`camera-reticle--${settings.reticleSize}`);
  }
  if (reticleLabel) {
    reticleLabel.textContent = RETICLE_LABELS[settings.reticleSize] || RETICLE_LABELS.medium;
  }

  cameraController?.setReticleSize(settings.reticleSize);
  cameraController?.setContinuous(settings.continuousDetection);
  pickerController?.setReticleSize(settings.reticleSize);
}

/**
 * Abre a tela de Detalhes da Cor para uma amostra salva ou análise recém-capturada.
 */
function openColorDetails(sampleOrAnalysis) {
  activeDetailsData = sampleOrAnalysis;
  router.navigate('details', { updated: Date.now() });
  renderActiveDetails();
}

function renderActiveDetails() {
  const container = document.getElementById('details-content');
  if (!container) return;

  if (!activeDetailsData) {
    activeDetailsData = analyzeColor('#8A7BC8');
  }

  renderColorDetails(container, activeDetailsData, {
    onCopy: async (text, label) => {
      const ok = await copyTextToClipboard(text);
      showToast(ok ? `${label} copiado para a área de transferência.` : 'Não foi possível copiar automaticamente.');
    },
    onSpeak: (analysis) => speakIfEnabled(formatColorSpeech(analysis)),
    onStopSpeak: () => {
      stopSpeaking();
      showToast('Leitura por voz interrompida.');
    },
    onToggleFavorite: async (sample) => {
      try {
        const updated = await favoritesService.toggle(sample.id);
        if (updated) {
          activeDetailsData = updated;
          renderActiveDetails();
          showToast(updated.favorite ? 'Adicionada aos favoritos.' : 'Removida dos favoritos.');
        }
      } catch (err) {
        showToast(err?.message || 'Não foi possível atualizar favoritos.');
      }
    },
    onDelete: async (sample) => {
      const choice = await openConfirmModal({
        title: 'Excluir amostra?',
        message: `Deseja remover "${sample.name}" (${sample.hex}) do histórico local?`,
        confirmLabel: 'Excluir',
        danger: true,
      });
      if (choice === 'confirm') {
        try {
          await colorStorage.deleteSample(sample.id);
          activeDetailsData = null;
          showToast('Amostra excluída.');
          router.navigate('history');
        } catch (err) {
          showToast(err?.message || 'Não foi possível excluir a amostra.');
        }
      }
    },
    onCompare: (_sample, analysis) => {
      openCompareWith(analysis.hex);
    },
    onSaveAsNew: async (analysis) => {
      try {
        const { sample, deduplicated } = await colorStorage.saveSample({
          ...analysis,
          source: activeDetailsData?.source || 'live-camera',
        });
        activeDetailsData = sample;
        renderActiveDetails();
        showToast(deduplicated ? 'Esta cor já foi salva há instantes.' : `Cor "${sample.name}" salva no histórico.`);
      } catch (err) {
        showToast(err?.message || 'Não foi possível salvar a cor no histórico.');
      }
    },
  });
}

/**
 * Abre a tela de Comparação pré-preenchendo a Cor A (e opcionalmente a Cor B).
 */
function openCompareWith(hexA, hexB = null) {
  const inputA = document.getElementById('compare-hex-a');
  const swatchA = document.getElementById('compare-color-a');
  const inputB = document.getElementById('compare-hex-b');
  const swatchB = document.getElementById('compare-color-b');

  if (hexA && inputA && swatchA) {
    inputA.value = hexA;
    swatchA.value = hexA;
  }
  if (hexB && inputB && swatchB) {
    inputB.value = hexB;
    swatchB.value = hexB;
  }

  router.navigate('compare');
  refreshCompareView();
}

async function populateCompareSelectors() {
  const samples = await colorStorage.getAllSamples();
  ['compare-select-a', 'compare-select-b'].forEach((id) => {
    const select = document.getElementById(id);
    if (!select) return;
    select.textContent = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = samples.length
      ? 'Selecionar amostra salva...'
      : 'Nenhuma amostra salva ainda';
    select.appendChild(placeholder);

    samples.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s.hex;
      opt.textContent = `${s.name} (${s.hex})`;
      select.appendChild(opt);
    });
  });
}

function refreshCompareView() {
  const hexA = document.getElementById('compare-hex-a')?.value || '#2563EB';
  const hexB = document.getElementById('compare-hex-b')?.value || '#7C3AED';
  const resultEl = document.getElementById('compare-result');
  renderComparisonResult(resultEl, hexA, hexB, {
    onSpeakComparison: (speech) => speakIfEnabled(speech),
  });
}

/**
 * Atualiza a contagem na Home e as listas de Histórico e Favoritos.
 */
async function refreshHistoryAndCounts() {
  const seq = ++historyRefreshSeq;
  try {
    const allSamples = await colorStorage.getAllSamples();
    if (seq !== historyRefreshSeq) return;

    const badge = document.getElementById('home-saved-count-badge');
    if (badge) {
      badge.textContent =
        allSamples.length === 1 ? '1 cor salva' : `${allSamples.length} cores salvas`;
    }

    const query = document.getElementById('history-search-input')?.value || '';
    const category = document.getElementById('history-category-select')?.value || 'all';
    const sortBy = document.getElementById('favorites-sort-select')?.value || 'recent';

    const filteredAll = await colorStorage.searchSamples({ query, category, favoritesOnly: false });
    const filteredFavs = await favoritesService.list({ query, category, sortBy });
    if (seq !== historyRefreshSeq) return;

    const historyList = document.getElementById('history-list');
    const historyEmpty = document.getElementById('history-empty-state');
    const favList = document.getElementById('favorites-list');
    const favEmpty = document.getElementById('favorites-empty-state');

    const itemHandlers = {
      onOpen: (sample) => openColorDetails(sample),
      onToggleFavorite: async (sample) => {
        try {
          const updated = await favoritesService.toggle(sample.id);
          if (updated) {
            showToast(updated.favorite ? `"${updated.name}" marcada como favorita.` : `"${updated.name}" removida dos favoritos.`);
          }
        } catch (err) {
          showToast(err?.message || 'Não foi possível atualizar favoritos.');
        }
      },
      onCompare: (sample) => openCompareWith(sample.hex),
      onDelete: async (sample) => {
        const choice = await openConfirmModal({
          title: 'Excluir amostra?',
          message: `Deseja remover "${sample.name}" (${sample.hex}) do histórico?`,
          confirmLabel: 'Excluir',
          danger: true,
        });
        if (choice === 'confirm') {
          try {
            await colorStorage.deleteSample(sample.id);
            showToast('Amostra removida.');
          } catch (err) {
            showToast(err?.message || 'Não foi possível remover a amostra.');
          }
        }
      },
    };

    renderSampleList(historyList, filteredAll, itemHandlers);
    if (historyEmpty) historyEmpty.hidden = filteredAll.length > 0;

    renderSampleList(favList, filteredFavs, itemHandlers);
    if (favEmpty) favEmpty.hidden = filteredFavs.length > 0;

    await populateCompareSelectors();
  } catch (err) {
    if (seq === historyRefreshSeq) {
      showToast(err?.message || 'Erro ao carregar amostras locais.');
    }
  }
}

/**
 * Atualiza a tela ativa e encerra a câmera ao sair da rota camera.
 */
function applyRouteToUI(routeId, { focusMain = false } = {}) {
  const meta = ROUTES[routeId] || ROUTES.home;
  document.body.setAttribute('data-route', meta.id);

  if (meta.id !== 'camera' && cameraController?.getState().active) {
    cameraController.stop();
  }

  document.querySelectorAll('.view[data-view]').forEach((section) => {
    const isActive = section.getAttribute('data-view') === meta.id;
    section.hidden = !isActive;
    section.classList.toggle('view--active', isActive);
  });

  document.querySelectorAll('.bottom-nav [data-nav-target]').forEach((navBtn) => {
    const isActive = navBtn.getAttribute('data-nav-target') === meta.navTab;
    navBtn.classList.toggle('nav-item--active', isActive);
    if (isActive) {
      navBtn.setAttribute('aria-current', 'page');
    } else {
      navBtn.removeAttribute('aria-current');
    }
  });

  const headerSubtitle = document.getElementById('header-section-title');
  if (headerSubtitle) {
    headerSubtitle.textContent = meta.title;
  }

  const expectedHash = `#${meta.id}`;
  if (window.location.hash !== expectedHash) {
    window.location.hash = expectedHash;
  }

  if (meta.id === 'picker') {
    window.requestAnimationFrame(() => pickerController?.render());
  } else if (meta.id === 'compare') {
    refreshCompareView();
  }

  window.scrollTo({ top: 0, behavior: 'auto' });

  if (focusMain) {
    const main = document.getElementById('app-main');
    if (main) main.focus({ preventScroll: true });
  }

  announce(`Tela ${meta.title}`);
}

/**
 * Inicializa e liga os controles da Câmera ao Vivo.
 */
function setupCameraModule() {
  const videoEl = document.getElementById('camera-video');
  const freezeCanvasEl = document.getElementById('camera-freeze-canvas');
  const sendToPickerBtn = document.getElementById('btn-camera-send-to-picker');
  const errorBox = document.getElementById('camera-error-box');
  const errorText = document.getElementById('camera-error-text');
  const statusDot = document.getElementById('camera-status-dot');
  const statusText = document.getElementById('camera-status-text');

  const toggleBtn = document.getElementById('btn-camera-toggle');
  const toggleLabel = document.getElementById('btn-camera-toggle-label');
  const freezeBtn = document.getElementById('btn-camera-freeze');
  const freezeLabel = document.getElementById('btn-camera-freeze-label');
  const captureBtn = document.getElementById('btn-camera-capture');
  const switchBtn = document.getElementById('btn-camera-switch');
  const saveBtn = document.getElementById('btn-camera-save');
  const detailsBtn = document.getElementById('btn-camera-details');
  const speakBtn = document.getElementById('btn-camera-speak');
  const stopVoiceBtn = document.getElementById('btn-camera-stop-voice');

  cameraController = initCamera({
    videoEl,
    freezeCanvasEl,
    onSample: (analysis) => {
      updateReadoutUI('camera', analysis);
      if (saveBtn) saveBtn.disabled = false;
      if (detailsBtn) detailsBtn.disabled = false;
      if (speakBtn) speakBtn.disabled = false;
    },
    onStateChange: (state) => {
      if (videoEl) videoEl.hidden = !state.active;
      if (toggleLabel) toggleLabel.textContent = state.active ? 'Encerrar câmera' : 'Iniciar câmera';
      if (freezeBtn) freezeBtn.disabled = !state.active;
      if (freezeLabel) freezeLabel.textContent = state.frozen ? 'Continuar' : 'Congelar';
      if (captureBtn) captureBtn.disabled = !state.active;
      if (switchBtn) switchBtn.disabled = !state.active || !state.canSwitch;
      if (sendToPickerBtn) {
        sendToPickerBtn.hidden = !(state.active && state.frozen && state.hasFrozenFrame);
      }

      if (statusDot) {
        statusDot.classList.toggle('status-indicator--live', state.active && !state.frozen);
        statusDot.classList.toggle('status-indicator--frozen', state.active && state.frozen);
      }

      if (statusText) {
        if (!state.active) {
          statusText.textContent = 'Câmera desligada';
        } else if (state.frozen) {
          statusText.textContent = 'Imagem congelada';
        } else {
          statusText.textContent = state.continuous ? 'Leitura ativa' : 'Modo manual';
        }
      }
    },
    onError: (errInfo) => {
      if (errorBox && errorText) {
        errorText.textContent = errInfo.message;
        errorBox.hidden = false;
      }
      showToast(errInfo.message);
    },
  });

  sendToPickerBtn?.addEventListener('click', () => {
    const frozenCanvas = cameraController.getFrozenFrameCanvas();
    if (!frozenCanvas || !pickerController) return;
    const loaded = pickerController.loadFromCanvas(frozenCanvas, 'Frame da câmera');
    if (loaded) {
      router.navigate('picker');
    }
  });

  toggleBtn?.addEventListener('click', async () => {
    if (errorBox) errorBox.hidden = true;
    const state = cameraController.getState();
    if (state.active) {
      cameraController.stop();
      showToast('Câmera encerrada.');
      return;
    }
    const settings = settingsStore.getState();
    await cameraController.start({
      reticleSize: settings.reticleSize,
      continuous: settings.continuousDetection,
    });
  });

  freezeBtn?.addEventListener('click', () => {
    const isFrozen = cameraController.toggleFreeze();
    showToast(isFrozen ? 'Imagem congelada.' : 'Leitura retomada.');
  });

  captureBtn?.addEventListener('click', () => {
    const sample = cameraController.captureOnce();
    if (sample) {
      showToast(`Cor lida: ${sample.name} (${sample.hex}).`);
    }
  });

  switchBtn?.addEventListener('click', async () => {
    await cameraController.switchCamera();
  });

  saveBtn?.addEventListener('click', async () => {
    const sampleData = cameraController.getState().lastSample;
    if (!sampleData) return;
    try {
      const { sample, deduplicated } = await colorStorage.saveSample({
        ...sampleData,
        source: 'live-camera',
      });
      showToast(deduplicated ? 'Esta cor já foi salva há instantes.' : `Cor "${sample.name}" salva no histórico.`);
    } catch (err) {
      showToast(err?.message || 'Não foi possível salvar a cor.');
    }
  });

  detailsBtn?.addEventListener('click', () => {
    const sampleData = cameraController.getState().lastSample;
    if (!sampleData) return;
    openColorDetails({ ...sampleData, source: 'live-camera' });
  });

  speakBtn?.addEventListener('click', () => {
    const sampleData = cameraController.getState().lastSample;
    if (!sampleData) return;
    speakIfEnabled(formatColorSpeech(sampleData));
  });

  stopVoiceBtn?.addEventListener('click', () => {
    stopSpeaking();
    showToast('Leitura por voz interrompida.');
  });

  // Encerra a câmera automaticamente quando o aplicativo vai para segundo plano ou é suspenso
  const stopCameraOnHide = () => {
    if (cameraController?.getState().active) {
      cameraController.stop();
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCameraOnHide();
  });
  window.addEventListener('pagehide', stopCameraOnHide);
}

/**
 * Inicializa e liga os controles do Modo Fotografia / Color Picker.
 */
function setupPickerModule() {
  const canvasEl = document.getElementById('picker-canvas');
  const initialActions = document.getElementById('picker-initial-actions');
  const emptyState = document.getElementById('picker-empty-state');
  const workspace = document.getElementById('picker-workspace');
  const modePill = document.getElementById('picker-mode-pill');
  const errorBox = document.getElementById('picker-error-box');
  const errorText = document.getElementById('picker-error-text');

  const cameraInput = document.getElementById('input-picker-camera');
  const galleryInput = document.getElementById('input-picker-gallery');
  const takeBtn = document.getElementById('btn-picker-take-photo');
  const galleryBtn = document.getElementById('btn-picker-choose-gallery');
  const clearBtn = document.getElementById('btn-picker-clear');

  const zoomRange = document.getElementById('picker-zoom-range');
  const zoomLabel = document.getElementById('picker-zoom-label');
  const zoomInBtn = document.getElementById('btn-picker-zoom-in');
  const zoomOutBtn = document.getElementById('btn-picker-zoom-out');
  const zoomResetBtn = document.getElementById('btn-picker-zoom-reset');
  const panModeBtn = document.getElementById('btn-picker-pan-mode');
  let panMode = false;

  const saveBtn = document.getElementById('btn-picker-save');
  const pinBtn = document.getElementById('btn-picker-pin');
  const detailsBtn = document.getElementById('btn-picker-details');
  const speakBtn = document.getElementById('btn-picker-speak');

  const sessionSection = document.getElementById('picker-session-section');
  const sessionList = document.getElementById('picker-session-list');
  const compareSessionBtn = document.getElementById('btn-picker-compare-session');

  function setPickerHasImage(hasImage) {
    document.body.classList.toggle('picker-has-image', Boolean(hasImage));
    if (initialActions) initialActions.hidden = Boolean(hasImage);
  }

  function updatePanModeUI(enabled) {
    panMode = Boolean(enabled);
    if (panModeBtn) {
      panModeBtn.setAttribute('aria-pressed', String(panMode));
      panModeBtn.textContent = panMode ? 'Movendo foto' : 'Mover foto';
    }
    if (modePill) {
      modePill.textContent = 'Movendo foto';
      modePill.hidden = !panMode;
    }
    if (canvasEl) {
      canvasEl.style.cursor = panMode ? 'grab' : 'crosshair';
    }
  }

  function updateZoomUI(val) {
    const z = Number(val);
    if (zoomRange) zoomRange.value = String(z);
    if (zoomLabel) zoomLabel.textContent = `${z.toFixed(1)}x`;
    if (panModeBtn) {
      panModeBtn.hidden = z <= 1;
    }
    if (z <= 1 && panMode) {
      updatePanModeUI(false);
    }
  }

  function renderSessionSamples() {
    const items = pickerController.getSessionSamples();
    if (!sessionSection || !sessionList) return;

    sessionSection.hidden = items.length === 0;
    if (compareSessionBtn) compareSessionBtn.hidden = items.length < 2;
    sessionList.textContent = '';

    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'picker-session-chip';

      const dot = document.createElement('span');
      dot.className = 'picker-session-dot';
      dot.style.backgroundColor = item.hex;
      dot.setAttribute('aria-hidden', 'true');

      const meta = document.createElement('span');
      meta.className = 'picker-session-meta';
      const strong = document.createElement('strong');
      strong.textContent = item.name;
      const code = document.createElement('span');
      code.textContent = item.hex;
      meta.append(strong, code);

      btn.append(dot, meta);
      btn.addEventListener('click', () => openColorDetails({ ...item, source: 'photo-picker' }));
      sessionList.appendChild(btn);
    });
  }

  pickerController = initImagePicker({
    canvasEl,
    onImageLoaded: (info) => {
      if (errorBox) errorBox.hidden = true;
      if (emptyState) emptyState.hidden = true;
      if (workspace) workspace.hidden = false;
      if (clearBtn) clearBtn.hidden = false;
      setPickerHasImage(true);
      updateZoomUI(info.zoom);
      renderSessionSamples();
      showToast(`Fotografia carregada (${info.width}×${info.height} px).`);
    },
    onSample: (analysis) => {
      updateReadoutUI('picker', analysis);
      if (saveBtn) saveBtn.disabled = false;
      if (pinBtn) pinBtn.disabled = false;
      if (detailsBtn) detailsBtn.disabled = false;
      if (speakBtn) speakBtn.disabled = false;
    },
    onError: (msg) => {
      if (errorBox && errorText) {
        errorText.textContent = msg;
        errorBox.hidden = false;
      }
      showToast(msg);
    },
  });

  pickerController.setReticleSize(settingsStore.getState().reticleSize);

  takeBtn?.addEventListener('click', () => cameraInput?.click());
  galleryBtn?.addEventListener('click', () => galleryInput?.click());

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await pickerController.loadFile(file);
    event.target.value = '';
  };

  cameraInput?.addEventListener('change', handleFileChange);
  galleryInput?.addEventListener('change', handleFileChange);

  clearBtn?.addEventListener('click', () => {
    pickerController.clearImage();
    updatePanModeUI(false);
    setPickerHasImage(false);
    if (emptyState) emptyState.hidden = false;
    if (workspace) workspace.hidden = true;
    if (clearBtn) clearBtn.hidden = true;
    if (saveBtn) saveBtn.disabled = true;
    if (pinBtn) pinBtn.disabled = true;
    if (detailsBtn) detailsBtn.disabled = true;
    if (speakBtn) speakBtn.disabled = true;
    updateReadoutUI('picker', null);
    renderSessionSamples();
    showToast('Fotografia removida da memória.');
  });

  panModeBtn?.addEventListener('click', () => {
    updatePanModeUI(!panMode);
  });

  // Gestos no canvas: toque para selecionar, arraste com 1 dedo para pan quando ampliado e pinça (2 dedos) para zoom
  const activePointers = new Map();
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let wasPinching = false;
  let isPanDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;

  function getPinchDistance() {
    const pts = Array.from(activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  canvasEl?.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvasEl.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignora quando captura não é suportada.
    }

    if (activePointers.size === 2) {
      pinchStartDist = getPinchDistance();
      pinchStartZoom = pickerController.getState().zoom;
      wasPinching = true;
      isPanDragging = false;
      return;
    }

    if (activePointers.size === 1) {
      wasPinching = false;
      isPanDragging = false;
      dragStartX = lastPointerX = e.clientX;
      dragStartY = lastPointerY = e.clientY;
      if (!panMode && pickerController.getState().zoom <= 1) {
        pickerController.selectAtViewportPoint(e.clientX, e.clientY);
      }
    }
  });

  canvasEl?.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2 && pinchStartDist > 0) {
      const dist = getPinchDistance();
      const targetZoom = pinchStartZoom * (dist / pinchStartDist);
      const nextZoom = pickerController.setZoom(targetZoom);
      updateZoomUI(nextZoom);
      return;
    }

    if (activePointers.size === 1 && !wasPinching) {
      const zoom = pickerController.getState().zoom;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      if (panMode) {
        isPanDragging = true;
        pickerController.panBy(dx, dy);
      } else if (zoom > 1) {
        if (isPanDragging || Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 6) {
          isPanDragging = true;
          if (modePill) {
            modePill.textContent = 'Movendo foto';
            modePill.hidden = false;
          }
          pickerController.panBy(dx, dy);
        }
      } else {
        pickerController.selectAtViewportPoint(e.clientX, e.clientY);
      }
    }
  });

  const handlePointerEnd = (e) => {
    if (!activePointers.has(e.pointerId)) return;

    if (
      e.type === 'pointerup' &&
      activePointers.size === 1 &&
      !wasPinching &&
      !isPanDragging &&
      !panMode &&
      pickerController.getState().zoom > 1
    ) {
      pickerController.selectAtViewportPoint(e.clientX, e.clientY);
    }

    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      pinchStartDist = 0;
    }
    if (activePointers.size === 0) {
      wasPinching = false;
      isPanDragging = false;
      if (modePill && !panMode) {
        modePill.hidden = true;
      }
    }
  };
  canvasEl?.addEventListener('pointerup', handlePointerEnd);
  canvasEl?.addEventListener('pointercancel', handlePointerEnd);

  // Zoom
  zoomRange?.addEventListener('input', () => {
    const z = pickerController.setZoom(Number(zoomRange.value));
    updateZoomUI(z);
  });
  zoomInBtn?.addEventListener('click', () => {
    const z = pickerController.setZoom(pickerController.getState().zoom + 0.5);
    updateZoomUI(z);
  });
  zoomOutBtn?.addEventListener('click', () => {
    const z = pickerController.setZoom(pickerController.getState().zoom - 0.5);
    updateZoomUI(z);
  });
  zoomResetBtn?.addEventListener('click', () => {
    const z = pickerController.setZoom(1);
    updateZoomUI(z);
  });

  // Ajuste fino da mira com movimento contínuo ao segurar (toque, mouse e teclado)
  let nudgeDelayTimer = null;
  let nudgeRepeatTimer = null;
  let activeNudgeBtn = null;
  let activePointerId = null;

  function stopContinuousNudge() {
    if (nudgeDelayTimer !== null) {
      window.clearTimeout(nudgeDelayTimer);
      nudgeDelayTimer = null;
    }
    if (nudgeRepeatTimer !== null) {
      window.clearInterval(nudgeRepeatTimer);
      nudgeRepeatTimer = null;
    }
    if (activeNudgeBtn) {
      activeNudgeBtn.classList.remove('is-holding');
      if (activePointerId !== null && activeNudgeBtn.hasPointerCapture?.(activePointerId)) {
        try {
          activeNudgeBtn.releasePointerCapture(activePointerId);
        } catch {
          // Ignora se a captura já foi encerrada pelo navegador.
        }
      }
      activeNudgeBtn = null;
    }
    activePointerId = null;
  }

  document.querySelectorAll('[data-picker-nudge]').forEach((btn) => {
    const [dx, dy] = btn.getAttribute('data-picker-nudge').split(',').map(Number);

    btn.addEventListener('contextmenu', (e) => e.preventDefault());

    btn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      stopContinuousNudge();

      activeNudgeBtn = btn;
      activePointerId = e.pointerId;
      btn.classList.add('is-holding');

      try {
        btn.setPointerCapture?.(e.pointerId);
      } catch {
        // Fallback seguro quando setPointerCapture não está disponível.
      }

      // Incremento imediato para toque rápido preciso
      pickerController.nudgeCursor(dx, dy, { stepScale: 1 });

      const startedAt = Date.now();
      nudgeDelayTimer = window.setTimeout(() => {
        nudgeDelayTimer = null;
        nudgeRepeatTimer = window.setInterval(() => {
          const heldMs = Date.now() - startedAt;
          const stepScale = heldMs > 700 ? 2.2 : heldMs > 350 ? 1.5 : 1;
          pickerController.nudgeCursor(dx, dy, { stepScale });
        }, 55);
      }, 200);
    });

    btn.addEventListener('pointerup', stopContinuousNudge);
    btn.addEventListener('pointercancel', stopContinuousNudge);
    btn.addEventListener('lostpointercapture', stopContinuousNudge);
    btn.addEventListener('pointerleave', (e) => {
      if (activePointerId !== null && !btn.hasPointerCapture?.(e.pointerId)) {
        stopContinuousNudge();
      }
    });

    // Acessibilidade por teclado (Enter / Espaço) sem duplicar com pointerdown
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        pickerController.nudgeCursor(dx, dy, { stepScale: e.repeat ? 1.5 : 1 });
      }
    });
  });

  window.addEventListener('blur', stopContinuousNudge);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopContinuousNudge();
  });

  saveBtn?.addEventListener('click', async () => {
    const sampleData = pickerController.getState().lastSample;
    if (!sampleData) return;
    try {
      const { sample, deduplicated } = await colorStorage.saveSample({
        ...sampleData,
        source: 'photo-picker',
      });
      showToast(deduplicated ? 'Esta cor já foi salva há instantes.' : `Cor "${sample.name}" salva no histórico.`);
    } catch (err) {
      showToast(err?.message || 'Não foi possível salvar a amostra.');
    }
  });

  pinBtn?.addEventListener('click', () => {
    const pinned = pickerController.addCurrentToSession();
    if (pinned) {
      renderSessionSamples();
      showToast(`Ponto "${pinned.name}" (${pinned.hex}) fixado nesta foto.`);
    }
  });

  compareSessionBtn?.addEventListener('click', () => {
    const items = pickerController.getSessionSamples();
    if (items.length >= 2) {
      openCompareWith(items[0].hex, items[1].hex);
    }
  });

  detailsBtn?.addEventListener('click', () => {
    const sampleData = pickerController.getState().lastSample;
    if (!sampleData) return;
    openColorDetails({ ...sampleData, source: 'photo-picker' });
  });

  speakBtn?.addEventListener('click', () => {
    const sampleData = pickerController.getState().lastSample;
    if (!sampleData) return;
    speakIfEnabled(formatColorSpeech(sampleData));
  });

  window.addEventListener('resize', () => {
    if (router.getCurrentRoute() === 'picker') {
      pickerController.render();
    }
  });
}

/**
 * Configura Histórico, Favoritos, Busca, Filtros e Backup JSON.
 */
function setupHistoryAndBackup() {
  const tabButtons = document.querySelectorAll('[data-history-tab]');
  const panelAll = document.getElementById('panel-history-all');
  const panelFavorites = document.getElementById('panel-history-favorites');
  const favSortWrap = document.getElementById('favorites-sort-wrap');

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeHistoryTab = btn.getAttribute('data-history-tab') || 'all';
      tabButtons.forEach((item) => {
        const active = item.getAttribute('data-history-tab') === activeHistoryTab;
        item.setAttribute('aria-selected', String(active));
        item.classList.toggle('tab-button--active', active);
      });

      const showFav = activeHistoryTab === 'favorites';
      if (panelAll) panelAll.hidden = showFav;
      if (panelFavorites) panelFavorites.hidden = !showFav;
      if (favSortWrap) favSortWrap.hidden = !showFav;

      announce(showFav ? 'Exibindo aba Favoritas' : 'Exibindo aba Todas as cores');
    });
  });

  document.getElementById('history-search-input')?.addEventListener('input', refreshHistoryAndCounts);
  document.getElementById('history-category-select')?.addEventListener('change', refreshHistoryAndCounts);
  document.getElementById('favorites-sort-select')?.addEventListener('change', refreshHistoryAndCounts);

  // Exportar backup JSON
  document.getElementById('btn-export-backup')?.addEventListener('click', async () => {
    try {
      const backup = await colorStorage.exportBackup();
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `coloraid-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast(`Backup exportado com ${backup.count} amostra(s).`);
    } catch (err) {
      showToast(err?.message || 'Não foi possível exportar o backup JSON.');
    }
  });

  // Importar backup JSON (nunca sobrescreve silenciosamente)
  const importInput = document.getElementById('input-import-backup');
  document.getElementById('btn-import-backup')?.addEventListener('click', () => importInput?.click());

  importInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      const text = await file.text();
      const preview = validateBackupPayload(text);
      const existing = await colorStorage.getAllSamples();

      let mode = 'merge';
      if (existing.length > 0) {
        const choice = await openConfirmModal({
          title: 'Importar backup JSON',
          message: `O arquivo contém ${preview.samples.length} amostra(s). Você já possui ${existing.length} cor(es) salva(s). Deseja mesclar sem apagar as existentes ou substituir tudo?`,
          confirmLabel: 'Mesclar (recomendado)',
          secondaryLabel: 'Substituir tudo',
          cancelLabel: 'Cancelar',
        });
        if (choice === 'cancel') return;
        mode = choice === 'secondary' ? 'replace' : 'merge';
      }

      const result = await colorStorage.importBackup(text, { mode });
      showToast(
        mode === 'replace'
          ? `Backup restaurado: ${result.added} amostra(s) importada(s).`
          : `Importação concluída: ${result.added} adicionada(s), ${result.skipped} já existente(s).`
      );
    } catch (err) {
      showToast(err?.message || 'Não foi possível importar o arquivo JSON.');
    }
  });

  // Limpar histórico com confirmação
  document.getElementById('btn-clear-history')?.addEventListener('click', async () => {
    try {
      const existing = await colorStorage.getAllSamples();
      if (existing.length === 0) {
        showToast('O histórico já está vazio.');
        return;
      }

      const choice = await openConfirmModal({
        title: 'Limpar todo o histórico?',
        message: `Esta ação removerá permanentemente todas as ${existing.length} amostra(s) salva(s) (incluindo favoritas) deste dispositivo.`,
        confirmLabel: 'Apagar tudo',
        danger: true,
      });
      if (choice === 'confirm') {
        await colorStorage.clearAllSamples();
        showToast('Histórico local apagado.');
      }
    } catch (err) {
      showToast(err?.message || 'Não foi possível limpar o histórico.');
    }
  });
}

/**
 * Configura eventos da tela de Comparação.
 */
function setupCompareEvents() {
  const inputA = document.getElementById('compare-hex-a');
  const swatchA = document.getElementById('compare-color-a');
  const selectA = document.getElementById('compare-select-a');

  const inputB = document.getElementById('compare-hex-b');
  const swatchB = document.getElementById('compare-color-b');
  const selectB = document.getElementById('compare-select-b');

  function syncPair(swatchEl, textEl, selectEl) {
    swatchEl?.addEventListener('input', () => {
      if (textEl) textEl.value = swatchEl.value.toUpperCase();
      refreshCompareView();
    });
    textEl?.addEventListener('input', () => {
      try {
        const valid = validateHex(textEl.value);
        if (swatchEl) swatchEl.value = valid;
        refreshCompareView();
      } catch {
        // Aguarda digitação completa do código HEX
      }
    });
    selectEl?.addEventListener('change', () => {
      if (!selectEl.value) return;
      if (textEl) textEl.value = selectEl.value;
      if (swatchEl) swatchEl.value = selectEl.value;
      refreshCompareView();
    });
  }

  syncPair(swatchA, inputA, selectA);
  syncPair(swatchB, inputB, selectB);

  document.getElementById('btn-compare-swap')?.addEventListener('click', () => {
    if (!inputA || !inputB || !swatchA || !swatchB) return;
    const temp = inputA.value;
    inputA.value = inputB.value;
    inputB.value = temp;
    try {
      swatchA.value = validateHex(inputA.value);
      swatchB.value = validateHex(inputB.value);
    } catch {
      // Mantém valores digitados
    }
    refreshCompareView();
  });
}

/**
 * Vincula eventos globais (navegação, modal, tema, configurações e Home).
 */
function bindGlobalUIEvents() {
  // Navegação
  document.querySelectorAll('[data-nav-target]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      router.navigate(trigger.getAttribute('data-nav-target'));
    });
  });

  // Botões voltar em Detalhes e Comparação (usa pilha de histórico sem loop)
  document.getElementById('btn-details-back')?.addEventListener('click', () => {
    router.goBack('history');
  });
  document.getElementById('btn-compare-back')?.addEventListener('click', () => {
    router.goBack('history');
  });

  // Modal de confirmação (clique no backdrop, Escape e trap de Tab)
  const modalBackdrop = document.getElementById('confirm-modal');
  modalBackdrop?.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) {
      closeConfirmModal('cancel');
    }
  });
  document.getElementById('btn-modal-cancel')?.addEventListener('click', () => closeConfirmModal('cancel'));
  document.getElementById('btn-modal-secondary')?.addEventListener('click', () => closeConfirmModal('secondary'));
  document.getElementById('btn-modal-confirm')?.addEventListener('click', () => closeConfirmModal('confirm'));
  document.addEventListener('keydown', (e) => {
    if (!modalBackdrop || modalBackdrop.hidden) return;
    if (e.key === 'Escape') {
      closeConfirmModal('cancel');
      return;
    }
    if (e.key === 'Tab') {
      const focusables = Array.from(
        modalBackdrop.querySelectorAll('button:not([hidden]):not([disabled])')
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Tema rápido
  document.getElementById('btn-quick-theme')?.addEventListener('click', () => {
    const next = settingsStore.getState().theme === 'dark' ? 'light' : 'dark';
    updateSetting('theme', next);
    showToast(next === 'dark' ? 'Modo escuro ativado.' : 'Modo claro ativado.');
  });

  // Configurações de tema e mira (inclui o seletor na tela Câmera e na tela Ajustes)
  document.querySelectorAll('[data-setting-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosen = btn.getAttribute('data-setting-theme');
      updateSetting('theme', chosen);
      showToast(chosen === 'dark' ? 'Modo escuro ativado.' : 'Modo claro ativado.');
    });
  });

  document.querySelectorAll('[data-setting-reticle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const size = btn.getAttribute('data-setting-reticle');
      updateSetting('reticleSize', size);
      showToast(`Tamanho da mira definido como ${RETICLE_LABELS[size] || 'Média'}.`);
    });
  });

  document.getElementById('toggle-voice')?.addEventListener('click', () => {
    const next = !settingsStore.getState().voiceEnabled;
    updateSetting('voiceEnabled', next);
    showToast(next ? 'Leitura por voz ativada.' : 'Leitura por voz desativada.');
  });

  document.getElementById('toggle-continuous')?.addEventListener('click', () => {
    const next = !settingsStore.getState().continuousDetection;
    updateSetting('continuousDetection', next);
    showToast(next ? 'Identificação contínua ativada.' : 'Identificação contínua desativada.');
  });

  document.getElementById('btn-demo-voice')?.addEventListener('click', () => {
    speakIfEnabled(formatColorSpeech(analyzeColor('#8A7BC8')));
  });

  document.getElementById('btn-demo-details')?.addEventListener('click', () => {
    openColorDetails(analyzeColor('#8A7BC8'));
  });

  document.getElementById('btn-test-voice')?.addEventListener('click', () => {
    speakIfEnabled('ColorAid pronto para leitura de cores em voz alta.');
  });

  document.getElementById('btn-stop-voice-settings')?.addEventListener('click', () => {
    stopSpeaking();
    showToast('Leitura por voz interrompida.');
  });

  document.getElementById('btn-reset-settings')?.addEventListener('click', () => {
    resetSettings();
    showToast('Configurações restauradas para o padrão.');
  });

  window.addEventListener('hashchange', () => {
    const routeFromHash = parseRouteFromHash(window.location.hash);
    if (routeFromHash !== router.getCurrentRoute()) {
      router.navigate(routeFromHash);
    }
  });
}

function registerServiceWorkerIfApplicable() {
  const isWebProtocol =
    window.location.protocol === 'https:' || window.location.protocol === 'http:';
  if (!isWebProtocol || !('serviceWorker' in navigator)) {
    return;
  }
  const doRegister = () => {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {
      // Falha silenciosa em ambientes sem suporte; app segue funcional.
    });
  };
  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

export async function initApp() {
  const announcerEl = document.getElementById('a11y-announcer');
  initAccessibility((message) => {
    if (!announcerEl) return;
    announcerEl.textContent = '';
    window.requestAnimationFrame(() => {
      announcerEl.textContent = message;
    });
  });

  const initialSettings = initSettings();
  applySettingsToUI(initialSettings);
  settingsStore.subscribe(applySettingsToUI);

  setupCameraModule();
  setupPickerModule();
  setupHistoryAndBackup();
  setupCompareEvents();
  bindGlobalUIEvents();

  try {
    await initColorStorage();
    colorStorage.subscribe(refreshHistoryAndCounts);
    await refreshHistoryAndCounts();
  } catch {
    showToast('Aviso: armazenamento persistente indisponível; usando sessão temporária.');
  }

  router.subscribe(({ current }) => {
    applyRouteToUI(current, { focusMain: true });
  });

  const initialRoute = initNavigation(window.location.hash);
  applyRouteToUI(initialRoute, { focusMain: false });

  registerServiceWorkerIfApplicable();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    initApp();
  });
} else {
  initApp();
}

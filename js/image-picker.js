/**
 * ColorAid — Modo Fotografia / Color Picker (image-picker.js)
 * Carregamento local de fotografias (câmera ou galeria), preservação de proporção e orientação,
 * zoom preciso, mira móvel e amostragem regional via Canvas API sem envio para servidores.
 */

import { analyzeRegion } from './color-engine.js';
import { RETICLE_SAMPLE_PX } from './camera.js';

const MAX_IMAGE_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_PROCESSING_DIMENSION = 2048;         // Limite seguro para memória em Android
export const MAX_ZOOM = 10;
const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

/**
 * Valida um arquivo de imagem antes de carregá-lo localmente.
 */
export function validateImageFile(file, { maxSizeBytes = MAX_IMAGE_FILE_BYTES } = {}) {
  if (!file || typeof file !== 'object') {
    return { valid: false, reason: 'Nenhum arquivo selecionado.' };
  }
  if (typeof file.size === 'number' && file.size <= 0) {
    return {
      valid: false,
      reason: 'O arquivo selecionado está vazio ou corrompido.',
    };
  }
  const hasMime = typeof file.type === 'string' && file.type.trim().length > 0;
  if (hasMime && !file.type.startsWith('image/')) {
    return {
      valid: false,
      reason: 'Formato não suportado. Escolha uma fotografia (JPG, PNG, WebP ou similar).',
    };
  }
  if (!hasMime && typeof file.name === 'string' && file.name && !IMAGE_EXTENSION_RE.test(file.name)) {
    return {
      valid: false,
      reason: 'Extensão de arquivo não reconhecida como imagem. Use JPG, PNG ou WebP.',
    };
  }
  if (typeof file.size === 'number' && file.size > maxSizeBytes) {
    return {
      valid: false,
      reason: 'A imagem selecionada é muito grande (acima de 25 MB). Escolha uma foto menor.',
    };
  }
  return { valid: true, reason: null };
}

/**
 * Converte coordenadas da área exibida (incluindo zoom e deslocamento) para coordenadas
 * exatas nos pixels da imagem original preservando a proporção.
 * Função pura e testável independentemente do DOM.
 */
export function mapViewportToImageCoords({
  pointerX,
  pointerY,
  viewportWidth,
  viewportHeight,
  imageWidth,
  imageHeight,
  zoom = 1,
  panX = 0,
  panY = 0,
}) {
  if (viewportWidth <= 0 || viewportHeight <= 0 || imageWidth <= 0 || imageHeight <= 0) {
    return { x: 0, y: 0, inside: false };
  }

  const baseScale = Math.min(viewportWidth / imageWidth, viewportHeight / imageHeight);
  const scale = baseScale * zoom;
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;
  const offsetX = (viewportWidth - drawWidth) / 2 + panX;
  const offsetY = (viewportHeight - drawHeight) / 2 + panY;

  const rawX = (pointerX - offsetX) / scale;
  const rawY = (pointerY - offsetY) / scale;
  const inside = rawX >= 0 && rawX <= imageWidth && rawY >= 0 && rawY <= imageHeight;

  return {
    x: Math.max(0, Math.min(imageWidth - 1, Math.round(rawX))),
    y: Math.max(0, Math.min(imageHeight - 1, Math.round(rawY))),
    inside,
  };
}

/**
 * Converte coordenadas nos pixels da imagem original para a posição na tela exibida.
 */
export function mapImageToViewportCoords({
  imageX,
  imageY,
  viewportWidth,
  viewportHeight,
  imageWidth,
  imageHeight,
  zoom = 1,
  panX = 0,
  panY = 0,
}) {
  const baseScale = Math.min(viewportWidth / imageWidth, viewportHeight / imageHeight);
  const scale = baseScale * zoom;
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;
  const offsetX = (viewportWidth - drawWidth) / 2 + panX;
  const offsetY = (viewportHeight - drawHeight) / 2 + panY;

  return {
    x: offsetX + imageX * scale,
    y: offsetY + imageY * scale,
    scale,
    drawWidth,
    drawHeight,
    offsetX,
    offsetY,
  };
}

/**
 * Carrega imagem respeitando orientação EXIF quando suportado por createImageBitmap.
 */
async function decodeImageFile(file) {
  if (typeof globalThis.createImageBitmap === 'function') {
    try {
      const bitmap = await globalThis.createImageBitmap(file, {
        imageOrientation: 'from-image',
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Recua para HTMLImageElement se createImageBitmap falhar no formato
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler a imagem selecionada.'));
    };
    img.src = url;
  });
}

/**
 * Cria o controlador completo do modo Fotografia / Color Picker.
 */
export function createImagePickerController({
  canvasEl,
  onSample,
  onImageLoaded,
  onError,
} = {}) {
  // Canvas oculto preserva os pixels originais da imagem (sem mira/overlay desenhado por cima).
  const sourceCanvas =
    typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const sourceCtx = sourceCanvas
    ? sourceCanvas.getContext('2d', { willReadFrequently: true })
    : null;

  let hasImage = false;
  let imageWidth = 0;
  let imageHeight = 0;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let cursorX = 0;
  let cursorY = 0;
  let reticleSize = 'medium';
  let lastSample = null;
  let sessionSamples = [];

  function clampPan(vpW, vpH) {
    if (!hasImage || zoom <= 1) {
      panX = 0;
      panY = 0;
      return;
    }
    const baseScale = Math.min(vpW / imageWidth, vpH / imageHeight);
    const drawW = imageWidth * baseScale * zoom;
    const drawH = imageHeight * baseScale * zoom;
    const maxPanX = drawW > vpW ? (drawW - vpW) / 2 + 24 : 0;
    const maxPanY = drawH > vpH ? (drawH - vpH) / 2 + 24 : 0;
    panX = Math.max(-maxPanX, Math.min(maxPanX, panX));
    panY = Math.max(-maxPanY, Math.min(maxPanY, panY));
  }

  function render() {
    if (!canvasEl || !hasImage || !sourceCanvas) {
      return;
    }

    const rect = canvasEl.getBoundingClientRect();
    const vpW = Math.max(1, Math.round(rect.width || 320));
    const vpH = Math.max(1, Math.round(rect.height || 260));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvasEl.width !== Math.round(vpW * dpr) || canvasEl.height !== Math.round(vpH * dpr)) {
      canvasEl.width = Math.round(vpW * dpr);
      canvasEl.height = Math.round(vpH * dpr);
    }

    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, vpW, vpH);

    clampPan(vpW, vpH);

    const mapped = mapImageToViewportCoords({
      imageX: cursorX,
      imageY: cursorY,
      viewportWidth: vpW,
      viewportHeight: vpH,
      imageWidth,
      imageHeight,
      zoom,
      panX,
      panY,
    });

    ctx.imageSmoothingEnabled = zoom < 3;
    ctx.drawImage(
      sourceCanvas,
      mapped.offsetX,
      mapped.offsetY,
      mapped.drawWidth,
      mapped.drawHeight
    );

    // Desenha mira móvel com duplo contorno (preto + branco) para visibilidade em qualquer cor
    const visualRadius = reticleSize === 'small' ? 12 : reticleSize === 'large' ? 24 : 18;
    ctx.beginPath();
    ctx.arc(mapped.x, mapped.y, visualRadius + 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(mapped.x, mapped.y, visualRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(mapped.x, mapped.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  function sampleAtCursor() {
    if (!hasImage || !sourceCtx) {
      return null;
    }

    const desiredSize = RETICLE_SAMPLE_PX[reticleSize] || RETICLE_SAMPLE_PX.medium;
    const regionSize = Math.max(3, Math.min(desiredSize, imageWidth, imageHeight));
    const half = Math.floor(regionSize / 2);
    const sx = Math.max(0, Math.min(imageWidth - regionSize, Math.round(cursorX - half)));
    const sy = Math.max(0, Math.min(imageHeight - regionSize, Math.round(cursorY - half)));

    try {
      const imageData = sourceCtx.getImageData(sx, sy, regionSize, regionSize);
      const analysis = analyzeRegion(imageData, { circular: true });
      lastSample = {
        ...analysis,
        position: { x: cursorX, y: cursorY },
      };
      onSample?.(lastSample);
      return lastSample;
    } catch {
      return null;
    }
  }

  function selectAtViewportPoint(clientX, clientY) {
    if (!hasImage || !canvasEl) {
      return null;
    }
    const rect = canvasEl.getBoundingClientRect();
    const vpW = Math.max(1, Math.round(rect.width || 320));
    const vpH = Math.max(1, Math.round(rect.height || 260));
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;

    clampPan(vpW, vpH);

    const coords = mapViewportToImageCoords({
      pointerX,
      pointerY,
      viewportWidth: vpW,
      viewportHeight: vpH,
      imageWidth,
      imageHeight,
      zoom,
      panX,
      panY,
    });

    cursorX = coords.x;
    cursorY = coords.y;
    render();
    return sampleAtCursor();
  }

  return {
    async loadFile(file) {
      const check = validateImageFile(file);
      if (!check.valid) {
        onError?.(check.reason);
        return false;
      }

      try {
        const decoded = await decodeImageFile(file);
        try {
          if (!decoded.width || !decoded.height) {
            throw new Error('Imagem inválida ou com dimensões zeradas.');
          }
          const longest = Math.max(decoded.width, decoded.height);
          const scale = longest > MAX_PROCESSING_DIMENSION ? MAX_PROCESSING_DIMENSION / longest : 1;

          imageWidth = Math.max(1, Math.round(decoded.width * scale));
          imageHeight = Math.max(1, Math.round(decoded.height * scale));

          sourceCanvas.width = imageWidth;
          sourceCanvas.height = imageHeight;
          sourceCtx.clearRect(0, 0, imageWidth, imageHeight);
          sourceCtx.drawImage(decoded.source, 0, 0, imageWidth, imageHeight);
        } finally {
          decoded.cleanup();
        }

        hasImage = true;
        zoom = 1;
        panX = 0;
        panY = 0;
        cursorX = Math.floor(imageWidth / 2);
        cursorY = Math.floor(imageHeight / 2);
        sessionSamples = [];

        onImageLoaded?.({
          width: imageWidth,
          height: imageHeight,
          zoom,
          fileName: file.name || 'Fotografia',
        });

        render();
        sampleAtCursor();
        return true;
      } catch (err) {
        onError?.(err?.message || 'Erro ao carregar a fotografia.');
        return false;
      }
    },

    /**
     * Carrega uma imagem diretamente de um canvas (ex.: frame congelado da aba Câmera)
     * sem exigir salvamento na galeria.
     */
    loadFromCanvas(inputCanvas, label = 'Frame da câmera') {
      if (!inputCanvas || !inputCanvas.width || !inputCanvas.height || !sourceCanvas || !sourceCtx) {
        onError?.('Nenhuma imagem congelada disponível para transferir.');
        return false;
      }

      try {
        const longest = Math.max(inputCanvas.width, inputCanvas.height);
        const scale = longest > MAX_PROCESSING_DIMENSION ? MAX_PROCESSING_DIMENSION / longest : 1;

        imageWidth = Math.max(1, Math.round(inputCanvas.width * scale));
        imageHeight = Math.max(1, Math.round(inputCanvas.height * scale));

        sourceCanvas.width = imageWidth;
        sourceCanvas.height = imageHeight;
        sourceCtx.clearRect(0, 0, imageWidth, imageHeight);
        sourceCtx.drawImage(inputCanvas, 0, 0, imageWidth, imageHeight);

        hasImage = true;
        zoom = 1;
        panX = 0;
        panY = 0;
        cursorX = Math.floor(imageWidth / 2);
        cursorY = Math.floor(imageHeight / 2);
        sessionSamples = [];

        onImageLoaded?.({
          width: imageWidth,
          height: imageHeight,
          zoom,
          fileName: label,
        });

        render();
        sampleAtCursor();
        return true;
      } catch (err) {
        onError?.(err?.message || 'Erro ao transferir o frame da câmera.');
        return false;
      }
    },

    selectAtViewportPoint,

    nudgeCursor(dx, dy, { stepScale = 1 } = {}) {
      if (!hasImage) return null;
      const baseStep = Math.max(1, Math.round((6 * stepScale) / zoom));
      cursorX = Math.max(0, Math.min(imageWidth - 1, cursorX + dx * baseStep));
      cursorY = Math.max(0, Math.min(imageHeight - 1, cursorY + dy * baseStep));
      render();
      return sampleAtCursor();
    },

    setZoom(nextZoom) {
      if (!hasImage) return zoom;
      const prevZoom = zoom;
      const clamped = Math.max(1, Math.min(MAX_ZOOM, Number(nextZoom) || 1));
      zoom = Number(clamped.toFixed(2));
      if (zoom <= 1) {
        panX = 0;
        panY = 0;
      } else if (prevZoom > 0 && zoom !== prevZoom) {
        const ratio = zoom / prevZoom;
        panX *= ratio;
        panY *= ratio;
      }
      render();
      return zoom;
    },

    panBy(dx, dy) {
      if (!hasImage || zoom <= 1) return;
      panX += dx;
      panY += dy;
      render();
    },

    setReticleSize(size) {
      if (RETICLE_SAMPLE_PX[size]) {
        reticleSize = size;
        if (hasImage) {
          render();
          sampleAtCursor();
        }
      }
    },

    addCurrentToSession() {
      if (!lastSample) return null;
      const entry = {
        ...lastSample,
        sessionId: `pick-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      sessionSamples = [entry, ...sessionSamples].slice(0, 12);
      return entry;
    },

    getSessionSamples() {
      return sessionSamples.slice();
    },

    clearImage() {
      hasImage = false;
      imageWidth = 0;
      imageHeight = 0;
      zoom = 1;
      panX = 0;
      panY = 0;
      lastSample = null;
      sessionSamples = [];
      if (sourceCanvas) {
        sourceCanvas.width = 0;
        sourceCanvas.height = 0;
      }
    },

    render,

    getState() {
      return {
        hasImage,
        imageWidth,
        imageHeight,
        zoom,
        cursorX,
        cursorY,
        lastSample,
        sessionSamples: sessionSamples.slice(),
      };
    },
  };
}

export function initImagePicker(config) {
  return createImagePickerController(config);
}

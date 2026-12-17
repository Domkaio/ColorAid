/**
 * ColorAid — Modo Câmera ao Vivo (camera.js)
 * Captura local via MediaDevices API + Canvas API com amostragem regional robusta (mediana).
 * Protegido contra race conditions (token de geração), espera por loadedmetadata e encerramento
 * automático em revogação de track (ended), troca de tela ou segundo plano.
 */

import { analyzeRegion } from './color-engine.js';

export const RETICLE_SAMPLE_PX = Object.freeze({
  small: 11,
  medium: 21,
  large: 35,
});

const DEFAULT_SAMPLE_INTERVAL_MS = 220;
const METADATA_WAIT_TIMEOUT_MS = 3000;

/**
 * Traduz erros nativos de câmera em mensagens claras para o usuário.
 */
export function classifyCameraError(error) {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    return {
      code: 'insecure-context',
      message:
        'A câmera exige um contexto seguro (HTTPS ou localhost). Abra o ColorAid em uma conexão segura para ativá-la.',
    };
  }

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      code: 'unsupported',
      message:
        'Este navegador não oferece suporte ao acesso à câmera. Tente usar um navegador Android moderno ou o modo Fotografia.',
    };
  }

  const name = error?.name || '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return {
        code: 'permission-denied',
        message:
          'Permissão de câmera negada. Autorize o uso da câmera nas configurações do navegador para usar o modo ao vivo.',
      };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        code: 'not-found',
        message:
          'Nenhuma câmera foi encontrada neste dispositivo. Você ainda pode identificar cores pelo modo Fotografia.',
      };
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        code: 'in-use',
        message:
          'A câmera parece estar ocupada por outro aplicativo. Feche outros apps que usem a câmera e tente novamente.',
      };
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return {
        code: 'overconstrained',
        message:
          'A câmera solicitada não está disponível com essa configuração. Tentando câmera padrão.',
      };
    default:
      return {
        code: 'unknown',
        message:
          'Não foi possível iniciar a transmissão da câmera. Verifique as permissões e tente novamente.',
      };
  }
}

function stopMediaStream(mediaStream) {
  if (!mediaStream) return;
  mediaStream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Ignora track já encerrada.
    }
  });
}

function waitForVideoMetadata(videoEl, timeoutMs = METADATA_WAIT_TIMEOUT_MS) {
  if (!videoEl || (videoEl.videoWidth > 0 && videoEl.videoHeight > 0)) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      videoEl.removeEventListener('loadedmetadata', finish);
      window.clearTimeout(timer);
      resolve();
    };
    videoEl.addEventListener('loadedmetadata', finish, { once: true });
    const timer = window.setTimeout(finish, timeoutMs);
  });
}

/**
 * Cria o controlador da câmera ao vivo.
 */
export function createCameraController({
  videoEl,
  freezeCanvasEl = null,
  onSample,
  onStateChange,
  onError,
  sampleIntervalMs = DEFAULT_SAMPLE_INTERVAL_MS,
} = {}) {
  let stream = null;
  let timerId = null;
  let initialSampleTimerId = null;
  let startToken = 0; // Previne race conditions entre start(), stop() e switchCamera()
  let active = false;
  let frozen = false;
  let hasFrozenFrame = false;
  let facingMode = 'environment';
  let reticleSize = 'medium';
  let continuous = true;
  let availableCameras = 0;
  let lastSample = null;

  // Canvas offscreen pequeno: processa apenas a região da mira, nunca o quadro inteiro.
  const sampleCanvas =
    typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const sampleCtx = sampleCanvas
    ? sampleCanvas.getContext('2d', { willReadFrequently: true })
    : null;

  function emitState() {
    if (typeof onStateChange === 'function') {
      onStateChange({
        active,
        frozen,
        hasFrozenFrame,
        facingMode,
        reticleSize,
        continuous,
        canSwitch: availableCameras > 1,
        lastSample,
      });
    }
  }

  function clearFrozenFrame() {
    hasFrozenFrame = false;
    if (freezeCanvasEl) {
      freezeCanvasEl.hidden = true;
      freezeCanvasEl.width = 0;
      freezeCanvasEl.height = 0;
    }
  }

  function captureFrozenFrame() {
    if (!freezeCanvasEl || !videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
      return false;
    }
    try {
      freezeCanvasEl.width = videoEl.videoWidth;
      freezeCanvasEl.height = videoEl.videoHeight;
      const ctx = freezeCanvasEl.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(videoEl, 0, 0, videoEl.videoWidth, videoEl.videoHeight);
      freezeCanvasEl.hidden = false;
      hasFrozenFrame = true;
      return true;
    } catch {
      return false;
    }
  }

  function stopSamplingLoop() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    if (initialSampleTimerId !== null) {
      window.clearTimeout(initialSampleTimerId);
      initialSampleTimerId = null;
    }
  }

  function sampleCenterRegion() {
    if (!active || frozen || !videoEl || !sampleCanvas || !sampleCtx) {
      return null;
    }

    const vw = videoEl.videoWidth;
    const vh = videoEl.videoHeight;
    if (!vw || !vh) {
      return null;
    }

    const desiredSize = RETICLE_SAMPLE_PX[reticleSize] || RETICLE_SAMPLE_PX.medium;
    const regionSize = Math.max(5, Math.min(desiredSize, vw, vh));
    const sx = Math.floor((vw - regionSize) / 2);
    const sy = Math.floor((vh - regionSize) / 2);

    if (sampleCanvas.width !== regionSize || sampleCanvas.height !== regionSize) {
      sampleCanvas.width = regionSize;
      sampleCanvas.height = regionSize;
    }

    try {
      sampleCtx.drawImage(videoEl, sx, sy, regionSize, regionSize, 0, 0, regionSize, regionSize);
      const imageData = sampleCtx.getImageData(0, 0, regionSize, regionSize);
      const analysis = analyzeRegion(imageData, { circular: true });
      lastSample = analysis;
      if (typeof onSample === 'function') {
        onSample(analysis);
      }
      return analysis;
    } catch {
      return null;
    }
  }

  function startSamplingLoop() {
    stopSamplingLoop();
    if (!active || frozen || !continuous) {
      return;
    }
    sampleCenterRegion();
    timerId = window.setInterval(sampleCenterRegion, sampleIntervalMs);
  }

  async function refreshAvailableCameras() {
    if (!navigator.mediaDevices?.enumerateDevices) {
      availableCameras = 0;
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      availableCameras = devices.filter((d) => d.kind === 'videoinput').length;
    } catch {
      availableCameras = 0;
    }
  }

  function stopTracks() {
    stopMediaStream(stream);
    stream = null;
    if (videoEl) {
      videoEl.pause();
      videoEl.srcObject = null;
    }
  }

  async function requestStream(preferredFacing) {
    const primaryConstraints = {
      audio: false,
      video: {
        facingMode: { ideal: preferredFacing },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    };

    try {
      return await navigator.mediaDevices.getUserMedia(primaryConstraints);
    } catch (err) {
      if (err?.name === 'OverconstrainedError' || err?.name === 'ConstraintNotSatisfiedError') {
        return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      }
      throw err;
    }
  }

  function stopInternal() {
    startToken += 1;
    stopSamplingLoop();
    clearFrozenFrame();
    stopTracks();
    active = false;
    frozen = false;
    emitState();
  }

  return {
    async start(options = {}) {
      if (options.reticleSize && RETICLE_SAMPLE_PX[options.reticleSize]) {
        reticleSize = options.reticleSize;
      }
      if (typeof options.continuous === 'boolean') {
        continuous = options.continuous;
      }
      if (options.facingMode === 'user' || options.facingMode === 'environment') {
        facingMode = options.facingMode;
      }

      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        onError?.(classifyCameraError(null));
        return false;
      }

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        onError?.(classifyCameraError(null));
        return false;
      }

      const myToken = ++startToken;
      stopSamplingLoop();
      clearFrozenFrame();
      stopTracks();

      let candidateStream = null;
      try {
        candidateStream = await requestStream(facingMode);

        // Se stop() ou outro start() ocorreu enquanto aguardava permissão, descarta a stream imediatamente
        if (myToken !== startToken) {
          stopMediaStream(candidateStream);
          return false;
        }

        stream = candidateStream;
        const [videoTrack] = stream.getVideoTracks();
        if (videoTrack) {
          videoTrack.addEventListener(
            'ended',
            () => {
              if (myToken === startToken && active) {
                stopInternal();
                onError?.({
                  code: 'track-ended',
                  message: 'A transmissão da câmera foi interrompida pelo sistema.',
                });
              }
            },
            { once: true }
          );
        }

        if (videoEl) {
          videoEl.srcObject = stream;
          videoEl.setAttribute('playsinline', '');
          videoEl.muted = true;
          await videoEl.play();
          await waitForVideoMetadata(videoEl);
        }

        if (myToken !== startToken) {
          stopTracks();
          return false;
        }

        active = true;
        frozen = false;
        await refreshAvailableCameras();

        if (myToken !== startToken) {
          stopTracks();
          active = false;
          return false;
        }

        emitState();

        if (continuous) {
          startSamplingLoop();
        } else {
          initialSampleTimerId = window.setTimeout(() => {
            initialSampleTimerId = null;
            sampleCenterRegion();
          }, 120);
        }
        return true;
      } catch (err) {
        stopMediaStream(candidateStream);
        if (myToken !== startToken) {
          return false;
        }
        active = false;
        frozen = false;
        stopTracks();
        emitState();
        onError?.(classifyCameraError(err));
        return false;
      }
    },

    stop: stopInternal,

    toggleFreeze() {
      if (!active) {
        return false;
      }
      frozen = !frozen;
      if (frozen) {
        stopSamplingLoop();
        captureFrozenFrame();
        videoEl?.pause();
      } else {
        clearFrozenFrame();
        videoEl?.play().catch(() => {});
        if (continuous) {
          startSamplingLoop();
        }
      }
      emitState();
      return frozen;
    },

    getFrozenFrameCanvas() {
      return hasFrozenFrame && freezeCanvasEl ? freezeCanvasEl : null;
    },

    captureOnce() {
      if (!active) {
        return null;
      }
      const wasFrozen = frozen;
      frozen = false;
      const result = sampleCenterRegion();
      frozen = wasFrozen;
      emitState();
      return result;
    },

    async switchCamera() {
      if (!active) {
        return false;
      }
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      return this.start({ facingMode, reticleSize, continuous });
    },

    setReticleSize(size) {
      if (RETICLE_SAMPLE_PX[size]) {
        reticleSize = size;
        if (active && !frozen) {
          sampleCenterRegion();
        }
        emitState();
      }
    },

    setContinuous(enabled) {
      continuous = Boolean(enabled);
      if (active && !frozen) {
        if (continuous) {
          startSamplingLoop();
        } else {
          stopSamplingLoop();
        }
      }
      emitState();
    },

    getState() {
      return {
        active,
        frozen,
        hasFrozenFrame,
        facingMode,
        reticleSize,
        continuous,
        canSwitch: availableCameras > 1,
        lastSample,
      };
    },
  };
}

export function initCamera(config) {
  return createCameraController(config);
}

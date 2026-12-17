/**
 * ColorAid — Motor de Processamento e Análise de Cores (color-engine.js)
 * Funções puras e independentes de interface:
 * - Amostragem robusta por mediana de uma região de pixels (sem filtros artificiais).
 * - Análise técnica completa (HEX, RGB, HSL, HSV, CMYK aproximado, CIELAB, luminância, contraste, temperatura).
 * - Comparação perceptual entre duas cores (Delta E 2000, contraste WCAG e diferenças cromáticas).
 */

import {
  convertColor,
  deltaE2000,
  getContrastRatio,
  getRelativeLuminance,
  rgbToLab,
  validateRgb,
} from './color-converter.js';
import { identifyColorName } from './color-names.js';

const WHITE_RGB = Object.freeze({ r: 255, g: 255, b: 255 });
const BLACK_RGB = Object.freeze({ r: 0, g: 0, b: 0 });

/**
 * Calcula a mediana de um array numérico não vazio.
 */
function medianOf(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Calcula a cor representativa de uma região de pixels (ImageData ou { data, width, height })
 * usando a mediana independente por canal RGB dentro de uma máscara circular (padrão) ou retangular.
 * Preserva os valores originais dos pixels sem aplicar filtros ou correções automáticas.
 *
 * Limitação conhecida: em regiões com cores misturadas (ex.: bordas ou estampas),
 * a mediana independente por canal R, G e B pode produzir uma combinação RGB que não
 * corresponde literalmente a um único pixel original da amostra.
 */
export function sampleRegionFromImageData(imageData, { circular = true } = {}) {
  if (
    !imageData ||
    !imageData.data ||
    typeof imageData.data.length !== 'number' ||
    typeof imageData.width !== 'number' ||
    typeof imageData.height !== 'number' ||
    !Number.isInteger(imageData.width) ||
    !Number.isInteger(imageData.height) ||
    imageData.width <= 0 ||
    imageData.height <= 0
  ) {
    throw new TypeError('ImageData inválido para amostragem de cor.');
  }

  const { data, width, height } = imageData;
  const expectedLength = width * height * 4;
  if (data.length < expectedLength) {
    throw new RangeError(
      `Buffer de pixels incompleto: esperado ao menos ${expectedLength} bytes, recebido ${data.length}.`
    );
  }
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const radius = Math.min(width, height) / 2;
  const radiusSq = radius * radius;

  const reds = [];
  const greens = [];
  const blues = [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (circular && width > 2 && height > 2) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy > radiusSq) {
          continue;
        }
      }
      const idx = (y * width + x) * 4;
      const alpha = data[idx + 3];
      if (alpha < 128) {
        continue;
      }
      reds.push(data[idx]);
      greens.push(data[idx + 1]);
      blues.push(data[idx + 2]);
    }
  }

  if (reds.length === 0) {
    throw new RangeError('Nenhum pixel opaco encontrado na região amostrada.');
  }

  const rgb = {
    r: medianOf(reds),
    g: medianOf(greens),
    b: medianOf(blues),
  };

  return {
    rgb,
    pixelCount: reds.length,
    method: 'mediana',
  };
}

/**
 * Classifica a temperatura cromática aproximada da cor com base em HSL (quente/fria/neutra).
 * Nota: trata-se de classificação perceptiva/cromática aproximada, NÃO temperatura física em Kelvin.
 */
export function classifyTemperature(hsl) {
  if (hsl.s < 10 || hsl.l <= 8 || hsl.l >= 94) {
    return {
      code: 'neutral',
      label: 'Neutra',
      isPhysicalKelvin: false,
      detail: 'Sem predominância cromática quente ou fria (classificação aproximada por HSL, não Kelvin).',
    };
  }

  const h = hsl.h;
  if (h >= 330 || h < 65) {
    return {
      code: 'warm',
      label: 'Quente',
      isPhysicalKelvin: false,
      detail: 'Associada a tons de vermelho, laranja ou amarelo (classificação cromática por HSL, não Kelvin).',
    };
  }
  if (h >= 150 && h < 285) {
    return {
      code: 'cool',
      label: 'Fria',
      isPhysicalKelvin: false,
      detail: 'Associada a tons de ciano, azul ou violeta (classificação cromática por HSL, não Kelvin).',
    };
  }
  if (h >= 65 && h < 150) {
    return {
      code: 'cool-neutral',
      label: 'Neutra-fria',
      isPhysicalKelvin: false,
      detail: 'Faixa de transição entre amarelo e verde (classificação cromática por HSL, não Kelvin).',
    };
  }
  return {
    code: 'warm-neutral',
    label: 'Neutra-quente',
    isPhysicalKelvin: false,
    detail: 'Faixa de transição entre violeta e magenta (classificação cromática por HSL, não Kelvin).',
  };
}

/**
 * Classifica uma razão de contraste segundo critérios WCAG 2.1.
 */
export function classifyWcagContrast(ratio) {
  if (ratio >= 7) {
    return { level: 'AAA', label: 'Excelente (AAA)' };
  }
  if (ratio >= 4.5) {
    return { level: 'AA', label: 'Adequado (AA)' };
  }
  if (ratio >= 3) {
    return { level: 'AA-large', label: 'Apenas texto grande (AA)' };
  }
  return { level: 'fail', label: 'Baixo contraste' };
}

/**
 * Classifica o tom conciso da cor a partir de HSL e categoria para exibição estável
 * durante a amostragem em tempo real (formato "Família · Tom").
 */
export function formatFamilyAndTone(hsl, category) {
  let tone = 'Médio';
  if (category === 'Branco') {
    tone = hsl.l >= 96 ? 'Puro' : 'Suave';
  } else if (category === 'Preto') {
    tone = hsl.l <= 6 ? 'Puro' : 'Suave';
  } else if (hsl.l <= 34) {
    tone = 'Escuro';
  } else if (hsl.l >= 72) {
    tone = 'Claro';
  } else if (hsl.s >= 72 && hsl.l > 34 && hsl.l < 72) {
    tone = 'Vivo';
  } else if (hsl.s <= 22) {
    tone = 'Suave';
  }

  return {
    tone,
    shortLabel: `${category} · ${tone}`,
  };
}

/**
 * Executa a análise completa de uma cor ({ r, g, b } ou string HEX).
 */
export function analyzeColor(input) {
  const converted = convertColor(input);
  const identification = identifyColorName(converted.rgb);
  const { tone, shortLabel } = formatFamilyAndTone(converted.hsl, identification.category);
  const relativeLuminance = getRelativeLuminance(converted.rgb);
  const contrastWithWhite = getContrastRatio(converted.rgb, WHITE_RGB);
  const contrastWithBlack = getContrastRatio(converted.rgb, BLACK_RGB);

  const recommendedText =
    contrastWithBlack >= contrastWithWhite
      ? { hex: '#000000', label: 'Texto preto', ratio: contrastWithBlack }
      : { hex: '#FFFFFF', label: 'Texto branco', ratio: contrastWithWhite };

  const temperature = classifyTemperature(converted.hsl);

  return {
    ...converted,
    name: identification.name,
    category: identification.category,
    tone,
    shortLabel,
    description: identification.description,
    deltaE: identification.deltaE,
    confidence: identification.confidence,
    approximate: identification.approximate,
    ambiguous: identification.ambiguous,
    alternativeName: identification.alternativeName,
    topMatches: identification.topMatches,
    luminance: {
      relative: Number(relativeLuminance.toFixed(4)),
      percent: Math.round(relativeLuminance * 100),
    },
    contrast: {
      white: contrastWithWhite,
      black: contrastWithBlack,
      recommendedText,
      wcagOnRecommended: classifyWcagContrast(recommendedText.ratio),
    },
    temperature,
  };
}

/**
 * Atalho completo: extrai cor representativa de ImageData e executa analyzeColor.
 */
export function analyzeRegion(imageData, options = {}) {
  const sample = sampleRegionFromImageData(imageData, options);
  const analysis = analyzeColor(sample.rgb);
  return {
    ...analysis,
    sampling: {
      pixelCount: sample.pixelCount,
      method: sample.method,
    },
  };
}

/**
 * Compara duas cores (RGB ou HEX) retornando distância perceptual Delta E 2000,
 * razão de contraste WCAG e diferenças explicadas em texto acessível.
 */
export function compareColors(inputA, inputB) {
  const colorA = analyzeColor(inputA);
  const colorB = analyzeColor(inputB);

  const labA = rgbToLab(validateRgb(colorA.rgb));
  const labB = rgbToLab(validateRgb(colorB.rgb));
  const deltaE = Number(deltaE2000(labA, labB).toFixed(2));
  const contrastRatio = getContrastRatio(colorA.rgb, colorB.rgb);
  const wcag = classifyWcagContrast(contrastRatio);

  const rawHueDiff = Math.abs(colorA.hsl.h - colorB.hsl.h);
  const hueDiff = Math.min(rawHueDiff, 360 - rawHueDiff);
  const lightnessDiff = colorB.hsl.l - colorA.hsl.l;
  const saturationDiff = colorB.hsl.s - colorA.hsl.s;

  let similarityLabel = 'Cores bem distintas';
  if (deltaE < 2) {
    similarityLabel = 'Praticamente idênticas';
  } else if (deltaE < 6) {
    similarityLabel = 'Muito próximas';
  } else if (deltaE < 15) {
    similarityLabel = 'Semelhantes com diferença visível';
  } else if (deltaE < 35) {
    similarityLabel = 'Moderadamente diferentes';
  }

  const lightnessNote =
    Math.abs(lightnessDiff) <= 5
      ? 'Luminosidade semelhante.'
      : lightnessDiff > 0
        ? `A segunda cor é mais clara (+${Math.abs(lightnessDiff)}% de luminosidade).`
        : `A segunda cor é mais escura (-${Math.abs(lightnessDiff)}% de luminosidade).`;

  const categoryNote =
    colorA.category === colorB.category
      ? `Ambas pertencem à família ${colorA.category}.`
      : `Famílias diferentes: ${colorA.category} e ${colorB.category}.`;

  return {
    colorA,
    colorB,
    deltaE,
    contrastRatio,
    wcag,
    hueDiff,
    lightnessDiff,
    saturationDiff,
    similarityLabel,
    summary: `${similarityLabel} (ΔE 2000: ${deltaE}). ${categoryNote} ${lightnessNote}`,
  };
}

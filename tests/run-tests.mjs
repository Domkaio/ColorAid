/**
 * ColorAid — Suíte de Testes Automatizados (sem dependências externas)
 * Executar com: node tests/run-tests.mjs
 */

import assert from 'node:assert/strict';

import {
  validateRgb,
  validateHex,
  rgbToHex,
  hexToRgb,
  rgbToHsl,
  hslToRgb,
  rgbToHsv,
  hsvToRgb,
  rgbToCmyk,
  xyzToLab,
  rgbToLab,
  deltaE2000,
  getRelativeLuminance,
  getContrastRatio,
  convertColor,
} from '../js/color-converter.js';

import { identifyColorName, COLOR_PALETTE, HEURISTIC_THRESHOLDS } from '../js/color-names.js';
import {
  sampleRegionFromImageData,
  analyzeColor,
  analyzeRegion,
  compareColors,
  formatFamilyAndTone,
} from '../js/color-engine.js';
import {
  createColorStorage,
  createMemoryStorageAdapter,
  validateBackupPayload,
  MAX_BACKUP_SAMPLES,
} from '../js/color-storage.js';
import { createFavoritesService } from '../js/favorites.js';
import { createSettingsStore, DEFAULT_SETTINGS, sanitizeSettings } from '../js/settings.js';
import { createRouter, parseRouteFromHash, ROUTES } from '../js/navigation.js';
import { isSpeechSupported, speakText, initAccessibility, announce } from '../js/accessibility.js';
import {
  validateImageFile,
  mapViewportToImageCoords,
  mapImageToViewportCoords,
  MAX_ZOOM,
} from '../js/image-picker.js';
import { classifyCameraError } from '../js/camera.js';

let passed = 0;

async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

function assertApprox(actual, expected, tolerance, label) {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tolerance,
    `${label}: esperado ${expected} (±${tolerance}), obtido ${actual} (diff=${diff})`
  );
}

console.log('=== ColorAid — Suíte de Testes do MVP ===\n');

// ------------------------------------------------------------------
// 1. Conversões de Cores e Validações
// ------------------------------------------------------------------
await test('RGB <-> HEX: cores conhecidas e shorthand', () => {
  assert.equal(rgbToHex({ r: 0, g: 0, b: 0 }), '#000000');
  assert.equal(rgbToHex({ r: 255, g: 255, b: 255 }), '#FFFFFF');
  assert.equal(rgbToHex({ r: 138, g: 123, b: 200 }), '#8A7BC8');
  assert.deepEqual(hexToRgb('#8A7BC8'), { r: 138, g: 123, b: 200 });
  assert.deepEqual(hexToRgb('f0a'), { r: 255, g: 0, b: 170 });
  assert.equal(validateHex('  #abc '), '#AABBCC');
});

await test('Validação rigorosa de entradas RGB, HEX, XYZ e CIELAB', () => {
  // Decimais válidos dentro de 0–255 devem ser preservados e arredondados
  assert.deepEqual(validateRgb({ r: 12.4, g: 127.6, b: 254.6 }), { r: 12, g: 128, b: 255 });
  assert.deepEqual(validateRgb({ r: '10.2', g: '200.8', b: 0 }), { r: 10, g: 201, b: 0 });

  // Valores inválidos ou coerções silenciosas proibidas em RGB
  assert.throws(() => validateRgb({ r: null, g: 0, b: 0 }), TypeError);
  assert.throws(() => validateRgb({ r: undefined, g: 0, b: 0 }), TypeError);
  assert.throws(() => validateRgb({ r: '', g: 0, b: 0 }), TypeError);
  assert.throws(() => validateRgb({ r: '   ', g: 0, b: 0 }), TypeError);
  assert.throws(() => validateRgb({ r: false, g: 0, b: 0 }), TypeError);
  assert.throws(() => validateRgb({ r: true, g: 0, b: 0 }), TypeError);
  assert.throws(() => validateRgb({ r: [], g: 0, b: 0 }), TypeError);
  assert.throws(() => validateRgb({ r: -1, g: 0, b: 0 }), RangeError);
  assert.throws(() => validateRgb({ r: 256, g: 0, b: 0 }), RangeError);
  assert.throws(() => validateRgb({ r: NaN, g: 0, b: 0 }), RangeError);
  assert.throws(() => validateRgb({ r: Infinity, g: 0, b: 0 }), RangeError);
  assert.throws(() => validateRgb(null), TypeError);
  assert.throws(() => validateRgb([0, 0, 0]), TypeError);

  // HEX inválido
  assert.throws(() => validateHex('#12345'), RangeError);
  assert.throws(() => validateHex('#GGGGGG'), RangeError);
  assert.throws(() => validateHex(12345), TypeError);

  // xyzToLab inválido
  assert.throws(() => xyzToLab(null), TypeError);
  assert.throws(() => xyzToLab({ x: '', y: 50, z: 50 }), TypeError);
  assert.throws(() => xyzToLab({ x: null, y: 50, z: 50 }), TypeError);
  assert.throws(() => xyzToLab({ x: -1, y: 50, z: 50 }), RangeError);
  assert.throws(() => xyzToLab({ x: NaN, y: 50, z: 50 }), RangeError);

  // deltaE2000 inválido
  assert.throws(() => deltaE2000(null, { L: 50, a: 0, b: 0 }), TypeError);
  assert.throws(() => deltaE2000({ L: 50, a: 0, b: 0 }, undefined), TypeError);
  assert.throws(() => deltaE2000({ L: '', a: 0, b: 0 }, { L: 50, a: 0, b: 0 }), TypeError);
  assert.throws(() => deltaE2000({ L: 50, a: NaN, b: 0 }, { L: 50, a: 0, b: 0 }), RangeError);
  assert.throws(() => deltaE2000({ L: 50, a: 0, b: 0 }, { L: Infinity, a: 0, b: 0 }), RangeError);
});

await test('RGB <-> HSL e RGB <-> HSV (valores de referência)', () => {
  assert.deepEqual(rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl({ r: 0, g: 255, b: 0 }), { h: 120, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl({ r: 0, g: 0, b: 255 }), { h: 240, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl({ r: 138, g: 123, b: 200 }), { h: 252, s: 41, l: 63 });

  const roundTripHsl = hslToRgb(rgbToHsl({ r: 37, g: 99, b: 235 }));
  assertApprox(roundTripHsl.r, 37, 2, 'HSL roundtrip R');
  assertApprox(roundTripHsl.g, 99, 2, 'HSL roundtrip G');
  assertApprox(roundTripHsl.b, 235, 2, 'HSL roundtrip B');

  assert.deepEqual(rgbToHsv({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, v: 100 });
  assert.deepEqual(rgbToHsv({ r: 0, g: 0, b: 0 }), { h: 0, s: 0, v: 0 });
  const roundTripHsv = hsvToRgb(rgbToHsv({ r: 138, g: 123, b: 200 }));
  assertApprox(roundTripHsv.r, 138, 2, 'HSV roundtrip R');
  assertApprox(roundTripHsv.g, 123, 2, 'HSV roundtrip G');
  assertApprox(roundTripHsv.b, 200, 2, 'HSV roundtrip B');
});

await test('RGB -> CMYK aproximado', () => {
  assert.deepEqual(rgbToCmyk({ r: 0, g: 0, b: 0 }), { c: 0, m: 0, y: 0, k: 100 });
  assert.deepEqual(rgbToCmyk({ r: 255, g: 255, b: 255 }), { c: 0, m: 0, y: 0, k: 0 });
  assert.deepEqual(rgbToCmyk({ r: 255, g: 0, b: 0 }), { c: 0, m: 100, y: 100, k: 0 });
  assert.deepEqual(rgbToCmyk({ r: 0, g: 255, b: 255 }), { c: 100, m: 0, y: 0, k: 0 });
});

await test('sRGB -> CIELAB (D65) contra valores de referência padrão', () => {
  const white = rgbToLab({ r: 255, g: 255, b: 255 });
  assertApprox(white.L, 100, 0.1, 'Branco L*');
  assertApprox(white.a, 0, 0.1, 'Branco a*');
  assertApprox(white.b, 0, 0.1, 'Branco b*');

  const black = rgbToLab({ r: 0, g: 0, b: 0 });
  assertApprox(black.L, 0, 0.1, 'Preto L*');

  const red = rgbToLab({ r: 255, g: 0, b: 0 });
  assertApprox(red.L, 53.23, 0.15, 'Vermelho L*');
  assertApprox(red.a, 80.11, 0.15, 'Vermelho a*');
  assertApprox(red.b, 67.22, 0.15, 'Vermelho b*');

  const blue = rgbToLab({ r: 0, g: 0, b: 255 });
  assertApprox(blue.L, 32.30, 0.15, 'Azul L*');
  assertApprox(blue.a, 79.20, 0.15, 'Azul a*');
  assertApprox(blue.b, -107.86, 0.15, 'Azul b*');
});

await test('Delta E 2000 (CIEDE2000): todos os 34 pares oficiais da Tabela 1 de Sharma, Wu & Dalal (2005)', () => {
  // Tolerâncias documentadas:
  // - ΔE00 oficial: ±0.0005 (valores publicados na Tabela 1 possuem 4 casas decimais)
  // - Simetria ΔE00(A,B) == ΔE00(B,A): ±1e-12
  const TOL = 0.0005;
  const SYMMETRY_TOL = 1e-12;

  // Identidade
  assert.equal(deltaE2000({ L: 50, a: 10, b: -20 }, { L: 50, a: 10, b: -20 }), 0);

  // Tabela 1 completa (pares 1 a 34) — Sharma, Wu & Dalal (2005), Color Research & Application, 30(1), 21–30
  const sharmaPairs = [
    { pair: 1, c1: { L: 50.0000, a: 2.6772, b: -79.7751 }, c2: { L: 50.0000, a: 0.0000, b: -82.7485 }, expected: 2.0425 },
    { pair: 2, c1: { L: 50.0000, a: 3.1571, b: -77.2803 }, c2: { L: 50.0000, a: 0.0000, b: -82.7485 }, expected: 2.8615 },
    { pair: 3, c1: { L: 50.0000, a: 2.8361, b: -74.0200 }, c2: { L: 50.0000, a: 0.0000, b: -82.7485 }, expected: 3.4412 },
    { pair: 4, c1: { L: 50.0000, a: -1.3802, b: -84.2814 }, c2: { L: 50.0000, a: 0.0000, b: -82.7485 }, expected: 1.0000 },
    { pair: 5, c1: { L: 50.0000, a: -1.1848, b: -84.8006 }, c2: { L: 50.0000, a: 0.0000, b: -82.7485 }, expected: 1.0000 },
    { pair: 6, c1: { L: 50.0000, a: -0.9009, b: -85.5211 }, c2: { L: 50.0000, a: 0.0000, b: -82.7485 }, expected: 1.0000 },
    { pair: 7, c1: { L: 50.0000, a: 0.0000, b: 0.0000 }, c2: { L: 50.0000, a: -1.0000, b: 2.0000 }, expected: 2.3669 },
    { pair: 8, c1: { L: 50.0000, a: -1.0000, b: 2.0000 }, c2: { L: 50.0000, a: 0.0000, b: 0.0000 }, expected: 2.3669 },
    { pair: 9, c1: { L: 50.0000, a: 2.4900, b: -0.0010 }, c2: { L: 50.0000, a: -2.4900, b: 0.0009 }, expected: 7.1792 },
    { pair: 10, c1: { L: 50.0000, a: 2.4900, b: -0.0010 }, c2: { L: 50.0000, a: -2.4900, b: 0.0010 }, expected: 7.1792 },
    { pair: 11, c1: { L: 50.0000, a: 2.4900, b: -0.0010 }, c2: { L: 50.0000, a: -2.4900, b: 0.0011 }, expected: 7.2195 },
    { pair: 12, c1: { L: 50.0000, a: 2.4900, b: -0.0010 }, c2: { L: 50.0000, a: -2.4900, b: 0.0012 }, expected: 7.2195 },
    { pair: 13, c1: { L: 50.0000, a: -0.0010, b: 2.4900 }, c2: { L: 50.0000, a: 0.0009, b: -2.4900 }, expected: 4.8045 },
    { pair: 14, c1: { L: 50.0000, a: -0.0010, b: 2.4900 }, c2: { L: 50.0000, a: 0.0010, b: -2.4900 }, expected: 4.8045 },
    { pair: 15, c1: { L: 50.0000, a: -0.0010, b: 2.4900 }, c2: { L: 50.0000, a: 0.0011, b: -2.4900 }, expected: 4.7461 },
    { pair: 16, c1: { L: 50.0000, a: 2.5000, b: 0.0000 }, c2: { L: 50.0000, a: 0.0000, b: -2.5000 }, expected: 4.3065 },
    { pair: 17, c1: { L: 50.0000, a: 2.5000, b: 0.0000 }, c2: { L: 73.0000, a: 25.0000, b: -18.0000 }, expected: 27.1492 },
    { pair: 18, c1: { L: 50.0000, a: 2.5000, b: 0.0000 }, c2: { L: 61.0000, a: -5.0000, b: 29.0000 }, expected: 22.8977 },
    { pair: 19, c1: { L: 50.0000, a: 2.5000, b: 0.0000 }, c2: { L: 56.0000, a: -27.0000, b: -3.0000 }, expected: 31.9030 },
    { pair: 20, c1: { L: 50.0000, a: 2.5000, b: 0.0000 }, c2: { L: 58.0000, a: 24.0000, b: 15.0000 }, expected: 19.4535 },
    { pair: 21, c1: { L: 50.0000, a: 2.5000, b: 0.0000 }, c2: { L: 50.0000, a: 3.1736, b: 0.5854 }, expected: 1.0000 },
    { pair: 22, c1: { L: 50.0000, a: 2.5000, b: 0.0000 }, c2: { L: 50.0000, a: 3.2972, b: 0.0000 }, expected: 1.0000 },
    { pair: 23, c1: { L: 50.0000, a: 2.5000, b: 0.0000 }, c2: { L: 50.0000, a: 1.8634, b: 0.5757 }, expected: 1.0000 },
    { pair: 24, c1: { L: 50.0000, a: 2.5000, b: 0.0000 }, c2: { L: 50.0000, a: 3.2592, b: 0.3350 }, expected: 1.0000 },
    { pair: 25, c1: { L: 60.2574, a: -34.0099, b: 36.2677 }, c2: { L: 60.4626, a: -34.1751, b: 39.4387 }, expected: 1.2644 },
    { pair: 26, c1: { L: 63.0109, a: -31.0961, b: -5.8663 }, c2: { L: 62.8187, a: -29.7946, b: -4.0864 }, expected: 1.2630 },
    { pair: 27, c1: { L: 61.2901, a: 3.7196, b: -5.3901 }, c2: { L: 61.4292, a: 2.2480, b: -4.9620 }, expected: 1.8731 },
    { pair: 28, c1: { L: 35.0831, a: -44.1164, b: 3.7933 }, c2: { L: 35.0232, a: -40.0716, b: 1.5901 }, expected: 1.8645 },
    { pair: 29, c1: { L: 22.7233, a: 20.0904, b: -46.6940 }, c2: { L: 23.0331, a: 14.9730, b: -42.5619 }, expected: 2.0373 },
    { pair: 30, c1: { L: 36.4612, a: 47.8580, b: 18.3852 }, c2: { L: 36.2715, a: 50.5065, b: 21.2231 }, expected: 1.4146 },
    { pair: 31, c1: { L: 90.8027, a: -2.0831, b: 1.4410 }, c2: { L: 91.1528, a: -1.6435, b: 0.0447 }, expected: 1.4441 },
    { pair: 32, c1: { L: 90.9257, a: -0.5406, b: -0.9208 }, c2: { L: 88.6381, a: -0.8985, b: -0.7239 }, expected: 1.5381 },
    { pair: 33, c1: { L: 6.7747, a: -0.2908, b: -2.4247 }, c2: { L: 5.8714, a: -0.0985, b: -2.2286 }, expected: 0.6377 },
    { pair: 34, c1: { L: 2.0776, a: 0.0795, b: -1.1350 }, c2: { L: 0.9033, a: -0.0636, b: -0.5514 }, expected: 0.9082 },
  ];

  assert.equal(sharmaPairs.length, 34, 'A Tabela 1 deve conter exatamente 34 pares oficiais.');

  let executedPairs = 0;
  let maxAbsError = 0;
  let maxSymmetryError = 0;

  for (const item of sharmaPairs) {
    assert.equal(item.pair, executedPairs + 1, `Numeração sequencial esperada: ${executedPairs + 1}`);
    const forward = deltaE2000(item.c1, item.c2);
    const reverse = deltaE2000(item.c2, item.c1);
    const absErr = Math.abs(forward - item.expected);
    const symErr = Math.abs(forward - reverse);

    assertApprox(forward, item.expected, TOL, `Sharma Tabela 1 — Par ${item.pair}`);
    assertApprox(forward, reverse, SYMMETRY_TOL, `Simetria — Par ${item.pair}`);

    if (absErr > maxAbsError) maxAbsError = absErr;
    if (symErr > maxSymmetryError) maxSymmetryError = symErr;
    executedPairs += 1;
  }

  assert.equal(executedPairs, 34, 'Todos os 34 pares devem ser executados individualmente.');
  console.log(
    `    -> 34/34 pares Sharma (2005) validados | erro máx.: ${maxAbsError.toExponential(3)} (tol ±${TOL}) | simetria máx.: ${maxSymmetryError.toExponential(3)} (tol ±${SYMMETRY_TOL})`
  );

  // Cruzamento direto na fronteira 0°/360° (h1 ≈ 358.6°, h2 ≈ 1.4°): distância pequena e contínua
  const acrossZero = deltaE2000({ L: 50, a: 20, b: -0.5 }, { L: 50, a: 20, b: 0.5 });
  assert.ok(acrossZero > 0 && acrossZero < 1.5, `Transição 0°/360° deve ser pequena, obtido ${acrossZero}`);

  // Diferença pura de luminosidade com croma exatamente zero (a=0, b=0)
  const pureLightness = deltaE2000({ L: 30, a: 0, b: 0 }, { L: 70, a: 0, b: 0 });
  assert.ok(pureLightness > 35 && pureLightness < 42, `Diferença pura de L* esperada ~40, obtido ${pureLightness}`);
});

await test('Luminância relativa e contraste WCAG 2.1', () => {
  assertApprox(getRelativeLuminance({ r: 0, g: 0, b: 0 }), 0, 0.0001, 'Lum preto');
  assertApprox(getRelativeLuminance({ r: 255, g: 255, b: 255 }), 1, 0.0001, 'Lum branco');
  assert.equal(getContrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }), 21);
  assert.equal(getContrastRatio({ r: 120, g: 120, b: 120 }, { r: 120, g: 120, b: 120 }), 1);
});

// ------------------------------------------------------------------
// 2. Identificação de Nomes e Motor Cromático
// ------------------------------------------------------------------
await test('Paleta interna cobre todas as 13 categorias principais e é determinística', () => {
  const categories = new Set(COLOR_PALETTE.map((c) => c.category));
  [
    'Vermelho',
    'Laranja',
    'Amarelo',
    'Verde',
    'Ciano',
    'Azul',
    'Violeta',
    'Roxo',
    'Rosa',
    'Marrom',
    'Branco',
    'Cinza',
    'Preto',
  ].forEach((cat) => assert.ok(categories.has(cat), `Categoria ausente: ${cat}`));

  const first = identifyColorName({ r: 138, g: 123, b: 200 });
  const second = identifyColorName({ r: 138, g: 123, b: 200 });
  assert.deepEqual(first, second);
  assert.equal(first.name, 'Violeta acinzentado');
});

await test('Identificação de primárias, secundárias, tons claros, escuros e neutros', () => {
  assert.equal(identifyColorName(hexToRgb('#FF0000')).name, 'Vermelho');
  assert.equal(identifyColorName(hexToRgb('#0000FF')).name, 'Azul');
  assert.equal(identifyColorName(hexToRgb('#FFFF00')).name, 'Amarelo');
  assert.equal(identifyColorName(hexToRgb('#00FFFF')).name, 'Ciano');
  assert.equal(identifyColorName(hexToRgb('#FF00FF')).name, 'Magenta');
  assert.equal(identifyColorName(hexToRgb('#FFFFFF')).name, 'Branco');
  assert.equal(identifyColorName(hexToRgb('#000000')).name, 'Preto');
  assert.equal(identifyColorName(hexToRgb('#808080')).name, 'Cinza médio');
  assert.equal(identifyColorName(hexToRgb('#93C5FD')).name, 'Azul claro');
  assert.equal(identifyColorName(hexToRgb('#1E3A8A')).name, 'Azul escuro');
});

await test('Sinalização de correspondência aproximada e ambígua', () => {
  // Cor intermediária entre tons para verificar marcação heurística de aproximação
  const midColor = identifyColorName({ r: 112, g: 145, b: 128 });
  assert.ok(midColor.deltaE > 0);
  assert.equal(midColor.approximate, midColor.deltaE > HEURISTIC_THRESHOLDS.approximateMinDeltaE);
  assert.ok(typeof midColor.ambiguous === 'boolean');
  assert.ok(midColor.topMatches.length === 3);

  // Cobertura de lacuna corrigida: azul profundo (#000066) agora pertence à família Azul
  assert.equal(identifyColorName(hexToRgb('#000066')).category, 'Azul');
});

await test('Amostragem robusta por mediana descarta pixels outliers de ruído', () => {
  const width = 5;
  const height = 5;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const offset = i * 4;
    if (i === 0 || i === 1) {
      // Outliers extremos (branco e preto)
      data[offset] = i === 0 ? 255 : 0;
      data[offset + 1] = i === 0 ? 255 : 0;
      data[offset + 2] = i === 0 ? 255 : 0;
    } else {
      data[offset] = 220;
      data[offset + 1] = 24;
      data[offset + 2] = 36;
    }
    data[offset + 3] = 255;
  }

  const sample = sampleRegionFromImageData({ data, width, height }, { circular: false });
  assert.deepEqual(sample.rgb, { r: 220, g: 24, b: 36 });
  assert.equal(sample.pixelCount, 25);

  const full = analyzeRegion({ data, width, height });
  assert.equal(full.hex, '#DC1824');
  assert.equal(full.category, 'Vermelho');
});

await test('Amostragem: cores misturadas, transparência, 1 pixel, dimensões inválidas e buffer incompleto', () => {
  // 1. Um único pixel (1x1)
  const singlePixel = sampleRegionFromImageData({
    data: new Uint8ClampedArray([10, 200, 150, 255]),
    width: 1,
    height: 1,
  });
  assert.deepEqual(singlePixel.rgb, { r: 10, g: 200, b: 150 });
  assert.equal(singlePixel.pixelCount, 1);

  // 2. Transparência parcial (ignora pixels com alpha < 128)
  const partialAlpha = sampleRegionFromImageData(
    {
      data: new Uint8ClampedArray([
        255, 0, 0, 0,       // transparente -> ignorado
        0, 255, 0, 127,     // semitransparente < 128 -> ignorado
        30, 60, 90, 255,    // opaco -> considerado
        30, 60, 90, 200,    // opaco -> considerado
      ]),
      width: 2,
      height: 2,
    },
    { circular: false }
  );
  assert.deepEqual(partialAlpha.rgb, { r: 30, g: 60, b: 90 });
  assert.equal(partialAlpha.pixelCount, 2);

  // 3. Região 100% transparente deve falhar explicitamente
  assert.throws(
    () =>
      sampleRegionFromImageData({
        data: new Uint8ClampedArray([255, 0, 0, 0, 0, 255, 0, 50, 0, 0, 255, 100, 10, 10, 10, 0]),
        width: 2,
        height: 2,
      }),
    RangeError
  );

  // 4. Região com cores muito diferentes (documentado: mediana por canal pode gerar RGB composto)
  const mixed = sampleRegionFromImageData(
    {
      data: new Uint8ClampedArray([
        255, 0, 0, 255,   // vermelho
        0, 255, 0, 255,   // verde
        0, 0, 255, 255,   // azul
      ]),
      width: 3,
      height: 1,
    },
    { circular: false }
  );
  assert.deepEqual(mixed.rgb, { r: 0, g: 0, b: 0 });
  assert.equal(mixed.pixelCount, 3);

  // 5. Dimensões inválidas
  assert.throws(() => sampleRegionFromImageData({ data: new Uint8ClampedArray(16), width: 0, height: 2 }), TypeError);
  assert.throws(() => sampleRegionFromImageData({ data: new Uint8ClampedArray(16), width: -2, height: 2 }), TypeError);
  assert.throws(() => sampleRegionFromImageData({ data: new Uint8ClampedArray(16), width: 2.5, height: 2 }), TypeError);
  assert.throws(() => sampleRegionFromImageData({ data: new Uint8ClampedArray(16), width: NaN, height: 2 }), TypeError);

  // 6. Buffer incompleto (2x2 exige 16 bytes, fornecido apenas 12)
  assert.throws(
    () => sampleRegionFromImageData({ data: new Uint8ClampedArray(12), width: 2, height: 2 }),
    RangeError
  );
});

await test('Análise completa e comparação entre cores (incluindo temperatura não-Kelvin)', () => {
  const analysis = analyzeColor('#2563EB');
  assert.equal(analysis.hex, '#2563EB');
  assert.equal(analysis.temperature.code, 'cool');
  assert.equal(analysis.temperature.isPhysicalKelvin, false);
  assert.equal(analysis.contrast.recommendedText.hex, '#FFFFFF');

  const cmpSame = compareColors('#2563EB', '#2563EB');
  assert.equal(cmpSame.deltaE, 0);
  assert.equal(cmpSame.contrastRatio, 1);

  const cmpHigh = compareColors('#000000', '#FFFFFF');
  assert.equal(cmpHigh.contrastRatio, 21);
  assert.equal(cmpHigh.wcag.level, 'AAA');
  assert.ok(cmpHigh.deltaE > 50);
});

// ------------------------------------------------------------------
// 3. Color Picker: Validação e Coordenadas com Zoom
// ------------------------------------------------------------------
await test('Color Picker: validação de arquivo (vazio, extensão, MIME) e mapeamento de coordenadas', () => {
  assert.equal(validateImageFile({ type: 'image/jpeg', size: 1024 }).valid, true);
  assert.equal(validateImageFile({ type: '', name: 'foto.jpg', size: 2048 }).valid, true);
  assert.equal(validateImageFile({ type: '', name: 'script.exe', size: 2048 }).valid, false);
  assert.equal(validateImageFile({ type: 'image/png', size: 0 }).valid, false);
  assert.equal(validateImageFile({ type: 'application/pdf', size: 1024 }).valid, false);
  assert.equal(validateImageFile({ type: 'image/png', size: 30 * 1024 * 1024 }).valid, false);

  // Centro do viewport sempre mapeia para o centro da imagem (com ou sem zoom, vertical ou horizontal)
  const centerLandscape = mapViewportToImageCoords({
    pointerX: 150,
    pointerY: 150,
    viewportWidth: 300,
    viewportHeight: 300,
    imageWidth: 1000,
    imageHeight: 500,
    zoom: 2,
  });
  assert.deepEqual({ x: centerLandscape.x, y: centerLandscape.y }, { x: 500, y: 250 });

  const centerPortrait = mapViewportToImageCoords({
    pointerX: 150,
    pointerY: 150,
    viewportWidth: 300,
    viewportHeight: 300,
    imageWidth: 600,
    imageHeight: 1200,
    zoom: 1,
  });
  assert.deepEqual({ x: centerPortrait.x, y: centerPortrait.y }, { x: 300, y: 600 });

  // Zoom até 10x com deslocamento (pan): ida e volta entre pixel da imagem e viewport
  assert.equal(MAX_ZOOM, 10);
  for (const zoomLevel of [1, 2, 5, 10]) {
    const panX = zoomLevel === 1 ? 0 : -45 * zoomLevel;
    const panY = zoomLevel === 1 ? 0 : 30 * zoomLevel;
    const targetImg = { x: 735, y: 412 };
    const vp = mapImageToViewportCoords({
      imageX: targetImg.x,
      imageY: targetImg.y,
      viewportWidth: 360,
      viewportHeight: 280,
      imageWidth: 1200,
      imageHeight: 900,
      zoom: zoomLevel,
      panX,
      panY,
    });
    const back = mapViewportToImageCoords({
      pointerX: vp.x,
      pointerY: vp.y,
      viewportWidth: 360,
      viewportHeight: 280,
      imageWidth: 1200,
      imageHeight: 900,
      zoom: zoomLevel,
      panX,
      panY,
    });
    assert.deepEqual(
      { x: back.x, y: back.y, inside: back.inside },
      { x: targetImg.x, y: targetImg.y, inside: true },
      `Falha no mapeamento de coordenadas em zoom ${zoomLevel}x`
    );
  }
});

// ------------------------------------------------------------------
// 4. Armazenamento, Favoritos e Backup JSON
// ------------------------------------------------------------------
await test('Armazenamento local, deduplicação, busca, favoritos e backup JSON', async () => {
  const storage = createColorStorage(createMemoryStorageAdapter());
  const favorites = createFavoritesService(storage);
  await storage.init();

  const r1 = await storage.saveSample({ hex: '#2563EB', source: 'live-camera' });
  assert.equal(r1.deduplicated, false);

  // Toque duplo imediato na mesma cor e origem deve deduplicar
  const rDup = await storage.saveSample({ hex: '#2563EB', source: 'live-camera' });
  assert.equal(rDup.deduplicated, true);

  const r2 = await storage.saveSample({ hex: '#E11D2E', source: 'photo-picker' });
  assert.equal(r2.deduplicated, false);

  const all = await storage.getAllSamples();
  assert.equal(all.length, 2);

  // Busca por nome e por HEX
  const byHex = await storage.searchSamples({ query: '#E11D2E' });
  assert.equal(byHex.length, 1);
  assert.equal(byHex[0].category, 'Vermelho');

  // Favoritos
  await favorites.toggle(r1.sample.id);
  const favList = await favorites.list();
  assert.equal(favList.length, 1);
  assert.equal(favList[0].id, r1.sample.id);

  // Exportar e validar backup
  const backup = await storage.exportBackup();
  assert.equal(backup.app, 'ColorAid');
  assert.equal(backup.count, 2);

  // Backup inválido deve lançar erro
  assert.throws(() => validateBackupPayload('{ invalido'), SyntaxError);
  assert.throws(() => validateBackupPayload({ app: 'OutroApp', samples: [] }), RangeError);

  // Importação em modo merge não sobrescreve existentes
  const mergeRes = await storage.importBackup(backup, { mode: 'merge' });
  assert.equal(mergeRes.added, 0);
  assert.equal(mergeRes.skipped, 2);

  // Importação em modo replace substitui com nova amostra
  const newBackup = {
    app: 'ColorAid',
    schemaVersion: 1,
    samples: [{ id: 'imp-1', hex: '#10B981', source: 'imported', favorite: true }],
  };
  const repRes = await storage.importBackup(newBackup, { mode: 'replace' });
  assert.equal(repRes.added, 1);
  assert.equal((await storage.getAllSamples()).length, 1);

  // Excluir amostra favoritada deve removê-la tanto do histórico quanto dos favoritos
  await storage.deleteSample('imp-1');
  assert.equal((await storage.getAllSamples()).length, 0);
  assert.equal((await favorites.list()).length, 0);

  await storage.clearAllSamples();
  assert.equal((await storage.getAllSamples()).length, 0);
});

await test('Storage: atomicidade em replace sob erro, deduplicação no backup, limite e fallback de init', async () => {
  // 1. Deduplicação de IDs internos no backup e limite MAX_BACKUP_SAMPLES
  const dupBackup = validateBackupPayload({
    app: 'ColorAid',
    schemaVersion: 1,
    samples: [
      { id: 'dup-1', hex: '#2563EB', source: 'imported' },
      { id: 'dup-1', hex: '#E11D2E', source: 'imported' },
    ],
  });
  assert.equal(dupBackup.samples.length, 1);
  assert.equal(dupBackup.samples[0].hex, '#2563EB');

  const hugeSamples = Array.from({ length: MAX_BACKUP_SAMPLES + 1 }, (_, i) => ({
    id: `id-${i}`,
    hex: '#FFFFFF',
  }));
  assert.throws(
    () => validateBackupPayload({ app: 'ColorAid', samples: hugeSamples }),
    RangeError
  );

  // 2. Atomicidade em replaceAll quando ocorre QuotaExceededError: dados anteriores permanecem intactos
  const baseAdapter = createMemoryStorageAdapter();
  const atomicFailAdapter = {
    ...baseAdapter,
    async replaceAll() {
      const err = new Error('Quota excedida');
      err.name = 'QuotaExceededError';
      throw err;
    },
  };
  const atomicStorage = createColorStorage(atomicFailAdapter);
  await atomicStorage.saveSample({ id: 'keep-1', hex: '#10B981', source: 'live-camera' });
  await assert.rejects(
    () =>
      atomicStorage.importBackup(
        { app: 'ColorAid', samples: [{ id: 'new-1', hex: '#FF0000' }] },
        { mode: 'replace' }
      ),
    /Quota/
  );
  const stillThere = await atomicStorage.getAllSamples();
  assert.equal(stillThere.length, 1);
  assert.equal(stillThere[0].id, 'keep-1');

  // 3. Fallback real para memória quando IndexedDB falha ao abrir
  const brokenIdbAdapter = {
    backend: 'indexeddb',
    async init() {
      throw new Error('IndexedDB bloqueado no modo privado');
    },
  };
  const resilientStorage = createColorStorage(brokenIdbAdapter);
  await assert.rejects(() => resilientStorage.init(), /IndexedDB bloqueado/);
  assert.equal(resilientStorage.isUsingFallback(), true);
  assert.equal(resilientStorage.getBackendName(), 'memory');
  const saved = await resilientStorage.saveSample({ hex: '#8A7BC8', source: 'live-camera' });
  assert.equal(saved.sample.hex, '#8A7BC8');
});

await test('Navegação com pilha (goBack sem loop) e classificação de erros da câmera', () => {
  const r = createRouter('home');
  r.navigate('history');
  r.navigate('details');
  r.navigate('compare');
  assert.equal(r.goBack('history'), 'details');
  assert.equal(r.goBack('history'), 'history');
  assert.equal(r.goBack('home'), 'home');
  assert.equal(r.goBack('home'), 'home');

  // Em ambiente Node sem navigator.mediaDevices, classifyCameraError retorna 'unsupported'
  const errInfo = classifyCameraError({ name: 'NotAllowedError' });
  assert.equal(errInfo.code, 'unsupported');
});

// ------------------------------------------------------------------
// 5. Configurações, Navegação e Acessibilidade
// ------------------------------------------------------------------
await test('Settings, Router (incluindo details e compare) e Accessibility', () => {
  const store = createSettingsStore();
  assert.deepEqual(store.getState(), DEFAULT_SETTINGS);
  store.update({ theme: 'dark', reticleSize: 'large', voiceEnabled: false });
  assert.equal(store.getState().theme, 'dark');
  assert.equal(sanitizeSettings({ theme: 'invalido' }).theme, 'light');
  store.reset();
  assert.deepEqual(store.getState(), DEFAULT_SETTINGS);

  const r = createRouter();
  assert.equal(parseRouteFromHash('#details'), 'details');
  assert.equal(parseRouteFromHash('#compare'), 'compare');
  assert.equal(r.navigate('compare'), true);
  assert.equal(r.getRouteMeta().title, ROUTES.compare.title);

  assert.equal(isSpeechSupported(), false);
  assert.deepEqual(speakText('Azul'), { spoken: false, reason: 'unsupported' });
  let msg = '';
  initAccessibility((m) => { msg = m; });
  announce('Teste A11y');
  assert.equal(msg, 'Teste A11y');
});

await test('Identificação estável (Família · Tom) via formatFamilyAndTone e analyzeColor', () => {
  assert.deepEqual(formatFamilyAndTone({ h: 0, s: 0, l: 100 }, 'Branco'), {
    tone: 'Puro',
    shortLabel: 'Branco · Puro',
  });
  assert.deepEqual(formatFamilyAndTone({ h: 0, s: 0, l: 0 }, 'Preto'), {
    tone: 'Puro',
    shortLabel: 'Preto · Puro',
  });
  assert.deepEqual(formatFamilyAndTone({ h: 220, s: 80, l: 22 }, 'Azul'), {
    tone: 'Escuro',
    shortLabel: 'Azul · Escuro',
  });
  assert.deepEqual(formatFamilyAndTone({ h: 120, s: 65, l: 82 }, 'Verde'), {
    tone: 'Claro',
    shortLabel: 'Verde · Claro',
  });
  assert.deepEqual(formatFamilyAndTone({ h: 55, s: 92, l: 52 }, 'Amarelo'), {
    tone: 'Vivo',
    shortLabel: 'Amarelo · Vivo',
  });
  assert.deepEqual(formatFamilyAndTone({ h: 270, s: 18, l: 50 }, 'Roxo'), {
    tone: 'Suave',
    shortLabel: 'Roxo · Suave',
  });
  assert.deepEqual(formatFamilyAndTone({ h: 10, s: 55, l: 48 }, 'Vermelho'), {
    tone: 'Médio',
    shortLabel: 'Vermelho · Médio',
  });

  const navy = analyzeColor('#1E3A8A');
  assert.equal(navy.shortLabel, 'Azul · Escuro');
  assert.equal(navy.tone, 'Escuro');
  const brightYellow = analyzeColor('#FACC15');
  assert.equal(brightYellow.shortLabel, 'Amarelo · Vivo');
});

console.log(`\nResultado: ${passed}/${passed} testes passaram.`);

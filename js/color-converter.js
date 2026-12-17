/**
 * ColorAid — Conversor de Espaços de Cor (color-converter.js)
 * Funções puras, determinísticas e independentes de interface para conversões entre:
 * RGB, HEX, HSL, HSV, CMYK aproximado, XYZ (D65), CIELAB (D65) e distância perceptual CIEDE2000.
 */

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

// Iluminante padrão CIE D65 (observador 2°)
const D65_XN = 95.047;
const D65_YN = 100.0;
const D65_ZN = 108.883;
const LAB_EPSILON = 216 / 24389; // 0.008856...
const LAB_KAPPA = 24389 / 27;   // 903.296...

/**
 * Valida estritamente um número finito, rejeitando null, undefined, booleanos,
 * objetos e strings vazias/em branco (evita coerções silenciosas como Number(null) === 0).
 * Aceita números decimais finitos e strings numéricas não vazias.
 */
function parseStrictFiniteNumber(value, label) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new RangeError(`${label} inválido: valor não finito.`);
    }
    return value;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      throw new TypeError(`${label} inválido: string vazia não é permitida.`);
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      throw new RangeError(`${label} inválido: "${value}" não é numérico.`);
    }
    return parsed;
  }

  throw new TypeError(`${label} inválido: esperado número finito.`);
}

/**
 * Valida e normaliza um objeto RGB ({ r, g, b } entre 0 e 255).
 * Aceita números decimais dentro do intervalo e arredonda para inteiros 0–255.
 */
export function validateRgb(rgb) {
  if (!rgb || typeof rgb !== 'object' || Array.isArray(rgb)) {
    throw new TypeError('RGB inválido: esperado objeto { r, g, b }.');
  }

  const channels = ['r', 'g', 'b'];
  const normalized = {};

  for (const ch of channels) {
    const val = parseStrictFiniteNumber(rgb[ch], `Canal RGB "${ch}"`);
    if (val < 0 || val > 255) {
      throw new RangeError(`Canal RGB "${ch}" fora do intervalo 0–255: ${val}.`);
    }
    normalized[ch] = Math.round(val);
  }

  return normalized;
}

/**
 * Valida e normaliza uma string hexadecimal para o formato #RRGGBB em maiúsculas.
 */
export function validateHex(hex) {
  if (typeof hex !== 'string') {
    throw new TypeError('HEX inválido: esperado texto.');
  }
  const trimmed = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split('')
      .map((ch) => ch + ch)
      .join('')
      .toUpperCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  throw new RangeError(`Código HEX inválido: "${hex}".`);
}

/**
 * Converte RGB (0–255) para HEX (#RRGGBB).
 */
export function rgbToHex(rgb) {
  const { r, g, b } = validateRgb(rgb);
  const toByteHex = (n) => n.toString(16).padStart(2, '0').toUpperCase();
  return `#${toByteHex(r)}${toByteHex(g)}${toByteHex(b)}`;
}

/**
 * Converte HEX (#RGB ou #RRGGBB) para RGB ({ r, g, b }).
 */
export function hexToRgb(hex) {
  const normalized = validateHex(hex).slice(1);
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

/**
 * Converte RGB (0–255) para HSL ({ h: 0–360, s: 0–100, l: 0–100 }).
 */
export function rgbToHsl(rgb) {
  const { r, g, b } = validateRgb(rgb);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  const l = (max + min) / 2;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case rn:
        h = ((gn - bn) / delta) % 6;
        break;
      case gn:
        h = (bn - rn) / delta + 2;
        break;
      default:
        h = (rn - gn) / delta + 4;
        break;
    }
    h *= 60;
    if (h < 0) {
      h += 360;
    }
  }

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

/**
 * Converte HSL ({ h: 0–360, s: 0–100, l: 0–100 }) para RGB ({ r, g, b }).
 */
export function hslToRgb(hsl) {
  if (!hsl || typeof hsl !== 'object') {
    throw new TypeError('HSL inválido: esperado objeto { h, s, l }.');
  }
  const hRaw = Number(hsl.h);
  const sRaw = Number(hsl.s);
  const lRaw = Number(hsl.l);
  if (!Number.isFinite(hRaw) || !Number.isFinite(sRaw) || !Number.isFinite(lRaw)) {
    throw new RangeError('Valores HSL devem ser numéricos.');
  }
  if (sRaw < 0 || sRaw > 100 || lRaw < 0 || lRaw > 100) {
    throw new RangeError('Saturação e luminosidade HSL devem estar entre 0 e 100.');
  }

  const h = ((hRaw % 360) + 360) % 360;
  const s = sRaw / 100;
  const l = lRaw / 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (h < 60) {
    [rn, gn, bn] = [c, x, 0];
  } else if (h < 120) {
    [rn, gn, bn] = [x, c, 0];
  } else if (h < 180) {
    [rn, gn, bn] = [0, c, x];
  } else if (h < 240) {
    [rn, gn, bn] = [0, x, c];
  } else if (h < 300) {
    [rn, gn, bn] = [x, 0, c];
  } else {
    [rn, gn, bn] = [c, 0, x];
  }

  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

/**
 * Converte RGB (0–255) para HSV/HSB ({ h: 0–360, s: 0–100, v: 0–100 }).
 */
export function rgbToHsv(rgb) {
  const { r, g, b } = validateRgb(rgb);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    switch (max) {
      case rn:
        h = ((gn - bn) / delta) % 6;
        break;
      case gn:
        h = (bn - rn) / delta + 2;
        break;
      default:
        h = (rn - gn) / delta + 4;
        break;
    }
    h *= 60;
    if (h < 0) {
      h += 360;
    }
  }

  const s = max === 0 ? 0 : delta / max;
  const v = max;

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    v: Math.round(v * 100),
  };
}

/**
 * Converte HSV ({ h: 0–360, s: 0–100, v: 0–100 }) para RGB ({ r, g, b }).
 */
export function hsvToRgb(hsv) {
  if (!hsv || typeof hsv !== 'object') {
    throw new TypeError('HSV inválido: esperado objeto { h, s, v }.');
  }
  const hRaw = Number(hsv.h);
  const sRaw = Number(hsv.s);
  const vRaw = Number(hsv.v);
  if (!Number.isFinite(hRaw) || !Number.isFinite(sRaw) || !Number.isFinite(vRaw)) {
    throw new RangeError('Valores HSV devem ser numéricos.');
  }
  if (sRaw < 0 || sRaw > 100 || vRaw < 0 || vRaw > 100) {
    throw new RangeError('Saturação e valor HSV devem estar entre 0 e 100.');
  }

  const h = ((hRaw % 360) + 360) % 360;
  const s = sRaw / 100;
  const v = vRaw / 100;

  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (h < 60) {
    [rn, gn, bn] = [c, x, 0];
  } else if (h < 120) {
    [rn, gn, bn] = [x, c, 0];
  } else if (h < 180) {
    [rn, gn, bn] = [0, c, x];
  } else if (h < 240) {
    [rn, gn, bn] = [0, x, c];
  } else if (h < 300) {
    [rn, gn, bn] = [x, 0, c];
  } else {
    [rn, gn, bn] = [c, 0, x];
  }

  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

/**
 * Converte RGB (0–255) para CMYK aproximado ({ c, m, y, k } de 0 a 100).
 * Nota: conversão matemática padrão sem perfil ICC de impressão.
 */
export function rgbToCmyk(rgb) {
  const { r, g, b } = validateRgb(rgb);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }

  const c = (1 - rn - k) / (1 - k);
  const m = (1 - gn - k) / (1 - k);
  const y = (1 - bn - k) / (1 - k);

  return {
    c: Math.round(c * 100),
    m: Math.round(m * 100),
    y: Math.round(y * 100),
    k: Math.round(k * 100),
  };
}

/**
 * Lineariza um canal sRGB (0–1) segundo IEC 61966-2-1.
 */
function srgbChannelToLinear(channel01) {
  return channel01 <= 0.04045
    ? channel01 / 12.92
    : Math.pow((channel01 + 0.055) / 1.055, 2.4);
}

/**
 * Converte sRGB (0–255) para CIE XYZ (escala 0–100, iluminante D65).
 */
export function rgbToXyz(rgb) {
  const { r, g, b } = validateRgb(rgb);
  const rl = srgbChannelToLinear(r / 255);
  const gl = srgbChannelToLinear(g / 255);
  const bl = srgbChannelToLinear(b / 255);

  return {
    x: (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) * 100,
    y: (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) * 100,
    z: (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) * 100,
  };
}

/**
 * Valida um objeto CIELAB ({ L, a, b } numéricos finitos).
 */
function validateLab(lab, label = 'CIELAB') {
  if (!lab || typeof lab !== 'object' || Array.isArray(lab)) {
    throw new TypeError(`${label} inválido: esperado objeto { L, a, b }.`);
  }
  return {
    L: parseStrictFiniteNumber(lab.L, `${label}.L`),
    a: parseStrictFiniteNumber(lab.a, `${label}.a`),
    b: parseStrictFiniteNumber(lab.b, `${label}.b`),
  };
}

/**
 * Converte CIE XYZ (D65) para CIELAB ({ L, a, b }).
 * Valida explicitamente as coordenadas x, y, z (números finitos >= 0).
 */
export function xyzToLab(xyz) {
  if (!xyz || typeof xyz !== 'object' || Array.isArray(xyz)) {
    throw new TypeError('XYZ inválido: esperado objeto { x, y, z }.');
  }
  const x = parseStrictFiniteNumber(xyz.x, 'XYZ.x');
  const y = parseStrictFiniteNumber(xyz.y, 'XYZ.y');
  const z = parseStrictFiniteNumber(xyz.z, 'XYZ.z');

  if (x < 0 || y < 0 || z < 0) {
    throw new RangeError('Coordenadas XYZ não podem ser negativas.');
  }

  const xr = x / D65_XN;
  const yr = y / D65_YN;
  const zr = z / D65_ZN;

  const f = (t) => (t > LAB_EPSILON ? Math.cbrt(t) : (LAB_KAPPA * t + 16) / 116);

  const fx = f(xr);
  const fy = f(yr);
  const fz = f(zr);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

/**
 * Converte sRGB (0–255) diretamente para CIELAB (D65).
 */
export function rgbToLab(rgb) {
  return xyzToLab(rgbToXyz(rgb));
}

/**
 * Calcula a diferença perceptual CIEDE2000 (Delta E 2000) entre duas cores CIELAB.
 * Implementação conforme Sharma, Wu & Dalal (2005), com kL = kC = kH = 1.
 */
export function deltaE2000(lab1, lab2) {
  const { L: L1, a: a1, b: b1 } = validateLab(lab1, 'lab1');
  const { L: L2, a: a2, b: b2 } = validateLab(lab2, 'lab2');

  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;

  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + Math.pow(25, 7))));

  const a1Prime = (1 + G) * a1;
  const a2Prime = (1 + G) * a2;

  const C1Prime = Math.hypot(a1Prime, b1);
  const C2Prime = Math.hypot(a2Prime, b2);

  const computeHuePrime = (bVal, aPrimeVal) => {
    if (bVal === 0 && aPrimeVal === 0) {
      return 0;
    }
    const angle = Math.atan2(bVal, aPrimeVal) * RAD_TO_DEG;
    return angle >= 0 ? angle : angle + 360;
  };

  const h1Prime = computeHuePrime(b1, a1Prime);
  const h2Prime = computeHuePrime(b2, a2Prime);

  const dLPrime = L2 - L1;
  const dCPrime = C2Prime - C1Prime;

  let dhPrime = 0;
  if (C1Prime * C2Prime !== 0) {
    const diff = h2Prime - h1Prime;
    if (Math.abs(diff) <= 180) {
      dhPrime = diff;
    } else if (diff > 180) {
      dhPrime = diff - 360;
    } else {
      dhPrime = diff + 360;
    }
  }

  const dHPrime = 2 * Math.sqrt(C1Prime * C2Prime) * Math.sin((dhPrime / 2) * DEG_TO_RAD);

  const LbarPrime = (L1 + L2) / 2;
  const CbarPrime = (C1Prime + C2Prime) / 2;

  let hbarPrime = h1Prime + h2Prime;
  if (C1Prime * C2Prime !== 0) {
    if (Math.abs(h1Prime - h2Prime) <= 180) {
      hbarPrime = (h1Prime + h2Prime) / 2;
    } else if (h1Prime + h2Prime < 360) {
      hbarPrime = (h1Prime + h2Prime + 360) / 2;
    } else {
      hbarPrime = (h1Prime + h2Prime - 360) / 2;
    }
  }

  const T =
    1 -
    0.17 * Math.cos((hbarPrime - 30) * DEG_TO_RAD) +
    0.24 * Math.cos(2 * hbarPrime * DEG_TO_RAD) +
    0.32 * Math.cos((3 * hbarPrime + 6) * DEG_TO_RAD) -
    0.2 * Math.cos((4 * hbarPrime - 63) * DEG_TO_RAD);

  const dTheta = 30 * Math.exp(-Math.pow((hbarPrime - 275) / 25, 2));
  const CbarPrime7 = Math.pow(CbarPrime, 7);
  const RC = 2 * Math.sqrt(CbarPrime7 / (CbarPrime7 + Math.pow(25, 7)));

  const LbarMinus50Sq = Math.pow(LbarPrime - 50, 2);
  const SL = 1 + (0.015 * LbarMinus50Sq) / Math.sqrt(20 + LbarMinus50Sq);
  const SC = 1 + 0.045 * CbarPrime;
  const SH = 1 + 0.015 * CbarPrime * T;
  const RT = -Math.sin(2 * dTheta * DEG_TO_RAD) * RC;

  const termL = dLPrime / SL;
  const termC = dCPrime / SC;
  const termH = dHPrime / SH;

  return Math.sqrt(termL * termL + termC * termC + termH * termH + RT * termC * termH);
}

/**
 * Calcula a luminância relativa WCAG 2.1 (0 = preto, 1 = branco).
 */
export function getRelativeLuminance(rgb) {
  const { r, g, b } = validateRgb(rgb);
  const rl = srgbChannelToLinear(r / 255);
  const gl = srgbChannelToLinear(g / 255);
  const bl = srgbChannelToLinear(b / 255);
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

/**
 * Calcula a razão de contraste WCAG 2.1 entre duas cores RGB (1.00 a 21.00).
 */
export function getContrastRatio(rgb1, rgb2) {
  const lum1 = getRelativeLuminance(rgb1);
  const lum2 = getRelativeLuminance(rgb2);
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Aceita { r, g, b } ou string HEX e retorna todos os formatos convertidos.
 */
export function convertColor(input) {
  const rgb = typeof input === 'string' ? hexToRgb(input) : validateRgb(input);
  const lab = rgbToLab(rgb);
  return {
    rgb,
    hex: rgbToHex(rgb),
    hsl: rgbToHsl(rgb),
    hsv: rgbToHsv(rgb),
    cmyk: rgbToCmyk(rgb),
    lab: {
      L: Number(lab.L.toFixed(2)),
      a: Number(lab.a.toFixed(2)),
      b: Number(lab.b.toFixed(2)),
    },
  };
}

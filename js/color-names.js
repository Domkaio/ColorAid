/**
 * ColorAid — Biblioteca Interna de Nomes de Cores (color-names.js)
 * Paleta curada em português (Brasil) com comparação perceptual via CIELAB + CIEDE2000.
 *
 * Limiares heurísticos (NÃO são probabilidades estatísticas):
 * - confidence:
 *   - 'alta':  ΔE 2000 <= 4.5 (correspondência próxima dentro da paleta)
 *   - 'média': 4.5 < ΔE 2000 <= 10.0 (estimativa aproximada)
 *   - 'baixa': ΔE 2000 > 10.0 (cor distante das referências)
 * - approximate: true quando ΔE 2000 > 4.5.
 * - ambiguous: true quando ΔE 2000 > 2.0 e a diferença entre o 1º e o 2º candidato
 *   é menor que 2.2 (indicando duas referências perceptualmente muito próximas).
 */

import { hexToRgb, rgbToHsl, rgbToLab, validateRgb, deltaE2000 } from './color-converter.js';

export const HEURISTIC_THRESHOLDS = Object.freeze({
  highConfidenceMaxDeltaE: 4.5,
  mediumConfidenceMaxDeltaE: 10.0,
  approximateMinDeltaE: 4.5,
  ambiguousMinBestDeltaE: 2.0,
  ambiguousMaxGap: 2.2,
});

/**
 * Paleta de referência em português brasileiro cobrindo todas as famílias cromáticas
 * previstas no Documento Mestre (tons claros, escuros, saturados, dessaturados e neutros).
 */
const RAW_PALETTE = [
  // Brancos
  { name: 'Branco', hex: '#FFFFFF', category: 'Branco' },
  { name: 'Branco neve', hex: '#FAFAFA', category: 'Branco' },
  { name: 'Branco gelo', hex: '#F0F4F8', category: 'Branco' },
  { name: 'Marfim', hex: '#FFFFF0', category: 'Branco' },
  { name: 'Creme', hex: '#FFF5E1', category: 'Branco' },

  // Cinzas
  { name: 'Cinza muito claro', hex: '#E5E7EB', category: 'Cinza' },
  { name: 'Cinza claro', hex: '#D1D5DB', category: 'Cinza' },
  { name: 'Prata', hex: '#C0C0C0', category: 'Cinza' },
  { name: 'Cinza médio', hex: '#808080', category: 'Cinza' },
  { name: 'Cinza azulado', hex: '#64748B', category: 'Cinza' },
  { name: 'Cinza quente', hex: '#78716C', category: 'Cinza' },
  { name: 'Cinza escuro', hex: '#4B5563', category: 'Cinza' },
  { name: 'Cinza chumbo', hex: '#374151', category: 'Cinza' },
  { name: 'Grafite', hex: '#2B2F36', category: 'Cinza' },

  // Pretos
  { name: 'Preto carvão', hex: '#18181B', category: 'Preto' },
  { name: 'Preto', hex: '#000000', category: 'Preto' },

  // Vermelhos
  { name: 'Vermelho', hex: '#FF0000', category: 'Vermelho' },
  { name: 'Vermelho vivo', hex: '#E11D2E', category: 'Vermelho' },
  { name: 'Vermelho claro', hex: '#F87171', category: 'Vermelho' },
  { name: 'Carmesim', hex: '#DC143C', category: 'Vermelho' },
  { name: 'Vermelho escuro', hex: '#991B1B', category: 'Vermelho' },
  { name: 'Bordô', hex: '#7F1D1D', category: 'Vermelho' },
  { name: 'Vinho', hex: '#5C1124', category: 'Vermelho' },
  { name: 'Vermelho tijolo', hex: '#B22222', category: 'Vermelho' },
  { name: 'Vermelho coral', hex: '#EF4444', category: 'Vermelho' },

  // Laranjas
  { name: 'Laranja', hex: '#FF8000', category: 'Laranja' },
  { name: 'Laranja vivo', hex: '#F97316', category: 'Laranja' },
  { name: 'Laranja claro', hex: '#FDBA74', category: 'Laranja' },
  { name: 'Pêssego', hex: '#FFDAB9', category: 'Laranja' },
  { name: 'Damasco', hex: '#FB923C', category: 'Laranja' },
  { name: 'Laranja escuro', hex: '#C2410C', category: 'Laranja' },
  { name: 'Laranja queimado', hex: '#CC5500', category: 'Laranja' },
  { name: 'Terracota', hex: '#C45B3E', category: 'Laranja' },
  { name: 'Âmbar', hex: '#F59E0B', category: 'Laranja' },

  // Amarelos
  { name: 'Amarelo', hex: '#FFFF00', category: 'Amarelo' },
  { name: 'Amarelo claro', hex: '#FEF08A', category: 'Amarelo' },
  { name: 'Amarelo pastel', hex: '#FEF9C3', category: 'Amarelo' },
  { name: 'Amarelo limão', hex: '#EAB308', category: 'Amarelo' },
  { name: 'Amarelo ouro', hex: '#FFD700', category: 'Amarelo' },
  { name: 'Amarelo mostarda', hex: '#CA8A04', category: 'Amarelo' },
  { name: 'Amarelo ocre', hex: '#B47B2B', category: 'Amarelo' },
  { name: 'Bege', hex: '#F5F5DC', category: 'Amarelo' },
  { name: 'Areia', hex: '#E5D3B3', category: 'Amarelo' },
  { name: 'Cáqui', hex: '#C3B091', category: 'Amarelo' },

  // Verdes
  { name: 'Verde', hex: '#008000', category: 'Verde' },
  { name: 'Verde puro', hex: '#00FF00', category: 'Verde' },
  { name: 'Verde-amarelado', hex: '#B8E635', category: 'Verde' },
  { name: 'Verde limão', hex: '#84CC16', category: 'Verde' },
  { name: 'Verde claro', hex: '#86EFAC', category: 'Verde' },
  { name: 'Verde pastel', hex: '#DCFCE7', category: 'Verde' },
  { name: 'Verde menta', hex: '#6EE7B7', category: 'Verde' },
  { name: 'Pistache', hex: '#A3C962', category: 'Verde' },
  { name: 'Verde folha', hex: '#22C55E', category: 'Verde' },
  { name: 'Verde esmeralda', hex: '#10B981', category: 'Verde' },
  { name: 'Jade', hex: '#059669', category: 'Verde' },
  { name: 'Verde sálvia', hex: '#8FA998', category: 'Verde' },
  { name: 'Verde oliva', hex: '#808000', category: 'Verde' },
  { name: 'Verde oliva escuro', hex: '#4A4A14', category: 'Verde' },
  { name: 'Verde musgo', hex: '#4D6B2A', category: 'Verde' },
  { name: 'Verde floresta', hex: '#166534', category: 'Verde' },
  { name: 'Verde escuro', hex: '#14532D', category: 'Verde' },
  { name: 'Verde petróleo', hex: '#115E59', category: 'Verde' },
  { name: 'Verde petróleo escuro', hex: '#0B3B38', category: 'Verde' },

  // Cianos
  { name: 'Ciano', hex: '#00FFFF', category: 'Ciano' },
  { name: 'Ciano claro', hex: '#A5F3FC', category: 'Ciano' },
  { name: 'Água-marinha', hex: '#7FFFD4', category: 'Ciano' },
  { name: 'Turquesa', hex: '#14B8A6', category: 'Ciano' },
  { name: 'Turquesa claro', hex: '#5EEAD4', category: 'Ciano' },
  { name: 'Azul piscina', hex: '#06B6D4', category: 'Ciano' },
  { name: 'Ciano escuro', hex: '#0E7490', category: 'Ciano' },

  // Azuis
  { name: 'Azul', hex: '#0000FF', category: 'Azul' },
  { name: 'Azul bebê', hex: '#DBEAFE', category: 'Azul' },
  { name: 'Azul claro', hex: '#93C5FD', category: 'Azul' },
  { name: 'Azul celeste', hex: '#38BDF8', category: 'Azul' },
  { name: 'Azul médio', hex: '#3B82F6', category: 'Azul' },
  { name: 'Azul royal', hex: '#2563EB', category: 'Azul' },
  { name: 'Azul cobalto', hex: '#1D4ED8', category: 'Azul' },
  { name: 'Azul aço', hex: '#4682B4', category: 'Azul' },
  { name: 'Azul jeans', hex: '#3F628B', category: 'Azul' },
  { name: 'Azul petróleo', hex: '#164E63', category: 'Azul' },
  { name: 'Azul escuro', hex: '#1E3A8A', category: 'Azul' },
  { name: 'Azul noturno', hex: '#0A1466', category: 'Azul' },
  { name: 'Azul marinho', hex: '#0F172A', category: 'Azul' },
  { name: 'Índigo', hex: '#4338CA', category: 'Azul' },

  // Violetas
  { name: 'Violeta', hex: '#7C3AED', category: 'Violeta' },
  { name: 'Violeta claro', hex: '#C4B5FD', category: 'Violeta' },
  { name: 'Lavanda', hex: '#E9D5FF', category: 'Violeta' },
  { name: 'Lilás', hex: '#C084FC', category: 'Violeta' },
  { name: 'Violeta acinzentado', hex: '#8A7BC8', category: 'Violeta' },
  { name: 'Violeta escuro', hex: '#4C1D95', category: 'Violeta' },

  // Roxos
  { name: 'Roxo', hex: '#800080', category: 'Roxo' },
  { name: 'Roxo vibrante', hex: '#9333EA', category: 'Roxo' },
  { name: 'Ametista', hex: '#9966CC', category: 'Roxo' },
  { name: 'Orquídea', hex: '#BA55D3', category: 'Roxo' },
  { name: 'Malva', hex: '#A47DAB', category: 'Roxo' },
  { name: 'Ameixa', hex: '#6B2158', category: 'Roxo' },
  { name: 'Roxo escuro', hex: '#581C87', category: 'Roxo' },
  { name: 'Berinjela', hex: '#3B1838', category: 'Roxo' },

  // Rosas
  { name: 'Rosa', hex: '#EC4899', category: 'Rosa' },
  { name: 'Rosa bebê', hex: '#FCE7F3', category: 'Rosa' },
  { name: 'Rosa claro', hex: '#F9A8D4', category: 'Rosa' },
  { name: 'Rosa médio', hex: '#F472B6', category: 'Rosa' },
  { name: 'Rosa choque', hex: '#FF1493', category: 'Rosa' },
  { name: 'Magenta', hex: '#FF00FF', category: 'Rosa' },
  { name: 'Magenta escuro', hex: '#B8008A', category: 'Rosa' },
  { name: 'Fúcsia', hex: '#D946EF', category: 'Rosa' },
  { name: 'Framboesa', hex: '#BE185D', category: 'Rosa' },
  { name: 'Rosa escuro', hex: '#9D174D', category: 'Rosa' },
  { name: 'Rosa antigo', hex: '#C08081', category: 'Rosa' },
  { name: 'Salmão', hex: '#FA8072', category: 'Rosa' },
  { name: 'Coral', hex: '#FF7F50', category: 'Rosa' },

  // Marrons
  { name: 'Marrom', hex: '#8B4513', category: 'Marrom' },
  { name: 'Marrom claro', hex: '#C68B59', category: 'Marrom' },
  { name: 'Caramelo', hex: '#B4652A', category: 'Marrom' },
  { name: 'Canela', hex: '#A0522D', category: 'Marrom' },
  { name: 'Marrom avermelhado', hex: '#7C2D12', category: 'Marrom' },
  { name: 'Castanho', hex: '#6F4E37', category: 'Marrom' },
  { name: 'Chocolate', hex: '#5C3317', category: 'Marrom' },
  { name: 'Marrom escuro', hex: '#451A03', category: 'Marrom' },
  { name: 'Café', hex: '#3B2314', category: 'Marrom' },
  { name: 'Taupe', hex: '#8B7D7B', category: 'Marrom' },
  { name: 'Marrom acinzentado', hex: '#6D5D53', category: 'Marrom' },
];

export const COLOR_PALETTE = Object.freeze(
  RAW_PALETTE.map((entry) => {
    const rgb = hexToRgb(entry.hex);
    return Object.freeze({
      ...entry,
      rgb: Object.freeze(rgb),
      hsl: Object.freeze(rgbToHsl(rgb)),
      lab: Object.freeze(rgbToLab(rgb)),
    });
  })
);

function describeLightness(l) {
  if (l <= 14) return 'muito escura';
  if (l <= 34) return 'escura';
  if (l <= 66) return 'de luminosidade média';
  if (l <= 86) return 'clara';
  return 'muito clara';
}

function describeSaturation(s) {
  if (s <= 8) return 'neutra';
  if (s <= 25) return 'acinzentada';
  if (s <= 52) return 'de saturação moderada';
  if (s <= 78) return 'bem saturada';
  return 'vibrante';
}

/**
 * Identifica o nome perceptualmente mais próximo usando CIELAB + CIEDE2000.
 * Informa distância Delta E, confiança, aproximação e possível ambiguidade.
 */
export function identifyColorName(rgbInput) {
  const rgb = validateRgb(rgbInput);
  const targetLab = rgbToLab(rgb);
  const targetHsl = rgbToHsl(rgb);

  const ranked = COLOR_PALETTE.map((entry) => ({
    entry,
    deltaE: deltaE2000(targetLab, entry.lab),
  })).sort((a, b) => a.deltaE - b.deltaE);

  const best = ranked[0];
  const second = ranked[1];
  const bestDelta = Number(best.deltaE.toFixed(2));
  const secondDelta = Number(second.deltaE.toFixed(2));
  const gap = Number((second.deltaE - best.deltaE).toFixed(2));

  let confidence = 'alta';
  if (bestDelta > HEURISTIC_THRESHOLDS.mediumConfidenceMaxDeltaE) {
    confidence = 'baixa';
  } else if (bestDelta > HEURISTIC_THRESHOLDS.highConfidenceMaxDeltaE) {
    confidence = 'média';
  }

  const approximate = bestDelta > HEURISTIC_THRESHOLDS.approximateMinDeltaE;
  const ambiguous =
    bestDelta > HEURISTIC_THRESHOLDS.ambiguousMinBestDeltaE &&
    gap < HEURISTIC_THRESHOLDS.ambiguousMaxGap &&
    second.entry.name !== best.entry.name;

  const isNeutralCategory = ['Branco', 'Cinza', 'Preto'].includes(best.entry.category);
  const lightnessDesc = describeLightness(targetHsl.l);
  const saturationDesc = describeSaturation(targetHsl.s);

  let description = isNeutralCategory
    ? `Tom ${best.entry.category.toLowerCase()}, ${lightnessDesc} e aparência ${saturationDesc}.`
    : `${best.entry.category} ${lightnessDesc} e ${saturationDesc}.`;

  if (ambiguous) {
    description += ` Tonalidade próxima também de ${second.entry.name}.`;
  } else if (approximate) {
    description += ' Identificação aproximada dentro da paleta de referência.';
  }

  return {
    name: best.entry.name,
    category: best.entry.category,
    hexReference: best.entry.hex,
    deltaE: bestDelta,
    confidence,
    approximate,
    ambiguous,
    alternativeName: ambiguous ? second.entry.name : null,
    description,
    topMatches: ranked.slice(0, 3).map((item) => ({
      name: item.entry.name,
      category: item.entry.category,
      hex: item.entry.hex,
      deltaE: Number(item.deltaE.toFixed(2)),
    })),
  };
}

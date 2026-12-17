/**
 * ColorAid — Renderizadores de Interface de Cores (color-views.js)
 * Módulo responsável por construir os elementos DOM das telas de Histórico,
 * Favoritos, Detalhes da Cor, Comparação e diálogo de confirmação, mantendo app.js limpo.
 */

import { analyzeColor, compareColors, formatFamilyAndTone } from './color-engine.js';

const SOURCE_LABELS = Object.freeze({
  'live-camera': 'Câmera ao vivo',
  'photo-picker': 'Fotografia / Picker',
  imported: 'Importada',
});

const SOURCE_SHORT_LABELS = Object.freeze({
  'live-camera': 'Câmera',
  'photo-picker': 'Foto',
  imported: 'Backup',
});

export function formatDateTimePtBr(isoString) {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return isoString || '—';
  }
}

export function formatCompactDateTimePtBr(isoString) {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '—';
  }
}

function createSvgIcon(paths, { filled = false } = {}) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (filled) {
    svg.style.fill = 'currentColor';
  }
  paths.forEach(([tag, attrs]) => {
    const el = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    svg.appendChild(el);
  });
  return svg;
}

export function formatRgbString(rgb) {
  return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
}

export function formatHslString(hsl) {
  return `hsl(${hsl.h}°, ${hsl.s}%, ${hsl.l}%)`;
}

export function formatHsvString(hsv) {
  return `hsv(${hsv.h}°, ${hsv.s}%, ${hsv.v}%)`;
}

export function formatCmykString(cmyk) {
  return `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`;
}

export function formatColorSpeech(analysis) {
  const hexSpelled = analysis.hex.replace('#', '').split('').join(' ');
  const parts = [
    `${analysis.name}.`,
    analysis.description,
    `Código hexadecimal ${hexSpelled}.`,
    `R G B: vermelho ${analysis.rgb.r}, verde ${analysis.rgb.g}, azul ${analysis.rgb.b}.`,
  ];
  return parts.join(' ');
}

export function formatAllColorDataText(analysis) {
  return [
    `Nome estimado: ${analysis.name}`,
    `Categoria: ${analysis.category}`,
    `Descrição: ${analysis.description}`,
    `HEX: ${analysis.hex}`,
    `RGB: ${formatRgbString(analysis.rgb)}`,
    `HSL: ${formatHslString(analysis.hsl)}`,
    `HSV: ${formatHsvString(analysis.hsv)}`,
    `CMYK (aprox.): ${formatCmykString(analysis.cmyk)}`,
    `Temperatura cromática (aprox. HSL, não Kelvin): ${analysis.temperature.label}`,
    `Luminosidade relativa: ${analysis.luminance.percent}%`,
    `Contraste com branco: ${analysis.contrast.white}:1`,
    `Contraste com preto: ${analysis.contrast.black}:1`,
    `Texto recomendado: ${analysis.contrast.recommendedText.label} (${analysis.contrast.recommendedText.hex})`,
  ].join('\n');
}

/**
 * Copia texto para a área de transferência com fallback seguro para WebViews.
 */
export async function copyTextToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Recua para textarea temporário
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Renderiza a lista compacta de amostras em Histórico ou Favoritos.
 * Prioriza amostra visual, Família · Tom, HEX e origem + data/hora curta.
 */
export function renderSampleList(containerEl, samples, { onOpen, onToggleFavorite, onDelete, onCompare }) {
  if (!containerEl) return;
  containerEl.textContent = '';

  const fragment = document.createDocumentFragment();

  samples.forEach((sample) => {
    const card = document.createElement('article');
    card.className = 'sample-item sample-item--compact card';
    card.setAttribute('data-sample-id', sample.id);

    const shortLabel =
      sample.hsl && sample.category
        ? formatFamilyAndTone(sample.hsl, sample.category).shortLabel
        : sample.name;

    // Área principal clicável para abrir Detalhes da Cor
    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'sample-item-main';
    mainBtn.setAttribute('aria-label', `Abrir detalhes de ${shortLabel}, ${sample.hex}`);
    mainBtn.addEventListener('click', () => onOpen?.(sample));

    const swatch = document.createElement('span');
    swatch.className = 'sample-item-swatch';
    swatch.style.backgroundColor = sample.hex;
    swatch.setAttribute('aria-hidden', 'true');

    const body = document.createElement('span');
    body.className = 'sample-item-body';

    const nameEl = document.createElement('span');
    nameEl.className = 'sample-item-name';
    nameEl.textContent = shortLabel;

    const hexEl = document.createElement('span');
    hexEl.className = 'sample-item-codes';
    hexEl.textContent = sample.hex;

    const metaEl = document.createElement('span');
    metaEl.className = 'sample-item-meta';
    metaEl.textContent = `${SOURCE_SHORT_LABELS[sample.source] || 'Local'} · ${formatCompactDateTimePtBr(sample.createdAt)}`;

    body.append(nameEl, hexEl, metaEl);
    mainBtn.append(swatch, body);

    const actions = document.createElement('div');
    actions.className = 'sample-item-actions';

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = sample.favorite
      ? 'btn btn--ghost btn--icon-only is-favorite'
      : 'btn btn--ghost btn--icon-only';
    favBtn.setAttribute('aria-pressed', String(Boolean(sample.favorite)));
    favBtn.setAttribute(
      'aria-label',
      sample.favorite ? `Remover ${shortLabel} dos favoritos` : `Favoritar ${shortLabel}`
    );
    favBtn.appendChild(
      createSvgIcon(
        [['polygon', { points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2' }]],
        { filled: Boolean(sample.favorite) }
      )
    );
    favBtn.addEventListener('click', () => onToggleFavorite?.(sample));

    const compareBtn = document.createElement('button');
    compareBtn.type = 'button';
    compareBtn.className = 'btn btn--ghost btn--icon-only';
    compareBtn.setAttribute('aria-label', `Comparar ${shortLabel}`);
    compareBtn.appendChild(
      createSvgIcon([
        ['circle', { cx: '9', cy: '12', r: '5' }],
        ['circle', { cx: '15', cy: '12', r: '5' }],
      ])
    );
    compareBtn.addEventListener('click', () => onCompare?.(sample));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn--ghost btn--icon-only btn--icon-danger';
    delBtn.setAttribute('aria-label', `Excluir ${shortLabel}`);
    delBtn.appendChild(
      createSvgIcon([
        ['path', { d: 'M3 6h18' }],
        ['path', { d: 'M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2' }],
        ['path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }],
      ])
    );
    delBtn.addEventListener('click', () => onDelete?.(sample));

    actions.append(favBtn, compareBtn, delBtn);
    card.append(mainBtn, actions);
    fragment.appendChild(card);
  });

  containerEl.appendChild(fragment);
}

/**
 * Renderiza a tela completa de Detalhes da Cor.
 */
export function renderColorDetails(
  containerEl,
  sampleOrAnalysis,
  { onCopy, onSpeak, onStopSpeak, onToggleFavorite, onDelete, onCompare, onSaveAsNew }
) {
  if (!containerEl) return;
  containerEl.textContent = '';

  const analysis = analyzeColor(sampleOrAnalysis.rgb || sampleOrAnalysis.hex);
  const isSaved = Boolean(sampleOrAnalysis.id);
  const isFavorite = Boolean(sampleOrAnalysis.favorite);

  // Banner principal com contraste calculado
  const hero = document.createElement('div');
  hero.className = 'detail-hero card';

  const swatchBox = document.createElement('div');
  swatchBox.className = 'detail-swatch';
  swatchBox.style.backgroundColor = analysis.hex;
  swatchBox.style.color = analysis.contrast.recommendedText.hex;

  const swatchHex = document.createElement('span');
  swatchHex.className = 'detail-swatch-hex';
  swatchHex.textContent = analysis.hex;

  const swatchName = document.createElement('span');
  swatchName.className = 'detail-swatch-name';
  swatchName.textContent = analysis.name;

  const swatchHint = document.createElement('span');
  swatchHint.className = 'detail-swatch-hint';
  swatchHint.textContent = `${analysis.contrast.recommendedText.label} · Contraste ${analysis.contrast.recommendedText.ratio}:1 (${analysis.contrast.wcagOnRecommended.label})`;

  swatchBox.append(swatchHex, swatchName, swatchHint);

  const badgeRow = document.createElement('div');
  badgeRow.className = 'detail-badges';

  const catBadge = document.createElement('span');
  catBadge.className = 'badge badge--info';
  catBadge.textContent = `Família: ${analysis.category}`;
  badgeRow.appendChild(catBadge);

  const confBadge = document.createElement('span');
  confBadge.className = analysis.approximate ? 'badge badge--upcoming' : 'badge badge--available';
  confBadge.textContent = analysis.approximate
    ? `Estimativa aproximada (ΔE ${analysis.deltaE})`
    : `Correspondência próxima (ΔE ${analysis.deltaE})`;
  badgeRow.appendChild(confBadge);

  if (analysis.ambiguous && analysis.alternativeName) {
    const ambBadge = document.createElement('span');
    ambBadge.className = 'badge badge--upcoming';
    ambBadge.textContent = `Próxima de: ${analysis.alternativeName}`;
    badgeRow.appendChild(ambBadge);
  }

  const descEl = document.createElement('p');
  descEl.className = 'detail-description';
  descEl.textContent = analysis.description;

  const actionBar = document.createElement('div');
  actionBar.className = 'detail-actions';

  const speakBtn = document.createElement('button');
  speakBtn.type = 'button';
  speakBtn.className = 'btn btn--primary btn--sm';
  speakBtn.textContent = 'Ouvir cor';
  speakBtn.addEventListener('click', () => onSpeak?.(analysis));

  const stopSpeakBtn = document.createElement('button');
  stopSpeakBtn.type = 'button';
  stopSpeakBtn.className = 'btn btn--ghost btn--sm';
  stopSpeakBtn.textContent = 'Parar voz';
  stopSpeakBtn.addEventListener('click', () => onStopSpeak?.());

  const compareBtn = document.createElement('button');
  compareBtn.type = 'button';
  compareBtn.className = 'btn btn--secondary btn--sm';
  compareBtn.textContent = 'Comparar com outra cor';
  compareBtn.addEventListener('click', () => onCompare?.(sampleOrAnalysis, analysis));

  actionBar.append(speakBtn, stopSpeakBtn, compareBtn);

  if (isSaved) {
    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = isFavorite ? 'btn btn--secondary btn--sm' : 'btn btn--ghost btn--sm';
    favBtn.setAttribute('aria-pressed', String(isFavorite));
    favBtn.textContent = isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
    favBtn.addEventListener('click', () => onToggleFavorite?.(sampleOrAnalysis));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn--danger-outline btn--sm';
    delBtn.textContent = 'Excluir amostra';
    delBtn.addEventListener('click', () => onDelete?.(sampleOrAnalysis));

    actionBar.append(favBtn, delBtn);
  } else {
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn btn--secondary btn--sm';
    saveBtn.textContent = 'Salvar no histórico';
    saveBtn.addEventListener('click', () => onSaveAsNew?.(analysis));
    actionBar.appendChild(saveBtn);
  }

  hero.append(swatchBox, badgeRow, descEl, actionBar);

  // Grade técnica com botões de cópia
  const techCard = document.createElement('section');
  techCard.className = 'card detail-tech';

  const techTitle = document.createElement('h2');
  techTitle.className = 'settings-group-title';
  techTitle.textContent = 'Informações técnicas';

  const formats = [
    { label: 'HEX', value: analysis.hex },
    { label: 'RGB', value: formatRgbString(analysis.rgb) },
    { label: 'HSL', value: formatHslString(analysis.hsl) },
    { label: 'HSV / HSB', value: formatHsvString(analysis.hsv) },
    { label: 'CMYK (aproximado)', value: formatCmykString(analysis.cmyk) },
    { label: 'CIELAB (D65)', value: `L* ${analysis.lab.L}, a* ${analysis.lab.a}, b* ${analysis.lab.b}` },
  ];

  const dl = document.createElement('dl');
  dl.className = 'detail-specs-grid';

  formats.forEach((fmt) => {
    const row = document.createElement('div');
    row.className = 'detail-spec-row';

    const left = document.createElement('div');
    left.className = 'detail-spec-text';
    const dt = document.createElement('dt');
    dt.textContent = fmt.label;
    const dd = document.createElement('dd');
    const code = document.createElement('code');
    code.textContent = fmt.value;
    dd.appendChild(code);
    left.append(dt, dd);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn--ghost btn--compact';
    copyBtn.textContent = `Copiar ${fmt.label.split(' ')[0]}`;
    copyBtn.addEventListener('click', () => onCopy?.(fmt.value, fmt.label));

    row.append(left, copyBtn);
    dl.appendChild(row);
  });

  const copyAllBtn = document.createElement('button');
  copyAllBtn.type = 'button';
  copyAllBtn.className = 'btn btn--secondary btn--sm';
  copyAllBtn.textContent = 'Copiar todos os dados';
  copyAllBtn.addEventListener('click', () =>
    onCopy?.(formatAllColorDataText(analysis), 'todos os dados da cor')
  );

  techCard.append(techTitle, dl, copyAllBtn);

  // Percepção, temperatura e contraste
  const metricsCard = document.createElement('section');
  metricsCard.className = 'card detail-metrics';

  const metricsTitle = document.createElement('h2');
  metricsTitle.className = 'settings-group-title';
  metricsTitle.textContent = 'Contraste e propriedades perceptuais';

  const metricsGrid = document.createElement('dl');
  metricsGrid.className = 'detail-metrics-grid';

  const metricRows = [
    {
      label: 'Temperatura cromática (aprox. HSL — não Kelvin)',
      value: `${analysis.temperature.label} — ${analysis.temperature.detail}`,
    },
    { label: 'Luminosidade relativa', value: `${analysis.luminance.percent}% (índice ${analysis.luminance.relative})` },
    { label: 'Contraste com branco (#FFFFFF)', value: `${analysis.contrast.white}:1` },
    { label: 'Contraste com preto (#000000)', value: `${analysis.contrast.black}:1` },
    {
      label: 'Texto recomendado sobre esta cor',
      value: `${analysis.contrast.recommendedText.label} (${analysis.contrast.recommendedText.hex}) — ${analysis.contrast.wcagOnRecommended.label}`,
    },
  ];

  if (sampleOrAnalysis.createdAt) {
    metricRows.push({
      label: 'Registrada em',
      value: `${formatDateTimePtBr(sampleOrAnalysis.createdAt)} (${SOURCE_LABELS[sampleOrAnalysis.source] || 'Local'})`,
    });
  }

  metricRows.forEach((m) => {
    const item = document.createElement('div');
    item.className = 'metric-box';
    const dt = document.createElement('dt');
    dt.textContent = m.label;
    const dd = document.createElement('dd');
    dd.textContent = m.value;
    item.append(dt, dd);
    metricsGrid.appendChild(item);
  });

  const disclaimer = document.createElement('p');
  disclaimer.className = 'setting-help';
  disclaimer.textContent =
    'Nota: nomes de cores são estimativas perceptuais (CIELAB / Delta E 2000). Em fotos ou câmera, iluminação, exposição e balanço de branco influenciam os pixels capturados.';

  metricsCard.append(metricsTitle, metricsGrid, disclaimer);

  containerEl.append(hero, techCard, metricsCard);
}

/**
 * Renderiza o resultado da comparação entre duas cores.
 */
export function renderComparisonResult(containerEl, hexA, hexB, { onSpeakComparison }) {
  if (!containerEl) return;
  containerEl.textContent = '';

  let result;
  try {
    result = compareColors(hexA, hexB);
  } catch (err) {
    const errBox = document.createElement('p');
    errBox.className = 'empty-state-desc';
    errBox.textContent = err?.message || 'Informe dois códigos HEX válidos para comparar.';
    containerEl.appendChild(errBox);
    return;
  }

  const pair = document.createElement('div');
  pair.className = 'compare-swatches';

  [
    { label: 'Cor A', data: result.colorA },
    { label: 'Cor B', data: result.colorB },
  ].forEach(({ label, data }) => {
    const box = document.createElement('div');
    box.className = 'compare-swatch-card';
    box.style.backgroundColor = data.hex;
    box.style.color = data.contrast.recommendedText.hex;

    const tag = document.createElement('span');
    tag.className = 'compare-swatch-tag';
    tag.textContent = label;

    const name = document.createElement('strong');
    name.textContent = data.name;

    const code = document.createElement('code');
    code.textContent = `${data.hex} · RGB(${data.rgb.r}, ${data.rgb.g}, ${data.rgb.b})`;

    box.append(tag, name, code);
    pair.appendChild(box);
  });

  const summary = document.createElement('p');
  summary.className = 'compare-summary';
  summary.textContent = result.summary;

  const metrics = document.createElement('dl');
  metrics.className = 'detail-metrics-grid';

  [
    { label: 'Distância perceptual (ΔE 2000)', value: `${result.deltaE} — ${result.similarityLabel}` },
    { label: 'Contraste entre A e B (WCAG)', value: `${result.contrastRatio}:1 — ${result.wcag.label}` },
    { label: 'Diferença de matiz', value: `${result.hueDiff}°` },
    {
      label: 'Diferença de luminosidade',
      value: `${result.lightnessDiff > 0 ? '+' : ''}${result.lightnessDiff}%`,
    },
    {
      label: 'Diferença de saturação',
      value: `${result.saturationDiff > 0 ? '+' : ''}${result.saturationDiff}%`,
    },
  ].forEach((m) => {
    const item = document.createElement('div');
    item.className = 'metric-box';
    const dt = document.createElement('dt');
    dt.textContent = m.label;
    const dd = document.createElement('dd');
    dd.textContent = m.value;
    item.append(dt, dd);
    metrics.appendChild(item);
  });

  const speakBtn = document.createElement('button');
  speakBtn.type = 'button';
  speakBtn.className = 'btn btn--secondary btn--sm';
  speakBtn.textContent = 'Ouvir resumo da comparação';
  speakBtn.addEventListener('click', () => {
    const speech = `Comparação entre ${result.colorA.name} e ${result.colorB.name}. ${result.summary} Contraste de ${result.contrastRatio} para 1.`;
    onSpeakComparison?.(speech);
  });

  containerEl.append(pair, summary, metrics, speakBtn);
}

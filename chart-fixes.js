'use strict';
/*
 * SimpleSciPlot Studio v0.10.9 — histogram + scatter + KDE + SCI heatmap redesign
 *
 * Histogram principles in this patch:
 * - X is always a true continuous linear numeric axis.
 * - X tick labels always follow one regular nice step; padded display edges are not labelled.
 * - Histogram bars always occupy the full bin interval and remain touching.
 * - Apparent bar width is controlled only through binning (auto/manual bin count), never by shrinking SVG rectangles.
 * - Multi-variable facets reserve space for tick labels, so panel spacing does not overlap labels.
 * - Legend swatches scale with legend font size and use one row whenever the canvas is wide enough.
 * Scatter principles in this patch:
 * - Scatter legends use the actual point marker, never bar-chart color blocks.
 * - Regression line style and width are independent controls.
 * - Correlation statistics are a draggable annotation block with automatic empty-corner placement.
 * - Regression lines remain limited to each group's observed X range.
 */
(() => {
  const originalGallerySpecificPropertyHtml = gallerySpecificPropertyHtml;
  const originalGalleryMethodNoteText = galleryMethodNoteText;
  const originalGallerySeriesPropertyHtml = gallerySeriesPropertyHtml;
  const originalAnalyzeXY = analyzeXY;
  const originalGalleryDragSnapshot = galleryDragSnapshot;
  const originalGalleryApplyDrag = galleryApplyDrag;
  const num = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const clampLocal = (v, a, b) => Math.max(a, Math.min(b, v));
  const finiteValues = arr => arr.map(Number).filter(Number.isFinite);
  function ensureFixSettings() {
    const s = state.gallery.settings;
    if (typeof s.histAutoBins !== 'boolean') s.histAutoBins = true;
    if (!['frequency', 'density', 'percent'].includes(s.histogramScale)) s.histogramScale = 'frequency';
    if (!['facet', 'dodge', 'overlay', 'stacked'].includes(s.histDisplayMode)) s.histDisplayMode = 'facet';
    if (typeof s.histMirror !== 'boolean') s.histMirror = false;
    if (typeof s.histHighlight !== 'boolean') s.histHighlight = false;
    if (s.histHlMin === undefined) s.histHlMin = null;
    if (s.histHlMax === undefined) s.histHlMax = null;
    if (typeof s.histHighlightColor !== 'string' || !s.histHighlightColor.trim()) s.histHighlightColor = '#E8A13C';
    if (!['auto', 'independent', 'shared'].includes(s.histAxisMode)) s.histAxisMode = 'auto';
    if (!['group', 'overall'].includes(s.scatterFitMode)) s.scatterFitMode = 'group';
    if (!['solid', 'dashed', 'dotted', 'dashdot'].includes(s.scatterRegressionLineStyle)) s.scatterRegressionLineStyle = 'solid';
    if (!Number.isFinite(Number(s.scatterRegressionLineWidth))) s.scatterRegressionLineWidth = 1.35;
    if (typeof s.scatterFitBand !== 'boolean') s.scatterFitBand = true;
    if (!Number.isFinite(Number(s.scatterBandOpacity))) s.scatterBandOpacity = 0.18;
    if (!['auto', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'manual'].includes(s.scatterStatsPosition)) s.scatterStatsPosition = 'auto';
    if (!Number.isFinite(Number(s.scatterStatsX))) s.scatterStatsX = 120;
    if (!Number.isFinite(Number(s.scatterStatsY))) s.scatterStatsY = 90;
    if (!['neutral', 'series'].includes(s.scatterStatsColorMode)) s.scatterStatsColorMode = 'neutral';
    if (!Number.isFinite(Number(s.scatterStatsWeight))) s.scatterStatsWeight = Number(s.globalFontWeight) || 400;
    if (typeof s.scatterStatsFrame !== 'boolean') s.scatterStatsFrame = false;
    if (typeof s.scatterStatsColor !== 'string' || !s.scatterStatsColor.trim()) s.scatterStatsColor = '#263238';
    if (typeof s.legendColor !== 'string' || !s.legendColor.trim()) s.legendColor = '#263238';
    // 图例符号沿用原有四档：自动 / 点线 / 线条 / 色块；旧版“仅组名”状态回退到自动（按图型决定）。
    if (!['auto', 'marker-line', 'line', 'swatch'].includes(s.legendSymbol)) s.legendSymbol = 'auto';
    if (!['r-r2', 'r-r2-p', 'r2-p', 'equation-r2', 'equation-r2-p'].includes(s.scatterStatsContent)) s.scatterStatsContent = 'r-r2';
    if (!Number.isFinite(Number(s.histFacetGap))) s.histFacetGap = 14;
    if (!['compact', 'standard', 'relaxed', 'manual'].includes(s.histXRangePreset)) s.histXRangePreset = 'standard';
    if (!Number.isFinite(Number(s.histXPaddingPct))) s.histXPaddingPct = 6;
    if (s.histManualXMin === undefined) s.histManualXMin = null;
    if (s.histManualXMax === undefined) s.histManualXMax = null;
    // KDE uses dedicated styling so line thickness and fill opacity no longer
    // collide with generic series opacity / lineWidth settings.
    if (!['curve', 'hist-kde', 'ridge'].includes(s.kdeDisplayMode)) s.kdeDisplayMode = 'curve';
    if (!['auto', 'manual'].includes(s.kdeBandwidthMode)) s.kdeBandwidthMode = 'auto';
    if (!Number.isFinite(Number(s.kdeBandwidthScale))) s.kdeBandwidthScale = 1;
    if (!Number.isFinite(Number(s.kdeLineWidth))) s.kdeLineWidth = 1.5;
    if (!Number.isFinite(Number(s.kdeLineOpacity))) s.kdeLineOpacity = 1;
    // v0.19.0: outline only by default. Overlapping translucent fills turn
    // muddy with three or more groups, which is the usual case.
    if (typeof s.kdeFillEnabled !== 'boolean') s.kdeFillEnabled = false;
    if (!Number.isFinite(Number(s.kdeFillOpacity))) s.kdeFillOpacity = 0.4;
    if (!['solid', 'dashed', 'dotted', 'dashdot'].includes(s.kdeLineStyle)) s.kdeLineStyle = 'solid';
    if (typeof s.kdeShowRug !== 'boolean') s.kdeShowRug = false;
    if (!Number.isFinite(Number(s.kdeRugHeight))) s.kdeRugHeight = 8;
    if (typeof s.kdeHistAutoBins !== 'boolean') s.kdeHistAutoBins = true;
    if (!Number.isFinite(Number(s.kdeHistBins))) s.kdeHistBins = 8;
    if (!Number.isFinite(Number(s.kdeHistOpacity))) s.kdeHistOpacity = 0.35;
    if (typeof s.kdeHistEnabled !== 'boolean') s.kdeHistEnabled = false;
    if (!['series', 'pergroup', 'custom'].includes(s.kdeHistColorMode)) s.kdeHistColorMode = 'series';
    if (typeof s.kdeHistColor !== 'string' || !s.kdeHistColor) s.kdeHistColor = '#b8b8b8';
    if (!Number.isFinite(Number(s.kdeFacetGap))) s.kdeFacetGap = 22;
    if (!Number.isFinite(Number(s.kdeRidgeOverlap))) s.kdeRidgeOverlap = 0.55;
    if (!Number.isFinite(Number(s.kdeRidgeHeight))) s.kdeRidgeHeight = 0.78;
    // v1.9.168 桑基图：老项目没有这些键时补齐，避免属性面板显示 undefined。
    if (!Number.isFinite(Number(s.sankeyNodeWidth))) s.sankeyNodeWidth = 16;
    if (!Number.isFinite(Number(s.sankeyNodePadding))) s.sankeyNodePadding = 16;
    if (!Number.isFinite(Number(s.sankeyCurvature))) s.sankeyCurvature = 0.5;
    if (!Number.isFinite(Number(s.sankeyLinkOpacity))) s.sankeyLinkOpacity = 0.35;
    if (!['gradient', 'source', 'target', 'single'].includes(s.sankeyLinkColorMode)) s.sankeyLinkColorMode = 'source';
    if (!['input', 'auto'].includes(s.sankeyNodeOrder)) s.sankeyNodeOrder = 'input';
    if (typeof s.sankeyLinkColor !== 'string' || !s.sankeyLinkColor) s.sankeyLinkColor = '#8fa3ad';
    if (!['layer', 'single'].includes(s.sankeyNodeFillMode)) s.sankeyNodeFillMode = 'layer';
    if (typeof s.sankeyNodeColor !== 'string' || !s.sankeyNodeColor) s.sankeyNodeColor = '#4f9c86';
    if (!Number.isFinite(Number(s.sankeyNodeBorderWidth))) s.sankeyNodeBorderWidth = 0;
    if (typeof s.sankeyNodeBorderColor !== 'string' || !s.sankeyNodeBorderColor) s.sankeyNodeBorderColor = '#ffffff';
    if (typeof s.sankeyShowNodeName !== 'boolean') s.sankeyShowNodeName = true;
    if (typeof s.sankeyShowNodeValue !== 'boolean') s.sankeyShowNodeValue = false;
    if (!['value', 'percent', 'both'].includes(s.sankeyNodeValueMode)) s.sankeyNodeValueMode = 'value';
    if (!Number.isFinite(Number(s.sankeyNodeNameSize))) s.sankeyNodeNameSize = 12;
    if (!Number.isFinite(Number(s.sankeyNodeNameWeight))) s.sankeyNodeNameWeight = 600;
    if (typeof s.sankeyNodeNameColor !== 'string' || !s.sankeyNodeNameColor) s.sankeyNodeNameColor = '#20262b';
    if (!Number.isFinite(Number(s.sankeyNodeValueSize))) s.sankeyNodeValueSize = 10;
    if (!Number.isFinite(Number(s.sankeyNodeValueWeight))) s.sankeyNodeValueWeight = 400;
    if (typeof s.sankeyNodeValueColor !== 'string' || !s.sankeyNodeValueColor) s.sankeyNodeValueColor = '#5f6d75';
    if (typeof s.sankeyShowLinkValue !== 'boolean') s.sankeyShowLinkValue = false;
    if (!Number.isFinite(Number(s.sankeyLinkValueSize))) s.sankeyLinkValueSize = 10;
    if (!Number.isFinite(Number(s.sankeyLinkValueWeight))) s.sankeyLinkValueWeight = 400;
    if (typeof s.sankeyLinkValueColor !== 'string' || !s.sankeyLinkValueColor) s.sankeyLinkValueColor = '#5f6d75';
    if (!Number.isFinite(Number(s.sankeyLinkValueDecimals))) s.sankeyLinkValueDecimals = 1;
    if (typeof s.sankeyShowLayerTitles !== 'boolean') s.sankeyShowLayerTitles = true;
    if (typeof s.sankeyLayerTitles !== 'string') s.sankeyLayerTitles = '';
    if (!Number.isFinite(Number(s.sankeyLayerTitleSize))) s.sankeyLayerTitleSize = 13;
    if (!Number.isFinite(Number(s.sankeyLayerTitleWeight))) s.sankeyLayerTitleWeight = 600;
    if (typeof s.sankeyLayerTitleColor !== 'string' || !s.sankeyLayerTitleColor) s.sankeyLayerTitleColor = '#20262b';
    // v0.10.0 exposed a visual rectangle-width scale. It is intentionally ignored now:
    // histogram bar width must equal the numerical bin interval.
    return s;
  }
  function niceStepLocal(raw) {
    const value = Math.abs(Number(raw) || 0);
    if (!(value > 0)) return 1;
    const power = Math.floor(Math.log10(value));
    const scale = Math.pow(10, power);
    const unit = value / scale;
    const niceUnit = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
    return niceUnit * scale;
  }
  function prettyNumber(v, step = null) {
    const value = Number(v);
    if (!Number.isFinite(value)) return '';
    const ref = Math.abs(Number(step) || 0);
    let digits = 0;
    if (ref > 0) {
      // Preserve fractional nice steps such as 2.5 (do not round 47.5 -> 48).
      const fixed = ref.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
      const dot = fixed.indexOf('.');
      digits = dot >= 0 ? clampLocal(fixed.length - dot - 1, 0, 6) : 0;
    }
    let text = value.toFixed(digits);
    if (digits > 0) text = text.replace(/0+$/, '').replace(/\.$/, '');
    return text === '-0' ? '0' : text;
  }
  function autoHistogramBinCount(values) {
    const a = finiteValues(values).sort((x, y) => x - y);
    const n = a.length;
    if (n <= 1) return 1;
    const min = a[0], max = a[n - 1], range = max - min;
    if (!(range > 0)) return 1;
    const q1 = quantileByMethod(a, 0.25, 'linear7');
    const q3 = quantileByMethod(a, 0.75, 'linear7');
    const iqr = q3 - q1;
    const fdWidth = iqr > 0 ? 2 * iqr * Math.pow(n, -1 / 3) : 0;
    const fdBins = fdWidth > 0 ? Math.ceil(range / fdWidth) : NaN;
    const sturges = Math.ceil(Math.log2(n) + 1);
    let suggested = Number.isFinite(fdBins) && fdBins >= 3 ? fdBins : sturges;
    return clampLocal(Math.round(suggested), 2, Math.min(40, Math.max(2, n)));
  }
  function resolvedHistogramBinCount(values, requested, auto) {
    const n = finiteValues(values).length;
    if (!n) return 1;
    if (auto) return autoHistogramBinCount(values);
    return clampLocal(Math.round(Number(requested) || 10), 2, 40);
  }

  function resolvedHistogramGeometry(values, requested, auto) {
    const arr = finiteValues(values).sort((a, b) => a - b);
    if (!arr.length) return { domainMin: 0, domainMax: 1, binWidth: 1, bins: 1 };
    let dataMin = arr[0], dataMax = arr[arr.length - 1];
    if (!(dataMax > dataMin)) {
      const pad = Math.abs(dataMin || 1) * 0.05 || 0.5;
      dataMin -= pad;
      dataMax += pad;
    }

    const target = resolvedHistogramBinCount(arr, requested, auto);
    const range = dataMax - dataMin;
    if (!auto) {
      // Manual bin count means exactly that many touching bins. We still pad the
      // domain to simple boundaries, then divide that continuous domain exactly.
      const edgeStep = niceStepLocal(range / Math.max(4, Math.min(8, target)));
      let domainMin = Math.floor(dataMin / edgeStep) * edgeStep;
      let domainMax = Math.ceil(dataMax / edgeStep) * edgeStep;
      if (!(domainMax > domainMin)) domainMax = domainMin + edgeStep;
      const binWidth = (domainMax - domainMin) / target;
      return {
        domainMin: Number(domainMin.toFixed(12)),
        domainMax: Number(domainMax.toFixed(12)),
        binWidth: Number(binWidth.toFixed(12)),
        bins: target
      };
    }
    // Automatic mode prefers a readable numerical bin width, so edges and ticks
    // naturally land on values such as 5.5, 5.6... or 20, 25, 30....
    let width = niceStepLocal(range / Math.max(1, target));
    let domainMin = Math.floor(dataMin / width) * width;
    let domainMax = Math.ceil(dataMax / width) * width;
    let bins = Math.round((domainMax - domainMin) / width);
    let guard = 0;
    while ((bins > 30 || bins < 2) && guard++ < 10) {
      width = bins > 30 ? niceStepLocal(width * 1.6) : niceStepLocal(width / 2);
      domainMin = Math.floor(dataMin / width) * width;
      domainMax = Math.ceil(dataMax / width) * width;
      bins = Math.round((domainMax - domainMin) / width);
    }
    bins = clampLocal(bins, 2, 40);
    domainMax = domainMin + bins * width;
    return {
      domainMin: Number(domainMin.toFixed(12)),
      domainMax: Number(domainMax.toFixed(12)),
      binWidth: Number(width.toFixed(12)),
      bins
    };
  }
  function histogramXTicks(geometry, maxTicks = 8) {
    const edges = Array.from({ length: geometry.bins + 1 }, (_, i) =>
      Number((geometry.domainMin + i * geometry.binWidth).toFixed(12))
    );
    if (edges.length <= maxTicks) return edges;
    const stride = Math.ceil(geometry.bins / Math.max(2, maxTicks - 1));
    const ticks = edges.filter((_, i) => i % stride === 0);
    const last = edges[edges.length - 1];
    if (Math.abs(ticks[ticks.length - 1] - last) > Math.abs(geometry.binWidth) * 1e-8) ticks.push(last);
    return ticks;
  }
  function histogramFrequencyTicks(maxValue) {
    const maxV = Math.max(1, Number(maxValue) || 1);
    const step = Math.max(1, niceStepLocal(maxV / 5));
    const end = Math.ceil(maxV / step) * step;
    const ticks = [];
    for (let v = 0; v <= end + step * 0.25; v += step) {
      ticks.push(Number(v.toFixed(10)));
      if (ticks.length > 50) break;
    }
    return ticks;
  }
  function densityTicks(maxValue) {
    const maxV = Math.max(Number(maxValue) || 0, 1e-12);
    const step = niceStepLocal(maxV / 5);
    const end = Math.ceil(maxV / step) * step;
    const ticks = [];
    for (let v = 0; v <= end + step * 0.25; v += step) {
      ticks.push(Number(v.toFixed(12)));
      if (ticks.length > 50) break;
    }
    return ticks;
  }
  function isDefaultHistogramAxisTitle(value) {
    return ['', 'Value', 'Frequency', 'Density', '频数', '密度'].includes(String(value ?? '').trim());
  }

  function mapLinear(a, b, c, d) {
    const den = b - a || 1;
    return v => c + (v - a) / den * (d - c);
  }


  function hasFiniteSetting(v) {
    return v !== null && v !== '' && Number.isFinite(Number(v));
  }
  function histogramPaddingAmount(geometry, s) {
    const preset = s.histXRangePreset || 'standard';
    const bin = Math.abs(Number(geometry.binWidth) || 0);
    if (preset === 'compact') return 0;
    if (preset === 'relaxed') return bin * 2;
    if (preset === 'manual') {
      const range = Math.max(bin || 1, geometry.domainMax - geometry.domainMin);
      return range * clampLocal(num(s.histXPaddingPct, 6), 0, 50) / 100;
    }
    return bin;
  }
  function histogramDisplayDomain(geometry, s, allowManual = false) {
    const naturalMin = geometry.domainMin;
    const naturalMax = geometry.domainMax;
    if (allowManual && s.histXRangePreset === 'manual') {
      const hasMin = hasFiniteSetting(s.histManualXMin);
      const hasMax = hasFiniteSetting(s.histManualXMax);
      const min = hasMin ? Number(s.histManualXMin) : naturalMin;
      const max = hasMax ? Number(s.histManualXMax) : naturalMax;
      if (Number.isFinite(min) && Number.isFinite(max) && max > min) {
        return {
          domainMin: min,
          domainMax: max,
          manual: true,
          cropsLeft: min > naturalMin + Math.abs(geometry.binWidth) * 1e-9,
          cropsRight: max < naturalMax - Math.abs(geometry.binWidth) * 1e-9
        };
      }
    }
    const pad = histogramPaddingAmount(geometry, s);
    return {
      domainMin: naturalMin - pad,
      domainMax: naturalMax + pad,
      manual: false,
      cropsLeft: false,
      cropsRight: false
    };
  }
  function histogramDisplayTicks(display, geometry, maxTicks = 8) {
    const min = display.domainMin, max = display.domainMax;
    if (!(Number.isFinite(min) && Number.isFinite(max) && max > min)) return [geometry.domainMin, geometry.domainMax];
    const target = Math.max(3, maxTicks - 1);
    const step = niceStepLocal((max - min) / target);
    // v1.9.76: only emit regular nice-step ticks. The padded display boundaries
    // used to be forced in as extra labels (e.g. 0.05 next to 0.1/0.2/0.3),
    // which looked like a stray tick with a broken interval.
    const start = Math.ceil((min - step * 1e-9) / step) * step;
    const ticks = [];
    for (let v = start; v <= max + step * 1e-9; v += step) {
      ticks.push(Number(v.toFixed(12)));
      if (ticks.length > 40) break;
    }
    if (ticks.length < 2) return [Number(min.toFixed(12)), Number(max.toFixed(12))];
    return ticks;
  }
  function histogramCounts(rows, groups, geometry, scale = 'frequency') {
    const counts = groups.map(() => Array(geometry.bins).fill(0));
    const sizes = groups.map(g => rows.filter(r => String(r.Group || 'All') === g).length);
    rows.forEach(r => {
      const group = String(r.Group || 'All');
      const gi = groups.indexOf(group);
      const value = Number(r.Value);
      if (gi < 0 || !Number.isFinite(value)) return;
      let bi = Math.floor((value - geometry.domainMin) / geometry.binWidth);
      if (value >= geometry.domainMax) bi = geometry.bins - 1;
      bi = clampLocal(bi, 0, geometry.bins - 1);
      counts[gi][bi] += 1;
    });
    return counts.map((arr, gi) => arr.map(c => {
      if (scale === 'density') return c / (Math.max(1, sizes[gi]) * geometry.binWidth);
      if (scale === 'percent') return c / Math.max(1, sizes[gi]) * 100;
      return c;
    }));
  }
  function histogramSeriesValues(rows, group) {
    return rows
      .filter(r => String(r.Group || 'All') === group)
      .map(r => Number(r.Value))
      .filter(Number.isFinite);
  }
  function histogramNeedsIndependentAxes(groups, rows) {
    if (groups.length <= 1) return false;
    const stats = groups.map(g => {
      const v = histogramSeriesValues(rows, g).sort((a, b) => a - b);
      if (!v.length) return null;
      const min = v[0], max = v[v.length - 1], median = v[Math.floor((v.length - 1) / 2)];
      const range = Math.max(max - min, Math.abs(median) * 0.02, 1e-9);
      return { min, max, median, range };
    }).filter(Boolean);
    if (stats.length <= 1) return false;
    const medAbs = stats.map(x => Math.abs(x.median)).filter(x => x > 1e-12);
    if (medAbs.length >= 2 && Math.max(...medAbs) / Math.min(...medAbs) > 4) return true;
    const globalMin = Math.min(...stats.map(x => x.min));
    const globalMax = Math.max(...stats.map(x => x.max));
    const meanLocal = stats.reduce((sum, x) => sum + x.range, 0) / stats.length;
    return globalMax - globalMin > meanLocal * 4.5;
  }
  // v1.9.75: 删掉 X 轴左端的“//”截断标记。直方图 X 轴被裁到非零起点是正常显示，
  // 轴本身并没有断开，这个标记只会挡住第一个刻度、看起来像断轴。
  function drawNumericAxes(panel, { s, xMap, yMap, xTicks, yTicks, xStep, yStep, geometry, showXLabels = true, showYLabels = true, boxMode = true, yb = null }) {
    const axis = s.axisColor || '#20262b';
    const sw = num(s.axisWidth, 1.35);
    const tick = num(s.tickLength, 6);
    const xSize = num(s.xTickSize, 12);
    const ySize = num(s.yTickSize, 12);
    const xWeight = num(s.xTickWeight, 400);
    const yWeight = num(s.yTickWeight, 400);
    let out = '';
    if (yb) {
      // v1.9.130：断轴时轴框改为分段路径，断口处留白并画断口斜杠。
      const fw = num(s.frameWidth, 1.15);
      const yPaths = x => `d="${yBreakAxisPaths(yb.model, x)}"`;
      if (boxMode) {
        out += `<path ${yPaths(panel.l)} fill="none" stroke="${axis}" stroke-width="${fw}"/>`;
        out += `<path ${yPaths(panel.l + panel.w)} fill="none" stroke="${axis}" stroke-width="${fw}"/>`;
        out += `<line x1="${panel.l}" y1="${panel.t}" x2="${panel.l + panel.w}" y2="${panel.t}" stroke="${axis}" stroke-width="${fw}"/>`;
        out += `<line x1="${panel.l}" y1="${panel.t + panel.h}" x2="${panel.l + panel.w}" y2="${panel.t + panel.h}" stroke="${axis}" stroke-width="${fw}"/>`;
        out += yBreakMarks(yb.model, panel.l, axis, fw, 'left', s.breakMarkSlope) + yBreakMarks(yb.model, panel.l + panel.w, axis, fw, 'right', s.breakMarkSlope);
      } else {
        out += `<line x1="${panel.l}" y1="${panel.t + panel.h}" x2="${panel.l + panel.w}" y2="${panel.t + panel.h}" stroke="${axis}" stroke-width="${sw}"/>`;
        out += `<path ${yPaths(panel.l)} fill="none" stroke="${axis}" stroke-width="${sw}"/>`;
        out += yBreakMarks(yb.model, panel.l, axis, sw);
      }
    } else if (boxMode) {
      out += `<rect x="${panel.l}" y="${panel.t}" width="${panel.w}" height="${panel.h}" fill="none" stroke="${axis}" stroke-width="${num(s.frameWidth, 1.15)}"/>`;
    } else {
      out += `<line x1="${panel.l}" y1="${panel.t + panel.h}" x2="${panel.l + panel.w}" y2="${panel.t + panel.h}" stroke="${axis}" stroke-width="${sw}"/>`;
      out += `<line x1="${panel.l}" y1="${panel.t}" x2="${panel.l}" y2="${panel.t + panel.h}" stroke="${axis}" stroke-width="${sw}"/>`;
    }
    if (showYLabels) {
      yTicks.forEach(v => {
        const y = yMap(v);
        out += `<line x1="${panel.l + sw/2}" x2="${panel.l - tick}" y1="${y}" y2="${y}" stroke="${axis}" stroke-width="${sw}"/>`;
        out += `<text x="${panel.l - tick - 5}" y="${y + ySize * 0.34}" text-anchor="end" font-size="${ySize}" font-weight="${yWeight}" fill="${s.yTickColor || axis}">${esc(prettyNumber(v, yStep))}</text>`;
      });
    }
    if (showXLabels) {
      xTicks.forEach((v, i) => {
        const x = xMap(v);
        const first = i === 0, last = i === xTicks.length - 1;
        const anchor = first ? 'start' : last ? 'end' : 'middle';
        const dx = first ? 2 : last ? -2 : 0;
        out += `<line x1="${x}" x2="${x}" y1="${panel.t + panel.h - sw/2}" y2="${panel.t + panel.h + tick}" stroke="${axis}" stroke-width="${sw}"/>`;
        out += `<text x="${x + dx}" y="${panel.t + panel.h + tick + xSize + 4}" text-anchor="${anchor}" font-size="${xSize}" font-weight="${xWeight}" fill="${s.xTickColor || axis}">${esc(prettyNumber(v, xStep))}</text>`;
      });
    }
    return out;
  }
  // v1.9.130：直方图数据层统一断轴裁剪（与其它图共用 yBreakClipDefs）。
  function histogramBreakClip(bars, yb) {
    if (!yb) return bars;
    const uid = 'gybhx' + Math.random().toString(36).slice(2, 7);
    return `<defs>${yBreakClipDefs(yb.model, uid)}</defs><g clip-path="url(#${uid})">${bars}</g>`;
  }
  function histogramHighlightSpec(s) {    if (s.histHighlight !== true) return null;
    const a = Number(s.histHlMin), b = Number(s.histHlMax);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    return { min: Math.min(a, b), max: Math.max(a, b), color: s.histHighlightColor || '#E8A13C' };
  }
  function histogramBarStyle(gi, s) {
    const st = getGallerySeriesStyle(gi);
    return {
      color: st.color,
      // v1.9.70：透明度与边框由「数据系列」逐系列控制（直方图面板的全局滑杆已移除）。
      opacity: clampLocal(num(st.opacity, 0.72), 0.05, 1),
      stroke: st.borderColor || st.color,
      lw: Math.max(0.45, num(st.lineWidth, s.lineWidth))
    };
  }
  function drawHistogramBars(panel, heights, gi, xMap, yMap, geometry, s, overlay = false) {
    const st = histogramBarStyle(gi, s);
    const opacity = overlay ? Math.min(0.5, st.opacity) : st.opacity;
    const hl = histogramHighlightSpec(s);
    let body = '';
    heights.forEach((height, i) => {
      if (!(height > 0)) return;
      const left = geometry.domainMin + i * geometry.binWidth;
      const right = left + geometry.binWidth;
      let x1 = xMap(left), x2 = xMap(right);
      if (x2 < panel.l || x1 > panel.l + panel.w) return;
      x1 = clampLocal(x1, panel.l, panel.l + panel.w);
      x2 = clampLocal(x2, panel.l, panel.l + panel.w);
      const y = yMap(height);
      // No visual shrink/gap: histogram rectangle width is exactly the numerical bin interval.
      // A wider display domain creates only outer whitespace; it never inserts gaps between bins.
      const inHl = hl && left >= hl.min - 1e-9 && right <= hl.max + 1e-9;
      const fill = inHl ? hl.color : st.color;
      body += `<rect x="${x1}" y="${y}" width="${Math.max(0, x2 - x1)}" height="${Math.max(0, panel.t + panel.h - y)}" fill="${fill}" fill-opacity="${opacity}" stroke="${inHl ? hl.color : st.stroke}" stroke-width="${st.lw}"/>`;
    });
    return `<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`;
  }
  function drawDodgeBars(panel, allHeights, xMap, yMap, geometry, s) {
    const G = Math.max(1, allHeights.length);
    const hl = histogramHighlightSpec(s);
    let out = '';
    allHeights.forEach((heights, gi) => {
      const st = histogramBarStyle(gi, s);
      let body = '';
      heights.forEach((height, i) => {
        if (!(height > 0)) return;
        const left = geometry.domainMin + i * geometry.binWidth;
        const seg = geometry.binWidth / G;
        let x1 = xMap(left + gi * seg), x2 = xMap(left + (gi + 1) * seg);
        if (x2 < panel.l || x1 > panel.l + panel.w) return;
        x1 = clampLocal(x1, panel.l, panel.l + panel.w);
        x2 = clampLocal(x2, panel.l, panel.l + panel.w);
        const y = yMap(height);
        const inHl = hl && left >= hl.min - 1e-9 && left + geometry.binWidth <= hl.max + 1e-9;
        const fill = inHl ? hl.color : st.color;
        body += `<rect x="${x1}" y="${y}" width="${Math.max(0, x2 - x1)}" height="${Math.max(0, panel.t + panel.h - y)}" fill="${fill}" fill-opacity="${st.opacity}" stroke="${inHl ? hl.color : st.stroke}" stroke-width="${st.lw}"/>`;
      });
      out += `<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`;
    });
    return out;
  }
  function drawStackedBars(panel, allHeights, xMap, yMap, geometry, s) {
    const hl = histogramHighlightSpec(s);
    let out = '';
    allHeights.forEach((heights, gi) => {
      const st = histogramBarStyle(gi, s);
      let body = '';
      heights.forEach((height, i) => {
        if (!(height > 0)) return;
        const left = geometry.domainMin + i * geometry.binWidth;
        const lower = allHeights.slice(0, gi).reduce((a, h) => a + h[i], 0);
        const upper = lower + height;
        const yTop = yMap(upper), yBot = yMap(lower);
        const inHl = hl && left >= hl.min - 1e-9 && left + geometry.binWidth <= hl.max + 1e-9;
        const fill = inHl ? hl.color : st.color;
        body += `<rect x="${xMap(left)}" y="${yTop}" width="${Math.max(0, xMap(left + geometry.binWidth) - xMap(left))}" height="${Math.max(0, yBot - yTop)}" fill="${fill}" fill-opacity="${st.opacity}" stroke="${inHl ? hl.color : st.stroke}" stroke-width="${st.lw}"/>`;
      });
      out += `<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`;
    });
    return out;
  }
  function drawMirrorHalf(panel, heights, gi, xMap, baseY, halfH, yMax, geometry, s, up) {
    const st = histogramBarStyle(gi, s);
    const hl = histogramHighlightSpec(s);
    let body = '';
    heights.forEach((height, i) => {
      if (!(height > 0)) return;
      const left = geometry.domainMin + i * geometry.binWidth;
      let x1 = xMap(left), x2 = xMap(left + geometry.binWidth);
      if (x2 < panel.l || x1 > panel.l + panel.w) return;
      x1 = clampLocal(x1, panel.l, panel.l + panel.w);
      x2 = clampLocal(x2, panel.l, panel.l + panel.w);
      const len = Math.min(height / yMax, 1) * halfH;
      const y = up ? baseY - len : baseY;
      const inHl = hl && left >= hl.min - 1e-9 && left + geometry.binWidth <= hl.max + 1e-9;
      const fill = inHl ? hl.color : st.color;
      body += `<rect x="${x1}" y="${y}" width="${Math.max(0, x2 - x1)}" height="${Math.max(0, len)}" fill="${fill}" fill-opacity="${st.opacity}" stroke="${inHl ? hl.color : st.stroke}" stroke-width="${st.lw}"/>`;
    });
    return `<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`;
  }
  function drawMirrorAxes(panel, { s, xMap, xTicks, xStep, yTicks, yStep, baseY, geometry, upMap, downMap }) {
    const axis = s.axisColor || '#20262b';
    const sw = num(s.axisWidth, 1.35);
    const tick = num(s.tickLength, 6);
    const xSize = num(s.xTickSize, 12);
    const ySize = num(s.yTickSize, 12);
    const boxMode = String(s.frameMode || 'box') === 'box';
    let out = '';
    if (boxMode) {
      out += `<rect x="${panel.l}" y="${panel.t}" width="${panel.w}" height="${panel.h}" fill="none" stroke="${axis}" stroke-width="${num(s.frameWidth, 1.15)}"/>`;
    } else {
      out += `<line x1="${panel.l}" y1="${panel.t + panel.h}" x2="${panel.l + panel.w}" y2="${panel.t + panel.h}" stroke="${axis}" stroke-width="${sw}"/>`;
      out += `<line x1="${panel.l}" y1="${panel.t}" x2="${panel.l}" y2="${panel.t + panel.h}" stroke="${axis}" stroke-width="${sw}"/>`;
    }
    // Mirrored Y: identical absolute tick values above and below the baseline;
    // the label is drawn once (up side), the down side only gets a tick mark.
    yTicks.forEach(v => {
      const yu = upMap(v);
      if (yu >= panel.t - 0.5 && yu <= baseY + 0.5) {
        out += `<line x1="${panel.l + sw/2}" x2="${panel.l - tick}" y1="${yu}" y2="${yu}" stroke="${axis}" stroke-width="${sw}"/>`;
        out += `<text x="${panel.l - tick - 5}" y="${yu + ySize * 0.34}" text-anchor="end" font-size="${ySize}" font-weight="${num(s.yTickWeight, 400)}" fill="${s.yTickColor || axis}">${esc(prettyNumber(v, yStep))}</text>`;
      }
      if (v > 0) {
        const yd = downMap(v);
        if (yd <= panel.t + panel.h + 0.5) out += `<line x1="${panel.l + sw/2}" x2="${panel.l - tick}" y1="${yd}" y2="${yd}" stroke="${axis}" stroke-width="${sw}"/>`;
      }
    });
    xTicks.forEach((v, i) => {
      const x = xMap(v);
      const first = i === 0, last = i === xTicks.length - 1;
      const anchor = first ? 'start' : last ? 'end' : 'middle';
      const dx = first ? 2 : last ? -2 : 0;
      out += `<line x1="${x}" x2="${x}" y1="${panel.t + panel.h - sw/2}" y2="${panel.t + panel.h + tick}" stroke="${axis}" stroke-width="${sw}"/>`;
      out += `<text x="${x + dx}" y="${panel.t + panel.h + tick + xSize + 4}" text-anchor="${anchor}" font-size="${xSize}" font-weight="${num(s.xTickWeight, 400)}" fill="${s.xTickColor || axis}">${esc(prettyNumber(v, xStep))}</text>`;
    });
    return out;
  }
  function estimateLegendTextWidth(text, fontSize) {
    let em = 0;
    for (const ch of String(text)) em += ch.charCodeAt(0) > 255 ? 0.98 : 0.60;
    return Math.max(fontSize * 1.5, em * fontSize);
  }
  function histogramLegendLayout(groups, W, base, s) {
    const fontSize = Math.max(8, num(s.legendFontSize, 12));
    const marker = clampLocal(fontSize * 0.78, 8, 30);
    const markerGap = Math.max(5, fontSize * 0.35);
    const itemGap = Math.max(12, fontSize * 0.85);
    const rowGap = Math.max(4, fontSize * 0.28);
    const rowHeight = Math.max(marker, fontSize) + rowGap;
    const lx = num(s.legendX, base.l + 8);
    const ly = num(s.legendY, Math.max(34, base.t - 28));
    const widths = groups.map(g => marker + markerGap + estimateLegendTextWidth(g, fontSize) + itemGap);
    // v1.9.73：图例改成“局部坐标 + translate(legendX, legendY)”。
    // 旧版把每一项按绝对坐标画好，拖拽时又给整组加 translate，等于坐标叠了两次，
    // 所以一拖就跳、拖不准。现在和散点/KDE 图例一致，拖多少走多少。
    // 同时真正读取「排列方向」和「横向列数」，纵向才能生效。
    const vertical = s.legendOrientation === 'vertical';
    const columns = vertical ? 1 : Math.max(1, Math.min(groups.length, Number(s.legendColumns) || groups.length));
    const rows = [];
    let current = [], used = 0;
    const rowWidthLimit = columns > 1 ? Infinity : Math.max(100, W - lx - 24);
    groups.forEach((g, gi) => {
      const w = widths[gi];
      if (current.length && (current.length >= columns || used + w > rowWidthLimit)) {
        rows.push(current);
        current = [];
        used = 0;
      }
      current.push({ g, gi, w });
      used += w;
    });
    if (current.length) rows.push(current);
    let items = '';
    rows.forEach((row, ri) => {
      let x = 0;
      const baseline = ri * rowHeight;
      row.forEach(item => {
        const st = getGallerySeriesStyle(item.gi);
        const markerY = baseline - fontSize * 0.78;
        // 直方图图例和全局图例共用四档符号；默认色块，也支持点线 / 线条。
        const sym = String(s.legendSymbol || 'auto');
        const cy = markerY + marker / 2;
        if (sym === 'marker-line' || sym === 'line') {
          const lineW = Math.max(1.4, num(st.lineWidth, s.lineWidth));
          items += `<line x1="${x}" y1="${cy}" x2="${x + marker}" y2="${cy}" stroke="${st.color}" stroke-width="${lineW}" stroke-linecap="round"/>`;
          if (sym === 'marker-line') {
            const mColor = st.markerColor || st.color;
            const fill = st.markerFill === 'white' ? '#ffffff' : mColor;
            items += markerShapeSvg(st.markerShape, x + marker / 2, cy, Math.max(2.8, Math.min(6, num(st.pointSize, s.pointSize) || 4)), `fill="${fill}" stroke="${mColor}" stroke-width="1.1"`);
          }
        } else {
          const ratio = clampLocal(num(s.legendSwatchRatio, 1.6), 0.6, 5);
          const swH = Math.min(marker / ratio, marker * 0.92), swW = swH * ratio;
          items += `<rect x="${x + (marker - swW) / 2}" y="${markerY + (marker - swH) / 2}" width="${swW}" height="${swH}" fill="${st.color}" stroke="${s.legendSwatchBorder ? (st.borderColor || st.color) : 'none'}" stroke-width="${s.legendSwatchBorder ? Math.max(.45, num(st.lineWidth, s.lineWidth)) : 0}"/>`;
        }
        items += `<text x="${x + marker + markerGap}" y="${baseline}" font-size="${fontSize}" font-weight="${num(s.legendWeight, 400)}" fill="${s.legendColor || '#263238'}">${esc(item.g)}</text>`;
        x += item.w;
      });
    });
    const height = rows.length * rowHeight + 6;
    return {
      rows: rows.length,
      height,
      svg: `<g data-gobject="legend" data-gdrag="legend" class="chart-object draggable" transform="translate(${lx} ${ly})">${items}</g>`
    };
  }
  function histogramDraggableAxisTitles(W, H, p, s) {
    let out = '';
    const xTitle = String(s.xTitle || '').trim();
    const yTitle = String(s.yTitle || '').trim();
    const x = s.xTitleX ?? (p.l + p.w / 2);
    const y = s.xTitleY ?? (H - 8);
    const yx = s.yTitleX ?? 28;
    const yy = s.yTitleY ?? (p.t + p.h / 2);
    if (s.xTitleVisible !== false && xTitle) {
      out += `<text data-gobject="axis-x" data-gdrag="xTitle" class="chart-object draggable" x="${x}" y="${y}" text-anchor="middle" font-size="${num(s.xTitleSize, 15)}" font-weight="${num(s.xTitleWeight, 400)}" fill="${s.xTitleColor || '#20262b'}">${esc(xTitle)}</text>`;
    }
    if (s.yTitleVisible !== false && yTitle) {
      out += `<text data-gobject="axis-y" data-gdrag="yTitle" class="chart-object draggable" transform="translate(${yx} ${yy}) rotate(-90)" text-anchor="middle" font-size="${num(s.yTitleSize, 15)}" font-weight="${num(s.yTitleWeight, 400)}" fill="${s.yTitleColor || '#20262b'}">${esc(yTitle)}</text>`;
    }
    return out;
  }
  function scatterRegressionDash(style) {
    return ({ solid: '', dashed: '7 5', dotted: '1.6 4', dashdot: '8 4 2 4' })[style] ?? '';
  }
  // v1.9.92: 拟合线旁的 95% 置信带（半透明）。按 t 分布算回归均值的置信区间：
  // ŷ ± t(0.975, n-2)·s·sqrt(1/n + (x-x̄)²/Sxx)。
  const T975 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042];
  function tCritical95(df) {
    if (!(df > 0)) return 0;
    if (df <= 30) return T975[Math.round(df) - 1];
    if (df <= 120) return 2.042 + (1.980 - 2.042) * (df - 30) / 90;
    return 1.96;
  }
  function regressionBandPath(rows, b0, b1, x1, x2, logX, xMap, yMap) {
    const n = rows.length;
    if (n < 3 || !(x2 > x1)) return '';
    const xs = rows.map(r => Number(r.X)), ys = rows.map(r => Number(r.Y));
    if (!xs.every(Number.isFinite) || !ys.every(Number.isFinite)) return '';
    const tc = tCritical95(n - 2);
    if (!(tc > 0)) return '';
    const mx = xs.reduce((a, b) => a + b, 0) / n;
    const sxx = xs.reduce((a, b) => a + (b - mx) * (b - mx), 0);
    if (!(sxx > 0)) return '';
    let sse = 0;
    for (let i = 0; i < n; i++) { const e = ys[i] - (b0 + b1 * xs[i]); sse += e * e; }
    const se = Math.sqrt(Math.max(0, sse) / (n - 2));
    if (!Number.isFinite(se)) return '';
    const N = 36, up = [], low = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = logX ? x1 * Math.pow(x2 / x1, t) : x1 + (x2 - x1) * t;
      const yh = b0 + b1 * x;
      if (!Number.isFinite(yh)) continue;
      const half = tc * se * Math.sqrt(1 / n + (x - mx) * (x - mx) / sxx);
      up.push(xMap(x).toFixed(2) + ',' + yMap(yh + half).toFixed(2));
      low.push(xMap(x).toFixed(2) + ',' + yMap(yh - half).toFixed(2));
    }
    if (up.length < 2) return '';
    return 'M' + up.join('L') + 'L' + low.reverse().join('L') + 'Z';
  }
  function scatterLegend(groups, W, p, s) {
    if (!s.legend || !groups.length) return '';
    const font = Math.max(8, num(s.legendFontSize, 12));
    const radius = Math.max(3.2, font * 0.34);
    const markerBox = radius * 2 + 4;
    const padX = Math.max(8, font * 0.65);
    const padY = Math.max(6, font * 0.5);
    const gap = Math.max(16, font * 1.25);
    const rowH = Math.max(font * 1.6, markerBox + 4);
    const maxWidth = Math.max(120, W - 60);
    const horizontal = (s.legendOrientation || 'horizontal') !== 'vertical';
    const configuredCols = Math.max(1, Number(s.legendColumns) || groups.length);
    const itemWidths = groups.map(g => markerBox + 7 + Math.max(font * 2, String(g).length * font * 0.64));
    let cols = horizontal ? Math.min(groups.length, configuredCols || groups.length) : 1;
    if (horizontal) {
      while (cols > 1) {
        let widestRow = 0;
        for (let start = 0; start < groups.length; start += cols) {
          const row = itemWidths.slice(start, start + cols);
          widestRow = Math.max(widestRow, row.reduce((a, b) => a + b, 0) + gap * Math.max(0, row.length - 1));
        }
        if (widestRow + padX * 2 <= maxWidth) break;
        cols -= 1;
      }
    }
    const rows = Math.ceil(groups.length / cols);
    const rowWidths = [];
    for (let r = 0; r < rows; r++) {
      const items = itemWidths.slice(r * cols, (r + 1) * cols);
      rowWidths[r] = items.reduce((a, b) => a + b, 0) + gap * Math.max(0, items.length - 1);
    }
    const width = Math.max(...rowWidths, 40) + padX * 2;
    const height = rows * rowH + padY * 2;
    let itemsSvg = '';
    for (let r = 0; r < rows; r++) {
      let x = padX;
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (i >= groups.length) break;
        const st = getGallerySeriesStyle(i);
        const cy = padY + r * rowH + rowH / 2;
        const mColor = st.markerColor || st.color;
        const fill = st.markerFill === 'white' ? 'white' : mColor;
        // v1.9.77：散点图例默认仍是点标记（最贴合主图），但共享的
        // 「图例符号」设置可强制成线段或色块。
        const sym = String(s.legendSymbol || 'auto');
        const swRatio = clampLocal(num(s.legendSwatchRatio, 1.6), 0.6, 5);
        let swW = Math.min(markerBox, font * 2.2), swH = swW / swRatio;
        if (swH > font * 1.15) { swH = font * 1.15; swW = swH * swRatio; }
        const glyph = sym === 'swatch'
          ? `<rect x="${x + (markerBox - swW) / 2}" y="${cy - swH / 2}" width="${swW}" height="${swH}" fill="${st.color}"/>`
          : sym === 'line'
            ? `<line x1="${x}" y1="${cy}" x2="${x + markerBox}" y2="${cy}" stroke="${st.color}" stroke-width="${Math.max(1.4, num(st.lineWidth, s.lineWidth))}" stroke-linecap="round"/>`
            : sym === 'marker-line'
              // v1.9.94：点线符号——短线穿过数据点，常见于论文图例（左线右点样式）。
              ? `<line x1="${x}" y1="${cy}" x2="${x + markerBox}" y2="${cy}" stroke="${st.color}" stroke-width="${Math.max(1.3, num(st.lineWidth, s.lineWidth))}" stroke-linecap="round"/>`
                + markerShapeSvg(st.markerShape, x + markerBox / 2, cy, radius * 0.85, `fill="${fill}" fill-opacity="${st.opacity}" stroke="${mColor}" stroke-width="1.1"`)
              : markerShapeSvg(st.markerShape, x + radius, cy, radius, `fill="${fill}" fill-opacity="${st.opacity}" stroke="${mColor}" stroke-width="1.1"`);
        const textX = x + markerBox + 7;
        const textFill = s.legendColor || '#263238';
        itemsSvg += `<g data-gobject="series" data-gseries="${i}" class="chart-object">${glyph}<text x="${textX}" y="${cy + font * 0.35}" font-size="${font}" font-weight="${num(s.legendWeight, 400)}" fill="${textFill}">${esc(groups[i])}</text></g>`;
        x += itemWidths[i] + gap;
      }
    }
    const lx = s.legendX ?? Math.max(24, p.l);
    const ly = s.legendY ?? 38;
    let frame = '';
    const frameStyle = s.legendFrameStyle || 'none';
    if (frameStyle !== 'none') {
      const fx = s.legendFrameX ?? lx - 8, fy = s.legendFrameY ?? ly - 8;
      const fw = s.legendFrameAutoSize ? width : num(s.legendFrameWidthBox, width);
      const fh = s.legendFrameAutoSize ? height : num(s.legendFrameHeightBox, height);
      const dash = frameStyle === 'dashed' ? '8 5' : frameStyle === 'dotted' ? '2 4' : '';
      frame = `<g data-gobject="legend-frame" data-gdrag="legendFrame" class="chart-object draggable" transform="translate(${fx} ${fy})"><rect width="${fw}" height="${fh}" rx="${num(s.legendFrameRadius, 3)}" fill="${s.legendFrameFill || '#ffffff'}" stroke="${s.legendFrameColor || '#7d898f'}" stroke-width="${num(s.legendFrameWidth, 1)}" ${dash ? `stroke-dasharray="${dash}"` : ''}/></g>`;
    }
    return `${frame}<g data-gobject="legend" data-gdrag="legend" class="chart-object draggable" transform="translate(${lx} ${ly})">${itemsSvg}</g>`;
  }
  // v1.9.94: 统计标注支持写出 p 值（论文里常见 R² + p）。
  // 组内模型没有现成 p 时，用 r 和 n 现场换算。
  function scatterModelP(model) {
    const direct = Number(model.P ?? model.p);
    if (Number.isFinite(direct)) return direct;
    const r = Number(model.Correlation ?? model.association), n = Number(model.n);
    if (!Number.isFinite(r) || !(n > 2)) return NaN;
    const df = n - 2, den = 1 - r * r;
    if (r === 1 || r === -1) return 0;
    if (!(den > 0)) return NaN;
    const t = Math.abs(r) * Math.sqrt(df / den);
    return Number.isFinite(t) && typeof tCdf === 'function' ? clampLocal(2 * (1 - tCdf(t, df)), 0, 1) : NaN;
  }
  function scatterPText(model) {
    const p = scatterModelP(model);
    if (!Number.isFinite(p)) return '';
    return typeof formatPText === 'function' ? formatPText(p) : `p = ${p.toFixed(3)}`;
  }
  function scatterStatsText(model, symbol, content) {
    const r2 = formatNumber(model.R2 ?? model.r2, 3);
    const pText = scatterPText(model);
    const pPart = pText ? `, ${pText}` : '';
    if (String(content).startsWith('equation')) {
      const slope = formatNumber(model.Slope ?? model.slope, 3);
      const intercept = formatNumber(model.Intercept ?? model.intercept, 3);
      const sign = Number(model.Intercept ?? model.intercept) >= 0 ? '+' : '−';
      return `y = ${slope}x ${sign} ${String(intercept).replace('-', '')}, R² = ${r2}${String(content).endsWith('-p') ? pPart : ''}`;
    }
    if (content === 'r2-p') return `R² = ${r2}${pPart}`;
    const head = `${symbol} = ${formatNumber(model.Correlation ?? model.association, 3)}, R² = ${r2}`;
    return content === 'r-r2-p' ? head + pPart : head;
  }
  function scatterStatsCorner(rows, p, xMap, yMap, boxW, boxH) {
    const margin = 12;
    const candidates = [
      { key: 'top-left', x: p.l + margin, y: p.t + margin },
      { key: 'top-right', x: p.l + p.w - boxW - margin, y: p.t + margin },
      { key: 'bottom-left', x: p.l + margin, y: p.t + p.h - boxH - margin },
      { key: 'bottom-right', x: p.l + p.w - boxW - margin, y: p.t + p.h - boxH - margin }
    ];
    let best = candidates[0], bestScore = Infinity;
    candidates.forEach(c => {
      const x1 = c.x - 8, x2 = c.x + boxW + 8, y1 = c.y - 8, y2 = c.y + boxH + 8;
      let score = 0;
      rows.forEach(r => {
        const x = xMap(r.X), y = yMap(r.Y);
        if (x >= x1 && x <= x2 && y >= y1 && y <= y2) score += 4;
        const dx = Math.max(x1 - x, 0, x - x2), dy = Math.max(y1 - y, 0, y - y2);
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 24) score += (24 - d) / 24;
      });
      if (score < bestScore) { bestScore = score; best = c; }
    });
    return best;
  }
  function scatterStatsPosition(rows, p, xMap, yMap, boxW, boxH, s) {
    const margin = 12;
    if (s.scatterStatsPosition === 'manual' && Number.isFinite(Number(s.scatterStatsX)) && Number.isFinite(Number(s.scatterStatsY))) {
      return { x: Number(s.scatterStatsX), y: Number(s.scatterStatsY) };
    }
    const fixed = {
      'top-left': { x: p.l + margin, y: p.t + margin },
      'top-right': { x: p.l + p.w - boxW - margin, y: p.t + margin },
      'bottom-left': { x: p.l + margin, y: p.t + p.h - boxH - margin },
      'bottom-right': { x: p.l + p.w - boxW - margin, y: p.t + p.h - boxH - margin }
    };
    return fixed[s.scatterStatsPosition] || scatterStatsCorner(rows, p, xMap, yMap, boxW, boxH);
  }
  function scatterStatsSvg(rows, groups, models, p, xMap, yMap, s, overall = false) {
    if (!s.showCorrelation || !models.length) return '';
    const symbol = s.correlationMethod === 'spearman' ? 'ρ' : 'r';
    // 按组拟合时，每条回归线对应一个独立统计对象。颜色、字号、字重和位置
    // 都优先读取本组 seriesStyles，未设置时才使用全局默认值。
    const entries = models.map((model, i) => {
      const name = overall ? 'Overall' : String(model.Group ?? groups[i] ?? `Group ${i + 1}`);
      const gi = overall ? -1 : Math.max(0, groups.indexOf(name));
      const st = overall ? { color: '#333333', markerShape: 'circle', markerFill: 'white', opacity: 1 } : getGallerySeriesStyle(gi);
      const font = clampLocal(num(st.statsSize ?? s.annotationSize, 12), 8, 28);
      const weight = num(st.statsWeight ?? s.scatterStatsWeight ?? s.globalFontWeight, 400);
      const lineH = Math.max(18, font * 1.55), boxH = lineH + 12;
      const label = `${name}: ${scatterStatsText(model, symbol, s.scatterStatsContent)}`;
      const boxW = Math.min(p.w * 0.58, Math.max(170, label.length * font * 0.58 + 42));
      const color = st.statsColor || (s.scatterStatsColorMode === 'series' ? st.color : (s.scatterStatsColor || '#263238'));
      return { model, name, gi, st, font, weight, lineH, boxH, boxW, label, color };
    });
    const framed = !!s.scatterStatsFrame;
    const totalH = entries.reduce((sum, e) => sum + (framed ? e.boxH : e.lineH), 0) + (framed ? 0 : 12);
    const maxW = Math.max(...entries.map(e => e.boxW));
    const base = scatterStatsPosition(rows, p, xMap, yMap, maxW, totalH, s);
    let offset = 0;
    return entries.map(e => {
      const hasX = !overall && e.st.statsX !== null && e.st.statsX !== '' && Number.isFinite(Number(e.st.statsX));
      const hasY = !overall && e.st.statsY !== null && e.st.statsY !== '' && Number.isFinite(Number(e.st.statsY));
      const x = hasX ? Number(e.st.statsX) : base.x;
      const y = hasY ? Number(e.st.statsY) : base.y + offset;
      // 已经单独拖走的组不再占用自动堆叠高度，其余组保持紧凑排列。
      if (!hasY) offset += framed ? e.boxH : e.lineH;
      const cy = 7 + e.lineH / 2;
      const frame = framed ? `<rect x="0" y="0" width="${e.boxW}" height="${e.boxH}" rx="3" fill="#ffffff" fill-opacity="0.9" stroke="#c9d0d4" stroke-width="0.8"/>` : '';
      const seriesAttr = overall ? '' : ` data-gstats-series="${e.gi}"`;
      return `<g data-gobject="${overall ? 'regression' : 'series-stats'}" data-gdrag="regression"${seriesAttr} data-gdrag-x="${x}" data-gdrag-y="${y}" class="chart-object draggable" transform="translate(${x} ${y})">${frame}<text x="2" y="${cy + e.font * 0.34}" font-size="${e.font}" font-weight="${e.weight}" fill="${e.color}">${esc(e.label)}</text></g>`;
    }).join('');
  }
  gallerySeriesPropertyHtml = function patchedGallerySeriesPropertyHtml(type, index = 0) {
    if (type !== 'kde') return originalGallerySeriesPropertyHtml(type, index);
    const names = galleryStudioSeriesNames();
    const name = names[index] || `Series ${index + 1}`;
    let html = `<div class="series-picker">${names.map((n, i) => `<button class="${i === index ? 'active' : ''}" data-gseries-select="${i}">${esc(n)}</button>`).join('')}</div>`;
    html += gallerySection(`KDE 系列颜色 · ${name}`, [gSeriesColor(index, '线条颜色'), gSeriesColorKey(index, 'fillColor', '填充颜色（曲线下方）')]);
    html += gallerySection('全部系列配色', [galleryPaletteBlock()]);
    html += '<div class="method-badge"><b>KDE 样式规则：</b>曲线粗细、线透明度和填充深浅统一在“核密度曲线”对象中控制；填充颜色按系列单独设置，不再强制与线条同色。</div>';
    return html;
  };
  gallerySpecificPropertyHtml = function patchedGallerySpecificPropertyHtml(type, id) {
    const s = ensureFixSettings();
    if (id === 'histogram') {
      // v1.9.70：直方图面板统一交给 app.js 的 histPropertyHtml（图表工作台与图形
      // 工作室共用同一份定义），键名与本补丁的 galleryHistogram 渲染完全一致，
      // 避免两套面板各说各话、出现“调了没反应”的控件。
      return histPropertyHtml();
    }
    if (id === 'density' && type === 'kde') {
      // v0.19.0: 只显示当前图形形式真正生效的设置。以前三种形式的控件全部堆在一起，
      // 其中一半在当前模式下不生效，看起来就像“调了没反应”。
      const mode = ['curve', 'hist-kde', 'ridge'].includes(s.kdeDisplayMode) ? s.kdeDisplayMode : 'curve';
      const manualBandwidth = s.kdeBandwidthMode === 'manual';
      const fillOn = s.kdeFillEnabled === true;
      const rugOn = s.kdeShowRug === true;
      const autoBins = s.kdeHistAutoBins !== false;

      const shape = [
        gSelect('kdeDisplayMode', '图形形式', [
          ['curve', '多条曲线叠在一起比较（最常用）'],
          ['hist-kde', '每组一个小图：直方图 + 曲线'],
          ['ridge', '山脊图：每组一排层层叠起']
        ]),
        gSelect('kdeBandwidthMode', '曲线平滑程度', [
          ['auto', '自动（按数据自动决定，推荐）'],
          ['manual', '手动指定']
        ]),
        manualBandwidth
          ? gNumber('bandwidth', '手动平滑程度（越大越平滑，即带宽）', 0.000001, 1000000, 0.01)
          : gRange('kdeBandwidthScale', '自动平滑程度的倍率（越大越平滑）', 0.4, 2.5, 0.05)
      ];

      const style = [
        gSelect('kdeLineStyle', '线条样式', [
          ['solid', '实线（推荐）'],
          ['dashed', '虚线'],
          ['dotted', '点线'],
          ['dashdot', '点划线']
        ]),
        gRange('kdeLineWidth', '曲线粗细', 0.5, 5, 0.1),
        gRange('kdeLineOpacity', '曲线深浅', 0.2, 1, 0.05),
        gSelect('kdeFillEnabled', '曲线下方填充', [
          ['false', '不填充：只保留轮廓线（推荐）'],
          ['true', '半透明填充']
        ])
      ];
      if (fillOn) style.push(gRange('kdeFillOpacity', '填充深浅（1 = 不透明）', 0, 1, 0.01));
      style.push(gCheck('kdeShowRug', '底部画出每个数据点的小短线'));
      if (rugOn) style.push(gRange('kdeRugHeight', '小短线高度', 3, 18, 1));

      const extra = [];
      const histGroups = galleryStudioSeriesNames();
      const histColorModeOptions = [
        ['series', '跟随各组曲线（默认）'],
        ['pergroup', '分别自定义颜色'],
        ['custom', '统一自定义颜色']
      ];
      const histColorControls = s.kdeHistColorMode === 'pergroup'
        ? histGroups.map((g, i) => gColor('kdeHistColor' + i, g))
        : (s.kdeHistColorMode === 'custom' ? [gColor('kdeHistColor', '统一颜色')] : []);
      if (mode === 'hist-kde') {
        extra.push(gallerySection('直方图部分（仅“直方图 + 曲线”形式）', [
          gCheck('kdeHistAutoBins', '自动分组'),
          ...(autoBins ? [] : [gRange('kdeHistBins', '手动组数', 3, 30, 1)]),
          gSelect('kdeHistColorMode', '直方柱颜色', histColorModeOptions),
          ...histColorControls,
          gRange('kdeHistOpacity', '直方柱透明度', 0.05, 1, 0.01),
          gRange('kdeFacetGap', '小图之间的间距', 8, 60, 2)
        ]));
      }
      if (mode === 'curve') {
        const histOn = s.kdeHistEnabled === true;
        extra.push(gallerySection('叠加直方图（仅“多条曲线”形式）', [
          gCheck('kdeHistEnabled', '曲线下方叠加半透明直方图'),
          ...(histOn ? [
            gCheck('kdeHistAutoBins', '自动分组'),
            ...(autoBins ? [] : [gRange('kdeHistBins', '手动组数', 3, 30, 1)]),
            gSelect('kdeHistColorMode', '直方柱颜色', histColorModeOptions),
            ...histColorControls,
            gRange('kdeHistOpacity', '直方柱透明度', 0.05, 1, 0.01)
          ] : [])
        ]));
      }
      if (mode === 'ridge') {
        extra.push(gallerySection('山脊图（仅“山脊图”形式）', [
          gRange('kdeRidgeHeight', '每排的高度', 0.35, 1.2, 0.05),
          gRange('kdeRidgeOverlap', '上下重叠程度', 0, 0.85, 0.05)
        ]));
      }

      return gallerySection('画成什么样', shape)
        + gallerySection('曲线样式', style)
        + extra.join('')
        + '<div class="method-badge"><b>怎么选：</b>组数少（2–4 组）用“多条曲线叠在一起”，并且不填充最清楚；想看每组原始分布用“直方图 + 曲线”；组数多（5 组以上）用“山脊图”，避免多条填充曲线互相遮挡。论文写法：Kernel density estimation；带宽自动时写 bandwidth selected by Silverman\'s rule，手动时写 bandwidth = 数值。</div>';
    }
    if (id === 'regression' && type === 'scatter') {
      return gallerySection('关系分析方法', [
        gSelect('correlationMethod', '相关方法', [
          ['pearson', 'Pearson 线性相关'],
          ['spearman', 'Spearman 秩相关']
        ]),
        gSelect('scatterFitMode', '回归拟合范围', [
          ['group', '按组分别拟合（推荐）'],
          ['overall', '全部样本整体拟合']
        ]),
        gCheck('showRegression', '显示线性拟合'),
        ...(state.gallery.settings.showRegression !== false ? [
          gCheck('scatterFitBand', '显示 95% 置信带（拟合线旁半透明区域）'),
          ...(state.gallery.settings.scatterFitBand !== false ? [gRange('scatterBandOpacity', '置信带透明度', 0.03, 0.6, 0.01)] : [])
        ] : []),
        gSelect('scatterRegressionLineStyle', '拟合线型', [
          ['solid', '实线（推荐）'],
          ['dashed', '虚线'],
          ['dotted', '点线'],
          ['dashdot', '点划线']
        ]),
        gRange('scatterRegressionLineWidth', '拟合线粗细', 0.5, 4, 0.1)
      ]) + gallerySection('统计标注', [
        gCheck('showCorrelation', '显示相关 / 回归统计'),
        gSelect('scatterStatsContent', '显示内容', [
          ['r-r2', 'r / ρ + R²'],
          ['r-r2-p', 'r / ρ + R² + p'],
          ['r2-p', 'R² + p（不含相关系数）'],
          ['equation-r2', '回归方程 + R²'],
          ['equation-r2-p', '回归方程 + R² + p']
        ]),
        gRange('annotationSize', '默认统计字号', 8, 28, 1),
        gSelect('scatterStatsWeight', '默认统计字重', [[300, '细体'], [400, '常规'], [500, '中等'], [600, '半粗'], [700, '粗体']]),
        gSelect('scatterStatsPosition', '默认位置', [
          ['auto', '自动避让数据（推荐）'],
          ['top-left', '左上角'],
          ['top-right', '右上角'],
          ['bottom-left', '左下角'],
          ['bottom-right', '右下角'],
          ['manual', '手动坐标 / 拖动']
        ]),
        gNumber('scatterStatsX', '手动 X', 0, 1800, 1),
        gNumber('scatterStatsY', '手动 Y', 0, 1200, 1),
        gSelect('scatterStatsColorMode', '默认文字颜色', [
          ['neutral', '统一颜色（可自定义）'],
          ['series', '跟随各组系列颜色']
        ]),
        ...(s.scatterStatsColorMode !== 'series' ? [gColor('scatterStatsColor', '默认统计文字颜色')] : []),
        gCheck('scatterStatsFrame', '显示白底边框')
      ]) + `<div class="method-badge"><b>当前方法：</b>${esc(correlationMethodLabel())}；${s.scatterFitMode === 'group' ? '每个 Group 独立进行普通最小二乘线性回归。每组的 r / ρ、R²、p 备注可在“数据系列”中单独改色、改字号、改字重和位置' : '全部样本合并进行普通最小二乘线性回归'}。</div>` + galleryDragHint('当前组的统计备注');
    }
    return originalGallerySpecificPropertyHtml(type, id);
  };
  galleryMethodNoteText = function patchedGalleryMethodNoteText() {
    const s = ensureFixSettings();
    const type = state.gallery.type;
    if (type === 'hist') {
      const rangeLabel = ({compact:'紧凑',standard:'标准',relaxed:'宽松',manual:'手动'})[s.histXRangePreset] || '标准';
      const modeLabel = ({facet:'分面',dodge:'并排',overlay:'叠放',stacked:'堆叠'})[s.histDisplayMode] || '分面';
      const scaleLabel = ({frequency:'Frequency',density:'Density',percent:'Percent'})[s.histogramScale] || 'Frequency';
      return `分箱：${s.histAutoBins ? '自动' : `${Math.round(Number(s.bins) || 10)} 个`}；排列：${s.histMirror ? '镜像（两条系列上下相对）' : modeLabel}；纵轴：${scaleLabel}；X 轴：${s.histAxisMode === 'shared' ? '共享' : s.histAxisMode === 'independent' ? '独立' : '自动判断'}；显示范围：${rangeLabel}`;
    }
    if (type === 'kde') {
      const mode = ({curve:'KDE 曲线','hist-kde':'Histogram + KDE',ridge:'Ridgeline'})[s.kdeDisplayMode] || 'KDE 曲线';
      const bw = s.kdeBandwidthMode === 'manual' ? `手动 ${Number(s.bandwidth) || '—'}` : `自动 × ${Number(s.kdeBandwidthScale).toFixed(2)}`;
      return `${mode}；带宽：${bw}`;
    }
    if (type === 'scatter') {
      return `相关：${correlationMethodLabel(s.correlationMethod)}；拟合：${s.scatterFitMode === 'group' ? '按组分别' : '全部样本整体'}普通最小二乘线性回归`;
    }
    return originalGalleryMethodNoteText();
  };
  analyzeXY = function patchedAnalyzeXY(rows) {
    const result = originalAnalyzeXY(rows);
    const s = ensureFixSettings();
    if (s.scatterFitMode === 'group' && result?.table?.length > 1) {
      result.summary = [
        ['有效样本', rows.length],
        ['组别数', result.table.length],
        ['相关方法', result.overall?.label || correlationMethodLabel()],
        ['回归拟合', '按组分别']
      ];
      // v1.5.1：旧版直接覆盖 result.text，会把 app.js analyzeXY 已生成的
      // 显著性/效应量解读整体抹掉。改为在保留原解读的基础上补充分组拟合说明。
      result.text = `检测到 ${result.table.length} 个组。散点图默认对每个 Group 分别计算相关系数并分别进行普通最小二乘线性回归；初步分析表中的每一行对应一个组，不会用一条整体回归线同时代表多个处理组。以下为全部观测合并后的总体参考：${result.text || ''}`;
    }
    return result;
  };
  galleryHistogram = function patchedGalleryHistogram(W, H) {
    const s = ensureFixSettings();
    const base = galleryPlotBox(W, H);
    const rows = state.gallery.rows.filter(r => Number.isFinite(r.Value));
    if (!rows.length) return '';
    const groups = [...new Set(rows.map(r => String(r.Group || 'All')))];
    const scale = ['frequency', 'density', 'percent'].includes(s.histogramScale) ? s.histogramScale : 'frequency';
    if (!String(s.xTitle || '').trim()) s.xTitle = 'Value';
    if (isDefaultHistogramAxisTitle(s.yTitle)) s.yTitle = scale === 'density' ? 'Density' : scale === 'percent' ? 'Percent (%)' : 'Frequency';
    const autoIndependent = histogramNeedsIndependentAxes(groups, rows);
    const independent = s.histAxisMode === 'independent' || (s.histAxisMode === 'auto' && autoIndependent);
    const mode = ['facet', 'dodge', 'overlay', 'stacked'].includes(s.histDisplayMode) ? s.histDisplayMode : 'facet';
    const useFacet = groups.length > 1 && mode === 'facet';
    const useMirror = s.histMirror === true && groups.length === 2 && !useFacet;
    const legend = s.legend && groups.length > 1 ? histogramLegendLayout(groups, W, base, s) : { svg: '', rows: 0, height: 0 };
    const yTicksFor = maxV => scale === 'density' ? densityTicks(maxV) : histogramFrequencyTicks(maxV);

    if (useFacet) {
      // Facet panels. X domains are either per-group (independent) or one shared
      // domain computed from all values; both paths share the layout below.
      const labelBand = num(s.tickLength, 6) + num(s.xTickSize, 12) + 8;
      const panelGap = labelBand + clampLocal(num(s.histFacetGap, 14), 0, 60);
      const legendReserve = legend.rows ? legend.height + 8 : 0;
      const top = base.t + legendReserve;
      const bottomReserve = labelBand + (s.xTitleVisible !== false ? num(s.xTitleSize, 15) + 30 : 12);
      const availableHeight = Math.max(180, H - top - bottomReserve);
      const panelHeight = Math.max(58, (availableHeight - panelGap * (groups.length - 1)) / groups.length);
      const sharedGeometry = independent ? null : resolvedHistogramGeometry(rows.map(r => Number(r.Value)), s.bins, s.histAutoBins);
      const sharedDisplay = sharedGeometry ? histogramDisplayDomain(sharedGeometry, s, false) : null;
      let out = legend.svg;
      groups.forEach((group, gi) => {
        const vals = histogramSeriesValues(rows, group);
        const geometry = sharedGeometry || resolvedHistogramGeometry(vals, s.bins, s.histAutoBins);
        const display = sharedDisplay || histogramDisplayDomain(geometry, s, false);
        const groupRows = rows.filter(r => String(r.Group || 'All') === group);
        const heights = histogramCounts(groupRows, [group], geometry, scale)[0];
        const rawMax = Math.max(0, ...heights);
        const yTicks = yTicksFor((rawMax || 1) * 1.08);
        const yMax = yTicks[yTicks.length - 1] || 1;
        const xTicks = histogramDisplayTicks(display, geometry, 10);
        const xStep = xTicks.length > 1 ? Math.min(...xTicks.slice(1).map((v, i) => Math.abs(v - xTicks[i])).filter(v => v > 0)) : geometry.binWidth;
        const yStep = yTicks.length > 1 ? yTicks[1] - yTicks[0] : 1;
        const panel = { l: base.l, t: top + gi * (panelHeight + panelGap), w: base.w, h: panelHeight };
        const xMap = mapLinear(display.domainMin, display.domainMax, panel.l, panel.l + panel.w);
        const yb = typeof galleryBrokenY === 'function' ? galleryBrokenY(0, yMax, panel) : null;
        const yMap = yb ? yb.map : mapLinear(0, yMax, panel.t + panel.h, panel.t + 6);
        const pyTicks = yb ? yb.ticks : yTicks;
        out += histogramBreakClip(drawHistogramBars(panel, heights, gi, xMap, yMap, geometry, s, false), yb);
        // Axes are deliberately appended after bars so bars can never cover the X/Y axes.
        out += drawNumericAxes(panel, {
          s, xMap, yMap, xTicks, yTicks: pyTicks, xStep, yStep, geometry: display,
          showXLabels: true,
          showYLabels: true,
          boxMode: String(s.frameMode || 'box') === 'box',
          yb
        });
      });
      out += histogramDraggableAxisTitles(W, H, { ...base, t: top, h: availableHeight }, s);
      return out;
    }

    if (useMirror) {
      // Mirrored histogram: exactly two groups, group 0 upward and group 1 downward
      // from a shared baseline; Y ticks show absolute values on both sides.
      const geometry = resolvedHistogramGeometry(rows.map(r => Number(r.Value)), s.bins, s.histAutoBins);
      const display = histogramDisplayDomain(geometry, s, true);
      const h0 = histogramCounts(rows.filter(r => String(r.Group || 'All') === groups[0]), [groups[0]], geometry, scale)[0];
      const h1 = histogramCounts(rows.filter(r => String(r.Group || 'All') === groups[1]), [groups[1]], geometry, scale)[0];
      const overall = Math.max(1e-12, ...h0, ...h1);
      const yTicks = yTicksFor(overall * 1.06);
      const yMax = Math.max(yTicks[yTicks.length - 1] || 1, overall);
      const xTicks = histogramDisplayTicks(display, geometry, 10);
      const xStep = xTicks.length > 1 ? Math.min(...xTicks.slice(1).map((v, i) => Math.abs(v - xTicks[i])).filter(v => v > 0)) : geometry.binWidth;
      const yStep = yTicks.length > 1 ? yTicks[1] - yTicks[0] : 1;
      const legendReserve = legend.rows ? legend.height + 8 : 0;
      const panel = { ...base, t: base.t + legendReserve, h: Math.max(90, base.h - legendReserve) };
      const xMap = mapLinear(display.domainMin, display.domainMax, panel.l, panel.l + panel.w);
      const baseY = panel.t + panel.h / 2;
      const halfH = panel.h / 2 - 8;
      const upMap = v => baseY - v / yMax * halfH;
      const downMap = v => baseY + v / yMax * halfH;
      let out = legend.svg;
      out += drawMirrorHalf(panel, h0, 0, xMap, baseY, halfH, yMax, geometry, s, true);
      out += drawMirrorHalf(panel, h1, 1, xMap, baseY, halfH, yMax, geometry, s, false);
      out += `<line x1="${panel.l}" y1="${baseY}" x2="${panel.l + panel.w}" y2="${baseY}" stroke="${s.axisColor || '#20262b'}" stroke-width="${(num(s.axisWidth, 1.35) * 0.7).toFixed(2)}" stroke-opacity="0.55"/>`;
      // Axes are appended after bars so the bars can never cover them.
      out += drawMirrorAxes(panel, { s, xMap, xTicks, xStep, yTicks, yStep, baseY, geometry: display, upMap, downMap });
      out += histogramDraggableAxisTitles(W, H, panel, s);
      return out;
    }

    // Single-panel comparison: dodge / overlay / stacked share identical bin edges.
    const values = rows.map(r => Number(r.Value));
    const geometry = resolvedHistogramGeometry(values, s.bins, s.histAutoBins);
    const display = histogramDisplayDomain(geometry, s, true);
    let allHeights;
    if (mode === 'stacked' && scale === 'percent') {
      // 堆叠 + 百分比：各段表示该 bin 内的构成占比，整柱合计 100%。
      const raw = histogramCounts(rows, groups, geometry, 'frequency');
      const binTotals = Array.from({ length: geometry.bins }, (_, i) => raw.reduce((a, h) => a + h[i], 0));
      allHeights = raw.map(h => h.map((c, i) => binTotals[i] > 0 ? c / binTotals[i] * 100 : 0));
    } else {
      allHeights = histogramCounts(rows, groups, geometry, scale);
    }
    const colTotals = Array.from({ length: geometry.bins }, (_, i) => allHeights.reduce((a, h) => a + h[i], 0));
    const rawMax = Math.max(0, ...(mode === 'stacked' ? colTotals : allHeights.flat()));
    const yTicks = yTicksFor((rawMax || 1) * 1.08);
    const yMax = yTicks[yTicks.length - 1] || 1;
    const xTicks = histogramDisplayTicks(display, geometry, 10);
    const xStep = xTicks.length > 1 ? Math.min(...xTicks.slice(1).map((v, i) => Math.abs(v - xTicks[i])).filter(v => v > 0)) : geometry.binWidth;
    const yStep = yTicks.length > 1 ? yTicks[1] - yTicks[0] : 1;
    const legendReserve = legend.rows ? legend.height + 8 : 0;
    const panel = { ...base, t: base.t + legendReserve, h: Math.max(80, base.h - legendReserve) };
    const xMap = mapLinear(display.domainMin, display.domainMax, panel.l, panel.l + panel.w);
    const yb = typeof galleryBrokenY === 'function' ? galleryBrokenY(0, yMax, panel) : null;
    const yMap = yb ? yb.map : mapLinear(0, yMax, panel.t + panel.h, panel.t + 6);
    let out = legend.svg, bars = '';
    if (mode === 'dodge') bars = drawDodgeBars(panel, allHeights, xMap, yMap, geometry, s);
    else if (mode === 'stacked') bars = drawStackedBars(panel, allHeights, xMap, yMap, geometry, s);
    else groups.forEach((group, gi) => { bars += drawHistogramBars(panel, allHeights[gi], gi, xMap, yMap, geometry, s, groups.length > 1); });
    out += histogramBreakClip(bars, yb);
    out += drawNumericAxes(panel, {
      s, xMap, yMap, xTicks, yTicks: yb ? yb.ticks : yTicks, xStep, yStep, geometry: display,
      showXLabels: true,
      showYLabels: true,
      boxMode: String(s.frameMode || 'box') === 'box',
      yb
    });
    out += histogramDraggableAxisTitles(W, H, panel, s);
    return out;
  };
  function kdeDash(style) {
    return ({ dashed: '7 5', dotted: '1.8 4', dashdot: '8 4 2 4' })[style] || '';
  }
  function kdeRobustBandwidth(values, scale = 1) {
    const a = finiteValues(values).sort((x, y) => x - y);
    const n = a.length;
    if (n < 2) return Math.max(1e-6, Math.abs(a[0] || 1) * 0.05);
    const sd = sampleSd(a);
    const q1 = quantileByMethod(a, 0.25, 'linear7');
    const q3 = quantileByMethod(a, 0.75, 'linear7');
    const robust = (q3 - q1) / 1.34;
    let sigma = Math.min(Number.isFinite(sd) && sd > 0 ? sd : Infinity, robust > 0 ? robust : Infinity);
    if (!Number.isFinite(sigma) || !(sigma > 0)) sigma = Number.isFinite(sd) && sd > 0 ? sd : ((a[n - 1] - a[0]) / 6 || 1);
    return Math.max(1e-9, 0.9 * sigma * Math.pow(n, -0.2) * clampLocal(num(scale, 1), 0.1, 5));
  }
  function kdeBandwidthFor(values, s) {
    if (s.kdeBandwidthMode === 'manual') {
      const manual = Number(s.bandwidth);
      if (Number.isFinite(manual) && manual > 0) return manual;
    }
    return kdeRobustBandwidth(values, s.kdeBandwidthScale);
  }
  function kdeCurveFor(values, min, max, bandwidth, points = 180) {
    const vals = finiteValues(values);
    const n = vals.length;
    if (!n) return [];
    const h = Math.max(1e-12, Number(bandwidth) || 1e-9);
    const norm = 1 / (n * h * Math.sqrt(2 * Math.PI));
    const arr = [];
    for (let i = 0; i < points; i++) {
      const x = min + (max - min) * i / Math.max(1, points - 1);
      let sum = 0;
      for (let j = 0; j < vals.length; j++) {
        const z = (x - vals[j]) / h;
        sum += Math.exp(-0.5 * z * z);
      }
      arr.push([x, sum * norm]);
    }
    return arr;
  }
  function kdeDomain(rows, groups, s) {
    const all = finiteValues(rows.map(r => r.Value));
    if (!all.length) return { min: 0, max: 1, bandwidths: groups.map(() => 1) };
    const bandwidths = groups.map(g => kdeBandwidthFor(rows.filter(r => String(r.Group || 'All') === g).map(r => r.Value), s));
    const maxH = Math.max(...bandwidths.filter(Number.isFinite), 1e-9);
    const dataMin = Math.min(...all), dataMax = Math.max(...all);
    const rawRange = dataMax - dataMin || Math.max(Math.abs(dataMin), 1) * 0.1 || 1;
    const tail = Math.max(maxH * 3, rawRange * 0.05);
    return { min: dataMin - tail, max: dataMax + tail, bandwidths };
  }
  function kdePath(curve, xMap, yMap) {
    return curve.map((q, i) => `${i ? 'L' : 'M'}${xMap(q[0]).toFixed(2)},${yMap(q[1]).toFixed(2)}`).join(' ');
  }
  function kdeLegend(groups, W, p, s) {
    if (!s.legend || !groups.length) return '';
    const font = clampLocal(num(s.legendFontSize, 12), 8, 40);
    const lineW = clampLocal(num(s.kdeLineWidth, 1.5), 0.5, 5);
    const symbol = Math.max(28, font * 2.3);
    const gap = Math.max(18, font * 1.45);
    const itemWidths = groups.map(g => symbol + 9 + (typeof measureLegendText === 'function' ? measureLegendText(g, font, s.legendWeight) : String(g).length * font * 0.62) + gap);
    const total = itemWidths.reduce((a, b) => a + b, 0);
    const available = Math.max(120, W - (s.legendX ?? p.l) - 24);
    // v0.20.0: honour the legend 排列方向 control. Before this, the one-row
    // shortcut always won, so 纵向 could never be applied to the KDE legend —
    // it stayed horizontal no matter what the panel said.
    const vertical = s.legendOrientation === 'vertical';
    const oneRow = !vertical && total <= available;
    const cols = vertical ? 1 : (oneRow ? groups.length : Math.max(1, Math.min(groups.length, Number(s.legendColumns) || 3)));
    const rowH = Math.max(24, font + 10);
    const cellW = oneRow ? null : Math.max(...itemWidths);
    let content = '';
    groups.forEach((g, i) => {
      let x = 0, y = 0;
      if (oneRow) {
        x = itemWidths.slice(0, i).reduce((a, b) => a + b, 0);
      } else {
        x = (i % cols) * cellW;
        y = Math.floor(i / cols) * rowH;
      }
      const st = getGallerySeriesStyle(i);
      const cy = y + font * 0.58;
      const dash = kdeDash(s.kdeLineStyle);
      // KDE legend is line-based by default (curves), but the shared 图例符号
      // setting can force a filled color block here too.
      const symMode = String(s.legendSymbol || 'auto');
      const lColor = s.legendColor || '#263238';
      if (symMode === 'swatch') {
        const swRatio = clampLocal(num(s.legendSwatchRatio, 1.6), 0.6, 5);
        let swW = Math.min(symbol, font * 2.2), swH = swW / swRatio;
        if (swH > font * 1.15) { swH = font * 1.15; swW = swH * swRatio; }
        content += `<rect x="${x + (symbol - swW) / 2}" y="${cy - swH / 2}" width="${swW}" height="${swH}" fill="${st.fillColor || st.color}" fill-opacity="${clampLocal(num(s.kdeLineOpacity, 1), 0.2, 1)}" stroke="${s.legendSwatchBorder ? (st.borderColor || st.color) : st.color}" stroke-width="${s.legendSwatchBorder ? Math.max(.8, num(st.lineWidth, s.lineWidth)) : 0.8}"/>`;
        content += `<text x="${x + symbol + 9}" y="${y + font}" font-size="${font}" font-weight="${s.legendWeight}" fill="${lColor}">${esc(g)}</text>`;
      } else {
        content += `<line x1="${x}" y1="${cy}" x2="${x + symbol}" y2="${cy}" stroke="${st.color}" stroke-width="${lineW}" stroke-opacity="${clampLocal(num(s.kdeLineOpacity, 1), 0.2, 1)}" ${dash ? `stroke-dasharray="${dash}"` : ''} stroke-linecap="round"/>`;
        if (symMode === 'marker-line') {
          const mColor = st.markerColor || st.color, fill = st.markerFill === 'white' ? '#ffffff' : mColor;
          content += markerShapeSvg(st.markerShape, x + symbol / 2, cy, Math.max(2.8, font * 0.28), `fill="${fill}" stroke="${mColor}" stroke-width="1.1"`);
        }
        content += `<text x="${x + symbol + 9}" y="${y + font}" font-size="${font}" font-weight="${s.legendWeight}" fill="${lColor}">${esc(g)}</text>`;
      }
    });
    const lx = s.legendX ?? p.l, ly = s.legendY ?? Math.max(18, p.t - font - 20);
    return `<g data-gobject="legend" data-gdrag="legend" class="chart-object draggable" transform="translate(${lx} ${ly})">${content}</g>`;
  }
  function kdeRugSvg(values, xMap, baseY, color, s) {
    if (!s.kdeShowRug) return '';
    const h = clampLocal(num(s.kdeRugHeight, 8), 3, 18);
    return finiteValues(values).map(v => `<line x1="${xMap(v)}" y1="${baseY}" x2="${xMap(v)}" y2="${baseY - h}" stroke="${color}" stroke-width="0.85" stroke-opacity="0.65"/>`).join('');
  }
  function kdeCurveMode(W, H, p, rows, groups, s) {
    const domain = kdeDomain(rows, groups, s);
    const allValues = rows.map(r => Number(r.Value)).filter(Number.isFinite);
    // v0.19.0: honour the X/Y numeric-range controls from the 轴数字范围 panel,
    // and floor the Y axis at 0 so the curve baseline sits on the X axis instead
    // of floating above it (the old padding pushed the baseline below zero).
    const xRange = (typeof resolveGalleryNumericRange === 'function')
      ? resolveGalleryNumericRange('x', allValues, { pad: .08 })
      : { min: domain.min, max: domain.max, ticks: makeTicks(domain.min, domain.max, null, 7) };
    const xmin = xRange.min, xmax = xRange.max;
    const curves = groups.map((g, i) => kdeCurveFor(rows.filter(r => String(r.Group || 'All') === g).map(r => r.Value), xmin, xmax, domain.bandwidths[i], 200));
    const ymaxRaw = Math.max(0, ...curves.flatMap(c => c.map(q => q[1])));
    const yRange = (typeof resolveGalleryNumericRange === 'function')
      ? resolveGalleryNumericRange('y', [0, ymaxRaw || 1], { pad: .08, includeZero: true, floorZero: true })
      : { min: 0, max: (ymaxRaw || 1) * 1.08, ticks: makeTicks(0, (ymaxRaw || 1) * 1.08, null, 5) };
    const ymin = yRange.min, ymax = yRange.max;
    const xMap = scaleLinear(xmin, xmax, p.l, p.l + p.w);
    // v0.23.0: broken Y axis support for the KDE curve mode.
    const yb = (typeof galleryBrokenY === 'function') ? galleryBrokenY(ymin, ymax, p) : null;
    const yMap = yb ? yb.map : scaleLinear(ymin, ymax, p.t + p.h, p.t);
    const xTicks = xRange.ticks || makeTicks(xmin, xmax, null, 7);
    const yTicks = yb ? yb.ticks : (yRange.ticks || makeTicks(ymin, ymax, null, 5));
    // v0.20.0: axes are emitted after the series below so the curve line, the
    // baseline fill and the rug marks can never cover the X axis (publication
    // convention: the axis frame stays on top of the data).
    let out = '';
    // v1.9.130：断轴数据层统一裁剪，跨断口的曲线/填充自动断开。
    const clipUid = yb ? 'gybk' + Math.random().toString(36).slice(2, 7) : '';
    if (yb) out += `<defs>${yBreakClipDefs(yb.model, clipUid)}</defs><g clip-path="url(#${clipUid})">`;
    const dash = kdeDash(s.kdeLineStyle), dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    const lineW = clampLocal(num(s.kdeLineWidth, 1.5), 0.5, 5);
    const lineOpacity = clampLocal(num(s.kdeLineOpacity, 1), 0.2, 1);
    const fillOpacity = clampLocal(num(s.kdeFillOpacity, 0.4), 0, 1);
    // v1.9.79: curve mode can optionally overlay semi-transparent histograms.
    const histOn = s.kdeHistEnabled === true;
    const histOpacityCurve = clampLocal(num(s.kdeHistOpacity, 0.35), 0.05, 1);
    let histGeometry = null;
    if (histOn) histGeometry = resolvedHistogramGeometry(allValues, s.kdeHistBins, s.kdeHistAutoBins);
    groups.forEach((g, i) => {
      const st = getGallerySeriesStyle(i), curve = curves[i], d = kdePath(curve, xMap, yMap);
      // v1.9.82: default is each group's own curve color so bars and curve match.
      // v1.9.84: per-group custom color is now possible; empty slot falls back to the curve color.
      const histFillCurve = s.kdeHistColorMode === 'custom'
        ? (s.kdeHistColor || '#b8b8b8')
        : (s.kdeHistColorMode === 'pergroup' ? (s['kdeHistColor' + i] || st.color) : st.color);
      let body = '';
      // Histogram bars go behind the fill path so they are partially visible.
      if (histOn && histGeometry) {
        const vals = finiteValues(rows.filter(r => String(r.Group || 'All') === g).map(r => r.Value));
        const counts = Array(histGeometry.bins).fill(0);
        vals.forEach(v => {
          let bi = Math.floor((v - histGeometry.domainMin) / histGeometry.binWidth);
          if (v === histGeometry.domainMax) bi = histGeometry.bins - 1;
          if (bi >= 0 && bi < histGeometry.bins) counts[bi] += 1;
        });
        const densities = counts.map(cc => cc / (Math.max(1, vals.length) * histGeometry.binWidth));
        densities.forEach((dens, bi) => {
          if (!(dens > 0)) return;
          const left = histGeometry.domainMin + bi * histGeometry.binWidth;
          const right = left + histGeometry.binWidth;
          const x1 = xMap(left), x2 = xMap(right), yy = yMap(dens);
          body += `<rect x="${x1}" y="${yy}" width="${Math.max(0, x2 - x1)}" height="${Math.max(0, p.t + p.h - yy)}" fill="${histFillCurve}" fill-opacity="${histOpacityCurve}" stroke="${histFillCurve}" stroke-opacity="0.55" stroke-width="0.6"/>`;
        });
      }
      if (s.kdeFillEnabled && fillOpacity > 0) body += `<path d="${d} L${xMap(xmax)},${yMap(ymin)} L${xMap(xmin)},${yMap(ymin)} Z" fill="${st.fillColor || st.color}" fill-opacity="${fillOpacity}" stroke="none"/>`;
      body += `<path d="${d}" fill="none" stroke="${st.color}" stroke-opacity="${lineOpacity}" stroke-width="${lineW}"${dashAttr} stroke-linecap="round" stroke-linejoin="round"/>`;
      body += kdeRugSvg(rows.filter(r => String(r.Group || 'All') === g).map(r => r.Value), xMap, p.t + p.h, st.color, s);
      out += `<g data-gobject="series" data-gseries="${i}" class="chart-object">${body}</g>`;
    });
    if (yb) out += '</g>';
    // v0.20.0: frame / ticks / labels are drawn on top of the curves now.
    out += commonAxes(W, H, p, xTicks, yTicks, v => xMap(v), yMap, null, null, yb);
    out += kdeLegend(groups, W, p, s);
    return out;
  }
  function kdePanelAxes(panel, s, xMap, yMap, xTicks, yTicks, yb) {
    const axis = s.axisColor || '#20262b';
    const frame = s.frameColor || axis;
    const sw = num(s.axisWidth, 1.35);
    const fw = num(s.frameWidth, sw);
    const tick = num(s.tickLength, 6);
    const xSize = num(s.xTickSize, 12), ySize = num(s.yTickSize, 12);
    let out = '';
    const yPath = x => yb ? yBreakAxisPaths(yb.model, x) : `M${x},${panel.t} V${panel.t + panel.h}`;
    if (s.frameMode !== 'none') {
      out += `<line x1="${panel.l}" y1="${panel.t + panel.h}" x2="${panel.l + panel.w}" y2="${panel.t + panel.h}" stroke="${axis}" stroke-width="${sw}"/>`;
      out += `<path d="${yPath(panel.l)}" fill="none" stroke="${axis}" stroke-width="${sw}"/>`;
      if (s.frameMode === 'lbr' || s.frameMode === 'box') out += `<path d="${yPath(panel.l + panel.w)}" fill="none" stroke="${frame}" stroke-width="${fw}"/>`;
      if (s.frameMode === 'box') out += `<line x1="${panel.l}" y1="${panel.t}" x2="${panel.l + panel.w}" y2="${panel.t}" stroke="${frame}" stroke-width="${fw}"/>`;
      if (yb) {
        out += yBreakMarks(yb.model, panel.l, axis, sw);
        if (s.frameMode === 'lbr' || s.frameMode === 'box') out += yBreakMarks(yb.model, panel.l + panel.w, frame, fw, 'right', s.breakMarkSlope);
      }
    }
    yTicks.forEach(v => {
      const y = yMap(v);
      out += `<line x1="${panel.l - tick}" x2="${panel.l + sw/2}" y1="${y}" y2="${y}" stroke="${axis}" stroke-width="${sw}"/>`;
      out += `<text x="${panel.l - tick - 4}" y="${y + 4}" text-anchor="end" font-size="${ySize}" font-weight="${s.yTickWeight || 400}" fill="${s.yTickColor || axis}">${esc(formatTick(v))}</text>`;
    });
    xTicks.forEach(v => {
      const x = xMap(v);
      out += `<line x1="${x}" x2="${x}" y1="${panel.t + panel.h - sw/2}" y2="${panel.t + panel.h + tick}" stroke="${axis}" stroke-width="${sw}"/>`;
      out += `<text x="${x}" y="${panel.t + panel.h + tick + 16}" text-anchor="middle" font-size="${xSize}" font-weight="${s.xTickWeight || 400}" fill="${s.xTickColor || axis}">${esc(formatTick(v))}</text>`;
    });
    return out;
  }
  function kdeHistogramFacetMode(W, H, p, rows, groups, s) {
    const domain = kdeDomain(rows, groups, s);
    const allVals = finiteValues(rows.map(r => r.Value));
    const geometry = resolvedHistogramGeometry(allVals, s.kdeHistBins, s.kdeHistAutoBins);
    // Force shared bins across groups, but extend KDE tails in the axis domain.
    const xMin = Math.min(domain.min, geometry.domainMin), xMax = Math.max(domain.max, geometry.domainMax);
    const tickBand = num(s.tickLength, 6) + num(s.xTickSize, 12) + 20;
    const gap = tickBand + clampLocal(num(s.kdeFacetGap, 22), 8, 60);
    const legendReserve = s.legend ? Math.max(30, num(s.legendFontSize, 12) + 18) : 0;
    const top = p.t + legendReserve;
    const available = Math.max(180, p.h - legendReserve);
    const panelH = Math.max(70, (available - gap * (groups.length - 1)) / groups.length);
    let out = kdeLegend(groups, W, p, s);
    const dash = kdeDash(s.kdeLineStyle), dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    const lineW = clampLocal(num(s.kdeLineWidth, 1.5), 0.5, 5);
    const lineOpacity = clampLocal(num(s.kdeLineOpacity, 1), 0.2, 1);
    const histOpacity = clampLocal(num(s.kdeHistOpacity, 0.35), 0.05, 1);
    groups.forEach((g, gi) => {
      const st = getGallerySeriesStyle(gi);
      // v1.9.82: bars follow each group's curve color by default, so the histogram
      // and its curve read as one series; switch to custom for one unified color.
      const histFill = s.kdeHistColorMode === 'custom'
        ? (s.kdeHistColor || '#b8b8b8')
        : (s.kdeHistColorMode === 'pergroup' ? (s['kdeHistColor' + gi] || st.color) : st.color);
      const vals = finiteValues(rows.filter(r => String(r.Group || 'All') === g).map(r => r.Value));
      const bw = kdeBandwidthFor(vals, s);
      const curve = kdeCurveFor(vals, xMin, xMax, bw, 190);
      const counts = Array(geometry.bins).fill(0);
      vals.forEach(v => {
        let bi = Math.floor((v - geometry.domainMin) / geometry.binWidth);
        if (v === geometry.domainMax) bi = geometry.bins - 1;
        if (bi >= 0 && bi < geometry.bins) counts[bi] += 1;
      });
      const densities = counts.map(c => c / (Math.max(1, vals.length) * geometry.binWidth));
      const ymaxRaw = Math.max(0, ...densities, ...curve.map(q => q[1]));
      const ymax = ymaxRaw > 0 ? ymaxRaw * 1.1 : 1;
      const panel = { l: p.l, t: top + gi * (panelH + gap), w: p.w, h: panelH };
      const xMap = scaleLinear(xMin, xMax, panel.l, panel.l + panel.w);
      // v1.9.130：分面模式每个面板的 Y 轴也走统一断轴。
      const pyb = typeof galleryBrokenY === 'function' ? galleryBrokenY(0, ymax, panel) : null;
      const yMap = pyb ? pyb.map : scaleLinear(0, ymax, panel.t + panel.h, panel.t + 5);
      const pyTicks = pyb ? pyb.ticks : makeTicks(0, ymax, null, 4);
      let body = '';
      densities.forEach((d, bi) => {
        const left = geometry.domainMin + bi * geometry.binWidth;
        const right = left + geometry.binWidth;
        const x1 = xMap(left), x2 = xMap(right), y = yMap(d);
        body += `<rect x="${x1}" y="${y}" width="${Math.max(0, x2 - x1)}" height="${Math.max(0, panel.t + panel.h - y)}" fill="${histFill}" fill-opacity="${histOpacity}" stroke="${histFill}" stroke-opacity="0.55" stroke-width="0.7"/>`;
      });
      const dPath = kdePath(curve, xMap, yMap);
      // v0.19.0: the fill switch now applies here too. This mode used to ignore
      // it entirely, so ticking 曲线下方填充 in the panel did nothing at all.
      const facetFillOpacity = clampLocal(num(s.kdeFillOpacity, 0.4), 0, 1);
      if (s.kdeFillEnabled && facetFillOpacity > 0) body += `<path d="${dPath} L${xMap(xMax)},${yMap(0)} L${xMap(xMin)},${yMap(0)} Z" fill="${st.fillColor || st.color}" fill-opacity="${facetFillOpacity}" stroke="none"/>`;
      body += `<path d="${dPath}" fill="none" stroke="${st.color}" stroke-opacity="${lineOpacity}" stroke-width="${lineW}"${dashAttr} stroke-linecap="round" stroke-linejoin="round"/>`;
      body += kdeRugSvg(vals, xMap, panel.t + panel.h, st.color, s);
      if (pyb) {
        const puid = 'gybkf' + Math.random().toString(36).slice(2, 7);
        body = `<defs>${yBreakClipDefs(pyb.model, puid)}</defs><g clip-path="url(#${puid})">${body}</g>`;
      }
      out += `<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`;
      out += kdePanelAxes(panel, s, xMap, yMap, makeTicks(xMin, xMax, null, 7), pyTicks, pyb);
    });
    out += histogramDraggableAxisTitles(W, H, p, s);
    return out;
  }
  function kdeRidgelineMode(W, H, p, rows, groups, s) {
    const domain = kdeDomain(rows, groups, s);
    const xMap = scaleLinear(domain.min, domain.max, p.l + 74, p.l + p.w);
    const curves = groups.map((g, i) => kdeCurveFor(rows.filter(r => String(r.Group || 'All') === g).map(r => r.Value), domain.min, domain.max, domain.bandwidths[i], 190));
    const peaks = curves.map(c => Math.max(1e-12, ...c.map(q => q[1])));
    const overlap = clampLocal(num(s.kdeRidgeOverlap, 0.55), 0, 0.85);
    const heightScale = clampLocal(num(s.kdeRidgeHeight, 0.78), 0.35, 1.2);
    const rowStep = p.h / Math.max(1, groups.length + 0.45 - overlap * 0.45);
    const ridgeH = rowStep * heightScale * (1 + overlap * 0.45);
    const fillOpacity = clampLocal(num(s.kdeFillOpacity, 0.4), 0, 1);
    const lineOpacity = clampLocal(num(s.kdeLineOpacity, 1), 0.2, 1);
    const lineW = clampLocal(num(s.kdeLineWidth, 1.5), 0.5, 5);
    const dash = kdeDash(s.kdeLineStyle), dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    let out = '';
    groups.forEach((g, i) => {
      const baseline = p.t + (i + 1) * rowStep;
      const st = getGallerySeriesStyle(i), peak = peaks[i];
      const yMap = d => baseline - d / peak * ridgeH;
      const curve = curves[i], path = kdePath(curve, xMap, yMap);
      if (s.kdeFillEnabled && fillOpacity > 0) out += `<path data-gobject="series" data-gseries="${i}" class="chart-object" d="${path} L${xMap(domain.max)},${baseline} L${xMap(domain.min)},${baseline} Z" fill="${st.fillColor || st.color}" fill-opacity="${fillOpacity}" stroke="none"/>`;
      out += `<path data-gobject="series" data-gseries="${i}" class="chart-object" d="${path}" fill="none" stroke="${st.color}" stroke-opacity="${lineOpacity}" stroke-width="${lineW}"${dashAttr} stroke-linecap="round" stroke-linejoin="round"/>`;
      out += `<line x1="${xMap(domain.min)}" x2="${xMap(domain.max)}" y1="${baseline}" y2="${baseline}" stroke="${s.axisColor || '#20262b'}" stroke-width="0.65" stroke-opacity="0.42"/>`;
      out += `<text x="${p.l + 64}" y="${baseline - 4}" text-anchor="end" font-size="${Math.max(10, num(s.yTickSize, 12))}" font-weight="${s.yTickWeight || 400}" fill="${st.color}">${esc(g)}</text>`;
      out += kdeRugSvg(rows.filter(r => String(r.Group || 'All') === g).map(r => r.Value), xMap, baseline, st.color, s);
    });
    const axisY = p.t + p.h;
    const ticks = makeTicks(domain.min, domain.max, null, 7);
    const axis = s.axisColor || '#20262b';
    out += `<g data-gobject="axis-x" class="chart-object"><line x1="${xMap(domain.min)}" x2="${xMap(domain.max)}" y1="${axisY}" y2="${axisY}" stroke="${axis}" stroke-width="${s.axisWidth || 1.2}"/>`;
    ticks.forEach(v => { const x = xMap(v); out += `<line x1="${x}" x2="${x}" y1="${axisY - (s.axisWidth || 1.2)/2}" y2="${axisY + s.tickLength}" stroke="${axis}" stroke-width="${s.axisWidth || 1.2}"/><text x="${x}" y="${axisY + s.tickLength + 16}" text-anchor="middle" font-size="${s.xTickSize || 12}" font-weight="${s.xTickWeight || 400}" fill="${s.xTickColor || axis}">${esc(formatTick(v))}</text>`; });
    out += `</g>`;
    if (s.xTitleVisible && s.xTitle) {
      const x = s.xTitleX ?? (p.l + p.w / 2), y = s.xTitleY ?? (H - 24);
      out += `<text data-gobject="axis-x" data-gdrag="xTitle" class="chart-object draggable" x="${x}" y="${y}" text-anchor="middle" font-size="${s.xTitleSize}" font-weight="${s.xTitleWeight}" fill="${s.xTitleColor}">${esc(s.xTitle)}</text>`;
    }
    return out;
  }
  galleryKde = function patchedGalleryKde(W, H) {
    const s = ensureFixSettings();
    const p = galleryPlotBox(W, H);
    const rows = (state.gallery.rows || []).filter(r => Number.isFinite(Number(r.Value)));
    if (!rows.length) return '';
    const groups = [...new Set(rows.map(r => String(r.Group || 'All')))];
    if (!String(s.xTitle || '').trim()) s.xTitle = 'Value';
    if (['', 'Value', 'Frequency', '频数'].includes(String(s.yTitle || '').trim())) s.yTitle = 'Density';
    if (s.kdeDisplayMode === 'hist-kde') return kdeHistogramFacetMode(W, H, p, rows, groups, s);
    if (s.kdeDisplayMode === 'ridge') return kdeRidgelineMode(W, H, p, rows, groups, s);
    return kdeCurveMode(W, H, p, rows, groups, s);
  };
  // v0.19.0: index.html's v0.11.5 block replaced galleryKde with a simpler
  // renderer that ignored every KDE setting below, which is why those controls
  // appeared to do nothing. The reference is kept so the last patch in the
  // chain can put this implementation back.
  try { globalThis.__foodlabGalleryKde = galleryKde; } catch (_err) {}
  // v0.20.0: the same index.html v0.11.5 block also replaced galleryScatter
  // with a version that only ever drew the overall fit with a hard-coded black
  // dashed line, so per-group fits and the 拟合线型 / 统计标注 controls were
  // ignored. The v0.11.5 block keeps its axis-range/clipping behaviour but now
  // calls these exported helpers for the regression styling and the stats box.
  try { globalThis.__foodlabScatterStatsSvg = scatterStatsSvg; } catch (_err) {}
  try { globalThis.__foodlabScatterDash = scatterRegressionDash; } catch (_err) {}

  // v1.9.93: 散点板块拆成共享内核 + 两个薄适配器。
  // 内核只负责轴/裁剪/图例/绘制流程，mode 决定点大小是否随 Size 变化。
  // 回归散点图专用入口（bubble 已删除，不再需要 mode 分支）
  function galleryXyScatterCore(W, H, mode) {
    const s = ensureFixSettings();
    const p = galleryPlotBox(W, H);
    const rows = state.gallery.rows.filter(r => Number.isFinite(r.X) && Number.isFinite(r.Y));
    if (!rows.length) return '';
    const groups = [...new Set(rows.map(r => String(r.Group || 'All')))];
    const xs = rows.map(r => r.X);
    const ys = rows.map(r => r.Y);
    // v0.20.0: honour the X/Y 轴数字范围 panel (manual ranges, tick step and
    // optional log10 axis) exactly like the removed v0.11.5 override did, and
    // apply strict clipping so out-of-range data never leaks into the plot.
    // index.html no longer overrides galleryScatter, so THIS function is now
    // the single authoritative scatter/bubble renderer and later edits to
    // other modules can no longer clobber it. galleryRangeMap handles log axes
    // and is byte-identical to scaleLinear when the range is linear.
    let xr = null, yr = null;
    if (typeof resolveGalleryNumericRange === 'function') {
      try { xr = resolveGalleryNumericRange('x', xs, { pad: .08 }); } catch (_e) {}
      try { yr = resolveGalleryNumericRange('y', ys, { pad: .10 }); } catch (_e) {}
    }
    if (!xr || !Number.isFinite(xr.min) || !Number.isFinite(xr.max)) {
      const xmin = Math.min(...xs), xmax = Math.max(...xs), xpad = (xmax - xmin || 1) * 0.08;
      xr = { min: xmin - xpad, max: xmax + xpad, ticks: makeTicks(xmin - xpad, xmax + xpad, null, 6), log: false };
    }
    if (!yr || !Number.isFinite(yr.min) || !Number.isFinite(yr.max)) {
      const ymin = Math.min(...ys), ymax = Math.max(...ys), ypad = (ymax - ymin || 1) * 0.10;
      yr = { min: ymin - ypad, max: ymax + ypad, ticks: makeTicks(ymin - ypad, ymax + ypad, null, 6), log: false };
    }
    const xMap = galleryRangeMap(xr, p.l, p.l + p.w);
    // v0.23.0: broken Y axis support (settings come from the Y 轴与纵标题
    // panel). When active, data points, the regression line and the statistics
    // all follow the two-segment map instead of the plain linear one.
    const yb = typeof galleryBrokenY === 'function' ? galleryBrokenY(yr.min, yr.max, p) : null;
    const yMap = yb ? yb.map : galleryRangeMap(yr, p.t + p.h, p.t);
    const yTicks = yb ? yb.ticks : yr.ticks;
    // Axes and legend first (outside the clip); data, regression lines and the
    // statistics box are clipped so manual ranges crop strictly.
    let out = commonAxes(
      W, H, p,
      xr.ticks, yTicks,
      v => xMap(Number(v)),
      v => yMap(Number(v)),
      { x: !!xr.log, y: !!yr.log },
      null,
      yb
    ) + scatterLegend(groups, W, p, s);
    out += `<clipPath id="galleryScatterClip"><rect x="${p.l}" y="${p.t}" width="${p.w}" height="${p.h}"/></clipPath><g clip-path="url(#galleryScatterClip)">`;
    // v1.9.130：断轴数据层再套一层裁剪，跨断口的点/拟合线/置信带自动断开。
    const clipUid = yb ? 'gybs' + Math.random().toString(36).slice(2, 7) : '';
    if (yb) out += `<defs>${yBreakClipDefs(yb.model, clipUid)}</defs><g clip-path="url(#${clipUid})">`;

    const sizes = rows.map(r => r.Size).filter(Number.isFinite);
    const smin = sizes.length ? Math.min(...sizes) : 0;
    const smax = sizes.length ? Math.max(...sizes) : 1;
    const analysis = state.gallery.analysis;
    // v1.9.92: 95% 置信带先画，位于散点之下、拟合线之上（半透明，不遮住数据点）。
    if (s.showRegression && s.scatterFitBand) {
      const bandOp = clampLocal(num(s.scatterBandOpacity, .18), .03, .6);
      const addBand = (rws, b0, b1, bx1, bx2, color, gi) => {
        const d = regressionBandPath(rws, b0, b1, bx1, bx2, !!xr.log, xMap, yMap);
        if (!d) return;
        out += `<g data-gobject="fit-band"${gi == null ? '' : ` data-gseries="${gi}"`} class="chart-object"><path d="${d}" fill="${color}" fill-opacity="${bandOp}" stroke="none"/></g>`;
      };
      if (s.scatterFitMode === 'overall') {
        const m = analysis?.overall;
        if (m && Number.isFinite(m.slope) && Number.isFinite(m.intercept)) {
          const bx = rows.map(r => Number(r.X)).filter(Number.isFinite);
          addBand(rows, m.intercept, m.slope, Math.min(...bx), Math.max(...bx), '#333333', null);
        }
      } else {
        const table = analysis?.table || [];
        groups.forEach((g, gi) => {
          const model = table.find(r => String(r.Group) === g);
          if (!model || !Number.isFinite(Number(model.Slope)) || !Number.isFinite(Number(model.Intercept))) return;
          const gr = rows.filter(r => String(r.Group || 'All') === g);
          const gx = gr.map(r => Number(r.X)).filter(Number.isFinite);
          if (gx.length < 3) return;
          addBand(gr, Number(model.Intercept), Number(model.Slope), Math.min(...gx), Math.max(...gx), getGallerySeriesStyle(gi).color, gi);
        });
      }
    }
    groups.forEach((g, gi) => {
      const st = getGallerySeriesStyle(gi);
      const groupRows = rows.filter(r => String(r.Group || 'All') === g);
      const body = groupRows.map(r => {
        const radius = st.pointSize;
        const mColor = st.markerColor || st.color;
        const fill = st.markerFill === 'white' ? 'white' : mColor;
        const attrs = `fill="${fill}" fill-opacity="${st.opacity}" stroke="${mColor}" stroke-width="1.05"`;
        return markerShapeSvg(st.markerShape, xMap(r.X), yMap(r.Y), radius, attrs);
      }).join('');
      out += `<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`;
    });
    const dash = scatterRegressionDash(s.scatterRegressionLineStyle);
    const lineWidth = clampLocal(num(s.scatterRegressionLineWidth, 1.35), 0.5, 4);
    const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    // Regression lines follow the axis scale: straight line for linear axes,
    // 48-point sampled curve when either axis is logarithmic.
    const linePath = (b0, b1, x1, x2, stroke, width = lineWidth) => {
      if (!Number.isFinite(b0) || !Number.isFinite(b1)) return '';
      if (!xr.log && !yr.log) {
        const y1 = b0 + b1 * x1, y2 = b0 + b1 * x2;
        return `<line x1="${xMap(x1)}" y1="${yMap(y1)}" x2="${xMap(x2)}" y2="${yMap(y2)}" stroke="${stroke}" stroke-width="${width}"${dashAttr} stroke-linecap="round"/>`;
      }
      const N = 48; let d = '';
      for (let i = 0; i <= N; i++) {
        const t = i / N, x = xr.log ? x1 * Math.pow(x2 / x1, t) : x1 + (x2 - x1) * t;
        const yv = b0 + b1 * x;
        if (!Number.isFinite(yv)) continue;
        d += (d ? 'L' : 'M') + xMap(x) + ',' + yMap(yv);
      }
      return d ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"${dashAttr} stroke-linecap="round" stroke-linejoin="round"/>` : '';
    };
    if (s.scatterFitMode === 'overall') {
      const m = analysis?.overall;
      if (s.showRegression && m && Number.isFinite(m.slope) && Number.isFinite(m.intercept)) {
        out += `<g data-gobject="regression" class="chart-object">${linePath(m.intercept, m.slope, xr.min, xr.max, '#333333')}</g>`;
      }
      if (m) out += scatterStatsSvg(rows, groups, [m], p, xMap, yMap, s, true);
    } else {
      // One OLS fit per group; do not extrapolate beyond each group's observed X range.
      const table = analysis?.table || [];
      groups.forEach((g, gi) => {
        const st = getGallerySeriesStyle(gi);
        const groupRows = rows.filter(r => String(r.Group || 'All') === g);
        const model = table.find(r => String(r.Group) === g);
        if (!model) return;
        const gx = groupRows.map(r => r.X).filter(Number.isFinite);
        if (!gx.length) return;
        const gxMin = Math.min(...gx), gxMax = Math.max(...gx);
        if (s.showRegression && gx.length >= 2 && gxMax > gxMin && Number.isFinite(model.Slope) && Number.isFinite(model.Intercept)) {
          // 每个系列可单独设定本组拟合线宽；未设定时跟随全局“拟合线粗细”。
          const groupWidth = clampLocal(num(st.fitLineWidth, num(s.scatterRegressionLineWidth, 1.35)), 0.5, 8);
          out += `<g data-gobject="regression" data-gseries="${gi}" class="chart-object">${linePath(model.Intercept, model.Slope, gxMin, gxMax, st.color, groupWidth)}</g>`;
        }
      });
      out += scatterStatsSvg(rows, groups, table, p, xMap, yMap, s, false);
    }
    if (yb) out += '</g>';
    out += '</g>';
    return out;
  }

  // 两个独立入口：回归散点 / 气泡散点。外观与拆分前逐像素一致。
  const galleryRegressionScatter = (W, H) => galleryXyScatterCore(W, H, 'regression');
    try { globalThis.__foodlabScatterCore = galleryXyScatterCore; } catch (_err) {}
  galleryScatter = function patchedGalleryScatter(W, H, bubble) {
    return galleryRegressionScatter(W, H);
  };

  galleryDragSnapshot = function patchedGalleryDragSnapshot(key, el = null) {
    if (key === 'regression' && el?.dataset?.gdrag === 'regression') {
      const s = ensureFixSettings();
      const x = Number(el.dataset.gdragX);
      const y = Number(el.dataset.gdragY);
      return {
        x: Number.isFinite(x) ? x : (Number.isFinite(Number(s.scatterStatsX)) ? Number(s.scatterStatsX) : 120),
        y: Number.isFinite(y) ? y : (Number.isFinite(Number(s.scatterStatsY)) ? Number(s.scatterStatsY) : 90)
      };
    }
    return originalGalleryDragSnapshot(key, el);
  };
  galleryApplyDrag = function patchedGalleryApplyDrag(key, x, y, el) {
    if (key === 'regression' && el?.dataset?.gdrag === 'regression') {
      const s = ensureFixSettings();
      if (el.dataset.gstatsSeries != null) {
        // 只写当前数据系列的位置，绝不带动其他组。
        const st = getGallerySeriesStyle(Number(el.dataset.gstatsSeries) || 0);
        st.statsX = x;
        st.statsY = y;
      } else {
        s.scatterStatsPosition = 'manual';
        s.scatterStatsX = x;
        s.scatterStatsY = y;
      }
      el.dataset.gdragX = x;
      el.dataset.gdragY = y;
      el.setAttribute('transform', `translate(${x} ${y})`);
      return;
    }
    return originalGalleryApplyDrag(key, x, y, el);
  };
  if (typeof document !== 'undefined' && document.addEventListener) {
    const forceScatterStatsManual = event => {
      const el = event.target?.closest?.('[data-gsetting="scatterStatsX"], [data-gsetting="scatterStatsY"]');
      if (!el) return;
      state.gallery.settings.scatterStatsPosition = 'manual';
    };
    document.addEventListener('input', forceScatterStatsManual, true);
    document.addEventListener('change', forceScatterStatsManual, true);
    document.addEventListener('change', event => {
      const input = event.target?.closest?.('[data-hist-manual-axis]');
      if (!input) return;
      const key = input.dataset.histManualAxis;
      if (!['histManualXMin', 'histManualXMax'].includes(key)) return;
      const raw = String(input.value ?? '').trim();
      state.gallery.settings[key] = raw === '' ? null : Number(raw);
      const min = state.gallery.settings.histManualXMin;
      const max = state.gallery.settings.histManualXMax;
      if (hasFiniteSetting(min) && hasFiniteSetting(max) && Number(max) <= Number(min)) {
        if (typeof toast === 'function') toast('X 轴 Max 必须大于 Min；当前将暂时使用自动范围。');
      } else {
        const vals = (state.gallery.rows || []).map(r => Number(r.Value)).filter(Number.isFinite);
        if (vals.length) {
          const dataMin = Math.min(...vals), dataMax = Math.max(...vals);
          const hidesLeft = hasFiniteSetting(min) && Number(min) > dataMin;
          const hidesRight = hasFiniteSetting(max) && Number(max) < dataMax;
          if ((hidesLeft || hidesRight) && typeof toast === 'function') toast('提示：当前手动 X 轴范围会隐藏部分数据。');
        }
        if (typeof renderChartStudio === 'function') renderChartStudio();
      }
    }, true);
    // 两个“看起来没反应”的坑，在捕获阶段先把前置条件补齐：
    // 1) 自动分箱开着时，手动分箱数量被忽略 → 用户拖滑杆完全没反应。用户一动滑杆就视为想手动，
    //    自动关闭自动分箱，并把面板上的勾选框同步取消。
    // 2) 区间高亮只勾选框、不填边界时不会高亮任何柱子 → 自动给一段数据中间 50% 的默认区间。
    const hydrateHistogramSetting = event => {
      const el = event.target?.closest?.('[data-gsetting]');
      if (!el) return;
      const key = el.dataset.gsetting;
      const s = ensureFixSettings();
      if (key === 'bins') {
        if (s.histAutoBins !== false) {
          s.histAutoBins = false;
          document.querySelectorAll('[data-gsetting="histAutoBins"]').forEach(cb => { if (cb.type === 'checkbox' && cb.checked) cb.checked = false; });
        }
        return;
      }
      if (key === 'histHighlight' && el.type === 'checkbox' && el.checked) {
        const missing = !hasFiniteSetting(s.histHlMin) || !hasFiniteSetting(s.histHlMax);
        if (missing) {
          const vals = (state.gallery.rows || []).map(r => Number(r.Value)).filter(Number.isFinite).sort((a, b) => a - b);
          if (vals.length) {
            const q = p => vals[Math.min(vals.length - 1, Math.max(0, Math.round((vals.length - 1) * p)))];
            s.histHlMin = Number(q(0.25).toFixed(2));
            s.histHlMax = Number(q(0.75).toFixed(2));
            document.querySelectorAll('[data-gsetting="histHlMin"]').forEach(inp => { inp.value = s.histHlMin; });
            document.querySelectorAll('[data-gsetting="histHlMax"]').forEach(inp => { inp.value = s.histHlMax; });
          }
        }
      }
    };
    document.addEventListener('input', hydrateHistogramSetting, true);
    document.addEventListener('change', hydrateHistogramSetting, true);
  }
  ensureFixSettings();
})();


/* ===== SimpleSciPlot Studio v0.10.8 — publication heatmap renderer ===== */
(() => {
  const previousSpecificPropertyHtml = gallerySpecificPropertyHtml;
  const previousBasePropertyHtml = galleryBasePropertyHtml;
  const previousMethodNoteText = galleryMethodNoteText;
  const SCI_HEATMAP_PALETTES = {
    paperBlueYellowRed: {
      name:'Paper Blue – Yellow – Red（论文风格推荐）',
      stops:[
        [0.00,'#3F67A8'],
        [0.18,'#6FA8CF'],
        [0.36,'#BFDDE8'],
        [0.50,'#FFF4B2'],
        [0.64,'#F9C66B'],
        [0.82,'#F07A4A'],
        [1.00,'#C93B36']
      ],
      low:'#3F67A8',mid:'#FFF4B2',high:'#C93B36',diagonal:'#9F272A'
    },
    bluePaleYellowRed: {
      name:'Blue – Pale yellow – Red（柔和组学）',
      stops:[[0,'#3B6FB6'],[.25,'#9CC4DF'],[.5,'#FFF3B0'],[.75,'#F5A15D'],[1,'#D9483B']],
      low:'#3B6FB6',mid:'#FFF3B0',high:'#D9483B',diagonal:'#A51C30'
    },
    rdYlBuR: {
      name:'RdYlBu reversed（经典组学）',
      stops:[[0,'#313695'],[.18,'#4575B4'],[.34,'#ABD9E9'],[.5,'#FFFFBF'],[.66,'#FDAE61'],[.82,'#F46D43'],[1,'#A50026']],
      low:'#313695',mid:'#FFFFBF',high:'#A50026',diagonal:'#7D001D'
    },
    coolwarm: {
      name:'Coolwarm（蓝 – 浅灰 – 红）',
      stops:[[0,'#3B4CC0'],[.25,'#8DB0E2'],[.5,'#F3F3F1'],[.75,'#E88975'],[1,'#B40426']],
      low:'#3B4CC0',mid:'#F3F3F1',high:'#B40426',diagonal:'#86001C'
    },
    navyCreamBrick: {
      name:'Navy – Cream – Brick（低饱和论文风）',
      stops:[[0,'#294A73'],[.25,'#86A8C5'],[.5,'#FAF5DF'],[.75,'#D9966A'],[1,'#A8403B']],
      low:'#294A73',mid:'#FAF5DF',high:'#A8403B',diagonal:'#7D302C'
    },
    blueWhiteRed: {
      name:'Blue – White – Red（相关矩阵经典）',
      stops:[[0,'#2166AC'],[.5,'#F7F7F7'],[1,'#B2182B']],
      low:'#2166AC',mid:'#F7F7F7',high:'#B2182B',diagonal:'#8B0000'
    },
    blueWhiteOrange: {
      name:'Blue – White – Orange（色盲友好）',
      stops:[[0,'#2C7BB6'],[.25,'#ABD9E9'],[.5,'#F7F7F7'],[.75,'#FDAE61'],[1,'#D95F02']],
      low:'#2C7BB6',mid:'#F7F7F7',high:'#D95F02',diagonal:'#A84300'
    },
    blueGrayOrange: {
      name:'Blue – Gray – Orange（色盲友好）',
      stops:[[0,'#0072B2'],[.25,'#70A6C1'],[.5,'#F0F0F0'],[.75,'#E69F69'],[1,'#D55E00']],
      low:'#0072B2',mid:'#F0F0F0',high:'#D55E00',diagonal:'#9B4300'
    },
    tealIvoryBurgundy: {
      name:'Teal – Ivory – Burgundy（柔和发散）',
      stops:[[0,'#246B73'],[.25,'#8FBFC0'],[.5,'#FFF9E9'],[.75,'#D99A96'],[1,'#8E3145']],
      low:'#246B73',mid:'#FFF9E9',high:'#8E3145',diagonal:'#662232'
    },
    custom: {name:'自定义',stops:null,low:null,mid:null,high:null,diagonal:null}
  };
  const GROUP_COLORS=['#3B7A57','#D8892B','#4C78A8','#7A6FA8','#B85C5C','#5C8C8C','#9A7B4F','#65737E'];
  function ensureHeatmapSciSettings(){
    const s=state.gallery.settings;
    if(!['correlation','clustered'].includes(s.heatmapMode))s.heatmapMode='correlation';
    if(!SCI_HEATMAP_PALETTES[s.heatmapPalette])s.heatmapPalette=s.heatmapMode==='clustered'?'paperBlueYellowRed':'blueWhiteRed';
    if(!['none','rows','cols','both'].includes(s.heatmapCluster))s.heatmapCluster='none';
    if(!['average','complete','single','ward'].includes(s.heatmapLinkage))s.heatmapLinkage='average';
    if(!['correlation','euclidean','manhattan'].includes(s.heatmapDistance))s.heatmapDistance='correlation';
    if(!['none','rowZ','columnZ','rowMinMax'].includes(s.heatmapStandardize))s.heatmapStandardize='rowZ';
    if(!['full','lower','upper'].includes(s.heatmapTriangle))s.heatmapTriangle='full';
    // v0.24.4: 相关性热图（Corrplot）强制圆形 + 星号 + 蓝红——清除历史会话残留的 square / 聚类色阶，任何入口进入相关热图都是论文图3 风格；聚类热图保持方形。
    if(s.heatmapMode==='correlation'){
      if(!['circle','lowerCircle','mixed','number'].includes(s.heatmapCellStyle))s.heatmapCellStyle='circle';
      if(s.heatmapShowStars==null)s.heatmapShowStars=true;
      if(s.heatmapClusteredDefaultsApplied){s.heatmapPalette='blueWhiteRed';s.heatmapScaleMode='auto';s.heatmapCluster='both';s.heatmapClusteredDefaultsApplied=false;}
      s.heatmapShowDendrogram=false;
      s.heatmapShowGroupAnnotation=false;
    }else{
      if(!['square','circle','mixed','number'].includes(s.heatmapCellStyle))s.heatmapCellStyle='square';
      if(s.heatmapShowStars==null)s.heatmapShowStars=false;
      if(s.heatmapClusteredDefaultsApplied){s.heatmapShowDendrogram=true;s.heatmapShowGroupAnnotation=true;}
    }
    if(!['left','right'].includes(s.heatmapRowLabelSide))s.heatmapRowLabelSide=s.heatmapMode==='correlation'?'left':'right';
    if(!['auto','always','never'].includes(s.heatmapValueMode))s.heatmapValueMode='auto';
    s.heatmapShowDendrogram=s.heatmapShowDendrogram!==false;
    s.heatmapDendrogramSize=Number.isFinite(Number(s.heatmapDendrogramSize))?Number(s.heatmapDendrogramSize):82;
    s.heatmapRowDendrogramSize=Number.isFinite(Number(s.heatmapRowDendrogramSize))?Number(s.heatmapRowDendrogramSize):112;
    s.heatmapColDendrogramSize=Number.isFinite(Number(s.heatmapColDendrogramSize))?Number(s.heatmapColDendrogramSize):38;
    s.heatmapDendrogramLineWidth=Number.isFinite(Number(s.heatmapDendrogramLineWidth))?Number(s.heatmapDendrogramLineWidth):0.85;
    s.heatmapDendrogramColor=s.heatmapDendrogramColor||'#3f474b';
    s.heatmapCellGap=Number.isFinite(Number(s.heatmapCellGap))?Number(s.heatmapCellGap):0;
    s.heatmapGridStroke=s.heatmapGridStroke||(s.heatmapMode==='correlation'?'#00000055':'#F2F2EE');
    s.heatmapGridStrokeWidth=Number.isFinite(Number(s.heatmapGridStrokeWidth))?Number(s.heatmapGridStrokeWidth):0.28;
    s.heatmapColorBarLength=Number.isFinite(Number(s.heatmapColorBarLength))?Number(s.heatmapColorBarLength):150;
    s.heatmapColorBarThickness=Number.isFinite(Number(s.heatmapColorBarThickness))?Number(s.heatmapColorBarThickness):12;
    // v0.24.5: 图二风格——列标签默认底部、相关模式默认网格、星号位置/大小、色带刻度细分
    s.heatmapColumnLabelSide=['top','bottom'].includes(s.heatmapColumnLabelSide)?s.heatmapColumnLabelSide:'bottom';
    s.heatmapShowGrid=s.heatmapShowGrid!==false;
    s.heatmapStarSize=Number.isFinite(Number(s.heatmapStarSize))?Number(s.heatmapStarSize):Math.max(7,Math.round(Number(s.heatmapValueSize)*.95*10)/10);
    // v1.9.180：星号只保留「居中 / 下方」两种位置，历史「数值旁」归一到居中。
    s.heatmapStarPosition=['below','center'].includes(s.heatmapStarPosition)?s.heatmapStarPosition:(s.heatmapStarPosition==='inside'?'center':'below');
    s.heatmapLowerCircleNumber=s.heatmapLowerCircleNumber===true;
    s.heatmapUpperNumberStar=s.heatmapUpperNumberStar===true;
    // v1.9.180：图形 / 数字 / 星号解耦——形状类型、形状范围、数字范围、星号范围独立选择。
    // 首次加载时按旧「格子画法」迁移，之后完全由新控件控制。
    if(!s.heatmapShapeRange){
      const legacy=s.heatmapCellStyle||'circle';
      s.heatmapCorrShape='circle';
      if(legacy==='lowerCircle'){
        s.heatmapShapeRange='lower';
        s.heatmapNumberRange=s.heatmapLowerCircleNumber?'full':'upper';
        s.heatmapStarRange=s.heatmapUpperNumberStar?'full':'lower';
      }else if(legacy==='mixed'){
        s.heatmapShapeRange='upper';
        s.heatmapNumberRange='lower';
        s.heatmapStarRange='full';
      }else if(legacy==='number'){
        s.heatmapShapeRange='none';
        s.heatmapNumberRange='full';
        s.heatmapStarRange='full';
      }else{
        s.heatmapShapeRange='full';
        s.heatmapNumberRange='full';
        s.heatmapStarRange='full';
      }
    }
    if(!['circle','square','pie','ring'].includes(s.heatmapCorrShape))s.heatmapCorrShape='circle';
    if(!['full','lower','upper','none'].includes(s.heatmapShapeRange))s.heatmapShapeRange='full';
    if(!['full','lower','upper','none'].includes(s.heatmapNumberRange))s.heatmapNumberRange='full';
    if(!['full','lower','upper','none'].includes(s.heatmapStarRange))s.heatmapStarRange='full';
    s.heatmapShapeBorderColor=s.heatmapShapeBorderColor||'#555555';
    s.heatmapShapeBorderWidth=Number.isFinite(Number(s.heatmapShapeBorderWidth))?clamp(Number(s.heatmapShapeBorderWidth),0,5):.6;
    s.heatmapColorBarStep=Number.isFinite(Number(s.heatmapColorBarStep))?Math.max(.05,Number(s.heatmapColorBarStep)):0.2;
    s.heatmapStarNote=s.heatmapStarNote!==false;
    s.heatmapStarNoteSize=Number.isFinite(Number(s.heatmapStarNoteSize))?Number(s.heatmapStarNoteSize):Math.max(8,Number(s.heatmapValueSize)-1);
    if(!['auto','custom'].includes(s.heatmapValueColorMode))s.heatmapValueColorMode='auto';
    s.heatmapValueColor=s.heatmapValueColor||'#222222';
    s.heatmapValueWeight=Number.isFinite(Number(s.heatmapValueWeight))?Number(s.heatmapValueWeight):400;
    if(!['auto','custom'].includes(s.heatmapStarColorMode))s.heatmapStarColorMode='auto';
    s.heatmapStarColor=s.heatmapStarColor||'#333333';
    if(s.heatmapStarWeight==null)s.heatmapStarWeight='auto';
    s.heatmapStarNoteColor=s.heatmapStarNoteColor||'#666666';
    s.heatmapStarNoteWeight=Number.isFinite(Number(s.heatmapStarNoteWeight))?Number(s.heatmapStarNoteWeight):400;
    s.heatmapColorBarTextColor=s.heatmapColorBarTextColor||'#000000';
    s.heatmapColorBarTextWeight=Number.isFinite(Number(s.heatmapColorBarTextWeight))?Number(s.heatmapColorBarTextWeight):400;
    // 气泡热图「美化」：Mantel 检验关联网络线。数据模板不变，Mantel 结果在美化面板填写。
    s.heatmapMantelEnabled=s.heatmapMantelEnabled===true;
    s.heatmapMantelTable=typeof s.heatmapMantelTable==='string'?s.heatmapMantelTable:'';
    s.heatmapMantelWidthMin=clamp(Number.isFinite(Number(s.heatmapMantelWidthMin))?Number(s.heatmapMantelWidthMin):1,.3,4);
    s.heatmapMantelWidthMax=clamp(Number.isFinite(Number(s.heatmapMantelWidthMax))?Number(s.heatmapMantelWidthMax):6,1,12);
    if(s.heatmapMantelWidthMax<s.heatmapMantelWidthMin)s.heatmapMantelWidthMax=s.heatmapMantelWidthMin;
    s.heatmapMantelOpacity=clamp(Number.isFinite(Number(s.heatmapMantelOpacity))?Number(s.heatmapMantelOpacity):.9,.1,1);
    s.heatmapMantelCurvature=clamp(Number.isFinite(Number(s.heatmapMantelCurvature))?Number(s.heatmapMantelCurvature):.25,-.8,.8);
    s.heatmapMantelNodeSize=clamp(Number.isFinite(Number(s.heatmapMantelNodeSize))?Number(s.heatmapMantelNodeSize):6,3,14);
    s.heatmapMantelLabelSize=clamp(Number.isFinite(Number(s.heatmapMantelLabelSize))?Number(s.heatmapMantelLabelSize):10,7,16);
    if(!['by-p','by-r','single'].includes(s.heatmapMantelColorMode))s.heatmapMantelColorMode='by-p';
    s.heatmapMantelColor1=s.heatmapMantelColor1||'#D7191C';
    s.heatmapMantelColor2=s.heatmapMantelColor2||'#FDAE61';
    s.heatmapMantelColor3=s.heatmapMantelColor3||'#1A9641';
    s.heatmapMantelColorNs=s.heatmapMantelColorNs||'#9AA0A6';
    s.heatmapMantelSingleColor=s.heatmapMantelSingleColor||'#444444';
    s.heatmapGroupLabelSize=Number.isFinite(Number(s.heatmapGroupLabelSize))?Number(s.heatmapGroupLabelSize):10;
    s.heatmapGroupLabelWeight=Number.isFinite(Number(s.heatmapGroupLabelWeight))?Number(s.heatmapGroupLabelWeight):600;
    if(!['series','custom'].includes(s.heatmapGroupLabelColorMode))s.heatmapGroupLabelColorMode='series';
    s.heatmapGroupLabelColor=s.heatmapGroupLabelColor||'#333333';
    s.heatmapScaleMode=['auto','p15','p20','p25','p30','manual'].includes(s.heatmapScaleMode)?s.heatmapScaleMode:'auto';
    s.heatmapScaleMin=Number.isFinite(Number(s.heatmapScaleMin))?Number(s.heatmapScaleMin):-2;
    s.heatmapScaleCenter=Number.isFinite(Number(s.heatmapScaleCenter))?Number(s.heatmapScaleCenter):0;
    s.heatmapScaleMax=Number.isFinite(Number(s.heatmapScaleMax))?Number(s.heatmapScaleMax):2;
    s.heatmapShowGroupAnnotation=s.heatmapShowGroupAnnotation!==false;
    s.heatmapShowGroupNames=s.heatmapShowGroupNames===true;
    s.heatmapAutoRowLabelFit=s.heatmapAutoRowLabelFit===true;
    s.heatmapAutoColLabelFit=s.heatmapAutoColLabelFit===true;
    s.heatmapColumnLabelAngle=Number.isFinite(Number(s.heatmapColumnLabelAngle))?Number(s.heatmapColumnLabelAngle):45;
    if(typeof s.heatmapCorrelationGroup!=='string')s.heatmapCorrelationGroup='__all__';
    // v0.10.8: cluster heatmaps use the publication-friendly defaults used by
    // common metabolomics / volatile-compound heatmaps: keep experimental
    // sample order, cluster features by default, and use a softer 5-stop scale.
    if(s.heatmapMode==='clustered'&&!s.heatmapV0108DefaultsApplied){
      s.heatmapStandardize='rowZ';
      s.heatmapCluster='rows';
      s.heatmapDistance='euclidean';
      s.heatmapLinkage='ward';
      if(s.heatmapPalette!=='custom')s.heatmapPalette='paperBlueYellowRed';
      s.heatmapRowLabelSide='right';
      s.heatmapValueMode='never';
      s.heatmapShowGroupAnnotation=true;
      s.heatmapCellGap=0;
      s.heatmapGridStroke='#F2F2EE';
      s.heatmapGridStrokeWidth=.28;
      s.heatmapDendrogramSize=82;
      s.heatmapRowDendrogramSize=112;
      s.heatmapColDendrogramSize=38;
      s.heatmapDendrogramLineWidth=.68;
      s.heatmapDendrogramColor='#333333';
      s.heatmapColorBarOrientation='vertical';
      s.heatmapColorBarLength=150;
      s.heatmapColorBarThickness=12;
      s.heatmapShowGroupNames=false;
      s.heatmapAutoRowLabelFit=false;
      s.heatmapAutoColLabelFit=false;
      s.heatmapYLabelSize=7;
      s.heatmapXLabelSize=11;
      s.heatmapColumnLabelAngle=45;
      // Generic gallery defaults put legends near the upper left. Move the
      // heatmap scale to the publication-style upper-right position once.
      s.legendX=Math.max(20,Number(s.width||980)-58);
      s.legendY=54;
      s.heatmapV0108DefaultsApplied=true;
    }
    // v1.9.144：热图「美化」——环形聚类热图默认参数。方形热图完全不受影响。
    if(!['square','circular'].includes(s.heatmapBeautyStyle))s.heatmapBeautyStyle='square';
    s.heatmapCircularInnerRatio=clamp(Number.isFinite(Number(s.heatmapCircularInnerRatio))?Number(s.heatmapCircularInnerRatio):34,5,50);
    s.heatmapCircularStartAngle=Number.isFinite(Number(s.heatmapCircularStartAngle))?Number(s.heatmapCircularStartAngle):0;
    if(typeof s.heatmapCircularShowTree!=='boolean')s.heatmapCircularShowTree=true;
    s.heatmapCircularTreeWidth=clamp(Number.isFinite(Number(s.heatmapCircularTreeWidth))?Number(s.heatmapCircularTreeWidth):56,8,90);
    s.heatmapCircularColTreeSize=clamp(Number.isFinite(Number(s.heatmapCircularColTreeSize))?Number(s.heatmapCircularColTreeSize):60,20,160);
    s.heatmapCircularRowLabelSize=Number.isFinite(Number(s.heatmapCircularRowLabelSize))?Number(s.heatmapCircularRowLabelSize):9;
    s.heatmapCircularRowLabelGap=Number.isFinite(Number(s.heatmapCircularRowLabelGap))?Number(s.heatmapCircularRowLabelGap):8;
    if(typeof s.heatmapCircularShowColLabels!=='boolean')s.heatmapCircularShowColLabels=true;
    s.heatmapCircularColLabelSize=Number.isFinite(Number(s.heatmapCircularColLabelSize))?Number(s.heatmapCircularColLabelSize):8;
    s.heatmapCircularColLabelAngle=Number.isFinite(Number(s.heatmapCircularColLabelAngle))?Number(s.heatmapCircularColLabelAngle):270;
    s.heatmapCircularColLabelSpan=clamp(Number.isFinite(Number(s.heatmapCircularColLabelSpan))?Number(s.heatmapCircularColLabelSpan):90,10,200);
    s.heatmapCircularColLabelGap=Number.isFinite(Number(s.heatmapCircularColLabelGap))?Number(s.heatmapCircularColLabelGap):0;
    // v1.9.147：旧版环形布局是首尾相连的整圆、标签压在行标签上；升级后一次性
    // 迁移为“右侧留缺口”的圆弧布局，并加大中心留空让行聚类树更清楚。
    if(!s.heatmapCircularV147){
      s.heatmapCircularV147=true;
      s.heatmapCircularInnerRatio=24;
      s.heatmapCircularColLabelAngle=-18;
      s.heatmapCircularColLabelSpan=72;
    }
    // v1.9.148：环标签改为“贴在对应环的半径上”，旧的距离偏移会破坏对齐，归零一次；
    // 已经在用环形布局的项目同步补上列聚类，避免只显示一棵聚类树。
    if(!s.heatmapCircularV148){
      s.heatmapCircularV148=true;
      s.heatmapCircularColLabelGap=0;
      if(s.heatmapBeautyStyle==='circular'&&s.heatmapCluster==='rows')s.heatmapCluster='both';
    }
    // v1.9.149：加大中心留空、放宽行树深度，并把列树改成独立的“直树”高度。
    if(!s.heatmapCircularV149){
      s.heatmapCircularV149=true;
      s.heatmapCircularInnerRatio=30;
      s.heatmapCircularTreeWidth=40;
      s.heatmapCircularColTreeSize=60;
    }
    // v1.9.150：聚类树改为按合并层级等距分层，行树默认加深以看清每一级。
    if(!s.heatmapCircularV150){s.heatmapCircularV150=true;s.heatmapCircularTreeWidth=48;}
    // v1.9.152：行树恢复“方形树弯曲”的圆弧画法，并加大中心留空/树深。
    if(!s.heatmapCircularV152){s.heatmapCircularV152=true;s.heatmapCircularInnerRatio=34;s.heatmapCircularTreeWidth=56;}
    // v1.9.158：缺口起点边固定在 12 点钟竖直方向（270°），缺口张开到 3 点钟；
    // 样品名贴着竖边逐环对齐，终点边接直角矩形列聚类树。
    if(!s.heatmapCircularV158){s.heatmapCircularV158=true;s.heatmapCircularColLabelAngle=270;s.heatmapCircularColLabelSpan=90;}
    const p=SCI_HEATMAP_PALETTES[s.heatmapPalette]||SCI_HEATMAP_PALETTES.blueWhiteRed;
    if(s.heatmapPalette!=='custom'){
      s.heatmapLowColor=p.low;s.heatmapMidColor=p.mid;s.heatmapHighColor=p.high;s.heatmapDiagonalColor=p.diagonal;
    }
    return s;
  }
  applyHeatmapPalette=function patchedSciHeatmapPalette(name){
    const p=SCI_HEATMAP_PALETTES[name];if(!p||name==='custom')return;
    const s=state.gallery.settings;s.heatmapPalette=name;s.heatmapLowColor=p.low;s.heatmapMidColor=p.mid;s.heatmapHighColor=p.high;s.heatmapDiagonalColor=p.diagonal;
  };
  heatmapPalettePreview=function patchedHeatmapPalettePreview(){
    const s=ensureHeatmapSciSettings(),p=SCI_HEATMAP_PALETTES[s.heatmapPalette];
    const stops=p?.stops||[[0,s.heatmapLowColor],[.5,s.heatmapMidColor],[1,s.heatmapHighColor]];
    const grad=stops.map(([t,c])=>`${c} ${Math.round(t*100)}%`).join(',');
    const labels=s.heatmapMode==='correlation'?['−1','0','+1']:['Low','0','High'];
    return `<div class="heatmap-palette-preview" style="display:grid;grid-template-columns:1fr;gap:4px"><div style="height:24px;border:1px solid #d7dde0;border-radius:3px;background:linear-gradient(90deg,${grad})"></div><div style="display:flex;justify-content:space-between;font-size:11px"><span>${labels[0]}</span><span>${labels[1]}</span><span>${labels[2]}</span></div></div>`;
  };
  function heatmapCorrelationGroupOptions(){
    const rows=state.gallery.rows||[],groups=[...new Set(rows.map(r=>String(r.Group||'').trim()).filter(Boolean))];
    const opts=[['__all__','全部样本']];groups.forEach(g=>opts.push([g,g]));return opts;
  }
  gallerySpecificPropertyHtml=function patchedHeatmapPropertyHtml(type,id){
    if(type==='heatmap'){
      const s=ensureHeatmapSciSettings();
      // v1.9.179：气泡热图（相关矩阵）的「美化」改为 Mantel 检验关联网络线；聚类热图保留方形/环形美化。
      if(id==='heatmap-beauty'&&s.heatmapMode==='correlation'){
        const mantelTable=String(s.heatmapMantelTable||'');
        return gallerySection('Mantel 检验关联网络线',[
          gCheck('heatmapMantelEnabled','显示 Mantel 检验关联网络线'),
          `<div class="field"><label><span>Mantel 检验结果（每行：来源, 目标变量, r, p）</span></label><textarea data-mantel-table rows="5" spellcheck="false" placeholder="每行一条：来源, 目标变量, Mantel r, p 值&#10;例：微生物群落, X_A, 0.62, 0.001&#10;    微生物群落, RDS, -0.48, 0.012" style="width:100%;min-height:104px;font-family:Consolas,Menlo,monospace;font-size:12px;line-height:1.5;padding:8px;border:1px solid #c8d2ce;border-radius:6px;box-sizing:border-box;resize:vertical">${esc(mantelTable)}</textarea><div class="hint">来源节点会显示在热图右侧，目标变量必须与热图行/列名一致；支持逗号、制表符或分号分隔（变量名含空格时请用逗号/制表符）。数据模板不改，Mantel 结果直接填在这里。</div></div>`,
          gRange('heatmapMantelWidthMin','最细线宽（|r| = 0）',.3,4,.1),
          gRange('heatmapMantelWidthMax','最粗线宽（|r| = 1）',1,12,.5),
          gRange('heatmapMantelOpacity','连线不透明度',.1,1,.05),
          gRange('heatmapMantelCurvature','连线弯曲度（负值反向）',-.8,.8,.05),
          gRange('heatmapMantelNodeSize','来源节点大小',3,14,.5),
          gRange('heatmapMantelLabelSize','来源标签字号',7,16,.5),
          gSelect('heatmapMantelColorMode','连线颜色',[['by-p','按 p 值显著性分级'],['by-r','按 Mantel r 蓝–红渐变'],['single','统一颜色']]),
          ...(s.heatmapMantelColorMode==='single'?[gColor('heatmapMantelSingleColor','统一颜色')]:[
            gColor('heatmapMantelColor1','p < 0.001 颜色'),
            gColor('heatmapMantelColor2','p < 0.01 颜色'),
            gColor('heatmapMantelColor3','p < 0.05 颜色'),
            gColor('heatmapMantelColorNs','p ≥ 0.05 颜色')
          ])
        ])+`<div class="hint">线宽按 |Mantel r| 从最细到最粗线性映射；曲线从右侧来源节点连到对应热图变量行。关闭开关或留空表格时热图保持原样。</div>`;
      }
      // v1.9.144：聚类热图美化——方形 / 环形布局切换（方形渲染完全不变）
      if(id==='heatmap-beauty'){
        return gallerySection('美化样式',[
          gSelect('heatmapBeautyStyle','热图样式',[['square','方形（默认）'],['circular','环形（行 = 角度扇区，列 = 同心圆环）']])
        ])+gallerySection('环形布局',[
          gRange('heatmapCircularInnerRatio','中心留空（%）',5,50,1),
          gRange('heatmapCircularStartAngle','起始旋转角度',0,360,5),
          gCheck('heatmapCircularShowTree','显示环形聚类树'),
          gRange('heatmapCircularTreeWidth','行聚类树深度',8,90,1),
          gRange('heatmapCircularColTreeSize','列聚类树高度',20,160,1)
        ])+gallerySection('外圈行标签',[
          gRange('heatmapCircularRowLabelSize','字号',5,18,.5),
          gRange('heatmapCircularRowLabelGap','与圆环的距离',0,40,1)
        ])+gallerySection('缺口与环标签（列）',[
          gCheck('heatmapCircularShowColLabels','在缺口内显示每个环的名称'),
          gRange('heatmapCircularColLabelSize','字号',5,16,.5),
          gRange('heatmapCircularColLabelAngle','缺口起点角度（270=12点）',0,360,5),
          gRange('heatmapCircularColLabelSpan','缺口大小（开角）',10,200,1)
        ])+`<div class="hint">环形布局是把方形聚类热图弯成圆弧：行（Feature）沿圆周排成扇区，列（Sample）变成由内到外的同心环，右侧留出缺口扇面。中心行树用直线分叉（每根分支都是直线，不用圆弧、也不会横穿中心的单根长线）；缺口里的列树用直角折线生长、叶片对应各环半径；列标签按环半径沿切向竖排，与列树分开。两棵树的层高按合并层级等距分布，每一级都看得清。「行聚类树深度 / 列聚类树高度」分别控制两棵树的大小。切换到环形时会把「仅行聚类」自动补成「行 + 列聚类」。</div>`;
      }
      // v1.9.106：热图属性面板按图层 id 拆成 5 个独立面板
      if(id==='heatmap-algorithm'){
        const statControls=s.heatmapMode==='correlation'
          ? gallerySection('相关矩阵',[
              gSelect('correlationMethod','相关方法',[['pearson','Pearson'],['spearman','Spearman']]),
              gSelect('heatmapCorrelationGroup','样本范围',heatmapCorrelationGroupOptions()),
              gSelect('heatmapTriangle','矩阵显示',[['full','完整矩阵'],['lower','仅下三角'],['upper','仅上三角']])
            ])+gallerySection('图形样式（Corrplot）',[
              ...(s.heatmapMode==='correlation'?[
                gSelect('heatmapCorrShape','图形形状',[['circle','圆形'],['square','方块'],['pie','饼状'],['ring','圆环']]),
                gSelect('heatmapShapeRange','图形范围',[['full','全部格子'],['lower','仅下三角'],['upper','仅上三角'],['none','不显示图形（纯数字）']])
              ]:[
                gSelect('heatmapCellStyle','格子画法',[['square','方形色块'],['circle','圆形'],['mixed','上三角圆形 + 下三角数字'],['number','纯数字']])
              ]),
              ...(s.heatmapMode==='correlation'?[
                gColor('heatmapShapeBorderColor','图形边框颜色'),
                gRange('heatmapShapeBorderWidth','图形边框粗细',0,4,.1),
                gSelect('heatmapNumberRange','数字范围',[['full','全部格子'],['lower','仅下三角'],['upper','仅上三角'],['none','不显示数字']]),
                gSelect('heatmapStarRange','星号范围',[['full','全部格子'],['lower','仅下三角'],['upper','仅上三角'],['none','不显示星号']])
              ]:[]),
              gCheck('heatmapShowStars','显示显著性星号（* ≤0.05 ** ≤0.01 *** ≤0.001）'),
              gSelect('heatmapStarPosition','星号位置',[['center','居中'],['below','下方']]),
              gRange('heatmapStarSize','星号大小',6,20,.5),
              gSelect('heatmapStarWeight','星号字重',[['auto','自动（下方 600 / 其他 400）'],[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
              gSelect('heatmapStarColorMode','星号颜色',[['auto','自动（跟随图形或深灰）'],['custom','统一自定义']]),
              ...(s.heatmapStarColorMode==='custom'?[gColor('heatmapStarColor','自定义星号颜色')]:[])
            ])
          : gallerySection('数据标准化',[
              gSelect('heatmapStandardize','标准化',[['rowZ','Row Z-score（推荐）'],['none','不标准化'],['columnZ','Column Z-score'],['rowMinMax','Row 0–1']])
            ]);
        const clusterControls=s.heatmapMode==='correlation'
          ? gallerySection('聚类排序',[
              gSelect('heatmapCluster','排序方式',[['none','不聚类（按输入顺序）'],['rows','仅行聚类'],['cols','仅列聚类'],['both','行 + 列聚类']])
            ])
          : gallerySection('层次聚类',[
              gSelect('heatmapCluster','聚类对象',[['none','不聚类'],['rows','仅行 / Feature 聚类（推荐）'],['cols','仅列 / Sample 聚类'],['both','行 + 列聚类']]),
              gSelect('heatmapDistance','距离',[['euclidean','Euclidean（聚类热图推荐）'],['correlation','Correlation distance'],['manhattan','Manhattan']]),
              gSelect('heatmapLinkage','Linkage',[['ward','Ward（推荐；使用 Euclidean）'],['average','Average'],['complete','Complete'],['single','Single']]),
              gCheck('heatmapShowDendrogram','显示聚类树'),
              gRange('heatmapRowDendrogramSize','行聚类树宽度',45,300,2),
              gRange('heatmapColDendrogramSize','列聚类树高度',20,100,2),
              gRange('heatmapDendrogramLineWidth','树线粗细',.35,2,.05),
              gColor('heatmapDendrogramColor','树线颜色')
            ]);
        const note=`<div class="method-badge"><b>推荐：</b>${s.heatmapMode==='clustered'?'Feature × Sample 数据默认使用 Row Z-score、仅 Feature 聚类、Euclidean + Ward，并保留原始样本顺序；这更接近常见代谢组/挥发性化合物论文热图。':'相关系数固定以 0 为中点；对称矩阵如需聚类，行列使用同一叶序。'} 树状图由真实聚类 merge 结果生成并与单元格中心对齐；行树和列树尺寸独立控制。大矩阵建议使用细灰黑树线、隐藏注释条组名，并按需要调节色彩饱和范围。</div>`;
        return statControls+clusterControls+note;
      }
      if(id==='heatmap-colors'){
        const paletteControls=gallerySection('SCI 色阶',[
          gSelect('heatmapPalette','色阶方案',Object.entries(SCI_HEATMAP_PALETTES).map(([k,v])=>[k,v.name])),
          heatmapPalettePreview(),
          gHeatColor('heatmapLowColor','低值颜色'),gHeatColor('heatmapMidColor','中间颜色'),gHeatColor('heatmapHighColor','高值颜色')
        ]);
        const scaleControls=s.heatmapMode==='clustered'?gallerySection('色阶范围',[
          gSelect('heatmapScaleMode','色彩饱和范围',[['auto','自动'],['p15','±1.5（高对比）'],['p20','±2.0（常用）'],['p25','±2.5（更柔和）'],['p30','±3.0（低饱和）'],['manual','手动']]),
          gNumber('heatmapScaleMin','最小值',-20,20,.1),gNumber('heatmapScaleCenter','中心值',-20,20,.1),gNumber('heatmapScaleMax','最大值',-20,20,.1)
        ]):'';
        return paletteControls+scaleControls;
      }
      if(id==='heatmap-cells'){
        return gallerySection('格内数值',[
          gSelect('heatmapValueMode','显示方式',[['auto','自动：小矩阵显示'],['always','始终显示'],['never','隐藏']]),
          gRange('heatmapValueSize','格内数字字号',6,24,1),
          gSelect('heatmapValueWeight','格内数字字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
          gSelect('heatmapValueColorMode','数字颜色',[['auto','自动对比 / 跟随色阶'],['custom','统一自定义']]),
          ...(s.heatmapValueColorMode==='custom'?[gColor('heatmapValueColor','自定义数字颜色')]:[])
        ])+gallerySection('格子与边线',[
          gCheck('heatmapShowGrid','显示单元格网格'),
          gRange('heatmapCellGap','格子间距',0,2,.1),
          gColor('heatmapGridStroke','格子边线颜色'),
          gRange('heatmapGridStrokeWidth','格子边线粗细',0,1.5,.05)
        ]);
      }
      if(id==='heatmap-labels'){
        return gallerySection('列标签（顶部/底部）',[
          gCheck('heatmapAutoColLabelFit','列标签自动缩小'),
          gRange('heatmapXLabelSize','列标签字号',6,26,.5),
          gSelect('heatmapColumnLabelAngle','列标签角度',[[0,'0°'],[30,'30°'],[45,'45°（推荐）'],[60,'60°'],[90,'90°']]),
          gSelect('heatmapColumnLabelSide','列标签位置',[['bottom','底部（论文常用）'],['top','顶部']])
        ])+gallerySection('行标签（左/右）',[
          gCheck('heatmapAutoRowLabelFit','行标签自动缩小'),
          gRange('heatmapYLabelSize','行标签字号',5,22,.5),
          gSelect('heatmapRowLabelSide','行标签位置',[['right','右侧（组学常用）'],['left','左侧']])
        ])+gallerySection('注释条（聚类热图）',[
          ...(s.heatmapMode==='clustered'?[
            gCheck('heatmapShowGroupAnnotation','显示样本分组注释条'),
            gCheck('heatmapShowGroupNames','在注释条上显示组名'),
            ...(s.heatmapMode==='clustered'&&s.heatmapShowGroupNames?[gRange('heatmapGroupLabelSize','组名字号上限',6,20,1),gSelect('heatmapGroupLabelWeight','组名字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gSelect('heatmapGroupLabelColorMode','组名颜色',[['series','跟随分组颜色'],['custom','统一自定义']]),...(s.heatmapGroupLabelColorMode==='custom'?[gColor('heatmapGroupLabelColor','自定义组名颜色')]:[])]:[])
          ]:[gCheck('heatmapStarNote','显示底部星号说明（Corrplot 专用）',s.heatmapMode==='correlation')])
        ]);
      }
    }
    return previousSpecificPropertyHtml(type,id);
  };
  galleryBasePropertyHtml=function patchedHeatmapLegendProperties(id){
    if(id==='legend'&&state.gallery.type==='heatmap'){
      ensureHeatmapSciSettings();
      return gallerySection('色带图例',[
        gCheck('heatmapColorBar','显示色带'),
        gNumber('legendX','水平位置',0,1800,1),gNumber('legendY','垂直位置',0,1200,1),
        gRange('legendFontSize','数字字号',7,30,1),
        gSelect('heatmapColorBarTextWeight','数字字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
        gColor('heatmapColorBarTextColor','数字颜色'),
        gOrientationButtons('heatmapColorBarOrientation','排列方向'),
        gRange('heatmapColorBarLength','色带长度',70,600,5),
        gRange('heatmapColorBarThickness','色带厚度',7,30,1),
        gSelect('heatmapColorBarStep','刻度间隔',[[.1,'0.1'],[.2,'0.2'],[.25,'0.25'],[.5,'0.5'],[1,'1']]),
      ])+galleryDragHint('色带图例');
    }
    return previousBasePropertyHtml(id);
  };
  galleryMethodNoteText=function patchedHeatmapMethodNoteText(){
    const s=ensureHeatmapSciSettings();
    if(state.gallery.type==='heatmap'){
      const ring=s.heatmapBeautyStyle==='circular'?'；环形布局：行 = 扇区、列 = 同心环':'';
      if(s.heatmapMode==='clustered')return `聚类热图：${s.heatmapStandardize==='rowZ'?'Row Z-score':s.heatmapStandardize==='columnZ'?'Column Z-score':s.heatmapStandardize==='rowMinMax'?'Row 0–1':'原始值'}；${s.heatmapLinkage==='ward'?'Euclidean / Ward':`${s.heatmapDistance} / ${s.heatmapLinkage}`}；${s.heatmapCluster==='rows'?'Feature 聚类，Sample 保持输入顺序':s.heatmapCluster==='both'?'Feature + Sample 聚类':s.heatmapCluster==='cols'?'Sample 聚类':'不聚类'}${ring}`;
      const g=s.heatmapCorrelationGroup&&s.heatmapCorrelationGroup!=='__all__'?`；样本组 ${s.heatmapCorrelationGroup}`:'；全部样本';
      return `相关矩阵：${correlationMethodLabel(s.correlationMethod)}${g}；${s.heatmapCluster==='none'?'原始顺序':`${s.heatmapLinkage} linkage 聚类`}${ring}`;
    }
    return previousMethodNoteText();
  };
  function hMean(a){const v=a.filter(Number.isFinite);return v.length?v.reduce((x,y)=>x+y,0)/v.length:0}
  function hSd(a){const v=a.filter(Number.isFinite),m=hMean(v);return v.length>1?Math.sqrt(v.reduce((s,x)=>s+(x-m)*(x-m),0)/(v.length-1)):0}
  function hPearson(a,b){
    const pairs=[];for(let i=0;i<Math.min(a.length,b.length);i++)if(Number.isFinite(a[i])&&Number.isFinite(b[i]))pairs.push([a[i],b[i]]);
    if(pairs.length<2)return 0;const x=pairs.map(p=>p[0]),y=pairs.map(p=>p[1]),mx=hMean(x),my=hMean(y),sx=Math.sqrt(x.reduce((s,v)=>s+(v-mx)**2,0)),sy=Math.sqrt(y.reduce((s,v)=>s+(v-my)**2,0));if(!(sx>0&&sy>0))return 0;return x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/(sx*sy);
  }
  function hRanks(values){
    const out=Array(values.length).fill(NaN),pairs=values.map((v,i)=>[v,i]).filter(x=>Number.isFinite(x[0])).sort((a,b)=>a[0]-b[0]);
    let i=0;while(i<pairs.length){let j=i+1;while(j<pairs.length&&pairs[j][0]===pairs[i][0])j++;const rank=(i+j-1)/2+1;for(let k=i;k<j;k++)out[pairs[k][1]]=rank;i=j}return out;
  }
  function hSpearman(a,b){
    const pairs=[];for(let i=0;i<Math.min(a.length,b.length);i++)if(Number.isFinite(a[i])&&Number.isFinite(b[i]))pairs.push([a[i],b[i]]);
    if(pairs.length<2)return 0;return hPearson(hRanks(pairs.map(p=>p[0])),hRanks(pairs.map(p=>p[1])));
  }
  function hDistance(a,b,metric){
    const pairs=[];for(let i=0;i<Math.min(a.length,b.length);i++)if(Number.isFinite(a[i])&&Number.isFinite(b[i]))pairs.push([a[i],b[i]]);
    if(!pairs.length)return 1;
    if(metric==='correlation')return Math.max(0,1-hPearson(pairs.map(p=>p[0]),pairs.map(p=>p[1])));
    if(metric==='manhattan')return pairs.reduce((s,p)=>s+Math.abs(p[0]-p[1]),0)/pairs.length;
    return Math.sqrt(pairs.reduce((s,p)=>s+(p[0]-p[1])**2,0)/pairs.length);
  }
  function centroidOf(vectors,leaves){
    const dims=Math.max(0,...leaves.map(i=>vectors[i]?.length||0)),out=[];
    for(let d=0;d<dims;d++){const vals=leaves.map(i=>Number(vectors[i]?.[d])).filter(Number.isFinite);out.push(vals.length?hMean(vals):NaN)}
    return out;
  }
  function wardDistance(A,B,vectors){
    const ca=A.centroid||centroidOf(vectors,A.leaves),cb=B.centroid||centroidOf(vectors,B.leaves),pairs=[];
    for(let i=0;i<Math.min(ca.length,cb.length);i++)if(Number.isFinite(ca[i])&&Number.isFinite(cb[i]))pairs.push([ca[i],cb[i]]);
    if(!pairs.length)return 1;
    const sq=pairs.reduce((s,p)=>s+(p[0]-p[1])**2,0);
    return Math.sqrt((A.leaves.length*B.leaves.length)/(A.leaves.length+B.leaves.length)*sq);
  }
  function hierarchicalCluster(labels,vectors,metric='correlation',linkage='average'){
    if(labels.length<2)return{order:[...labels],tree:null,maxHeight:1};
    const effectiveMetric=linkage==='ward'?'euclidean':metric;
    const baseDist=Array.from({length:labels.length},()=>Array(labels.length).fill(0));
    for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++)baseDist[i][j]=baseDist[j][i]=hDistance(vectors[i],vectors[j],effectiveMetric);
    let clusters=labels.map((label,i)=>({leaves:[i],centroid:centroidOf(vectors,[i]),tree:{leaf:true,label,index:i,height:0}}));
    const between=(A,B)=>{
      if(linkage==='ward')return wardDistance(A,B,vectors);
      const ds=[];A.leaves.forEach(i=>B.leaves.forEach(j=>ds.push(baseDist[i][j])));if(!ds.length)return 0;
      if(linkage==='complete')return Math.max(...ds);if(linkage==='single')return Math.min(...ds);return ds.reduce((a,b)=>a+b,0)/ds.length;
    };
    let maxHeight=0;
    while(clusters.length>1){
      let bi=0,bj=1,bd=Infinity;
      for(let i=0;i<clusters.length;i++)for(let j=i+1;j<clusters.length;j++){const d=between(clusters[i],clusters[j]);if(d<bd){bd=d;bi=i;bj=j}}
      const A=clusters[bi],B=clusters[bj],leaves=[...A.leaves,...B.leaves],height=Math.max(bd,A.tree.height||0,B.tree.height||0);
      const merged={leaves,centroid:centroidOf(vectors,leaves),tree:{leaf:false,left:A.tree,right:B.tree,height}};
      maxHeight=Math.max(maxHeight,height);clusters=clusters.filter((_,i)=>i!==bi&&i!==bj);clusters.push(merged);
    }
    const order=[];(function walk(n){if(!n)return;if(n.leaf){order.push(labels[n.index]);return}walk(n.left);walk(n.right)})(clusters[0].tree);
    return{order,tree:clusters[0].tree,maxHeight:maxHeight||1};
  }
  // Draw every merge as one continuous U-shaped SVG path.  The previous
  // renderer emitted three independent <line> elements per merge; at dense
  // scales anti-aliasing and sub-pixel rounding made branches appear broken.
  function dendrogramSvg(tree,order,positions,base,extent,orientation,color,width){
    if(!tree||!order.length)return'';
    // 行名可能重复（同名特征/样品），按出现顺序分配行位置，避免叶子被指到错误的行
    // 而出现悬空的半截枝。
    const buckets=new Map();
    order.forEach((x,i)=>{const k=String(x);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(i)});
    const takePos=label=>{const b=buckets.get(String(label));const i=(b&&b.length)?b.shift():0;return positions[i]??positions[0]??0};
    // 合并高度按名次排序，并强制相邻层级至少隔开 stepPx 像素：既不合并层级
    // （不会出现只剩半截的枝），也不让多级竖线挤成一条粗线；最底层紧贴数据。
    const stepPx=4.5,span=Math.max(1,Math.abs(Number(extent)||1));
    const heights=[];
    (function collectHeights(n){if(!n||n.leaf)return;heights.push(Number(n.height)||0);collectHeights(n.left);collectHeights(n.right)})(tree);
    const uniqHeights=[...new Set(heights.map(h=>Number(h.toFixed(9))))].sort((a,b)=>a-b);
    const minD=Math.min(.35,stepPx/span),nH=uniqHeights.length;
    const normMap=new Map();let prev=-Infinity;
    uniqHeights.forEach((h,k)=>{
      const raw=nH>1?k/(nH-1):1;
      const v=k===0?0:Math.max(raw,prev+minD);
      normMap.set(h,v);prev=v;
    });
    if(prev>1)normMap.forEach((v,h)=>normMap.set(h,v/prev));
    // 归一化后再留出 3px 内边距：距离为 0 的合并（完全相同的数据行）原本会贴在
    // 矩阵边缘，横枝长度为 0，看起来像一截断掉的枝条。
    const minIn=Math.min(.45,3/span);
    let vmin=Infinity,vmax=-Infinity;normMap.forEach(v=>{vmin=Math.min(vmin,v);vmax=Math.max(vmax,v)});
    if(vmax>vmin&&Number.isFinite(vmin))normMap.forEach((v,h)=>normMap.set(h,minIn+(1-minIn)*(v-vmin)/(vmax-vmin)));
    else normMap.forEach((v,h)=>normMap.set(h,1));
    const levelNorm=h=>normMap.get(Number((Number(h)||0).toFixed(9)))??0;
    let out=`<g data-ssp-tree="1" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="butt" stroke-linejoin="miter" vector-effect="non-scaling-stroke" shape-rendering="geometricPrecision">`;
    function walk(node){
      if(node.leaf){return{pos:takePos(node.label),level:base};}
      const L=walk(node.left),R=walk(node.right),d=clamp(levelNorm(node.height),0,1),level=base-d*extent;
      if(orientation==='top')out+=`<path d="M ${L.pos} ${L.level} V ${level} H ${R.pos} V ${R.level}"/>`;
      else out+=`<path d="M ${L.level} ${L.pos} H ${level} V ${R.pos} H ${R.level}"/>`;
      return{pos:(L.pos+R.pos)/2,level};
    }
    walk(tree);return out+'</g>';
  }
  function transformMatrix(matrix,mode){
    const out=matrix.map(r=>r.slice());if(mode==='none')return out;
    if(mode==='rowZ'||mode==='rowMinMax')return out.map(row=>{const vals=row.filter(Number.isFinite);if(!vals.length)return row.map(()=>0);if(mode==='rowMinMax'){const mn=Math.min(...vals),mx=Math.max(...vals);return row.map(v=>Number.isFinite(v)?(v-mn)/(mx-mn||1):NaN)}const m=hMean(vals),sd=hSd(vals)||1;return row.map(v=>Number.isFinite(v)?(v-m)/sd:NaN)});
    if(mode==='columnZ'){
      const cols=Math.max(0,...out.map(r=>r.length));for(let j=0;j<cols;j++){const vals=out.map(r=>r[j]).filter(Number.isFinite),m=hMean(vals),sd=hSd(vals)||1;out.forEach(r=>{if(Number.isFinite(r[j]))r[j]=(r[j]-m)/sd})}return out;
    }
    return out;
  }
  function quantileAbs(values,p=.98){const a=values.filter(Number.isFinite).map(Math.abs).sort((x,y)=>x-y);if(!a.length)return 1;const i=Math.min(a.length-1,Math.floor((a.length-1)*p));return a[i]||1}
  /* ===== v0.24.0 Corrplot：相关性显著性 =====
   * p 值：t = r*sqrt((n-2)/(1-r^2))，df=n-2，双尾；t 分布 CDF 用不完全
   * beta 函数（连分式）精确计算。
   */
  function hmGammaLn(x){
    const cof=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,.1208650973866179e-2,-.5395239384953e-5];
    let y=x,t=x+5.5;let s=0.9999999999998099;
    for(let i=0;i<6;i++)s+=cof[i]/++y;
    return Math.log(2.5066282746310005*s/x)-t+Math.log(t)*(x+.5);
  }
  function hmBetaCF(a,b,x){
    const MAXIT=200,EPS=3e-12,FPMIN=1e-300,qab=a+b,qap=a+1,qam=a-1;
    let c=1,d=1-qab*x/qap;d=Math.abs(d)<FPMIN?FPMIN:d;d=1/d;let h=d;
    for(let m=1;m<=MAXIT;m++){
      const m2=2*m,aa1=m*(b-m)*x/((qam+m2)*(a+m2));
      d=1+aa1*d;d=Math.abs(d)<FPMIN?FPMIN:d;c=1+aa1/c;c=Math.abs(c)<FPMIN?FPMIN:c;d=1/d;h*=d*c;
      const aa2=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));
      d=1+aa2*d;d=Math.abs(d)<FPMIN?FPMIN:d;c=1+aa2/c;c=Math.abs(c)<FPMIN?FPMIN:c;d=1/d;const del=d*c;h*=del;
      if(Math.abs(del-1)<EPS)break;
    }
    return h;
  }
  function hmRbeta(x,a,b){
    if(x<=0)return 0;if(x>=1)return 1;
    const lb=hmGammaLn(a)+hmGammaLn(b)-hmGammaLn(a+b),bt=Math.exp(a*Math.log(x)+b*Math.log(1-x)-lb);
    return x<(a+1)/(a+b+2)?bt*hmBetaCF(a,b,x)/a:1-bt*hmBetaCF(b,a,1-x)/b;
  }
  function hmTCdf(t,df){
    if(!Number.isFinite(t))return NaN;
    const x=df/(df+t*t);
    return t>0?1-0.5*hmRbeta(x,df/2,.5):0.5*hmRbeta(x,df/2,.5);
  }
  function correlationPValue(r,n){
    if(!Number.isFinite(r))return NaN;
    if(Math.abs(r)>=1)return 0;
    const df=n-2;
    if(df<=0)return NaN;
    const t=Math.abs(r)*Math.sqrt(df/(1-r*r));
    return 2*(1-hmTCdf(t,df));
  }
  function hmCorrStars(p){return p<=.001?'***':p<=.01?'**':p<=.05?'*':''}
  // 解析美化面板里填写的 Mantel 检验结果：每行「来源, 目标变量, r, p」。
  function hmMantelEdges(s,rowLabels){
    const idx=new Map((rowLabels||[]).map((r,i)=>[String(r).trim().toLowerCase(),i]));
    const edges=[];
    String(s.heatmapMantelTable||'').split(/\r?\n/).forEach(line=>{
      const t=line.trim();if(!t||t.startsWith('#'))return;
      const parts=(/[,\t;，]/.test(t)?t.split(/[,\t;，]+/):t.split(/\s+/)).map(x=>x.trim()).filter(Boolean);
      if(parts.length<4)return;
      const ri=idx.get(parts[1].toLowerCase());if(ri==null)return;
      const r=Number(parts[2]),p=Number(parts[3]);if(!Number.isFinite(r))return;
      edges.push({source:parts[0],targetIdx:ri,r,p:Number.isFinite(p)?clamp(p,0,1):1});
    });
    return edges;
  }
  function heatmapModel(){
    const s=ensureHeatmapSciSettings(),a=state.gallery.analysis;
    if(s.heatmapMode==='correlation'){
      const labels=a?.vars?.slice?.()||[],allRows=state.gallery.rows||[];
      const selected=s.heatmapCorrelationGroup&&s.heatmapCorrelationGroup!=='__all__'?allRows.filter(r=>String(r.Group||'').trim()===s.heatmapCorrelationGroup):allRows;
      const n=selected.length||allRows.length;
      const corrFn=s.correlationMethod==='spearman'?hSpearman:hPearson;
      const corrValue=(r,c)=>{if(selected.length){const x=selected.map(row=>Number(row[r])),y=selected.map(row=>Number(row[c]));return r===c?1:corrFn(x,y)}return Number(a.corr?.[r]?.[c])};
      const pValue=(r,c)=>{const rv=r===c?1:corrValue(r,c);if(!Number.isFinite(rv))return NaN;if(Math.abs(rv)>=1)return 0;return n>2?correlationPValue(rv,n):NaN};
      let matrix=labels.map(r=>labels.map(c=>corrValue(r,c))),pMatrix=labels.map(r=>labels.map(c=>pValue(r,c))),rowLabels=labels.slice(),colLabels=labels.slice(),rowTree=null,colTree=null;
      if(s.heatmapCluster!=='none'){
        const cl=hierarchicalCluster(labels,matrix.map(r=>r.slice()),s.heatmapDistance,s.heatmapLinkage);
        if(s.heatmapCluster==='rows'||s.heatmapCluster==='both'){rowLabels=cl.order.slice();rowTree=cl.tree}
        if(s.heatmapCluster==='cols'||s.heatmapCluster==='both'){colLabels=cl.order.slice();colTree=cl.tree}
        if(s.heatmapCluster==='both'){rowLabels=cl.order.slice();colLabels=cl.order.slice();rowTree=cl.tree;colTree=cl.tree}
        matrix=rowLabels.map(r=>colLabels.map(c=>corrValue(r,c)));
        pMatrix=rowLabels.map(r=>colLabels.map(c=>pValue(r,c)));
      }
      return{rowLabels,colLabels,matrix,pMatrix,rowTree,colTree,min:-1,center:0,max:1,correlation:true};
    }
    const source=state.gallery.rows||[],vars=a?.vars?.slice?.()||[],sampleLabels=source.map((r,i)=>String(r.SampleID||`S${i+1}`));
    let colGroups=source.map(r=>String(r.Group||'All')),matrix=vars.map(v=>source.map(r=>Number(r[v])));matrix=transformMatrix(matrix,s.heatmapStandardize);
    let rowLabels=vars.slice(),colLabels=sampleLabels.slice(),rowTree=null,colTree=null;
    if(s.heatmapCluster==='rows'||s.heatmapCluster==='both'){
      const cl=hierarchicalCluster(rowLabels,matrix,s.heatmapDistance,s.heatmapLinkage);rowTree=cl.tree;const idx=new Map(rowLabels.map((x,i)=>[x,i]));matrix=cl.order.map(x=>matrix[idx.get(x)]);rowLabels=cl.order;
    }
    if(s.heatmapCluster==='cols'||s.heatmapCluster==='both'){
      const vectors=colLabels.map((_,j)=>matrix.map(r=>r[j])),cl=hierarchicalCluster(colLabels,vectors,s.heatmapDistance,s.heatmapLinkage),idx=new Map(colLabels.map((x,i)=>[x,i]));
      matrix=matrix.map(r=>cl.order.map(x=>r[idx.get(x)]));colGroups=cl.order.map(x=>colGroups[idx.get(x)]);colLabels=cl.order;colTree=cl.tree;
    }
    const vals=matrix.flat().filter(Number.isFinite);let min,max,center=0;
    if(s.heatmapScaleMode==='manual'){min=Number(s.heatmapScaleMin);center=Number(s.heatmapScaleCenter);max=Number(s.heatmapScaleMax)}
    else if(['p15','p20','p25','p30'].includes(s.heatmapScaleMode)){const lim=({p15:1.5,p20:2,p25:2.5,p30:3})[s.heatmapScaleMode];min=-lim;max=lim;center=0}
    else if(s.heatmapStandardize==='rowMinMax'){min=0;center=.5;max=1}
    else if(['rowZ','columnZ'].includes(s.heatmapStandardize)){const q=quantileAbs(vals,.985),lim=Math.min(3.5,Math.max(2,Math.ceil(q*2)/2));min=-lim;max=lim;center=0}
    else{min=Math.min(...vals,0);max=Math.max(...vals,1);center=min<0&&max>0?0:(min+max)/2}
    if(!(max>min)){max=min+1;center=(min+max)/2}
    return{rowLabels,colLabels,colGroups,matrix,rowTree,colTree,min,center,max,correlation:false};
  }
  function colorFromStops(t,stops){
    const x=clamp(t,0,1);if(!stops?.length)return'#eeeeee';
    for(let i=1;i<stops.length;i++)if(x<=stops[i][0]){const [t0,c0]=stops[i-1],[t1,c1]=stops[i],u=(x-t0)/(t1-t0||1);return blendHex(c0,c1,clamp(u,0,1))}
    return stops[stops.length-1][1];
  }
  function heatColorScaled(v,min,center,max){
    const s=ensureHeatmapSciSettings();if(!Number.isFinite(v))return'#eeeeee';
    const palette=SCI_HEATMAP_PALETTES[s.heatmapPalette];
    if(s.heatmapPalette!=='custom'&&palette?.stops){const t=v<=center?.5*(v-min)/(center-min||1):.5+.5*(v-center)/(max-center||1);return colorFromStops(t,palette.stops)}
    if(v<=center){const t=(v-min)/(center-min||1);return blendHex(s.heatmapLowColor,s.heatmapMidColor,clamp(t,0,1))}
    const t=(v-center)/(max-center||1);return blendHex(s.heatmapMidColor,s.heatmapHighColor,clamp(t,0,1));
  }
  heatColor=function patchedHeatColor(v,diagonal=false){const s=ensureHeatmapSciSettings();if(diagonal&&s.heatmapMode==='correlation')return s.heatmapDiagonalColor||s.heatmapHighColor;const m=heatmapModel();return heatColorScaled(v,m.min,m.center,m.max)};
  heatmapColorBar=function patchedHeatmapColorBar(W,H,model=null){
    const s=ensureHeatmapSciSettings();if(!s.heatmapColorBar)return'';const m=model||heatmapModel(),x=s.legendX??W-58,y=s.legendY??54,horizontal=s.heatmapColorBarOrientation!=='vertical',steps=120,len=s.heatmapColorBarLength,th=s.heatmapColorBarThickness,fs=Math.max(8,Number(s.legendFontSize)-1),step=Math.max(.05,Number(s.heatmapColorBarStep)||.2);
    // 刻度太多时自动放大步长，保证色阶数字不重叠（文字必须清晰可读）。
    const tickCap=Math.max(2,Math.floor(horizontal?len/(fs*3.4):len/(fs+3)));
    const tickCount=Math.floor((m.max-m.min)/step)+1;
    const rawStep=(m.max-m.min)/Math.max(1,tickCap-1),mag=Math.pow(10,Math.floor(Math.log10(Math.abs(rawStep)||1))),unit=rawStep/mag;
    const tickStep=tickCount>tickCap?(unit<=1?1:unit<=2?2:unit<=2.5?2.5:unit<=5?5:10)*mag:step;
    let out=`<g data-gobject="legend" data-gdrag="legend" class="chart-object draggable" transform="translate(${x} ${y})">`;
    if(horizontal){
      for(let i=0;i<steps;i++){const t=i/(steps-1),v=m.min+(m.max-m.min)*t;out+=`<rect x="${i*len/steps}" y="0" width="${len/steps+.5}" height="${th}" fill="${heatColorScaled(v,m.min,m.center,m.max)}"/>`}
      let ticks='';for(let v=m.min;v<=m.max+1e-9;v+=tickStep){const t=clamp((v-m.min)/(m.max-m.min||1),0,1),lb=(+v.toFixed(3)).toString();ticks+=`<text x="${t*len}" y="${th+fs+3}" text-anchor="${t<.02?'start':t>.98?'end':'middle'}" font-size="${fs}" font-weight="${s.heatmapColorBarTextWeight}" fill="${s.heatmapColorBarTextColor}">${lb}</text>`}out+=`<rect width="${len}" height="${th}" fill="none" stroke="#50585c" stroke-width=".65"/>${ticks}`;
    }else{
      for(let i=0;i<steps;i++){const t=i/(steps-1),v=m.max-(m.max-m.min)*t;out+=`<rect x="0" y="${i*len/steps}" width="${th}" height="${len/steps+.5}" fill="${heatColorScaled(v,m.min,m.center,m.max)}"/>`}
      let ticks='';for(let v=m.min;v<=m.max+1e-9;v+=tickStep){const t=clamp((v-m.min)/(m.max-m.min||1),0,1),lb=(+v.toFixed(3)).toString();ticks+=`<text x="${th+7}" y="${(1-t)*len+fs*.35}" font-size="${fs}" font-weight="${s.heatmapColorBarTextWeight}" fill="${s.heatmapColorBarTextColor}">${lb}</text>`}out+=`<rect width="${th}" height="${len}" fill="none" stroke="#50585c" stroke-width=".65"/>${ticks}`;
    }
    return out+'</g>';
  };
  function groupRuns(groups){
    const out=[];if(!groups?.length)return out;let start=0,current=groups[0];
    for(let i=1;i<=groups.length;i++){if(i===groups.length||groups[i]!==current){out.push({group:current,start,end:i-1});start=i;current=groups[i]}}
    return out;
  }
  function clusteredHeatmapSvg(W,H,s,m){
    const rows=m.rowLabels,cols=m.colLabels,showRowDen=s.heatmapShowDendrogram&&(s.heatmapCluster==='rows'||s.heatmapCluster==='both')&&m.rowTree,showColDen=s.heatmapShowDendrogram&&(s.heatmapCluster==='cols'||s.heatmapCluster==='both')&&m.colTree;
    const rowDen=showRowDen?Number(s.heatmapRowDendrogramSize):0;
    const colDen=showColDen?Number(s.heatmapColDendrogramSize):0;
    const leftBase=28,rowLabelEstimate=Math.max(...rows.map(x=>String(x).length),4)*Math.max(6,Number(s.heatmapYLabelSize))*.54;
    const rightLabelSpace=s.heatmapRowLabelSide==='right'?Math.min(260,Math.max(95,rowLabelEstimate+18)):18;
    const leftLabelSpace=s.heatmapRowLabelSide==='left'?Math.min(240,Math.max(90,rowLabelEstimate+18)):16;
    const colorBarReserve=s.heatmapColorBar&&s.heatmapColorBarOrientation==='vertical'?54:12;
    const x0=leftBase+leftLabelSpace+rowDen+8;
    const annotationH=s.heatmapShowGroupAnnotation?7:0;
    const topBase=30+(showColDen?colDen+8:0)+(annotationH?annotationH+5:0);
    const bottomReserve=82;
    const maxW=Math.max(100,W-x0-rightLabelSpace-colorBarReserve-22),maxH=Math.max(120,H-topBase-bottomReserve);
    const cellW=maxW/cols.length,cellH=maxH/rows.length,y0=topBase;
    const heatW=cellW*cols.length,heatH=cellH*rows.length,xCenters=cols.map((_,j)=>x0+(j+.5)*cellW),yCenters=rows.map((_,i)=>y0+(i+.5)*cellH);
    const yLabelSize=s.heatmapAutoRowLabelFit?Math.min(Number(s.heatmapYLabelSize),Math.max(5,cellH*.78)):Number(s.heatmapYLabelSize);
    const xLabelSize=s.heatmapAutoColLabelFit?Math.min(Number(s.heatmapXLabelSize),Math.max(6.5,Math.min(12,cellW*.30+5))):Number(s.heatmapXLabelSize);
    let body='';
    if(s.heatmapShowGroupAnnotation&&m.colGroups?.length){
      const unique=[...new Set(m.colGroups)],gmap=new Map(unique.map((g,i)=>[g,GROUP_COLORS[i%GROUP_COLORS.length]]));
      const barY=y0-annotationH-1;
      m.colGroups.forEach((g,j)=>{body+=`<rect x="${x0+j*cellW}" y="${barY}" width="${cellW+.15}" height="${annotationH}" fill="${gmap.get(g)}"/>`});
      if(s.heatmapShowGroupNames&&!showColDen){groupRuns(m.colGroups).forEach(run=>{const center=x0+(run.start+run.end+1)*cellW/2,w=(run.end-run.start+1)*cellW,fs=Math.min(Number(s.heatmapGroupLabelSize),Math.max(6.5,w/(String(run.group).length*.62+1))),fill=s.heatmapGroupLabelColorMode==='custom'?s.heatmapGroupLabelColor:gmap.get(run.group);body+=`<text x="${center}" y="${barY-4}" text-anchor="middle" font-size="${fs}" font-weight="${s.heatmapGroupLabelWeight}" fill="${fill}">${esc(run.group)}</text>`})}
    }
    if(showColDen){const treeBase=y0-annotationH-1;body+=`<g data-gobject="heatmap-algorithm" class="chart-object">${dendrogramSvg(m.colTree,cols,xCenters,treeBase,Math.max(10,colDen),'top',s.heatmapDendrogramColor,s.heatmapDendrogramLineWidth)}</g>`}
    if(showRowDen)body+=`<g data-gobject="heatmap-algorithm" class="chart-object">${dendrogramSvg(m.rowTree,rows,yCenters,x0-1,Math.max(20,rowDen-8),'left',s.heatmapDendrogramColor,s.heatmapDendrogramLineWidth)}</g>`;
    rows.forEach((v,i)=>{
      const y=yCenters[i]+yLabelSize*.34,labelX=s.heatmapRowLabelSide==='right'?x0+heatW+8:x0-8,anchor=s.heatmapRowLabelSide==='right'?'start':'end';
      body+=`<text x="${labelX}" y="${y}" text-anchor="${anchor}" font-size="${yLabelSize}" font-weight="${s.yTickWeight}" fill="${s.yTickColor}">${esc(v)}</text>`;
      cols.forEach((w,j)=>{const value=m.matrix[i]?.[j],x=x0+j*cellW,yc=y0+i*cellH,gap=Math.min(Number(s.heatmapCellGap)||0,Math.min(cellW,cellH)*.16),color=heatColorScaled(value,m.min,m.center,m.max);body+=`<rect x="${x+gap/2}" y="${yc+gap/2}" width="${Math.max(0,cellW-gap)}" height="${Math.max(0,cellH-gap)}" fill="${color}" stroke="${s.heatmapGridStroke}" stroke-width="${s.heatmapGridStrokeWidth}" shape-rendering="crispEdges"/>`;const showValue=s.heatmapValueMode==='always'||(s.heatmapValueMode==='auto'&&rows.length<=12&&cols.length<=12);if(showValue){const rgb=hexRgb(color),lum=.299*rgb[0]+.587*rgb[1]+.114*rgb[2],fill=s.heatmapValueColorMode==='custom'?s.heatmapValueColor:(lum<145?'white':'#222');body+=`<text x="${x+cellW/2}" y="${yc+cellH/2+Number(s.heatmapValueSize)*.34}" text-anchor="middle" font-size="${s.heatmapValueSize}" font-weight="${s.heatmapValueWeight}" fill="${fill}">${formatNumber(value,2)}</text>`}}
      );
    });
    // Publication layout: sample labels sit below the matrix, not on top of
    // the annotation strip. This avoids the three-layer collision seen in
    // the previous version.
    const labelY=y0+heatH+14,angle=-Math.abs(Number(s.heatmapColumnLabelAngle)||0);
    cols.forEach((v,j)=>{const x=xCenters[j];body+=`<text x="${x}" y="${labelY}" text-anchor="end" font-size="${xLabelSize}" font-weight="${s.xTickWeight}" fill="${s.xTickColor}" transform="rotate(${angle} ${x} ${labelY})">${esc(v)}</text>`});
    return `<g data-gobject="heatmap-cells" class="chart-object">${body}</g>${heatmapColorBar(W,H,m)}`;
  }
  function correlationHeatmapSvg(W,H,s,m){
    const rows=m.rowLabels,cols=m.colLabels,showDen=s.heatmapShowDendrogram&&s.heatmapCluster!=='none',rowDen=showDen&&(s.heatmapCluster==='rows'||s.heatmapCluster==='both')?Number(s.heatmapRowDendrogramSize):0,colDen=showDen&&(s.heatmapCluster==='cols'||s.heatmapCluster==='both')?Number(s.heatmapColDendrogramSize):0;
    // v1.9.182：单三角显示时标签贴到三角形外缘（上三角：列上 / 行右；下三角：列下 / 行左）。
    const rowSide=s.heatmapTriangle==='upper'?'right':s.heatmapTriangle==='lower'?'left':(s.heatmapRowLabelSide==='right'?'right':'left');
    const colBottom=s.heatmapTriangle==='upper'?false:s.heatmapTriangle==='lower'?true:s.heatmapColumnLabelSide==='bottom';
    const leftLabelSpace=rowSide==='left'?Math.min(180,Math.max(75,Math.max(...rows.map(x=>String(x).length))*Number(s.heatmapYLabelSize)*.55)):18;
    const rightLabelSpace=rowSide==='right'?Math.min(200,Math.max(80,Math.max(...rows.map(x=>String(x).length))*Number(s.heatmapYLabelSize)*.55)):20;
    // 美化：Mantel 检验关联网络线。开启时在右侧为来源节点与标签留出空间。
    const mantelCfg=s.heatmapMantelEnabled?{
      wMin:clamp(Number(s.heatmapMantelWidthMin)||1,.3,4),
      wMax:clamp(Number(s.heatmapMantelWidthMax)||6,1,12),
      opacity:clamp(Number(s.heatmapMantelOpacity)||.9,.1,1),
      curvature:clamp(Number.isFinite(Number(s.heatmapMantelCurvature))?Number(s.heatmapMantelCurvature):.25,-.8,.8),
      nodeR:clamp(Number(s.heatmapMantelNodeSize)||6,3,14),
      labelSize:clamp(Number(s.heatmapMantelLabelSize)||10,7,16),
      mode:s.heatmapMantelColorMode||'by-p',
      c1:s.heatmapMantelColor1||'#D7191C',c2:s.heatmapMantelColor2||'#FDAE61',c3:s.heatmapMantelColor3||'#1A9641',cns:s.heatmapMantelColorNs||'#9AA0A6',single:s.heatmapMantelSingleColor||'#444444'
    }:null;
    const mantelEdges=mantelCfg?hmMantelEdges(s,rows):[];
    const mantelSources=[...new Set(mantelEdges.map(e=>e.source))];
    const mantelSpace=mantelEdges.length?Math.min(260,Math.max(130,mantelCfg.labelSize*Math.max(...mantelSources.map(n=>[...String(n)].reduce((w,ch)=>w+(/[\u4e00-\u9fff]/.test(ch)?1:.58),0)))+mantelCfg.nodeR*2+48)):0;
    const rawX0=42+leftLabelSpace+rowDen,baseY0=48+colDen+54,maxW=Math.max(100,W-rawX0-rightLabelSpace-95-mantelSpace),maxH=Math.max(100,H-baseY0-80),side=Math.min(maxW,maxH),x0=Math.max(rawX0,Math.min((W-70-mantelSpace-side)/2,W-70-mantelSpace-side)),y0=Math.max(baseY0,(H-80-side)/2),cellW=side/cols.length,cellH=side/rows.length;
    const xCenters=cols.map((_,j)=>x0+(j+.5)*cellW),yCenters=rows.map((_,i)=>y0+(i+.5)*cellH);let body='';
    if(showDen&&m.colTree&&(s.heatmapCluster==='cols'||s.heatmapCluster==='both'))body+=`<g data-gobject="heatmap-algorithm" class="chart-object">${dendrogramSvg(m.colTree,cols,xCenters,y0-7,colDen-9,'top',s.heatmapDendrogramColor,s.heatmapDendrogramLineWidth)}</g>`;
    if(showDen&&m.rowTree&&(s.heatmapCluster==='rows'||s.heatmapCluster==='both'))body+=`<g data-gobject="heatmap-algorithm" class="chart-object">${dendrogramSvg(m.rowTree,rows,yCenters,x0-6,rowDen-9,'left',s.heatmapDendrogramColor,s.heatmapDendrogramLineWidth)}</g>`;
    if(s.heatmapShowGrid){const gw=Math.min(.6,Number(s.heatmapGridStrokeWidth)||.3),gcol=s.heatmapGridStroke;let gd='';rows.forEach((_,i)=>cols.forEach((_,j)=>{if(s.heatmapTriangle!=='full'&&((s.heatmapTriangle==='lower'&&j>i)||(s.heatmapTriangle==='upper'&&j<i)))return;gd+=`M ${(x0+j*cellW).toFixed(2)} ${(y0+i*cellH).toFixed(2)} h ${cellW.toFixed(2)} v ${cellH.toFixed(2)} h ${(-cellW).toFixed(2)} Z `;}));if(gd)body+=`<path d="${gd.trim()}" fill="none" stroke="${gcol}" stroke-width="${gw}" shape-rendering="crispEdges"/>`;}
    const colLabelsBottom=colBottom;cols.forEach((v,j)=>{const x=xCenters[j],y=colLabelsBottom?y0+side+16:y0-10;body+=`<text x="${x}" y="${y}" text-anchor="${colLabelsBottom?'end':'start'}" font-size="${s.heatmapXLabelSize}" font-weight="${s.xTickWeight}" fill="${s.xTickColor}" transform="rotate(${-Math.abs(Number(s.heatmapColumnLabelAngle)||0)} ${x} ${y})">${esc(v)}</text>`});
    const hmInRange=(range,i,j)=>range==='full'||(range==='lower'&&j<=i)||(range==='upper'&&j>=i);
    rows.forEach((v,i)=>{const y=yCenters[i]+Number(s.heatmapYLabelSize)*.34,labelX=rowSide==='right'?x0+side+8:x0-8,anchor=rowSide==='right'?'start':'end';body+=`<text x="${labelX}" y="${y}" text-anchor="${anchor}" font-size="${s.heatmapYLabelSize}" font-weight="${s.yTickWeight}" fill="${s.yTickColor}">${esc(v)}</text>`;
      cols.forEach((w,j)=>{
        if(s.heatmapTriangle!=='full'){if((s.heatmapTriangle==='lower'&&j>i)||(s.heatmapTriangle==='upper'&&j<i))return}
        const value=m.matrix[i]?.[j],p=m.pMatrix?.[i]?.[j],x=x0+j*cellW,yc=y0+i*cellH,gap=Math.min(Number(s.heatmapCellGap)||0,Math.min(cellW,cellH)*.16),isDiag=v===w,color=isDiag?s.heatmapDiagonalColor:heatColorScaled(value,m.min,m.center,m.max);
        // v1.9.180 Corrplot：图形类型（圆形/方块/饼状/圆环）与范围、数字范围、星号范围相互独立。
        const cx=x+cellW/2,cy=yc+cellH/2,absV=clamp(Math.abs(value),0,1),maxR=Math.min(cellW,cellH)/2-gap/2;
        const hasShape=s.heatmapShapeRange!=='none'&&hmInRange(s.heatmapShapeRange,i,j)&&absV>0.02;
        if(hasShape){
          const shape=s.heatmapCorrShape||'circle';
          const shapeStroke=s.heatmapShapeBorderColor||'#555555',shapeStrokeW=Number(s.heatmapShapeBorderWidth)||0;
          const sAttr=`stroke="${shapeStroke}" stroke-width="${shapeStrokeW}"`;
          if(shape==='square'){
            const side=Math.max(1,(Math.min(cellW,cellH)-gap)*absV);
            body+=`<rect x="${cx-side/2}" y="${cy-side/2}" width="${side}" height="${side}" fill="${color}" ${sAttr}/>`;
          }else if(shape==='pie'){
            const R=Math.max(1,maxR*.96);
            if(absV>=.995){body+=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="${color}" ${sAttr}/>`;}
            else{
              const a0=-Math.PI/2,sweep=absV*2*Math.PI,dir=value>=0?1:-1,a1=a0+dir*sweep;
              const p0x=cx+R*Math.cos(a0),p0y=cy+R*Math.sin(a0),p1x=cx+R*Math.cos(a1),p1y=cy+R*Math.sin(a1);
              body+=`<path d="M ${cx} ${cy} L ${p0x.toFixed(2)} ${p0y.toFixed(2)} A ${R.toFixed(2)} ${R.toFixed(2)} 0 ${sweep>Math.PI?1:0} ${dir>0?1:0} ${p1x.toFixed(2)} ${p1y.toFixed(2)} Z" fill="${color}" ${sAttr}/>`;
            }
          }else if(shape==='ring'){
            const ro=Math.max(1.5,maxR*Math.max(.22,absV)),sw=Math.max(1.1,ro*.42),ri=ro-sw;
            if(ri<.8)body+=`<circle cx="${cx}" cy="${cy}" r="${ro.toFixed(2)}" fill="${color}" ${sAttr}/>`;
            else body+=`<path d="M ${(cx-ro).toFixed(2)} ${cy.toFixed(2)} a ${ro.toFixed(2)} ${ro.toFixed(2)} 0 1 0 ${(ro*2).toFixed(2)} 0 a ${ro.toFixed(2)} ${ro.toFixed(2)} 0 1 0 ${(-ro*2).toFixed(2)} 0 Z M ${(cx-ri).toFixed(2)} ${cy.toFixed(2)} a ${ri.toFixed(2)} ${ri.toFixed(2)} 0 1 1 ${(ri*2).toFixed(2)} 0 a ${ri.toFixed(2)} ${ri.toFixed(2)} 0 1 1 ${(-ri*2).toFixed(2)} 0 Z" fill="${color}" fill-rule="evenodd" ${sAttr}/>`;
          }else{
            const R=Math.max(.5,maxR*absV);
            body+=`<circle cx="${cx}" cy="${cy}" r="${R.toFixed(2)}" fill="${color}" ${sAttr}/>`;
          }
        }
        const showValue=s.heatmapValueMode==='always'||(s.heatmapValueMode==='auto'&&rows.length<=12&&cols.length<=12);
        // 对角线是自身相关，默认显示 1；数字范围为「不显示数字」时连同对角一起隐藏。
        const showNum=s.heatmapNumberRange!=='none'&&hmInRange(s.heatmapNumberRange,i,j)&&(isDiag||showValue);
        const starText=s.heatmapShowStars&&Number.isFinite(p)&&!isDiag&&hmInRange(s.heatmapStarRange,i,j)?hmCorrStars(p):'';
        const numFs=Number(s.heatmapValueSize)||10,starFs=Number(s.heatmapStarSize)||numFs;
        const rgb=hexRgb(color),lum=.299*rgb[0]+.587*rgb[1]+.114*rgb[2];
        const contrast=hasShape?(lum<145?'white':'#222'):color;
        const numFill=s.heatmapValueColorMode==='custom'?s.heatmapValueColor:contrast;
        const starFill=s.heatmapStarColorMode==='custom'?s.heatmapStarColor:contrast;
        const starPos=s.heatmapStarPosition==='below'?'below':'center';
        const starWeight=s.heatmapStarWeight==='auto'?(starPos==='below'?600:400):s.heatmapStarWeight;
        const nt=formatNumber(value,2);
        // 星号（*）字形在字框里本身偏上：基线需比数字多下移约 0.24em 才能视觉居中。
        const starBaseCenter=starFs*.58;
        if(showNum&&starText){
          if(starPos==='center'){
            const total=(numFs+starFs)*.92+Math.max(1,starFs*.12);
            const numCenter=cy-total/2+numFs*.5,starCenter=cy+total/2-starFs*.5;
            const nb=numCenter+numFs*.34,sb=starCenter+starBaseCenter;
            body+=`<text x="${cx}" y="${nb.toFixed(2)}" text-anchor="middle" font-size="${numFs}" font-weight="${s.heatmapValueWeight}" fill="${numFill}">${nt}</text><text x="${cx}" y="${sb.toFixed(2)}" text-anchor="middle" font-size="${starFs}" font-weight="${starWeight}" fill="${starFill}">${starText}</text>`;
          }else{
            const nb=cy-starFs*.30+numFs*.34,sb=Math.min(yc+cellH+starFs*.39-2,nb+numFs*.96+starFs*.12);
            body+=`<text x="${cx}" y="${nb.toFixed(2)}" text-anchor="middle" font-size="${numFs}" font-weight="${s.heatmapValueWeight}" fill="${numFill}">${nt}</text><text x="${cx}" y="${sb.toFixed(2)}" text-anchor="middle" font-size="${starFs}" font-weight="${starWeight}" fill="${starFill}">${starText}</text>`;
          }
        }else if(showNum){
          body+=`<text x="${cx}" y="${(cy+numFs*.34).toFixed(2)}" text-anchor="middle" font-size="${numFs}" font-weight="${s.heatmapValueWeight}" fill="${numFill}">${nt}</text>`;
        }else if(starText){
          const sb=starPos==='below'?(yc+cellH+starFs*.39-2):(cy+starBaseCenter);
          body+=`<text x="${cx}" y="${sb.toFixed(2)}" text-anchor="middle" font-size="${starFs}" font-weight="${starWeight}" fill="${starFill}">${starText}</text>`;
        }
      }
      );
    });
    if(s.heatmapShowStars&&s.heatmapStarNote!==false){
      const noteFs=Number(s.heatmapStarNoteSize)||Math.max(8,Number(s.heatmapValueSize)-1);
      // v1.9.105：p 值星号说明可拖动；有 heatmapStarNoteX/Y 用自定义位置，否则自动放在热图下方
      const noteX=s.heatmapStarNoteX!=null?Number(s.heatmapStarNoteX):x0;
      const noteY=s.heatmapStarNoteY!=null?Number(s.heatmapStarNoteY):(colLabelsBottom?y0+side+18+Number(s.heatmapXLabelSize)*1.35+noteFs:y0+side+14);
      body+=`<text x="${noteX}" y="${noteY}" font-size="${noteFs}" font-weight="${s.heatmapStarNoteWeight}" fill="${s.heatmapStarNoteColor}" data-gobject="heatmap-star-note" data-gdrag="heatmapStarNote" class="chart-object draggable" style="cursor:grab">* p≤0.05, ** p≤0.01, *** p≤0.001</text>`;
    }
    let mantelSvg='';
    if(mantelEdges.length){
      const startX=x0+side+rightLabelSpace,nodeX=startX+mantelSpace*.42;
      const syOf=new Map(mantelSources.map((name,k)=>[name,mantelSources.length===1?y0+side*.5:y0+side*(.12+.76*k/(mantelSources.length-1))]));
      const colorFor=e=>{
        if(mantelCfg.mode==='single')return mantelCfg.single;
        if(mantelCfg.mode==='by-r'){const t=Math.max(.15,clamp(Math.abs(e.r),0,1));return e.r>=0?blendHex('#F2F2F2','#C0392B',t):blendHex('#F2F2F2','#2471A3',t)}
        return e.p<.001?mantelCfg.c1:e.p<.01?mantelCfg.c2:e.p<.05?mantelCfg.c3:mantelCfg.cns;
      };
      const lines=mantelEdges.map(e=>{
        const sy=syOf.get(e.source),ty=yCenters[e.targetIdx];if(sy==null||ty==null)return'';
        const sx=nodeX-mantelCfg.nodeR-1;
        // 仅下三角时连到对角格（下三角的右边界）；否则连到热图右缘，右侧行标签存在时避开标签区。
        const tx=s.heatmapTriangle==='lower'?xCenters[e.targetIdx]:(x0+side+(rowSide==='right'?rightLabelSpace:0));
        const dx=tx-sx,dy=ty-sy,len=Math.hypot(dx,dy)||1;
        const cx=(sx+tx)/2+(-dy/len)*len*mantelCfg.curvature,cy=(sy+ty)/2+(dx/len)*len*mantelCfg.curvature;
        const w=mantelCfg.wMin+clamp(Math.abs(e.r),0,1)*(mantelCfg.wMax-mantelCfg.wMin);
        return `<path d="M ${sx.toFixed(2)} ${sy.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${tx.toFixed(2)} ${ty.toFixed(2)}" fill="none" stroke="${colorFor(e)}" stroke-width="${w.toFixed(2)}" stroke-opacity="${mantelCfg.opacity}" stroke-linecap="round"/>`;
      }).join('');
      const nodes=mantelSources.map((name,k)=>{
        const sy=syOf.get(name),col=GROUP_COLORS[k%GROUP_COLORS.length];
        return `<circle cx="${nodeX.toFixed(2)}" cy="${sy.toFixed(2)}" r="${mantelCfg.nodeR}" fill="#ffffff" stroke="${col}" stroke-width="1.8"/><text x="${(nodeX+mantelCfg.nodeR+5).toFixed(2)}" y="${(sy+mantelCfg.labelSize*.34).toFixed(2)}" font-size="${mantelCfg.labelSize}" font-weight="${s.heatmapValueWeight||400}" fill="${s.yTickColor||'#222'}">${esc(name)}</text>`;
      }).join('');
      mantelSvg=`<g data-gobject="heatmap-beauty" class="chart-object">${lines}${nodes}</g>`;
    }
    return `<g data-gobject="heatmap-cells" class="chart-object">${body}</g>${mantelSvg}${heatmapColorBar(W,H,m)}`;
  }
  /* ===== v1.9.147 环形聚类热图（弯成圆弧，不闭合成整圆） =====
   * 复用 heatmapModel() 的聚类顺序与颜色：行（Feature）= 角度扇区，
   * 列（Sample）= 由内到外的同心环。右侧留出一个缺口扇面，用来放列聚类树
   * 和环标签，这样整张图是把方形热图弯成圆弧，而不是首尾相连的甜甜圈。
   * 方形热图路径完全不变。
   */
  function circularHeatArc(cx,cy,ri,ro,a0,a1){
    const pt=(r,a)=>`${(cx+r*Math.cos(a*Math.PI/180)).toFixed(2)} ${(cy+r*Math.sin(a*Math.PI/180)).toFixed(2)}`;
    const large=(a1-a0)>180?1:0;
    return `M ${pt(ro,a0)} A ${ro.toFixed(2)} ${ro.toFixed(2)} 0 ${large} 1 ${pt(ro,a1)} L ${pt(ri,a1)} A ${ri.toFixed(2)} ${ri.toFixed(2)} 0 ${large} 0 ${pt(ri,a0)} Z`;
  }
  // 径向文字：文字沿半径排布，落在左半圈时翻转 180°，保证始终正向可读。
  function circularLabelPose(aDeg){
    let a=aDeg%360;if(a>180)a-=360;if(a<=-180)a+=360;
    if(a>-90&&a<90)return{rot:a,anchor:'start'};
    return{rot:a+(a<0?180:-180),anchor:'end'};
  }
  function circularDendrogramSvg(cx,cy,tree,order,angles,base,direction,extent,color,width){
    if(!tree||!order||!order.length)return'';
    const index=new Map(order.map((x,i)=>[x,i]));
    const lvl=dendroLevelFn(tree,extent);
    const pt=(r,a)=>[cx+r*Math.cos(a*Math.PI/180),cy+r*Math.sin(a*Math.PI/180)];
    let out=`<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="butt" stroke-linejoin="miter" vector-effect="non-scaling-stroke">`;
    (function walk(node){
      if(!node)return{a:0,r:base};
      if(node.leaf){const i=index.get(node.label);return{a:Number.isFinite(angles[i])?angles[i]:0,r:base}}
      const L=walk(node.left),R=walk(node.right),d=clamp(lvl(node),0,1),r=base+direction*d*extent;
      let aL=L.a,aR=R.a,aLr=L.r,aRr=R.r;
      if(aR<aL){const ta=aL;aL=aR;aR=ta;const tr=aLr;aLr=aRr;aRr=tr}
      const p1=pt(aLr,aL),p2=pt(r,aL),p3=pt(r,aR),p4=pt(aRr,aR),large=(aR-aL)>180?1:0,rr=Math.abs(r).toFixed(2);
      // 方形聚类树弯成环形：高度方向变半径，水平连接段变同心圆弧。
      out+=`<path d="M ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} L ${p2[0].toFixed(2)} ${p2[1].toFixed(2)} A ${rr} ${rr} 0 ${large} 1 ${p3[0].toFixed(2)} ${p3[1].toFixed(2)} L ${p4[0].toFixed(2)} ${p4[1].toFixed(2)}"/>`;
      return{a:(aL+aR)/2,r};
    })(tree);
    return out+'</g>';
  }
  // 切线文字：沿圆周方向排布，用于把环标签钉在对应圆环的半径上。
  // dir=1 沿角度增大方向书写，dir=-1 沿角度减小方向书写（翻转时自动换锚点）。
  function circularTangentPose(aDeg,dir=1){
    let phi=aDeg+(dir>=0?90:-90);phi=((phi+180)%360+360)%360-180;
    if(phi>90)return{rot:phi-180,anchor:'end'};
    if(phi<-90)return{rot:phi+180,anchor:'end'};
    return{rot:phi,anchor:'start'};
  }
  // 列聚类树：在缺口里画成“直树”（矩形树），叶片按各环半径排开，
  // 枝条沿缺口方向笔直展开，而不是贴着圆弧的曲线树。
  function circularColumnTreeSvg(cx,cy,tree,order,radii,baseAngle,size,color,width){
    if(!tree||!order||!order.length)return'';
    const index=new Map(order.map((x,i)=>[x,i]));
    const lvl=dendroLevelFn(tree,size);
    // v 指向缺口下方（角度增大方向），与环标签分别位于叶点两侧。
    const th=baseAngle*Math.PI/180,ux=Math.cos(th),uy=Math.sin(th),vx=-Math.sin(th),vy=Math.cos(th);
    const pt=(r,h)=>[cx+ux*r+vx*h,cy+uy*r+vy*h];
    let out=`<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="butt" stroke-linejoin="miter" vector-effect="non-scaling-stroke">`;
    (function walk(node){
      if(!node)return{x:radii[0]||0,y:0};
      if(node.leaf){const i=index.get(node.label);return{x:Number.isFinite(radii[i])?radii[i]:0,y:0}}
      const L=walk(node.left),R=walk(node.right),d=clamp(lvl(node),0,1),y=d*size,x=(L.x+R.x)/2;
      const p1=pt(L.x,L.y),p2=pt(L.x,y),p3=pt(R.x,y),p4=pt(R.x,R.y);
      out+=`<path d="M ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} L ${p2[0].toFixed(2)} ${p2[1].toFixed(2)} L ${p3[0].toFixed(2)} ${p3[1].toFixed(2)} L ${p4[0].toFixed(2)} ${p4[1].toFixed(2)}"/>`;
      return{x,y};
    })(tree);
    return out+'</g>';
  }
  // 聚类树高度归一：按合并高度的“名次”等距分层，每一层半径都不同，
  // 这样弯成环形后是标准的“方形树弯曲”结果，不会把多层并成一个大圆弧。
  function dendroLevelFn(root){
    const hs=[];
    (function walk(n){if(!n||n.leaf)return;hs.push(Number(n.height)||0);walk(n.left);walk(n.right)})(root);
    const uniq=[...new Set(hs)].sort((a,b)=>a-b);
    const map=new Map(uniq.map((h,i)=>[h,Math.pow((i+1)/Math.max(1,uniq.length),1.35)]));
    return n=>map.get(Number(n.height)||0)||0;
  }
  // 直角矩形树：叶片沿 edgeDeg 半径方向按环半径排开，枝条沿 growDeg 方向
  // 笔直生长（与 edgeDeg 垂直），因此每条枝都是横平竖直的折线。
  function radialRectTreeSvg(cx,cy,tree,order,radii,edgeDeg,growDeg,size,color,width){
    if(!tree||!order||!order.length)return'';
    const index=new Map(order.map((x,i)=>[x,i]));
    const lvl=dendroLevelFn(tree);
    const a=edgeDeg*Math.PI/180,g=growDeg*Math.PI/180;
    const ux=Math.cos(a),uy=Math.sin(a),vx=Math.cos(g),vy=Math.sin(g);
    const pt=(r,h)=>[cx+ux*r+vx*h,cy+uy*r+vy*h];
    let out='';
    (function walk(node){
      if(!node)return{r:radii[0]||0,h:0};
      if(node.leaf){const i=index.get(node.label);return{r:Number.isFinite(radii[i])?radii[i]:(radii[0]||0),h:0}}
      const L=walk(node.left),R=walk(node.right),d=clamp(lvl(node),0,1),h=d*size;
      const p1=pt(L.r,L.h),p2=pt(L.r,h),p3=pt(R.r,h),p4=pt(R.r,R.h);
      out+=`<path d="M ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} L ${p2[0].toFixed(2)} ${p2[1].toFixed(2)} L ${p3[0].toFixed(2)} ${p3[1].toFixed(2)} L ${p4[0].toFixed(2)} ${p4[1].toFixed(2)}"/>`;
      return{r:(L.r+R.r)/2,h};
    })(tree);
    return `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="miter" stroke-linecap="butt" vector-effect="non-scaling-stroke">${out}</g>`;
  }
  function circularHeatmapSvg(W,H,s,m){
    const rows=m.rowLabels||[],cols=m.colLabels||[],nR=rows.length,nC=cols.length;
    if(!nR||!nC)return'';
    const rowLabelSize=Math.max(4.5,Number(s.heatmapCircularRowLabelSize)||9);
    const colLabelSize=Math.max(4.5,Number(s.heatmapCircularColLabelSize)||8);
    const rowLabelGap=Math.max(0,Number(s.heatmapCircularRowLabelGap)||0);
    // 缺口起点边固定在 12 点钟（270°，竖直），样品名贴着这条竖边。
    const gapStart=Number.isFinite(Number(s.heatmapCircularColLabelAngle))?Number(s.heatmapCircularColLabelAngle):270;
    const gapAngle=clamp(Number.isFinite(Number(s.heatmapCircularColLabelSpan))?Number(s.heatmapCircularColLabelSpan):90,10,200);
    const showColLabels=s.heatmapCircularShowColLabels!==false;
    const showTree=s.heatmapCircularShowTree!==false;
    const treeW=clamp(Number.isFinite(Number(s.heatmapCircularTreeWidth))?Number(s.heatmapCircularTreeWidth):56,8,90);
    const colTreeSize=clamp(Number.isFinite(Number(s.heatmapCircularColTreeSize))?Number(s.heatmapCircularColTreeSize):60,20,160);
    const innerRatio=clamp((Number.isFinite(Number(s.heatmapCircularInnerRatio))?Number(s.heatmapCircularInnerRatio):34)/100,.05,.5);
    const showRowTree=!!(showTree&&m.rowTree&&!m.rowTree.leaf);
    const showColTree=!!(showTree&&m.colTree&&!m.colTree.leaf);
    // 半径预留：外圈只需要给行标签留径向空间；列树在中心留空内，不占外圈。
    // 外圈预留按最长行名估算（不裁切文字），上限 180px，避免个别超长名把整图压小。
    const maxRowLen=Math.max(3,...rows.map(v=>String(v).length));
    const labelReserve=clamp(maxRowLen*rowLabelSize*.58+14,16,180);
    const R=Math.max(52,Math.min(W/2-labelReserve-10,H/2-labelReserve-28));
    const cx=W/2,cy=H/2+6;
    const r0=R*innerRatio,rowTreeW=showRowTree?Math.min(treeW,Math.max(0,r0-12)):0;
    const ringW=(R-r0)/nC;
    const arcSpan=360-gapAngle;
    // 起始旋转同时带动热图圆弧和缺口，保证缺口、标签、聚类树始终对齐。
    const rotation=Number.isFinite(Number(s.heatmapCircularStartAngle))?Number(s.heatmapCircularStartAngle):0;
    const gapStartDeg=gapStart+rotation,gapEndDeg=gapStart+rotation+gapAngle;
    const startDeg=gapEndDeg;
    const sector=arcSpan/nR,gapPx=Math.max(0,Number(s.heatmapCellGap)||0);
    // 缺口终点边：列聚类树的叶片就排在这条半径上，枝条垂直它向缺口内生长。
    const colLeafR=cols.map((_,j)=>r0+(j+.5)*ringW);
    const showValue=s.heatmapValueMode==='always'||(s.heatmapValueMode==='auto'&&nR<=36&&nC<=10);
    const valueFs=Math.min(Number(s.heatmapValueSize)||10,Math.max(0,ringW*.68));
    let body='';
    for(let i=0;i<nR;i++){
      const a0=startDeg+i*sector,mid=a0+sector/2;
      for(let j=0;j<nC;j++){
        const ri=Math.max(0,r0+j*ringW+gapPx/2),ro=r0+(j+1)*ringW-gapPx/2;
        if(ro-ri<.35)continue;
        const halfDeg=gapPx?gapPx/(((ri+ro)/2||1)*Math.PI/180)/2:0,trim=Math.min(sector*.4,halfDeg);
        const v=m.matrix[i]?.[j],color=heatColorScaled(v,m.min,m.center,m.max);
        body+=`<path d="${circularHeatArc(cx,cy,ri,ro,a0+trim,a0+sector-trim)}" fill="${color}" stroke="${s.heatmapGridStroke}" stroke-width="${s.heatmapGridStrokeWidth}" shape-rendering="geometricPrecision"/>`;
        if(showValue&&valueFs>=4.5&&Number.isFinite(v)){
          const rm=(ri+ro)/2,px=cx+rm*Math.cos(mid*Math.PI/180),py=cy+rm*Math.sin(mid*Math.PI/180),pose=circularLabelPose(mid);
          const rgb=hexRgb(color),lum=.299*rgb[0]+.587*rgb[1]+.114*rgb[2];
          const fill=s.heatmapValueColorMode==='custom'?s.heatmapValueColor:(lum<145?'white':'#222');
          body+=`<text x="${px.toFixed(2)}" y="${py.toFixed(2)}" transform="rotate(${pose.rot.toFixed(2)} ${px.toFixed(2)} ${py.toFixed(2)})" text-anchor="middle" dominant-baseline="middle" font-size="${valueFs.toFixed(2)}" font-weight="${s.heatmapValueWeight}" fill="${fill}">${formatNumber(v,2)}</text>`;
        }
      }
    }
    // 环形聚类树：行树在中心留空内向外缘生长，列树在外圈沿扇面生长。
    if(showRowTree&&rowTreeW>2){
      const angles=rows.map((_,i)=>startDeg+(i+.5)*sector);
      body+=`<g data-gobject="heatmap-algorithm" class="chart-object">${circularDendrogramSvg(cx,cy,m.rowTree,rows,angles,r0-1,-1,rowTreeW,s.heatmapDendrogramColor,s.heatmapDendrogramLineWidth)}</g>`;
    }
    // 列聚类树：接在缺口终点边（默认 3 点钟方向）上，叶片沿半径排开，
    // 枝条垂直缺口边向缺口内生长，全程横平竖直（黑色直角折线矩形树）。
    if(showColTree){
      const treeH=Math.min(colTreeSize,R*.55);
      body+=`<g data-gobject="heatmap-algorithm" class="chart-object">${radialRectTreeSvg(cx,cy,m.colTree,cols,colLeafR,gapEndDeg,gapEndDeg-90,treeH,s.heatmapDendrogramColor,s.heatmapDendrogramLineWidth)}</g>`;
    }
    // 外圈行标签（径向排布）
    const rowBase=R+rowLabelGap;
    rows.forEach((rv,i)=>{
      const a=startDeg+(i+.5)*sector,pose=circularLabelPose(a);
      const x=cx+rowBase*Math.cos(a*Math.PI/180),y=cy+rowBase*Math.sin(a*Math.PI/180);
      body+=`<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" transform="rotate(${pose.rot.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})" text-anchor="${pose.anchor}" dominant-baseline="middle" font-size="${rowLabelSize}" font-weight="${s.yTickWeight}" fill="${s.yTickColor}">${esc(rv)}</text>`;
    });
    // 样品名：贴着缺口起点边的外侧书写，文字方向与缺口边垂直；边旋转时文字
    // 跟着一起转（超过 ±90° 自动翻转，避免倒着写），每环一个，与环内数据一一对应。
    if(showColLabels){
      const rlRad=Math.PI/180;
      const ux=Math.cos(gapStartDeg*rlRad),uy=Math.sin(gapStartDeg*rlRad);
      const wx=-uy,wy=ux;
      const fs=Math.max(4,Math.min(colLabelSize,ringW*.92));
      const off=Math.max(3,fs*.45);
      let rot=((gapStartDeg+90)%360+360)%360,anchor='start';
      if(rot>90&&rot<270){rot-=180;anchor='end'}
      cols.forEach((cv,j)=>{
        const r=colLeafR[j],ax=cx+ux*r+wx*off,ay=cy+uy*r+wy*off;
        body+=`<text x="${ax.toFixed(2)}" y="${ay.toFixed(2)}" transform="rotate(${rot.toFixed(2)} ${ax.toFixed(2)} ${ay.toFixed(2)})" text-anchor="${anchor}" dominant-baseline="middle" font-size="${fs.toFixed(2)}" font-weight="${s.xTickWeight}" fill="${s.xTickColor}">${esc(cv)}</text>`;
      });
    }
    return `<g data-gobject="heatmap-cells" data-circular-heatmap="1" class="chart-object">${body}</g>${heatmapColorBar(W,H,m)}`;
  }
  galleryHeatmap=function patchedPublicationHeatmap(W,H){
    const s=ensureHeatmapSciSettings(),m=heatmapModel();if(!m.rowLabels.length||!m.colLabels.length)return'';
    if(m.correlation)return correlationHeatmapSvg(W,H,s,m);
    if(s.heatmapBeautyStyle==='circular')return circularHeatmapSvg(W,H,s,m);
    return clusteredHeatmapSvg(W,H,s,m);
  };
  // 美化面板里的 Mantel 表格输入：边输入边重绘热图（不重建面板，避免输入焦点丢失）。
  if(!window.__hmMantelInputBound){
    window.__hmMantelInputBound=true;
    document.addEventListener('input',e=>{
      const el=e.target;if(!el||!el.matches||!el.matches('[data-mantel-table]'))return;
      if(state.chart.mode!=='gallery'||state.gallery.type!=='heatmap')return;
      state.gallery.settings.heatmapMantelTable=el.value;
      clearTimeout(window.__hmMantelTimer);
      window.__hmMantelTimer=setTimeout(()=>{try{renderGalleryStudioCanvas()}catch(_e){}},180);
    });
  }

  ensureHeatmapSciSettings();
})();

/* ===== Integrated v0.10.9 heatmap display fix ===== */
/*
 * SimpleSciPlot Studio v0.10.9 — integrated heatmap dendrogram/label layout fix
 * Scope: heatmap display only. No clustering/statistics/import/other-chart logic changed.
 */
(() => {
  const VERSION = '0.10.10';

  function settings() {
    return (typeof state !== 'undefined' && state.gallery && state.gallery.settings)
      ? state.gallery.settings
      : null;
  }

  function ensureSettings() {
    const s = settings();
    if (!s) return null;

    if (!['linear', 'sqrt', 'balanced'].includes(s.heatmapDendrogramScale)) {
      s.heatmapDendrogramScale = 'sqrt';
    }
    if (!Number.isFinite(Number(s.heatmapDendrogramLabelGap))) {
      s.heatmapDendrogramLabelGap = 10;
    }
    s.heatmapDendrogramLabelGap = Math.max(0, Math.min(30, Number(s.heatmapDendrogramLabelGap)));

    // v0.10.8's clustered-heatmap import path resets the row-label size to 7.
    // Raise that old default once unless the user has explicitly changed the slider.
    if (!s.heatmapV0109UserYLabel && Number(s.heatmapYLabelSize) <= 7) {
      s.heatmapYLabelSize = 9;
    }
    if (!s.heatmapV0109UserXLabel && (!Number.isFinite(Number(s.heatmapXLabelSize)) || Number(s.heatmapXLabelSize) < 9)) {
      s.heatmapXLabelSize = 11;
    }

    return s;
  }

  function scaleDistance(d, mode) {
    const x = Math.max(0, Math.min(1, Number(d) || 0));
    if (mode === 'sqrt') return Math.sqrt(x);
    if (mode === 'balanced') return Math.log1p(99 * x) / Math.log(100);
    return x;
  }

  // Build a monotonic mapper from the ACTUAL merge levels in this tree.
  // The old mapping only transformed absolute distance (e.g. sqrt), therefore
  // an unusually large last linkage gap could still consume most of the tree.
  // Here we redistribute the available dendrogram extent across consecutive
  // merge levels and cap the visual share of any single gap.  Clustering,
  // linkage heights and leaf order are untouched; only SVG coordinates change.
  function buildMergeLevelMapper(levels, base, extent, mode, orientation) {
    if (mode === 'linear') return d => Math.max(0, Math.min(1, Number(d) || 0));

    const raw = [0];
    levels.forEach(level => {
      const d = Math.max(0, Math.min(1, (base - level) / extent));
      if (d > 1e-7) raw.push(d);
    });
    raw.push(1);
    raw.sort((a, b) => a - b);

    // De-duplicate merge heights; repeated merges at the same linkage height
    // should remain at exactly the same displayed coordinate.
    const xs = [];
    raw.forEach(v => {
      if (!xs.length || Math.abs(v - xs[xs.length - 1]) > 1e-6) xs.push(v);
    });
    if (xs.length <= 2) return d => scaleDistance(d, mode);

    const gamma = mode === 'balanced' ? 0.26 : 0.48;
    const requestedCap = orientation === 'top'
      ? (mode === 'balanced' ? 0.30 : 0.36)
      : (mode === 'balanced' ? 0.27 : 0.33);
    const gaps = [];
    for (let i = 1; i < xs.length; i++) gaps.push(Math.max(1e-9, xs[i] - xs[i - 1]));
    const weights = gaps.map(g => Math.pow(g, gamma));

    // A cap smaller than 1/N is mathematically impossible, so adapt only for
    // very tiny trees while keeping the intended cap for normal heatmaps.
    const maxShare = Math.max(requestedCap, 1 / gaps.length + 0.002);
    const shares = new Array(weights.length).fill(0);
    const free = new Set(weights.map((_, i) => i));
    let remaining = 1;

    // Water-filling: cap any oversized interval and redistribute the released
    // width/height among the other intervals in proportion to their weights.
    while (free.size) {
      const totalW = [...free].reduce((sum, i) => sum + weights[i], 0) || free.size;
      let cappedAny = false;
      for (const i of [...free]) {
        const proposed = remaining * (weights[i] / totalW);
        if (proposed > maxShare + 1e-9) {
          shares[i] = maxShare;
          remaining -= maxShare;
          free.delete(i);
          cappedAny = true;
        }
      }
      if (!cappedAny) {
        const denom = [...free].reduce((sum, i) => sum + weights[i], 0) || free.size;
        for (const i of free) shares[i] = remaining * (weights[i] / denom);
        remaining = 0;
        free.clear();
      }
    }

    const ys = [0];
    for (const share of shares) ys.push(ys[ys.length - 1] + share);
    ys[ys.length - 1] = 1;

    return d0 => {
      const d = Math.max(0, Math.min(1, Number(d0) || 0));
      if (d <= xs[0]) return ys[0];
      if (d >= xs[xs.length - 1]) return 1;
      let lo = 0, hi = xs.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (xs[mid] <= d) lo = mid; else hi = mid;
      }
      const span = xs[hi] - xs[lo] || 1;
      const t = (d - xs[lo]) / span;
      return ys[lo] + t * (ys[hi] - ys[lo]);
    };
  }

  const NUM = '[-+]?(?:\\d*\\.?\\d+)(?:[eE][-+]?\\d+)?';
  const TOP_RE = new RegExp(`^\\s*M\\s*(${NUM})[ ]+(${NUM})\\s*V\\s*(${NUM})\\s*H\\s*(${NUM})\\s*V\\s*(${NUM})\\s*$`);
  const LEFT_RE = new RegExp(`^\\s*M\\s*(${NUM})[ ]+(${NUM})\\s*H\\s*(${NUM})\\s*V\\s*(${NUM})\\s*H\\s*(${NUM})\\s*$`);

  function fmt(n) {
    const x = Math.abs(n) < 1e-9 ? 0 : n;
    return String(Number(x.toFixed(4)));
  }

  function remapDendrogramGroup(group, mode, topGap) {
    const paths = [...group.querySelectorAll('path[d]')];
    if (!paths.length) return;

    // 聚类树已在 dendrogramSvg 内按名次+最小间隔排好，这里不再二次重映射
    // （二次映射会造成半边枝条被压掉、列树与矩阵之间出现大空隙）。
    if (group.hasAttribute && group.hasAttribute('data-ssp-tree')) return;
    const firstD = paths[0].getAttribute('d') || '';
    const isTop = TOP_RE.test(firstD);
    const isLeft = !isTop && LEFT_RE.test(firstD);
    if (!isTop && !isLeft) return;

    const parsed = [];
    const axisValues = [];
    for (const path of paths) {
      const d = path.getAttribute('d') || '';
      const m = (isTop ? TOP_RE : LEFT_RE).exec(d);
      if (!m) continue;
      const v = m.slice(1).map(Number);
      parsed.push([path, v]);
      if (isTop) axisValues.push(v[1], v[2], v[4]);
      else axisValues.push(v[0], v[2], v[4]);
    }
    if (!parsed.length || !axisValues.length) return;

    const base = Math.max(...axisValues);
    const root = Math.min(...axisValues);
    const extent = base - root;
    if (!(extent > 0.001)) return;

    const mergeLevels = parsed.map(([ v]) => isTop ? v[2] : v[2]);
    const mapDistance = buildMergeLevelMapper(mergeLevels, base, extent, mode, isTop ? 'top' : 'left');
    const mapAxis = value => {
      const d = (base - value) / extent;
      return base - mapDistance(d) * extent;
    };

    // Move only the TOP dendrogram away from group text/annotation strip.
    // Do not let the root cross the top edge of the SVG.
    const shift = isTop ? Math.min(Math.max(0, Number(topGap) || 0), Math.max(0, root - 3)) : 0;

    for (const [path, v] of parsed) {
      if (isTop) {
        const y1 = mapAxis(v[1]) - shift;
        const ym = mapAxis(v[2]) - shift;
        const y2 = mapAxis(v[4]) - shift;
        path.setAttribute('d', `M ${fmt(v[0])} ${fmt(y1)} V ${fmt(ym)} H ${fmt(v[3])} V ${fmt(y2)}`);
      } else {
        const x1 = mapAxis(v[0]);
        const xm = mapAxis(v[2]);
        const x2 = mapAxis(v[4]);
        path.setAttribute('d', `M ${fmt(x1)} ${fmt(v[1])} H ${fmt(xm)} V ${fmt(v[3])} H ${fmt(x2)}`);
      }
    }
  }

  function forceLabelSizes(root, s) {
    if (!root || !s) return;
    const vars = new Set(((state.gallery.analysis && state.gallery.analysis.vars) || []).map(v => String(v)));
    const samples = new Set((state.gallery.rows || []).map((r, i) => String(r.SampleID || `S${i + 1}`)));
    const correlation = s.heatmapMode === 'correlation';
    const rowSize = Math.max(5, Number(s.heatmapYLabelSize) || 9);
    const colSize = Math.max(6, Number(s.heatmapXLabelSize) || 11);

    root.querySelectorAll('text').forEach(text => {
      // v1.9.144：环形热图的行/环标签由美化面板独立控制字号，这里不再强制改写。
      if (text.closest && text.closest('[data-circular-heatmap]')) return;
      const value = String(text.textContent || '').trim();
      if (!value) return;
      const rotated = /rotate\s*\(/i.test(text.getAttribute('transform') || '');
      if (rotated && (samples.has(value) || (correlation && vars.has(value)))) {
        text.setAttribute('font-size', String(colSize));
      } else if (!rotated && vars.has(value)) {
        text.setAttribute('font-size', String(rowSize));
      }
    });
  }

  function patchSvgFragment(fragment) {
    const s = ensureSettings();
    if (!s || !fragment || typeof DOMParser === 'undefined') return fragment;
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${fragment}</svg>`, 'image/svg+xml');
      if (doc.querySelector('parsererror')) return fragment;
      const root = doc.documentElement;

      // dendrogramSvg() creates one nested <g fill="none" stroke="..."> per tree.
      root.querySelectorAll('g[fill="none"][stroke]').forEach(group => {
        remapDendrogramGroup(group, s.heatmapDendrogramScale, s.heatmapDendrogramLabelGap);
      });

      // Respect the user's row/column font-size settings exactly. This prevents
      // automatic-fit logic from silently shrinking labels below the chosen size.
      forceLabelSizes(root, s);

      const serializer = new XMLSerializer();
      return [...root.childNodes].map(node => serializer.serializeToString(node)).join('');
    } catch (err) {
      console.warn('[SimpleSciPlot heatmap layout patch] SVG post-process failed:', err);
      return fragment;
    }
  }

  // chart-fixes.js loads immediately before template-fixes.js in index.html.
  // Defer installation to the next macrotask so this wrapper is applied AFTER
  // template-fixes.js has finished installing its own heatmap wrappers.
  function installHeatmapV0109() {
    if (typeof window !== 'undefined' && window.__foodlabHeatmapV0109Installed) return;
    if (typeof window !== 'undefined') window.__foodlabHeatmapV0109Installed = true;

    ensureSettings();

    // Wrap only the heatmap renderer; all other chart rendering functions stay untouched.
    if (typeof galleryHeatmap === 'function') {
      const originalGalleryHeatmap = galleryHeatmap;
      galleryHeatmap = function heatmapV0109Layout(W, H) {
        ensureSettings();
        return patchSvgFragment(originalGalleryHeatmap(W, H));
      };
    }

    // Add only dendrogram display controls. Existing font sliders are retained;
    // their values are honoured exactly by forceLabelSizes().
    if (typeof gallerySpecificPropertyHtml === 'function') {
      const previousSpecificPropertyHtml = gallerySpecificPropertyHtml;
      gallerySpecificPropertyHtml = function heatmapV0109Properties(type, id) {
        ensureSettings();
        let html = previousSpecificPropertyHtml(type, id);
        if (type === 'heatmap' && id === 'heatmap-scale') {
          if (typeof gallerySection === 'function' && typeof gSelect === 'function' && typeof gRange === 'function') {
          }
        }
        return html;
      };
    }

    // Remember explicit user font-size choices so the old v0.10.8 default (7 pt)
    // is not forced back to 9 pt after the user deliberately selects 7.
    if (typeof document !== 'undefined') {
      document.addEventListener('input', event => {
        const el = event.target;
        if (!el || !el.dataset) return;
        const s = settings();
        if (!s) return;
        if (el.dataset.gsetting === 'heatmapYLabelSize') s.heatmapV0109UserYLabel = true;
        if (el.dataset.gsetting === 'heatmapXLabelSize') s.heatmapV0109UserXLabel = true;
      }, true);
    }

    console.info(`[SimpleSciPlot Studio ${VERSION}] integrated heatmap layout fix loaded`);
  }

  if (typeof setTimeout === 'function') setTimeout(installHeatmapV0109, 0);
  else installHeatmapV0109();
})();

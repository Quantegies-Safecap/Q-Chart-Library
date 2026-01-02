


export const defaultTheme = {
  background: '#0d1117',
  grid: '#1f2937',
  textPrimary: '#9ca3af',
  textSecondary: '#6b7280',
  candleUp: '#16a34a',
  candleDown: '#ef4444',
  wick: '#e5e7eb',
  line: '#38bdf8',
  footprintAsk: '#fca5a5',
  footprintBid: '#93c5fd',
  heatmapLow: 'rgba(56, 189, 248, 0.08)',
  heatmapHigh: 'rgba(56, 189, 248, 0.7)',
  volumeCandleBuy: '#22c55e',   
  volumeCandleSell: '#ef4444',  
};

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function parseColor(input) {
  if (!input) return { r: 0, g: 0, b: 0, a: 1 };
  if (input.startsWith('#')) {
    const hex = input.replace('#', '');
    const bigint = parseInt(hex.length === 3
      ? hex.split('').map((c) => c + c).join('')
      : hex, 16);
    const len = hex.length === 3 ? 12 : 24;
    const r = (bigint >> (len - 8)) & 255;
    const g = (bigint >> (len - 16)) & 255;
    const b = (bigint >> (len - 24)) & 255;
    return { r, g, b, a: 1 };
  }
  const rgbaMatch = input.match(/rgba?\(([^)]+)\)/i);
  if (rgbaMatch) {
    const parts = rgbaMatch[1].split(',').map((p) => p.trim());
    const [r, g, b, a = 1] = parts.map(Number);
    return { r, g, b, a: Number.isNaN(+a) ? 1 : +a };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}

function mixColors(low, high, t) {
  const a = clamp(t, 0, 1);
  const c1 = parseColor(low);
  const c2 = parseColor(high);
  const r = Math.round(c1.r + (c2.r - c1.r) * a);
  const g = Math.round(c1.g + (c2.g - c1.g) * a);
  const b = Math.round(c1.b + (c2.b - c1.b) * a);
  const alpha = c1.a + (c2.a - c1.a) * a;
  return `rgba(${r},${g},${b},${alpha})`;
}

export const lineStyles = {
  solid: [],
  dashed: [8, 4],
  dotted: [2, 3],
  dashdot: [8, 4, 2, 4],
  longdash: [12, 6],
  shortdash: [4, 4],
};
 
function resolveDashPattern(lineStyle, dash) {
  if (lineStyle && lineStyles[lineStyle]) {
    return lineStyles[lineStyle];
  }
  return dash || [];
}

const indicatorDefaults = {
  hline: { color: '#f59e0b', lineWidth: 1, lineStyle: 'solid', dash: [], labelPosition: 'right', draggable: false, hitTolerance: 8 },
  vline: { color: '#8b5cf6', lineWidth: 1, lineStyle: 'solid', dash: [], labelPosition: 'top' },
  trendline: { color: '#ec4899', lineWidth: 1, lineStyle: 'solid', dash: [], extend: 'none' },
  ray: { color: '#06b6d4', lineWidth: 1, lineStyle: 'solid', dash: [] },
  histogram: { color: '#6366f1', colorUp: '#22c55e', colorDown: '#ef4444', baseline: 0, opacity: 0.85, label: 'Histogram', paneHeight: 80, removable: false },
  volumeProfile: { color: '#3b82f6', side: 'left', width: 0.15, opacity: 0.5 },
  band: { fillColor: 'rgba(59, 130, 246, 0.15)', lineColor: '#3b82f6', lineWidth: 1 },
  marker: { shape: 'circle', color: '#f59e0b', size: 8 },
};

export class Chart {
  constructor(container, options = {}) {
    if (!container) throw new Error('Chart requires a container element');
    this.container = container;
    this.options = options;
    this.priceStep = options.priceStep || 0.01;
    const basePad = options.padding ?? 48;
    this.paddingLeft = options.paddingLeft ?? basePad;
    this.paddingRight = options.paddingRight ?? 64;
    this.paddingTop = options.paddingTop ?? 16;
    this.paddingBottom = options.paddingBottom ?? 28; 
    this.chartType = options.chartType || 'candles'; 
    this.showHeatmap = options.heatmap !== false;
    this.interactions = options.interactions !== false;
    this.lockPriceRange = options.lockPriceRange !== false; 
    this.followNewCandles = options.followNewCandles !== false; 
    this.keepFirstCandleInView = options.keepFirstCandleInView === true; 
    
    this.autoPriceFollow = options.autoPriceFollow !== false; 
    this.autoPriceFollowPadding = options.autoPriceFollowPadding ?? 0.06; 
    this.theme = { ...defaultTheme, ...(options.theme || {}) };
    this.candles = [];
    this.lineSeries = new Map(); 
    this.footprints = new Map(); 
    this.heatmapHistory = []; 
    this.activeHeatmap = new Map(); 
    this.activeFootprint = new Map(); 
    this.indicators = new Map(); 
    this.hoveredIndicator = null; 
    this.draggingIndicator = null; 
    this.hoveredPaneDivider = null; 
    this.draggingPaneDivider = null; 
    this.hoveredPaneClose = null; 
    this.heatmapThreshold = 0; 
    this.invertWheelZoom = options.invertWheelZoom === true; 
    this.wheelZoomInFactor = options.wheelZoomInFactor ?? 0.9; 
    this.wheelZoomOutFactor = options.wheelZoomOutFactor ?? 1.1; 
    this.renderPending = false;
    this.viewStart = 0; 
    this.viewCount = null; 
    this.customPriceRange = null; 
    this.basePriceRange = null; 
    this.dragState = null;

    this._setupContainer();
    this._setupCanvases();
    this._bindResize();
    this._bindWheel();
    this._bindDrag();
    this._bindHover();
    this._requestRender();
  }

  _setupContainer() {
    const style = window.getComputedStyle(this.container);
    if (style.position === 'static') {
      this.container.style.position = 'relative';
    }
    this.container.classList.add('chartlib-container');

    this.resetToLatestButton = document.createElement('button');
    this.resetToLatestButton.type = 'button';
    this.resetToLatestButton.className = 'chartlib-reset-latest';
    this.resetToLatestButton.title = 'Reset chart';
    this.resetToLatestButton.setAttribute('aria-label', 'Reset chart');
    this.resetToLatestButton.textContent = '↻';
    this.resetToLatestButton.style.display = 'none';
    this.resetToLatestButton.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.resetToLatest();
    });
    this.container.appendChild(this.resetToLatestButton);
  }

  _setupCanvases() {
    this.heatmapCanvas = document.createElement('canvas');
    this.overlayCanvas = document.createElement('canvas'); 
    for (const c of [this.heatmapCanvas, this.overlayCanvas]) {
      c.style.position = 'absolute';
      c.style.top = '0';
      c.style.left = '0';
      c.style.width = '100%';
      c.style.height = '100%';
      this.container.appendChild(c);
    }
    
    this.heatmapCanvas.style.pointerEvents = 'none';
    this.overlayCanvas.style.pointerEvents = 'auto';
    this.overlayCanvas.style.cursor = 'grab';
    this.ctxHeatmap = this.heatmapCanvas.getContext('2d');
    this.ctxOverlay = this.overlayCanvas.getContext('2d');
    this._resize();
  }

  _bindResize() {
    this.resizeObserver = new ResizeObserver(() => this._resize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('devicepixelratiochange', () => this._resize());
  }

  _bindWheel() {
    if (!this.interactions) return;
    this._onWheel = (e) => {
      e.preventDefault();
      const rect = this.container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const range = this._getVisibleRange();
      const candleWidth = this._calcCandleWidth(range);
      const plotRight = this.width - this.paddingRight;
      const plotBottom = this.height - this.paddingBottom;
      const onTimeScale = y >= plotBottom;
      const anchorIndex = clamp(
        range.start + (x - this.paddingLeft) / candleWidth,
        0,
        this.candles.length - 1
      );
      const stats = this._calcPriceRange(range);
      const priceAnchor = this._yToPrice(y, stats);
      const anchorRatio = this._yToRatio(y);
      
      const rawDY = Number.isFinite(e.deltaY) ? e.deltaY : 0;
      const legacyWheelDelta = typeof e.wheelDelta === 'number' ? e.wheelDelta : 0; 
      let direction = 0;
      if (rawDY !== 0) direction = Math.sign(rawDY);
      else if (legacyWheelDelta !== 0) direction = -Math.sign(legacyWheelDelta); 
      if (this.invertWheelZoom) direction *= -1;
      if (direction === 0) return;
      const factor = direction < 0 ? this.wheelZoomInFactor : this.wheelZoomOutFactor;

      if (onTimeScale) {
        if (this.keepFirstCandleInView) {
          
          this._zoomTimeKeepStart(factor);
        } else {
          this.zoomTime(factor, anchorIndex);
          if (e.deltaX) this.panTime(e.deltaX / candleWidth);
        }
      } else {
        this.zoomPrice(factor, priceAnchor, anchorRatio);
        if (e.deltaX) this.panTime(e.deltaX / candleWidth);
      }
    };
    this.overlayCanvas.addEventListener('wheel', this._onWheel, { passive: false });
  }

  _zoomTimeKeepStart(factor) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    const total = this.candles.length || 1;
    const range = this._getVisibleRange();
    const newCount = clamp(Math.round(range.count * factor), 1, total);
    this.viewStart = 0;
    this.viewCount = newCount;
    this._requestRender();
  }
 
  setInvertWheelZoom(invert) {
    this.invertWheelZoom = !!invert;
    return this;
  }

  destroy() {
    this.resizeObserver?.disconnect();
    window.removeEventListener('devicepixelratiochange', this._resize);
    if (this._onWheel) {
      this.overlayCanvas.removeEventListener('wheel', this._onWheel);
    }
    if (this._onPointerDown) {
      this.overlayCanvas.removeEventListener('pointerdown', this._onPointerDown);
    }
    if (this._onHoverMove) {
      this.overlayCanvas.removeEventListener('pointermove', this._onHoverMove);
    }
    if (this._onPointerLeave) {
      this.overlayCanvas.removeEventListener('pointerleave', this._onPointerLeave);
    }
    this.resetToLatestButton?.remove();
  }
 
  _isLatestCandleHorizontallyVisible(visibleRange) {
    const lastIdx = this.candles.length - 1;
    if (lastIdx < 0) return true;
    return lastIdx >= visibleRange.start && lastIdx < visibleRange.end;
  }
 
  _isLatestCandleVerticallyVisible(stats) {
    const last = this.getLastCandle?.();
    if (!last || !stats) return true;
    const tol = (stats.maxP - stats.minP || 1) * 0.002; 
    return last.high <= stats.maxP + tol && last.low >= stats.minP - tol;
  }
 
  _updateResetToLatestButton(visibleRange, stats) {
    if (!this.resetToLatestButton) return;
    const horiz = this._isLatestCandleHorizontallyVisible(visibleRange);
    const vert = this._isLatestCandleVerticallyVisible(stats);
    const show = !(horiz && vert);
    this.resetToLatestButton.style.display = show ? 'block' : 'none';
  }
 
  resetToLatest() {
    const total = this.candles.length || 1;
    const count = clamp(Math.round(this.viewCount ?? total), 1, total);
    this.viewCount = count;
    this.viewStart = Math.max(0, total - count);
    this.resetPriceRange?.();
    this._requestRender();
    return this;
  }

  _bindDrag() {
    if (!this.interactions) return;
    this._onPointerDown = (e) => {
      const rect = this.container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const range = this._getVisibleRange();
      const stats = this._calcPriceRange(range);

      const hitClose = this._hitTestPaneClose(x, y);
      if (hitClose) {
        const indicator = this.indicators.get(hitClose.id);
        
        this.removeIndicator(hitClose.id);
        if (indicator && typeof indicator.onRemove === 'function') {
          indicator.onRemove({ id: hitClose.id, indicator });
        }
        return;
      }
  
      const hitDivider = this._hitTestPaneDivider(x, y);
      if (hitDivider) {
        const paneInfo = this._getPaneDividerInfo(hitDivider.id);
        this.draggingPaneDivider = {
          id: hitDivider.id,
          startY: y,
          startHeight: paneInfo.height,
          minHeight: 30,
          maxHeight: 200,
        };
        this.overlayCanvas.style.cursor = 'row-resize';
        window.addEventListener('pointermove', this._onPaneDividerDrag);
        window.addEventListener('pointerup', this._onPaneDividerDrop);
        window.addEventListener('pointercancel', this._onPaneDividerDrop);
        return;
      }
  
      const hitIndicator = this._hitTestDraggableIndicator(x, y, stats);
      if (hitIndicator) {
        const indicator = this.indicators.get(hitIndicator);
        this.draggingIndicator = {
          id: hitIndicator,
          startPrice: indicator.price,
          startY: y,
          stats,
        };
        this.overlayCanvas.style.cursor = 'ns-resize';
        window.addEventListener('pointermove', this._onIndicatorDrag);
        window.addEventListener('pointerup', this._onIndicatorDrop);
        window.addEventListener('pointercancel', this._onIndicatorDrop);
        return; 
      }
   
      this.dragState = {
        startX: e.clientX,
        startY: e.clientY,
        startViewStart: this.viewStart,
        startPriceMin: this.customPriceRange ? this.customPriceRange.min : stats.minP,
        startPriceMax: this.customPriceRange ? this.customPriceRange.max : stats.maxP,
        candleWidth: this._calcCandleWidth(range),
        stats,
      };
      this.overlayCanvas.style.cursor = 'grabbing';
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
      window.addEventListener('pointercancel', this._onPointerUp);
    };

    this._onPointerMove = (e) => {
      if (!this.dragState) return;
      const dx = e.clientX - this.dragState.startX;
      const dy = e.clientY - this.dragState.startY;
      
      const deltaCandles = -dx / this.dragState.candleWidth;
      this.viewStart = clamp(
        this.dragState.startViewStart + deltaCandles,
        0,
        Math.max(0, (this.candles.length || 1) - (this.viewCount ?? (this.candles.length || 1)))
      );
      
      const span = this.dragState.startPriceMax - this.dragState.startPriceMin;
      const h = this._plotHeight();
      if (span > 0 && h > 0) {
        const deltaPrice = (dy / h) * span;
        this.customPriceRange = {
          min: this.dragState.startPriceMin + deltaPrice,
          max: this.dragState.startPriceMax + deltaPrice,
        };
      }
      this._requestRender();
    };

    this._onPointerUp = () => {
      this.dragState = null;
      this.overlayCanvas.style.cursor = this.hoveredIndicator ? 'ns-resize' : 'grab';
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);
    };
   
    this._onIndicatorDrag = (e) => {
      if (!this.draggingIndicator) return;
      const rect = this.container.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const stats = this.draggingIndicator.stats;
      const newPrice = this._yToPrice(y, stats);
      
      const indicator = this.indicators.get(this.draggingIndicator.id);
      if (indicator) {
        indicator.price = newPrice;
        
        if (typeof indicator.onDrag === 'function') {
          indicator.onDrag({ id: this.draggingIndicator.id, price: newPrice, indicator });
        }
        this._requestRender();
      }
    };

    this._onIndicatorDrop = (e) => {
      if (this.draggingIndicator) {
        const indicator = this.indicators.get(this.draggingIndicator.id);
        if (indicator && typeof indicator.onDrop === 'function') {
          indicator.onDrop({ 
            id: this.draggingIndicator.id, 
            price: indicator.price,
            startPrice: this.draggingIndicator.startPrice,
            indicator 
          });
        }
      }
      this.draggingIndicator = null;
      this.overlayCanvas.style.cursor = this.hoveredIndicator ? 'ns-resize' : 'grab';
      window.removeEventListener('pointermove', this._onIndicatorDrag);
      window.removeEventListener('pointerup', this._onIndicatorDrop);
      window.removeEventListener('pointercancel', this._onIndicatorDrop);
      this._requestRender();
    };
   
    this._onPaneDividerDrag = (e) => {
      if (!this.draggingPaneDivider) return;
      const rect = this.container.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const deltaY = y - this.draggingPaneDivider.startY;
      
      
      const newHeight = clamp(
        this.draggingPaneDivider.startHeight - deltaY,
        this.draggingPaneDivider.minHeight,
        this.draggingPaneDivider.maxHeight
      );
         
      if (this.draggingPaneDivider.id === 'main') {
        
        const histograms = this._getHistogramIndicators();
        if (histograms.length > 0) {
          histograms[0].indicator.paneHeight = newHeight;
        }
      } else {
        const indicator = this.indicators.get(this.draggingPaneDivider.id);
        if (indicator) {
          indicator.paneHeight = newHeight;
        }
      }
      
      this._requestRender();
    };

    this._onPaneDividerDrop = () => {
      this.draggingPaneDivider = null;
      this._updateCursor();
      window.removeEventListener('pointermove', this._onPaneDividerDrag);
      window.removeEventListener('pointerup', this._onPaneDividerDrop);
      window.removeEventListener('pointercancel', this._onPaneDividerDrop);
      this._requestRender();
    };

    this.overlayCanvas.addEventListener('pointerdown', this._onPointerDown);
  }

  _bindHover() {
    if (!this.interactions) return;

    this._onHoverMove = (e) => {
      
      if (this.dragState || this.draggingIndicator || this.draggingPaneDivider) return;

      const rect = this.container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const range = this._getVisibleRange();
      const stats = this._calcPriceRange(range);
    
      const hitClose = this._hitTestPaneClose(x, y);
      if (hitClose?.id !== this.hoveredPaneClose?.id) {
        this.hoveredPaneClose = hitClose;
        if (hitClose) {
          this.hoveredPaneDivider = null;
          this.hoveredIndicator = null;
          this._updateCursor();
          this._requestRender();
          return;
        }
      }
      if (hitClose) return;

      const hitDivider = this._hitTestPaneDivider(x, y);
      if (hitDivider !== this.hoveredPaneDivider?.id) {
        this.hoveredPaneDivider = hitDivider;
        if (hitDivider) {
          this.hoveredIndicator = null;
          this.hoveredPaneClose = null;
          this.overlayCanvas.style.cursor = 'row-resize';
          this._requestRender();
          return;
        }
      }
      if (hitDivider) return;
   
      const hitIndicator = this._hitTestDraggableIndicator(x, y, stats);
      
      if (hitIndicator !== this.hoveredIndicator) {
        this.hoveredIndicator = hitIndicator;
        this._updateCursor();
        this._requestRender();
      }
    };

    this.overlayCanvas.addEventListener('pointermove', this._onHoverMove);

    this._onPointerLeave = () => {
      if ((this.hoveredIndicator || this.hoveredPaneDivider || this.hoveredPaneClose) && !this.draggingIndicator && !this.draggingPaneDivider) {
        this.hoveredIndicator = null;
        this.hoveredPaneDivider = null;
        this.hoveredPaneClose = null;
        this.overlayCanvas.style.cursor = 'grab';
        this._requestRender();
      }
    };
    this.overlayCanvas.addEventListener('pointerleave', this._onPointerLeave);
  }

  _updateCursor() {
    if (this.hoveredPaneClose) {
      this.overlayCanvas.style.cursor = 'pointer';
    } else if (this.hoveredPaneDivider) {
      this.overlayCanvas.style.cursor = 'row-resize';
    } else if (this.hoveredIndicator) {
      this.overlayCanvas.style.cursor = 'ns-resize';
    } else {
      this.overlayCanvas.style.cursor = 'grab';
    }
  }

  _hitTestPaneDivider(x, y) {
    
    if (x < this.paddingLeft || x > this.width - this.paddingRight) return null;

    const tolerance = 6;
    const mainPlotBottom = this.paddingTop + this._plotHeight();
    const histograms = this._getHistogramIndicators();
    
    if (histograms.length === 0) return null;

    const firstDividerY = mainPlotBottom + 4; 
    if (Math.abs(y - firstDividerY) <= tolerance) {
      return { id: histograms[0].id, y: firstDividerY };
    }

    let paneTop = mainPlotBottom + 8;
    for (let i = 0; i < histograms.length; i++) {
      const paneHeight = histograms[i].indicator.paneHeight || 80;
      paneTop += paneHeight;
      
      if (i < histograms.length - 1) {
        const dividerY = paneTop + 4; 
        if (Math.abs(y - dividerY) <= tolerance) {
          return { id: histograms[i + 1].id, y: dividerY };
        }
        paneTop += 8; 
      }
    }

    return null;
  }

  _getPaneDividerInfo(id) {
    const indicator = this.indicators.get(id);
    if (indicator) {
      return { height: indicator.paneHeight || 80 };
    }
    return { height: 80 };
  }

  _getHistogramIndicators() {
    const histograms = [];
    for (const [id, indicator] of this.indicators.entries()) {
      if (indicator.type === 'histogram') {
        histograms.push({ id, indicator });
      }
    }
    return histograms;
  }

  _hitTestPaneClose(x, y) {
    const histograms = this._getHistogramIndicators();
    if (!histograms.length) return null;

    const plotLeft = this.paddingLeft;
    const plotRight = this.width - this.paddingRight;
    if (x < plotLeft || x > plotRight) return null;

    const closeSize = 14;
    const closeX = plotRight - closeSize - 4;

    const mainPlotBottom = this.paddingTop + this._plotHeight();
    let paneOffset = 0;
    for (const { id, indicator } of histograms) {
      if (!indicator?.removable) {
        paneOffset += (indicator?.paneHeight || 80) + 8;
        continue;
      }

      const paneHeight = indicator.paneHeight || 80;
      const paneTop = mainPlotBottom + paneOffset + 8;
      const closeY = paneTop + 4;

      if (x >= closeX && x <= closeX + closeSize && y >= closeY && y <= closeY + closeSize) {
        return { id };
      }

      paneOffset += paneHeight + 8;
    }

    return null;
  }

  _hitTestDraggableIndicator(x, y, stats) {
    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();

    if (x < this.paddingLeft || x > this.width - this.paddingRight) return null;

    for (const [id, indicator] of this.indicators.entries()) {
      if (indicator.type !== 'hline' || !indicator.draggable) continue;

      const lineY = this.paddingTop + ((stats.maxP - indicator.price) / range) * h;
      const tolerance = indicator.hitTolerance || 8;

      if (Math.abs(y - lineY) <= tolerance) {
        return id;
      }
    }
    return null;
  }

  setTheme(overrides = {}) {
    this.theme = { ...this.theme, ...overrides };
    this._requestRender();
  }

  setChartType(type) {
    if (!['candles', 'line', 'footprint', 'volumeCandle'].includes(type)) throw new Error('Unsupported chart type');
    this.chartType = type;
    this._requestRender();
  }

  setHeatmapThreshold(threshold) {
    this.heatmapThreshold = clamp(threshold, 0, 1);
    this._requestRender();
    return this;
  }

  getHeatmapThreshold() {
    return this.heatmapThreshold;
  }

  setCandles(candles) {
    this.candles = Array.isArray(candles) ? candles.slice() : [];
    this.heatmapHistory = new Array(this.candles.length).fill(null);
    this.activeHeatmap = new Map();
    if (this.viewCount === null) this.viewCount = this.candles.length;
    this.customPriceRange = null;
    this.basePriceRange = null;
    this._requestRender();
  }

  addLineSeries(id, points = []) {
    this.lineSeries.set(id, points);
    this._requestRender();
  }

  setFootprints(id, data = []) {
    this.footprints.set(id, data);
    this._requestRender();
  }

  addIndicator(id, config) {
    const type = config.type;
    if (!type || !indicatorDefaults[type]) {
      throw new Error(`Invalid indicator type: ${type}. Valid types: ${Object.keys(indicatorDefaults).join(', ')}`);
    }
    this.indicators.set(id, { ...indicatorDefaults[type], ...config });
    this._requestRender();
    return this;
  }

  removeIndicator(id) {
    this.indicators.delete(id);
    this._requestRender();
    return this;
  }

  clearIndicators() {
    this.indicators.clear();
    this._requestRender();
    return this;
  }

  getIndicator(id) {
    return this.indicators.get(id);
  }

  updateIndicatorData(id, data) {
    const indicator = this.indicators.get(id);
    if (indicator) {
      indicator.data = data;
      this._requestRender();
    }
    return this;
  }

  addHLine(id, price, options = {}) {
    return this.addIndicator(id, { type: 'hline', price, ...options });
  }

  addDraggableHLine(id, price, options = {}) {
    return this.addIndicator(id, { 
      type: 'hline', 
      price, 
      draggable: true,
      ...options 
    });
  }

  addVLine(id, index, options = {}) {
    return this.addIndicator(id, { type: 'vline', index, ...options });
  }

  addTrendLine(id, from, to, options = {}) {
    return this.addIndicator(id, { type: 'trendline', from, to, ...options });
  }

  addHistogram(id, data, options = {}) {
    return this.addIndicator(id, { type: 'histogram', data, ...options });
  }

  addVolumeProfile(id, data = 'auto', options = {}) {
    return this.addIndicator(id, { type: 'volumeProfile', data, ...options });
  }

  addBand(id, upper, lower, options = {}) {
    return this.addIndicator(id, { type: 'band', upper, lower, ...options });
  }

  addMarker(id, index, price, options = {}) {
    return this.addIndicator(id, { type: 'marker', index, price, ...options });
  }

  getLastCandle() {
    return this.candles[this.candles.length - 1];
  }

  startNewCandle(candle) {
    if (this.candles.length) {
      const idx = this.candles.length - 1;
      this.heatmapHistory[idx] = this.activeHeatmap;
      
      if (this.activeFootprint.size > 0) {
        this._commitActiveFootprint(idx);
      }
    }
    this.candles.push(candle);
    this.activeHeatmap = new Map();
    this.activeFootprint = new Map();
    if (this.viewCount === null) this.viewCount = this.candles.length;
    if (this.followNewCandles && this.viewCount !== null && !this.keepFirstCandleInView) {
      this.viewStart = Math.max(0, this.candles.length - this.viewCount);
    }
    this._requestRender();
  }

  _commitActiveFootprint(candleIndex) {
    
    let fpId = null;
    for (const [id, data] of this.footprints.entries()) {
      fpId = id;
      break;
    }
    
    if (!fpId) {
      
      fpId = '_live';
      this.footprints.set(fpId, []);
    }
    
    const fpData = this.footprints.get(fpId);
    const candle = this.candles[candleIndex];
      
    const nodes = Array.from(this.activeFootprint.values());
      
    while (fpData.length <= candleIndex) {
      fpData.push({ time: fpData.length, nodes: [] });
    }
    
    fpData[candleIndex] = {
      time: candle?.time ?? candleIndex,
      nodes: nodes
    };
  }

  ingestTrade({ price, volume = 1, side }) {
    if (!this.candles.length) return;
    const bucket = this._priceToBucket(price);
    if (this.showHeatmap) {
      const prev = this.activeHeatmap.get(bucket) || 0;
      this.activeHeatmap.set(bucket, prev + volume);
    }
    
    const last = this.getLastCandle();
    last.high = Math.max(last.high, price);
    last.low = Math.min(last.low, price);
    last.close = price;
    last.volume = (last.volume || 0) + volume;
    
    if (side === 'buy') {
      last.buyVolume = (last.buyVolume || 0) + volume;
    } else if (side === 'sell') {
      last.sellVolume = (last.sellVolume || 0) + volume;
    } 
    
    this._updateActiveFootprint(bucket, volume, side);
    
    this._requestRender();
  }
 
  _updateActiveFootprint(bucket, volume, side) {
    
    if (!this.activeFootprint) {
      this.activeFootprint = new Map();
    }
    
    let node = this.activeFootprint.get(bucket);
    if (!node) {
      node = { price: bucket, bid: 0, ask: 0 };
      this.activeFootprint.set(bucket, node);
    }
    
    if (side === 'buy') {
      node.ask += volume; 
    } else if (side === 'sell') {
      node.bid += volume; 
    } else {
      
      node.bid += volume / 2;
      node.ask += volume / 2;
    }
  }

  _priceToBucket(price) {
    const step = this.priceStep;
    return Math.round(price / step) * step;
  }

  _bucketToY(bucket, minP, maxP, height) {
    const range = maxP - minP || 1;
    const plotH = this._plotHeight();
    return this.paddingTop + ((maxP - bucket) / range) * plotH;
  }

  _indexToX(i, candleWidth) {
    return this.paddingLeft + i * candleWidth;
  }

  _currentPrice() {
    const last = this.getLastCandle?.();
    return last ? last.close : null;
  }

  _getVisibleRange() {
    const total = this.candles.length || 1;
    const count = clamp(Math.round(this.viewCount ?? total), 1, total);
    const maxStart = Math.max(0, total - count);
    const start = clamp(Math.round(this.viewStart), 0, maxStart);
    return { start, end: start + count, count };
  }

  setTimeWindow(startIndex, endIndex) {
    const total = this.candles.length || 1;
    const start = clamp(Math.round(startIndex), 0, total - 1);
    const end = clamp(Math.round(endIndex), start + 1, total);
    this.viewStart = start;
    this.viewCount = end - start;
    this._requestRender();
  }

  panTime(delta) {
    if (!Number.isFinite(delta)) return;
    const count = (this.viewCount ?? this.candles.length) || 1;
    this.viewStart = clamp(this.viewStart + delta, 0, Math.max(0, (this.candles.length || 1) - count));
    this._requestRender();
  }

  zoomTime(factor, anchorIndex = null) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    const total = this.candles.length || 1;
    const range = this._getVisibleRange();
    const anchor = anchorIndex ?? range.start + range.count / 2;
    const newCount = clamp(Math.round(range.count * factor), 1, total);
    const rel = anchor - range.start;
    const relRatio = rel / range.count;
    let newStart = anchor - relRatio * newCount;
    newStart = clamp(newStart, 0, Math.max(0, total - newCount));
    this.viewStart = newStart;
    this.viewCount = newCount;
    this._requestRender();
  }

  setPriceRange(min, max) {
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return;
    this.customPriceRange = { min, max };
    this._requestRender();
  }

  resetPriceRange() {
    this.customPriceRange = null;
    this.basePriceRange = null;
    this._requestRender();
  }

  zoomPrice(factor, anchorPrice = null, anchorRatio = null) {
    const stats = this._calcPriceRange(this._getVisibleRange());
    const range = stats.maxP - stats.minP || 1;
    const ratio = anchorRatio !== null ? clamp(anchorRatio, 0, 1) : 0.5;
    const anchor = anchorPrice ?? (stats.maxP - ratio * range);
    const newRange = clamp(range * factor, this.priceStep * 2, range * 100);
    const newMax = anchor + ratio * newRange;
    const newMin = newMax - newRange;
    this.customPriceRange = { min: newMin, max: newMax };
    this._requestRender();
  }

  _yToPrice(y, stats) {
    const h = this._plotHeight();
    const t = clamp((y - this.paddingTop) / h, 0, 1);
    return stats.maxP - t * (stats.maxP - stats.minP);
  }

  _yToRatio(y) {
    const h = this._plotHeight();
    return clamp((y - this.paddingTop) / h, 0, 1);
  }

  _plotWidth() {
    return this.width - this.paddingLeft - this.paddingRight;
  }

  _plotHeight() {
    return this.height - this.paddingTop - this.paddingBottom - this._getHistogramPaneHeight();
  }

  _getHistogramPaneHeight() {
    let totalHeight = 0;
    for (const [, indicator] of this.indicators.entries()) {
      if (indicator.type === 'histogram') {
        totalHeight += (indicator.paneHeight || 80) + 8; 
      }
    }
    return totalHeight;
  }

  _hasHistograms() {
    for (const [, indicator] of this.indicators.entries()) {
      if (indicator.type === 'histogram') return true;
    }
    return false;
  }

  _resize() {
    const rect = this.container.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    const dpr = window.devicePixelRatio || 1;
    for (const c of [this.heatmapCanvas, this.overlayCanvas]) {
      c.width = rect.width * dpr;
      c.height = rect.height * dpr;
      c.style.width = `${rect.width}px`;
      c.style.height = `${rect.height}px`;
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this._requestRender();
  }

  _requestRender() {
    if (this.renderPending) return;
    this.renderPending = true;
    requestAnimationFrame(() => {
      this.renderPending = false;
      this._render();
    });
  }

  _render() {
    const ctxH = this.ctxHeatmap;
    const ctxO = this.ctxOverlay;
    if (!ctxH || !ctxO) return;
    ctxH.clearRect(0, 0, this.width, this.height);
    ctxO.clearRect(0, 0, this.width, this.height);

    ctxH.fillStyle = this.theme.background;
    ctxH.fillRect(0, 0, this.width, this.height);

    const visibleRange = this._getVisibleRange();
    const stats = this._calcPriceRange(visibleRange);
    const adjustedStats = this._autoFollowPrice(stats);
    this._updateResetToLatestButton(visibleRange, adjustedStats);
    const candleWidth = this._calcCandleWidth(visibleRange);
    
    ctxH.save();
    ctxH.beginPath();
    ctxH.rect(this.paddingLeft, this.paddingTop, this._plotWidth(), this._plotHeight());
    ctxH.clip();
    if (this.showHeatmap) {
      this._drawHeatmap(ctxH, adjustedStats, candleWidth, visibleRange);
    }
    ctxH.restore();
    
    ctxO.save();
    ctxO.beginPath();
    ctxO.rect(this.paddingLeft, this.paddingTop, this._plotWidth(), this._plotHeight());
    ctxO.clip();
    this._drawGrid(ctxO, adjustedStats, candleWidth, visibleRange);
    
    this._drawIndicatorsBehind(ctxO, adjustedStats, candleWidth, visibleRange);

    if (this.chartType === 'candles') {
      this._drawCandles(ctxO, adjustedStats, candleWidth, visibleRange);
    } else if (this.chartType === 'line') {
      this._drawPriceLine(ctxO, adjustedStats, candleWidth, visibleRange);
    } else if (this.chartType === 'footprint') {
      this._drawFootprintBars(ctxO, adjustedStats, candleWidth, visibleRange);
    } else if (this.chartType === 'volumeCandle') {
      this._drawVolumeCandles(ctxO, adjustedStats, candleWidth, visibleRange);
    }
    this._drawLines(ctxO, adjustedStats, candleWidth, visibleRange);
    this._drawIndicators(ctxO, adjustedStats, candleWidth, visibleRange);
    ctxO.restore();

    this._drawAxisBackgrounds(ctxO);
    this._drawPriceAxis(ctxO, adjustedStats);
    this._drawTimeAxis(ctxO, adjustedStats, candleWidth, visibleRange);
    this._drawHistogramPanes(ctxO, candleWidth, visibleRange);
  }

  _autoFollowPrice(stats) {
    if (!this.autoPriceFollow) return stats;
    const last = this.getLastCandle?.();
    if (!last) return stats;

    const span = (stats.maxP - stats.minP) || 1;
    const pad = Math.max(this.priceStep * 2, span * clamp(this.autoPriceFollowPadding, 0, 0.5));

    let minP = stats.minP;
    let maxP = stats.maxP;

    const needsUp = last.high > maxP - pad;
    const needsDown = last.low < minP + pad;

    if (!needsUp && !needsDown) return stats;

    if (needsUp && !needsDown) {
      maxP = last.high + pad;
      minP = maxP - span;
    } else if (needsDown && !needsUp) {
      minP = last.low - pad;
      maxP = minP + span;
    } else {
      
      minP = Math.min(minP, last.low - pad);
      maxP = Math.max(maxP, last.high + pad);
    }

    this.customPriceRange = { min: minP, max: maxP };
    return { minP, maxP };
  }

  _calcPriceRange(visibleRange) {
    if (this.customPriceRange) return { minP: this.customPriceRange.min, maxP: this.customPriceRange.max };
    if (this.lockPriceRange && this.basePriceRange) return { ...this.basePriceRange };

    const computed = this._computeAutoPriceRange(visibleRange);
    if (this.lockPriceRange && !this.basePriceRange) {
      this.basePriceRange = { ...computed };
    }
    return computed;
  }

  _computeAutoPriceRange(visibleRange) {
    let minP = Infinity;
    let maxP = -Infinity;
    for (let i = visibleRange.start; i < visibleRange.end; i++) {
      const c = this.candles[i];
      if (!c) continue;
      minP = Math.min(minP, c.low);
      maxP = Math.max(maxP, c.high);
    }
    if (this.candles.length && visibleRange.end >= this.candles.length) {
      const activeKeys = [...this.activeHeatmap.keys()];
      if (activeKeys.length) {
        minP = Math.min(minP, Math.min(...activeKeys));
        maxP = Math.max(maxP, Math.max(...activeKeys));
      }
    }
    if (minP === Infinity) {
      minP = 0;
      maxP = 1;
    }
    const pad = (maxP - minP || 1) * 0.05;
    return { minP: minP - pad, maxP: maxP + pad };
  }

  _calcCandleWidth(visibleRange) {
    const n = Math.max(visibleRange.count, 1);
    return this._plotWidth() / n;
  }

  _drawGrid(ctx, stats, candleWidth, visibleRange) {
    ctx.save();
    ctx.strokeStyle = this.theme.grid;
    ctx.lineWidth = 1;
    const horizontalLines = 6;
    for (let i = 0; i <= horizontalLines; i++) {
      const y = this.paddingTop + (this._plotHeight() / horizontalLines) * i;
      ctx.beginPath();
      ctx.moveTo(this.paddingLeft, y);
      ctx.lineTo(this.width - this.paddingRight, y);
      ctx.stroke();
    }

    const verticalEvery = Math.max(1, Math.floor(visibleRange.count / 8));
    for (let i = visibleRange.start; i < visibleRange.end; i += verticalEvery) {
      const x = this._indexToX(i - visibleRange.start, candleWidth) + candleWidth / 2;
      ctx.beginPath();
      ctx.moveTo(x, this.paddingTop);
      ctx.lineTo(x, this.height - this.paddingBottom);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawAxisBackgrounds(ctx) {
    ctx.save();
    ctx.fillStyle = this.theme.background;
    
    ctx.fillRect(this.width - this.paddingRight, 0, this.paddingRight, this.height);
    
    ctx.fillRect(0, this.height - this.paddingBottom, this.width, this.paddingBottom);
    ctx.restore();
  }

  _drawPriceAxis(ctx, stats) {
    ctx.save();
    ctx.fillStyle = this.theme.textSecondary;
    ctx.font = '12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    const horizontalLines = 6;
    for (let i = 0; i <= horizontalLines; i++) {
      const y = this.paddingTop + (this._plotHeight() / horizontalLines) * i;
      const price = stats.maxP - ((stats.maxP - stats.minP) / horizontalLines) * i;
      ctx.fillText(price.toFixed(2), this.width - this.paddingRight + 4, y + 4);
    }
    ctx.restore();
  }

  _drawTimeAxis(ctx, stats, candleWidth, visibleRange) {
    ctx.save();
    ctx.fillStyle = this.theme.textSecondary;
    ctx.font = '12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    const labelEvery = Math.max(1, Math.floor(visibleRange.count / 6));
    for (let i = visibleRange.start; i < visibleRange.end; i += labelEvery) {
      const c = this.candles[i];
      const label = c?.time ?? i;
      const x = this._indexToX(i - visibleRange.start, candleWidth) + candleWidth / 2;
      ctx.fillText(String(label), x, this.height - 8);
    }
    ctx.restore();
  }

  _drawHeatmap(ctx, stats, candleWidth, visibleRange) {
    ctx.save();
    const maxVol = this._maxHeatmapVolume();
    const height = this.height;
    const threshold = this.heatmapThreshold;
    const minVolume = maxVol * threshold; 

    const drawBins = (bins, candleIndex) => {
      if (!bins) return;
      for (const [bucket, volume] of bins.entries()) {
        if (volume <= 0) continue;
        
        if (volume < minVolume) continue;
        
        const t = clamp(volume / maxVol, 0, 1);
        ctx.fillStyle = mixColors(this.theme.heatmapLow, this.theme.heatmapHigh, t);
        const x = this._indexToX(candleIndex - visibleRange.start, candleWidth);
        const y = this._bucketToY(bucket, stats.minP, stats.maxP, height);
        const yNext = this._bucketToY(bucket - this.priceStep, stats.minP, stats.maxP, height);
        const h = Math.max(1, yNext - y);
        ctx.fillRect(x, y, candleWidth, h);
      }
    };

    this.heatmapHistory.forEach((bins, idx) => {
      if (idx < visibleRange.start || idx >= visibleRange.end) return;
      drawBins(bins, idx);
    });
    
    if (this.candles.length) {
      const idx = this.candles.length - 1;
      if (idx >= visibleRange.start && idx < visibleRange.end) {
        drawBins(this.activeHeatmap, idx);
      }
    }
    ctx.restore();
  }

  _maxHeatmapVolume() {
    let maxVol = 1;
    const scan = (bins) => {
      if (!bins) return;
      for (const v of bins.values()) maxVol = Math.max(maxVol, v);
    };
    this.heatmapHistory.forEach(scan);
    scan(this.activeHeatmap);
    return maxVol;
  }

  _drawCandles(ctx, stats, candleWidth, visibleRange) {
    ctx.save();
    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    for (let i = visibleRange.start; i < visibleRange.end; i++) {
      const c = this.candles[i];
      if (!c) continue;
      const x = this._indexToX(i - visibleRange.start, candleWidth);
      const openY = this.paddingTop + ((stats.maxP - c.open) / range) * h;
      const closeY = this.paddingTop + ((stats.maxP - c.close) / range) * h;
      const highY = this.paddingTop + ((stats.maxP - c.high) / range) * h;
      const lowY = this.paddingTop + ((stats.maxP - c.low) / range) * h;
      const isUp = c.close >= c.open;
      ctx.strokeStyle = this.theme.wick;
      ctx.beginPath();
      ctx.moveTo(x + candleWidth / 2, highY);
      ctx.lineTo(x + candleWidth / 2, lowY);
      ctx.stroke();

      ctx.fillStyle = isUp ? this.theme.candleUp : this.theme.candleDown;
      const bodyY = isUp ? closeY : openY;
      const bodyH = Math.max(2, Math.abs(closeY - openY));
      ctx.fillRect(x + candleWidth * 0.2, bodyY, candleWidth * 0.6, bodyH);
    }
    ctx.restore();
  }

  _drawVolumeCandles(ctx, stats, candleWidth, visibleRange) {
    ctx.save();
    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    
    
    const buyColor = this.theme.volumeCandleBuy || this.theme.candleUp;
    const sellColor = this.theme.volumeCandleSell || this.theme.candleDown;
    const wickColor = this.theme.wick;
    
    for (let i = visibleRange.start; i < visibleRange.end; i++) {
      const c = this.candles[i];
      if (!c) continue;
      
      const x = this._indexToX(i - visibleRange.start, candleWidth);
      const openY = this.paddingTop + ((stats.maxP - c.open) / range) * h;
      const closeY = this.paddingTop + ((stats.maxP - c.close) / range) * h;
      const highY = this.paddingTop + ((stats.maxP - c.high) / range) * h;
      const lowY = this.paddingTop + ((stats.maxP - c.low) / range) * h;
      
      let buyVol = c.buyVolume;
      let sellVol = c.sellVolume;
      
      if (buyVol === undefined || sellVol === undefined) {
        const totalVol = c.volume || 1;
        const isUp = c.close >= c.open;
        
        const priceRange = c.high - c.low || 1;
        const closePosition = (c.close - c.low) / priceRange; 
        buyVol = totalVol * (0.3 + closePosition * 0.4); 
        sellVol = totalVol - buyVol;
      }
      
      const totalVol = buyVol + sellVol || 1;
      const buyRatio = buyVol / totalVol;
      const sellRatio = sellVol / totalVol;
      
      const bodyLeft = x + candleWidth * 0.15;
      const bodyWidth = candleWidth * 0.7;
      const bodyY = Math.min(openY, closeY);
      const bodyH = Math.max(2, Math.abs(closeY - openY));
      
      const buyWidth = bodyWidth * buyRatio;
      const sellWidth = bodyWidth * sellRatio;
      
      ctx.strokeStyle = wickColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + candleWidth / 2, highY);
      ctx.lineTo(x + candleWidth / 2, lowY);
      ctx.stroke();
      
      ctx.fillStyle = buyColor;
      ctx.fillRect(bodyLeft, bodyY, buyWidth, bodyH);
      
      ctx.fillStyle = sellColor;
      ctx.fillRect(bodyLeft + buyWidth, bodyY, sellWidth, bodyH);
      
      ctx.strokeStyle = this.theme.background;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bodyLeft + buyWidth, bodyY);
      ctx.lineTo(bodyLeft + buyWidth, bodyY + bodyH);
      ctx.stroke();
      
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 0.5;
      ctx.strokeRect(bodyLeft, bodyY, bodyWidth, bodyH);
    }
    ctx.restore();
  }

  _drawPriceLine(ctx, stats, candleWidth, visibleRange) {
    ctx.save();
    ctx.strokeStyle = this.theme.line;
    ctx.lineWidth = 2;
    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    ctx.beginPath();
    let started = false;
    for (let i = visibleRange.start; i < visibleRange.end; i++) {
      const c = this.candles[i];
      if (!c) continue;
      const x = this._indexToX(i - visibleRange.start, candleWidth) + candleWidth / 2;
      const y = this.paddingTop + ((stats.maxP - c.close) / range) * h;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawLines(ctx, stats, candleWidth, visibleRange) {
    ctx.save();
    ctx.lineWidth = 2;
    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    for (const [, series] of this.lineSeries.entries()) {
      if (!series?.length) continue;
      ctx.strokeStyle = this.theme.line;
      ctx.beginPath();
      let started = false;
      series.forEach((pt, idx) => {
        if (idx < visibleRange.start || idx >= visibleRange.end) return;
        const x = this._indexToX(idx - visibleRange.start, candleWidth) + candleWidth / 2;
        const y = this.paddingTop + ((stats.maxP - pt.value) / range) * h;
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawIndicatorsBehind(ctx, stats, candleWidth, visibleRange) {
    for (const [id, indicator] of this.indicators.entries()) {
      switch (indicator.type) {
        case 'volumeProfile':
          this._drawVolumeProfile(ctx, stats, indicator);
          break;
        case 'band':
          this._drawBand(ctx, stats, candleWidth, visibleRange, indicator);
          break;
      }
    }
  }

  _drawIndicators(ctx, stats, candleWidth, visibleRange) {
    for (const [id, indicator] of this.indicators.entries()) {
      
      if (['volumeProfile', 'band', 'histogram'].includes(indicator.type)) continue;
      
      switch (indicator.type) {
        case 'hline':
          this._drawHLine(ctx, stats, indicator, id);
          break;
        case 'vline':
          this._drawVLine(ctx, stats, candleWidth, visibleRange, indicator);
          break;
        case 'trendline':
          this._drawTrendLine(ctx, stats, candleWidth, visibleRange, indicator);
          break;
        case 'ray':
          this._drawRay(ctx, stats, candleWidth, visibleRange, indicator);
          break;
        case 'marker':
          this._drawMarker(ctx, stats, candleWidth, visibleRange, indicator);
          break;
      }
    }
  }

  _drawHLine(ctx, stats, indicator, indicatorId) {
    const { price, color, lineWidth, lineStyle, dash, label, labelPosition, draggable } = indicator;
    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    const y = this.paddingTop + ((stats.maxP - price) / range) * h;
    
    if (y < this.paddingTop || y > this.height - this.paddingBottom) return;

    const isHovered = this.hoveredIndicator === indicatorId;
    const isDragging = this.draggingIndicator?.id === indicatorId;
    const isInteractive = isHovered || isDragging;
    const dashPattern = resolveDashPattern(lineStyle, dash);

    ctx.save();
    
    if (draggable && isInteractive) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth + 6;
      ctx.globalAlpha = 0.25;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(this.paddingLeft, y);
      ctx.lineTo(this.width - this.paddingRight, y);
      ctx.stroke();
      ctx.restore();
    }
    
    ctx.strokeStyle = color;
    ctx.lineWidth = isInteractive ? lineWidth + 1 : lineWidth;
    ctx.setLineDash(dashPattern);
    ctx.beginPath();
    ctx.moveTo(this.paddingLeft, y);
    ctx.lineTo(this.width - this.paddingRight, y);
    ctx.stroke();

    if (draggable) {
      const handleSize = isInteractive ? 10 : 6;
      const handleY = y;
        
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(this.paddingLeft + 4, handleY - handleSize / 2, handleSize, handleSize, 2);
      ctx.fill();  
      
      ctx.beginPath();
      ctx.roundRect(this.width - this.paddingRight - handleSize - 4, handleY - handleSize / 2, handleSize, handleSize, 2);
      ctx.fill();
    }

    const displayLabel = label || (draggable ? price.toFixed(2) : null);
    if (displayLabel) {
      ctx.setLineDash([]);
      
      ctx.font = `${isInteractive ? 'bold ' : ''}11px Inter, system-ui, sans-serif`;
      const textMetrics = ctx.measureText(displayLabel);
      const padding = 6;
      const pillHeight = 18;
      const pillWidth = textMetrics.width + padding * 2;
      
      let pillX;
      if (labelPosition === 'left') {
        pillX = this.paddingLeft + 16;
      } else {
        pillX = this.width - this.paddingRight - pillWidth - 16;
      }
      
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(pillX, y - pillHeight / 2, pillWidth, pillHeight, 4);
      ctx.fill();
      
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayLabel, pillX + pillWidth / 2, y);
    }

    ctx.restore();
  }

  _drawVLine(ctx, stats, candleWidth, visibleRange, indicator) {
    const { index, color, lineWidth, lineStyle, dash, label, labelPosition } = indicator;
    
    if (index < visibleRange.start || index >= visibleRange.end) return;
    
    const x = this._indexToX(index - visibleRange.start, candleWidth) + candleWidth / 2;
    const dashPattern = resolveDashPattern(lineStyle, dash);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dashPattern);
    ctx.beginPath();
    ctx.moveTo(x, this.paddingTop);
    ctx.lineTo(x, this.height - this.paddingBottom);
    ctx.stroke();

    if (label) {
      ctx.fillStyle = color;
      ctx.font = '11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const yPos = labelPosition === 'bottom' 
        ? this.height - this.paddingBottom - 4 
        : this.paddingTop + 14;
      ctx.fillText(label, x, yPos);
    }
    ctx.restore();
  }

  _drawTrendLine(ctx, stats, candleWidth, visibleRange, indicator) {
    const { from, to, color, lineWidth, lineStyle, dash, extend } = indicator;
    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    
    const x1 = this._indexToX(from.index - visibleRange.start, candleWidth) + candleWidth / 2;
    const y1 = this.paddingTop + ((stats.maxP - from.price) / range) * h;
    const x2 = this._indexToX(to.index - visibleRange.start, candleWidth) + candleWidth / 2;
    const y2 = this.paddingTop + ((stats.maxP - to.price) / range) * h;
    const dashPattern = resolveDashPattern(lineStyle, dash);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dashPattern);

    let startX = x1, startY = y1, endX = x2, endY = y2;
    const dx = x2 - x1;
    const dy = y2 - y1;

    if (extend === 'right' || extend === 'both') {
      const plotRight = this.width - this.paddingRight;
      const t = (plotRight - x1) / dx;
      endX = plotRight;
      endY = y1 + dy * t;
    }
    if (extend === 'left' || extend === 'both') {
      const t = (this.paddingLeft - x1) / dx;
      startX = this.paddingLeft;
      startY = y1 + dy * t;
    }

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x1, y1, 4, 0, Math.PI * 2);
    ctx.arc(x2, y2, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawRay(ctx, stats, candleWidth, visibleRange, indicator) {
    const { from, angle, toPrice, color, lineWidth, lineStyle, dash } = indicator;
    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    const x1 = this._indexToX(from.index - visibleRange.start, candleWidth) + candleWidth / 2;
    const y1 = this.paddingTop + ((stats.maxP - from.price) / range) * h;
    const dashPattern = resolveDashPattern(lineStyle, dash);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dashPattern);

    let endX, endY;
    if (angle !== undefined) {
      const radians = (angle * Math.PI) / 180;
      const length = Math.max(this.width, this.height) * 2;
      endX = x1 + Math.cos(radians) * length;
      endY = y1 - Math.sin(radians) * length; 
    } else if (toPrice !== undefined) {
      endX = this.width - this.paddingRight;
      endY = this.paddingTop + ((stats.maxP - toPrice) / range) * h;
    } else {
      endX = this.width - this.paddingRight;
      endY = y1;
    }

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x1, y1, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawHistogramPanes(ctx, candleWidth, visibleRange) {
    let paneOffset = 0;
    const mainPlotBottom = this.paddingTop + this._plotHeight();

    for (const [id, indicator] of this.indicators.entries()) {
      if (indicator.type !== 'histogram') continue;

      const paneHeight = indicator.paneHeight || 80;
      const paneTop = mainPlotBottom + paneOffset + 8; 
      
      this._drawSingleHistogramPane(ctx, candleWidth, visibleRange, indicator, id, paneTop, paneHeight);
      
      paneOffset += paneHeight + 8;
    }
  }

  _drawSingleHistogramPane(ctx, candleWidth, visibleRange, indicator, id, paneTop, paneHeight) {
    const { data, color, colorUp, colorDown, baseline, opacity, label, removable } = indicator;
    if (!data || !data.length) return;

    const plotLeft = this.paddingLeft;
    const plotRight = this.width - this.paddingRight;
    const plotWidth = this._plotWidth();
    const paneBottom = paneTop + paneHeight;

    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = visibleRange.start; i < visibleRange.end; i++) {
      const point = data[i];
      if (!point || point.value === undefined) continue;
      minVal = Math.min(minVal, point.value);
      maxVal = Math.max(maxVal, point.value);
    }
    
    minVal = Math.min(minVal, baseline);
    maxVal = Math.max(maxVal, baseline);
    
    const rangePadding = (maxVal - minVal) * 0.1 || 0.1;
    minVal -= rangePadding;
    maxVal += rangePadding;
    const range = maxVal - minVal || 1;

    ctx.save();

    ctx.fillStyle = this.theme.background;
    ctx.fillRect(plotLeft - 1, paneTop - 1, plotWidth + 2, paneHeight + 2);

    const dividerY = paneTop - 4;
    const isHovered = this.hoveredPaneDivider?.id === id;
    const isDragging = this.draggingPaneDivider?.id === id;
    const isActive = isHovered || isDragging;

    ctx.strokeStyle = isActive ? this.theme.textSecondary : this.theme.grid;
    ctx.lineWidth = isActive ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(plotLeft, dividerY);
    ctx.lineTo(plotRight, dividerY);
    ctx.stroke();

    const handleWidth = 40;
    const handleX = plotLeft + plotWidth / 2 - handleWidth / 2;
    ctx.fillStyle = isActive ? this.theme.textSecondary : this.theme.grid;
    
    for (let i = -1; i <= 1; i++) {
      ctx.fillRect(handleX, dividerY + i * 2 - 0.5, handleWidth, 1);
    }

    if (removable) {
      const closeSize = 14;
      const closeX = plotRight - closeSize - 4;
      const closeY = paneTop + 4;
      const closeHovered = this.hoveredPaneClose?.id === id;
      ctx.save();
      ctx.fillStyle = closeHovered ? 'rgba(148, 163, 184, 0.22)' : 'rgba(148, 163, 184, 0.12)';
      ctx.beginPath();
      
      if (ctx.roundRect) {
        ctx.roundRect(closeX, closeY, closeSize, closeSize, 4);
      } else {
        ctx.rect(closeX, closeY, closeSize, closeSize);
      }
      ctx.fill();

      ctx.strokeStyle = this.theme.textSecondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(closeX + 4, closeY + 4);
      ctx.lineTo(closeX + closeSize - 4, closeY + closeSize - 4);
      ctx.moveTo(closeX + closeSize - 4, closeY + 4);
      ctx.lineTo(closeX + 4, closeY + closeSize - 4);
      ctx.stroke();
      ctx.restore();
    }

    const baselineY = paneTop + ((maxVal - baseline) / range) * paneHeight;
    ctx.strokeStyle = this.theme.grid;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(plotLeft, baselineY);
    ctx.lineTo(plotRight, baselineY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.rect(plotLeft, paneTop, plotWidth, paneHeight);
    ctx.clip();

    ctx.globalAlpha = opacity;
    const barWidth = candleWidth * 0.7;
    const barOffset = candleWidth * 0.15;

    for (let i = visibleRange.start; i < visibleRange.end; i++) {
      const point = data[i];
      if (!point || point.value === undefined) continue;

      const value = point.value;
      const x = this._indexToX(i - visibleRange.start, candleWidth) + barOffset;
      const valueY = paneTop + ((maxVal - value) / range) * paneHeight;
      const barHeight = baselineY - valueY;

      if (point.color) {
        ctx.fillStyle = point.color;
      } else if (colorUp && colorDown) {
        ctx.fillStyle = value >= baseline ? colorUp : colorDown;
      } else {
        ctx.fillStyle = color;
      }

      if (barHeight >= 0) {
        ctx.fillRect(x, valueY, barWidth, barHeight);
      } else {
        ctx.fillRect(x, baselineY, barWidth, -barHeight);
      }
    }

    ctx.restore();

    if (label) {
      ctx.save();
      ctx.fillStyle = this.theme.textSecondary;
      ctx.font = 'bold 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(label.toUpperCase(), plotLeft + 4, paneTop + 4);
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = this.theme.textSecondary;
    ctx.font = '10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    
    ctx.fillText(maxVal.toFixed(2), plotRight + 4, paneTop + 6);
    ctx.fillText(minVal.toFixed(2), plotRight + 4, paneBottom - 6);
    
    if (baseline !== 0) {
      ctx.fillText(baseline.toFixed(2), plotRight + 4, baselineY);
    }
    ctx.restore();
  }

  _drawVolumeProfile(ctx, stats, indicator) {
    let { data, color, side, width, opacity } = indicator;
    
    if (data === 'auto') {
      data = this._computeVolumeProfile(stats);
    }
    if (!data || !data.length) return;

    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    const profileWidth = this._plotWidth() * width;
    const maxVolume = Math.max(...data.map(d => d.volume));

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;

    for (const { price, volume } of data) {
      if (volume <= 0) continue;

      const y = this.paddingTop + ((stats.maxP - price) / range) * h;
      const barWidth = (volume / maxVolume) * profileWidth;
      const barHeight = Math.max(2, (this.priceStep / range) * h);

      let x;
      if (side === 'left') {
        x = this.paddingLeft;
      } else {
        x = this.width - this.paddingRight - barWidth;
      }

      ctx.fillRect(x, y - barHeight / 2, barWidth, barHeight);
    }

    ctx.restore();
  }

  _computeVolumeProfile(stats) {
    const volumeByPrice = new Map();
    const step = this.priceStep;

    for (const candle of this.candles) {
      if (!candle || !candle.volume) continue;
      
      const lowBucket = Math.floor(candle.low / step) * step;
      const highBucket = Math.ceil(candle.high / step) * step;
      const buckets = Math.max(1, Math.round((highBucket - lowBucket) / step));
      const volPerBucket = candle.volume / buckets;

      for (let p = lowBucket; p <= highBucket; p += step) {
        const bucket = Math.round(p / step) * step;
        const prev = volumeByPrice.get(bucket) || 0;
        volumeByPrice.set(bucket, prev + volPerBucket);
      }
    }

    for (const heatmap of this.heatmapHistory) {
      if (!heatmap) continue;
      for (const [bucket, vol] of heatmap.entries()) {
        const prev = volumeByPrice.get(bucket) || 0;
        volumeByPrice.set(bucket, prev + vol);
      }
    }
    for (const [bucket, vol] of this.activeHeatmap.entries()) {
      const prev = volumeByPrice.get(bucket) || 0;
      volumeByPrice.set(bucket, prev + vol);
    }
    
    return Array.from(volumeByPrice.entries())
      .map(([price, volume]) => ({ price, volume }))
      .filter(d => d.price >= stats.minP && d.price <= stats.maxP);
  }

  _drawBand(ctx, stats, candleWidth, visibleRange, indicator) {
    const { upper, lower, fillColor, lineColor, lineWidth } = indicator;
    if (!upper?.length || !lower?.length) return;

    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();

    ctx.save();

    ctx.fillStyle = fillColor;
    ctx.beginPath();

    let started = false;
    
    for (let i = visibleRange.start; i < visibleRange.end; i++) {
      const pt = upper[i];
      if (!pt || pt.value === undefined) continue;
      const x = this._indexToX(i - visibleRange.start, candleWidth) + candleWidth / 2;
      const y = this.paddingTop + ((stats.maxP - pt.value) / range) * h;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }

    for (let i = visibleRange.end - 1; i >= visibleRange.start; i--) {
      const pt = lower[i];
      if (!pt || pt.value === undefined) continue;
      const x = this._indexToX(i - visibleRange.start, candleWidth) + candleWidth / 2;
      const y = this.paddingTop + ((stats.maxP - pt.value) / range) * h;
      ctx.lineTo(x, y);
    }

    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = lineWidth;

    for (const band of [upper, lower]) {
      ctx.beginPath();
      started = false;
      for (let i = visibleRange.start; i < visibleRange.end; i++) {
        const pt = band[i];
        if (!pt || pt.value === undefined) continue;
        const x = this._indexToX(i - visibleRange.start, candleWidth) + candleWidth / 2;
        const y = this.paddingTop + ((stats.maxP - pt.value) / range) * h;
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawMarker(ctx, stats, candleWidth, visibleRange, indicator) {
    const { index, price, shape, color, size, label } = indicator;
    
    if (index < visibleRange.start || index >= visibleRange.end) return;

    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    const x = this._indexToX(index - visibleRange.start, candleWidth) + candleWidth / 2;
    const y = this.paddingTop + ((stats.maxP - price) / range) * h;

    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;

    switch (shape) {
      case 'circle':
        ctx.beginPath();
        ctx.arc(x, y, size / 2, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'square':
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
        break;
      case 'diamond':
        ctx.beginPath();
        ctx.moveTo(x, y - size / 2);
        ctx.lineTo(x + size / 2, y);
        ctx.lineTo(x, y + size / 2);
        ctx.lineTo(x - size / 2, y);
        ctx.closePath();
        ctx.fill();
        break;
      case 'triangle':
      case 'triangleUp':
        ctx.beginPath();
        ctx.moveTo(x, y - size / 2);
        ctx.lineTo(x + size / 2, y + size / 2);
        ctx.lineTo(x - size / 2, y + size / 2);
        ctx.closePath();
        ctx.fill();
        break;
      case 'triangleDown':
        ctx.beginPath();
        ctx.moveTo(x, y + size / 2);
        ctx.lineTo(x + size / 2, y - size / 2);
        ctx.lineTo(x - size / 2, y - size / 2);
        ctx.closePath();
        ctx.fill();
        break;
      case 'cross':
        ctx.beginPath();
        ctx.moveTo(x - size / 2, y);
        ctx.lineTo(x + size / 2, y);
        ctx.moveTo(x, y - size / 2);
        ctx.lineTo(x, y + size / 2);
        ctx.stroke();
        break;
      case 'x':
        ctx.beginPath();
        ctx.moveTo(x - size / 2, y - size / 2);
        ctx.lineTo(x + size / 2, y + size / 2);
        ctx.moveTo(x + size / 2, y - size / 2);
        ctx.lineTo(x - size / 2, y + size / 2);
        ctx.stroke();
        break;
      default:
        ctx.beginPath();
        ctx.arc(x, y, size / 2, 0, Math.PI * 2);
        ctx.fill();
    }

    if (label) {
      ctx.font = '11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y - size / 2 - 6);
    }

    ctx.restore();
  }

  _drawFootprintBars(ctx, stats, candleWidth, visibleRange) {
    ctx.save();
    const range = stats.maxP - stats.minP || 1;
    const h = this._plotHeight();
    const step = this.priceStep;
    const rowHeight = Math.max(2, (step / range) * h);
    const wickOpacity = 0.4; 
    const lastCandleIdx = this.candles.length - 1;

    let maxVol = 1;
    for (const [, fps] of this.footprints.entries()) {
      fps.forEach((fp, idx) => {
        if (idx < visibleRange.start || idx >= visibleRange.end) return;
        for (const node of fp.nodes || []) {
          maxVol = Math.max(maxVol, (node.bid || 0) + (node.ask || 0));
        }
      });
    }
    
    if (lastCandleIdx >= visibleRange.start && lastCandleIdx < visibleRange.end) {
      for (const node of this.activeFootprint.values()) {
        maxVol = Math.max(maxVol, (node.bid || 0) + (node.ask || 0));
      }
    }

    const drawFootprint = (nodes, idx) => {
      const candle = this.candles[idx];
      const baseX = this._indexToX(idx - visibleRange.start, candleWidth);
      const centerX = baseX + candleWidth / 2;
      const halfBar = candleWidth * 0.4;

      const bodyTop = candle ? Math.max(candle.open, candle.close) : Infinity;
      const bodyBottom = candle ? Math.min(candle.open, candle.close) : -Infinity;

      for (const node of nodes) {
        const y = this.paddingTop + ((stats.maxP - node.price) / range) * h;
        const bid = node.bid || 0;
        const ask = node.ask || 0;
        const bidWidth = (bid / maxVol) * halfBar;
        const askWidth = (ask / maxVol) * halfBar;
  
        const inBody = node.price >= bodyBottom && node.price <= bodyTop;
        const alpha = inBody ? 1.0 : wickOpacity;

        ctx.fillStyle = this._applyAlpha(this.theme.footprintBid, alpha);
        ctx.fillRect(centerX - bidWidth, y - rowHeight / 2, bidWidth, rowHeight);

        ctx.fillStyle = this._applyAlpha(this.theme.footprintAsk, alpha);
        ctx.fillRect(centerX, y - rowHeight / 2, askWidth, rowHeight);

        ctx.fillStyle = this._applyAlpha(this.theme.textSecondary, alpha);
        ctx.font = `${Math.min(10, rowHeight - 1)}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'right';
        if (bid > 0) ctx.fillText(String(Math.round(bid)), centerX - 2, y + rowHeight / 4);
        ctx.textAlign = 'left';
        if (ask > 0) ctx.fillText(String(Math.round(ask)), centerX + 2, y + rowHeight / 4);
      }
    };

    for (const [, fps] of this.footprints.entries()) {
      fps.forEach((fp, idx) => {
        if (idx < visibleRange.start || idx >= visibleRange.end) return;
        
        if (idx === lastCandleIdx && this.activeFootprint.size > 0) return;
        drawFootprint(fp.nodes || [], idx);
      });
    }

    if (lastCandleIdx >= visibleRange.start && lastCandleIdx < visibleRange.end && this.activeFootprint.size > 0) {
      drawFootprint(Array.from(this.activeFootprint.values()), lastCandleIdx);
    }

    ctx.restore();
  }

  _applyAlpha(color, alpha) {
    const c = parseColor(color);
    return `rgba(${c.r},${c.g},${c.b},${c.a * alpha})`;
  }
}
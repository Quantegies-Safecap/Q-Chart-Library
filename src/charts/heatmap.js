import { Chart } from '../../lib/chartlib.js';
import { theme, mustEl } from '../demo-utils.js';
import { buildCandles } from '../../data-sim/candles.js';
import { makeOrderBookGenerator } from '../../data-sim/orderbook.js';
import { initHeatmapHistory, refreshActiveHeatmap } from '../../data-sim/heatmap.js';

export function initHeatmapDemo({ priceStep = 0.25 } = {}) {
  const chart = new Chart(mustEl('chart-heatmap'), { priceStep, theme });

  const candles = buildCandles({ count: 60, startPrice: 100 });
  chart.setCandles(candles);

  const generateOrderBookVolume = makeOrderBookGenerator({ priceStep, orderBookRange: 15 });
  initHeatmapHistory(chart, candles, { priceStep, generateOrderBookVolume });
  refreshActiveHeatmap(chart, { priceStep, generateOrderBookVolume });

  const slider = mustEl('heatmap-threshold-heatmap');
  const valueEl = mustEl('heatmap-threshold-value-heatmap');
  slider.addEventListener('input', (e) => {
    const pct = Number(e.target.value) || 0;
    chart.setHeatmapThreshold(pct / 100);
    valueEl.textContent = `${pct}%`;
  });

  return { chart, generateOrderBookVolume };
}



import { Chart } from '../../lib/chartlib.js';
import { theme, mustEl } from '../demo-utils.js';
import { buildCandles } from '../../data-sim/candles.js';

export function initVolumeCandleDemo({ priceStep = 0.25 } = {}) {
  const chart = new Chart(mustEl('chart-volume-candle'), { priceStep, theme, chartType: 'volumeCandle', heatmap: false });
  chart.setCandles(buildCandles({ count: 60, startPrice: 100 }));
  return { chart };
}



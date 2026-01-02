import { Chart } from '../../lib/chartlib.js';
import { theme, mustEl } from '../demo-utils.js';
import { buildCandles } from '../../data-sim/candles.js';

export function initHistogramsDemo({ priceStep = 0.25 } = {}) {
  const chart = new Chart(mustEl('chart-histograms'), { priceStep, theme, chartType: 'candles' });
  const candles = buildCandles({ count: 60, startPrice: 100 });
  chart.setCandles(candles);

  chart.addHistogram('volume', candles.map((c) => ({ value: c.volume || 0, color: c.close >= c.open ? '#22c55e' : '#ef4444' })), {
    baseline: 0,
    label: 'Volume',
    paneHeight: 70,
  });

  chart.addHistogram('momentum', candles.map((c, i) => ({ value: i === 0 ? 0 : c.close - candles[i - 1].close })), {
    baseline: 0,
    label: 'Momentum',
    paneHeight: 60,
    colorUp: '#3b82f6',
    colorDown: '#f97316',
    removable: true,
    onRemove: ({ id }) => console.log(`Removed pane item: ${id}`),
  });

  return { chart };
}



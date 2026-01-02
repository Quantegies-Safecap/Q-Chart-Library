import { Chart } from '../../lib/chartlib.js';
import { theme, mustEl } from '../demo-utils.js';
import { buildCandles } from '../../data-sim/candles.js';
import { makeFootprintGenerator } from '../../data-sim/footprint.js';

export function initFootprintLiveDemo({ priceStep = 0.25 } = {}) {
  const chart = new Chart(mustEl('chart-footprint-live'), { priceStep, theme, chartType: 'footprint', heatmap: false });
  const candles = buildCandles({ count: 60, startPrice: 100 });
  chart.setCandles(candles);

  const generateFootprint = makeFootprintGenerator({ priceStep });
  chart.setFootprints('fp', candles.map(generateFootprint));

  return { chart };
}



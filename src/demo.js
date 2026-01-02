import { initHeatmapDemo } from './charts/heatmap.js';
import { initVolumeCandleDemo } from './charts/volume-candle.js';
import { initFootprintLiveDemo } from './charts/footprint-live.js';
import { initIndicatorsDemo } from './charts/indicators.js';
import { initOrdersDemo } from './charts/orders.js';
import { initHistogramsDemo } from './charts/histograms.js';

import { refreshActiveHeatmap } from '../data-sim/heatmap.js';
import { startTradeStream, startCandleRoll } from '../data-sim/streaming.js';

const priceStep = 0.25;

const { chart: heatmapChart, generateOrderBookVolume } = initHeatmapDemo({ priceStep });
const { chart: volumeCandleChart } = initVolumeCandleDemo({ priceStep });
const { chart: footprintChart } = initFootprintLiveDemo({ priceStep });
initIndicatorsDemo({ priceStep });
initOrdersDemo({ priceStep });
initHistogramsDemo({ priceStep });

const streamingCharts = [heatmapChart, volumeCandleChart, footprintChart];

startTradeStream(streamingCharts, {
  intervalMs: 180,
  sideBiasBuy: 0.55,
  onTick: () => {
    if (Math.random() < 0.3) {
      refreshActiveHeatmap(heatmapChart, { priceStep, generateOrderBookVolume });
      heatmapChart._requestRender();
    }
  }
});

startCandleRoll(streamingCharts, {
  intervalMs: 4500,
  trendBias: 0.15,
  volatility: 1.2,
  onNewCandle: (chart, next) => {
    if (chart === footprintChart) {
      const fp = footprintChart.footprints.get('fp') || [];
      while (fp.length < footprintChart.candles.length - 1) fp.push({ time: fp.length, nodes: [] });
      fp.push({ time: next.time, nodes: [] });
      footprintChart.setFootprints('fp', fp);
    }

    if (chart === heatmapChart) {
      refreshActiveHeatmap(heatmapChart, { priceStep, generateOrderBookVolume });
    }
  },
});



export function initHeatmapHistory(chart, candles, { priceStep = 0.25, generateOrderBookVolume }) {
  candles.forEach((candle, idx) => {
    const orderBook = generateOrderBookVolume(candle.close);
    if (!chart.heatmapHistory[idx]) chart.heatmapHistory[idx] = new Map();
    for (const [price, vol] of orderBook.entries()) {
      const bucket = Math.round(price / priceStep) * priceStep;
      const prev = chart.heatmapHistory[idx].get(bucket) || 0;
      chart.heatmapHistory[idx].set(bucket, prev + vol);
    }
  });
}

export function refreshActiveHeatmap(chart, { priceStep = 0.25, generateOrderBookVolume }) {
  const last = chart.getLastCandle();
  if (!last) return;
  const orderBook = generateOrderBookVolume(last.close);
  for (const [price, vol] of orderBook.entries()) {
    const bucket = Math.round(price / priceStep) * priceStep;
    const prev = chart.activeHeatmap.get(bucket) || 0;
    chart.activeHeatmap.set(bucket, Math.max(prev, vol));
  }
}



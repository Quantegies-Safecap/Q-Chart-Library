import { Chart } from '../../lib/chartlib.js';
import { theme, mustEl } from '../demo-utils.js';
import { buildCandles } from '../../data-sim/candles.js';

export function initIndicatorsDemo({ priceStep = 0.25 } = {}) {
  const chart = new Chart(mustEl('chart-indicators'), { priceStep, theme, chartType: 'candles' });
  const candles = buildCandles({ count: 60, startPrice: 100 });
  chart.setCandles(candles);

  const mid = Math.floor(candles.length / 2);
  const lastClose = candles[candles.length - 1]?.close ?? 105;

  chart.addHLine('support', lastClose - 3, { color: '#22c55e', lineWidth: 2, lineStyle: 'dashed', label: 'Support', labelPosition: 'left' });
  chart.addHLine('resistance', lastClose + 4, { color: '#ef4444', lineWidth: 2, lineStyle: 'dotted', label: 'Resistance', labelPosition: 'left' });
  chart.addVLine('event', mid, { color: '#8b5cf6', lineWidth: 2, lineStyle: 'dashdot', label: 'Event' });
  chart.addTrendLine('trend', { index: 5, price: candles[5].low }, { index: candles.length - 5, price: candles[candles.length - 5].low }, { color: '#ec4899', lineWidth: 2, extend: 'right' });
  chart.addVolumeProfile('vp', 'auto', { side: 'left', width: 0.1, opacity: 0.35 });

  const period = 10;
  const multiplier = 2;
  const upper = [];
  const lower = [];
  for (let i = 0; i < candles.length; i++) {
    if (i < period - 1) {
      upper.push({ value: null });
      lower.push({ value: null });
      continue;
    }
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
    const sma = sum / period;
    let sqSum = 0;
    for (let j = i - period + 1; j <= i; j++) sqSum += Math.pow(candles[j].close - sma, 2);
    const std = Math.sqrt(sqSum / period);
    upper.push({ value: sma + multiplier * std });
    lower.push({ value: sma - multiplier * std });
  }
  chart.addBand('band', upper, lower, { fillColor: 'rgba(139, 92, 246, 0.12)', lineColor: '#8b5cf6', lineWidth: 1 });

  chart.addMarker('m1', mid - 6, candles[mid - 6].low - 0.5, { shape: 'triangleUp', color: '#22c55e', size: 12, label: 'Buy' });
  chart.addMarker('m2', mid + 6, candles[mid + 6].high + 0.5, { shape: 'triangleDown', color: '#ef4444', size: 12, label: 'Sell' });

  return { chart };
}



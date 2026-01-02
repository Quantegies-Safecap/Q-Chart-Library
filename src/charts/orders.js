import { Chart } from '../../lib/chartlib.js';
import { theme, mustEl } from '../demo-utils.js';
import { buildCandles } from '../../data-sim/candles.js';

export function initOrdersDemo({ priceStep = 0.25 } = {}) {
  const chart = new Chart(mustEl('chart-orders'), { priceStep, theme, chartType: 'candles' });
  chart.setCandles(buildCandles({ count: 60, startPrice: 100 }));

  const orderLogEl = mustEl('order-log-orders');
  const logOrder = (message, color = '#22c55e') => {
    orderLogEl.textContent = message;
    orderLogEl.style.color = color;
  };

  const orderBase = chart.getLastCandle()?.close ?? 105;
  chart.addDraggableHLine('sl', orderBase - 2, {
    color: '#ef4444',
    lineWidth: 2,
    lineStyle: 'dashed',
    label: 'Stop Loss',
    labelPosition: 'left',
    onDrag: ({ price }) => logOrder(`Adjusting SL: $${price.toFixed(2)}`, '#f59e0b'),
    onDrop: ({ price }) => logOrder(`SL set: $${price.toFixed(2)}`, '#ef4444'),
  });
  chart.addDraggableHLine('tp', orderBase + 4, {
    color: '#22c55e',
    lineWidth: 2,
    lineStyle: 'dashed',
    label: 'Take Profit',
    labelPosition: 'left',
    onDrag: ({ price }) => logOrder(`Adjusting TP: $${price.toFixed(2)}`, '#f59e0b'),
    onDrop: ({ price }) => logOrder(`TP set: $${price.toFixed(2)}`, '#22c55e'),
  });
  chart.addDraggableHLine('limit', orderBase - 0.5, {
    color: '#3b82f6',
    lineWidth: 2,
    lineStyle: 'solid',
    label: 'Limit Buy',
    labelPosition: 'right',
    onDrag: ({ price }) => logOrder(`Adjusting Limit: $${price.toFixed(2)}`, '#f59e0b'),
    onDrop: ({ price }) => logOrder(`Limit set: $${price.toFixed(2)}`, '#3b82f6'),
  });

  return { chart };
}



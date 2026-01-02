export const theme = {
  background: '#ffffff',
  grid: '#e2e8f0',
  textPrimary: '#0f172a',
  textSecondary: '#64748b',
  candleUp: '#16a34a',
  candleDown: '#dc2626',
  wick: '#334155',
  line: '#0284c7',
  footprintAsk: '#dc2626',
  footprintBid: '#2563eb',
  heatmapLow: 'rgba(37, 100, 235, 0.18)',
  heatmapHigh: 'rgba(37, 100, 235, 0.77)',
  volumeCandleBuy: '#16a34a',
  volumeCandleSell: '#dc2626',
};

export function mustEl(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}



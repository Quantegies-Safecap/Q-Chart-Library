import { generateCandle } from './candles.js';

export function startTradeStream(charts, {
  intervalMs = 180,
  sideBiasBuy = 0.55,
  priceWiggle = 0.8,
  priceBias = 0.45,
  minVolume = 10,
  maxExtraVolume = 25,
  onTick,
} = {}) {
  const id = setInterval(() => {
    for (const c of charts) {
      const last = c.getLastCandle();
      if (!last) continue;
      const price = last.close + (Math.random() - priceBias) * priceWiggle;
      const volume = minVolume + Math.random() * maxExtraVolume;
      const side = Math.random() < sideBiasBuy ? 'buy' : 'sell';
      c.ingestTrade({ price, volume, side });
    }
    onTick?.();
  }, intervalMs);
  return () => clearInterval(id);
}

export function startCandleRoll(charts, {
  intervalMs = 4500,
  trendBias = 0.15,
  volatility = 1.2,
  onNewCandle,
} = {}) {
  const id = setInterval(() => {
    for (const c of charts) {
      const last = c.getLastCandle();
      if (!last) continue;
      const next = generateCandle({
        time: (last.time ?? 0) + 1,
        open: last.close,
        trendBias,
        volatility,
      });
      c.startNewCandle(next);
      onNewCandle?.(c, next);
    }
  }, intervalMs);
  return () => clearInterval(id);
}



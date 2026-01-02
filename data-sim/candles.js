export function generateCandle({
  time,
  open,
  trendBias = 0.15,
  volatility = 1.2,
} = {}) {
  const move = (Math.random() - 0.5 + trendBias) * volatility;
  const close = open + move;
  const wickUp = Math.random() * 0.8;
  const wickDown = Math.random() * 0.8;
  const high = Math.max(open, close) + wickUp;
  const low = Math.min(open, close) - wickDown;
  const volume = Math.floor(200 + Math.random() * 500);

  const isUp = close >= open;
  const dominantRatio = 0.5 + Math.random() * 0.35;
  const buyVolume = isUp ? Math.floor(volume * dominantRatio) : Math.floor(volume * (1 - dominantRatio));
  const sellVolume = volume - buyVolume;

  return { time, open, high, low, close, volume, buyVolume, sellVolume };
}

export function buildCandles({
  count = 60,
  startPrice = 100,
  trendBias = 0.15,
  volatility = 1.2,
  startTime = 0,
} = {}) {
  const candles = [];
  let currentOpen = startPrice;
  for (let i = 0; i < count; i++) {
    const c = generateCandle({
      time: startTime + i,
      open: currentOpen,
      trendBias,
      volatility,
    });
    candles.push(c);
    currentOpen = c.close;
  }
  return candles;
}



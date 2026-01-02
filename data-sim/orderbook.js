export function makeOrderBookGenerator({
  priceStep = 0.25,
  orderBookRange = 15,
  decayRate = 0.2,
} = {}) {
  const orderBookLevels = Math.ceil(orderBookRange / priceStep);

  return function generateOrderBookVolume(currentPrice) {
    const volumes = new Map();
    const baseVolume = 80 + Math.random() * 40;
    const centerPrice = Math.round(currentPrice / priceStep) * priceStep;

    for (let i = -orderBookLevels; i <= orderBookLevels; i++) {
      const price = centerPrice + i * priceStep;
      const dollarDistance = Math.abs(i * priceStep);
      const decay = Math.exp(-decayRate * dollarDistance);
      const noise = 0.5 + Math.random();
      const volume = Math.floor(baseVolume * decay * noise);
      if (volume > 0) volumes.set(price, volume);
    }
    return volumes;
  };
}



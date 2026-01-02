export function makeFootprintGenerator({ priceStep = 0.25 } = {}) {
  return function generateFootprint(candle) {
    const nodes = [];
    const stepInverse = 1 / priceStep;
    const lowRounded = Math.floor(candle.low * stepInverse) / stepInverse;
    const highRounded = Math.ceil(candle.high * stepInverse) / stepInverse;
    for (let p = lowRounded; p <= highRounded; p += priceStep) {
      nodes.push({
        price: Math.round(p * stepInverse) / stepInverse,
        bid: Math.floor(Math.random() * 50 + 5),
        ask: Math.floor(Math.random() * 50 + 5),
      });
    }
    return { time: candle.time, nodes };
  };
}
## Q Charts

Q Charts is a lightweight JS/CSS charting mini-framework for streaming-friendly market views: candles, lines, footprints, volume candles, and a price-step heatmap rendered underneath the overlays.

### What’s in this repo
- **Library**: `lib/chartlib.js`, `lib/chartlib.css`
- **Feature demo page**: `demo.html`
- **Demo code**: `src/demo.js`, `src/charts/*.js`, `src/demo.css`
- **Data simulators used by the demo**: `data-sim/*.js`

### Quick start (no build step)

```html
<link rel="stylesheet" href="./lib/chartlib.css" />
<div id="chart" style="width:900px;height:480px;"></div>

<script type="module">
  import { Chart } from './lib/chartlib.js';

  const el = document.getElementById('chart');
  const chart = new Chart(el, {
    priceStep: 0.5,
    theme: {
      background: '#ffffff',
      grid: '#e2e8f0',
      textPrimary: '#0f172a',
      textSecondary: '#64748b',
      candleUp: '#16a34a',
      candleDown: '#dc2626',
      wick: '#334155',
      heatmapLow: 'rgba(37, 99, 235, 0.06)',
      heatmapHigh: 'rgba(37, 99, 235, 0.35)',
    },
  });

  chart.setCandles([
    { time: 0, open: 100, high: 101.5, low: 99.5, close: 101, volume: 1200 },
  ]);

  setInterval(() => {
    chart.ingestTrade({ price: 100.5 + Math.random(), volume: 5, side: Math.random() > 0.5 ? 'buy' : 'sell' });
  }, 200);

  setInterval(() => {
    const last = chart.getLastCandle();
    chart.startNewCandle({
      time: last.time + 1,
      open: last.close,
      high: last.close + Math.random(),
      low: last.close - Math.random(),
      close: last.close + (Math.random() - 0.5),
      volume: 0,
    });
  }, 4000);
</script>
```

### Running the demo
- Open `demo.html` in a browser.
- Each demo card displays its **Source** filename in the UI so you can jump straight to the implementation.

Demo modules:
- **Heatmap + Threshold Filter**: `src/charts/heatmap.js`
- **Volume Candle (Live)**: `src/charts/volume-candle.js`
- **Footprint (Live)**: `src/charts/footprint-live.js`
- **Indicators**: `src/charts/indicators.js`
- **Draggable Order Lines**: `src/charts/orders.js`
- **Histogram Panes (Resizable)**: `src/charts/histograms.js`

### Core concepts

#### Candle format
Candles are plain objects:
- `time` (number)
- `open`, `high`, `low`, `close` (number)
- `volume` (number)
- Optional `buyVolume`, `sellVolume` (number) for `chartType: 'volumeCandle'`

#### Trade format
Trades update the current candle + live heatmap/footprint aggregation:
- `price` (number)
- `volume` (number, default `1`)
- `side` (`'buy' | 'sell'`, optional)

#### Line series format
`addLineSeries(id, points)` points are:
- `{ time: number, value: number }`

#### Footprint series format
`setFootprints(id, data)` data is an array of candles:
- `{ time: number, nodes: Array<{ price: number, bid: number, ask: number }> }`

### API

#### Constructor
`new Chart(container, options)`
- **container**: a DOM element (Q Charts will set `position: relative` if needed and stack its canvases)
- **options** (partial):
  - `priceStep` (number)
  - `theme` (partial overrides)
  - `padding`, `paddingLeft`, `paddingRight`, `paddingTop`, `paddingBottom` (numbers)
  - `chartType` (`'candles' | 'line' | 'footprint' | 'volumeCandle'`)
  - `interactions` (boolean, default `true`)
  - `lockPriceRange` (boolean, default `true`)
  - `followNewCandles` (boolean, default `true`)
  - `autoPriceFollow` (boolean, default `true`)
  - `autoPriceFollowPadding` (number, default `0.06`)
  - `invertWheelZoom` (boolean, default `false`)
  - `wheelZoomInFactor` (number, default `0.9`)
  - `wheelZoomOutFactor` (number, default `1.1`)

#### Data + rendering
- `setCandles(candles)`
- `getLastCandle()`
- `startNewCandle(candle)`
- `ingestTrade({ price, volume, side })`
- `addLineSeries(id, points)`
- `setFootprints(id, data)`
- `setChartType(type)`
- `setTheme(overrides)`
- `setHeatmapThreshold(0..1)`

#### View controls
- `setTimeWindow(startIndex, endIndex)`
- `panTime(delta)`
- `zoomTime(factor, anchorIndex)`
- `setPriceRange(min, max)`
- `resetPriceRange()`
- `zoomPrice(factor, anchorPrice, anchorRatio)`
- `resetToLatest()`

#### Indicators
All indicators are stored by `id` and can be removed/updated at runtime:
- `addIndicator(id, config)`
- `removeIndicator(id)`
- `clearIndicators()`
- `getIndicator(id)`
- `updateIndicatorData(id, data)`

Convenience helpers:
- `addHLine(id, price, options)`
- `addDraggableHLine(id, price, options)`
- `addVLine(id, index, options)`
- `addTrendLine(id, from, to, options)`
- `addBand(id, upper, lower, options)`
- `addHistogram(id, data, options)`
- `addVolumeProfile(id, data, options)`
- `addMarker(id, index, price, options)`

### Theme keys
You can override any subset of:
- `background`, `grid`, `textPrimary`, `textSecondary`
- `candleUp`, `candleDown`, `wick`, `line`
- `footprintAsk`, `footprintBid`
- `heatmapLow`, `heatmapHigh`
- `volumeCandleBuy`, `volumeCandleSell`

### Upcoming features
- Secondary panes for line-style charts (plot line series in dedicated panes with independent scaling).
- CDN distribution / usage (load `Q Charts` via a CDN without bundling).



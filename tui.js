#!/usr/bin/env node

const blessed = require('blessed');

async function fetchStooqOnce(symbol) {
  const url = `https://stooq.com/q/l/?s=${encodeURIComponent(symbol)}&f=sd2t2ohlcv&h&e=csv`;
  const res = await fetch(url, { headers: { 'user-agent': 'stock-checker/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const csv = await res.text();
  const lines = csv.trim().split(/\r?\n/);
  if (lines.length < 2) throw new Error('Unexpected response format');
  const row = lines[1].split(','); // Symbol,Date,Time,Open,High,Low,Close,Volume
  const symbolOut = row[0];
  const close = row[6];
  return { symbol: symbolOut, close };
}

async function fetchQuote(tickerRaw) {
  const t = tickerRaw.trim().toLowerCase();
  const candidates = t.includes('.') ? [t] : [t, `${t}.us`];
  for (const c of candidates) {
    try {
      const { symbol, close } = await fetchStooqOnce(c);
      if (close && close !== 'N/D') return { symbol, price: Number(close) };
    } catch (_) {}
  }
  return null;
}

function startUI() {
  const screen = blessed.screen({ smartCSR: true, title: 'Stock Checker' });

  const help = blessed.box({
    top: 0,
    left: 0,
    width: '100%',
    height: 1,
    content: 'Type a ticker and press Enter. Press q to quit.',
    style: { fg: 'black', bg: 'yellow' }
  });

  const output = blessed.box({
    top: 2,
    left: 'center',
    width: '90%',
    height: '70%',
    label: ' Results ',
    border: { type: 'line' },
    style: { border: { fg: 'cyan' } },
    scrollable: true,
    alwaysScroll: true,
    keys: true,
    vi: true
  });

  const input = blessed.textbox({
    bottom: 1,
    left: 'center',
    width: '90%',
    height: 3,
    label: ' Ticker ',
    border: { type: 'line' },
    inputOnFocus: true
  });

  const status = blessed.box({
    bottom: 0,
    left: 0,
    width: '100%',
    height: 1,
    content: 'Ready',
    style: { fg: 'white', bg: 'blue' }
  });

  screen.append(help);
  screen.append(output);
  screen.append(input);
  screen.append(status);

  input.focus();

  async function handleQuery(q) {
    const ticker = (q || '').trim();
    if (!ticker) return;
    status.setContent(`Fetching ${ticker}...`);
    screen.render();
    try {
      const res = await fetchQuote(ticker);
      if (!res || Number.isNaN(res.price)) {
        output.insertTop(`❌ No price for ${ticker}`);
      } else {
        output.insertTop(`✔ ${res.symbol.toUpperCase()}: $${res.price.toFixed(2)}`);
      }
    } catch (e) {
      output.insertTop(`⚠ Error: ${e.message}`);
    } finally {
      status.setContent('Ready');
      screen.render();
    }
  }

  input.key('enter', async () => {
    const val = input.getValue();
    input.clearValue();
    screen.render();
    await handleQuery(val);
  });

  screen.key(['q', 'C-c'], () => process.exit(0));

  screen.render();
}

startUI();

#!/usr/bin/env node

const path = require('node:path');
const express = require('express');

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

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/api/quote', async (req, res) => {
  const ticker = (req.query.ticker || '').toString();
  if (!ticker) return res.status(400).json({ error: 'ticker is required' });
  try {
    const data = await fetchQuote(ticker);
    if (!data || Number.isNaN(data.price)) return res.status(404).json({ error: 'not_found' });
    res.json({ symbol: data.symbol.toUpperCase(), price: Number(data.price) });
  } catch (e) {
    res.status(500).json({ error: 'server_error', message: e.message });
  }
});

app.get('/healthz', (_req, res) => res.json({ ok: true }));

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`Stock Checker web UI running at http://localhost:${PORT}`);
});

#!/usr/bin/env node

// Simple stock checker CLI using Stooq's public CSV endpoint (no API key required)
// Usage: node index.js AAPL

const { exit, argv } = process;
const readline = require('node:readline/promises');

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
  // Try as-is, then try with .us suffix commonly required by Stooq for US stocks
  const candidates = t.includes('.') ? [t] : [t, `${t}.us`];
  for (const c of candidates) {
    try {
      const { symbol, close } = await fetchStooqOnce(c);
      if (close && close !== 'N/D') return { symbol, price: Number(close) };
    } catch (_) {
      // try next candidate
    }
  }
  return null;
}

async function main() {
  let tickerArg = argv[2];
  if (!tickerArg) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    tickerArg = (await rl.question('Enter ticker: ')).trim();
    rl.close();
    if (!tickerArg) {
      console.error('No ticker provided.');
      exit(1);
    }
  }

  try {
    const result = await fetchQuote(tickerArg);
    if (!result || Number.isNaN(result.price)) {
      console.log(`No price available for '${tickerArg.toUpperCase()}'.`);
      exit(2);
    }
    console.log(`${result.symbol.toUpperCase()}: $${result.price.toFixed(2)}`);
  } catch (err) {
    console.error('Error fetching quote:', err.message);
    exit(1);
  }
}

main();

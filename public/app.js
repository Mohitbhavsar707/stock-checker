document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('form');
  const input = document.getElementById('ticker');
  const result = document.getElementById('result');
  const history = document.getElementById('history');

  async function getQuote(ticker) {
    const res = await fetch(`/api/quote?ticker=${encodeURIComponent(ticker)}`);
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json();
  }

  function addHistory(entry) {
    const li = document.createElement('li');
    li.textContent = entry;
    history.prepend(li);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const t = input.value.trim();
    if (!t) return;
    result.textContent = `Fetching ${t}...`;
    try {
      const data = await getQuote(t);
      result.textContent = `${data.symbol}: $${Number(data.price).toFixed(2)}`;
      addHistory(result.textContent);
    } catch (err) {
      result.textContent = `Error: ${err.message}`;
    } finally {
      input.select();
    }
  });
});

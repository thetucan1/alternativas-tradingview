// Revisa que los enlaces respondan. Uso: node scripts/check-links.mjs
// Requiere Node 18+. Algunos sitios bloquean bots (403/429): se reportan como avisos, no como error.
import { readFileSync } from 'node:fs';

const items = JSON.parse(readFileSync(new URL('../data/alternativas.json', import.meta.url), 'utf8'));

async function check(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: ctl.signal,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check/1.0)' }
    });
    return res.status;
  } catch (e) {
    return e.name === 'AbortError' ? 'timeout' : 'error';
  } finally {
    clearTimeout(timer);
  }
}

let broken = 0;
for (const it of items) {
  const status = await check(it.url);
  const ok = typeof status === 'number' && status < 400;
  const soft = status === 403 || status === 429;
  const mark = ok ? '✓' : soft ? '⚠' : '✗';
  console.log(`${mark} ${status}\t${it.nombre}\t${it.url}`);
  if (!ok && !soft) broken++;
}

if (broken) {
  console.error(`\n${broken} enlace(s) con problemas.`);
  process.exit(1);
}
console.log('\nTodos los enlaces responden (los ⚠ suelen ser bloqueo a bots).');

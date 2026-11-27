// Regenera la tabla del README a partir de data/alternativas.json.
// Uso: node scripts/build-readme.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const dataFile = new URL('../data/alternativas.json', import.meta.url);
const readmeFile = new URL('../README.md', import.meta.url);

const items = JSON.parse(readFileSync(dataFile, 'utf8'));
const esc = (s) => String(s ?? 'Por verificar').replace(/\|/g, '\\|').replace(/\n/g, ' ');

const conn = (it) => {
  if (!Array.isArray(it.conexiones)) return 'Por verificar';
  if (!it.conexiones.length) return 'Ninguna';
  const max = 4;
  return it.conexiones.length <= max
    ? it.conexiones.join(', ')
    : `${it.conexiones.slice(0, max).join(', ')} +${it.conexiones.length - max} más`;
};

const header = '| Alternativa | Tipo | Precio | Paper trading | Conecta con | Mercados | Lo mejor |\n|---|---|---|---|---|---|---|';
const rows = items.map((it) => {
  const best = (it.ventajas && it.ventajas[0]) || it.resumen;
  const pend = it.verificado ? '' : ' ⚠️';
  return `| [${esc(it.nombre)}](${it.url})${pend} | ${esc(it.tipo)} | ${esc(it.precio)} | ${esc(it.paperTrading)} | ${esc(conn(it))} | ${esc((it.mercados || []).join(', '))} | ${esc(best)} |`;
});

const table = [header, ...rows].join('\n');

const START = '<!-- TABLA:INICIO -->';
const END = '<!-- TABLA:FIN -->';
let readme = readFileSync(readmeFile, 'utf8');
const a = readme.indexOf(START);
const b = readme.indexOf(END);
if (a === -1 || b === -1 || b < a) {
  console.error('No encontré los marcadores TABLA:INICIO / TABLA:FIN en el README.');
  process.exit(1);
}
readme = readme.slice(0, a + START.length) + '\n' + table + '\n' + readme.slice(b);
writeFileSync(readmeFile, readme);
console.log(`✓ README actualizado con ${items.length} alternativas`);

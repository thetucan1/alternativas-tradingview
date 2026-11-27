// Valida data/alternativas.json. Uso: node scripts/validate.mjs
import { readFileSync } from 'node:fs';

const file = new URL('../data/alternativas.json', import.meta.url);
let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error('JSON inválido:', e.message);
  process.exit(1);
}

const errors = [];
const ids = new Set();
const required = ['id', 'nombre', 'url', 'tipo', 'precio', 'resumen'];
const tipos = ['Web', 'Escritorio', 'Librería', 'App móvil'];

if (!Array.isArray(data)) {
  console.error('El archivo debe contener una lista [ ... ]');
  process.exit(1);
}

data.forEach((it, i) => {
  const where = `#${i + 1} (${it.nombre || it.id || 'sin nombre'})`;
  for (const k of required) {
    if (!it[k] || typeof it[k] !== 'string') errors.push(`${where}: falta el campo "${k}"`);
  }
  if (it.id) {
    if (!/^[a-z0-9-]+$/.test(it.id)) errors.push(`${where}: "id" solo admite minúsculas, números y guiones`);
    if (ids.has(it.id)) errors.push(`${where}: "id" repetido (${it.id})`);
    ids.add(it.id);
  }
  if (it.url) {
    try {
      const u = new URL(it.url);
      if (u.protocol !== 'https:') errors.push(`${where}: la URL debe ser https`);
    } catch {
      errors.push(`${where}: URL inválida`);
    }
  }
  if (it.tipo && !tipos.includes(it.tipo)) errors.push(`${where}: "tipo" debe ser uno de ${tipos.join(', ')}`);
  for (const k of ['mercados', 'tags', 'ventajas', 'limitaciones']) {
    if (it[k] !== undefined && !Array.isArray(it[k])) errors.push(`${where}: "${k}" debe ser una lista`);
  }
  const paperOk = ['Sí', 'Sí (solo de pago)', 'Limitado', 'No', 'Por verificar'];
  if (it.paperTrading !== undefined && !paperOk.includes(it.paperTrading)) {
    errors.push(`${where}: "paperTrading" debe ser uno de ${paperOk.join(', ')}`);
  }
  if (it.conexiones !== undefined && (!Array.isArray(it.conexiones) || it.conexiones.some((c) => typeof c !== 'string'))) {
    errors.push(`${where}: "conexiones" debe ser una lista de textos (puede ser vacía)`);
  }
  if (it.verificado && !/^\d{4}-\d{2}-\d{2}$/.test(it.verificado)) {
    errors.push(`${where}: "verificado" debe ser AAAA-MM-DD o null`);
  }
  if (it.img && !/^img\/[\w.-]+\.(png|jpe?g|webp|gif)$/i.test(it.img)) {
    errors.push(`${where}: "img" debe ser una ruta como img/nombre.png`);
  }
});

if (errors.length) {
  console.error(errors.map((e) => '✗ ' + e).join('\n'));
  process.exit(1);
}
console.log(`✓ ${data.length} alternativas válidas`);

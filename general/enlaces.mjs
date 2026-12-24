// Revisa los enlaces a otros sitios (bancos, FDIC, fuentes) y avisa cuando una pagina ya no existe (404 o 410) o el sitio no aparece.
// Corre solo cada dia con el barrido. No detiene nada: muchos bancos le cierran la puerta a los robots (403) y eso no es un error.
// A mano:  node general/armar.mjs && node general/enlaces.mjs
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'publico');
const donde = new Map();
for (const f of readdirSync(pub, { recursive: true }).map(String).filter(f => f.endsWith('.html')))
  for (const [, u] of readFileSync(join(pub, f), 'utf8').matchAll(/<a\b[^>]*?href="(https?:\/\/[^"]+)"/g)) {
    const l = u.replace(/&amp;/g, '&');
    if (!donde.has(l)) donde.set(l, new Set());
    donde.get(l).add('/' + f.replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '').replace(/\.html$/, ''));
  }
const cola = [...donde.keys()], malos = [], cerrados = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let u; (u = cola.shift());) {
    let r = '';
    for (let i = 0; i < 2 && !/^[1-5]/.test(r); i++) try {
      r = String((await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; revision de enlaces)' } })).status);
    } catch (e) { r = e.cause?.code || e.name; }
    if (/^(404|410|ENOTFOUND)$/.test(r)) malos.push(`- ${u} (${r}). Está en: ${[...donde.get(u)].slice(0, 5).join(', ')}`);
    else if (!r.startsWith('2')) cerrados.push(`${u} (${r})`);
  }
}));
const dice = `Enlaces a otros sitios: ${donde.size}. No existen: ${malos.length}. No se pudieron comprobar: ${cerrados.length}.`;
console.log([dice, ...malos].join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Enlaces a otros sitios\n${dice}\n\n${malos.join('\n')}\n`);

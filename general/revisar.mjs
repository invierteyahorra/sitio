// El barrido: revisa que cada pagina del sitio ya armado (publico/) cumpla las reglas.
// Corre solo en GitHub todos los dias y en cada pull request. A mano:  node general/armar.mjs && node general/revisar.mjs
// Para sumar una regla nueva, agrega una linea en "reglas". Si algo falla, termina con error y lista que pagina y que regla.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(raiz, 'publico');
const SITIO = 'https://www.invierteyahorra.com';
const articulos = ['cuentas-de-ahorro', 'certificados-de-deposito', 'cuentas-de-cheques', 'guias'];

const datos = h => { try { return JSON.parse((h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [0, 'null'])[1]); } catch { return null; } };
const autor = h => (h.match(/<div class="autor">[\s\S]*?<\/div>\s*<\/div>/) || [''])[0];
const imagen = h => (h.match(/<meta property="og:image" content="([^"]*)"/) || [0, ''])[1];

// cada regla: [a que paginas aplica, que debe cumplir, como se explica]
const reglas = [
  [() => true, p => /<title>[^<]+<\/title>/.test(p.html), 'no tiene título'],
  [() => true, p => /<meta name="description" content="[^"]+"/.test(p.html), 'no tiene descripción'],
  [() => true, p => /<link rel="canonical" href="[^"]+"/.test(p.html), 'no tiene dirección oficial (canonical)'],
  [() => true, p => (p.html.match(/<h1[\s>]/g) || []).length === 1, 'debe tener un solo título principal (h1)'],
  [() => true, p => /class="menu/.test(p.html) && /<footer/.test(p.html), 'no tiene el menú o el pie de la capa general'],
  [() => true, p => !/<main[\s\S]*<style/.test(p.html) || !p.articulo, 'trae estilos propios: debe usar los del sitio'],
  [() => true, p => { const i = imagen(p.html); return i.startsWith(SITIO + '/') && existsSync(join(pub, i.slice(SITIO.length + 1).split('?')[0])); }, 'la imagen para compartir no existe'],
  [() => true, p => (p.html.match(/<table class="comparar[\s\S]*?<\/table>/g) || []).every(t => (t.match(/<tr[\s\S]*?<\/tr>/g) || []).every(f => !/class="boton/.test(f) || /<a class="nombre" href=/.test(f))), 'tiene una tabla donde el nombre no lleva al análisis'],
  [() => true, p => [...p.html.matchAll(/<\/h2>\s*<div class="filas">((?:(?!<div|<\/div>)[\s\S])*)<\/div>/g)].every(m => (m[1].match(/<a\s/g) || []).length <= 6) && [...p.html.matchAll(/<\/h2>\s*<ul class="fuentes">((?:(?!<ul|<\/ul>)[\s\S])*)<\/ul>/g)].every(m => (m[1].match(/<li[\s>]/g) || []).length <= 4), 'tiene una lista larga de enlaces o de fuentes sin plegar'],
  [p => p.articulo, p => imagen(p.html).includes('/portadas/'), 'no tiene portada propia'],
  [p => p.articulo, p => /max-image-preview:large/.test(p.html), 'no le permite a Google mostrar la imagen grande'],
  [p => p.articulo && autor(p.html), p => { const d = datos(p.html), i = (d && d.image) || []; return ['-1x1.png', '-4x3.png'].every(f => i.some(x => x.endsWith(f) && existsSync(join(pub, x.slice(SITIO.length + 1))))); }, 'le faltan las portadas cuadrada y 4:3 para Google'],
  [p => p.articulo && autor(p.html), p => /<img class="portada-vista[^"]*" src="\/portadas\/[^"]+\.png" width="1200" height="675"/.test(p.html), 'no muestra la portada en el artículo'],
  [p => p.articulo && (p.html.match(/<h2[\s>]/g) || []).length > 2, p => { const r = (p.html.match(/<nav class="riel"[\s\S]*?<\/nav>/) || [''])[0], e = [...r.matchAll(/href="#([^"]+)"/g)]; return e.length > 1 && e.every(m => p.html.includes(` id="${m[1]}"`)); }, 'no lleva la columna "En esta página" o un enlace de la columna no llega a su sección'],
  [p => p.articulo && autor(p.html), p => /Actualizad[oa] el <time datetime="\d{4}-\d{2}-\d{2}">/.test(autor(p.html)), 'no dice "Actualizado el" con fecha en el bloque del autor'],
  [p => p.articulo && autor(p.html), p => /<\/h1><p class="firma">Por <strong>[^<]+<\/strong>.*?Actualizado el <time datetime="\d{4}-\d{2}-\d{2}">/.test(p.html), 'no muestra el autor y la fecha debajo del título'],
  [p => p.articulo && autor(p.html), p => /Publicad[oa] el <time datetime="\d{4}-\d{2}-\d{2}">/.test(autor(p.html)), 'no dice "Publicado el" con fecha'],
  [p => p.articulo && autor(p.html), p => { const d = datos(p.html); return d && d.headline && d.author && d.datePublished && d.dateModified && d.datePublished <= d.dateModified; }, 'le faltan los datos para Google (título, autor y fechas)'],
  [p => p.articulo && autor(p.html), p => { const d = datos(p.html); return !d || !d.dateModified || d.dateModified.slice(0, 10) <= new Date(Date.now() + 864e5).toISOString().slice(0, 10); }, 'la fecha de actualización está en el futuro'],
];

const paginas = [];
(function busca(c) {
  for (const e of readdirSync(join(pub, c), { withFileTypes: true })) {
    const r = join(c, e.name).replace(/\\/g, '/');
    if (e.isDirectory()) busca(r);
    else if (e.name.endsWith('.html')) paginas.push(r);
  }
})('');

const fallas = [];
let revisadas = 0;
for (const archivo of paginas.sort()) {
  const html = readFileSync(join(pub, archivo), 'utf8');
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) continue; // las que no salen en Google no se revisan
  revisadas++;
  const p = { html, articulo: articulos.includes(archivo.split('/')[0]) && archivo.includes('/') };
  for (const [aplica, cumple, falla] of reglas) if (aplica(p) && !cumple(p)) fallas.push(`/${archivo.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '')}: ${falla}`);
}
console.log(`Barrido: ${revisadas} páginas, ${reglas.length} reglas, ${fallas.length} fallas.`);
if (fallas.length) { console.log(fallas.join('\n')); process.exit(1); }

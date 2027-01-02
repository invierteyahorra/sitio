// El barrido: revisa que cada pagina del sitio ya armado (publico/) cumpla las reglas.
// Corre solo en GitHub todos los dias y en cada pull request. A mano:  node general/armar.mjs && node general/revisar.mjs
// Para sumar una regla nueva, agrega una linea en "reglas". Si algo falla, termina con error y lista que pagina y que regla.
// "consejos" es lo mismo, pero no detiene nada: son mejoras para quien escribe. Para verlos todos: node general/revisar.mjs --consejos
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepara, enlacesVacios, variables, numeros, vencidas, cambiosPasados, porVencer, desorden, otroValor, programaPropio } from './tablas.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = process.env.PUBLICO || join(raiz, 'publico'); // PUBLICO: para probar las reglas sobre una copia (general/prueba-reglas.mjs)
const SITIO = 'https://www.invierteyahorra.com';
const articulos = ['cuentas-de-ahorro', 'certificados-de-deposito', 'cuentas-de-cheques', 'guias'];

const todosLosDatos = h => [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => { try { return JSON.parse(m[1]); } catch { return { roto: true }; } });
const datos = h => todosLosDatos(h).find(d => d['@type'] === 'Article') || null;
const limpio = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const titulo = h => limpio((h.match(/<title>([^<]*)/) || [0, ''])[1]);
const bajada = h => limpio((h.match(/<meta name="description" content="([^"]*)"/) || [0, ''])[1]);
const principal = h => limpio((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [0, ''])[1]);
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
  [p => p.articulo && autor(p.html), p => /<img class="portada-vista[^"]*" src="\/portadas\/[^"]+-vista\.webp" width="1200" height="675"/.test(p.html), 'no muestra la portada en el artículo'],
  [p => p.articulo && (p.html.match(/<h2[\s>]/g) || []).length > 2, p => { const r = (p.html.match(/<nav class="riel"[\s\S]*?<\/nav>/) || [''])[0], e = [...r.matchAll(/href="#([^"]+)"/g)]; return e.length > 1 && e.every(m => p.html.includes(` id="${m[1]}"`)); }, 'no lleva la columna "En esta página" o un enlace de la columna no llega a su sección'],
  // la plantilla de los articulos: cada seccion de "En esta pagina" quedo armada y numerada, y la calculadora de ahorro lleva sus graficas
  [p => p.html.includes('class="con-riel"'), p => { const r = (p.html.match(/<nav class="riel"[\s\S]*?<\/nav>/) || [''])[0], e = [...r.matchAll(/href="#([^"]+)"/g)]; return p.html.includes('<section class="sec"') && e.every(m => new RegExp(`<h2 data-n="\\d\\d"[^>]*\\sid="${m[1]}"`).test(p.html)); }, 'una sección no quedó armada con la plantilla de artículos (revisa que las etiquetas de la página cierren bien)'],
  [p => /<output id="r-(ahorrar|cd|cheques)">|id="ca-ley"/.test(p.html), p => [...p.html.matchAll(/<output id="r-(ahorrar|cd|cheques)">/g)].every(m => p.html.includes(`id="graf-${m[1]}"`)) && (!p.html.includes('id="ca-ley"') || p.html.includes('id="graf-amigos"')), 'una calculadora no lleva su gráfica'],
  [p => p.articulo && autor(p.html), p => /Actualizad[oa] el <time datetime="\d{4}-\d{2}-\d{2}">/.test(autor(p.html)), 'no dice "Actualizado el" con fecha en el bloque del autor'],
  [p => p.articulo && autor(p.html), p => /<\/h1><p class="firma">Por <strong>(?:<a href="[^"]+">)?[^<]+(?:<\/a>)?<\/strong>.*?Actualizado el <time datetime="\d{4}-\d{2}-\d{2}">/.test(p.html), 'no muestra el autor y la fecha debajo del título'],
  [p => p.articulo && autor(p.html), p => /Publicad[oa] el <time datetime="\d{4}-\d{2}-\d{2}">/.test(autor(p.html)), 'no dice "Publicado el" con fecha'],
  [p => p.articulo && autor(p.html), p => { const d = datos(p.html); return d && d.headline && d.author && d.datePublished && d.dateModified && d.datePublished <= d.dateModified; }, 'le faltan los datos para Google (título, autor y fechas)'],
  [p => p.articulo && autor(p.html), p => { const d = datos(p.html); return !d || !d.dateModified || d.dateModified.slice(0, 10) <= new Date(Date.now() + 864e5).toISOString().slice(0, 10); }, 'la fecha de actualización está en el futuro'],
  // quien escribe y cuando: lo que se ve y lo que lee Google dicen lo mismo, y el autor tiene su pagina
  [p => p.articulo && autor(p.html), p => { const d = datos(p.html), v = (p.html.match(/<p class="firma">[\s\S]*?Actualizado el <time datetime="(\d{4}-\d{2}-\d{2})">/) || [])[1]; return !d || !v || d.dateModified.slice(0, 10) === v; }, 'la fecha de actualización que se ve no es la que lee Google'],
  [p => p.articulo && autor(p.html), p => { const d = datos(p.html), u = d && d.author && d.author.url, o = u && todas.find(x => SITIO + x.url === u); return !!o && (u.endsWith('/nosotros') || todosLosDatos(o.html).some(x => x['@type'] === 'ProfilePage' && x.mainEntity && x.mainEntity.name === d.author.name)); }, 'el autor no tiene página propia con sus datos para Google'],
  [p => p.articulo && autor(p.html), p => { const d = datos(p.html), u = d && d.author && d.author.url; return !u || p.html.includes(`href="${u.slice(SITIO.length)}"`); }, 'la firma no enlaza a la página del autor'],
  // quien nos paga: sus enlaces llevan rel="sponsored", como pide Google
  [p => p.html.includes('class="paga'), p => (p.html.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || []).filter(f => f.includes('class="paga')).every(f => (f.match(/<a [^>]*href="https?:[^>]*>/g) || []).every(a => /rel="[^"]*\bsponsored\b/.test(a))), 'tiene un enlace a quien nos paga sin rel="sponsored"'],
  // lo que lee Google de todo el sitio
  [() => true, p => (p.html.match(/<link rel="canonical" href="([^"]+)"/) || [0, ''])[1].replace(/\/$/, '') === (SITIO + p.url).replace(/\/$/, ''), 'la dirección oficial (canonical) no es la de esta página'],
  [() => true, p => (p.html.match(/<meta property="og:url" content="([^"]+)"/) || [0, ''])[1].replace(/\/$/, '') === (SITIO + p.url).replace(/\/$/, ''), 'la dirección para compartir (og:url) no es la de esta página'],
  [() => true, p => !todosLosDatos(p.html).some(d => d.roto), 'tiene datos para Google que no se pueden leer'],
  [p => p.url === '/', p => /"@type":"WebSite"/.test(p.html) && /"@type":"Organization"/.test(p.html), 'el inicio no dice el nombre del sitio ni quién es'],
  [p => p.articulo, p => todosLosDatos(p.html).some(d => d['@type'] === 'BreadcrumbList' && d.itemListElement.length > 1), 'no lleva la ruta de navegación (miga) para Google'],
  [() => true, p => { const n = [...p.html.slice(p.html.search(/<main/), p.html.lastIndexOf('</main>')).matchAll(/<h([1-6])[\s>]/g)].map(m => +m[1]); return n.every((x, i) => !i || x - n[i - 1] < 2); }, 'se salta un nivel de título (por ejemplo, de h2 a h4)'],
  [() => true, p => { const i = [...p.html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); return new Set(i).size === i.length; }, 'tiene un id repetido'],
  [() => true, p => p.html.length < 400000, 'pesa demasiado (más de 400 KB de texto y código)'],
  [() => true, p => /<link rel="stylesheet" href="\/general\/estilos-[0-9a-f]{10}\.css">/.test(p.html), 'no usa la hoja de estilos única, la que hace rápido el sitio'],
  // enlaces dentro del sitio: que la página exista, que la sección exista y que no pase por una redirección
  [() => true, p => !enlaces(p).some(([x]) => x === 'roto'), p => 'tiene enlaces que no llevan a ninguna parte: ' + enlaces(p).filter(([x]) => x === 'roto').map(x => x[1]).join(', ')],
  [() => true, p => !enlaces(p).some(([x]) => x === 'vuelta'), p => 'tiene enlaces a una dirección vieja: ' + enlaces(p).filter(([x]) => x === 'vuelta').map(x => x[1]).join(', ')],
  [() => true, p => !todas.some(o => o !== p && titulo(o.html) === titulo(p.html)), 'tiene el mismo título que otra página'],
  [() => true, p => !todas.some(o => o !== p && bajada(o.html) === bajada(p.html)), 'tiene la misma descripción que otra página'],
  // tablas a prueba de errores (general/tablas.mjs): cada una dice la fila y como arreglarlo
  [() => true, p => !enlacesVacios(p).length, p => `tiene enlaces que no llevan a ninguna parte ("#" o vacíos): ${enlacesVacios(p).join(', ')}. Pon la dirección o quita el enlace`],
  [() => true, p => !variables(p).length, p => `muestra una variable de plantilla sin llenar: ${variables(p).join(', ')}. Escribe el texto que va ahí`],
  [() => true, p => !numeros(p).length, p => numeros(p).join('; ')],
  [() => true, p => !vencidas(p).length, p => `anuncia una fecha que ya pasó: ${vencidas(p).join('; ')}. Quita la oferta o pon la fecha nueva`],
  [() => true, p => !desorden(p).length, p => desorden(p).join('; ')],
  [() => true, p => !otroValor(p).length, p => `el mismo dato tiene dos valores: ${otroValor(p).join('; ')}`],
  // el <title> no repite una palabra seguida ("Bank Bank"): es lo que Google muestra
  [() => true, p => !/(?:^|\s)(\S{2,}) \1(?=[\s:,.]|$)/i.test(titulo(p.html)), p => `el <title> repite una palabra seguida: "${titulo(p.html)}". Quita la repetida (el nombre del banco va una sola vez)`],
];

// Consejos para quien escribe. No detienen nada: salen en el pull request para mejorar la pagina antes de unirla.
const DIAS = 45;
const consejos = [
  [() => true, p => !/(?:^|\s)(\S+(?: \S+)?) \1(?=\s|$)/i.test(principal(p.html)), p => `el título repite una palabra seguida: "${principal(p.html)}"`],
  [p => p.url !== '/', p => titulo(p.html).replace(/ · Invierte y Ahorra$/, '').length <= 65, p => `el título es largo y Google lo puede cortar (${titulo(p.html).replace(/ · Invierte y Ahorra$/, '').length} letras; lo cómodo es hasta 65): deja lo importante al principio`],
  [() => true, p => bajada(p.html).length >= 70 && bajada(p.html).length <= 170, p => `la descripción tiene ${bajada(p.html).length} letras (lo cómodo es entre 70 y 170)`],
  [p => p.articulo && p.url.split('/').length > 2, p => /class="fuentes"/.test(p.html), 'no tiene la lista de fuentes (<ul class="fuentes">)'],
  [p => datos(p.html), p => (Date.now() - new Date(datos(p.html).dateModified)) / 864e5 < DIAS, p => `se actualizó hace más de ${DIAS} días: revisa que los números sigan vigentes`],
  [() => true, p => !/—/.test(limpio(p.html.slice(p.html.search(/<main/)))), 'usa guiones largos'],
  [() => true, p => !/\bEspaña\b|\beuros?\b/i.test(limpio(p.html.slice(p.html.search(/<main/)).replace(/<script[\s\S]*?<\/script>/g, ''))), 'menciona España o euros'],
  [() => true, p => !porVencer(p).length, p => `tiene una fecha que vence en los próximos 7 días: ${porVencer(p).join('; ')}`],
  [() => true, p => !cambiosPasados(p).length, p => `anuncia un cambio con una fecha que ya pasó: ${cambiosPasados(p).join('; ')}. Escríbelo como algo que ya pasó`],
  [() => true, p => !programaPropio(p), 'trae pegado su propio programa de calculadora: quítalo, el general (general/calculadora.js) se pone solo'],
  [p => p.articulo, p => todas.some(o => o !== p && new RegExp(`href="${p.url}["#]`).test(o.html.slice(o.html.search(/<main/), o.html.lastIndexOf('</main>')))), 'ninguna otra página la enlaza desde su texto'],
];

const viejas = JSON.parse(readFileSync(join(raiz, 'vercel.json'), 'utf8')).redirects.filter(r => !r.has).map(r => new RegExp('^' + r.source.replace(/:\w+\*/g, '.*').replace(/:\w+/g, '[^/]+') + '$'));
const vistos = new Map();
function enlaces(p) {
  if (vistos.has(p)) return vistos.get(p);
  const malos = [];
  for (const [, crudo] of p.html.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/<a\b[^>]*?href="([^"]*)"/g)) {
    const l = crudo.replace(/&amp;/g, '&').replace(SITIO, '') || '/';
    if (/^(https?:|mailto:|tel:)/.test(l) || l === '#top') continue;
    const [ruta, ancla] = l.split('#'), va = ruta.split('?')[0] || p.url, otra = todas.find(o => o.url === va);
    if (viejas.some(r => r.test(va)) || /.\/$/.test(va) || /\.html$/.test(va)) malos.push(['vuelta', l]);
    else if (!otra ? !existsSync(join(pub, va)) : ancla && !otra.html.includes(` id="${ancla}"`)) malos.push(['roto', l]);
  }
  vistos.set(p, malos);
  return malos;
}

const paginas = [];
(function busca(c) {
  for (const e of readdirSync(join(pub, c), { withFileTypes: true })) {
    const r = join(c, e.name).replace(/\\/g, '/');
    if (e.isDirectory()) busca(r);
    else if (e.name.endsWith('.html')) paginas.push(r);
  }
})('');

const direccion = a => '/' + a.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
// las que no salen en Google (noindex) no se revisan
const todas = paginas.sort().map(a => ({ url: direccion(a), html: readFileSync(join(pub, a), 'utf8'), articulo: articulos.includes(a.split('/')[0]) && a.includes('/') }))
  .filter(p => !/<meta name="robots" content="[^"]*noindex/.test(p.html));
prepara(todas);
const pasa = lista => todas.flatMap(p => lista.filter(([aplica, cumple]) => aplica(p) && !cumple(p)).map(([, , dice]) => ({ url: p.url, dice: typeof dice === 'function' ? dice(p) : dice })));
const fallas = pasa(reglas), avisos = pasa(consejos);

// el mapa para Google: una linea por pagina, con la fecha del articulo
const mapa = readFileSync(join(pub, 'sitemap.xml'), 'utf8');
for (const p of todas) {
  const d = datos(p.html), linea = (mapa.split('\n').find(l => l.includes(`<loc>${SITIO}${p.url}</loc>`)) || '');
  if (!linea) fallas.push({ url: p.url, dice: 'no está en sitemap.xml' });
  else if (d && !linea.includes(`<lastmod>${d.dateModified.slice(0, 10)}</lastmod>`)) fallas.push({ url: p.url, dice: 'su fecha en sitemap.xml no es la del artículo' });
}

// las imagenes: cada una con su texto alternativo, sus medidas y su descripcion al compartir. Lo revisa general/imagenes.mjs,
// que dice que pagina, que imagen y como arreglarla. La guia para escribir un alt esta en CLAUDE.md, "Imágenes y texto alternativo".
for (const f of JSON.parse(execFileSync(process.execPath, [join(raiz, 'general/imagenes.mjs'), '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 }))) if (f.url.startsWith('(') || todas.some(p => p.url === f.url)) fallas.push(f);

// la misma cuenta en dos tablas debe decir lo mismo: si cambia una tasa, cambia en todas (tambien en el inicio)
const dicho = new Map();
for (const p of todas) for (const [t] of p.html.matchAll(/<table class="comparar[\s\S]*?<\/table>/g)) {
  const cols = [...t.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => limpio(m[1]));
  for (const [f] of t.split('</thead>').pop().matchAll(/<tr[\s>][\s\S]*?<\/tr>/g)) {
    const va = (f.match(/class="nombre" href="([^"#]+)/) || [])[1] || (/Esta página/.test(f) ? p.url : '');
    if (!va) continue;
    [...f.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].forEach((m, i) => {
      if (!/^(APY|Mensualidad|Cargo mensual|Para abrir|Mínimo para abrir|¿Acepta ITIN\?)/.test(cols[i] || '')) return;
      const k = `${va}|${cols[i]}`, v = limpio(m[1].replace(/<details class="dato nld[\s\S]*?<\/details>/g, 'No lo dice').replace(/<details class="dato[\s\S]*?<\/details>/g, '').replace(/<span class="senal[\s\S]*?<\/span>/g, '')).replace(/ ?El más (alto|bajo).*$/, '');
      if (!dicho.has(k)) dicho.set(k, new Map());
      if (!dicho.get(k).has(v)) dicho.get(k).set(v, []);
      dicho.get(k).get(v).push(p.url);
    });
  }
}
for (const [k, v] of dicho) if (v.size > 1) { const [va, col] = k.split('|'); fallas.push({ url: va, dice: `"${col}" no dice lo mismo en todas las tablas: ${[...v].map(([x, en]) => `${x} en ${en.slice(0, 3).join(', ')}${en.length > 3 ? ` y ${en.length - 3} más` : ''}`).join('; ')}` }); }

const lista = l => l.map(x => `${x.url}: ${x.dice}`).join('\n');
console.log(`Barrido: ${todas.length} páginas, ${reglas.length + 4} reglas, ${fallas.length} fallas, ${avisos.length} consejos.`);
if (fallas.length) console.log('\nFALLAS (hay que arreglarlas):\n' + lista(fallas));
if (avisos.length && process.argv.includes('--consejos')) console.log('\nCONSEJOS (no detienen nada):\n' + lista(avisos));

// En GitHub: el resumen de la corrida y, en un pull request, el comentario con lo que toca a las paginas que cambiaron.
const tabla = l => l.map(x => `- \`${x.url}\`: ${x.dice}`).join('\n');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Barrido\n${todas.length} páginas, ${reglas.length + 4} reglas.\n\n### Fallas: ${fallas.length}\n${tabla(fallas) || 'Ninguna.'}\n\n### Consejos: ${avisos.length}\n${tabla(avisos) || 'Ninguno.'}\n`);
if (process.env.COMENTARIO) {
  const suyas = new Set((process.env.CAMBIADAS || '').split(/\s+/).filter(a => a.endsWith('.html')).map(direccion)), tuyos = avisos.filter(x => suyas.has(x.url));
  if (fallas.length || tuyos.length) writeFileSync(process.env.COMENTARIO, `### Revisión de la página\n${fallas.length ? `**Arréglalo antes de unir:**\n${tabla(fallas.slice(0, 40))}\n\n` : 'Pasa todas las reglas.\n\n'}${tuyos.length ? `**Para que quede mejor (no detiene nada):**\n${tabla(tuyos.slice(0, 40))}\n\n` : ''}Los textos los decide quien lleva la página. Las reglas están en CLAUDE.md.\n`);
}
if (fallas.length) process.exit(1);

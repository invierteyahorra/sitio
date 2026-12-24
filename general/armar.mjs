// Arma el sitio que se publica. Vercel lo corre solo en cada cambio: node general/armar.mjs
// Copia todo a publico/ y pone la capa general en cada pagina: menu, logo, pie y flecha de volver arriba.
// Lo que una pagina traiga en esos lugares se reemplaza por lo de esta carpeta.
// Tambien quita el modo de prueba (franja y noindex,nofollow) y arma sitemap.xml con las paginas publicadas.
// Pone la portada de cada pagina (portadas/, hechas con general/portadas.mjs), sus fechas a la vista y los datos que lee Google.
// Para que una pagina no salga en Google: <meta name="robots" content="noindex">, sin nofollow.
import { existsSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const salida = join(raiz, 'publico');
const fuera = new Set(['general', 'marca', 'publico', 'node_modules', 'CLAUDE.md', 'README.md', 'vercel.json']);
const lee = p => readFileSync(join(raiz, p), 'utf8');
const arriba = lee('general/arriba.html').trim();
const abajo = lee('general/abajo.html').trim();
const SITIO = 'https://www.invierteyahorra.com';
const fechas = existsSync(join(raiz, 'general/fechas.json')) ? JSON.parse(lee('general/fechas.json')) : {};
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const FECHA = new RegExp(`(\\d{1,2}) de (${MESES.join('|')}) de (\\d{4})`);
const iso = m => `${m[3]}-${String(MESES.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
const larga = d => `${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]} de ${d.slice(0, 4)}`;
const texto = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// Las listas largas van plegadas, con el mismo boton en todo el sitio: los enlaces de "Mas sobre..." (.filas, mas de 6)
// y las fuentes (.fuentes, mas de 4). No cambia nada de lo que escribio el autor: solo lo envuelve. Google lee lo que hay adentro.
const flechaAbajo = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg>';
const boton = (ver, n) => `<summary><span class="mas">${ver}</span><span class="menos">Ocultar</span>${flechaAbajo}</summary>`;
function plegar(html) {
  const corte = html.search(/<main[\s>]/), fin = html.lastIndexOf('</main>');
  if (corte < 0 || fin < corte || /class="plegar"/.test(html)) return html;
  const medio = html.slice(corte, fin)
    .replace(/(<\/h2>\s*)(<div class="filas">(?:(?!<div|<\/div>)[\s\S])*<\/div>)/g, (t, h, lista) => { const n = (lista.match(/<a\s/g) || []).length; return n > 6 ? `${h}<details class="plegar">${boton(`Ver los ${n} enlaces`)}${lista}</details>` : t; })
    .replace(/(<\/h2>\s*)(<ul class="fuentes">(?:(?!<ul|<\/ul>)[\s\S])*<\/ul>)/g, (t, h, lista) => { const n = (lista.match(/<li[\s>]/g) || []).length; return n > 4 ? `${h}<details class="plegar">${boton(`Ver las ${n} fuentes`)}${lista}</details>` : t; });
  return html.slice(0, corte) + medio + html.slice(fin);
}

// En pantallas anchas el texto lleva al lado una columna fija con las secciones de la pagina ("En esta pagina"), para que no quede
// medio ancho vacio. Lo ancho (cabecera, puntos clave, indice, tabla para comparar) sigue de lado a lado; de ahi para abajo va el texto
// con la columna. No cambia nada de lo que escribio el autor: envuelve, y le pone id al titulo de seccion que no lo traiga.
const CAJAS = /<(\/?)(div|section|figure|details|nav|aside|ul|ol|dl|table|blockquote|form)\b([^>]*)>/g;
function columna(html) {
  const a = /<article class="art">\s*<div class="ancho">/.exec(html);
  if (!a || html.includes('class="con-riel"')) return html;
  const ini = a.index + a[0].length, resto = html.slice(ini), bloques = [];
  let hondo = 0, fin = -1, abre = null, t;
  CAJAS.lastIndex = 0;
  while ((t = CAJAS.exec(resto))) {
    if (!t[1]) { if (!hondo) abre = { tag: t[2], clase: (t[3].match(/class="([^"]*)"/) || [0, ''])[1], de: t.index }; hondo++; }
    else if (!hondo) { fin = t.index; break; }
    else if (!--hondo) { abre.a = t.index + t[0].length; bloques.push(abre); }
  }
  if (fin < 0) return html;
  const con = c => bloques.find(b => b.clase.split(' ').includes(c));
  // la tabla para comparar va de lado a lado solo cuando abre la pagina (a lo sumo con su titulo encima); mas abajo va con el texto
  const suelto = p => !bloques.some(b => p > b.de && p < b.a);
  const antes = b => [...resto.slice(0, b.de).matchAll(/<h2[\s>]/g)].filter(m => suelto(m.index)).length;
  const tabla = bloques.find(b => b.tag === 'table' && b.clase.split(' ').includes('comparar') && antes(b) < 2);
  const ancla = tabla || con('indice') || con('clave') || con('cab');
  if (!ancla) return html;
  const usados = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])), enlaces = [];
  const zona = resto.slice(ancla.a, fin).replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (todo, attrs, dentro, pos) => {
    const p = ancla.a + pos;
    if (!suelto(p)) return todo; // un titulo dentro de una caja no es una seccion de la pagina
    let id = (attrs.match(/\sid="([^"]+)"/) || [])[1];
    if (!id) {
      const base = 's-' + (texto(dentro).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'seccion');
      for (let n = 1; usados.has(id = n > 1 ? `${base}-${n}` : base); n++);
      usados.add(id);
      todo = `<h2 id="${id}"${attrs}>${dentro}</h2>`;
    }
    enlaces.push(`<a href="#${id}">${texto(dentro).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</a>`);
    return todo;
  });
  if (enlaces.length < 2) return html;
  return html.slice(0, ini) + resto.slice(0, ancla.a) + `<div class="con-riel"><div class="texto">${zona}</div><nav class="riel" aria-label="Secciones de esta página"><strong>En esta página</strong>${enlaces.join('')}</nav></div>` + resto.slice(fin);
}

// Portada y fechas, para la gente y para Google. No cambia lo que escribio el autor: marca sus fechas y suma la de publicacion.
function portadaYFechas(html, url) {
  let cabeza = '';
  // la portada de la pagina, si ya se hizo con general/portadas.mjs; si no, queda la imagen general
  const portada = existsSync(join(raiz, 'portadas', url.slice(1) + '.png')) ? `${SITIO}/portadas${url}.png` : '';
  // las otras dos formas que pide Google para sus resultados: cuadrada y 4:3
  const formas = portada ? ['-1x1', '-4x3'].filter(f => existsSync(join(raiz, 'portadas', url.slice(1) + f + '.png'))).map(f => `${SITIO}/portadas${url}${f}.png`) : [];
  if (portada) {
    html = html.replace(/<meta property="og:image(:(type|width|height|alt))?"[^>]*>/g, '').replace(/<meta name="twitter:(card|image)"[^>]*>/g, '');
    const titulo = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [0, ''])[1];
    cabeza += `<meta property="og:image" content="${portada}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="675"><meta property="og:image:alt" content="${texto(titulo).replace(/"/g, '&quot;')} · Invierte y Ahorra"><meta name="twitter:card" content="summary_large_image">`;
  }
  // Google puede mostrar la imagen grande
  if (!/<meta name="robots"/.test(html)) cabeza += '<meta name="robots" content="max-image-preview:large">';
  const autor = html.match(/<div class="autor">[\s\S]*?<\/div>\s*<\/div>/);
  if (autor) {
    const cambio = autor[0].match(new RegExp('Actualizad[oa] el ' + FECHA.source));
    const hoy = cambio ? iso(cambio) : '';
    const dicho = html.match(/<meta name="publicado" content="(\d{4}-\d{2}-\d{2})">/);
    let nacio = dicho ? dicho[1] : fechas[url] || hoy;
    if (hoy && nacio > hoy) nacio = hoy;
    // a la vista: se suma "Publicado el" antes de "Actualizado el"
    if (nacio && cambio && !/Publicad[oa] el/.test(autor[0])) html = html.replace(autor[0], autor[0].replace(cambio[0], `Publicado el ${larga(nacio)}. ${cambio[0]}`));
    const nombre = (autor[0].match(/Escrito por ([^<]+)/) || [0, ''])[1].trim();
    // arriba, debajo del titulo: quien lo escribio y cuando se actualizo, en pequeno
    if (nombre && hoy && !/class="firma"/.test(html)) html = html.replace(/<\/h1>/, () => `</h1><p class="firma">Por <strong>${nombre}</strong><span aria-hidden="true"> · </span>Actualizado el ${larga(hoy)}</p>`);
    // la portada a la vista, al lado del titulo (debajo en celular). Envuelve el titulo, la firma y la bajada sin tocarlos.
    // en la portada de una seccion (la tabla para comparar) el celular no la muestra ni la descarga: ahi la tabla va primero
    const comparador = url.split('/').length === 2;
    if (portada && !/class="portada-vista/.test(html)) html = html.replace(/<h1[^>]*>[\s\S]*?<\/h1>(\s*<p class="(firma|sub)"[^>]*>[\s\S]*?<\/p>)*/, t => `<div class="cab"><div class="cab-texto">${t}</div><img class="portada-vista${comparador ? ' solo-ancha' : ''}" src="/portadas${url}.png" width="1200" height="675" alt="" decoding="async"${comparador ? ' loading="lazy"' : ''}></div>`);
    const h1 = texto((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [0, ''])[1]);
    const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [0, ''])[1];
    const datos = { '@context': 'https://schema.org', '@type': 'Article', headline: h1.slice(0, 110), description: desc.replace(/&amp;/g, '&').replace(/&quot;/g, '"'), inLanguage: 'es-US', mainEntityOfPage: SITIO + url,
      image: [...formas, portada || `${SITIO}/compartir.jpg`],
      ...(nacio && { datePublished: `${nacio}T09:00:00-05:00` }), ...(hoy && { dateModified: `${hoy}T09:00:00-05:00` }),
      ...(nombre && { author: { '@type': 'Person', name: nombre, url: `${SITIO}/nosotros` } }),
      publisher: { '@type': 'Organization', name: 'Invierte y Ahorra', url: SITIO, logo: { '@type': 'ImageObject', url: `${SITIO}/apple-touch-icon.png` } } };
    cabeza += `<script type="application/ld+json">${JSON.stringify(datos).replace(/</g, '\\u003c')}</script>`;
  }
  // cada fecha escrita en el texto queda marcada para que Google la lea
  const corte = html.search(/<main[\s>]/), fin = html.lastIndexOf('</main>');
  if (corte > -1 && fin > corte) html = html.slice(0, corte) + html.slice(corte, fin).replace(/>([^<]+)</g, (t, x) => '>' + x.replace(new RegExp('((?:Publicad[oa]s?|Actualizad[oa]s?|Revisad[oa]s?) el )' + FECHA.source, 'g'), (_, a, d, m, y) => `${a}<time datetime="${iso([0, d, m, y])}">${d} de ${m} de ${y}</time>`) + '<') + html.slice(fin);
  return html.replace('</head>', () => cabeza + '</head>');
}

function vestir(html, nombre) {
  if (!/<body[^>]*>/.test(html) || !html.includes('</head>') || !html.includes('</body>')) throw new Error(`${nombre}: le falta <body>, </head> o </body>`);
  // quita lo que traiga la pagina
  html = html
    .replace(/<svg[^>]*>\s*<symbol id="a1"[\s\S]*?<\/symbol>\s*<\/svg>/, '')
    .replace(/<div class="prueba">[\s\S]*?<\/div>\s*<\/div>/, '')
    .replace(/<header class="menu[\s\S]*?<\/header>/, '')
    .replace(/<a class="arriba"[\s\S]*?<\/a>/, '')
    .replace(/<meta name="robots" content="noindex, ?nofollow">/, '')
    // el autor sin foto lleva sus iniciales, y la miga de las guias lleva a su portada
    .replace('<span class="foto">Foto</span>', '<span class="foto ini" aria-hidden="true">AB</span>')
    .replace('<a href="/">Inicio</a> · Guías</p><h1>Guías</h1>', '<a href="/">Inicio</a> · GUIAS</p><h1>Guías</h1>')
    .replace('<a href="/">Inicio</a> · Guías</p>', '<a href="/">Inicio</a> · <a href="/guias">Guías</a></p>')
    .replace(' · GUIAS</p>', ' · Guías</p>');
  // en las carpetas de contenido manda el diseno del sitio: salen los estilos que traiga la pagina y entran los nuestros
  if (/[\\/]/.test(nombre)) {
    html = html
      .replace(/<style[\s\S]*?<\/style>/g, '')
      .replace(/<link(?=[^>]*rel="stylesheet")(?![^>]*href="\/estilos\/)(?![^>]*fonts\.googleapis\.com)[^>]*>/g, '')
      .replace(/ style="([^"]*)"/g, (_, v) => {
        const queda = v.split(';').filter(x => x.trim() && !/^\s*(color|background[\w-]*|font|font-family|font-size|letter-spacing)\s*:/i.test(x)).join(';');
        return queda ? ` style="${queda}"` : '';
      });
    for (const hoja of ['articulo', 'home', 'piezas']) if (!html.includes(`/estilos/${hoja}.css`)) html = html.replace(/<head[^>]*>/, h => `${h}<link rel="stylesheet" href="/estilos/${hoja}.css">`);
  }
  html = plegar(html);
  html = portadaYFechas(html, '/' + nombre.replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '').replace(/\.html$/, ''));
  html = columna(html);
  // en las tablas para comparar, el nombre lleva al mismo analisis que el boton "Ver"
  html = html.replace(/<table class="comparar[^>]*>[\s\S]*?<\/table>/g, t => t.replace(/<tr[^>]*>[\s\S]*?<\/tr>/g, fila => {
    const boton = (fila.match(/<a [^>]*class="boton[^>]*>/) || [''])[0], a = (boton.match(/href="([^"]+)"/) || [0, ''])[1];
    return a ? fila.replace(/(<td[^>]*>)([^<]+)/, (_, td, n) => `${td}<a class="nombre" href="${a}">${n.trim()}</a>`) : fila;
  }));
  // pone la capa general
  const pie = /<footer[\s\S]*?<\/footer>(?![\s\S]*<\/footer>)/;
  html = pie.test(html) ? html.replace(pie, () => abajo) : html.replace('</body>', () => abajo + '\n</body>');
  html = html.replace(/<body[^>]*>/, b => b + arriba);
  const piezas = html.includes('/estilos/piezas.css') ? '' : '<link rel="stylesheet" href="/estilos/piezas.css">';
  return html.replace('</head>', () => piezas + '<link rel="stylesheet" href="/general/general.css"><script src="/general/general.js" defer></script></head>');
}

rmSync(salida, { recursive: true, force: true });
mkdirSync(join(salida, 'general'), { recursive: true });
for (const f of ['general.css', 'general.js']) cpSync(join(raiz, 'general', f), join(salida, 'general', f));

let paginas = 0;
const enGoogle = [];
function copiar(carpeta) {
  for (const e of readdirSync(join(raiz, carpeta), { withFileTypes: true })) {
    if (e.name.startsWith('.') || (!carpeta && fuera.has(e.name))) continue;
    const ruta = join(carpeta, e.name);
    if (e.isDirectory()) { mkdirSync(join(salida, ruta), { recursive: true }); copiar(ruta); }
    else if (e.name.endsWith('.html')) { const html = vestir(lee(ruta), ruta);
      writeFileSync(join(salida, ruta), html); paginas++;
      if (!/<meta name="robots" content="noindex/.test(html)) enGoogle.push('/' + ruta.replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '').replace(/\.html$/, ''));
    }
    else cpSync(join(raiz, ruta), join(salida, ruta));
  }
}
copiar('');
writeFileSync(join(salida, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + enGoogle.sort().map(u => `<url><loc>https://www.invierteyahorra.com${u}</loc></url>\n`).join('') + '</urlset>\n');
console.log(`Listo: ${paginas} paginas con la capa general, ${enGoogle.length} en sitemap.xml`);

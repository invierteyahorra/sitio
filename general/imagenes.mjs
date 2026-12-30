// Inventario de imagenes: recorre el sitio armado (publico/) y anota cada imagen de cada pagina con lo que le falta.
// Cuenta <img>, <picture>, SVG en linea, fondos puestos por CSS, la imagen al compartir (og y twitter),
// las imagenes de los datos para Google (JSON-LD) y los iconos del sitio.
//   node general/armar.mjs && node general/imagenes.mjs              muestra los totales
//   node general/imagenes.mjs --csv inventario.csv                   guarda una fila por imagen
//   node general/imagenes.mjs --lista                                 dice cada imagen sin resolver y como arreglarla
// El barrido (general/revisar.mjs) lo corre solo y suma sus fallas a las demas.
// Sale con error si queda alguna imagen sin resolver.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(raiz, 'publico');
const SITIO = 'https://www.invierteyahorra.com';
if (!existsSync(pub)) { console.error('Falta armar el sitio: node general/armar.mjs'); process.exit(2); }

const paginas = [];
(function busca(c) {
  for (const e of readdirSync(join(pub, c), { withFileTypes: true })) {
    const r = join(c, e.name).replace(/\\/g, '/');
    if (e.isDirectory()) busca(r); else if (e.name.endsWith('.html')) paginas.push(r);
  }
})('');
paginas.sort();

const atr = (t, n) => { const m = t.match(new RegExp(`\\s${n}="([^"]*)"`)); return m ? m[1] : (new RegExp(`\\s${n}(\\s|>|/)`).test(t) ? '' : null); };
const des = s => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const limpio = s => des(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const local = u => { const p = u.startsWith(SITIO) ? u.slice(SITIO.length) : u; return p.startsWith('/') ? join(pub, p.split('?')[0]) : ''; };

// las medidas reales de un archivo PNG, JPEG, WebP o ICO, leidas de su cabecera
function medidas(archivo) {
  if (!archivo || !existsSync(archivo)) return null;
  const b = readFileSync(archivo);
  if (b.toString('latin1', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('latin1', 0, 4) === 'RIFF') {
    const t = b.toString('latin1', 12, 16);
    if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (t === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
    if (t === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i < b.length;) { const m = b[i + 1], l = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + l; }
  }
  if (b.readUInt16LE(0) === 0 && b.readUInt16LE(2) === 1) { let w = 0, h = 0; for (let i = 0; i < b.readUInt16LE(4); i++) { const a = b[6 + i * 16] || 256; if (a > w) { w = a; h = b[7 + i * 16] || 256; } } return [w, h]; }
  return null;
}

// frases que no dicen nada, y el relleno de palabras clave
const vacio = /^(imagen|foto|fotograf[ií]a|logo|icono|[ií]cono|gr[aá]fica|portada|banner|image|picture)$/i;
const empieza = /^(imagen|foto|fotograf[ií]a|picture|image) (de|del|of)\b/i;
function calidadAlt(alt, { h1, archivo }) {
  const f = [];
  if (vacio.test(alt.trim())) f.push('el alt no dice nada ("' + alt + '"). Escribe lo que se ve y para qué está');
  if (empieza.test(alt)) f.push('el alt empieza por "imagen de" o "foto de". Quita esas palabras: empieza por lo que se ve');
  if (alt.length > 150) f.push(`el alt es muy largo (${alt.length} letras; lo cómodo es hasta 125). Deja una sola frase`);
  if (/\.(png|jpe?g|webp|svg|gif)$/i.test(alt) || (archivo && alt === archivo.split('/').pop())) f.push('el alt es el nombre del archivo. Escribe lo que se ve');
  if (alt.split(/,|\|/).length > 5) f.push('el alt amontona palabras separadas por comas. Escribe una frase natural: Google puede tomarlo como spam');
  const base = h1 && alt.replace(/ · Invierte y Ahorra$/, '').trim();
  if (h1 && base && base.toLowerCase() === h1.toLowerCase()) f.push('el alt repite el título de la página. Di lo que se ve en la imagen: el título ya está en la página');
  return f;
}

const filas = [];
const pon = (pagina, tipo, archivo, alt, medida, carga, falta, nota = '') => filas.push({ pagina, tipo, archivo, alt: alt === null ? '(no tiene)' : alt, medida, carga, estado: falta.length ? 'FALTA' : 'BIEN', falta: falta.join('; '), nota });

for (const p of paginas) {
  const html = readFileSync(join(pub, p), 'utf8');
  const url = '/' + p.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
  const h1 = limpio((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [0, ''])[1]);
  const cabeza = html.slice(0, html.indexOf('</head>'));

  // 1. <img>, sueltas o dentro de <picture>
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const t = m[0], src = atr(t, 'src') || '', alt = atr(t, 'alt'), w = atr(t, 'width'), h = atr(t, 'height'), f = [];
    const portada = /class="portada-vista/.test(t);
    const antes = html.slice(Math.max(0, m.index - 400), m.index), enlace = /<(a|button)\b[^>]*>\s*$/.test(antes);
    const real = medidas(local(src));
    if (alt === null) f.push('no tiene alt. Ponle alt="..." con lo que se ve, en una frase corta; si solo adorna, alt=""');
    else if (alt === '' && portada) f.push('la portada tiene el alt vacío. Lo pone general/armar.mjs: revisa que el dibujo de la página esté descrito en general/dibujos.json');
    else if (alt === '' && enlace) f.push('es un enlace o un botón y tiene el alt vacío. El alt debe decir a dónde lleva o qué hace');
    else if (alt) f.push(...calidadAlt(des(alt), { h1, archivo: src }));
    if (!w || !h) f.push('le faltan width y height. Pon el ancho y el alto del archivo, en pixeles, para que la página no salte al cargar');
    else if (real && Math.abs(w / h - real[0] / real[1]) > 0.02) f.push(`width y height (${w} x ${h}) no tienen la forma del archivo (${real[0]} x ${real[1]}). Usa las medidas del archivo`);
    if (src.startsWith('/') && !real && !/\.svg(\?|$)/.test(src)) f.push('el archivo no existe');
    if (atr(t, 'title') !== null && atr(t, 'title') === alt) f.push('el title repite el alt y un lector de pantalla lo dice dos veces. Quita el title');
    pon(url, portada ? 'img portada' : 'img', src, alt === null ? null : des(alt), w && h ? `${w} x ${h}` + (real ? ` (archivo ${real[0]} x ${real[1]})` : '') : '', [atr(t, 'loading') && 'loading=' + atr(t, 'loading'), atr(t, 'fetchpriority') && 'fetchpriority=' + atr(t, 'fetchpriority'), atr(t, 'srcset') && 'srcset'].filter(Boolean).join(' '), f);
  }
  for (const m of html.matchAll(/<source\b[^>]*srcset="([^"]*)"[^>]*>/g)) pon(url, 'picture source', m[1], '', '', '', []);

  // 2. SVG en linea: con nombre (role="img" y aria-label o <title>) o escondido (aria-hidden)
  const svgs = {};
  for (const m of html.matchAll(/<svg\b[^>]*>/g)) {
    const t = m[0], fin = html.indexOf('</svg>', m.index), dentro = html.slice(m.index, fin);
    const nombre = atr(t, 'aria-label') || (dentro.match(/<title[^>]*>([^<]+)<\/title>/) || [0, ''])[1];
    const oculto = atr(t, 'aria-hidden') === 'true', f = [];
    // el enlace o boton que lo envuelve, si lo hay
    const a = html.lastIndexOf('<a ', m.index), b = html.lastIndexOf('<button', m.index), s = html.lastIndexOf('<summary', m.index), ini = Math.max(a, b, s);
    const cierre = ini < 0 ? -1 : html.slice(ini, m.index).search(/<\/(a|button|summary)>/);
    let clase = oculto ? 'SVG decorativo (aria-hidden)' : 'SVG con nombre';
    if (ini >= 0 && cierre < 0) {
      const etq = html.slice(ini, html.indexOf('>', ini) + 1), cual = etq.match(/^<(\w+)/)[1], finE = html.indexOf(`</${cual}>`, ini);
      const textoE = limpio(html.slice(ini, finE).replace(/<svg[\s\S]*?<\/svg>/g, ''));
      if (oculto && !textoE && !atr(etq, 'aria-label')) f.push('icono dentro de un enlace o botón sin texto ni aria-label: no se sabe qué hace');
      if (oculto) clase = 'SVG icono en enlace o botón (aria-hidden)';
    }
    if (!oculto && !nombre) { f.push('SVG sin nombre y sin aria-hidden: ponle role="img" y aria-label, o aria-hidden="true" si es adorno'); clase = 'SVG sin resolver'; }
    else if (!oculto && atr(t, 'role') !== 'img') f.push('SVG con nombre pero sin role="img"');
    const k = [clase, nombre, f.join('; ')].join('|');
    (svgs[k] = svgs[k] || { clase, nombre, f, n: 0 }).n++;
  }
  for (const s of Object.values(svgs)) pon(url, s.clase, `en línea (${s.n} en la página)`, s.nombre, '', '', s.f);

  // 3. fondos puestos con style="" dentro de la pagina
  for (const m of html.matchAll(/style="[^"]*url\(([^)]*)\)[^"]*"/g)) pon(url, 'fondo CSS en la página', m[1].slice(0, 80), '', '', '', /^['"]?data:/.test(m[1]) ? [] : ['imagen puesta por CSS: Google no la indexa. Si informa, va en <img> con alt']);

  // 4. la imagen al compartir
  const meta = n => { const m = cabeza.match(new RegExp(`<meta (?:property|name)="${n}" content="([^"]*)"`)); return m ? des(m[1]) : null; };
  const og = meta('og:image'), ogAlt = meta('og:image:alt'), f4 = [];
  if (!og) f4.push('no tiene og:image');
  else {
    const real = medidas(local(og));
    if (!real) f4.push('el archivo de og:image no existe');
    else {
      if (meta('og:image:width') != real[0] || meta('og:image:height') != real[1]) f4.push(`og:image:width y height no son los del archivo (${real[0]} x ${real[1]})`);
      if (real[0] < 1200) f4.push('menos de 1200 px de ancho: Discover no la muestra grande');
    }
    if (ogAlt === null || !ogAlt.trim()) f4.push('no tiene og:image:alt. Agrega <meta property="og:image:alt" content="..."> con lo que se ve en la imagen');
    else f4.push(...calidadAlt(ogAlt, { h1, archivo: og }));
    pon(url, 'og:image', og.replace(SITIO, ''), ogAlt, real ? `${real[0]} x ${real[1]}` : '', '', f4, og.includes('/portadas/') ? '' : 'imagen general del sitio (el logo)');
  }
  if (!og) pon(url, 'og:image', '', null, '', '', f4);
  const tw = meta('twitter:image'), twAlt = meta('twitter:image:alt'), card = meta('twitter:card');
  pon(url, 'twitter:image', tw ? tw.replace(SITIO, '') : '(usa og:image)', twAlt, '', card || '', [...(card ? [] : ['no tiene twitter:card']), ...(twAlt ? calidadAlt(twAlt, { h1 }) : ['no tiene twitter:image:alt (la descripción de la imagen en X). Lo pone general/armar.mjs a partir de og:image:alt'])]);
  if (!/max-image-preview:large/.test(cabeza) && !/<meta name="robots" content="[^"]*noindex/.test(cabeza)) pon(url, 'meta robots', '', '', '', '', ['no tiene max-image-preview:large: Google no puede mostrar la imagen grande']);

  // 5. imagenes dentro de los datos para Google (JSON-LD)
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let d; try { d = JSON.parse(m[1]); } catch { pon(url, 'JSON-LD', '', '', '', '', ['los datos para Google no se pueden leer']); continue; }
    (function anda(o, de) {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) return o.forEach(x => anda(x, de));
      for (const [k, v] of Object.entries(o)) {
        if (k === 'image' || k === 'logo' || k === 'primaryImageOfPage' || k === 'thumbnailUrl') {
          for (const x of [].concat(v)) {
            const u = typeof x === 'string' ? x : x.url || x.contentUrl || '', real = medidas(local(u)), f = [];
            if (!real) f.push('el archivo no existe');
            else if (k === 'logo' && (real[0] < 112 || real[1] < 112)) f.push('logo de menos de 112 x 112');
            else if (k === 'image' && real[0] * real[1] < 50000) f.push('imagen de menos de 50,000 pixeles');
            pon(url, `JSON-LD ${o['@type'] || de} ${k}`, u.replace(SITIO, ''), typeof x === 'object' ? x.caption || x.name || '' : '', real ? `${real[0]} x ${real[1]}` : '', '', f);
          }
        } else anda(v, o['@type'] || de);
      }
    })(d, '');
  }
  // un articulo necesita sus tres formas
  const art = html.match(/"@type":"Article"[\s\S]*?"image":\[([^\]]*)\]/);
  if (art && og && og.includes('/portadas/') && !['-1x1.png', '-4x3.png'].every(x => art[1].includes(x))) pon(url, 'JSON-LD Article image', '', '', '', '', ['faltan las formas 4:3 o 1:1 de la portada']);

  // 6. iconos del sitio
  for (const m of cabeza.matchAll(/<link rel="(icon|shortcut icon|apple-touch-icon)"[^>]*>/g)) {
    const href = atr(m[0], 'href'), real = medidas(local(href)), f = [];
    if (!existsSync(local(href))) f.push('el archivo no existe');
    else if (real && real[0] !== real[1]) f.push('el icono no es cuadrado');
    pon(url, `icono (${m[1]})`, href, '', real ? `${real[0]} x ${real[1]}` : 'vector', '', f);
  }
}

// 7. fondos en las hojas de estilo: una fila por archivo
for (const e of readdirSync(join(pub, 'general')).filter(x => x.endsWith('.css'))) {
  const css = readFileSync(join(pub, 'general', e), 'utf8'), n = {};
  for (const m of css.matchAll(/url\(([^)]*)\)/g)) { const k = /^['"]?data:image/.test(m[1]) ? 'adorno dibujado en el CSS (flechas)' : /\.woff2?/.test(m[1]) ? '' : m[1]; if (k) n[k] = (n[k] || 0) + 1; }
  for (const [k, c] of Object.entries(n)) pon('(todo el sitio)', 'fondo CSS', `/general/${e}: ${k} (${c})`, '', '', '', k.startsWith('adorno') ? [] : ['imagen puesta por CSS: Google no la indexa. Si informa, va en <img> con alt']);
}

// cada dibujo que usa una portada tiene que estar descrito: de ahi sale el alt
{
  const dib = JSON.parse(readFileSync(join(raiz, 'general/dibujos.json'), 'utf8')), pal = JSON.parse(readFileSync(join(raiz, 'general/portadas-palabras.json'), 'utf8'));
  for (const [u, d] of Object.entries(pal)) if (d && d.dibujo && !dib[d.dibujo]) pon(u, 'dibujo de la portada', `general/dibujos/${d.dibujo}.svg`, '', '', '', [`el dibujo "${d.dibujo}" no está descrito. Agrega una línea en general/dibujos.json con lo que se ve, por ejemplo "un candado cerrado"`]);
  for (const e of readdirSync(join(raiz, 'general/dibujos')).filter(x => x.endsWith('.svg'))) if (!dib[e.slice(0, -4)]) pon('(todo el sitio)', 'dibujo de la portada', `general/dibujos/${e}`, '', '', '', [`el dibujo "${e.slice(0, -4)}" no está descrito. Agrega una línea en general/dibujos.json con lo que se ve, por ejemplo "un candado cerrado"`]);
}

// dos imagenes distintas no comparten el mismo alt
const porAlt = {};
for (const f of filas) if (/^(img|og:image)/.test(f.tipo) && f.alt && f.alt !== '(no tiene)') (porAlt[f.tipo + '|' + f.alt] = porAlt[f.tipo + '|' + f.alt] || new Set()).add(f.archivo);
for (const f of filas) { const s = porAlt[f.tipo + '|' + f.alt]; if (s && s.size > 1) { f.estado = 'FALTA'; f.falta = [f.falta, `${s.size} imágenes distintas comparten este alt. Cada imagen lleva el suyo`].filter(Boolean).join('; '); } }

const i = process.argv.indexOf('--csv');
if (i > 0) {
  const c = v => `"${String(v).replace(/"/g, '""')}"`;
  writeFileSync(process.argv[i + 1], '\ufeff' + ['página,tipo,archivo,alt actual,medidas,carga,estado,qué le falta,nota', ...filas.map(f => [f.pagina, f.tipo, f.archivo, f.alt, f.medida, f.carga, f.estado, f.falta, f.nota].map(c).join(','))].join('\n') + '\n');
}
if (process.argv.includes('--json')) { console.log(JSON.stringify(filas.filter(f => f.estado === 'FALTA').map(f => ({ url: f.pagina, dice: `la imagen ${f.archivo || f.tipo} (${f.tipo}): ${f.falta}` })))); process.exit(0); }
const tot = {};
for (const f of filas) { const t = f.tipo.replace(/ \(.*/, '').replace(/^JSON-LD.*/, 'JSON-LD (datos para Google)'); tot[t] = tot[t] || [0, 0]; tot[t][0]++; if (f.estado === 'FALTA') tot[t][1]++; }
console.log(`${paginas.length} páginas, ${filas.length} filas de imagen`);
for (const [t, [n, m]] of Object.entries(tot)) console.log(`  ${t}: ${n}` + (m ? `, ${m} sin resolver` : ''));
const faltas = {};
for (const f of filas) if (f.falta) for (const x of f.falta.split('; ')) { const k = x.replace(/\(\d+ x \d+\)/g, '').replace(/^\d+ /, ''); faltas[k] = (faltas[k] || 0) + 1; }
const mal = filas.filter(f => f.estado === 'FALTA');
if (mal.length) { console.log(`\nSin resolver: ${mal.length}`); for (const [k, n] of Object.entries(faltas).sort((a, b) => b[1] - a[1])) console.log(`  ${n} · ${k}`); if (process.argv.includes('--lista')) for (const f of mal) console.log(`  ${f.pagina} · ${f.tipo} · ${f.archivo}: ${f.falta}`); process.exit(1); }
console.log('\nCero imágenes sin resolver.');

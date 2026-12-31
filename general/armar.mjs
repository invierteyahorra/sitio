// Arma el sitio que se publica. Vercel lo corre solo en cada cambio: node general/armar.mjs
// Copia todo a publico/ y pone la capa general en cada pagina: menu, logo, pie y flecha de volver arriba.
// Lo que una pagina traiga en esos lugares se reemplaza por lo de esta carpeta.
// Tambien quita el modo de prueba (franja y noindex,nofollow) y arma sitemap.xml con las paginas publicadas.
// Pone la portada de cada pagina (portadas/, hechas con general/portadas.mjs), sus fechas a la vista y los datos que lee Google.
// Para que una pagina no salga en Google: <meta name="robots" content="noindex">, sin nofollow.
import { existsSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conDatos, sinCalculadoraPegada, calculadoraLlena, programaCalculadora } from './datos.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const salida = join(raiz, 'publico');
const fuera = new Set(['general', 'marca', 'datos', 'publico', 'node_modules', 'CLAUDE.md', 'README.md', 'vercel.json']);
const lee = p => readFileSync(join(raiz, p), 'utf8');
const arriba = lee('general/arriba.html').trim();
const abajo = lee('general/abajo.html').trim();
const SITIO = 'https://www.invierteyahorra.com';
const fechas = existsSync(join(raiz, 'general/fechas.json')) ? JSON.parse(lee('general/fechas.json')) : {};
// Quien escribe: general/autores.json dice la pagina de cada autor, su cargo y sus perfiles publicos.
// De ahi salen el enlace de la firma, los datos de autor que lee Google y la pagina de perfil. La foto sale sola cuando el archivo existe.
const autores = existsSync(join(raiz, 'general/autores.json')) ? JSON.parse(lee('general/autores.json')) : {};
const fotoDe = a => a && a.foto && existsSync(join(raiz, a.foto.slice(1))) ? a.foto : '';
const ORG = `${SITIO}/#organizacion`;
const persona = (nombre, a) => ({ '@type': 'Person', '@id': `${SITIO}${a.url}#persona`, name: nombre, url: SITIO + a.url, ...(a.cargo && { jobTitle: a.cargo }), ...(a.sameAs?.length && { sameAs: a.sameAs }) });
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const FECHA = new RegExp(`(\\d{1,2}) de (${MESES.join('|')}) de (\\d{4})`);
const iso = m => `${m[3]}-${String(MESES.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
const larga = d => `${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]} de ${d.slice(0, 4)}`;
const dir = nombre => '/' + nombre.replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '').replace(/\.html$/, ''); // la direccion de un archivo
const texto = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// Las listas largas van plegadas, con el mismo boton en todo el sitio: los enlaces de "Mas sobre..." (.filas, mas de 6)
// y las fuentes (.fuentes, mas de 4). No cambia nada de lo que escribio el autor: solo lo envuelve. Google lee lo que hay adentro.
const flechaAbajo = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg>';
const boton = (ver, n) => `<summary><span class="mas">${ver}</span><span class="menos">Ocultar</span>${flechaAbajo}</summary>`;
// Zona, fecha vieja y "No lo dice" a la vista. Sale de lo que el autor ya escribio en el analisis de cada cuenta
// (la nota bajo su tabla de condiciones). No cambia ningun dato: solo lo acerca al numero.
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const deCuenta = {};
const cuenta = url => deCuenta[url] ??= (() => {
  const f = url.slice(1) + '.html';
  if (!url.slice(1) || !existsSync(join(raiz, f))) return {};
  const h = lee(f), nota = ((h.match(/<table class="ficha-t[\s\S]*?<\/table>\s*<p class="nota"[^>]*>([\s\S]*?)<\/p>/) || [])[1] || '').replace(/<[^>]+>/g, ' ');
  const ds = [...nota.matchAll(/(leída el )?(\d{1,2}) de ([a-z]+) de (20\d\d)/g)].filter(m => !m[1] && MES.includes(m[3])).map(m => new Date(+m[4], MES.indexOf(m[3]), +m[2])).sort((a, b) => a - b);
  const d = ds[0], mes = d && `${MES[d.getMonth()]} de ${d.getFullYear()}`;
  return { zona: /ZIP code \d{5}|para Miami, Florida|sureste de Florida/.test(nota) ? 'Miami' : '', fecha: d ? `${d.getDate()} de ${mes}` : '', vieja: d && (Date.now() - d) / 864e5 > 90 ? mes : '',
    banco: (h.match(/<div class="bts"><a class="boton" href="([^"]+)"[^>]*>Ir a la página de ([^<]+)</) || []).slice(1) };
})();
const dato = (rotulo, texto, clase = '') => `<details class="dato ${clase}" name="dato"><summary>${rotulo}</summary><span>${texto}</span></details>`;
const NLD = dato('No lo dice', 'El banco no publica este dato en su página. No quiere decir que sea gratis: confírmalo con el banco antes de abrir.', 'nld');
const avisos = (c, mira) => (c.zona ? dato(`Tasa de ${c.zona}`, `Este banco paga distinto según la zona. Esta es la tasa de ${c.zona}, Florida. ${mira}`) : '')
  + (c.vieja ? dato(`Tasa de ${c.vieja}`, `La fecha que da el banco para esta tasa es el ${c.fecha}. Puede haber cambiado: confírmala en la página del banco.`, 'vieja') : '');
const nld = t => t.replace(/(<td[^>]*>)\s*No lo dice\s*(<\/td>)/g, (_, a, b) => a + NLD + b);
function datosALaVista(html, url) {
  html = html.replace(/<table class="comparar[^>]*>[\s\S]*?<\/table>/g, t => t.replace(/<tr[^>]*>[\s\S]*?<\/tr>/g, fila => {
    const a = (((fila.match(/<a [^>]*class="boton[^>]*>/) || [''])[0]).match(/href="([^"]+)"/) || [0, ''])[1];
    const x = avisos(cuenta(a || url), 'Mira la de tu zona en la página del banco.');
    fila = nld(fila);
    return x ? fila.replace(/(<td data-t="APY[^"]*"[^>]*>[\s\S]*?)(<\/td>)/, (_, i, f) => i + x + f) : fila;
  }));
  const c = cuenta(url);
  return html.replace(/<table class="ficha-t[\s\S]*?<\/table>/, t => nld(t).replace(/(<th scope="row">APY[^<]*<\/th><td[^>]*>[^<]*)(<\/td>)/, (_, i, f) =>
    i + avisos(c, c.banco?.[0] ? `<a href="${c.banco[0]}" target="_blank" rel="noopener">Mira la de tu zona en ${c.banco[1]}</a>.` : '') + (c.fecha && !c.vieja ? `<small class="al">Según el banco, al ${c.fecha}</small>` : '') + f));
}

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
  // un titulo que quedo arriba, a lo ancho (el de la tabla que abre un comparativo), es la seccion 01: lleva su numero y las de abajo siguen la cuenta
  let ya = 0;
  const arribaDe = resto.slice(0, ancla.a).replace(/<h2(?![^>]*data-n=)/g, (t, pos) => suelto(pos) ? `<h2 data-n="${String(++ya).padStart(2, '0')}"` : t);
  return html.slice(0, ini) + arribaDe + `<div class="con-riel"><div class="texto">${secciones(zona, ya)}</div><nav class="riel" aria-label="Secciones de esta página"><strong>En esta página</strong>${enlaces.join('')}</nav></div>` + resto.slice(fin);
}

// La plantilla de los articulos (Leo, 2026-12-30). Lo que se consulta va en caja; lo que se lee va sobre el fondo.
// Cada h2 con lo que le sigue es una seccion, numerada. La clase de seccion sale de las piezas que trae, asi que el autor
// no escribe nada distinto. No cambia ningun texto: solo envuelve y pone clases. Los estilos estan en general/general.css.
const VACIOS = new Set(['br', 'img', 'input', 'hr', 'meta', 'link', 'source', 'wbr', 'col', 'area', 'base', 'embed', 'track']);
const ETIQUETA = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
// los hijos directos de un pedazo de pagina: [{ tag, clase, de, a }]. Si las etiquetas no cuadran, devuelve null y la pagina queda como venia.
function hijos(s) {
  const lista = [], pila = [];
  let m, abre = null;
  ETIQUETA.lastIndex = 0;
  while ((m = ETIQUETA.exec(s))) {
    if (!m[3]) { if (m[1] && !pila.length) lista.push({ tag: m[1], clase: '', de: m.index, a: m.index + m[0].length }); continue; }
    const tag = m[3].toLowerCase(), fin = m.index + m[0].length;
    if (m[2]) {
      if (pila.at(-1) !== tag) { if (!pila.includes(tag)) return null; while (pila.at(-1) !== tag) pila.pop(); }
      pila.pop();
      if (!pila.length && abre) { abre.a = fin; lista.push(abre); abre = null; }
    } else if (VACIOS.has(tag) || /\/\s*$/.test(m[4])) { if (!pila.length) lista.push({ tag, clase: (m[4].match(/class="([^"]*)"/) || [0, ''])[1], de: m.index, a: fin }); }
    else { if (!pila.length) abre = { tag, clase: (m[4].match(/class="([^"]*)"/) || [0, ''])[1], de: m.index, dentro: fin }; pila.push(tag); }
  }
  return pila.length ? null : lista;
}
const tiene = (h, c) => h.clase.split(' ').includes(c);
function secciones(zona, ya = 0) {
  const todo = hijos(zona);
  if (!todo) return zona;
  const h2s = todo.filter(h => h.tag === 'h2');
  if (!h2s.length) return zona;
  let sale = zona.slice(0, h2s[0].de);
  h2s.forEach((h2, i) => {
    const hasta = i + 1 < h2s.length ? h2s[i + 1].de : zona.length, n = String(ya + i + 1).padStart(2, '0');
    let cuerpo = zona.slice(h2.a, hasta);
    const piezas = todo.filter(x => x.de >= h2.a && x.a <= hasta), titulo = texto(zona.slice(h2.de, h2.a));
    // la clase de seccion sale de lo que trae adentro
    const tipo = /<table class="comparar/.test(cuerpo) ? 'tabla' : /<table class="ficha-t/.test(cuerpo) ? 'ficha' : /<div class="faq"/.test(cuerpo) ? 'faq'
      : piezas.some(x => tiene(x, 'plegar') || tiene(x, 'fuentes') || tiene(x, 'filas')) ? 'cierre' : piezas.some(x => tiene(x, 'calc')) && piezas.length <= 2 ? 'calc' : /^opini[oó]n/i.test(titulo) ? 'opinion' : 'texto';
    const pareja = tipo === 'texto' && piezas.some(x => tiene(x, 'clave'));
    const modo = tipo === 'tabla' ? 'tabla' : tipo === 'cierre' ? 'cierre' : tipo === 'texto' && !pareja ? 'lee' : 'caja';
    // dos subtitulos o mas: cada h3 con lo que le sigue es un bloque, para ponerlos lado a lado
    const h3s = piezas.filter(x => x.tag === 'h3');
    if (h3s.length >= 2 && tipo !== 'tabla') {
      const base = h2.a, cortes = [...h3s.map(x => x.de - base), cuerpo.length];
      cuerpo = cuerpo.slice(0, cortes[0]) + '<div class="subs">' + h3s.map((_, k) => `<div class="sub-b">${cuerpo.slice(cortes[k], cortes[k + 1])}</div>`).join('') + '</div>';
    }
    const cabeza = zona.slice(h2.de, h2.a).replace(/^<h2/, `<h2 data-n="${n}"`);
    sale += `<section class="sec" data-n="${n}" data-tipo="${tipo}" data-modo="${modo}"><div class="hoja">${cabeza}<div class="sec-c">${cuerpo}</div></div></section>`;
  });
  return sale;
}
// Piezas que se marcan solas en el articulo, sin tocar el texto: "Lo mas importante" (la primera caja), las parejas a favor y en contra,
// el parrafo de "Valoracion:" y, en la tabla para comparar, la fila del banco de la pagina (la unica sin enlace a otro analisis).
function marcas(html) {
  const a = html.indexOf('<article class="art">'), z = html.lastIndexOf('</article>');
  if (a < 0 || z < a) return html;
  let art = html.slice(a, z);
  art = art.replace('<div class="clave">', '<div class="clave resumen">');
  art = art.replace(/<div class="clave">(<div>\s*<strong class="t">([^<]*)<\/strong>[\s\S]*?)(<div>(\s*<strong class="t">)([^<]*)<\/strong>)/g, (t, uno, t1, dos, abre, t2) =>
    /favor|convenir/i.test(t1) && /contra|no es para ti/i.test(t2) && !/<strong class="t">/.test(uno.slice(uno.indexOf('</strong>')))
      ? `<div class="clave pareja">${uno.replace(/^<div>/, '<div class="si">')}${dos.replace(/^<div>/, '<div class="no">')}` : t);
  art = art.replace(/<p>Valoración:/g, '<p class="valor"><strong>Valoración:</strong>');
  art = art.replace(/<table class="comparar[^>]*>[\s\S]*?<\/table>/g, t => t.replace(/<tr>(\s*<td[^>]*>\s*<strong>)((?:(?!<\/tr>)[\s\S])*<\/tr>)/g, (f, ini, resto) => /class="boton/.test(resto) ? f : `<tr class="esta">${ini}${resto}`));
  return html.slice(0, a) + art + html.slice(z);
}

// Las graficas del resultado de las calculadoras (Leo, 2026-12-30). Ahorro y CD: Comparar, Con el tiempo y Total, en pestanas.
// Cuenta de cheques: una sola (Con el tiempo) y la linea de la cuenta sin mensualidad. Codigos amigos: una sola, quien abre y quien invita.
// Aqui se deja el lugar ya hecho (las pestanas y el espacio de la grafica), para que nada salte al cargar; general/general.js las dibuja
// con los mismos datos que la calculadora ya trae (sus listas de APY y de plazo). Solo hay pestanas si hay mas de una grafica.
// En el inicio el programa de la pagina mueve todas las listas de pestanas que encuentra: ahi el rol lo pone general/general.js.
const pestanas = (id, vistas, rol) => (vistas.length > 1 ? `<div class="g-tabs"${rol ? ' role="tablist"' : ''} aria-label="Cómo ver el resultado">${vistas.map((v, n) => `<button type="button" role="tab" id="${id}-t${n}" aria-controls="${id}" aria-selected="${!n}"${n ? ' tabindex="-1"' : ''}>${v}</button>`).join('')}</div>` : '');
const grafica = (id, vistas, v = 'g1') => `<div class="graf num" id="${id}"${vistas.length > 1 ? ' role="tabpanel"' : ''} data-v="${v}"></div>`;
function graficas(html) {
  if (html.includes('class="graf')) return html;
  const rol = !html.includes("querySelectorAll('[role=tablist]')"), tres = ['Comparar', 'Con el tiempo', 'Total'];
  const pon = (k, vistas, v, mas = '') => { html = html.replace(new RegExp(`(<div class="res[^"]*">)((?:(?!</div>)[\\s\\S])*?<output id="r-${k}">[^<]*</output>)`), (_, abre, dentro) => abre + pestanas('graf-' + k, vistas, rol) + dentro + grafica('graf-' + k, vistas, v) + mas); };
  pon('ahorrar', tres);
  pon('cd', tres);
  pon('cheques', ['Con el tiempo'], 'g2', '<p class="g-linea num"><span>Con una cuenta sin mensualidad</span><b>$0</b></p>');
  return html.replace(/<div class="ley" id="ca-ley">(?:(?!<\/div>)[\s\S])*<\/div>/, m => m + grafica('graf-amigos', ['Quién gana']));
}

// Portada y fechas, para la gente y para Google. No cambia lo que escribio el autor: marca sus fechas y suma la de publicacion.
// El texto alternativo de cada portada: lo que se ve en el dibujo (general/dibujos.json) y de que pagina es, con las mismas
// pocas palabras que lleva escritas (general/portadas-palabras.json). "vista" va en el alt de la imagen del articulo;
// "social" describe la imagen completa al compartir el enlace (og:image:alt y twitter:image:alt). No repiten el titulo pegado.
const queSeVe = JSON.parse(lee('general/dibujos.json')), pocas = JSON.parse(lee('general/portadas-palabras.json'));
const temaDe = { 'cuentas-de-ahorro': 'ahorro-monedas', 'certificados-de-deposito': 'cd-calendario', 'cuentas-de-cheques': 'cheques-tarjeta', guias: 'guia-libro' }; // igual que en general/portadas.mjs
const enAtributo = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function altDePortada(url, titulo) {
  const d = typeof pocas[url] === 'string' ? { palabras: pocas[url] } : pocas[url] || {};
  const corto = d.palabras || (/: (cuenta|certificado)/.test(titulo) ? titulo.split(': ')[0] : titulo);
  const dibujo = queSeVe[d.dibujo || temaDe[url.split('/')[1]]] || '', solo = dibujo.replace(/^(un|una|unos|unas) /, '');
  return { vista: enAtributo(`${dibujo ? solo[0].toUpperCase() + solo.slice(1) + '. ' : ''}Portada de «${corto}»`),
    social: enAtributo(`Portada de Invierte y Ahorra con el título «${corto}»${dibujo ? ` y el dibujo de ${dibujo}` : ''}`) };
}

function portadaYFechas(html, url) {
  let cabeza = '';
  // la portada de la pagina, si ya se hizo con general/portadas.mjs; si no, queda la imagen general
  const portada = existsSync(join(raiz, 'portadas', url.slice(1) + '.png')) ? `${SITIO}/portadas${url}.png` : '';
  // las otras dos formas que pide Google para sus resultados: cuadrada y 4:3
  const formas = portada ? ['-1x1', '-4x3'].filter(f => existsSync(join(raiz, 'portadas', url.slice(1) + f + '.png'))).map(f => `${SITIO}/portadas${url}${f}.png`) : [];
  if (portada) {
    html = html.replace(/<meta property="og:image(:(type|width|height|alt))?"[^>]*>/g, '').replace(/<meta name="twitter:(card|image(:alt)?)"[^>]*>/g, '');
    const titulo = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [0, ''])[1];
    cabeza += `<meta property="og:image" content="${portada}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="675"><meta property="og:image:alt" content="${altDePortada(url, texto(titulo)).social}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image:alt" content="${altDePortada(url, texto(titulo)).social}">`;
  } else if (!/<meta name="twitter:image:alt"/.test(html)) {
    // sin portada propia (inicio, nosotros...): la descripcion de la imagen general vale tambien para X
    const dice = html.match(/<meta property="og:image:alt" content="([^"]*)"/);
    if (dice) cabeza += `<meta name="twitter:image:alt" content="${dice[1]}">`;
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
    const quien = autores[nombre];
    if (nombre && hoy && !/class="firma"/.test(html)) html = html.replace(/<\/h1>/, () => `</h1><p class="firma">Por <strong>${quien ? `<a href="${quien.url}">${nombre}</a>` : nombre}</strong><span aria-hidden="true"> · </span>Actualizado el ${larga(hoy)}</p>`);
    // la portada a la vista, al lado del titulo (debajo en celular). Envuelve el titulo, la firma y la bajada sin tocarlos.
    // en la portada de una seccion (la tabla para comparar) el celular no la muestra ni la descarga: ahi la tabla va primero
    const comparador = url.split('/').length === 2;
    if (portada && !/class="portada-vista/.test(html)) html = html.replace(/<h1[^>]*>[\s\S]*?<\/h1>(\s*<p class="(firma|sub)"[^>]*>[\s\S]*?<\/p>)*/, t => `<div class="cab"><div class="cab-texto">${t}</div><img class="portada-vista${comparador ? ' solo-ancha' : ''}" src="/portadas${url}${existsSync(join(raiz, 'portadas', url.slice(1) + '-vista.webp')) ? '-vista.webp' : '.png'}" width="1200" height="675" alt="${altDePortada(url, texto((t.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [0, ''])[1])).vista}" decoding="async"${comparador ? ' loading="lazy"' : ' fetchpriority="high"'}></div>`);
    // el nombre de la caja del autor lleva a su pagina, y su foto reemplaza las iniciales cuando existe
    if (quien) {
      html = html.replace(/(<div class="autor">[\s\S]*?<strong>Escrito por )([^<]+)(<\/strong>)/, (_, a, n, c) => `${a}<a href="${quien.url}">${n.trim()}</a>${c}`);
      if (fotoDe(quien)) html = html.replace(/(<div class="autor">)<span class="foto[^"]*"[^>]*>[^<]*<\/span>/, (_, a) => `${a}<img class="foto" src="${fotoDe(quien)}" width="136" height="136" alt="${nombre}" loading="lazy" decoding="async">`);
    }
    const h1 = texto((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [0, ''])[1]);
    const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [0, ''])[1];
    const datos = { '@context': 'https://schema.org', '@type': 'Article', headline: h1.slice(0, 110), description: desc.replace(/&amp;/g, '&').replace(/&quot;/g, '"'), inLanguage: 'es-US', mainEntityOfPage: SITIO + url,
      image: [...formas, portada || `${SITIO}/compartir.jpg`],
      ...(nacio && { datePublished: `${nacio}T09:00:00-05:00` }), ...(hoy && { dateModified: `${hoy}T09:00:00-05:00` }),
      ...(nombre && { author: quien ? persona(nombre, quien) : { '@type': 'Person', name: nombre, url: `${SITIO}/nosotros` } }),
      publisher: { '@type': 'Organization', '@id': ORG, name: 'Invierte y Ahorra', url: SITIO, logo: { '@type': 'ImageObject', url: `${SITIO}/apple-touch-icon.png` } } };
    if (nacio) cabeza += `<meta property="article:published_time" content="${nacio}T09:00:00-05:00">`;
    if (hoy) { cabeza += `<meta property="article:modified_time" content="${hoy}T09:00:00-05:00">`; cambiadas[url] = hoy; }
    cabeza += `<script type="application/ld+json">${JSON.stringify(datos).replace(/</g, '\\u003c')}</script>`;
  }
  // cada fecha escrita en el texto queda marcada para que Google la lea
  const corte = html.search(/<main[\s>]/), fin = html.lastIndexOf('</main>');
  if (corte > -1 && fin > corte) html = html.slice(0, corte) + html.slice(corte, fin).replace(/>([^<]+)</g, (t, x) => '>' + x.replace(new RegExp('((?:Publicad[oa]s?|Actualizad[oa]s?|Revisad[oa]s?) el )' + FECHA.source, 'g'), (_, a, d, m, y) => `${a}<time datetime="${iso([0, d, m, y])}">${d} de ${m} de ${y}</time>`) + '<') + html.slice(fin);
  return html.replace('</head>', () => cabeza + '</head>');
}

// Lo que Google lee del sitio y de donde esta cada pagina: el nombre del sitio y quien es (en el inicio), y la miga de pan (en las demas).
const cambiadas = {}; // direccion -> fecha de "Actualizado el", para sitemap.xml
const enDatos = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;
function datosDelSitio(html, url) {
  if (url === '/') return html.replace('</head>', () => enDatos({ '@graph': [
    { '@type': 'WebSite', '@id': `${SITIO}/#sitio`, name: 'Invierte y Ahorra', alternateName: 'invierteyahorra.com', url: `${SITIO}/`, inLanguage: 'es-US', publisher: { '@id': `${SITIO}/#organizacion` } },
    { '@type': 'Organization', '@id': `${SITIO}/#organizacion`, name: 'Invierte y Ahorra', url: `${SITIO}/`, logo: `${SITIO}/apple-touch-icon.png`, email: 'info@invierteyahorra.com', description: 'Sitio en español para comparar cuentas de ahorro, CDs y cuentas de cheques en Estados Unidos.' }] }) + '</head>');
  // la pagina de un autor es una pagina de perfil: quien es, su cargo, sus perfiles publicos y para quien escribe
  const [nombre, a] = Object.entries(autores).find(([, x]) => x.url === url) || [];
  if (a) { const dia = (html.match(/Actualizad[oa] el <time datetime="(\d{4}-\d{2}-\d{2})">/) || [])[1];
    html = html.replace('</head>', () => enDatos({ '@type': 'ProfilePage', '@id': `${SITIO}${url}`, url: SITIO + url, inLanguage: 'es-US', ...(dia && { dateModified: `${dia}T09:00:00-05:00` }),
      mainEntity: { ...persona(nombre, a), ...(a.descripcion && { description: a.descripcion }), ...(fotoDe(a) && { image: SITIO + fotoDe(a) }), worksFor: { '@type': 'Organization', '@id': ORG, name: 'Invierte y Ahorra', url: `${SITIO}/` } } }) + '</head>'); }
  if (url === '/nosotros') html = html.replace('</head>', () => enDatos({ '@type': 'AboutPage', url: SITIO + url, name: 'Quiénes somos', inLanguage: 'es-US', mainEntity: { '@type': 'Organization', '@id': ORG, name: 'Invierte y Ahorra', url: `${SITIO}/` } }) + '</head>');
  const miga = (html.match(/<p class="miga">([\s\S]*?)<\/p>/) || [])[1];
  if (!miga) return html;
  const pasos = miga.split('·').map(x => ({ name: texto(x), a: (x.match(/href="(\/[^"]*)"/) || [])[1] })).filter(x => x.name);
  // si la miga termina en un enlace (las guias), el ultimo paso es la pagina misma
  if (pasos.length && pasos.at(-1).a) pasos.push({ name: texto((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [0, ''])[1]) });
  if (pasos.length < 2) return html;
  return html.replace('</head>', () => enDatos({ '@type': 'BreadcrumbList', itemListElement: pasos.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, ...(x.a && i < pasos.length - 1 && { item: SITIO + x.a }) })) }) + '</head>');
}

// Velocidad: las hojas de estilo de la pagina salen juntas en un solo archivo, y las letras cargan sin frenar la pagina.
// El nombre del archivo lleva una huella de lo que dice: el navegador lo guarda un ano, y si algo cambia, cambia el nombre.
const conHuella = (nombre, tipo, cuerpo) => {
  const f = `${nombre}-${createHash('sha1').update(cuerpo).digest('hex').slice(0, 10)}.${tipo}`;
  writeFileSync(join(salida, 'general', f), cuerpo);
  return `/general/${f}`;
};
function acelerar(html) {
  const hojas = [];
  html = html.replace(/<link rel="stylesheet" href="\/((?:estilos|general)\/[\w-]+\.css)">/g, (_, f) => { if (!hojas.includes(f)) hojas.push(f); return hojas.length === 1 ? '<!--estilos-->' : ''; });
  const css = conHuella('estilos', 'css', hojas.map(lee).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, '\n'));
  return html.replace('<!--estilos-->', `<link rel="stylesheet" href="${css}">`)
    .replace('<script src="/general/general.js" defer>', () => `<script src="${conHuella('general', 'js', lee('general/general.js'))}" defer>`)
    .replace('<script src="/general/calculadora.js" defer>', () => `<script src="${conHuella('calculadora', 'js', programaCalculadora())}" defer>`)
    .replace(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">/, '')
    .replace(/<link href="(https:\/\/fonts\.googleapis\.com\/[^"]+)" rel="stylesheet">/, (_, u) => `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${u}" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="${u}"></noscript>`)
    // al pasar por un enlace del sitio, el navegador prepara esa pagina y abre al instante
    .replace('</body>', () => '<script type="speculationrules">{"prerender":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script></body>');
}

// Google Tag Manager: el contenedor de Leo, en todas las paginas. Es el codigo oficial de Google, sin cambios.
const GTM = 'GTM-5J33Z3HB';
// Consentimiento (Consent Mode de Google): para quien nos visita desde Europa (Espacio Economico Europeo, Reino Unido y Suiza), las cookies
// de medicion empiezan apagadas y solo se prenden si la persona acepta en el aviso (general/general.js). Google decide la region por la visita.
// En el resto del mundo todo sigue igual. Va antes de Tag Manager para que lo lea al cargar.
const EUROPA = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' ');
const CONSENTIMIENTO = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',region:${JSON.stringify(EUROPA)},wait_for_update:500});try{if(localStorage.getItem('cookies')==='si')gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});}catch(e){}try{var q=location.search.match(/[?&]equipo=(si|no)\\b/);if(q)localStorage.setItem('equipo',q[1]);if(localStorage.getItem('equipo')==='si')dataLayer.push({traffic_type:'internal'});}catch(e){}`;
const GTM_CABEZA = `<script>${CONSENTIMIENTO}(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM}');</script>`;
const GTM_CUERPO = `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${GTM}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`;

// El inicio se pone al dia solo con las tablas del autor: las cinco primeras filas de cada una y el APY mas alto de cada plazo.
const tablaDe = carpeta => (conDatos(lee(`${carpeta}/index.html`), '/' + carpeta).match(/<table class="comparar[\s\S]*?<\/table>/) || [''])[0];
const filasTabla = t => t.split('</thead>').pop().match(/<tr[\s>][\s\S]*?<\/tr>/g) || [];
const soloTexto = s => s.replace(/<small[\s\S]*?<\/small>|<span class="senal[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '').trim();
function masAlto(t, columna) {
  const i = [...t.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].findIndex(m => soloTexto(m[1]) === columna);
  let mejor = null;
  for (const f of filasTabla(t)) {
    const c = [...f.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]), v = parseFloat(soloTexto(c[i] || ''));
    if (i >= 0 && v > 0 && (!mejor || v > mejor.v)) mejor = { v, apy: soloTexto(c[i]).replace('%', ''), banco: soloTexto(c[0]) };
  }
  return mejor;
}
function alDia(html) {
  for (const [id, carpeta] of [['t-aho', 'cuentas-de-ahorro'], ['t-cd', 'certificados-de-deposito'], ['t-che', 'cuentas-de-cheques']]) {
    const t = tablaDe(carpeta), f = filasTabla(t);
    if (f.length < 5) continue;
    const cinco = `${t.split('</thead>')[0]}</thead><tbody>${f.slice(0, 5).join('')}</tbody></table>`;
    html = html.replace(new RegExp(`(id="${id}"[\\s\\S]*?)<table class="comparar[\\s\\S]*?</table>`), (_, antes) => antes + cinco);
  }
  const cd = tablaDe('certificados-de-deposito'), aho = masAlto(tablaDe('cuentas-de-ahorro'), 'APY');
  const pon = (rotulo, m) => { if (m) html = html.replace(new RegExp(`(<dt>${rotulo}</dt><dd>)[^<]*(</dd><dd class="nota"><a href="[^"]*">)[^<]*`), (_, a, b) => `${a}${m.apy}%${b}${m.banco}`); };
  pon('Cuenta de ahorro', aho);
  for (const [meses, columna, rotulo] of [[6, 'APY a 6 meses', 'CD a 6 meses'], [12, 'APY a 12 meses', 'CD a 12 meses'], [60, 'APY a 5 años', 'CD a 5 años']]) {
    const m = masAlto(cd, columna);
    if (!m) continue;
    pon(rotulo, m);
    html = html.replace(new RegExp(`(<option value="${meses}" data-apy=")[^"]*(" data-b=")[^"]*`), (_, a, b) => `${a}${m.apy}${b}${m.banco}`);
  }
  return html;
}

// Las cuentas del inicio salen ya hechas en la pagina, con los mismos numeros que pone el script al cargar.
// Asi el resultado no aparece despues y no empuja lo que hay alrededor (el salto que Google mide como CLS).
function lleno(html) {
  const num = s => +String(s).replace(/[^0-9.]/g, '') || 0, plata = x => '$' + Math.round(x).toLocaleString('en-US');
  const campo = id => (html.match(new RegExp(`<input id="${id}"[^>]*value="([^"]*)"`)) || [])[1];
  const opcion = id => { const s = (html.match(new RegExp(`<select id="${id}"[\\s\\S]*?</select>`)) || [''])[0]; return (s.match(/<option[^>]*selected[^>]*>/) || s.match(/<option[^>]*>/) || [''])[0]; };
  const valor = o => num((o.match(/value="([^"]*)"/) || [])[1]), dato = (o, k) => (o.match(new RegExp(`data-${k}="([^"]*)"`)) || [])[1];
  const pon = (k, r, a, b) => {
    html = html.replace(`<output id="r-${k}"></output>`, `<output id="r-${k}">${plata(r)}</output>`).replace(`<b id="x-${k}"></b>`, `<b id="x-${k}">${plata(a)}</b>`)
      .replace(`<b id="y-${k}"></b>`, `<b id="y-${k}">${plata(b)}</b>`).replace(`<i id="b-${k}"></i>`, `<i id="b-${k}" style="width:${a + b > 0 ? 100 * a / (a + b) : 50}%"></i>`);
  };
  const m = num(campo('mon')), g = m * ((1 + valor(opcion('apy')) / 100) ** (valor(opcion('pl')) / 12) - 1); pon('ahorrar', g, m, g);
  const o = opcion('cdp'), c = num(campo('cdm')), e = c * ((1 + num(dato(o, 'apy')) / 100) ** (valor(o) / 12) - 1); pon('cd', e, c, e);
  html = html.replace('<span id="n-cd"></span>', `<span id="n-cd">${dato(o, 'apy')}% APY (${dato(o, 'b')})</span>`);
  const y = num(campo('chm')) * 12; pon('cheques', y * valor(opcion('cht')), y, 0);
  return html;
}

// El inicio dice cuantas cuentas hay en cada tabla ("Compara 30 cuentas de ahorro...", "Ver los 21 CDs"): el numero sale de la tabla misma.
const filasDe = carpeta => { const t = (conDatos(lee(`${carpeta}/index.html`), '/' + carpeta).match(/<table class="comparar[\s\S]*?<\/table>/) || [''])[0]; return (t.split('</thead>').pop().match(/<tr[\s>]/g) || []).length; };
function cuentas(html) {
  const a = filasDe('cuentas-de-ahorro'), c = filasDe('certificados-de-deposito'), q = filasDe('cuentas-de-cheques');
  const pon = (patron, n) => { if (n) html = html.replace(patron, (_, antes, despues) => `${antes || ''}${n}${despues}`); };
  pon(/(\b)\d+( cuentas de ahorro)/g, a); pon(/(\b)\d+( cuentas de cheques)/g, q); pon(/(\b)\d+( CDs)/g, c);
  pon(/(href="\/cuentas-de-ahorro">Ver las )\d+( cuentas)/g, a); pon(/(href="\/cuentas-de-cheques">Ver las )\d+( cuentas)/g, q);
  return html;
}

// La pagina de cada autor lista sola todo lo que ha escrito, por seccion, y muestra su foto cuando el archivo existe.
const SECCIONES = [['cuentas-de-ahorro', 'Cuentas de ahorro'], ['certificados-de-deposito', 'Certificados de depósito (CDs)'], ['cuentas-de-cheques', 'Cuentas de cheques'], ['guias', 'Guías']];
let losEscritos;
const escritos = () => losEscritos ??= SECCIONES.flatMap(([c]) => readdirSync(join(raiz, c)).filter(f => f.endsWith('.html')).map(f => { const h = lee(`${c}/${f}`);
  return { c, url: dir(`${c}/${f}`), titulo: texto((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [0, ''])[1]), autor: ((h.match(/<div class="autor">[\s\S]*?Escrito por ([^<]+)/) || [0, ''])[1]).trim(),
    dia: (h.match(new RegExp('Actualizad[oa] el ' + FECHA.source)) || []), fuera: /<meta name="robots" content="noindex">/.test(h) }; })).filter(x => x.autor && !x.fuera);
const flechaLado = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>';
function paginaDeAutor(html, url) {
  const [nombre, a] = Object.entries(autores).find(([, x]) => x.url === url) || [];
  if (!a) return html;
  const suyos = escritos().filter(x => x.autor === nombre), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const lista = SECCIONES.map(([c, rotulo]) => { const l = suyos.filter(x => x.c === c).sort((x, y) => (x.url.split('/').length - y.url.split('/').length) || x.titulo.localeCompare(y.titulo, 'es'));
    return l.length ? `<h2 id="en-${c}">${rotulo}: ${l.length} ${l.length === 1 ? 'artículo' : 'artículos'}</h2><div class="filas">${l.map(x => `<a href="${x.url}">${esc(x.titulo)}${flechaLado}</a>`).join('')}</div>` : ''; }).join('');
  const foto = fotoDe(a) ? `<img class="foto-autor" src="${fotoDe(a)}" width="320" height="320" alt="${nombre} sonríe a la cámara">` : `<span class="foto-autor ini" aria-hidden="true">${a.iniciales || ''}</span>`;
  return html.replace('<!--foto-->', foto).replace('<!--cuantos-->', String(suyos.length)).replace('<!--articulos-->', lista);
}

// Un enlace a quien nos paga lleva rel="sponsored", como pide Google. Se pone solo: en la fila de una tabla que lleve la etiqueta
// "Nos paga" (class="paga"), y en el boton de salida de una pagina cuya cabecera la lleve.
const pagado = a => /^<a [^>]*href="https?:/.test(a) ? (/\srel="/.test(a) ? a.replace(/\srel="([^"]*)"/, (t, r) => /\bsponsored\b/.test(r) ? t : ` rel="${r} sponsored"`) : a.replace(/^<a /, '<a rel="sponsored noopener" ')) : a;
function pagados(html) {
  if (!html.includes('class="paga')) return html;
  html = html.replace(/<tr[^>]*>[\s\S]*?<\/tr>/g, f => f.includes('class="paga') ? f.replace(/<a [^>]*>/g, pagado) : f);
  const cab = (html.match(/<div class="cab">[\s\S]*?<\/h1>|<h1[^>]*>[\s\S]*?<\/h1>(\s*<p[^>]*>[\s\S]*?<\/p>){0,2}/) || [''])[0];
  return cab.includes('class="paga') ? html.replace(/<div class="bts">[\s\S]*?<\/div>/g, b => b.replace(/<a [^>]*>/g, pagado)) : html;
}

function vestir(html, nombre) {
  if (!/<body[^>]*>/.test(html) || !html.includes('</head>') || !html.includes('</body>')) throw new Error(`${nombre}: le falta <body>, </head> o </body>`);
  // las filas de las tablas para comparar salen de datos/bancos/ (general/datos.mjs)
  html = conDatos(html, dir(nombre));
  // la calculadora de los articulos es un solo archivo (general/calculadora.js): la copia que traiga la pagina sale, y el resultado va ya escrito
  const sinCopia = sinCalculadoraPegada(html), calculadora = /[\\/]/.test(nombre) && !/^autores[\\/]/.test(nombre) && !/<script>/.test(sinCopia);
  if (calculadora) html = calculadoraLlena(sinCopia);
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
  html = paginaDeAutor(html, dir(nombre));
  html = plegar(html);
  html = portadaYFechas(html, dir(nombre));
  // una pagina que no es articulo pero dice cuando se actualizo (privacidad, la de un autor) tambien lleva su fecha al mapa del sitio
  if (!cambiadas[dir(nombre)]) { const m = html.match(/Actualizad[oa] el <time datetime="(\d{4}-\d{2}-\d{2})">/); if (m) cambiadas[dir(nombre)] = m[1]; }
  html = pagados(html);
  // el icono para Google: ademas del .ico, uno en PNG de 96 x 96 (Google recomienda mas de 48)
  if (existsSync(join(raiz, 'favicon-96.png')) && !html.includes('/favicon-96.png')) html = html.replace(/(<link rel="icon" href="\/favicon\.ico[^>]*>)/, '$1<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png?v=3">');
  html = graficas(marcas(columna(html)));
  if (dir(nombre) === '/') html = lleno(cuentas(alDia(html)));
  html = datosDelSitio(html, dir(nombre));
  html = datosALaVista(html, dir(nombre));
  // en las tablas para comparar, el nombre lleva al mismo analisis que el boton "Ver"
  html = html.replace(/<table class="comparar[^>]*>[\s\S]*?<\/table>/g, t => t.replace(/<tr[^>]*>[\s\S]*?<\/tr>/g, fila => {
    const boton = (fila.match(/<a [^>]*class="boton[^>]*>/) || [''])[0], a = (boton.match(/href="([^"]+)"/) || [0, ''])[1];
    return a ? fila.replace(/(<td[^>]*>)([^<]+)/, (_, td, n) => `${td}<a class="nombre" href="${a}">${n.trim()}</a>`) : fila;
  }));
  // pone la capa general
  const pie = /<footer[\s\S]*?<\/footer>(?![\s\S]*<\/footer>)/;
  html = pie.test(html) ? html.replace(pie, () => abajo) : html.replace('</body>', () => abajo + '\n</body>');
  html = html.replace(/<body[^>]*>/, b => b + GTM_CUERPO + arriba);
  const piezas = html.includes('/estilos/piezas.css') ? '' : '<link rel="stylesheet" href="/estilos/piezas.css">';
  return acelerar(html.replace('</head>', () => piezas + '<link rel="stylesheet" href="/general/general.css">' + (calculadora ? '<script src="/general/calculadora.js" defer></script>' : '') + '<script src="/general/general.js" defer></script>' + GTM_CABEZA + '</head>'));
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
      if (!/<meta name="robots" content="noindex/.test(html)) enGoogle.push(dir(ruta));
    }
    else cpSync(join(raiz, ruta), join(salida, ruta));
  }
}
copiar('');
// Las paginas que se arman con lo de otras llevan la fecha de la mas reciente de ellas: el inicio (sus tablas salen de las tres comparativas),
// la portada de guias y la pagina de cada autor (su lista de articulos).
const reciente = urls => urls.map(u => cambiadas[u]).filter(Boolean).sort().pop();
const pon = (u, d) => { if (d && enGoogle.includes(u) && (!cambiadas[u] || d > cambiadas[u])) cambiadas[u] = d; };
pon('/', reciente(['/cuentas-de-ahorro', '/certificados-de-deposito', '/cuentas-de-cheques']));
pon('/guias', reciente(enGoogle.filter(u => u.startsWith('/guias/'))));
for (const [n, a] of Object.entries(autores)) pon(a.url, reciente(escritos().filter(x => x.autor === n).map(x => x.url)));
writeFileSync(join(salida, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + enGoogle.sort().map(u => `<url><loc>${SITIO}${u}</loc>${cambiadas[u] ? `<lastmod>${cambiadas[u]}</lastmod>` : ''}</url>\n`).join('') + '</urlset>\n');
console.log(`Listo: ${paginas} paginas con la capa general, ${enGoogle.length} en sitemap.xml`);

// El mapa de imagenes para Google: cada pagina con portada propia lleva ahi su portada grande (1200 x 675),
// que no esta en ningun <img> (en la pagina se ve la version liviana) y asi Google la encuentra seguro.
{
  const mapa = join(salida, 'sitemap.xml');
  writeFileSync(mapa, readFileSync(mapa, 'utf8').replace('<urlset ', '<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" ')
    .replace(/<loc>([^<]+)<\/loc>(.*)<\/url>/g, (t, u, resto) => { const r = u.slice(SITIO.length); return r && existsSync(join(raiz, 'portadas', r.slice(1) + '.png')) ? `<loc>${u}</loc>${resto}<image:image><image:loc>${SITIO}/portadas${r}.png</image:loc></image:image></url>` : t; }));
}

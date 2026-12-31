// Los datos de cada banco viven en un solo lugar: datos/bancos/<banco>.json. Las tablas para comparar se arman desde ahi al publicar.
// En la pagina, una fila se escribe asi:  <tr data-cuenta="/cuentas-de-ahorro/ally"></tr>  y este programa la llena con las columnas
// que pida el encabezado de esa tabla. Una fila escrita a mano se deja como esta (el barrido revisa que no contradiga a las demas).
//   node general/datos.mjs --medir     cuenta las tablas, en cuantas paginas se repite cada cuenta y si todas las copias dicen lo mismo
//   node general/datos.mjs --extraer   pasa a datos/bancos/ las filas escritas a mano y deja en la pagina la fila corta (solo si sale identica)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const CARPETA = join(raiz, 'datos', 'bancos');
const SECCIONES = ['cuentas-de-ahorro', 'certificados-de-deposito', 'cuentas-de-cheques'];
const DEL_BANCO = ['¿Acepta ITIN?']; // lo que es del banco y vale para todas sus cuentas
const SENAL = 'El más alto';
export const TABLA = /<table class="comparar[^"]*"[^>]*>[\s\S]*?<\/table>/g;
export const limpio = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
export const columnas = t => [...t.split('</thead>')[0].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => limpio(m[1]));
export const filasDe = t => t.includes('</thead>') ? t.split('</thead>').pop().match(/<tr[\s>][\s\S]*?<\/tr>/g) || [] : [];
// el primer numero de una celda; lo que no tiene numero ("No lo dice", "No tiene") no se ordena
export const numero = s => { const m = limpio(String(s)).match(/^\$?([\d,]*\.?\d+)/); return m ? +m[1].replace(/,/g, '') : null; };

// ---- leer los datos
let cache;
export function bancos() {
  if (cache) return cache;
  cache = { cuentas: new Map(), archivos: [] };
  if (!existsSync(CARPETA)) return cache;
  for (const f of readdirSync(CARPETA).filter(f => f.endsWith('.json')).sort()) {
    let b;
    try { b = JSON.parse(readFileSync(join(CARPETA, f), 'utf8')); } catch (e) { throw new Error(`datos/bancos/${f} no se puede leer: ${e.message}`); }
    cache.archivos.push({ archivo: `datos/bancos/${f}`, ...b });
    for (const [url, c] of Object.entries(b.cuentas || {})) {
      if (cache.cuentas.has(url)) throw new Error(`${url} está en dos archivos: datos/bancos/${f} y ${cache.cuentas.get(url).archivo}`);
      cache.cuentas.set(url, { ...c, banco: b, archivo: `datos/bancos/${f}` });
    }
  }
  return cache;
}
// lo que dice una cuenta en una columna. "Ganas con $10,000" de un CD depende del plazo: se guarda uno por plazo, y la tabla pide el de su primera columna
function valor(c, col, primera) {
  let v = c[col] ?? c.banco[col];
  if (v && typeof v === 'object' && !('dice' in v) && !('nota' in v)) v = v[primera];
  return v;
}
const celda = v => typeof v === 'string' ? v
  : 'dice' in v ? `<details class="dato nld" name="dato"><summary>${v.dice}</summary><span>${v.aviso}</span></details>`
  : `<span class="nota">${v.nota}</span>`;
const plano = v => typeof v === 'string' ? v : v.dice ?? v.nota;
const esNumero = v => typeof v === 'string' && /^\$?[\d,]*\.?\d+%?$/.test(v);
// que celdas van como texto (a la izquierda, class=txt) y cuales como numero: asi lo trae el molde de cada seccion
const comoTexto = { 'certificados-de-deposito': col => col === '¿Acepta ITIN?', 'cuentas-de-cheques': col => col !== 'Cargo mensual' };
// el dato mas alto de una seccion en una columna (para la senal "El mas alto"): solo si una sola cuenta lo tiene
const altos = new Map();
function masAlto(seccion, col) {
  const k = seccion + '|' + col;
  if (!altos.has(k)) {
    const vs = [...bancos().cuentas].filter(([u]) => u.split('/')[1] === seccion).map(([u, c]) => [u, numero(plano(valor(c, col, col) ?? ''))]).filter(x => x[1] !== null);
    const max = Math.max(...vs.map(x => x[1])), con = vs.filter(x => x[1] === max);
    altos.set(k, con.length === 1 ? con[0][0] : '');
  }
  return altos.get(k);
}

// ---- armar las filas de una pagina
export function fila(url, cols, pagina, donde = pagina) {
  const c = bancos().cuentas.get(url);
  if (!c) throw new Error(`${donde}: la tabla pide la cuenta ${url} y no hay datos de ella en datos/bancos/. Crea su archivo o corrige la dirección.`);
  const esta = url === pagina, seccion = url.split('/')[1], primera = cols[1];
  const tds = cols.slice(1, -1).map(col => {
    const v = valor(c, col, primera);
    if (v === undefined) throw new Error(`${donde}: a ${url} le falta el dato "${col}"${col.startsWith('Ganas') ? ` para "${primera}"` : ''} en ${c.archivo}.`);
    const senal = col === primera && /^(APY|Ganas)/.test(col) && masAlto(seccion, col) === url ? `<span class="senal">${SENAL}</span>` : '';
    return `<td data-t="${col}"${(comoTexto[seccion] || ((_, x) => !esNumero(x)))(col, v) ? ' class=txt' : ''}>${celda(v)}${senal}</td>`;
  });
  const ver = esta ? '<span class="nota">Esta página</span>' : `<a class="boton" href="${url}" aria-label="Ver el análisis ${seccion === 'certificados-de-deposito' ? 'del CD de' : 'de'} ${c.nombre}">Ver</a>`;
  return `<tr><td>${esta ? `<strong>${c.nombre}</strong>` : c.nombre}<small>${c.detalle}</small></td>${tds.join('')}<td>${ver}</td></tr>`;
}
const CORTA = /\s*<tr data-cuenta="([^"]+)"><\/tr>\s*/g;
export function conDatos(html, pagina) {
  if (!html.includes('<tr data-cuenta="')) return html;
  return html.replace(TABLA, t => t.includes('<tr data-cuenta="') ? t.replace(CORTA, (_, url) => fila(url, columnas(t), pagina)) : t);
}

// ---- la calculadora de los articulos: un solo programa (general/calculadora.js), no una copia dentro de cada pagina
// Las dos copias que venian pegadas (con y sin codigos amigos) se reconocen por su huella y se quitan al armar; un programa distinto se deja.
const PEGADAS = new Set(['804d093079', 'b3f8a1e967']);
export const esCalculadoraPegada = s => PEGADAS.has(createHash('sha1').update(s.trim()).digest('hex').slice(0, 10));
export const sinCalculadoraPegada = html => html.replace(/<script>([\s\S]*?)<\/script>\n?/g, (t, s) => esCalculadoraPegada(s) ? '' : t);
export function programaCalculadora() {
  const codigos = Object.fromEntries(bancos().archivos.filter(b => b['codigo amigo']).map(b => { const c = b['codigo amigo'];
    return [b.archivo.split('/').pop().replace('.json', ''), { b: c.banco, x: c.bono, i: c['quien invita gana'], n: c['quien abre gana'], q: c['que pide'], u: c.enlace, k: c.codigos || [] }]; }));
  return readFileSync(join(raiz, 'general', 'calculadora.js'), 'utf8').replace(/^\/\/.*\n/gm, '').replace('CODIGOS', () => JSON.stringify(codigos));
}
// El resultado de la calculadora sale ya escrito en la pagina, con la misma cuenta que hace el programa al cargar: asi no aparece despues ni mueve nada.
export function calculadoraLlena(html) {
  if (!html.includes('<output id="r-ahorrar"></output>')) return html;
  const num = s => +String(s).replace(/[^0-9.]/g, '') || 0, plata = x => '$' + Math.round(x).toLocaleString('en-US');
  const opcion = id => { const s = (html.match(new RegExp(`<select id="${id}"[\\s\\S]*?</select>`)) || [''])[0]; return num(((s.match(/<option[^>]*selected[^>]*>/) || s.match(/<option[^>]*>/) || [''])[0].match(/value="([^"]*)"/) || [])[1]); };
  const m = num((html.match(/<input id="mon"[^>]*value="([^"]*)"/) || [])[1]), g = m * ((1 + opcion('apy') / 100) ** (opcion('pl') / 12) - 1);
  return html.replace('<output id="r-ahorrar"></output>', `<output id="r-ahorrar">${plata(g)}</output>`).replace('<b id="x-ahorrar"></b>', `<b id="x-ahorrar">${plata(m)}</b>`)
    .replace('<b id="y-ahorrar"></b>', `<b id="y-ahorrar">${plata(g)}</b>`).replace('<i id="b-ahorrar"></i>', `<i id="b-ahorrar" style="width:${m + g > 0 ? 100 * m / (m + g) : 50}%"></i>`);
}

// ---- medir y extraer (a mano)
const dir = a => '/' + a.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
function paginas() {
  const l = [];
  (function busca(c) {
    for (const e of readdirSync(join(raiz, c), { withFileTypes: true })) {
      const r = join(c, e.name).replace(/\\/g, '/');
      if (e.name.startsWith('.') || (!c && ['general', 'marca', 'publico', 'node_modules', 'datos'].includes(e.name))) continue;
      if (e.isDirectory()) busca(r); else if (e.name.endsWith('.html')) l.push(r);
    }
  })('');
  return l.sort();
}
// una fila escrita a mano, leida: de que cuenta es y que dice en cada columna
function leeFila(f, cols, pagina) {
  const tds = [...f.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map(m => m[2]);
  if (tds.length !== cols.length) return null;
  const a = tds.at(-1).match(/class="boton" href="([^"]+)"/), url = a ? a[1] : /Esta página/.test(tds.at(-1)) ? pagina : '';
  const n = tds[0].match(/^(?:<strong>)?([^<]+)(?:<\/strong>)?<small>([\s\S]*?)<\/small>$/);
  if (!url || !n) return null;
  const dato = h => {
    h = h.replace(new RegExp(`<span class="?senal"?>${SENAL}</span>$`), '');
    const d = h.match(/^<details class="dato nld" name="dato"><summary>([^<]*)<\/summary><span>([\s\S]*?)<\/span><\/details>$/), s = h.match(/^<span class="nota">([^<]*)<\/span>$/);
    return d ? { dice: d[1], aviso: d[2] } : s ? { nota: s[1] } : h;
  };
  return { url, nombre: n[1], detalle: n[2], datos: Object.fromEntries(cols.slice(1, -1).map((c, i) => [c, dato(tds[i + 1])])) };
}
function inventario() {
  const tablas = [];
  for (const a of paginas()) {
    const html = readFileSync(join(raiz, a), 'utf8'), pagina = dir(a);
    for (const m of html.matchAll(TABLA)) {
      const t = m[0], cols = columnas(t);
      if (/class="comparar[^"]*\bdatos\b/.test(t) || cols[0] !== 'Banco' || cols.at(-1) !== 'Análisis') continue;
      const cortas = [...t.matchAll(/<tr data-cuenta="([^"]+)"><\/tr>/g)].map(x => x[1]);
      const armada = conDatosSeguro(t, pagina);
      tablas.push({ a, pagina, t, cols, cortas, filas: filasDe(armada).map(f => leeFila(f, cols, pagina)), clave: cols.slice().sort().join('|') });
    }
  }
  return tablas;
}
const conDatosSeguro = (t, pagina) => { try { return conDatos(t, pagina); } catch { return t; } };

function medir() {
  const tablas = inventario(), deBancos = tablas.filter(t => t.a !== 'index.html');
  const copias = new Map(), dicho = new Map();
  for (const t of deBancos) for (const f of t.filas.filter(Boolean)) {
    if (!copias.has(f.url)) copias.set(f.url, new Set());
    copias.get(f.url).add(t.a);
    const primera = t.cols[1];
    for (const [col, v] of Object.entries(f.datos)) {
      // se compara entre tablas de la misma familia (las mismas columnas): la de promociones usa los mismos titulos para otra cosa
      const k = `${f.url} · ${col}${/^Ganas con/.test(col) ? ` (tabla por ${primera})` : ''}${t.clave.includes('APY de promoción') ? ' (con promoción)' : ''}`, x = JSON.stringify(v);
      if (!dicho.has(k)) dicho.set(k, new Map());
      if (!dicho.get(k).has(x)) dicho.get(k).set(x, []);
      dicho.get(k).get(x).push(t.a);
    }
  }
  const familias = new Map();
  for (const t of deBancos) { const k = t.cols.slice(1, -1).slice().sort().join(' · '); familias.set(k, [...(familias.get(k) || []), t]); }
  const filas = deBancos.reduce((n, t) => n + t.filas.length, 0), difs = [...dicho].filter(([, v]) => v.size > 1);
  console.log(`Tablas para comparar bancos: ${deBancos.length} en ${new Set(deBancos.map(t => t.a)).size} páginas, con ${filas} filas de ${copias.size} cuentas.`);
  console.log(`Filas que salen de datos/bancos/: ${deBancos.reduce((n, t) => n + t.cortas.length, 0)} de ${filas}.`);
  console.log('\nFamilias de tablas (las mismas columnas):');
  for (const [k, l] of [...familias].sort((x, y) => y[1].length - x[1].length)) console.log(`- ${l.length} tablas, ${l.reduce((n, t) => n + t.filas.length, 0)} filas: ${k}`);
  const veces = [...copias].map(([u, s]) => [u, s.size]).sort((x, y) => y[1] - x[1]);
  console.log(`\nCada cuenta está escrita en ${Math.min(...veces.map(x => x[1]))} a ${Math.max(...veces.map(x => x[1]))} páginas (promedio ${(veces.reduce((n, x) => n + x[1], 0) / veces.length).toFixed(1)}). Las que más: ${veces.slice(0, 5).map(x => `${x[0]} (${x[1]})`).join(', ')}.`);
  console.log(`\nDatos distintos (cuenta y columna): ${dicho.size}. Con más de un valor entre copias: ${difs.length}.`);
  for (const [k, v] of difs) console.log(`- ${k}: ${[...v].map(([x, en]) => `${x} en ${en.slice(0, 3).join(', ')}${en.length > 3 ? ` y ${en.length - 3} más` : ''}`).join(' | ')}`);
  // el programa pegado dentro de las paginas
  const scripts = new Map();
  for (const a of paginas()) for (const m of readFileSync(join(raiz, a), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)) { const k = m[1].trim().length + ':' + m[1].trim().slice(0, 40); scripts.set(k, [...(scripts.get(k) || []), a]); }
  console.log(`\nProgramas pegados dentro de las páginas: ${[...scripts.values()].reduce((n, l) => n + l.length, 0)} copias de ${scripts.size} textos distintos.`);
  for (const [k, l] of scripts) console.log(`- ${l.length} páginas, ${k.split(':')[0]} letras (por ejemplo ${l[0]})`);
  return difs.length;
}

function extraer() {
  const tablas = inventario().filter(t => t.a !== 'index.html' && t.filas.length && t.filas.every(Boolean));
  // solo las familias que se repiten: una tabla unica (la de promociones) se queda escrita a mano
  const cuantas = new Map();
  for (const t of tablas) cuantas.set(t.clave, (cuantas.get(t.clave) || 0) + 1);
  const sirven = tablas.filter(t => cuantas.get(t.clave) > 1);
  const cuentas = new Map(), choques = [];
  for (const t of sirven) for (const f of t.filas) {
    const c = cuentas.get(f.url) || cuentas.set(f.url, { nombre: f.nombre, detalle: f.detalle }).get(f.url), primera = t.cols[1];
    const pon = (k, v, obj = c) => { if (k in obj && JSON.stringify(obj[k]) !== JSON.stringify(v)) choques.push(`${f.url} · ${k}: ${JSON.stringify(obj[k])} y ${JSON.stringify(v)} (${t.a})`); else obj[k] = v; };
    pon('nombre', f.nombre); pon('detalle', f.detalle);
    for (const [col, v] of Object.entries(f.datos)) /^Ganas con/.test(col) ? pon(primera, v, c[col] ??= {}) : pon(col, v);
  }
  if (choques.length) { console.log('No se extrae nada: hay datos que no coinciden entre copias. Eso es contenido, se corrige primero:\n- ' + choques.join('\n- ')); process.exit(1); }
  // un archivo por banco: las cuentas se juntan por la pagina del banco a la que lleva su analisis
  const grupos = new Map();
  for (const [url, c] of cuentas) {
    const f = join(raiz, url.slice(1) + '.html'), h = existsSync(f) ? readFileSync(f, 'utf8') : '';
    const m = h.match(/<div class="bts"><a class="boton" href="https?:\/\/([^/"]+)[^"]*"[^>]*>Ir a la página de ([^<]+)</);
    const k = m ? m[1].replace(/^www\./, '').split('.').slice(-2).join('.') : url;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push({ url, c, banco: m ? m[2].trim() : c.nombre });
  }
  mkdirSync(CARPETA, { recursive: true });
  const yaEsta = bancos();
  let escritos = 0;
  for (const l of grupos.values()) {
    l.sort((x, y) => SECCIONES.indexOf(x.url.split('/')[1]) - SECCIONES.indexOf(y.url.split('/')[1]) || x.url.localeCompare(y.url));
    const viejo = l.map(x => yaEsta.cuentas.get(x.url)).find(Boolean);
    const nombre = viejo ? viejo.archivo.split('/').pop() : l.map(x => x.url.split('/')[2]).sort((x, y) => x.length - y.length || x.localeCompare(y))[0] + '.json';
    // lo que el archivo ya tenga ademas de las cuentas (el codigo amigo, por ejemplo) se conserva
    const { archivo, cuentas: _, ...resto } = yaEsta.archivos.find(x => x.archivo.endsWith('/' + nombre)) || {};
    const banco = { banco: l.map(x => x.banco).sort((x, y) => x.length - y.length)[0], ...resto };
    for (const k of DEL_BANCO) { const vs = new Set(l.filter(x => k in x.c).map(x => JSON.stringify(x.c[k]))); if (vs.size === 1) { banco[k] = JSON.parse([...vs][0]); l.forEach(x => delete x.c[k]); } }
    banco.cuentas = { ...resto.cuentas, ...Object.fromEntries(l.map(x => [x.url, x.c])) };
    writeFileSync(join(CARPETA, nombre), JSON.stringify(banco, null, 2) + '\n'); escritos++;
  }
  cache = null; altos.clear();
  // en cada pagina, la fila escrita a mano pasa a ser la fila corta, solo si armada desde los datos sale identica, letra por letra
  let cambiadas = 0, iguales = 0; const distintas = [];
  for (const a of new Set(sirven.map(t => t.a))) {
    let html = readFileSync(join(raiz, a), 'utf8'); const antes = html;
    html = html.replace(TABLA, t => {
      const s = sirven.find(x => x.a === a && x.t === t);
      const cuerpo = t.split('</thead>').pop();
      if (!s || !/<tr>/.test(cuerpo)) return t;
      const corto = cuerpo.replace(/\s*<tr>[\s\S]*?<\/tr>/g, f => { const d = leeFila(f.trim(), s.cols, s.pagina); return d ? `\n<tr data-cuenta="${d.url}"></tr>` : f; }).replace(/\s*<\/tbody>/, '\n</tbody>');
      const nueva = t.slice(0, t.length - cuerpo.length) + corto;
      if (conDatosSeguro(nueva, s.pagina) === t) { iguales++; return nueva; }
      distintas.push(a); return t;
    });
    if (html !== antes) { writeFileSync(join(raiz, a), html); cambiadas++; }
  }
  // la copia de la calculadora que venia pegada en cada pagina sale: el programa vive en general/calculadora.js
  let sinCopia = 0;
  for (const a of paginas()) { const h = readFileSync(join(raiz, a), 'utf8'), x = sinCalculadoraPegada(h); if (x !== h) { writeFileSync(join(raiz, a), x); sinCopia++; } }
  console.log(`Calculadora: se quitó la copia pegada en ${sinCopia} páginas.`);
  console.log(`Datos: ${escritos} archivos en datos/bancos/, ${cuentas.size} cuentas. Tablas pasadas a filas cortas: ${iguales} en ${cambiadas} páginas.`);
  if (distintas.length) console.log(`Se quedaron escritas a mano, porque armadas no salían idénticas: ${distintas.join(', ')}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--extraer')) extraer();
  else if (process.argv.includes('--medir')) process.exit(medir() ? 1 : 0);
  else console.log('Uso: node general/datos.mjs --medir | --extraer');
}

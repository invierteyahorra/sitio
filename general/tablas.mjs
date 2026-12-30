// Las revisiones de las tablas para comparar y de los datos de bancos. Las usa el barrido (general/revisar.mjs): cada una devuelve
// la lista de lo que encontro en una pagina, con la fila y como arreglarlo. Lista vacia quiere decir que la pagina cumple.
import { TABLA, columnas, filasDe, limpio, numero, bancos } from './datos.mjs';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const SECCIONES = { 'cuentas-de-ahorro': 'cuentas de ahorro', 'certificados-de-deposito': 'CDs', 'cuentas-de-cheques': 'cuentas de cheques' };
let todas = [];
export const prepara = paginas => { todas = paginas; };
const sinProgramas = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '');
const principal = h => { const a = h.search(/<main[\s>]/), b = h.lastIndexOf('</main>'); return sinProgramas(a > -1 && b > a ? h.slice(a, b) : h); };
const visible = h => limpio(principal(h).replace(/<[^>]+>/g, ' '));
const sinTildes = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// lo que dice una celda, sin los avisos que pone la capa general (zona, fecha vieja) ni la senal "El mas alto"
const dice = td => limpio(td.replace(/<details class="dato nld[\s\S]*?<summary>([^<]*)<\/summary>[\s\S]*?<\/details>/g, '$1').replace(/<details class="dato[\s\S]*?<\/details>|<span class="?senal[\s\S]*?<\/span>|<small[\s\S]*?<\/small>/g, ''));
const celdas = f => [...f.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
const nombreDe = f => dice(celdas(f)[0] || '');
const cuentaDe = (f, p) => (f.match(/class="(?:nombre|boton)" href="(\/[^"#]+)/) || [])[1] || (/Esta página/.test(f) ? p.url : '');
const tablasDe = p => p.tablas ??= [...p.html.matchAll(/(?:<div class="tabla-top[^"]*">([\s\S]*?)<\/div>\s*)?(<table class="comparar[^"]*"[^>]*>[\s\S]*?<\/table>)/g)]
  .map(m => ({ arriba: m[1] || '', t: m[2], cols: columnas(m[2]), filas: filasDe(m[2]), deDatos: /class="comparar[^"]*\bdatos\b/.test(m[2]) }));
const deBancos = p => tablasDe(p).filter(x => !x.deDatos && x.cols[0] === 'Banco');
const filasDeSeccion = s => { const p = todas.find(x => x.url === '/' + s); return p && deBancos(p)[0] ? deBancos(p)[0].filas : []; };
const hoyEnMiami = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

// 1. Un enlace que no lleva a ninguna parte: href="#", vacio o sin href
export const enlacesVacios = p => [...sinProgramas(p.html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
  .filter(([, a]) => !/\sdata-cookies\b/.test(a) && (/\shref=/.test(a) ? /\shref="(\s*|#|javascript:[^"]*)"/.test(a) : !/\s(id|name)=/.test(a)))
  .map(([, , t]) => `"${limpio(t).slice(0, 50) || 'sin texto'}"`);

// 2. Una variable de plantilla que quedo sin llenar y se ve: {title}, ${GDPR}, {{nombre}}, o un "undefined" suelto
const VARIABLE = /\$\{[^}]*\}|\{\{[^}]*\}\}|\{%[^%]*%\}|<%[^%]*%>|\{[A-Za-z_][\w.]*\}|\$?%7B\w+%7D|\bundefined\b|\bNaN\b|\[object Object\]/g;
export const variables = p => {
  const h = p.html, cabeza = [(h.match(/<title>([^<]*)/) || [])[1], ...[...h.matchAll(/<meta [^>]*content="([^"]*)"/g)].map(m => m[1])];
  const cuerpo = sinProgramas(h.slice(h.search(/<body[\s>]/)));
  const atributos = [...cuerpo.matchAll(/\s(?:href|alt|title|aria-label|placeholder|value)="([^"]*)"/g)].map(m => m[1]);
  return [...new Set([...cabeza, limpio(cuerpo), ...atributos].flatMap(t => (t || '').match(VARIABLE) || []))].map(v => `"${v}"`);
};

// 3. Un numero de cuentas en el titulo, la entradilla o el texto que no cuadra con las filas de la tabla
export const numeros = p => {
  const malos = [], s = p.url.split('/')[1], propias = deBancos(p)[0], h = p.html;
  const total = x => filasDeSeccion(x).length;
  // el titulo, la descripcion, el h1 y la entradilla de una pagina que tiene su tabla completa
  if (p.url !== '/' && propias && propias.filas.length >= 4 && !propias.filas.some(f => /Esta página/.test(f))) {
    const partes = { 'el título': (h.match(/<title>([^<]*)/) || [])[1], 'la descripción': (h.match(/<meta name="description" content="([^"]*)"/) || [])[1], 'el título principal': (h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1], 'la entradilla': (h.match(/<p class="sub"[^>]*>([\s\S]*?)<\/p>/) || [])[1] };
    const valen = new Set([propias.filas.length, total(s)]);
    for (const [donde, t] of Object.entries(partes)) for (const m of limpio(t || '').matchAll(/(?:^|[\s:¦(])(?:Las |Los |las |los )?(\d{1,3}) (?:mejores |primeras |primeros )?(cuentas|CDs|certificados|bancos|opciones)\b/g))
      if (!valen.has(+m[1])) malos.push(`${donde} dice "${m[0].trim()}" y la tabla tiene ${propias.filas.length} filas: cambia el número o revisa las filas`);
  }
  const txt = visible(h);
  // "con las 30 cuentas de ahorro", "con los 21 CDs": el numero es el de la tabla principal de esa seccion
  for (const m of txt.matchAll(/con l[ao]s (\d+) (cuentas de ahorro|cuentas de cheques|CDs)/g)) {
    const [x] = Object.entries(SECCIONES).find(([, n]) => n === m[2]), n = total(x);
    if (n && +m[1] !== n) malos.push(`dice "${m[0]}" y la tabla de /${x} tiene ${n}: cambia el número`);
  }
  // "las 30 cuentas que comparamos": en una seccion, son las de su tabla principal
  if (SECCIONES[s] && total(s)) for (const m of txt.matchAll(/l[ao]s (\d+) (?:cuentas|CDs|bancos)[^.]{0,20}? que comparamos/g))
    if (+m[1] !== total(s) && (!propias || +m[1] !== propias.filas.length)) malos.push(`dice "${m[0]}" y la tabla de /${s} tiene ${total(s)}: cambia el número`);
  // "va en el puesto 15 de 30": el puesto es la fila de esta cuenta en la tabla principal de su seccion
  const puesto = SECCIONES[s] && txt.match(/puesto (\d+) de (\d+)/), fs = puesto ? filasDeSeccion(s) : [];
  if (puesto && fs.length) {
    const real = fs.findIndex(f => cuentaDe(f, { url: '/' + s }) === p.url) + 1;
    if (+puesto[2] !== fs.length) malos.push(`dice "${puesto[0]}" y la tabla de /${s} tiene ${fs.length} filas: cambia el total`);
    else if (real && real !== +puesto[1]) malos.push(`dice "${puesto[0]}" y en la tabla de /${s} esta cuenta va en la fila ${real}: cambia el puesto o el orden de la tabla`);
  }
  return malos;
};

// 4. Una oferta, promocion o cambio anunciado con una fecha que ya paso
const VENCE = new RegExp(`([^.·]{0,70}?)\\b(hasta el|antes del|se acaban? el|terminan? el|vencen? el|finalizan? el|expiran? el|caducan? el|(?:sube|baja)n? a \\$?[\\d.,]+ el|cambian? el) (\\d{1,2}) de (${MESES.join('|')}) de (20\\d\\d)`, 'gi');
const porFrases = h => limpio(principal(h).replace(/<\/(?:p|li|td|th|h\d|div|tr|summary|small|dd|dt)>|<br\s*\/?>/g, ' · ').replace(/<[^>]+>/g, ' '));
const plazos = p => p.plazos ??= [...porFrases(p.html).matchAll(VENCE)].map(m => {
  const fecha = `${m[5]}-${String(MESES.indexOf(m[4].toLowerCase()) + 1).padStart(2, '0')}-${m[3].padStart(2, '0')}`, antes = /^antes/i.test(m[2]);
  return { cambio: /^(sube|baja|cambia)/i.test(m[2]), frase: (m[1].length > 45 ? '…' + m[1].slice(-45) : m[1]).trimStart() + m[0].slice(m[1].length), fecha, ultimo: antes ? new Date(Date.parse(fecha) - 864e5).toISOString().slice(0, 10) : fecha };
});
const unicos = l => [...new Map(l.map(x => [x.frase, x])).values()];
export const vencidas = (p, hoy = hoyEnMiami()) => unicos(plazos(p).filter(x => !x.cambio && x.ultimo < hoy)).map(x => `"${x.frase}"`);
// un cambio anunciado ("sube a $15 el 19 de febrero") cuya fecha ya paso: no es una oferta vencida, pero el texto quedo viejo
export const cambiosPasados = (p, hoy = hoyEnMiami()) => unicos(plazos(p).filter(x => x.cambio && x.ultimo < hoy)).map(x => `"${x.frase}"`);
export const porVencer = (p, hoy = hoyEnMiami(), dias = 7) => unicos(plazos(p).filter(x => x.ultimo >= hoy && x.ultimo <= new Date(Date.parse(hoy) + dias * 864e5).toISOString().slice(0, 10))).map(x => `"${x.frase}"`);

// 5. Una tabla que dice estar ordenada por un dato y no lo cumple
// Lee la frase de arriba ("Ordenadas por APY, de mayor a menor. Si dos empatan, va primero la que pide menos") y recorre las filas.
export function ordenDicho(arriba, cols) {
  arriba = limpio(arriba.replace(/<[^>]+>/g, ' '));
  const m = arriba.match(/Ordenad[oa]s por (.+?)(?:, de (mayor a menor|menor a mayor))?\.(?:\s|$)/);
  if (!m) return null;
  const pide = sinTildes(m[1]).replace(/^mensualidad$/, 'cargo mensual'), i = cols.findIndex((c, n) => n && (sinTildes(c) === pide || (/^lo que ganas/.test(pide) && /^Ganas/.test(c))));
  const sube = m[2] ? m[2] === 'menor a mayor' : i > 0 && !/^(APY|Ganas)/.test(cols[i]);
  const desempate = /Si dos empatan, va primero (?:la|el) que pide menos/.test(arriba) ? cols.findIndex(c => /^(Para abrir|Mínimo para abrir)/.test(c)) : -1;
  return { frase: m[0].trim(), dato: m[1], i, sube, desempate };
}
export const desorden = p => tablasDe(p).filter(x => x.arriba).flatMap(x => {
  const o = ordenDicho(x.arriba, x.cols);
  if (!o) return [];
  if (o.i < 1) return [`la tabla dice "${o.frase}" y no tiene una columna "${o.dato}": corrige la frase o el nombre de la columna`];
  const filas = x.filas.map((f, n) => ({ n: n + 1, nombre: nombreDe(f), txt: dice(celdas(f)[o.i] || ''), v: numero(dice(celdas(f)[o.i] || '')), d: o.desempate > 0 ? numero(dice(celdas(f)[o.desempate] || '')) : null }));
  for (let k = 1; k < filas.length; k++) {
    const a = filas[k - 1], b = filas[k];
    if (b.v === null) continue; // lo que no tiene numero va al final
    const mal = a.v === null || (o.sube ? a.v > b.v : a.v < b.v), empate = a.v === b.v && a.d !== null && b.d !== null && a.d > b.d;
    if (mal || empate) return [`la tabla dice "${o.frase}" y no lo cumple: la fila ${b.n} (${b.nombre}, ${b.txt}) va después de la fila ${a.n} (${a.nombre}, ${a.txt})${empate ? ' y pide menos para abrir' : ''}. Mueve la fila en la página o corrige el dato en datos/bancos/`];
  }
  return [];
});

// 6. El mismo dato de un banco con dos valores: lo que dicen la ficha de la cuenta, su titulo y la tabla de ITIN de la guia,
// contra el archivo del banco (datos/bancos/). Entre tablas ya lo compara el barrido, columna por columna.
const FICHA = { 'APY': 'APY', 'APY a 12 meses': 'APY a 12 meses', 'Depósito para abrir': 'Para abrir', 'Mínimo para abrir': 'Mínimo para abrir', 'Cargo mensual': 'Cargo mensual', 'Ganas en 1 año con $10,000': 'Ganas en 1 año con $10,000', '¿Acepta ITIN?': '¿Acepta ITIN?' };
const texto = v => v === undefined ? undefined : typeof v === 'string' ? limpio(v) : limpio(v.dice ?? v.nota ?? '');
export const otroValor = p => {
  const malos = [], c = bancos().cuentas.get(p.url), h = p.html;
  if (c) {
    const de = col => texto(c[col] ?? c.banco[col]);
    const ficha = (h.match(/<table class="ficha-t[\s\S]*?<\/table>/) || [''])[0];
    for (const [, th, td] of ficha.matchAll(/<th scope="row">([\s\S]*?)<\/th><td[^>]*>([\s\S]*?)<\/td>/g)) {
      const col = FICHA[limpio(th)], aqui = dice(td.replace(/<a [\s\S]*?<\/a>/g, '')), alla = col && de(col);
      if (alla !== undefined && aqui !== alla) malos.push(`la ficha dice "${limpio(th)}: ${aqui}" y ${c.archivo} dice "${alla}": deja un solo valor`);
    }
    const apy = de('APY') ?? de('APY a 12 meses');
    for (const [donde, t] of [['el título', (h.match(/<title>([^<]*)/) || [])[1]], ['la descripción', (h.match(/<meta name="description" content="([^"]*)"/) || [])[1]]]) {
      const m = (t || '').match(/(\d+\.\d+%) APY/);
      if (m && apy && /^\d/.test(apy) && m[1] !== apy) malos.push(`${donde} dice "${m[0]}" y ${c.archivo} dice ${apy}: deja un solo valor`);
    }
  }
  // una tabla de bancos sin enlace al analisis (la de ITIN de la guia): cada banco se busca por su nombre
  for (const x of tablasDe(p).filter(x => !x.deDatos && x.cols[0] === 'Banco' && x.cols.includes('¿Acepta ITIN?') && !x.cols.includes('Análisis'))) {
    const i = x.cols.indexOf('¿Acepta ITIN?');
    x.filas.forEach((f, n) => {
      const nombre = nombreDe(f), b = bancos().archivos.find(b => b.banco === nombre || Object.values(b.cuentas || {}).some(c => c.nombre === nombre)), alla = b && texto(b['¿Acepta ITIN?']);
      const aqui = dice(celdas(f)[i] || '');
      if (alla !== undefined && aqui !== alla) malos.push(`la fila ${n + 1} (${nombre}) dice "¿Acepta ITIN?: ${aqui}" y ${b.archivo} dice "${alla}": deja un solo valor`);
    });
  }
  return malos;
};
// una pagina que trae su propio programa de calculadora en vez del general
export const programaPropio = p => /<script>\s*const \$=i=>document\.getElementById/.test(p.html) && p.url !== '/';

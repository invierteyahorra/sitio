// Hace la portada de cada pagina y anota su fecha de publicacion. Cada portada sale en las tres formas que pide Google:
// horizontal 16:9 (1200 x 675, la que se ve en el articulo y al compartir), 4:3 (1200 x 900) y cuadrada (1200 x 1200).
// Corre solo en GitHub con cada pull request (.github/workflows/portadas.yml). A mano:  node general/portadas.mjs
// Necesita Google Chrome. Si no esta en el lugar de siempre:  CHROME=/ruta/a/chrome node general/portadas.mjs
// La portada lleva el logo, un dibujo y pocas palabras (general/portadas-palabras.json), sin tasas, para que no se quede vieja.
// El titulo va lo mas grande que quepa, para que se lea en la miniatura de Google y al compartir. En la portada de una cuenta
// va solo el nombre (lo que esta antes de los dos puntos): el tipo de cuenta ya lo dice la etiqueta de arriba.
// La mitad sale en fondo oscuro y la mitad en claro; cada pagina conserva siempre el suyo.
import { execFileSync, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = 5; // sube este numero si cambia el diseno: se rehacen todas
const fuera = new Set(['general', 'marca', 'publico', 'portadas', 'node_modules', 'autores']); // las paginas de autor usan la imagen general
const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
if (!chrome) throw new Error('No encuentro Google Chrome. Pasa la ruta en CHROME=');

const lee = p => readFileSync(join(raiz, p), 'utf8');
const json = p => existsSync(join(raiz, p)) ? JSON.parse(lee(p)) : {};
const limpio = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const logo = lee('general/arriba.html').match(/<symbol id="a1"[\s\S]*?<\/symbol>/)[0];

const formas = [['.png', 675], ['-4x3.png', 900], ['-1x1.png', 1200], ['-vista.webp', 675, .6]]; // la ultima es la que se ve en la pagina: 720 x 405, liviana
const temas = { 'cuentas-de-ahorro': 'ahorro-monedas', 'certificados-de-deposito': 'cd-calendario', 'cuentas-de-cheques': 'cheques-tarjeta', guias: 'guia-libro', 'curso-de-inversion': 'guia-libro' }; // el dibujo de una pagina que aun no tiene uno propio
const paginas = [];
(function busca(carpeta) {
  for (const e of readdirSync(join(raiz, carpeta), { withFileTypes: true })) {
    if (e.name.startsWith('.') || (!carpeta && fuera.has(e.name))) continue;
    const ruta = join(carpeta, e.name).replace(/\\/g, '/');
    if (e.isDirectory()) busca(ruta);
    else if (e.name.endsWith('.html') && carpeta) paginas.push(ruta); // las de la raiz usan la imagen general
  }
})('');

const palabras = json('general/portadas-palabras.json'); // las pocas palabras que lleva cada portada, por direccion
const hechas = json('general/portadas.json'), fechas = json('general/fechas.json');
const tmp = mkdtempSync(join(tmpdir(), 'portadas-'));
const cola = [];
for (const archivo of paginas) {
  const html = lee(archivo);
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  if (!h1) continue;
  const url = '/' + archivo.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
  const miga = html.match(/<p class="miga">([\s\S]*?)<\/p>/);
  const seccion = miga ? limpio(miga[1]).split('·').map(x => x.trim()).filter(x => x !== 'Inicio').pop() || '' : '';
  const titulo = limpio(h1[1]);
  const dato = typeof palabras[url] === 'string' ? { palabras: palabras[url] } : palabras[url] || {};
  const corto = dato.palabras || (/: (cuenta|certificado)/.test(titulo) ? titulo.split(': ')[0] : titulo);
  // la fecha de publicacion: la del primer dia que el archivo estuvo en GitHub. Una vez anotada, no cambia.
  if (!fechas[url]) {
    let dia = '';
    try { dia = execFileSync('git', ['log', '--follow', '--diff-filter=A', '--format=%as', '--', archivo], { cwd: raiz, encoding: 'utf8' }).trim().split('\n').pop(); } catch {}
    fechas[url] = dia || new Date().toISOString().slice(0, 10);
  }
  const tipo = dato.dibujo || temas[url.split('/')[1]];
  const huella = createHash('sha1').update([VERSION, corto, tipo || '', tipo && existsSync(join(raiz, `general/dibujos/${tipo}.svg`)) ? lee(`general/dibujos/${tipo}.svg`) : ''].join('|')).digest('hex').slice(0, 12);
  const png = join(raiz, 'portadas', url.slice(1) + '.png');
  const faltan = hechas[url] === huella ? formas.filter(([f]) => !existsSync(png.replace(/\.png$/, f))) : formas;
  if (!faltan.length || (process.env.SOLO && !process.env.SOLO.split(',').includes(url))) continue; // SOLO=/guias/x,/y hace solo esas, para probar
  cola.push({ url, huella, png, faltan, seccion: seccion === titulo ? '' : seccion, titulo: corto, tipo, claro: parseInt(createHash('sha1').update(url).digest('hex').slice(0, 4), 16) % 2 === 1 });
}

// Los dibujos viven en general/dibujos/, uno por archivo (lienzo de 600 x 600, colores de la marca). Es una biblioteca que crece:
// para sumar uno, guarda su .svg ahi y nombralo en general/portadas-palabras.json. Sin nombre, la pagina usa el de su seccion.
const C = '#FBF3E7', D = '#0A3744', M = '#006580', T = '#6CD3DC', P = '#F7B593';
const arte = Object.fromEntries(readdirSync(join(raiz, 'general/dibujos')).filter(f => f.endsWith('.svg')).map(f => [f.slice(0, -4), lee('general/dibujos/' + f).replace(/<\/?svg[^>]*>/g, '')]));
// De arriba abajo y centrado: el logo, el dibujo grande y las pocas palabras de la pagina (una linea, dos como mucho).
// El dibujo ocupa todo el espacio que queda entre el logo y las palabras, siempre centrado: con una sola linea sale mas grande.
// Google pide que la imagen no sea el logo ni lleve mucho texto: por eso el dibujo es lo que mas ocupa.
const pagina = ({ titulo, tipo, claro }, h) => { const q = h >= 1200, g = h >= 900 && !q;
  const m = q ? { logo: 520, arriba: 76, abajo: 76, t: 150, min: 76, alto: 250, aire: 44 }
    : g ? { logo: 440, arriba: 54, abajo: 52, t: 108, min: 60, alto: 208, aire: 32 }
    : { logo: 380, arriba: 40, abajo: 42, t: 88, min: 52, alto: 172, aire: 24 };
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,700&display=block" rel="stylesheet">
<style>
html,body{margin:0;width:1200px;height:${h}px;overflow:hidden}
body{background:${claro ? C : D};color:${claro ? D : '#fff'};position:relative}
.disco{position:absolute;border-radius:50%;background:${claro ? '#D9F1F3' : '#0F4A5A'}}
.arte,.a{position:absolute}.a{color:${claro ? M : T}}
.marca{position:absolute;left:${(1200 - m.logo) / 2}px;top:${m.arriba}px;width:${m.logo}px;height:${m.logo * 150 / 1169.6}px;color:${claro ? D : '#fff'}}
h1{position:absolute;left:60px;width:1080px;bottom:${m.abajo}px;text-align:center;font-family:Literata,Georgia,serif;font-weight:700;font-size:${m.t}px;line-height:1.08;letter-spacing:-.015em;margin:0;text-wrap:balance;overflow-wrap:break-word}
.raya{position:absolute;left:0;bottom:0;width:100%;height:${q ? 16 : 12}px;background:${P}}
</style></head><body>
<svg width="0" height="0" style="position:absolute">${logo}</svg>
<div class="disco"></div>
${arte[tipo] ? `<svg class="arte" viewBox="0 0 600 600">${claro ? arte[tipo].replaceAll(`stroke="${C}"`, `stroke="${M}"`) : arte[tipo]}</svg>` : '<svg class="a" viewBox="0 -11.7 150 150"><use href="#a1" x="0" y="-11.7" width="1169.6" height="150"/></svg>'}
<svg class="marca" viewBox="0 -11.7 1169.6 150"><use href="#a1" x="0" y="-11.7" width="1169.6" height="150"/></svg>
<h1>${esc(titulo)}</h1><div class="raya"></div>
<script>const h=document.querySelector('h1');let t=${m.t};document.fonts.ready.then(()=>{const baja=()=>{while(t>${m.min}&&(h.offsetHeight>${m.alto}||h.scrollWidth>1080)){t-=2;h.style.fontSize=t+'px'}};
// en la horizontal se busca una sola linea (asi el dibujo sale mas grande); si ni con la letra minima cabe, se parte en dos
${q || g ? 'baja()' : "h.style.whiteSpace='nowrap';baja();if(h.scrollWidth>1080){h.style.whiteSpace='normal';t=" + m.t + ";h.style.fontSize=t+'px';baja()}"};
// el disco llena el hueco entre el logo y las palabras, con el mismo aire arriba y abajo; el dibujo va dentro
const y0=${m.arriba + m.logo * 150 / 1169.6 + m.aire},y1=h.offsetTop-${m.aire},d=y1-y0,pon=(e,s)=>{if(e)e.style.cssText+=';width:'+s+'px;height:'+s+'px;left:'+(600-s/2)+'px;top:'+((y0+y1)/2-s/2)+'px'};
pon(document.querySelector('.disco'),d);pon(document.querySelector('.arte'),d*.78);pon(document.querySelector('.a'),d*.6)});</script>
</body></html>`; };

const foto = (html, alto, png, n, escala = 1) => new Promise((ok, mal) => {
  const f = join(tmp, n + '.html');
  writeFileSync(f, html);
  execFile(chrome, [...(process.env.CI ? ['--no-sandbox'] : []), '--headless=new', '--disable-gpu', '--hide-scrollbars', `--force-device-scale-factor=${escala}`, `--window-size=1200,${alto}`, '--virtual-time-budget=6000', `--user-data-dir=${join(tmp, 'c' + n)}`, `--screenshot=${png}`, 'file://' + f], { timeout: 60000 }, e => e && !existsSync(png) ? mal(e) : ok());
});
const una = async (p, i) => {
  mkdirSync(dirname(p.png), { recursive: true });
  for (const [f, alto, escala] of p.faltan) await foto(pagina(p, alto), alto, p.png.replace(/\.png$/, f), i + f.replace(/\W/g, ''), escala);
  hechas[p.url] = p.huella;
};
let i = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (i < cola.length) { const n = i++; await una(cola[n], n); } }));
rmSync(tmp, { recursive: true, force: true });

const orden = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1));
writeFileSync(join(raiz, 'general/portadas.json'), JSON.stringify(orden(hechas), null, 1) + '\n');
writeFileSync(join(raiz, 'general/fechas.json'), JSON.stringify(orden(fechas), null, 1) + '\n');
console.log(`Portadas nuevas: ${cola.length}. Paginas con portada: ${Object.keys(hechas).length}.`);

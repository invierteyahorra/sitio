// Hace la portada de cada pagina y anota su fecha de publicacion. Cada portada sale en las tres formas que pide Google:
// horizontal 16:9 (1200 x 675, la que se ve en el articulo y al compartir), 4:3 (1200 x 900) y cuadrada (1200 x 1200).
// Corre solo en GitHub con cada pull request (.github/workflows/portadas.yml). A mano:  node general/portadas.mjs
// Necesita Google Chrome. Si no esta en el lugar de siempre:  CHROME=/ruta/a/chrome node general/portadas.mjs
// La portada lleva una ilustracion segun la seccion, la seccion y el titulo (el <h1>), sin tasas, para que no se quede vieja.
// La mitad sale en fondo oscuro y la mitad en claro; cada pagina conserva siempre el suyo.
import { execFileSync, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = 2; // sube este numero si cambia el diseno: se rehacen todas
const fuera = new Set(['general', 'marca', 'publico', 'portadas', 'node_modules']);
const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
if (!chrome) throw new Error('No encuentro Google Chrome. Pasa la ruta en CHROME=');

const lee = p => readFileSync(join(raiz, p), 'utf8');
const json = p => existsSync(join(raiz, p)) ? JSON.parse(lee(p)) : {};
const limpio = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const logo = lee('general/arriba.html').match(/<symbol id="a1"[\s\S]*?<\/symbol>/)[0];

const formas = [['.png', 675], ['-4x3.png', 900], ['-1x1.png', 1200], ['-vista.webp', 675, .6]]; // la ultima es la que se ve en la pagina: 720 x 405, liviana
const temas = { 'cuentas-de-ahorro': 'ahorro', 'certificados-de-deposito': 'cd', 'cuentas-de-cheques': 'cheques', guias: 'guias' };
const paginas = [];
(function busca(carpeta) {
  for (const e of readdirSync(join(raiz, carpeta), { withFileTypes: true })) {
    if (e.name.startsWith('.') || (!carpeta && fuera.has(e.name))) continue;
    const ruta = join(carpeta, e.name).replace(/\\/g, '/');
    if (e.isDirectory()) busca(ruta);
    else if (e.name.endsWith('.html') && carpeta) paginas.push(ruta); // las de la raiz usan la imagen general
  }
})('');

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
  // la fecha de publicacion: la del primer dia que el archivo estuvo en GitHub. Una vez anotada, no cambia.
  if (!fechas[url]) {
    let dia = '';
    try { dia = execFileSync('git', ['log', '--follow', '--diff-filter=A', '--format=%as', '--', archivo], { cwd: raiz, encoding: 'utf8' }).trim().split('\n').pop(); } catch {}
    fechas[url] = dia || new Date().toISOString().slice(0, 10);
  }
  const huella = createHash('sha1').update([VERSION, seccion, titulo].join('|')).digest('hex').slice(0, 12);
  const png = join(raiz, 'portadas', url.slice(1) + '.png');
  const faltan = hechas[url] === huella ? formas.filter(([f]) => !existsSync(png.replace(/\.png$/, f))) : formas;
  if (!faltan.length) continue;
  cola.push({ url, huella, png, faltan, seccion: seccion === titulo ? '' : seccion, titulo, tipo: temas[url.split('/')[1]], claro: parseInt(createHash('sha1').update(url).digest('hex').slice(0, 4), 16) % 2 === 1 });
}

// Las ilustraciones: una por seccion, dibujadas con los colores de la marca. Para sumar una, agrega su dibujo
// (lienzo de 600 x 600) en `arte` y su carpeta en `temas`. Una pagina de otra seccion lleva la A de la marca.
const T = '#6CD3DC', P = '#F7B593', C = '#FBF3E7', L = '#A7E5EC', D = '#0A3744', M = '#006580';
const S = `stroke="${D}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
const moneda = (x, y, c) => `<path d="M${x - 78} ${y}v20a78 23 0 0 0 156 0v-20z" fill="${M}" ${S}/><ellipse cx="${x}" cy="${y}" rx="78" ry="23" fill="${c}" ${S}/>`;
const pila = (x, n, tope) => Array.from({ length: n }, (_, i) => moneda(x, 470 - i * 30, i === n - 1 ? tope : T)).join('');
const arte = {
 ahorro: `${pila(140, 2, T)}${pila(310, 4, T)}${pila(480, 7, P)}
  <path d="M70 300C190 290 300 230 400 120" fill="none" stroke="${C}" stroke-width="8" stroke-linecap="round" stroke-dasharray="2 22"/>
  <path d="M352 112l56-6-10 56" fill="none" stroke="${C}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
 cd: `<rect x="90" y="110" width="360" height="350" rx="34" fill="${C}" ${S}/>
  <path d="M90 200v-56a34 34 0 0 1 34-34h292a34 34 0 0 1 34 34v56z" fill="${P}" ${S}/>
  <path d="M180 80v62M360 80v62" fill="none" stroke="${D}" stroke-width="14" stroke-linecap="round"/>
  ${[0,1,2].map(r => [0,1,2,3].map(c => `<rect x="${134 + c * 74}" y="${240 + r * 66}" width="46" height="40" rx="10" fill="${r === 2 && c === 3 ? P : L}"/>`).join('')).join('')}
  <circle cx="440" cy="440" r="112" fill="${T}" ${S}/>
  <path d="M404 432v-30a36 36 0 0 1 72 0v30" fill="none" stroke="${D}" stroke-width="12" stroke-linecap="round"/>
  <rect x="384" y="430" width="112" height="84" rx="16" fill="${D}"/><circle cx="440" cy="466" r="11" fill="${T}"/><path d="M440 470v22" stroke="${T}" stroke-width="8" stroke-linecap="round"/>`,
 cheques: `<g transform="rotate(7 300 330)"><rect x="70" y="250" width="440" height="230" rx="16" fill="${C}" ${S}/>
  <path d="M110 310h170M110 356h110" stroke="${L}" stroke-width="12" stroke-linecap="round"/><rect x="380" y="296" width="96" height="46" rx="8" fill="${L}"/>
  <path d="M110 430h170" stroke="${D}" stroke-width="5" stroke-linecap="round"/><path d="M320 432c20-40 34 20 52-12s26 30 50-4 34 8 50 4" fill="none" stroke="${M}" stroke-width="7" stroke-linecap="round"/></g>
  <g transform="rotate(-9 300 240)"><rect x="110" y="90" width="400" height="250" rx="28" fill="${T}" ${S}/>
  <rect x="150" y="150" width="76" height="58" rx="12" fill="${P}" ${S}/><path d="M150 179h76M188 150v58" stroke="${D}" stroke-width="4"/>
  <path d="M150 262h60M232 262h60M314 262h60M396 262h60" stroke="${D}" stroke-width="12" stroke-linecap="round"/>
  <circle cx="420" cy="160" r="30" fill="${C}" opacity=".9"/><circle cx="456" cy="160" r="30" fill="${P}" opacity=".9"/></g>`,
 guias: `<path d="M300 170C230 120 130 116 60 140v300c70-24 170-20 240 30z" fill="${C}" ${S}/>
  <path d="M300 170c70-50 170-54 240-30v300c-70-24-170-20-240 30z" fill="${C}" ${S}/>
  <path d="M110 214c50-10 100-6 140 12M110 272c50-10 100-6 140 12M110 330c50-10 100-6 140 12" fill="none" stroke="${L}" stroke-width="12" stroke-linecap="round"/>
  <path d="M350 226c40-18 90-22 140-12M350 284c40-18 90-22 140-12" fill="none" stroke="${L}" stroke-width="12" stroke-linecap="round"/>
  <path d="M420 122v170l38-30 38 30V118c-26-4-52-2-76 4z" fill="${P}" ${S}/>
  <circle cx="420" cy="380" r="46" fill="${T}" ${S}/><path d="M400 380l14 14 28-30" fill="none" stroke="${D}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
};
// alto 675 y 900: el texto a la izquierda y el dibujo a la derecha. Alto 1200 (cuadrada): el dibujo arriba y el texto abajo, a lo ancho.
const pagina = ({ seccion, titulo, tipo, claro }, h) => { const q = h >= 1200; return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600&family=Literata:opsz,wght@7..72,600&display=block" rel="stylesheet">
<style>
html,body{margin:0;width:1200px;height:${h}px;overflow:hidden}
body{background:${claro ? C : D};color:${claro ? D : '#fff'};font-family:Archivo,Arial,sans-serif;position:relative}
.disco{position:absolute;border-radius:50%;background:${claro ? '#D9F1F3' : '#0F4A5A'};${q ? 'left:130px;top:40px;width:940px;height:940px' : `right:-60px;top:${(h - 720) / 2}px;width:720px;height:720px`}}
.arte{position:absolute;${q ? 'left:220px;top:110px;width:760px;height:760px' : `right:40px;top:${(h - 600) / 2}px;width:600px;height:600px`}}
.a{position:absolute;${q ? 'left:320px;top:230px;width:560px;height:560px' : `right:120px;top:${(h - 440) / 2}px;width:440px;height:440px`};color:${claro ? M : T}}
.marca{position:absolute;left:64px;top:60px;width:262px;height:33.6px;color:${claro ? D : '#fff'}}
.texto{position:absolute;left:64px;width:${q ? 1072 : 470}px;bottom:76px}
.sec{font-weight:600;font-size:${q ? 26 : 22}px;letter-spacing:.09em;text-transform:uppercase;color:${claro ? M : T};margin:0 0 14px}
h1{font-family:Literata,Georgia,serif;font-weight:600;font-size:${q ? 72 : 58}px;line-height:1.1;letter-spacing:-.012em;margin:0;text-wrap:balance;overflow-wrap:break-word}
.raya{position:absolute;left:0;bottom:0;width:100%;height:10px;background:${P}}
</style></head><body>
<svg width="0" height="0" style="position:absolute">${logo}</svg>
<div class="disco"></div>
${arte[tipo] ? `<svg class="arte" viewBox="0 0 600 600">${claro ? arte[tipo].replaceAll(`stroke="${C}"`, `stroke="${M}"`) : arte[tipo]}</svg>` : '<svg class="a" viewBox="0 -11.7 150 150"><use href="#a1" x="0" y="-11.7" width="1169.6" height="150"/></svg>'}
<svg class="marca" viewBox="0 -11.7 1169.6 150"><use href="#a1" x="0" y="-11.7" width="1169.6" height="150"/></svg>
<div class="texto">${seccion ? `<p class="sec">${esc(seccion)}</p>` : ''}<h1>${esc(titulo)}</h1></div><div class="raya"></div>
<script>const h=document.querySelector('h1');let t=${q ? 72 : 58};document.fonts.ready.then(()=>{while(t>30&&h.offsetHeight>${q ? 170 : 300}){t-=2;h.style.fontSize=t+'px'}});</script>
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

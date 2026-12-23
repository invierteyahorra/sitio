// Hace la portada de cada pagina (1200 x 675, para Google y para compartir) y anota su fecha de publicacion.
// Corre solo en GitHub con cada pull request (.github/workflows/portadas.yml). A mano:  node general/portadas.mjs
// Necesita Google Chrome. Si no esta en el lugar de siempre:  CHROME=/ruta/a/chrome node general/portadas.mjs
// La portada lleva solo la seccion y el titulo (el <h1>), sin tasas, para que no se quede vieja.
import { execFileSync, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = 1; // sube este numero si cambia el diseno: se rehacen todas
const fuera = new Set(['general', 'marca', 'publico', 'portadas', 'node_modules']);
const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
if (!chrome) throw new Error('No encuentro Google Chrome. Pasa la ruta en CHROME=');

const lee = p => readFileSync(join(raiz, p), 'utf8');
const json = p => existsSync(join(raiz, p)) ? JSON.parse(lee(p)) : {};
const limpio = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const logo = lee('general/arriba.html').match(/<symbol id="a1"[\s\S]*?<\/symbol>/)[0];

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
  if (hechas[url] === huella && existsSync(png)) continue;
  cola.push({ url, huella, png, seccion: seccion === titulo ? '' : seccion, titulo });
}

const pagina = ({ seccion, titulo }) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600&family=Literata:opsz,wght@7..72,600&display=block" rel="stylesheet">
<style>
html,body{margin:0;width:1200px;height:675px;overflow:hidden}
body{background:#0A3744;color:#fff;font-family:Archivo,Arial,sans-serif;position:relative}
.marca{position:absolute;left:80px;top:68px;width:330px;height:42.3px;color:#fff}
.a{position:absolute;right:-70px;bottom:-150px;width:560px;height:560px;color:#fff;opacity:.05}
.texto{position:absolute;left:80px;right:110px;bottom:120px}
.sec{font-weight:600;font-size:27px;letter-spacing:.09em;text-transform:uppercase;color:#6CD3DC;margin:0 0 20px}
h1{font-family:Literata,Georgia,serif;font-weight:600;font-size:92px;line-height:1.08;letter-spacing:-.012em;margin:0;text-wrap:balance}
.pie{position:absolute;left:80px;bottom:62px;font-weight:500;font-size:25px;color:#A7E5EC}
.raya{position:absolute;left:0;bottom:0;width:100%;height:10px;background:#F7B593}
</style></head><body>
<svg width="0" height="0" style="position:absolute">${logo}</svg>
<svg class="marca" viewBox="0 -11.7 1169.6 150"><use href="#a1" x="0" y="-11.7" width="1169.6" height="150"/></svg>
<svg class="a" viewBox="0 -11.7 150 150"><use href="#a1" x="0" y="-11.7" width="1169.6" height="150"/></svg>
<div class="texto">${seccion ? `<p class="sec">${esc(seccion)}</p>` : ''}<h1>${esc(titulo)}</h1></div>
<div class="pie">invierteyahorra.com</div><div class="raya"></div>
<script>const h=document.querySelector('h1');let t=92;document.fonts.ready.then(()=>{while(t>46&&(h.offsetHeight>330||h.scrollWidth>h.offsetWidth)){t-=2;h.style.fontSize=t+'px'}});</script>
</body></html>`;

const una = (p, i) => new Promise((ok, mal) => {
  const f = join(tmp, i + '.html');
  writeFileSync(f, pagina(p));
  mkdirSync(dirname(p.png), { recursive: true });
  execFile(chrome, [...(process.env.CI ? ['--no-sandbox'] : []), '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,675', '--virtual-time-budget=6000', `--user-data-dir=${join(tmp, 'c' + i)}`, `--screenshot=${p.png}`, 'file://' + f], { timeout: 60000 }, e => e && !existsSync(p.png) ? mal(e) : (hechas[p.url] = p.huella, ok()));
});
let i = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (i < cola.length) { const n = i++; await una(cola[n], n); } }));
rmSync(tmp, { recursive: true, force: true });

const orden = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1));
writeFileSync(join(raiz, 'general/portadas.json'), JSON.stringify(orden(hechas), null, 1) + '\n');
writeFileSync(join(raiz, 'general/fechas.json'), JSON.stringify(orden(fechas), null, 1) + '\n');
console.log(`Portadas nuevas: ${cola.length}. Paginas con portada: ${Object.keys(hechas).length}.`);

// Arma el sitio que se publica. Vercel lo corre solo en cada cambio: node general/armar.mjs
// Copia todo a publico/ y pone la capa general en cada pagina: menu, logo, pie y flecha de volver arriba.
// Lo que una pagina traiga en esos lugares se reemplaza por lo de esta carpeta.
// Tambien quita el modo de prueba (franja y noindex,nofollow) y arma sitemap.xml con las paginas publicadas.
// Para que una pagina no salga en Google: <meta name="robots" content="noindex">, sin nofollow.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const salida = join(raiz, 'publico');
const fuera = new Set(['general', 'marca', 'publico', 'node_modules', 'CLAUDE.md', 'README.md', 'vercel.json']);
const lee = p => readFileSync(join(raiz, p), 'utf8');
const arriba = lee('general/arriba.html').trim();
const abajo = lee('general/abajo.html').trim();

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

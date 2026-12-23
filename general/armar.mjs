// Arma el sitio que se publica. Vercel lo corre solo en cada cambio: node general/armar.mjs
// Copia todo a publico/ y pone la capa general en cada pagina: menu, logo, pie y flecha de volver arriba.
// Lo que una pagina traiga en esos lugares se reemplaza por lo de esta carpeta.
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
    .replace(/<a class="arriba"[\s\S]*?<\/a>/, '');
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
function copiar(carpeta) {
  for (const e of readdirSync(join(raiz, carpeta), { withFileTypes: true })) {
    if (e.name.startsWith('.') || (!carpeta && fuera.has(e.name))) continue;
    const ruta = join(carpeta, e.name);
    if (e.isDirectory()) { mkdirSync(join(salida, ruta), { recursive: true }); copiar(ruta); }
    else if (e.name.endsWith('.html')) { writeFileSync(join(salida, ruta), vestir(lee(ruta), ruta)); paginas++; }
    else cpSync(join(raiz, ruta), join(salida, ruta));
  }
}
copiar('');
console.log(`Listo: ${paginas} paginas con la capa general en publico/`);

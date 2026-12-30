// Prueba de las reglas de las tablas: a una copia del sitio ya armado le pone un error a la vez y comprueba que el barrido
// lo encuentre y lo explique. Si una regla deja pasar su error, termina con error.
// A mano:  node general/armar.mjs && node general/prueba-reglas.mjs
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const copia = mkdtempSync(join(tmpdir(), 'prueba-reglas-'));
cpSync(join(aqui, '..', 'publico'), copia, { recursive: true });
const barrido = () => { const r = spawnSync(process.execPath, [join(aqui, 'revisar.mjs')], { env: { ...process.env, PUBLICO: copia, GITHUB_STEP_SUMMARY: '' }, encoding: 'utf8' }); return { sale: r.status, dice: r.stdout + r.stderr }; };
const enMain = (h, mas) => h.replace('</main>', mas + '</main>');
const cuerpo = t => t.match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
const filas = t => cuerpo(t).match(/<tr[\s\S]*?<\/tr>/g);
const tabla = h => h.match(/<table class="comparar[^"]*"[^>]*>[\s\S]*?<\/table>/)[0];

// cada caso: [que regla prueba, en que pagina, el error que se le pone, lo que el barrido debe decir]
const casos = [
  ['1. Enlace que no lleva a ninguna parte', 'cuentas-de-ahorro/ally.html', h => enMain(h, '<p><a href="#">Abrir la cuenta</a></p>'), '/cuentas-de-ahorro/ally: tiene enlaces que no llevan a ninguna parte ("#" o vacíos): "Abrir la cuenta"'],
  ['1. Enlace vacío', 'cuentas-de-ahorro/ally.html', h => enMain(h, '<p><a href="">Ver la oferta</a></p>'), '"Ver la oferta"'],
  ['2. Variable de plantilla sin llenar', 'cuentas-de-cheques/chase.html', h => enMain(h, '<p>Hola {nombre}: el bono es de ${bono}.</p>'), '/cuentas-de-cheques/chase: muestra una variable de plantilla sin llenar: "{nombre}", "${bono}"'],
  ['2. Variable en el título', 'cuentas-de-cheques/chase.html', h => h.replace(/<title>[^<]*/, '<title>{title} | Invierte y Ahorra'), 'muestra una variable de plantilla sin llenar: "{title}"'],
  ['3. El número del texto no cuadra con las filas', 'cuentas-de-ahorro/index.html', h => { const f = filas(tabla(h)); return h.replace(f[f.length - 1], ''); }, `y la tabla de /cuentas-de-ahorro tiene`],
  ['3. El puesto no cuadra con la fila', 'certificados-de-deposito/ally.html', h => h.replace(/puesto (\d+) de (\d+)/, (m, a, b) => `puesto ${+a === 1 ? 2 : +a - 1} de ${b}`), 'esta cuenta va en la fila'],
  ['4. Promoción con la fecha vencida', 'cuentas-de-cheques/us-bank.html', h => enMain(h, '<p>Bono de $300 si abres la cuenta hasta el 1 de enero de 2020.</p>'), '/cuentas-de-cheques/us-bank: anuncia una fecha que ya pasó: "Bono de $300 si abres la cuenta hasta el 1 de enero de 2020"'],
  ['5. La tabla no cumple el orden que dice', 'cuentas-de-ahorro/index.html', h => { const f = filas(tabla(h)), u = f[f.length - 1]; return h.replace(u, '').replace(f[0], u + f[0]); }, 'y no lo cumple: la fila 2'],
  ['6. La ficha dice otro valor que el archivo del banco', 'cuentas-de-ahorro/ally.html', h => h.replace(/(<th scope="row">APY<\/th><td[^>]*>)[\d.]+%/, '$19.99%'), '/cuentas-de-ahorro/ally: el mismo dato tiene dos valores: la ficha dice "APY: 9.99%" y datos/bancos/ally.json dice'],
  ['6. Una tabla dice otro valor que las demás', 'cuentas-de-ahorro/sofi.html', h => { const f = filas(tabla(h))[0]; return h.replace(f, f.replace(/(<td[^>]*>)(\d+\.\d+)%/, '$19.99%')); }, 'APY'],
];

let malas = 0;
const deAntes = new Set(barrido().dice.split('\n')); // lo que el sitio ya traia no cuenta: cada prueba mira solo lo nuevo
for (const [nombre, archivo, rompe, espera] of casos) {
  const ruta = join(copia, archivo), antes = readFileSync(ruta, 'utf8'), roto = rompe(antes);
  if (roto === antes) { console.log(`NO SE PUDO PROBAR  ${nombre}: el error no se pudo poner en /${archivo}`); malas++; continue; }
  writeFileSync(ruta, roto);
  const r = barrido(), linea = r.dice.split('\n').find(l => l.includes(espera) && !deAntes.has(l));
  writeFileSync(ruta, antes);
  if (r.sale === 1 && linea) console.log(`BIEN  ${nombre}\n      ${linea.slice(0, 260)}`);
  else { console.log(`MAL   ${nombre}: el barrido no lo encontró (esperaba "${espera}")\n${r.dice.slice(0, 600)}`); malas++; }
}
console.log(malas ? `\n${malas} de ${casos.length} pruebas fallaron.` : `\nLas ${casos.length} pruebas pasaron: cada regla encuentra su error.`);
process.exit(malas ? 1 : 0);

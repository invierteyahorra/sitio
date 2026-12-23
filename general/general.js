// capa general: el menu fijo, el menu del celular y la flecha de volver arriba
{
  const me = document.querySelector('.menu details'), mn = document.querySelector('.menu'), f = document.getElementById('arriba');
  document.addEventListener('click', e => { if (me.open && (e.target.closest('.menu nav a') || !me.contains(e.target))) me.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && me.open) { me.open = false; me.querySelector('summary').focus(); } });
  const v = () => { mn.classList.toggle('fijo', scrollY > 4); f.hidden = scrollY < 700; };
  addEventListener('scroll', v, { passive: true });
  v();
}
// las tablas para comparar: el usuario escoge el orden y que ve. Sale sola en toda tabla "comparar" con 4 filas o mas.
// No cambia ningun dato: solo mueve o esconde filas. Al recargar vuelve el orden del autor.
document.querySelectorAll('table.comparar:not(.datos)').forEach((tabla, k) => {
  const cuerpo = tabla.tBodies[0], filas = cuerpo ? [...cuerpo.rows] : [], ths = tabla.tHead ? [...tabla.tHead.rows[0].cells] : [];
  if (filas.length < 4 || ths.length < 3) return;
  const plano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const nombre = f => { const c = f.cells[0].cloneNode(true); c.querySelectorAll('small,.paga,.senal').forEach(x => x.remove()); return c.textContent.trim(); };
  // el primer numero de la celda; si no hay ("No lo dice", "No tiene") la fila va al final
  const numero = (f, i) => { const m = f.cells[i].textContent.trim().match(/^\$?([\d,]*\.?\d+)/); return m ? +m[1].replace(/,/g, '') : null; };
  const cols = ths.map((th, i) => {
    const t = th.textContent.trim();
    if (!i) return { i, th, t: 'Nombre', baja: false, frase: 'por nombre, de la A a la Z', alreves: 'por nombre, de la Z a la A', texto: true };
    const gana = /^(APY|Ganas)/.test(t);
    if (!gana && !/^(Mensualidad|Para abrir|Mínimo para abrir)/.test(t)) return null;
    const corto = /^Ganas/.test(t) ? 'Ganancias' : /abrir$/.test(t) ? 'Mínimo para abrir' : t;
    const c = /^APY/.test(corto) ? corto : corto.toLowerCase();
    return { i, th, t: corto, baja: gana, frase: `por ${c}, de ${gana ? 'mayor a menor' : 'menor a mayor'}`, alreves: `por ${c}, de ${gana ? 'menor a mayor' : 'mayor a menor'}` };
  }).filter(Boolean);
  if (cols.length < 2) return;

  // que se puede mostrar, segun lo que dice cada fila
  const tipo = f => f.cells[0].querySelector('small')?.textContent || '';
  const abrir = ths.findIndex(th => /abrir$/.test(th.textContent.trim()));
  const tipos = [['Bancos por internet', f => /Banco por internet/.test(tipo(f))], ['Bancos con sucursales', f => /Banco con sucursales/.test(tipo(f))], ['Credit unions', f => /NCUA|Credit union/.test(tipo(f))], ['Empresas de tecnología financiera', f => /tecnología financiera/.test(tipo(f))], ['$0 para abrir', f => abrir > 0 && numero(f, abrir) === 0]]
    .filter(([, ok]) => { const n = filas.filter(ok).length; return n && n < filas.length; });

  const barra = document.createElement('div');
  barra.className = 'orden-tabla';
  const lista = (id, titulo, ops) => `<label for="${id}">${titulo}</label><select id="${id}">${ops.map((o, n) => `<option value="${n}">${o}</option>`).join('')}</select>`;
  barra.innerHTML = `<div>${lista('ot-' + k, 'Ordenar por', cols.map(c => c.t))}</div>` + (tipos.length ? `<div>${lista('mt-' + k, 'Mostrar', ['Ver todo', ...tipos.map(t => t[0])])}</div>` : '') + '<p class="nota" role="status"></p>';
  tabla.before(barra);
  const [orden, mostrar] = barra.querySelectorAll('select'), estado = barra.querySelector('p');

  // la frase "Ordenadas por ..." de arriba sigue al orden que escoge el usuario
  const top = tabla.previousElementSibling.previousElementSibling, linea = top?.classList.contains('tabla-top') ? top.querySelector('span') : null, original = linea?.textContent || '';
  let actual, reves = false;
  // con que orden llega la tabla
  const sigue = (c, r) => filas.every((f, n) => { if (!n) return true; const a = numero(filas[n - 1], c.i), b = numero(f, c.i); return b === null || (a !== null && (c.baja !== r ? a >= b : a <= b)); });
  const dicho = plano(original);
  const inicial = cols.find(c => !c.texto && dicho.includes('por ' + (c.t === 'Ganancias' ? 'lo que ganas' : plano(c.t)) + (/^APY a/.test(c.t) ? '' : ',')) && sigue(c, false)) || cols.find(c => !c.texto && sigue(c, false));

  const marca = () => { cols.forEach(c => { if (c === actual) c.th.setAttribute('aria-sort', c.baja !== reves ? 'descending' : 'ascending'); else c.th.removeAttribute('aria-sort'); }); filas.forEach(f => [...f.cells].forEach((c, i) => c.classList.toggle('activa', i === actual.i))); };
  const ordena = (c, r) => {
    actual = c; reves = r;
    const dir = c.baja !== r ? -1 : 1;
    const nuevas = filas.slice().sort((a, b) => {
      if (c.texto) return dir * nombre(a).localeCompare(nombre(b), 'es');
      const x = numero(a, c.i), y = numero(b, c.i);
      return x === null || y === null ? (x === null) - (y === null) : dir * (x - y);
    });
    cuerpo.append(...nuevas);
    orden.value = cols.indexOf(c);
    marca();
    if (linea) linea.textContent = c === inicial && !r ? original : original.replace(/^(Ordenad[oa]s) por .*?\.(?=\s|$)/, (_, o) => `${o} ${r ? c.alreves : c.frase}.`);
  };
  cols.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button'; b.append(...c.th.childNodes); c.th.append(b);
    b.addEventListener('click', () => ordena(c, actual === c ? !reves : false));
  });
  orden.addEventListener('change', () => ordena(cols[orden.value], false));
  mostrar?.addEventListener('change', () => {
    const t = tipos[mostrar.value - 1];
    filas.forEach(f => { f.hidden = !!t && !t[1](f); });
    estado.textContent = t ? `${filas.filter(f => !f.hidden).length} de ${filas.length}` : '';
  });
  if (inicial) { actual = inicial; orden.value = cols.indexOf(inicial); marca(); } else orden.selectedIndex = -1;
});

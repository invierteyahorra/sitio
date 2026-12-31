// capa general: el menu fijo, el menu del celular y la flecha de volver arriba
{
  const me = document.querySelector('.menu details'), mn = document.querySelector('.menu'), f = document.getElementById('arriba');
  document.addEventListener('click', e => { if (me.open && (e.target.closest('.menu nav a') || !me.contains(e.target))) me.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && me.open) { me.open = false; me.querySelector('summary').focus(); } });
  const v = () => { mn.classList.toggle('fijo', scrollY > 4); f.hidden = scrollY < 700; };
  addEventListener('scroll', v, { passive: true });
  v();
}
// la columna "En esta pagina" (pantallas anchas) marca la seccion que se esta leyendo
{
  const ls = [...document.querySelectorAll('.riel a')], hs = ls.map(l => document.getElementById(l.hash.slice(1)));
  let pide = 0;
  const ve = () => {
    pide = 0;
    if (!ls[0].offsetParent) return;
    let m = -1;
    hs.forEach((h, n) => { if (h && h.getBoundingClientRect().top < 170) m = n; });
    ls.forEach((l, n) => n === m ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
  };
  if (ls.length) { addEventListener('scroll', () => { pide = pide || requestAnimationFrame(ve); }, { passive: true }); addEventListener('resize', ve); ve(); }
}
// las tablas largas se ven de 10 en 10, con un paginador arriba y abajo (flechas y numeros). Todas las filas siguen en la pagina:
// solo se esconden. Una fila que el filtro "Mostrar" saca lleva data-fuera.
const POR = 10;
const paginar = (tabla, barra) => {
  const cuerpo = tabla.tBodies[0], navs = [], n = [...document.querySelectorAll('table.comparar')].indexOf(tabla);
  let pag = 0;
  const pinta = ir => {
    const todas = [...cuerpo.rows], ver = todas.filter(f => !f.dataset.fuera), total = Math.max(1, Math.ceil(ver.length / POR));
    pag = Math.min(Math.max(ir ?? pag, 0), total - 1);
    const desde = navs.length ? pag * POR : 0, hasta = navs.length ? desde + POR : ver.length;
    todas.forEach(f => { f.hidden = true; });
    ver.slice(desde, hasta).forEach(f => { f.hidden = false; });
    const flecha = (a, d, n, off) => `<button type="button" data-p="${n}" aria-label="Página ${a}"${off ? ' disabled' : ''}><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg></button>`;
    tabla.classList.toggle('con-pie', navs.length > 0 && total > 1);
    navs.forEach(v => {
      v.hidden = total < 2;
      v.innerHTML = `<span>${desde + 1} a ${Math.min(hasta, ver.length)} de ${ver.length}</span>` + flecha('anterior', 'M12 5l-5 5 5 5', pag - 1, !pag)
        + Array.from({ length: total }, (_, n) => `<button type="button" class="n" data-p="${n}"${n === pag ? ' aria-current="page"' : ''} aria-label="Página ${n + 1}">${n + 1}</button>`).join('') + flecha('siguiente', 'M8 5l5 5-5 5', pag + 1, pag === total - 1);
    });
  };
  if (cuerpo && cuerpo.rows.length > POR) {
    for (const abajo of [false, true]) {
      const v = document.createElement('nav');
      v.className = 'paginas'; v.setAttribute('aria-label', `Páginas de la tabla ${navs.length ? '(abajo)' : '(arriba)'}${n ? ' ' + (n + 1) : ''}`);
      if (abajo) tabla.after(v); else if (barra) barra.append(v); else tabla.before(v);
      v.addEventListener('click', e => {
        const b = e.target.closest('button[data-p]');
        if (!b || b.disabled) return;
        pinta(+b.dataset.p);
        if (abajo) { scrollTo({ top: (barra || tabla).getBoundingClientRect().top + scrollY - 96 }); navs[1].querySelector('[aria-current]')?.focus({ preventScroll: true }); }
        else navs[0].querySelector('[aria-current]')?.focus({ preventScroll: true });
      });
      navs.push(v);
    }
  }
  pinta(0);
  return pinta;
};
// las tablas para comparar: el usuario escoge el orden y que ve. Sale sola en toda tabla "comparar" con 4 filas o mas.
// No cambia ningun dato: solo mueve o esconde filas. Al recargar vuelve el orden del autor.
document.querySelectorAll('table.comparar.datos').forEach(t => { if (t.tBodies[0]) paginar(t); });
document.querySelectorAll('table.comparar:not(.datos)').forEach((tabla, k) => {
  const cuerpo = tabla.tBodies[0], filas = cuerpo ? [...cuerpo.rows] : [], ths = tabla.tHead ? [...tabla.tHead.rows[0].cells] : [];
  if (filas.length < 4 || ths.length < 3) { if (cuerpo) paginar(tabla); return; }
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
  if (cols.length < 2) { paginar(tabla); return; }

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
  let actual, reves = false, pagina;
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
    pagina?.(0);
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
    filas.forEach(f => { if (t && !t[1](f)) f.dataset.fuera = '1'; else delete f.dataset.fuera; });
    pagina(0);
    estado.textContent = t ? `${filas.filter(f => !f.dataset.fuera).length} de ${filas.length}` : '';
  });
  pagina = paginar(tabla, barra);
  if (inicial) { actual = inicial; orden.value = cols.indexOf(inicial); marca(); } else orden.selectedIndex = -1;
});
// las graficas del resultado de una calculadora. El lugar (.g-tabs y .graf) lo deja hecho general/armar.mjs; aqui se dibujan con los datos
// que la calculadora ya tiene, y se vuelven a dibujar cuando la persona cambia algo. Las pestanas se mueven con las flechas.
{
  const usd = n => '$' + Math.round(n).toLocaleString('en-US'), gana = (m, a, meses) => m * (Math.pow(1 + a / 100, meses / 12) - 1), num = v => +String(v).replace(/[^\d.]/g, '') || 0;
  // una fila: [nombre, dato chico, valor, es la tuya, lo que se lee]. Sin valor (null) va en palabras y sin barra.
  const filas = l => { const tope = Math.max(...l.map(f => f[2] || 0), 1); return '<div class="g1">' + l.map(f => f[2] == null ? `<div class="fila txt${f[3] ? ' tu' : ''}"><span>${f[0]}</span><b>${f[4]}</b></div>` : `<div class="fila${f[3] ? ' tu' : ''}"><span>${f[0]}${f[1] ? ` <small>${f[1]}</small>` : ''}</span><b>${f[4] || usd(f[2])}</b><i style="width:${Math.max(f[2] / tope * 100, 1.5)}%"></i></div>`).join('') + '</div>'; };
  const columnas = (l, que = 'ganas') => { const tope = Math.max(...l.map(p => p[2]), 1); return '<div class="g2">' + l.map(p => `<button type="button" class="col${p[3] ? ' tu' : ''}" data-m="${p[1]}" aria-pressed="${!!p[3]}" aria-label="${p[0]}: ${que} ${usd(p[2])}"><b>${usd(p[2])}</b><i style="--alto:${Math.max(p[2] / tope, .02)}"></i><span>${p[0]}</span></button>`).join('') + '</div>'; };
  const torta = (m, v) => { const parte = m + v ? v / (m + v) : 0, r = 54, c = 2 * Math.PI * r, hueco = 3, arco = Math.max(parte * c - hueco, 1.5);
    return `<div class="g3"><svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="${r}" fill="none" stroke="#006580" stroke-width="22" stroke-dasharray="${c - arco - 2 * hueco} ${arco + 2 * hueco}" stroke-dashoffset="${-(arco + hueco)}" transform="rotate(-90 70 70)"/><circle cx="70" cy="70" r="${r}" fill="none" stroke="#6CD3DC" stroke-width="22" stroke-dasharray="${arco} ${c - arco}" transform="rotate(-90 70 70)"/></svg><dl><div><dt><i class="p"></i>Tu dinero</dt><dd>${usd(m)}</dd></div><div><dt><i class="t"></i>Interés</dt><dd>${usd(v)}</dd></div><div class="tot"><dt>Al final tienes</dt><dd>${usd(m + v)}</dd></div></dl></div>`; };
  // cada grafica: de donde lee y que dibuja. "plazo" es la lista que cambia al tocar una columna de "Con el tiempo".
  const hechas = {
    'graf-ahorrar': () => { const mon = document.getElementById('mon'), pl = document.getElementById('pl'), apy = document.getElementById('apy');
      return mon && pl && apy && { campos: [mon, pl, apy], plazo: pl, pinta: () => {
        const m = num(mon.value), meses = +pl.value, a = +apy.value, ops = [...apy.options], alto = Math.max(...ops.map(o => +o.value)), pais = ops.find(o => /promedio/.test(o.textContent));
        return filas([['Con este APY', a.toFixed(2) + '%', gana(m, a, meses), true], ['Con el APY más alto de nuestra tabla', alto.toFixed(2) + '%', gana(m, alto, meses)], ...(pais ? [['Con el promedio del país', (+pais.value).toFixed(2) + '%', gana(m, +pais.value, meses)]] : [])])
          + columnas([...pl.options].map(o => [o.textContent, +o.value, gana(m, a, +o.value), +o.value === meses])) + torta(m, gana(m, a, meses)); } }; },
    // CD: cada plazo de la lista con su APY; se compara con la cuenta de ahorro mas alta de la tabla y con el promedio del pais (los trae la lista de APY de la calculadora de ahorro)
    'graf-cd': () => { const mon = document.getElementById('cdm'), pl = document.getElementById('cdp'), apy = document.getElementById('apy');
      return mon && pl && { campos: [mon, pl], plazo: pl, pinta: () => {
        const m = num(mon.value), o = pl.selectedOptions[0], meses = +pl.value, a = +o.dataset.apy, ops = apy ? [...apy.options] : [], alto = Math.max(...ops.map(x => +x.value)), pais = ops.find(x => /promedio/.test(x.textContent));
        return filas([['Con este CD', a.toFixed(2) + '%', gana(m, a, meses), true], ...(ops.length ? [['En la cuenta de ahorro más alta de nuestra tabla', alto.toFixed(2) + '%', gana(m, alto, meses)]] : []), ...(pais ? [['Con el promedio del país', (+pais.value).toFixed(2) + '%', gana(m, +pais.value, meses)]] : [])])
          + columnas([...pl.options].map(x => [x.textContent, +x.value, gana(m, +x.dataset.apy, +x.value), x === o])) + torta(m, gana(m, a, meses)); } }; },
    // cuenta de cheques: lo que pagas en mensualidades en 1, 3 y 5 anos
    'graf-cheques': () => { const mon = document.getElementById('chm'), t = document.getElementById('cht');
      return mon && t && { campos: [mon, t], plazo: t, pinta: () => { const m = num(mon.value) * 12; return columnas([...t.options].map(x => [x.textContent, +x.value, m * +x.value, x.value === t.value]), 'pagas'); } }; },
    // codigos amigos: quien abre y quien invita. Si los dos datos son cifras van con barra; si alguno es texto, en palabras y la respuesta grande baja de tamano
    'graf-amigos': () => { const s = document.getElementById('ca-banco'), inv = document.getElementById('ca-inv'), nue = document.getElementById('ca-nue'), cod = document.getElementById('ca-cod');
      const cifra = x => { const k = /^\$([\d,]+)/.exec(x); return k ? +k[1].replace(/,/g, '') : null; };
      return s && inv && nue && cod && { campos: [], mira: [inv, nue, cod], pinta: () => { cod.classList.toggle('txt', cifra(cod.textContent) == null);
        if (!s.value) return ''; const a = cifra(nue.textContent), b = cifra(inv.textContent), dos = a != null && b != null;
        return filas([['Quien abre gana', '', dos ? a : null, true, nue.textContent], ['Quien invita gana', '', dos ? b : null, false, inv.textContent]]); } }; },
  };
  document.querySelectorAll('.graf[id]').forEach(g => {
    const c = hechas[g.id]?.();
    if (!c) return;
    const tabs = [...(g.closest('.res')?.querySelectorAll('.g-tabs button') || [])];
    tabs[0]?.parentNode.setAttribute('role', 'tablist');
    const elige = n => { g.dataset.v = 'g' + (n + 1); tabs.forEach((b, k) => { b.setAttribute('aria-selected', k === n); b.tabIndex = k === n ? 0 : -1; }); if (tabs[n]) g.setAttribute('aria-labelledby', tabs[n].id); };
    tabs.forEach((b, n) => { b.addEventListener('click', () => elige(n));
      b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = (n + d + tabs.length) % tabs.length; elige(k); tabs[k].focus(); }); });
    g.addEventListener('click', e => { const b = e.target.closest('.g2 button'); if (!b || !c.plazo) return; c.plazo.value = b.dataset.m; c.plazo.dispatchEvent(new Event('input', { bubbles: true })); c.plazo.dispatchEvent(new Event('change', { bubbles: true })); g.querySelector('.g2 .tu')?.focus({ preventScroll: true }); });
    let antes;
    const pinta = () => { const h = c.pinta(); if (h !== antes) g.innerHTML = antes = h; };
    c.campos.forEach(e => { e.addEventListener('input', pinta); e.addEventListener('change', pinta); });
    if (c.mira) { const ojo = new MutationObserver(pinta); c.mira.forEach(e => ojo.observe(e, { childList: true, characterData: true, subtree: true })); }
    if (tabs.length) elige(0);
    pinta();
  });
}
// los avisos de un dato (zona, fecha, "No lo dice") se cierran al tocar afuera o con Escape
document.addEventListener('click', e => document.querySelectorAll('details.dato[open]').forEach(d => d.contains(e.target) || (d.open = false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('details.dato[open]').forEach(d => { d.open = false; }); });
// medicion: le avisa a Google Tag Manager cuando alguien sale a la pagina de un banco por el boton, usa una calculadora
// u ordena o filtra una tabla. No manda nada que la persona escriba: solo que lo hizo, en que pagina y con que banco.
{
  const dl = window.dataLayer = window.dataLayer || [], seccion = location.pathname.split('/')[1] || 'inicio', hechas = new Set();
  const una = (clave, dato) => { if (!hechas.has(clave)) { hechas.add(clave); dl.push(dato); } };
  document.addEventListener('click', e => {
    const a = e.target.closest('a.boton[href^="http"]');
    if (!a || a.host === location.host) return;
    dl.push({ event: 'ir_al_banco', banco: a.textContent.trim().replace(/^Ir a la página de /, '').slice(0, 60), banco_dominio: a.hostname.replace(/^www\./, ''), seccion, pagado: /\bsponsored\b/.test(a.rel) ? 'si' : 'no' });
  });
  const usa = e => {
    const c = e.target.closest('.calc'), t = e.target.closest('.orden-tabla');
    if (c) { const n = (c.querySelector('h2,h3')?.textContent || 'calculadora').trim().slice(0, 60); una('c' + n, { event: 'usa_calculadora', calculadora: n, seccion }); }
    else if (t && e.type === 'change') una(e.target.id, { event: 'usa_tabla', accion: e.target.id.startsWith('ot-') ? 'ordenar' : 'filtrar', seccion });
  };
  document.addEventListener('input', usa);
  document.addEventListener('change', usa);
}
// aviso de cookies, solo para quien nos visita desde Europa (se sabe por la zona horaria del navegador). Aceptar prende las cookies
// de medicion de Google; rechazar las deja apagadas. La eleccion se guarda en el navegador y se puede cambiar en /privacidad.
{
  const zona = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })();
  const europa = /^Europe\//.test(zona) || ['Atlantic/Canary', 'Atlantic/Madeira', 'Atlantic/Azores', 'Atlantic/Reykjavik', 'Atlantic/Faroe', 'Arctic/Longyearbyen', 'Asia/Nicosia', 'Asia/Famagusta', 'Africa/Ceuta'].includes(zona);
  const lee = () => { try { return localStorage.getItem('cookies'); } catch (e) { return null; } };
  const todo = v => ({ ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
  const elige = si => {
    try { localStorage.setItem('cookies', si ? 'si' : 'no'); } catch (e) {}
    window.dataLayer = window.dataLayer || [];
    (function () { dataLayer.push(arguments); })('consent', 'update', todo(si ? 'granted' : 'denied'));
    document.querySelector('.cookies')?.remove();
  };
  const muestra = () => {
    if (document.querySelector('.cookies')) return;
    const a = document.createElement('div');
    a.className = 'cookies'; a.setAttribute('role', 'region'); a.setAttribute('aria-label', 'Cookies');
    a.innerHTML = '<p>Usamos cookies de Google para contar las visitas. Tú decides si las aceptas. <a href="/privacidad">Privacidad</a></p><div><button type="button" class="boton" data-c="no">Rechazar</button><button type="button" class="boton" data-c="si">Aceptar</button></div>';
    a.addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) elige(b.dataset.c === 'si'); });
    document.body.append(a);
  };
  if (europa && !lee()) muestra();
  document.addEventListener('click', e => { if (e.target.closest('[data-cookies]')) { e.preventDefault(); muestra(); } });
}
// marca de equipo: quien abre el sitio con ?equipo=si deja su navegador marcado como interno y Analytics no cuenta sus visitas
// (la marca se pone en la cabeza de la pagina, en armar.mjs). Con ?equipo=no se quita. Aqui solo se le confirma a la persona.
{
  const q = location.search.match(/[?&]equipo=(si|no)\b/);
  if (q) {
    const a = document.createElement('div');
    a.className = 'cookies'; a.setAttribute('role', 'status');
    a.innerHTML = '<p>' + (q[1] === 'si' ? 'Listo: las visitas desde este navegador ya no se cuentan.' : 'Listo: las visitas desde este navegador se vuelven a contar.') + '</p><div><button type="button" class="boton">Entendido</button></div>';
    a.querySelector('button').addEventListener('click', () => a.remove());
    document.querySelector('.cookies')?.remove();
    document.body.append(a);
  }
}

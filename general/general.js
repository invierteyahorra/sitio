// capa general: el menu fijo, el menu del celular y la flecha de volver arriba
{
  const me = document.querySelector('.menu details'), mn = document.querySelector('.menu'), f = document.getElementById('arriba');
  document.addEventListener('click', e => { if (me.open && (e.target.closest('.menu nav a') || !me.contains(e.target))) me.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && me.open) { me.open = false; me.querySelector('summary').focus(); } });
  const v = () => { mn.classList.toggle('fijo', scrollY > 4); f.hidden = scrollY < 700; };
  addEventListener('scroll', v, { passive: true });
  v();
}

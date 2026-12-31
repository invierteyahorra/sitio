# Invierte y Ahorra · reglas del sitio

Claude: lee este archivo completo antes de cambiar algo. Aplica para Leo y para Alfredo.

**La idea:** Leo y Alfredo pueden pedir y crear lo que quieran: contenido, distribución, páginas, secciones y piezas nuevas. Todo se construye sobre el manual de marca. Cuando pidan algo, hazlo con el manual; si lo que piden se sale de él, dilo, propón cómo lograrlo con la marca y deja que la persona decida.

**Estado de la marca:** versión 2.2, en revisión. Falta el visto bueno de Alfredo. Mientras tanto, es la que se usa.

## Qué es
Un sitio en español para comparar mortgages, inversiones y ahorro en Estados Unidos: www.invierteyahorra.com. La marca es una guía: confianza y claridad.

## Antes de diseñar o escribir
1. Lee `marca/manual.md`: logo, color, letra, números, voz, piezas y celular.
2. Lee `marca/glosario.md`: las palabras que usamos.
3. Mira `index.html`: es el modelo de cómo se arma una página.
4. Si necesitas ver las piezas, abre `marca/manual.html` y `marca/piezas.html`.

## Reglas que no se saltan
- **Colores y letras:** salen de las variables de `estilos/piezas.css`. No inventes colores ni letras nuevas. Si falta una pieza o una distribución, créala con lo que ya está en el manual.
- **Botones:** petróleo sobre claro, durazno sobre noche petróleo. Un solo botón durazno por pantalla.
- **Logo:** siempre desde los archivos de `marca/logo/`. Nunca escrito con una fuente. La forma corta nunca es "IA".
- **Números:** en Archivo (sans), con tres decimales en las tasas de mortgage, el signo pegado y los pagos sin centavos. En mortgages se ordena por APR.
- **Cada dato real lleva su fuente, su fecha y el ejemplo sobre el que se calculó.** Si no tienes la fuente, no lo publiques. Nunca inventes una tasa.
- **Quién nos paga:** la etiqueta "Nos paga" va al lado del nombre. El pago no cambia el orden de la tabla.
- **Voz:** de tú, español de Estados Unidos, con los términos en inglés que la gente ve en sus papeles. La primera vez que sale un término en inglés, explícalo.
- **El contenido habla de Estados Unidos.** No menciones España ni uses palabras de allá.
- **Sin consejos personales:** explicamos y comparamos. La persona decide. Nada de "garantizado", "sin riesgo" o "el mejor" sin una prueba al lado.
- **Sin guiones largos.** Puntos, comas y dos puntos.
- **Celular primero:** revisa cada página en 375 px de ancho. Nada se sale de la pantalla.

## Cómo crear una página nueva
1. **Dónde va:** un archivo `.html` en la carpeta de su producto (`cuentas-de-ahorro/`, `certificados-de-deposito/`, `cuentas-de-cheques/`) o en `guias/`. El `index.html` de cada carpeta es su comparativa principal. Nombre corto, en minúsculas, sin tildes y con guiones: `guias/rate-y-apr.html` queda en `/guias/rate-y-apr`. Alfredo decide la estructura y las direcciones, por el SEO. Una página publicada no cambia de dirección sin una redirección en `vercel.json`.
2. **Qué se copia de `index.html`, sin cambiarlo:** los enlaces de letras, íconos y estilos del `<head>`, y nada más: el logo, el menú, el pie y la flecha de volver arriba se ponen solos (ver "La capa general"). No se copia ningún script: la calculadora de los artículos y el menú se ponen solos desde `general/calculadora.js`.
3. **Qué se escribe para cada página:** `<title>`, descripción, `og:title`, `og:description` y `og:url`. Un solo `<h1>`.
4. **El orden de una guía:** la respuesta en la primera frase, el dato con su fecha y su ejemplo, la explicación, la tabla o la calculadora si ayuda, el autor (`.autor`), las fuentes y la nota de que es información, no asesoría personal.
5. **El orden de un comparativo:** el título, con qué dato se ordena y la fecha, el aviso de quién nos paga arriba de la tabla (`.aviso`), la tabla (`.comparar`), cómo leerla y las fuentes.
6. **Las piezas:** se usan las de `marca/piezas.html` y las del home, con su misma clase. El texto corrido va en líneas de hasta 70 letras. Todavía no hay una plantilla aprobada de guía ni de comparativo: quien haga la primera página de cada tipo arma su distribución sobre el manual y queda como modelo.
7. **Al publicarla, enlázala:** agrégala a la comparativa de su producto o a `guias/index.html`. El mapa para Google (`sitemap.xml`) se arma solo.
8. **Si cambia una tasa,** se cambia en el archivo del banco (ver "Un archivo por banco") y todas las tablas se ponen al día solas. Lo que está escrito a mano (el título, la descripción, la ficha y el texto) se cambia en la página.

## La capa general
El menú (fijo arriba al bajar), el logo con su enlace al inicio, el pie, la flecha de volver arriba y el estilo de la estrella de lo provisional viven en `general/`. Al publicar, Vercel corre `general/armar.mjs` y los pone en todas las páginas, también en las nuevas.
- **Para cambiar el menú, el pie o la flecha,** edita `general/arriba.html`, `general/abajo.html` o `general/general.css`. Cambia en todo el sitio a la vez.
- **Lo que una página traiga en esos lugares se reemplaza.** No los edites dentro de una página: no va a salir.
- **El modo de prueba se quita solo:** la franja y la etiqueta `noindex,nofollow` no salen al aire. Si una página publicada no debe salir en Google, ponle `<meta name="robots" content="noindex">`, sin `nofollow`.
- **Para ver el sitio completo en tu computador:** `node general/armar.mjs` y abre la carpeta `publico/` con un servidor local. `publico/` no se sube.
- La capa general es parte del diseño: la lleva Leo.

## Quién lleva qué
Cada uno publica sin autorización del otro. Lo que importa es nunca dañar lo que el otro hace.

| | Alfredo | Leo |
|---|---|---|
| Lleva | El contenido y el SEO: textos, datos, tasas, fuentes, títulos, descripciones y direcciones | El diseño: `general/`, `estilos/`, `marca/`, el home y cómo se ve cada página |
| No toca | El diseño | El contenido de Alfredo |

- **Claude, si trabajas con Leo:** no cambies textos, datos, títulos, descripciones ni direcciones de las páginas de Alfredo. Si ves un error, avísale a Leo para que se lo cuente. Antes de publicar, comprueba que el texto de esas páginas sale idéntico.
- **Claude, si trabajas con Alfredo:** no cambies `general/`, `estilos/` ni `marca/`. Usa las piezas que ya existen. Si necesitas una nueva, pídesela a Leo.
- **Todo lo que se sube queda con el diseño del sitio.** En las carpetas de contenido, al publicar se ponen solas las hojas de estilo, y se quitan los `<style>`, las hojas de otros sitios y los colores o letras escritos dentro de la página.
- **Antes de unir, trae lo último de `main`** y mira los pull requests abiertos del otro. Si los dos cambiaron el mismo archivo, se conservan el contenido de Alfredo y el diseño de Leo.

## Antes de publicar una página
Claude: haz esta lista completa antes de abrir el pull request, y dile a la persona qué encontraste.
1. **Trae lo último de `main`.** Arma el sitio y pásale el barrido: `node general/armar.mjs && node general/revisar.mjs --consejos`. Tiene que salir con 0 fallas. Los consejos de la página que tocaste se leen y se resuelven, o se explica por qué no.
2. **Título (`<title>`):** lo que la gente busca va primero, y lo importante cabe en 65 letras, porque Google corta el resto. No repitas el nombre del banco: "Chase Savings", no "Chase Chase Savings".
3. **Descripción:** entre 70 y 170 letras, con el dato principal y su número. Distinta en cada página.
4. **La respuesta va en la primera frase.** Después, el dato con su fecha, el ejemplo y la explicación.
5. **Si cambia una tasa,** cámbiala en `datos/bancos/<banco>.json`: las tablas de todas las páginas salen de ahí. Después cambia lo que la repite a mano en la página de esa cuenta: el título, la descripción, la ficha y el texto. El barrido falla si la ficha o el título dicen otro valor que el archivo.
6. **Fecha:** si cambió un dato, "Actualizado el" lleva la fecha de hoy. Si solo corregiste una coma, no la cambies: Google pide que esa fecha sea la del último cambio importante.
7. **Fuentes:** cada número con su enlace a la página del banco o de la agencia, en `<ul class="fuentes">`.
8. **Enlaces:** a otras páginas del sitio, con la dirección corta y sin barra al final (`/cuentas-de-ahorro/ally`). La página nueva se enlaza desde su comparativa y desde una guía que venga al caso.
9. **Títulos de sección en orden:** un `<h1>`, después `<h2>` y dentro `<h3>`. Sin saltos.
10. **Imágenes:** cada una con su `alt`, `width` y `height`, como dice "Imágenes y texto alternativo". La portada no se pone a mano ni se le escribe alt: sale sola.

Al abrir el pull request, GitHub deja un comentario con lo que falta en las páginas que cambiaste. Las fallas se arreglan antes de unir.

## Lo técnico que se pone solo
Nadie lo escribe ni lo copia: lo arma `general/armar.mjs` cada vez que se publica.
- **Datos para Google:** artículo con autor, fechas y tres imágenes; la ruta de navegación (miga); en el inicio, el nombre del sitio y quién es. Las preguntas frecuentes no llevan datos especiales: Google dejó de mostrarlas como resultado en mayo de 2026.
- **`sitemap.xml`:** todas las páginas que salen en Google, con la fecha de "Actualizado el".
- **Velocidad:** los estilos salen en un solo archivo con huella (`general/estilos-….css`), que el navegador guarda un año; si algo cambia, cambia el nombre. Las letras cargan sin frenar la página, con una letra de espera de las mismas medidas. La portada que se ve en la página es una versión liviana (`-vista.webp`). Al pasar por un enlace, el navegador prepara la página y abre al instante.
- **Los números del inicio:** "Compara 30 cuentas de ahorro, 21 CDs..." y "Ver las 30 cuentas" se cuentan de las tablas.
- **Seguridad y direcciones:** `vercel.json`. Una dirección con barra al final, con `.html` o en `invierteyahorra.vercel.app` va a la oficial.
- **Enlaces a bancos y fuentes:** `general/enlaces.mjs` los revisa cada día y avisa si una página ya no existe.

## Portadas y fechas, para Google
Cada artículo lleva su portada (con una ilustración según la sección, la sección y el título), su fecha de publicación y la de actualización, a la vista y en los datos que lee Google. Todo lo pone la capa general al publicar.
- **Se hace solo.** Al abrir un pull request, GitHub hace la portada de cada página nueva o con título cambiado, anota su fecha de publicación y lo guarda en la misma rama (un cambio llamado "Portadas y fechas de las páginas nuevas"). No hay que correr nada. Si sigues trabajando en esa rama, baja primero ese cambio (`git pull`).
- Espera a que ese paso termine (un minuto) antes de unir el pull request. Si se une antes, la página sale con la imagen general hasta el siguiente cambio.
- A mano, si hace falta: `node general/portadas.mjs` (necesita Google Chrome).
- **Tres formas de cada portada, siempre.** Google pide la imagen en 16:9, 4:3 y 1:1; si solo recibe la horizontal, la recorta a un cuadro y corta el título. Por eso cada portada sale en tres archivos: `portadas/<ruta>.png` (1200 x 675), `<ruta>-4x3.png` (1200 x 900) y `<ruta>-1x1.png` (1200 x 1200). Hay una cuarta, liviana, que es la que se ve en la página: `<ruta>-vista.webp`. Las tres primeras van en los datos que lee Google; la horizontal es la que se usa al compartir el enlace.
- **La portada se ve en el artículo.** La capa general la pone al lado del título en pantallas anchas y debajo de la bajada en celular, sin tocar el texto del autor. En la portada de una sección (la tabla para comparar) el celular no la muestra ni la descarga, para que la tabla quede arriba. No pongas la imagen a mano en la página.
- **El barrido lo vigila.** Si a un artículo le falta una de las tres formas o la portada a la vista, el barrido lo marca como falla.
- **Fecha de actualización:** es la que el autor escribe en "Actualizado el 23 de diciembre de 2026", en el bloque `.autor`. Al cambiar un dato, cambia esa fecha.
- **Fecha de publicación:** el primer día que la página estuvo en GitHub, anotada en `general/fechas.json`. Para fijar otra, pon `<meta name="publicado" content="2026-12-28">` en la página.
- La portada no lleva tasas ni fechas, para que no se quede vieja.
- Google pide que la imagen no sea genérica ni tenga mucho texto: por eso manda la ilustración y el título va pequeño. Hay una ilustración por sección (ahorro, CDs, cheques, guías), en fondo oscuro o claro. Las ilustraciones viven en `general/portadas.mjs`; una sección nueva necesita la suya.

## Quién escribe, quién nos paga y la medición
Se pone solo al armar. No hay que escribir nada de esto en cada página.
- **Página de autor:** cada autor tiene la suya en `autores/` y una entrada en `general/autores.json` (dirección, cargo, descripción, perfiles públicos y foto). Con eso, la firma y la caja "Escrito por" enlazan a su página, Google lee quién es (`ProfilePage`) y la página lista sola todo lo que ha escrito. Para un autor nuevo: copia `autores/alfredo-barandiaran.html`, cambia sus textos y agrega su entrada.
- **La foto del autor:** guárdala cuadrada, de 480 x 480 o más, en la dirección que dice `foto` en `general/autores.json` (hoy `autores/alfredo-barandiaran.jpg`). Mientras no exista, salen sus iniciales.
- **Enlaces a quien nos paga:** en la fila de una tabla que lleva la etiqueta "Nos paga", y en el botón de salida de una página cuya cabecera la lleva, el enlace sale con `rel="sponsored"`, como pide Google. El barrido falla si falta.
- **Medición:** `general/general.js` le avisa a Google Tag Manager de tres cosas: `ir_al_banco` (clic en el botón de salida, con el nombre del banco), `usa_calculadora` y `usa_tabla`. No manda nada que la persona escriba.
- **Aviso de cookies para Europa:** a quien nos visita desde Europa le sale un aviso con Aceptar y Rechazar (`general/general.js`), y hasta que acepte las cookies de medición de Google quedan apagadas (Consent Mode, en `general/armar.mjs`). En el resto del mundo no sale. La elección se cambia en `/privacidad`.
- **Marca de equipo:** quien trabaja en el sitio abre una vez `/?equipo=si` en cada navegador que usa y sus visitas dejan de contarse en Analytics (`traffic_type: internal`, en `general/armar.mjs`). Con `/?equipo=no` se quita.
- **Fechas en el mapa del sitio:** el inicio, `/guias` y las páginas de autor llevan la fecha de la página más reciente de las que muestran. Una página que no es artículo lleva la suya si dice "Actualizado el".

## Las tablas para comparar
Toda tabla `<table class="comparar">` con 4 filas o más recibe sola, desde la capa general, "Ordenar por" y "Mostrar", y el nombre de cada fila lleva al mismo análisis que el botón "Ver". No hay que escribir nada.
- Se ordena por nombre y por las columnas que empiezan por APY, Ganas, Mensualidad, Para abrir o Mínimo para abrir. Usa esos nombres en las tablas nuevas.
- El orden en que escribes las filas es el que se ve al llegar. Lo que no tiene número ("No lo dice") va al final.
- "Mostrar" sale de lo que dice cada fila debajo del nombre: Banco por internet, Banco con sucursales, Credit union, NCUA.
- Una tabla que no es para comparar bancos lleva `class="comparar datos"` y se queda como está.
- **La frase de arriba** (`<div class="tabla-top"><span>Ordenadas por APY, de mayor a menor. Revisada el ...</span>`) dice con qué dato se ordena y la fecha. Cuando la persona reordena la tabla, la frase cambia sola. El barrido falla si las filas no cumplen el orden que dice la frase.

### Un archivo por banco
Cada dato de un banco se escribe una sola vez, en `datos/bancos/<banco>.json`. Las tablas para comparar se arman desde ahí al publicar, así que una tasa nunca queda distinta entre dos páginas.
- **En la página, una fila es una línea corta:** `<tr data-cuenta="/cuentas-de-ahorro/ally"></tr>`. La cabecera (`<thead>`) y el orden de las filas se escriben en la página, como siempre: tú decides qué columnas van y en qué orden salen los bancos.
- **En el archivo del banco:** el nombre del banco, `¿Acepta ITIN?` (vale para todas sus cuentas) y, por cada cuenta, su dirección, `nombre`, `detalle` (lo que va debajo del nombre) y un dato por columna, con el mismo nombre que la columna: `"APY": "3.35%"`.
- **Un dato con aviso:** `{"dice": "No lo dice", "aviso": "El banco no lo publica."}`. **Una nota en vez del dato:** `{"nota": "Sin plazo de 5 años"}`.
- **CDs:** "Ganas con $10,000" se guarda por plazo (`"Ganas con $10,000": {"APY a 12 meses": "$460"}`) y cada tabla toma el de su primera columna.
- **"El más alto"** se pone solo en la fila con el número más alto de la tabla. "Esta página" y el botón "Ver" también.
- **Cambiar una tasa:** se cambia en el archivo del banco y nada más. **Banco o cuenta nueva:** se agrega al archivo (o se crea el archivo) y se pone su fila corta en las tablas donde va.
- **Código amigo:** los datos del programa de referidos de cada banco van en su archivo, en `"codigo amigo"`.
- Una fila escrita completa a mano sigue funcionando (así está la tabla de promociones). Si una fila corta nombra una cuenta o una columna que no está en el archivo, el sitio no se arma y el error dice cuál.
- Para medir: `node general/datos.mjs --medir` cuenta las tablas, las filas y los datos con más de un valor.

## Ancho de la página y columna "En esta página"
La página se abre hasta 1280 px y ahí se queda: no crece sin límite. El texto corrido no se ensancha (unas 70 letras por línea), porque más ancho cuesta leerlo.
- **Desde 1280 px de pantalla**, en los artículos el texto lleva a la derecha una columna fija, "En esta página", con las secciones (los `<h2>` de primer nivel). Marca la sección que se está leyendo. En pantallas más angostas y en celular no aparece.
- Lo ancho sigue de lado a lado: la cabecera, los puntos clave, el índice y la primera tabla `comparar`. La columna empieza debajo.
- La arma `general/armar.mjs` sola. No hay que escribir nada en la página: basta con que las secciones sean `<h2>`. Si un `<h2>` no trae `id`, se le pone uno.
- El barrido revisa que cada artículo la lleve y que sus enlaces lleguen a su sección.

## La plantilla de los artículos
Desde el 2026-12-30 todo artículo sale con la misma plantilla, sin que el autor escriba nada distinto. La arma `general/armar.mjs` (funciones `secciones`, `marcas` y `graficas`) y los estilos están en `general/general.css`. No cambia ningún texto: envuelve y pone clases.
- **El criterio:** lo que se consulta va en caja; lo que se lee va sobre el fondo. Ficha de condiciones, a favor y en contra, calculadora, preguntas y opinión van en una hoja (esquinas de 20 px) sobre una franja arena suave. La tabla para comparar es su propia caja, sobre la misma franja. El texto corrido va directo sobre el papel, a ancho de lectura. La opinión es la única caja oscura. El cierre (listas plegadas, fuentes) va sobre el fondo, sin caja.
- **Cada `<h2>` con lo que le sigue es una sección, numerada** (01, 02...). La clase de sección sale de lo que trae adentro: `table.ficha-t` (ficha), `table.comparar` (tabla), `.faq` (preguntas), una `.calc` sola o con un párrafo (calculadora), listas plegadas, `.filas` o `.fuentes` (cierre), un título que empieza por "Opinión" (opinión). Lo demás es texto. Una sección de texto con una `.clave` adentro también va en caja.
- **Nunca una caja dentro de otra:** adentro de una hoja las piezas pierden el borde y se separan con rayas finas. Sin sombras. Sin verde ni rojo. Ningún botón durazno nuevo.
- **Dos subtítulos o más** (`<h3>`) en una sección van lado a lado en computador, cada uno con lo que le sigue.
- **Se marcan solos:** "Lo más importante" (la primera `.clave`, en tinte suave), el párrafo que empieza por "Valoración:" (raya turquesa y la palabra en seminegrita), las parejas a favor y en contra (marca en vez de punto: el primer título dice "favor" o "convenir" y el segundo "contra" o "no es para ti") y, en la tabla para comparar, la fila del banco de la página (la que no lleva botón "Ver").
- **A favor y en contra:** dos columnas sin raya vertical, a 48 px. El título de cada columna va pequeño y en mayúsculas (13 px, gris; tinte en la caja oscura). Cada punto es una fila con raya fina solo entre los puntos, nunca sobre el primero. En celular, una columna debajo de la otra.
- **Condiciones:** una sola columna a lo ancho, el nombre a la izquierda (34%) y el dato a la derecha.
- **Calculadora:** en computador (desde 1000 px) va en dos lados: las preguntas a la izquierda y la respuesta a la derecha, en un panel tinte suave. La cifra grande siempre a la vista y debajo la gráfica.
- **Gráficas:** lo tuyo en petróleo, lo demás en turquesa, puntas redondas, cada valor con su número escrito en tinta de texto. Si hay más de una gráfica, van en pestañas (`role="tablist"`, se mueven con las flechas): pestaña tipo Chrome de 28 px por fuera del panel en computador; en celular (y en el inicio), las palabras con raya turquesa en su propia fila, encima de la etiqueta de la cifra. La pestaña nunca le quita alto a la gráfica. Ahorro y CD llevan tres: Comparar, Con el tiempo y Total. Cuenta de cheques lleva una sola (Con el tiempo) y la línea de la cuenta sin mensualidad. Códigos amigos lleva una sola: quien abre y quien invita, con barra si los dos datos son cifras y en palabras si alguno es texto (la respuesta grande baja a 30 px). Con una o dos preguntas, los campos van juntos arriba. Las dibuja `general/general.js` con los datos que la calculadora ya trae (las listas de APY y de plazo); una gráfica nueva se suma en `hechas` (en `general/general.js`) y su lugar en `graficas` (en `general/armar.mjs`).
- **"En esta página"** arranca a 40 px de la caja de arriba y al bajar se fija a 104 px.
- **Si una página no arma sus secciones,** casi siempre es una etiqueta sin cerrar. El barrido lo marca como falla.
- La maqueta y las decisiones están en la carpeta de Marca y diseño; las reglas, en la sección Piezas del manual.

## Páginas cortas: tablas de 10 en 10 y listas plegadas
Para que ninguna página quede larguísima, la capa general hace dos cosas sola, en todo el sitio. No hay que escribir nada distinto en la página.
- **Tablas:** una tabla `comparar` con más de 10 filas muestra 10 por página, con un paginador arriba y abajo (flechas y números). Todas las filas siguen en la página, así que Google las lee. Al ordenar o filtrar vuelve a la página 1.
- **Listas largas:** los enlaces de "Más sobre...", "Sigue leyendo" y parecidos (un `<h2>` seguido de `<div class="filas">` con más de 6 enlaces) y las fuentes (`<ul class="fuentes">` con más de 4) salen plegados detrás de un botón: "Ver los 38 enlaces", "Ver las 14 fuentes". Es el mismo botón en todas las páginas (`details.plegar`).
- Escribe la lista completa como siempre. No la pliegues a mano ni la partas: lo hace `general/armar.mjs`.
- Un bloque largo nuevo, de otro tipo, que también deba plegarse: se suma en la función `plegar` de `general/armar.mjs`, para que use el mismo botón.

## Imágenes y texto alternativo
El texto alternativo (`alt`) es lo que Google lee de una imagen y lo que oye quien usa un lector de pantalla. Toda imagen va en `<img>`, nunca como fondo de CSS si informa algo: Google no indexa las de CSS.
1. **Di lo que se ve y para qué está,** en una frase natural de hasta unas 125 letras.
2. **Sin "imagen de" ni "foto de"** al empezar.
3. **Sin lista de palabras clave.** El nombre del banco o del producto entra una vez, si de verdad está en la imagen. Google puede tomar el relleno como spam.
4. **No repitas el título de la página:** ya está escrito al lado.
5. **Si solo adorna, `alt=""`.** Nunca sin el atributo.
6. **Si la imagen es un enlace o un botón,** el alt dice a dónde lleva o qué hace.
7. **Una gráfica:** el alt dice la conclusión, y los números van también en una tabla o en el texto.
8. **Nunca una tabla ni un texto largo como imagen:** van en HTML.
9. **Dos imágenes distintas, dos alt distintos.**
10. **Siempre `width` y `height`,** con las medidas del archivo. Las imágenes que quedan abajo llevan `loading="lazy"`. Sin `title`.

| Imagen | Mal | Bien |
|---|---|---|
| Logo de un banco, con enlace | `alt="logo"` | `alt="Chase, ver el análisis"` |
| Logo de un banco, sin enlace | `alt="imagen del logo de Chase bank"` | `alt="Chase"` |
| Gráfica | `alt="gráfica apy ahorro cd mejores tasas"` | `alt="El APY promedio de las cuentas de ahorro bajó de 4.30% a 3.90% en 2026"` |
| Foto del autor | `alt="Foto de Alfredo"` | `alt="Alfredo Barandiarán"` |
| Flecha al lado de "Ver" | `alt="flecha"` | `alt=""` |

Los números de la tabla son de ejemplo, para mostrar la forma.

- **La portada lo trae solo.** `general/armar.mjs` le pone el alt ("Candado cerrado. Portada de «CD de Ally»"), la descripción al compartir (`og:image:alt` y `twitter:image:alt`) y la suma al mapa de imágenes de `sitemap.xml`. Lo arma con las palabras de `general/portadas-palabras.json` y con lo que se ve en el dibujo, que está en `general/dibujos.json`.
- **Un dibujo nuevo** en `general/dibujos/` necesita su línea en `general/dibujos.json`: lo que se ve, en minúscula y con su artículo ("un candado cerrado").
- **Los íconos SVG** que van al lado de un texto llevan `aria-hidden="true"`. Un SVG que informa lleva `role="img"` y `aria-label`.
- **El barrido lo vigila** con `general/imagenes.mjs`: falla si una imagen no tiene alt o medidas, si el alt es relleno o repite el título, si dos imágenes comparten alt o si falta la descripción al compartir. Dice qué página, qué imagen y cómo arreglarla. Para ver el inventario completo: `node general/armar.mjs && node general/imagenes.mjs --lista`.

## El barrido diario
Todos los días a las 6 a.m. de Miami, y en cada pull request, GitHub revisa todas las páginas contra las reglas: título, descripción, portada propia, listas largas plegadas, "Publicado el" y "Actualizado el", datos para Google, enlaces rotos, títulos repetidos, tasas que no coinciden entre tablas, menú y pie.
- **Las reglas de las tablas** (`general/tablas.mjs`) fallan cuando hay: un enlace a "#" o vacío; una variable de plantilla sin llenar (`{title}`, `${bono}`); un número en el texto que no cuadra con las filas ("con las 30 cuentas", "puesto 4 de 21"); una oferta con la fecha de fin pasada ("hasta el 30 de diciembre de 2026"); una tabla que no cumple el orden que dice; o un dato de un banco con dos valores. Cada mensaje dice la página, la fila y cómo arreglarlo. Una fecha que vence en los próximos 7 días sale como consejo, para cambiarla a tiempo.
- `node general/prueba-reglas.mjs` le pone un error a la vez a una copia del sitio y comprueba que cada regla lo encuentre.
- Hay **fallas** (dejan la revisión en rojo) y **consejos** (no detienen nada). Los consejos son para quien escribe: `node general/revisar.mjs --consejos`.
- Lo que puede arreglar solo (portadas y fechas de publicación que falten) lo propone en un pull request llamado "Barrido".
- Lo que no puede arreglar queda en rojo en la pestaña Actions, con la lista de páginas y la regla que falla.
- **Regla nueva:** se agrega una línea en `reglas` (o en `consejos`) de `general/revisar.mjs`, y desde ese día se revisa en todo el sitio.
- El barrido nunca cambia un texto.

## Cómo se hace un cambio
1. Crea una rama nueva desde `main`, con un nombre corto: `alfredo/guia-apr` o `leo/menu`.
2. Haz el cambio y revísalo en el navegador, en computador y en celular.
3. Sube la rama y abre un pull request que diga en español qué cambió.
4. Revisa la vista previa de Vercel que aparece en el pull request.
5. Con el visto bueno de la persona, se une a `main`. **Lo que llega a `main` sale en vivo.**

- `main` tiene candado: GitHub rechaza los cambios directos. Todo entra por pull request.
- Una sola tarea por rama. Antes de empezar, trae lo último de `main`.
- Cada uno sube y publica lo suyo sin pedirle autorización al otro (ver "Quién lleva qué").
- Una pieza nueva agrega estilos sin cambiar los que ya usan otras páginas.
- **Cambiar la marca misma** (logo, colores, letras, reglas del manual) lo deciden los dos. Va en su propio pull request y se actualiza el manual.
- Si se une algo por error, avisa y revierte el pull request.

## El sitio está en vivo
Aparece en Google. No hay tasas ni bancos inventados en ninguna página, y no se agregan. Lo que todavía usa números de ejemplo (las calculadoras de Comprar casa e Invertir) lleva una estrella durazno arriba a la derecha, clase `.prov`, y la palabra "Provisional" en la nota. Cuando el dato es real, se quita la estrella. Si una página no está lista, se queda en su rama. Mortgages, inversiones y los temas para quien vive afuera se publican cuando sus datos tengan fuente y fecha.

## Este repositorio es público
Cualquiera puede leerlo. Nunca subas contraseñas, claves, contratos, datos de personas, acuerdos con lenders ni notas internas.

## Qué hay aquí
| Carpeta | Qué es |
|---|---|
| `index.html` | El home |
| `estilos/piezas.css` | Colores, letras y piezas. La fuente única de la marca |
| `general/` | La capa general: menú, logo, pie y flecha de todas las páginas, y lo que lee Google |
| `portadas/` | La portada de cada página. Se hacen con `general/portadas.mjs`, no a mano |
| `cuentas-de-ahorro/`, `certificados-de-deposito/`, `cuentas-de-cheques/`, `guias/` | Las páginas por producto y las guías. `index.html` es la principal de cada una |
| `robots.txt` | Lo que lee Google. `sitemap.xml` se arma al publicar |
| `estilos/home.css` | Los estilos propios del home |
| `marca/` | Manual, glosario, logo e íconos. No se publica en el sitio |
| `vercel.json`, `.vercelignore` | Configuración de la publicación |

Es HTML y CSS, sin instalación. Para verlo en tu computador: `python3 -m http.server` en esta carpeta y abre `localhost:8000`.

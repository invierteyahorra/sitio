# Invierte y Ahorra · reglas del sitio

Claude: lee este archivo completo antes de cambiar algo. Aplica para Leo y para Alfredo.

**Estado de la marca:** versión 2.2, en revisión. Falta el visto bueno de Alfredo. Mientras tanto, es la que se usa.

## Qué es
Un sitio en español para comparar mortgages, inversiones y ahorro en Estados Unidos: www.invierteyahorra.com. La marca es una guía: confianza y claridad.

## Antes de diseñar o escribir
1. Lee `marca/manual.md`: logo, color, letra, números, voz, piezas y celular.
2. Lee `marca/glosario.md`: las palabras que usamos.
3. Mira `index.html`: es el modelo de cómo se arma una página.
4. Si necesitas ver las piezas, abre `marca/manual.html` y `marca/piezas.html`.

## Reglas que no se saltan
- **Colores y letras:** salen de las variables de `estilos/piezas.css`. No inventes colores, letras ni estilos nuevos. Si falta una pieza, propónla y pregunta.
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

## Cómo se hace un cambio
1. Crea una rama nueva desde `main`, con un nombre corto: `alfredo/guia-apr` o `leo/menu`.
2. Haz el cambio y revísalo en el navegador, en computador y en celular.
3. Sube la rama y abre un pull request que diga en español qué cambió.
4. Revisa la vista previa de Vercel que aparece en el pull request.
5. Con el visto bueno de la persona, se une a `main`. **Lo que llega a `main` sale en vivo.**

- Nunca subas cambios directo a `main`.
- Los cambios de contenido los aprueba Alfredo. Los de diseño (estilos, logo, colores, piezas, menú) los aprueba Leo.
- Si se une algo por error, avisa y revierte el pull request.

## Mientras sea un sitio de prueba
Los datos del home son inventados y el sitio no aparece en Google. No quites la franja "Sitio de prueba", la etiqueta `noindex` ni el `X-Robots-Tag` de `vercel.json` sin el sí de Leo y Alfredo.

## Este repositorio es público
Cualquiera puede leerlo. Nunca subas contraseñas, claves, contratos, datos de personas, acuerdos con lenders ni notas internas.

## Qué hay aquí
| Carpeta | Qué es |
|---|---|
| `index.html` | El home |
| `estilos/piezas.css` | Colores, letras y piezas. La fuente única de la marca |
| `estilos/home.css` | Los estilos propios del home |
| `marca/` | Manual, glosario, logo e íconos. No se publica en el sitio |
| `vercel.json`, `.vercelignore` | Configuración de la publicación |

Es HTML y CSS, sin instalación. Para verlo en tu computador: `python3 -m http.server` en esta carpeta y abre `localhost:8000`.

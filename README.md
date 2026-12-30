# 3Rounds Time's Up

Juego de fiesta para adivinar personajes por equipos, con un solo móvil que se va pasando. Funciona en Android y iPhone, se instala desde el navegador y se puede jugar sin conexión.

**Jugar:** https://j7lio.github.io/3Rounds-Time-s-Up/

## Cómo se juega

Se usan las mismas tarjetas en tres rondas. En cada turno, una persona da pistas y su equipo intenta acertar todas las que pueda antes de que acabe el tiempo.

| Ronda | Pistas permitidas | Intentos por tarjeta | Si no sale |
|---|---|---|---|
| 1. Describe | Lo que quieras, menos el nombre o derivados | Ilimitados | No se puede pasar, pero sí rechazar la palabra y cambiarla por otra |
| 2. Una palabra | Una sola palabra | Uno | Se pasa a la siguiente |
| 3. Mímica | Solo gestos y sonidos | Uno | Se pasa a la siguiente |

Cada acierto vale un punto. Gana el equipo que más sume en las tres rondas, y si hay empate se comparte la victoria.

## Qué incluye

- De 2 a 8 equipos, con turnos rotativos si se escriben los nombres.
- Número de tarjetas y segundos por turno a elegir.
- Casi 700 personajes incluidos, que se pueden desmarcar uno a uno.
- Palabras propias, con copia de seguridad para pasarlas a otro móvil.
- Pausa, corrección de aciertos y recuperación de la partida si se cierra la app.

## Instalarla en el móvil

- **Android (Chrome):** menú ⋮ → «Añadir a pantalla de inicio» o «Instalar».
- **iPhone (Safari):** Compartir → «Añadir a pantalla de inicio».

Ábrela una vez con conexión. Después ya funciona sin ella.

## Añadir palabras

- **Solo en tu móvil:** en la app, «Palabras» → «Añadir».
- **Para todo el mundo:** edita `palabras.txt`, una por línea.

La app no tiene cuentas ni anuncios. Las palabras, los equipos y las partidas se guardan solo en tu navegador.

## Probarla en local

No hay dependencias ni compilación. Desde esta carpeta:

```
python -m http.server 8000
```

Y abre http://localhost:8000

| Archivo | Contenido |
|---|---|
| `juego.js` | Reglas del juego, sin interfaz |
| `app.js`, `estilo.css` | Pantallas y aspecto |
| `palabras.txt` | Personajes incluidos |
| `sw.js` | Uso sin conexión |

## Aviso

Proyecto personal, gratuito y no oficial, inspirado en el juego de mesa Time's Up!. No tiene relación con sus autores ni con sus editoriales, que conservan los derechos sobre la marca.

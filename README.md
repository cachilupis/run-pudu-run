# Run Pudu Run — versión web

Plataformas 2D en el navegador (Phaser 3). Un pudú recorre bosques del sur de Chile en un mundo de fantasía.
Nació en una Game Jam de 9 días y aquí se rehace como juego web.

## Jugar en local
Cualquier servidor estático sirve:

```
python3 -m http.server 8000
```
y abrir http://localhost:8000

## Estructura
- `index.html` — carga Phaser y el juego.
- `game.js` — todo el juego: niveles (`LEVELS`), física (`PHYS`), animaciones (`ANIM`), menú, pausa, derrota y victoria.
- `assets/` — arte, UI y audio ya optimizados (WebP / PNG / MP3).
- `tools/` — scripts usados para recortar y optimizar assets, la plantilla de tileset y el QA automático.

## Reemplazar arte
Cambia el archivo en `assets/` manteniendo el mismo nombre (y las mismas proporciones).
Las animaciones provisorias del pudú se definen en `ANIM` dentro de `game.js`.

## Controles
← → / A D correr · Espacio / ↑ saltar (dos veces = doble salto) · Esc pausa · M sonido.
La UI usa una escala (`uiK`) para que textos y botones midan lo mismo en píxeles reales en escritorio y celular; los tamaños base están en `UIT`.
En pantallas táctiles aparecen botones.

## Créditos
Arte, ilustración y dirección: Michael Orellana. Proyecto original de Game Jam junto al equipo de Run Pudu Run.

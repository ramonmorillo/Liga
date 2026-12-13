# Escudos de los clubes

Aquí van los archivos de escudo (`.svg`, `.png` o `.webp`), uno por club.

1. Nombre del archivo = clave del club (nombre sin tildes, en minúsculas y con guiones): `real-madrid.svg`, `atletico-de-madrid.svg`…
2. Añade la línea en `data/crests.js`: `'real-madrid': 'real-madrid.svg',`
3. Los escudos son marcas registradas: usa solo archivos oficiales cuyo uso esté autorizado (por el club, la liga o una licencia). No se incluyen aquí de forma automática.
4. Un club sin archivo (o con el archivo roto) muestra el escudo genérico con sus colores; no se rompe nada.
5. Atajo: pon todos los archivos en una carpeta (nombres tipo `Real Madrid.svg`, `fc-barcelona.png`) y ejecuta `node tests/crests-import.js <carpeta>` (con `--dry` solo simula): los copia, los registra y lista los que no ha podido emparejar con un club.
6. Comprobación: `node tests/crests-report.js` lista los clubes con escudo y los pendientes.

## Origen de los escudos incluidos (42 de 42)
Tomados de la web oficial de LaLiga (www.laliga.com, hoja de sprites `shield-sprite@2x.png` de assets.laliga.com) por petición del dueño del proyecto, el 13-12-2026. Cada uno es un PNG de 120×120 px recortado de esa hoja. **Siguen siendo marcas registradas de sus clubes y de LaLiga; no se ha verificado ninguna licencia de redistribución.** Si el juego se publica, conviene confirmar el permiso. Los 4 últimos (CD Eldense, CD Tenerife, CE Sabadell, RC Celta B) se añadieron al actualizar la lista de clubes a 2026-27. No queda ninguno pendiente.

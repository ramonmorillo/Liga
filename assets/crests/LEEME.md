# Escudos de los clubes

Aquí van los archivos de escudo (`.svg`, `.png` o `.webp`), uno por club.

1. Nombre del archivo = clave del club (nombre sin tildes, en minúsculas y con guiones): `real-madrid.svg`, `atletico-de-madrid.svg`…
2. Añade la línea en `data/crests.js`: `'real-madrid': 'real-madrid.svg',`
3. Los escudos son marcas registradas: usa solo archivos oficiales cuyo uso esté autorizado (por el club, la liga o una licencia). No se incluyen aquí de forma automática.
4. Un club sin archivo (o con el archivo roto) muestra el escudo genérico con sus colores; no se rompe nada.
5. Comprobación: `node tests/crests-report.js` lista los clubes con escudo y los pendientes.

# Scripts de apoyo para evidencias

No son parte de la suite de pruebas (`tests/`). Se usaron para ejecutar los casos manuales en la UI real y guardar capturas.

| Script | Para qué |
|--------|----------|
| `capturas_paso1.mjs` | Recorrido del Paso 1 (login, dashboard, productos, movimientos, alertas, CSV, operador) |
| `ejecutar_casos_paso4.mjs` | Ejecuta los casos de la matriz sobre la UI; reinicia la app antes de cada caso. Salida: `evidencias/paso4_ejecucion/` |
| `exploracion_mision_a.mjs` | Experimentos de la sesión exploratoria (Misión A) con bitácora de horas |
| `capturas_bugs_paso5.mjs` | Reproduce cada bug y guarda una captura individual (navegador visible) |

Uso: desde `automation/`, `CHROME_PATH=/ruta/a/chrome node scripts/<script>.mjs`. Los scripts que reinician la app necesitan el puerto 3080 libre.

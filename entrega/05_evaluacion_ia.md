# Evaluación crítica del uso de IA — Laboratorio Pruebas Automatizadas II + IA

Herramienta usada: **Claude (Anthropic), modelo Claude Opus 5.5**. Se usó en todo el laboratorio: análisis de riesgos, casos de prueba, misiones de exploración, scripts de ejecución y el test de Playwright.

> **Aclaración importante:** la IA que respondió los prompts también leyó el código de StockPascual (`server.js` y `app.js`), y ese código tiene comentarios que nombran varios defectos sembrados ("BUG-06: OUT permite stock negativo", etc.). Por eso varios aciertos de la IA no son mérito de su "criterio": ya había visto pistas. Todo bug del reporte se confirmó igual en la app, con pasos y captura.

## 1. Prompts clave utilizados

1. **Prompt 01 — Análisis de riesgos** (`prompts/01_analisis_riesgos.md`), sin cambios:
   > Actúa como Senior QA / Risk-Based Testing coach en una institución universitaria de Colombia. [...] Identifica riesgos de calidad (funcionales, datos, seguridad/roles, usabilidad, integridad, reporting). [...] Devuelve una tabla Markdown ordenada por impacto × probabilidad (Top 12). Señala el Top 5 que probarías primero [...]

   Respuesta cruda: `evidencias/paso2_riesgos/respuesta_ia_cruda_riesgos.md`

2. **Prompt 04 — Automatización** (`prompts/04_automatizacion.md`), sin cambios:
   > Eres automatizador de pruebas. Genera una prueba E2E en Playwright, TypeScript, para StockPascual. [...] 1) Login 2) Crear producto con SKU único (usa timestamp) 3) Registrar movimiento IN de N unidades 4) Registrar movimiento OUT de M unidades [...] 6) Si el stock queda <= mínimo, verificar que aparece en Alertas

   Resultado: `automation/tests/stockpascual-e2e.spec.ts`

3. **Prompt de depuración** (adaptado de `prompts/04_automatizacion.md`):
   > La prueba falla en este punto: "BUG-09: la búsqueda no debe distinguir mayúsculas — Expected to fail, but passed". La UI real tiene estos textos/roles: tabla #products-table que se vuelve a pintar después de clic en "Buscar". Corrige el test sin cambiar el objetivo de negocio.

   La corrección fue esperar a que el filtro se aplique antes de revisar la tabla.

También se usaron el Prompt 02 (casos) y el Prompt 03 (misiones de exploración).

## 2. Qué acertó la IA

- Priorizó bien los riesgos que más dañan el piloto: OUT negativo, ADJUST, valor del dashboard y CSV incompleto. Los cuatro resultaron ser bugs reales (BUG-01 a BUG-04).
- Las misiones de exploración fueron concretas y se pudieron usar tal cual: probar ADJUST a 0, cantidades decimales y reutilizar el token después de cerrar sesión. De ahí salieron BUG-13, BUG-14 y BUG-16.
- El esqueleto del test E2E con `getByLabel`, `getByRole` y SKU con timestamp funcionó casi a la primera y es fácil de leer.

## 3. Qué alucinó o asumió sin evidencia

- Un riesgo de "movimientos concurrentes" que suena serio pero no se pudo reproducir en esta app.
- En los scripts asumió que el botón "Cancelar" cerraba el formulario de producto. No lo hace con el formulario vacío, y el script se quedó trabado (de ahí salió BUG-17).
- Asumió que la tecla Escape cerraba el modal de movimiento antes de exportar el CSV. El script falló por tiempo y TC-INT-03 quedó BLOCKED en el primer intento.
- Dio por hecho que `npx playwright install chromium` funcionaría. En nuestro entorno la descarga estaba bloqueada y hubo que usar un Chrome ya instalado (`CHROME_PATH`).

## 4. Riesgos o bugs que la IA no vio y el equipo sí encontró

- El CSV no escapa comas (BUG-11): una coma en el nombre corre las columnas.
- Se puede crear un producto sin SKU (BUG-12).
- Un producto con precio inválido por API deja el valor del inventario en $0 (BUG-15).
- Los datos viven en memoria: al reiniciar el servidor se pierde todo el inventario. La IA no lo mencionó como riesgo.

## 5. Falsos positivos: la IA dijo "bug" y no lo era

- En la bitácora de exploración marcó "BUG?" que el operador pueda hacer ajustes. Revisando RF-04, los usuarios autenticados sí pueden registrar movimientos. Se pasó a "pregunta para el negocio".
- Marcó como bug que el precio vacío se guarde como $0. Los requisitos no dicen que el precio sea obligatorio, así que quedó como observación.
- Puso los permisos del operador en su Top 5 como riesgo alto. Al probar, la UI y la API (403) sí los controlan.
- **Falso negativo:** el primer test de regresión de BUG-09 "pasó" aunque el bug existía, porque leía la tabla antes de que se aplicara la búsqueda. Si no se revisa, habríamos dicho que la búsqueda funcionaba.
- **Casi falso negativo:** el primer payload XSS que armó la IA tenía espacios sin comillas (`alert('XSS ejecutado en StockPascual')`), se rompía y no lanzaba alerta. Con un payload bien armado el XSS sí se ejecuta.

## 6. Momento de mayor valor frente a mayor pérdida de tiempo

| | Descripción |
|--|-------------|
| Mayor valor | Generar el script de ejecución de los casos y el test E2E con selectores por rol y etiqueta. Ejecutar 34 casos en la UI con una captura cada uno ahorró mucho trabajo manual. |
| Mayor pérdida de tiempo | Depurar supuestos de la IA sobre la UI (Cancelar, Escape, el payload XSS con espacios y el test que pasaba por leer la tabla vieja). Cada uno se veía bien en el código, pero fallaba contra la app real. |

## 7. Reflexión (10 a 15 líneas)

¿Contratar un proceso de QA 100% reemplazado por IA en la Institución Universitaria Pascual Bravo? Después de este laboratorio, nuestra respuesta es **no**.
La IA sí ayudó mucho: organizó los riesgos, propuso casos y escribió casi todo el código de Playwright en minutos.
Pero varias veces se equivocó de formas que solo se notaron al probar en la app.
El test de búsqueda "pasó" cuando el bug existía, y el payload de XSS que armó primero no funcionaba. Si confiamos sin mirar, habríamos reportado que todo estaba bien.
También sobreestimó riesgos (permisos del operador) y subestimó otros (el XSS sí se ejecutó).
Además, la IA no conoce el almacén: no sabe que un conteo físico de 0 es normal, ni que el CSV va a auditoría y una coma puede dañarlo.
Decidir qué es bug y qué es una pregunta para el negocio (como que el operador haga ajustes) necesita a alguien que entienda el proceso.
Y algo importante: la IA había visto el código con pistas de los bugs, así que parte de sus aciertos no eran mérito propio. Una persona tiene que darse cuenta de eso y no sobrevalorar la herramienta.
Por eso creemos que la IA sirve como asistente de un QA, para ir más rápido en lo repetitivo.
La responsabilidad de validar, decidir la severidad y firmar que el piloto está listo debe seguir siendo de una persona.
Para la institución, lo más razonable es un QA junior apoyado por IA, no una IA sola.

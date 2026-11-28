# Respuesta cruda de la IA — Misiones de exploración (Prompt 03)

- **Herramienta de IA:** Claude (Anthropic), modelo Claude Opus 5.5.
- **Fecha:** 2026-11-28
- **Prompt usado:** bloque "Prompt" de `prompts/03_exploracion_guiada.md`, sin cambios.

---

## Misión A — Integridad de stock

- **Objetivo:** comprobar que ningún movimiento (IN, OUT, ADJUST) deja el stock en un valor imposible o distinto al esperado.
- **Áreas a atacar:** formulario de movimientos, tabla de productos, estado (OK/Bajo/Agotado), historial.
- **Ideas de datos o ataques:**
  - OUT mayor al stock, OUT igual al stock, OUT de 1 sobre stock 0.
  - ADJUST por debajo, igual y por encima del stock actual; ADJUST a 0 (conteo físico vacío).
  - Cantidades 0, -1, decimales (2.5), vacías y muy grandes (999999999).
  - Secuencias encadenadas: IN → OUT → ADJUST sobre el mismo producto y comparar con cálculo manual.
  - Mismo movimiento desde el rol operador.
- **Cómo saber si falló:** el stock mostrado no coincide con el cálculo manual, aparece un número negativo o decimal, o el estado no corresponde al stock.
- **Riesgo de perder el foco:** quedarse probando estilos del formulario o el dashboard; anotar esas ideas y volver al stock.
- **Plantilla de notas:** `hora | experimento | dato | resultado observado | ¿bug candidato? | pregunta`

## Misión B — Credibilidad del dashboard y del CSV

- **Objetivo:** verificar que los números que ve el área administrativa (dashboard y CSV) son iguales a los datos reales.
- **Áreas a atacar:** tarjetas del dashboard, botón Exportar CSV, tabla de productos.
- **Ideas:** calcular Σ stock × precio a mano; contar filas del CSV contra la tabla; nombres con comas, comillas y tildes; crear y eliminar productos y repetir la comparación; abrir el CSV en Excel.
- **Cómo saber si falló:** cualquier diferencia entre cálculo manual y lo mostrado, filas faltantes o columnas corridas.
- **Riesgo de perder el foco:** revisar formato visual de moneda en vez de los valores.
- **Plantilla de notas:** igual a la misión A.

## Misión C — Abuso de permisos y seguridad básica de UI

- **Objetivo:** confirmar que el operador no puede gestionar productos y que los textos no ejecutan código.
- **Áreas a atacar:** vista del operador, llamadas a la API con token de operador, campos de texto en todas las vistas (tabla, selector de movimientos, alertas, historial).
- **Ideas:** con token de operador enviar POST/PUT/DELETE a `/api/products`; reutilizar un token después de cerrar sesión; nombres con `<img src=x onerror=alert(1)>`, `<b>negrita</b>`, comillas.
- **Cómo saber si falló:** respuesta 2xx en una acción prohibida, ventana de alerta o HTML interpretado en pantalla.
- **Riesgo de perder el foco:** probar ataques avanzados que no aplican a una intranet; mantenerse en lo básico del alcance.
- **Plantilla de notas:** igual a la misión A.

# Respuesta cruda de la IA — Análisis de riesgos (Prompt 01)

- **Herramienta de IA:** Claude (Anthropic), modelo Claude Opus 5.5, usado como asistente de QA en este laboratorio.
- **Fecha:** 2026-11-28
- **Prompt usado:** bloque "Prompt" de `prompts/01_analisis_riesgos.md`, copiado sin cambios.
- **Nota de transparencia:** la respuesta se guarda tal como salió, sin corregir. La revisión crítica está en `notas_ia.md` y el Top 5 final en `top5_riesgos.xlsx`.

---

## Supuestos

- El MVP corre como aplicación web en la intranet del almacén y no tiene integración con contabilidad ni compras.
- El stock se maneja en unidades enteras.
- El valor de inventario se calcula con el precio unitario registrado en el producto (no costo promedio).

## Tabla de riesgos (Top 12, ordenados por impacto × probabilidad)

| # | Riesgo | Tipo | Impacto negocio | Probabilidad | Módulo | Ideas de prueba |
|---|--------|------|-----------------|--------------|--------|-----------------|
| 1 | Una salida (OUT) mayor al stock disponible deja el producto en negativo | Integridad | Alto | Alta | Movimientos | OUT de 10 sobre un producto con stock 3; OUT exactamente igual al stock (debe quedar en 0) |
| 2 | El ajuste (ADJUST) no fija el stock al valor contado y lo suma o resta | Funcional / datos | Alto | Media | Movimientos | Producto con stock 22, ADJUST a 20 → debe quedar 20; ADJUST a 0 |
| 3 | El valor total del inventario del dashboard no coincide con Σ stock × precio | Reporting | Alto | Media | Dashboard | Calcular a mano el valor con los productos semilla y comparar; repetir tras un IN |
| 4 | El operador puede crear, editar o eliminar productos (o cambiar precios) | Seguridad / roles | Alto | Media | Autenticación / Productos | Login operador y buscar botones de CRUD; llamar la API PUT/DELETE con token de operador |
| 5 | El CSV exportado no incluye todos los productos o desordena columnas | Reporting | Alto | Media | Exportación | Contar filas del CSV vs productos en pantalla; abrir en Excel y revisar columnas |
| 6 | SKU duplicado permitido, lo que mezcla existencias de dos ítems | Datos | Alto | Media | Productos | Crear producto con SKU existente CAB-USB-01; variantes con mayúsculas/espacios |
| 7 | Precio o stock inicial negativos aceptados | Validación | Medio | Media | Productos | Crear producto con precio -1000 y stock -5 |
| 8 | XSS almacenado en nombre/categoría/ubicación | Seguridad | Medio | Baja | Productos / UI | Nombre `<img src=x onerror=alert(1)>` y revisar todas las vistas donde aparece |
| 9 | Eliminar un producto deja movimientos huérfanos o descuadra reportes | Integridad | Medio | Media | Productos / Movimientos | Eliminar producto con movimientos y revisar historial, dashboard y CSV |
| 10 | Alertas de stock bajo no aparecen en el límite (stock = mínimo) | Funcional | Medio | Media | Alertas | Producto con stock 5 y mínimo 5 debe aparecer en alertas |
| 11 | Búsqueda sensible a mayúsculas o que no busca por SKU | Usabilidad | Bajo | Media | Productos | Buscar "mouse", "MOUSE" y "mou-wl" |
| 12 | Movimientos concurrentes de dos usuarios sobre el mismo producto generan stock inconsistente | Integridad | Medio | Baja | Movimientos | Dos sesiones registrando OUT al mismo tiempo sobre un producto con stock 1 |

**Severidad técnica vs impacto de negocio:** el riesgo 11 (búsqueda) es técnicamente sencillo, pero en el almacén puede llevar a crear duplicados si el operador no encuentra el producto. El riesgo 8 (XSS) es técnicamente grave, pero en una intranet con pocos usuarios su impacto de negocio inmediato es medio.

## Top 5 para probar primero en el piloto

1. **OUT con stock negativo:** afecta directamente las entregas a laboratorios; si el sistema permite entregar lo que no hay, se pierde la confianza en el stock que justamente motivó el proyecto.
2. **ADJUST incorrecto:** el conteo físico es la herramienta para corregir diferencias; si el ajuste suma en vez de fijar, cada conteo empeora la diferencia.
3. **Valor de inventario del dashboard:** el área administrativa toma decisiones con este número; un error de cálculo se propaga a informes.
4. **Permisos del operador:** un operador que modifique precios o borre productos altera el valor y el historial sin control.
5. **CSV incompleto:** el CSV es el soporte para auditoría; si faltan filas, la auditoría no cuadra con el sistema.

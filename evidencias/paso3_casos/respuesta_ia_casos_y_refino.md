# Respuesta de la IA — Casos de prueba (Prompt 02) y refino

- **Herramienta de IA:** Claude (Anthropic), modelo Claude Opus 5.5. Mismo chat del análisis de riesgos.
- **Fecha:** 2026-11-28
- **Prompts usados:** bloque "Prompt" y "Prompt de refino" de `prompts/02_casos_de_prueba.md`.

## 1. Primera versión de la IA (resumen de la tabla generada)

La IA entregó 24 casos. Se copian los IDs, títulos y prioridades tal como salieron:

| ID | Módulo | Título | Prioridad |
|----|--------|--------|-----------|
| TC-01 | Auth | Login exitoso admin | P0 |
| TC-02 | Auth | Login exitoso operador | P1 |
| TC-03 | Auth | Login con credenciales inválidas | P1 |
| TC-04 | Productos | Crear producto con datos válidos | P0 |
| TC-05 | Productos | Editar producto | P1 |
| TC-06 | Productos | Eliminar producto | P1 |
| TC-07 | Productos | Buscar producto por nombre | P1 |
| TC-08 | Productos | Filtrar por categoría | P2 |
| TC-09 | Movimientos | Registrar entrada IN | P0 |
| TC-10 | Movimientos | Registrar salida OUT | P0 |
| TC-11 | Movimientos | Registrar ajuste ADJUST | P0 |
| TC-12 | Alertas | Verificar alertas de stock bajo | P1 |
| TC-13 | Dashboard | Verificar métricas del dashboard | P1 |
| TC-14 | Exportación | Exportar CSV | P1 |
| TC-15 | Movimientos | OUT mayor al stock | P0 |
| TC-16 | Productos | SKU duplicado | P0 |
| TC-17 | Productos | Precio negativo | P0 |
| TC-18 | Productos | Stock inicial negativo | P1 |
| TC-19 | Movimientos | Cantidad cero o negativa | P1 |
| TC-20 | Roles | Operador intenta crear producto | P0 |
| TC-21 | Roles | Operador intenta editar/eliminar | P0 |
| TC-22 | Seguridad | XSS en nombre de producto | P0 |
| TC-23 | Integridad | Valor de inventario tras movimiento | P0 |
| TC-24 | E2E | Ingreso → salida → alerta → export | P0 |

Problemas que se vieron en esa primera versión:

- Varios resultados esperados eran vagos, por ejemplo TC-05 "los cambios se guardan correctamente" o TC-13 "las métricas se muestran correctamente".
- TC-13 no decía cuál era el valor esperado. El equipo lo calculó a mano: $6.841.200.
- TC-07 no pedía probar mayúsculas y minúsculas, que es justo el criterio 5.
- TC-19 juntaba cero y negativo en un solo caso.
- Solo había 1 caso de integridad, y el laboratorio pide mínimo 2.
- Usaba SKUs inventados (por ejemplo "SKU-001") que no existen en la semilla.

## 2. Respuesta al prompt de refino

**5 casos de frontera agregados por la IA:**

1. OUT exactamente igual al stock (debe quedar en 0 y Agotado) → TC-MOV-03
2. Stock igual al mínimo debe aparecer en alertas → TC-ALE-02
3. Búsqueda por SKU parcial en minúsculas → TC-PRO-05
4. Cantidad -1 en movimiento → TC-NEG-06
5. Editar precio a un valor negativo → TC-NEG-08

**8 casos para automatizar primero, según la IA:** login admin, crear producto, IN, OUT, OUT mayor al stock, ADJUST, operador sin botones de gestión y el E2E de negocio. El motivo: son los que más se repiten en cada versión y los que cuidan el stock.

## 3. Lo que cambió el equipo (refino humano)

- Se pusieron datos reales de la semilla (CAB-USB-01, MON-24-04, TEC-MEC-03…) con precios en COP y cantidades exactas.
- Cada resultado esperado tiene un número o un texto que se puede comprobar.
- Se separaron cero y negativo (TC-NEG-05 y TC-NEG-06).
- Se agregaron casos que la IA no propuso: producto sin SKU (TC-NEG-07), coma en el CSV (TC-EXP-02), stock igual en tabla, selector y CSV (TC-INT-03), eliminar con movimientos (TC-INT-02), permisos por API (TC-SEG-02, 03 y 05) y Cancelar del formulario (TC-UX-01).
- Resultado final: 39 casos en `casos_de_prueba_refinados.xlsx`.

# Sesión exploratoria — Misión A: integridad de stock

- **Fecha:** 2026-11-28
- **Misión elegida:** A — "Comprobar que ningún movimiento (IN, OUT, ADJUST) deja el stock en un valor imposible o distinto al esperado". Viene de `respuesta_ia_misiones_exploracion.md`.
- **Tiempo real:** unos 12 minutos de trabajo (17:26 a 17:38 aprox.), no los 25 minutos que sugiere la guía. Los experimentos se ejecutaron con un script (`automation/scripts/exploracion_mision_a.mjs`), que corre en segundos. El resto del tiempo se usó para diseñar los experimentos, revisar la app en pantalla y repetir lo que salió raro. Lo dejamos escrito así para no inflar el dato.
- **Bitácora completa con horas:** `exploracion/bitacora_exploracion.json`

## Ideas probadas y resultados

| Experimento | Dato | Resultado | ¿Bug? |
|-------------|------|-----------|-------|
| OUT de 1 | stock 10 | stock 9 | No |
| OUT igual al stock | stock 9, OUT 9 | stock 0 | No |
| OUT con stock 0 | OUT 1 | **stock -1** | Sí, mismo BUG-01 |
| ADJUST con stock 0 | ADJUST 10 | stock 10 (se ve bien) | Aquí el error no se nota |
| ADJUST por debajo | stock 10, ADJUST 4 | **stock 14** | Sí, BUG-02 |
| ADJUST a 0 | cantidad 0 | **HTTP 400, no se puede** | Sí, BUG-13 |
| IN decimal (API) | 2.5 | **stock con decimales** | Sí, BUG-16 |
| Cantidad vacía (API) | "" | HTTP 400 | No |
| Cantidad extrema | IN 999999999 | se acepta | Observación |
| OUT y ADJUST como operador | token operador | HTTP 201 | No es bug (RF-04) |
| Producto inexistente | productId falso | HTTP 404 | No |
| Tipo inválido / minúsculas | SALIDA / out | 400 / acepta "out" | No |
| Operador crea, edita o borra por API | POST/PUT/DELETE | HTTP 403 | No (control correcto) |
| Token después de "Cerrar sesión" | GET /api/me | **HTTP 200** | Sí, BUG-14 |
| Precio y stock en texto (API) | "abc", "diez" | **201; valor inventario $0** | Sí, BUG-15 |
| Precio vacío y mínimo -5 (API) | "", -5 | se acepta | Observación |

## Otros escenarios de la lista de ataque (revisados en la matriz)

- Valores 0, 1, -1 y vacío → TC-NEG-05, TC-NEG-06, TC-MOV-03
- SKU duplicado → TC-NEG-02 (BUG-05)
- IN contra ADJUST → TC-MOV-01 y TC-MOV-04 (BUG-02)
- mouse / Mouse / MOUSE → TC-PRO-04 (BUG-09)
- Filas del CSV contra la tabla → TC-EXP-01 (BUG-04)
- `<img src=x onerror=alert(1)>` → TC-SEG-04 (BUG-08)
- Operador intentando crear producto → TC-SEG-01 a TC-SEG-03 (pasan)
- Editar y eliminar → TC-PRO-02, TC-PRO-03, TC-INT-02 (BUG-10)
- Inconsistencias entre movimientos, stock y dashboard → TC-INT-01 (BUG-03)

## Preguntas que quedaron para el negocio

- ¿El operador debería poder hacer ajustes de inventario?
- ¿Se puede eliminar un producto que tiene movimientos, o debería quedar inactivo?
- ¿Qué pasa con el inventario si el servidor se reinicia? (hoy se pierde todo)

## Capturas

- `exploracion/explo_01_dashboard_valor_cero_por_precio_invalido.png`
- `exploracion/explo_02_productos_stock_decimal_y_precio_invalido.png`

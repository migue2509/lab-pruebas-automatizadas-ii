# Notas sobre la respuesta de la IA — Análisis de riesgos

Respuesta cruda: `respuesta_ia_cruda_riesgos.md`. Top 5 final: `top5_riesgos.xlsx`.

- **Acertó:** Identificó como prioritarios el OUT negativo, el ADJUST, el valor del dashboard y el CSV incompleto. Los cuatro se confirmaron como bugs reales en la app.
- **Acertó:** Propuso ideas de prueba concretas y útiles (OUT de 10 con stock 3, contar filas del CSV, buscar "mouse"/"MOUSE"), que se usaron casi tal cual.
- **Omitió:** No mencionó que el CSV no escapa comas, que el ADJUST no permite registrar un conteo de 0, ni que se puede crear un producto sin SKU. Los tres se encontraron explorando.
- **Omitió:** No habló de que los datos viven en memoria: al reiniciar el servidor se pierde todo el inventario y los movimientos. Para un piloto real es un riesgo operativo grande.
- **Sobreestimó:** Puso los permisos del operador en su Top 5. Al probar, la UI oculta los botones y la API responde 403 a crear, editar y eliminar. El riesgo existía, pero el control funciona.
- **Subestimó:** Le dio probabilidad "Baja" al XSS. En la app sí se ejecutó: un nombre con <img onerror> lanza un alert al abrir "+ Movimiento".
- **Demasiado genérico:** El riesgo de "movimientos concurrentes" suena bien pero es genérico: la app corre en un solo proceso de Node y no logramos reproducir nada. No aportó al piloto.
- **Contexto a tener en cuenta:** La IA que respondió (Claude) es la misma que ayudó en todo el laboratorio y ya había leído el código de la app, donde hay comentarios que nombran algunos defectos. Por eso sus aciertos se ven mejores de lo que serían con una IA sin ese contexto; no se toman como mérito propio de la IA.

## Cómo se priorizó el Top 5

Se puntuó impacto y probabilidad de 1 a 3 y se multiplicaron. Se le dio más peso a lo que daña el stock o el dinero, porque eso es lo que motivó el proyecto (diferencias con el Excel y desconfianza en el valor del inventario). Después de ejecutar las pruebas se ajustó la lista con lo observado.

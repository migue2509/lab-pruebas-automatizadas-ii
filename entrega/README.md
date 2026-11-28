# Carpeta `entrega/` — paquete final

Instrucciones oficiales: `docs/Laboratorio_Pruebas_Automatizadas_II_IA.md`, Paso 8.

Aquí va el **paquete consolidado** para revisión: copias finales de lo ya producido en `evidencias/`.

## Archivos mínimos sugeridos

```text
entrega/
├── 01_top5_riesgos.xlsx
├── 02_casos_de_prueba.xlsx
├── 03_matriz_ejecucion.xlsx
├── 04_reporte_bugs.xlsx           ← también puede ser .csv
└── 05_evaluacion_ia.md            ← también puede ser .pdf
```

Capturas y corridas de Playwright → `evidencias/paso*/`.  
Código del test → `automation/tests/`.

## Push final

```bash
git add entrega evidencias docs/Laboratorio_Pruebas_Automatizadas_II_IA.md automation
git commit -m "entrega: Laboratorio Pruebas Automatizadas II + IA"
git push
```

## Contenido entregado (28/11/2026)

| Archivo | Origen |
|---------|--------|
| `Informe_Laboratorio_Pruebas_Automatizadas_II.docx` | Informe completo con capturas (documento principal) |
| `01_top5_riesgos.xlsx` | `evidencias/paso2_riesgos/top5_riesgos.xlsx` |
| `02_casos_de_prueba.xlsx` | `evidencias/paso3_casos/casos_de_prueba_refinados.xlsx` |
| `03_matriz_ejecucion.xlsx` | `evidencias/paso4_ejecucion/matriz_ejecucion.xlsx` |
| `04_reporte_bugs.xlsx` / `.csv` | `evidencias/paso5_bugs/` (CSV con la estructura de la plantilla oficial) |
| `05_evaluacion_ia.md` | `evidencias/paso6_evaluacion_ia/evaluacion_ia.md` |

Resumen: 39 casos ejecutados (22 PASS, 17 FAIL, 0 BLOCKED), 17 bugs confirmados (3 críticos), test E2E de Playwright en verde.

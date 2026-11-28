# Paso 7 — Automatización con Playwright

## Qué se automatizó

`automation/tests/stockpascual-e2e.spec.ts` — flujo de negocio completo:

1. Login como admin.
2. Crear un producto con SKU único por ejecución (`E2E-<timestamp>`), stock 0 y mínimo 5.
3. Registrar una entrada IN de 20 → stock 20, estado OK.
4. Registrar una salida OUT de 17.
5. Verificar en Productos que el stock es 3 y el estado es "Bajo".
6. Verificar que el producto aparece en Alertas de stock con stock 3.
7. Verificar en Movimientos las dos filas (IN 20 y OUT 17).

También se agregó `automation/tests/stockpascual-bugs-conocidos.spec.ts`, con 3 pruebas de regresión para BUG-01, BUG-02 y BUG-09. Verifican el comportamiento correcto y están marcadas con `test.fail()` porque hoy fallan por los bugs. Si alguien corrige un bug, Playwright avisa.

## Ejecución

```bash
cd automation
npm install
npx playwright install chromium     # en nuestro entorno la descarga fue bloqueada por la red
CHROME_PATH=/usr/bin/google-chrome npm run test:headed
npm run report
```

Como el navegador de Playwright no se pudo descargar, se agregó en `playwright.config.ts` la opción de usar un Chrome instalado con la variable `CHROME_PATH`. Si la variable no existe, la configuración funciona igual que antes.

## Resultado

- 1.ª ejecución (`ejecucion_1_test_headed_con_falso_negativo.txt`): 5 passed, 1 failed. El test de BUG-09 "pasó inesperadamente" porque leía la tabla antes de que terminara la búsqueda. Era un error del test, no de la app.
- Se corrigió el test (esperar a que se aplique el filtro).
- 2.ª ejecución (`ejecucion_2_test_headed_final.txt`): **6 passed** (E2E, 2 smoke y 3 fallas esperadas de bugs conocidos), en 14.4 s.

## Evidencias

- `01_terminal_npm_run_test_headed.png` — salida real de `npm run test:headed`
- `02_reporte_html_resumen.png` — reporte HTML (`npm run report`)
- `03_reporte_html_detalle_e2e.png` — detalle del E2E con pasos y capturas
- `04_reporte_html_pasos_e2e.png` — recorte de los pasos del E2E
- `playwright-report/` — reporte HTML completo (abrir `index.html`)

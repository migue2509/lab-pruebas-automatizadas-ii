// Recorrido real del Paso 1 con Playwright: toma capturas de la app en ejecución.
// Uso: node scripts/capturas_paso1.mjs   (StockPascual debe estar en http://localhost:3080)
import { chromium } from "@playwright/test";
import fs from "node:fs";

const OUT = "../evidencias/paso1_arranque";
const BASE = "http://localhost:3080";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true, locale: "es-CO" });
const page = await ctx.newPage();
const shot = (n) => page.screenshot({ path: `${OUT}/${n}` });

await page.goto(`${BASE}/api/health`);
await shot("03_app_responde_api_health.png");

await page.goto(BASE);
await shot("04_pantalla_login.png");
await page.getByLabel("Usuario").fill("admin");
await page.getByLabel("Contraseña").fill("Admin123!");
await shot("05_login_admin_credenciales.png");
await page.getByRole("button", { name: "Ingresar" }).click();
await page.getByRole("heading", { name: "Dashboard" }).waitFor();
await page.locator(".metric").first().waitFor();
await shot("06_dashboard_admin.png");

await page.getByRole("button", { name: "Productos", exact: true }).click();
await page.locator("#products-table table").waitFor();
await shot("07_productos_admin.png");

await page.getByRole("button", { name: "Movimientos" }).first().click();
await page.locator("#movements-table table").waitFor();
await shot("08_movimientos.png");

await page.getByRole("button", { name: "Alertas stock" }).click();
await page.locator("#alerts-table table").waitFor();
await shot("09_alertas_stock.png");

// Formularios disponibles para admin
await page.getByRole("button", { name: "+ Producto" }).click();
await shot("10_formulario_nuevo_producto.png");
await page.keyboard.press("Escape"); // ver nota: "Cancelar" no cierra con nombre vacío

await page.getByRole("button", { name: "+ Movimiento" }).click();
await shot("11_formulario_movimiento.png");
await page.locator("#movement-dialog").getByRole("button", { name: "Cancelar" }).click();

// Exportación CSV real (descarga)
const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Exportar CSV" }).click()]);
await dl.saveAs(`${OUT}/12_inventario_exportado.csv`);
const csv = fs.readFileSync(`${OUT}/12_inventario_exportado.csv`, "utf8");
// Mostrar el CSV descargado en el navegador para dejar captura del contenido real
const p2 = await ctx.newPage();
await p2.setContent(`<h3 style="font-family:sans-serif">Contenido de inventario.csv descargado desde StockPascual (botón Exportar CSV)</h3><pre style="font-size:16px;border:1px solid #999;padding:10px">${csv.replace(/</g, "&lt;")}</pre>`);
await p2.screenshot({ path: `${OUT}/12_exportacion_csv_contenido.png` });
await p2.close();

// Vista operador
await page.getByRole("button", { name: "Cerrar sesión" }).click();
await page.getByLabel("Usuario").fill("operador");
await page.getByLabel("Contraseña").fill("Oper123!");
await page.getByRole("button", { name: "Ingresar" }).click();
await page.getByRole("button", { name: "Dashboard" }).click();
await page.getByRole("heading", { name: "Dashboard" }).waitFor();
await page.locator(".metric").first().waitFor();
await shot("13_dashboard_operador.png");
await page.getByRole("button", { name: "Productos", exact: true }).click();
await page.locator("#products-table table").waitFor();
await shot("14_productos_operador_sin_crud.png");

await browser.close();
console.log("Capturas Paso 1 generadas en", OUT);

import { test, expect, Page } from "@playwright/test";

/**
 * E2E de negocio — StockPascual
 * Flujo: login admin → crear producto con SKU único → IN → OUT → verificar stock → verificar alerta.
 * Código generado con ayuda de IA (prompts/04_automatizacion.md) y corregido con la UI real.
 */

// Datos identificables y únicos por ejecución (no dependen de datos manuales)
const run = Date.now().toString().slice(-6);
const producto = {
  sku: `E2E-${run}`,
  nombre: `Multímetro E2E ${run}`,
  categoria: "General",
  precio: "85000",
  stockInicial: "0",
  minimo: "5",
  ubicacion: "LAB-E2E",
};
const ENTRADA = 20; // IN
const SALIDA = 17; // OUT → stock esperado 3 (queda bajo el mínimo de 5)
const STOCK_ESPERADO = ENTRADA - SALIDA;

async function login(page: Page, usuario: string, clave: string) {
  await page.goto("/");
  await page.getByLabel("Usuario").fill(usuario);
  await page.getByLabel("Contraseña").fill(clave);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
}

async function irA(page: Page, vista: "Dashboard" | "Productos" | "Movimientos" | "Alertas stock") {
  await page.getByRole("button", { name: vista, exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: vista })).toBeVisible();
}

// Fila de la tabla de productos que contiene el SKU
const filaProducto = (page: Page, sku: string) =>
  page.locator("#products-table").getByRole("row").filter({ hasText: sku });

async function registrarMovimiento(page: Page, sku: string, tipo: "IN" | "OUT" | "ADJUST", cantidad: number, motivo: string) {
  await page.getByRole("button", { name: "+ Movimiento" }).click();
  const dialogo = page.locator("#movement-dialog");
  await expect(dialogo.getByRole("heading", { name: "Registrar movimiento" })).toBeVisible();
  // El select muestra "SKU — nombre (stock: N)"; se elige la opción por su texto
  const opcion = dialogo.getByLabel("Producto").locator("option", { hasText: sku });
  await expect(opcion).toHaveCount(1);
  await dialogo.getByLabel("Producto").selectOption((await opcion.getAttribute("value"))!);
  await dialogo.getByLabel("Tipo").selectOption(tipo);
  await dialogo.getByLabel("Cantidad").fill(String(cantidad));
  await dialogo.getByLabel("Motivo").fill(motivo);
  await dialogo.getByRole("button", { name: "Registrar" }).click();
  // Si la API rechaza el movimiento el modal queda abierto con un mensaje de error
  await expect(dialogo.locator("#movement-error")).toBeHidden();
  await expect(dialogo).toBeHidden();
}

test.describe("E2E negocio StockPascual", () => {
  test("crear producto, registrar IN y OUT, validar stock y alerta de stock bajo", async ({ page }, testInfo) => {
    await test.step("1. Login como admin", async () => {
      await login(page, "admin", "Admin123!");
      await expect(page.getByText("Ana Admin · admin")).toBeVisible();
    });

    await test.step(`2. Crear producto ${producto.sku}`, async () => {
      await page.getByRole("button", { name: "+ Producto" }).click();
      const dialogo = page.locator("#product-dialog");
      await expect(dialogo.getByRole("heading", { name: "Nuevo producto" })).toBeVisible();
      await dialogo.getByLabel("SKU").fill(producto.sku);
      await dialogo.getByLabel("Nombre").fill(producto.nombre);
      await dialogo.getByLabel("Categoría").fill(producto.categoria);
      await dialogo.getByLabel("Precio (COP)").fill(producto.precio);
      await dialogo.getByLabel("Stock inicial").fill(producto.stockInicial);
      await dialogo.getByLabel("Stock mínimo").fill(producto.minimo);
      await dialogo.getByLabel("Ubicación").fill(producto.ubicacion);
      await dialogo.getByRole("button", { name: "Guardar" }).click();
      await expect(dialogo).toBeHidden();

      await irA(page, "Productos");
      const fila = filaProducto(page, producto.sku);
      await expect(fila).toHaveCount(1);
      await expect(fila.getByRole("cell").nth(1)).toHaveText(producto.nombre);
      await expect(fila.getByRole("cell").nth(4)).toHaveText("0");
      await expect(fila.getByText("Agotado")).toBeVisible();
    });

    await test.step(`3. Registrar entrada IN de ${ENTRADA}`, async () => {
      await registrarMovimiento(page, producto.sku, "IN", ENTRADA, "Compra laboratorio (E2E)");
      await expect(filaProducto(page, producto.sku).getByRole("cell").nth(4)).toHaveText(String(ENTRADA));
      await expect(filaProducto(page, producto.sku).getByText("OK")).toBeVisible();
    });

    await test.step(`4. Registrar salida OUT de ${SALIDA}`, async () => {
      await registrarMovimiento(page, producto.sku, "OUT", SALIDA, "Entrega laboratorio electrónica (E2E)");
    });

    await test.step(`5. Verificar stock resultante = ${STOCK_ESPERADO}`, async () => {
      await irA(page, "Productos");
      const fila = filaProducto(page, producto.sku);
      await expect(fila.getByRole("cell").nth(4)).toHaveText(String(STOCK_ESPERADO));
      await expect(fila.getByText("Bajo")).toBeVisible(); // 3 <= mínimo 5
      await testInfo.attach("productos-despues-de-OUT", { body: await page.screenshot(), contentType: "image/png" });
    });

    await test.step("6. Verificar que aparece en Alertas de stock", async () => {
      await irA(page, "Alertas stock");
      const alerta = page.locator("#alerts-table").getByRole("row").filter({ hasText: producto.sku });
      await expect(alerta).toHaveCount(1);
      await expect(alerta.getByRole("cell").nth(4)).toHaveText(String(STOCK_ESPERADO));
      await testInfo.attach("alertas-stock", { body: await page.screenshot(), contentType: "image/png" });
    });

    await test.step("7. Verificar historial de movimientos", async () => {
      await irA(page, "Movimientos");
      const filas = page.locator("#movements-table").getByRole("row").filter({ hasText: producto.sku });
      await expect(filas).toHaveCount(2);
      await expect(filas.nth(0)).toContainText("OUT");
      await expect(filas.nth(0)).toContainText(String(SALIDA));
      await expect(filas.nth(1)).toContainText("IN");
      await expect(filas.nth(1)).toContainText(String(ENTRADA));
    });
  });
});

import { test, expect, Page } from "@playwright/test";

/**
 * Regresión de bugs confirmados en el Paso 5.
 * Cada test verifica el comportamiento CORRECTO según los criterios de aceptación.
 * Hoy fallan porque los bugs existen: por eso se marcan con test.fail() ("falla esperada").
 * Si un desarrollador corrige el bug, Playwright avisará que el test "pasó inesperadamente"
 * y habrá que quitar el test.fail().
 */

const run = Date.now().toString().slice(-6);

async function loginAdmin(page: Page) {
  await page.goto("/");
  await page.getByLabel("Usuario").fill("admin");
  await page.getByLabel("Contraseña").fill("Admin123!");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.locator(".metric").first()).toBeVisible();
}

async function crearProducto(page: Page, sku: string, stock: number, minimo: number, precio = 10000) {
  await page.getByRole("button", { name: "+ Producto" }).click();
  const d = page.locator("#product-dialog");
  await d.getByLabel("SKU").fill(sku);
  await d.getByLabel("Nombre").fill(`Producto ${sku}`);
  await d.getByLabel("Precio (COP)").fill(String(precio));
  await d.getByLabel("Stock inicial").fill(String(stock));
  await d.getByLabel("Stock mínimo").fill(String(minimo));
  await d.getByRole("button", { name: "Guardar" }).click();
  await expect(d).toBeHidden();
}

async function movimiento(page: Page, sku: string, tipo: string, cantidad: number) {
  await page.getByRole("button", { name: "+ Movimiento" }).click();
  const d = page.locator("#movement-dialog");
  const op = d.getByLabel("Producto").locator("option", { hasText: sku });
  await d.getByLabel("Producto").selectOption((await op.getAttribute("value"))!);
  await d.getByLabel("Tipo").selectOption(tipo);
  await d.getByLabel("Cantidad").fill(String(cantidad));
  await d.getByRole("button", { name: "Registrar" }).click();
}

const stockDe = (page: Page, sku: string) =>
  page.locator("#products-table").getByRole("row").filter({ hasText: sku }).getByRole("cell").nth(4);

test.describe("Bugs conocidos (falla esperada)", () => {
  test("BUG-01: OUT mayor al stock no debe dejar stock negativo", async ({ page }) => {
    test.fail(true, "BUG-01 confirmado: el OUT deja el stock en negativo");
    const sku = `B01-${run}`;
    await loginAdmin(page);
    await crearProducto(page, sku, 3, 1);
    await movimiento(page, sku, "OUT", 10);
    await page.getByRole("button", { name: "Productos", exact: true }).click();
    await expect(stockDe(page, sku)).toHaveText("3", { timeout: 3000 });
  });

  test("BUG-02: ADJUST debe fijar el stock al valor contado", async ({ page }) => {
    test.fail(true, "BUG-02 confirmado: ADJUST suma la cantidad al stock");
    const sku = `B02-${run}`;
    await loginAdmin(page);
    await crearProducto(page, sku, 22, 5);
    await movimiento(page, sku, "ADJUST", 20);
    await page.getByRole("button", { name: "Productos", exact: true }).click();
    await expect(stockDe(page, sku)).toHaveText("20", { timeout: 3000 });
  });

  test("BUG-09: la búsqueda no debe distinguir mayúsculas", async ({ page }) => {
    test.fail(true, "BUG-09 confirmado: 'mouse' no encuentra 'Mouse inalámbrico'");
    await loginAdmin(page);
    await page.getByRole("button", { name: "Productos", exact: true }).click();
    await page.getByPlaceholder("Buscar por nombre o SKU...").fill("mouse");
    await page.getByRole("button", { name: "Buscar" }).click();
    // Primero se espera a que el filtro se aplique (desaparece un producto que no coincide).
    // Sin esta espera el test "pasaba" leyendo la tabla vieja, antes de la búsqueda (falso negativo).
    await expect(page.locator("#products-table").getByText("CAB-USB-01")).toBeHidden();
    await expect(page.locator("#products-table").getByText("MOU-WL-02")).toBeVisible({ timeout: 3000 });
  });
});

// Reproduce cada bug confirmado en la UI real y guarda una captura individual por bug.
// Cada bug arranca la app desde cero. Las capturas se toman con el navegador en modo visible
// (headed) dentro de un display virtual, para que la alerta del XSS quede en la imagen.
// Uso: DISPLAY=:99 node scripts/capturas_bugs_paso5.mjs
import { chromium } from "@playwright/test";
import { spawn, execSync } from "node:child_process";
import fs from "node:fs";

const OUT = "../evidencias/paso5_bugs";
fs.mkdirSync(OUT, { recursive: true });
const BASE = "http://localhost:3080";
const boxes = {}; // recuadros a resaltar después (anotación)

async function startServer() {
  try { execSync("pkill -f 'node server.js'"); } catch {}
  await new Promise((r) => setTimeout(r, 400));
  spawn("node", ["server.js"], { cwd: "../app", stdio: "ignore", detached: true });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`${BASE}/api/health`)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 100)); }
}
const browser = await chromium.launch({ headless: false, executablePath: process.env.CHROME_PATH || undefined, args: ["--window-size=1366,900", "--window-position=0,0"] });

async function session(user = "admin", pass = "Admin123!") {
  await startServer();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.on("dialog", (d) => { if (!p.keepDialog) d.accept(); });
  await p.goto(BASE);
  await p.getByLabel("Usuario").fill(user);
  await p.getByLabel("Contraseña").fill(pass);
  await p.getByRole("button", { name: "Ingresar" }).click();
  await p.locator(".metric").first().waitFor();
  return p;
}
const view = (p, v) => p.locator(`.nav-btn[data-view="${v}"]`).click().then(() => p.waitForTimeout(250));
async function createProduct(p, d) {
  await p.getByRole("button", { name: "+ Producto" }).click();
  const dlg = p.locator("#product-dialog");
  for (const [l, k] of [["SKU", "sku"], ["Nombre", "name"], ["Categoría", "category"], ["Precio (COP)", "price"], ["Stock inicial", "stock"], ["Stock mínimo", "min"], ["Ubicación", "location"]])
    if (d[k] !== undefined) await dlg.getByLabel(l).fill(String(d[k]));
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await p.waitForTimeout(400);
}
async function movement(p, sku, type, qty, reason, submit = true) {
  await p.getByRole("button", { name: "+ Movimiento" }).click();
  const dlg = p.locator("#movement-dialog");
  const v = await dlg.locator("#m-product option", { hasText: sku }).first().getAttribute("value");
  await dlg.locator("#m-product").selectOption(v);
  await dlg.locator("#m-type").selectOption(type);
  await dlg.getByLabel("Cantidad").fill(String(qty));
  await dlg.getByLabel("Motivo").fill(reason);
  if (submit) { await dlg.getByRole("button", { name: "Registrar" }).click(); await p.waitForTimeout(400); }
}
async function mark(p, name, locator) {
  const b = await locator.boundingBox();
  if (b) (boxes[name] ||= []).push(b);
}
async function done(p, name) {
  await p.screenshot({ path: `${OUT}/${name}` });
  await p.context().close();
  console.log("ok", name);
}
async function doneRoot(p, name) {
  // captura de pantalla completa del display: incluye mensajes nativos del navegador
  await p.waitForTimeout(600);
  execSync(`import -window root ${OUT}/${name}`);
  await p.context().close();
  console.log("ok", name, "(pantalla completa)");
}
const row = (p, sku) => p.locator("#products-table tbody tr", { hasText: sku });
const csvPage = async (p, title, file, highlight) => {
  const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("link", { name: "Exportar CSV" }).click()]);
  await dl.saveAs(file);
  const csv = fs.readFileSync(file, "utf8");
  await p.setContent(`<div style="font-family:sans-serif;padding:16px"><h3>${title}</h3><pre style="font-size:17px;border:1px solid #999;padding:12px;background:#fafafa">${csv.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre></div>`);
  return csv;
};

// BUG-01 OUT deja stock negativo
let p = await session();
await view(p, "products");
await movement(p, "MON-24-04", "OUT", 10, "Entrega laboratorio (stock 3)");
await view(p, "products");
await mark(p, "bug01_stock_negativo.png", row(p, "MON-24-04"));
await done(p, "bug01_stock_negativo.png");

// BUG-02 ADJUST suma
p = await session();
await movement(p, "TEC-MEC-03", "ADJUST", 20, "Conteo físico: hay 20 teclados");
await view(p, "products");
await mark(p, "bug02_adjust_suma_en_vez_de_fijar.png", row(p, "TEC-MEC-03"));
await done(p, "bug02_adjust_suma_en_vez_de_fijar.png");

// BUG-03 Valor de inventario dividido entre 1000
p = await session();
await mark(p, "bug03_valor_inventario_incorrecto.png", p.locator(".metric", { hasText: "Valor inventario" }));
await done(p, "bug03_valor_inventario_incorrecto.png");

// BUG-04 CSV omite los dos últimos productos
p = await session();
await view(p, "products");
await p.screenshot({ path: `${OUT}/bug04_csv_incompleto_a_pantalla_5_productos.png` });
await csvPage(p, "inventario.csv descargado con 5 productos en el sistema — solo trae 3 filas", `${OUT}/bug04_inventario_descargado.csv`);
await done(p, "bug04_csv_incompleto_b_archivo_3_filas.png");

// BUG-05 SKU duplicado
p = await session();
await createProduct(p, { sku: "CAB-USB-01", name: "Cable USB-C 2m", category: "Accesorios", price: 22000, stock: 5, min: 2, location: "A-01" });
await view(p, "products");
for (const r of await row(p, "CAB-USB-01").all()) await mark(p, "bug05_sku_duplicado.png", r);
await done(p, "bug05_sku_duplicado.png");

// BUG-06 Precio negativo (creación y edición)
p = await session();
await createProduct(p, { sku: "MAR-BOR-13", name: "Marcador borrable", category: "General", price: -5000, stock: 10, min: 2, location: "E-01" });
await view(p, "products");
await row(p, "CAB-USB-01").getByRole("button", { name: "Editar" }).click();
await p.locator("#product-dialog").getByLabel("Precio (COP)").fill("-18900");
await p.locator("#product-dialog").getByRole("button", { name: "Guardar" }).click();
await p.waitForTimeout(400);
await view(p, "products");
await mark(p, "bug06_precio_negativo.png", row(p, "MAR-BOR-13"));
await mark(p, "bug06_precio_negativo.png", row(p, "CAB-USB-01"));
await done(p, "bug06_precio_negativo.png");

// BUG-07 Stock inicial negativo
p = await session();
await createProduct(p, { sku: "RES-PAP-14", name: "Resma papel carta", category: "General", price: 18000, stock: -10, min: 5, location: "E-02" });
await view(p, "products");
await mark(p, "bug07_stock_inicial_negativo.png", row(p, "RES-PAP-14"));
await done(p, "bug07_stock_inicial_negativo.png");

// BUG-08 XSS almacenado: el nombre se inserta sin escape en el selector de movimientos.
// La alerta aparece apenas la app refresca ese selector (al guardar el producto y al abrir "+ Movimiento").
p = await session();
p.keepDialog = true;
let dlgPromise = p.waitForEvent("dialog", { timeout: 10000 });
await createProduct(p, { sku: "XSS-01", name: "<img src=x onerror=alert('XSS-StockPascual')>", category: "General", price: 1000, stock: 5, min: 1, location: "X" });
let dialog = await dlgPromise;
await p.waitForTimeout(1200);
execSync(`import -window root ${OUT}/bug08_xss_alerta_al_guardar_producto.png`);
console.log("ok bug08 alerta:", dialog.message());
await dialog.accept();
await view(p, "products");
dlgPromise = p.waitForEvent("dialog", { timeout: 10000 }).catch(() => null);
await p.getByRole("button", { name: "+ Movimiento" }).click();
dialog = await dlgPromise;
await p.waitForTimeout(1200);
execSync(`import -window root ${OUT}/bug08_xss_alerta_al_abrir_movimiento.png`);
console.log("ok bug08 segunda alerta:", dialog ? dialog.message() : "no apareció");
if (dialog) await dialog.accept();
await p.context().close();

// BUG-09 Búsqueda distingue mayúsculas
p = await session();
await view(p, "products");
await p.locator("#search-q").fill("mouse");
await p.getByRole("button", { name: "Buscar" }).click();
await p.waitForTimeout(300);
await mark(p, "bug09_busqueda_sensible_mayusculas.png", p.locator("#search-q"));
await mark(p, "bug09_busqueda_sensible_mayusculas.png", p.locator("#products-table"));
await done(p, "bug09_busqueda_sensible_mayusculas.png");

// BUG-10 Eliminar producto deja movimientos huérfanos
p = await session();
await view(p, "products");
await row(p, "CAB-USB-01").getByRole("button", { name: "Eliminar" }).click();
await p.waitForTimeout(400);
await view(p, "movements");
await mark(p, "bug10_movimientos_huerfanos_al_eliminar.png", p.locator("#movements-table table"));
await done(p, "bug10_movimientos_huerfanos_al_eliminar.png");

// BUG-11 CSV no escapa comas
p = await session();
await createProduct(p, { sku: "PIL-AA-12", name: "Pilas AA, paquete x4", category: "General", price: 12000, stock: 30, min: 10, location: "A-05" });
await createProduct(p, { sku: "REL-01", name: "Relleno 1", category: "General", price: 1, stock: 1, min: 0, location: "Z" });
await createProduct(p, { sku: "REL-02", name: "Relleno 2", category: "General", price: 1, stock: 1, min: 0, location: "Z" });
await csvPage(p, "CSV con el producto 'Pilas AA, paquete x4': la coma del nombre crea una columna extra (8 en vez de 7)", `${OUT}/bug11_inventario_descargado.csv`);
await mark(p, "bug11_csv_sin_escape_comas.png", p.locator("pre"));
await done(p, "bug11_csv_sin_escape_comas.png");

// BUG-12 Producto sin SKU
p = await session();
await createProduct(p, { name: "Borrador de tablero", category: "General", price: 3500, stock: 20, min: 5, location: "E-03" });
await view(p, "products");
await mark(p, "bug12_producto_sin_sku.png", row(p, "Borrador de tablero"));
await done(p, "bug12_producto_sin_sku.png");

// BUG-13 ADJUST no permite conteo físico 0
p = await session();
await movement(p, "MOU-WL-02", "ADJUST", 0, "Conteo físico: no hay mouses", true);
await doneRoot(p, "bug13_adjust_no_permite_cero.png");

// BUG-17 Cancelar no cierra el formulario vacío
p = await session();
await p.getByRole("button", { name: "+ Producto" }).click();
await p.locator("#product-dialog").getByRole("button", { name: "Cancelar" }).click();
await p.waitForTimeout(500);
await doneRoot(p, "bug17_cancelar_no_cierra_formulario.png");

await browser.close();
fs.writeFileSync(`${OUT}/.boxes.json`, JSON.stringify(boxes));

// Ejecución real de los casos de prueba del Paso 4 sobre la UI de StockPascual.
// Cada caso arranca la app desde cero (datos semilla) para que los resultados sean repetibles.
// Uso: node scripts/ejecutar_casos_paso4.mjs   (desde automation/, con el puerto 3080 libre)
// Salida: evidencias/paso4_ejecucion/capturas/*.png y resultados_ejecucion.json
import { chromium } from "@playwright/test";
import { spawn, execSync } from "node:child_process";
import fs from "node:fs";

const OUT = "../evidencias/paso4_ejecucion";
const CAP = `${OUT}/capturas`;
fs.mkdirSync(CAP, { recursive: true });
const BASE = "http://localhost:3080";
const results = [];
let server;

async function startServer() {
  try { execSync("pkill -f 'node server.js'"); } catch {}
  await new Promise((r) => setTimeout(r, 400));
  server = spawn("node", ["server.js"], { cwd: "../app", stdio: "ignore", detached: true });
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${BASE}/api/health`); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("No arrancó la app");
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });

async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true, locale: "es-CO" });
  const page = await ctx.newPage();
  page.dialogs = [];
  page.on("dialog", async (d) => { page.dialogs.push(`${d.type()}: ${d.message()}`); await d.accept(); });
  return page;
}

async function login(page, user, pass) {
  await page.goto(BASE);
  await page.getByLabel("Usuario").fill(user);
  await page.getByLabel("Contraseña").fill(pass);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.locator(".metric").first().waitFor();
}
const admin = (p) => login(p, "admin", "Admin123!");
const oper = (p) => login(p, "operador", "Oper123!");

async function view(page, name) {
  await page.locator(`.nav-btn[data-view="${name}"]`).click();
}

async function createProduct(page, d) {
  await page.getByRole("button", { name: "+ Producto" }).click();
  const dlg = page.locator("#product-dialog");
  for (const [label, key] of [["SKU", "sku"], ["Nombre", "name"], ["Categoría", "category"], ["Precio (COP)", "price"], ["Stock inicial", "stock"], ["Stock mínimo", "min"], ["Ubicación", "location"]]) {
    if (d[key] !== undefined) await dlg.getByLabel(label).fill(String(d[key]));
  }
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await page.waitForTimeout(400); // espera corta a que la API responda y la tabla se refresque
  const err = (await dlg.locator("#product-error").isVisible()) ? await dlg.locator("#product-error").textContent() : null;
  return { open: await dlg.evaluate((e) => e.open), err };
}

async function movement(page, sku, type, qty, reason = "") {
  await page.getByRole("button", { name: "+ Movimiento" }).click();
  const dlg = page.locator("#movement-dialog");
  const value = await dlg.locator("#m-product option", { hasText: sku }).first().getAttribute("value");
  await dlg.locator("#m-product").selectOption(value);
  await dlg.locator("#m-type").selectOption(type);
  await dlg.getByLabel("Cantidad").fill(String(qty));
  await dlg.getByLabel("Motivo").fill(reason);
  await dlg.getByRole("button", { name: "Registrar" }).click();
  await page.waitForTimeout(400);
  const err = (await dlg.locator("#movement-error").isVisible()) ? await dlg.locator("#movement-error").textContent() : null;
  const validity = await dlg.locator("#m-qty").evaluate((e) => e.validationMessage);
  return { open: await dlg.evaluate((e) => e.open), err, validity };
}

async function row(page, sku) {
  await view(page, "products");
  const r = page.locator("#products-table tbody tr", { hasText: sku });
  if ((await r.count()) === 0) return null;
  const c = await r.first().locator("td").allTextContents();
  return { sku: c[0], name: c[1], category: c[2], price: c[3], stock: Number(c[4]), min: Number(c[5]), estado: c[6].trim() };
}

async function metrics(page) {
  await view(page, "dashboard");
  await page.waitForTimeout(200);
  const m = {};
  for (const el of await page.locator(".metric").all()) {
    m[(await el.locator("span").textContent()).trim()] = (await el.locator("strong").textContent()).trim();
  }
  return m;
}

async function exportCsv(page, file) {
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Exportar CSV" }).click()]);
  await dl.saveAs(file);
  return fs.readFileSync(file, "utf8");
}

async function showCsv(page, csv, title, file) {
  const p2 = await page.context().newPage();
  await p2.setContent(`<h3 style="font-family:sans-serif">${title}</h3><pre style="font-size:16px;border:1px solid #999;padding:10px">${csv.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>`);
  await p2.screenshot({ path: file });
  await p2.close();
}

async function search(page, q) {
  await view(page, "products");
  await page.locator("#search-q").fill(q);
  await page.getByRole("button", { name: "Buscar" }).click();
  await page.waitForTimeout(300);
  return page.locator("#products-table tbody tr").count();
}

async function run(id, title, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(id)) return;
  await startServer();
  const page = await newPage();
  const shot = `${CAP}/${id}.png`;
  let r;
  try {
    r = await fn(page, shot);
    if (!fs.existsSync(shot)) await page.screenshot({ path: shot });
  } catch (e) {
    r = { status: "BLOCKED", actual: `Error de ejecución: ${e.message.split("\n")[0]}` };
    await page.screenshot({ path: shot }).catch(() => {});
  }
  results.push({ id, title, ...r, evidence: `evidencias/paso4_ejecucion/capturas/${id}.png`, dialogs: page.dialogs });
  console.log(`${r.status.padEnd(7)} ${id} — ${title}\n        ${r.actual}`);
  await page.context().close();
}
const st = (ok) => (ok ? "PASS" : "FAIL");

// ---------------- CASOS ----------------
await run("TC-AUT-01", "Login admin exitoso", async (p) => {
  await admin(p);
  const chip = await p.locator("#user-chip").textContent();
  return { status: st(chip.includes("Ana Admin") && chip.includes("admin")), actual: `Ingresa al Dashboard. Usuario mostrado: "${chip}"` };
});

await run("TC-AUT-03", "Login con contraseña incorrecta", async (p, shot) => {
  await p.goto(BASE);
  await p.getByLabel("Usuario").fill("admin");
  await p.getByLabel("Contraseña").fill("admin123");
  await p.getByRole("button", { name: "Ingresar" }).click();
  await p.locator("#login-error").waitFor();
  const msg = await p.locator("#login-error").textContent();
  await p.screenshot({ path: shot });
  return { status: st(msg.includes("Credenciales inválidas") && (await p.locator("#app-view").isHidden())), actual: `Mensaje: "${msg}" y no entra a la app` };
});

await run("TC-SEG-01", "Operador no ve opciones de crear/editar/eliminar", async (p) => {
  await oper(p);
  await view(p, "products");
  const nNew = await p.getByRole("button", { name: "+ Producto" }).count();
  const nEdit = await p.getByRole("button", { name: "Editar" }).count();
  const nDel = await p.getByRole("button", { name: "Eliminar" }).count();
  return { status: st(nNew + nEdit + nDel === 0), actual: `Botones visibles → +Producto: ${nNew}, Editar: ${nEdit}, Eliminar: ${nDel}` };
});

await run("TC-PRO-01", "Crear producto válido", async (p) => {
  await admin(p);
  const res = await createProduct(p, { sku: "HDM-2M-10", name: "Cable HDMI 2m", category: "Accesorios", price: 25000, stock: 12, min: 5, location: "A-02" });
  const r = await row(p, "HDM-2M-10");
  return { status: st(!res.err && r && r.stock === 12 && r.price.includes("25.000")), actual: r ? `Producto creado: ${r.sku} | ${r.name} | ${r.price} | stock ${r.stock} | mín ${r.min} | ${r.estado}` : `No aparece. Error: ${res.err}` };
});

await run("TC-PRO-02", "Editar precio de producto", async (p) => {
  await admin(p);
  await view(p, "products");
  await p.locator("#products-table tbody tr", { hasText: "TEC-MEC-03" }).getByRole("button", { name: "Editar" }).click();
  const dlg = p.locator("#product-dialog");
  const stockDisabled = await dlg.getByLabel("Stock inicial").isDisabled();
  await dlg.getByLabel("Precio (COP)").fill("195000");
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await p.waitForTimeout(400);
  const r = await row(p, "TEC-MEC-03");
  return { status: st(r.price.includes("195.000") && r.stock === 22 && stockDisabled), actual: `Precio ahora ${r.price}, stock se mantiene en ${r.stock}; campo stock deshabilitado en edición: ${stockDisabled}` };
});

await run("TC-PRO-03", "Eliminar producto", async (p) => {
  await admin(p);
  await view(p, "products");
  await p.locator("#products-table tbody tr", { hasText: "AUD-BT-05" }).getByRole("button", { name: "Eliminar" }).click();
  await p.waitForTimeout(400);
  const r = await row(p, "AUD-BT-05");
  return { status: st(r === null && p.dialogs.some((d) => d.includes("Eliminar"))), actual: `Se pidió confirmación (${p.dialogs.join(" / ")}). Producto en la tabla después: ${r ? "sí" : "no"}` };
});

await run("TC-PRO-04", "Búsqueda sin distinguir mayúsculas (mouse / Mouse / MOUSE)", async (p, shot) => {
  await admin(p);
  const a = await search(p, "mouse"); const textA = await p.locator("#products-table").innerText();
  const b = await search(p, "Mouse");
  const c = await search(p, "MOUSE");
  await search(p, "mouse");
  await p.screenshot({ path: shot });
  const rowsA = textA.includes("Sin resultados") ? 0 : a;
  const cTxt = await (async () => { await search(p, "MOUSE"); return p.locator("#products-table").innerText(); })();
  const rowsC = cTxt.includes("Sin resultados") ? 0 : c;
  return { status: st(rowsA === 1 && b === 1 && rowsC === 1), actual: `Resultados → "mouse": ${rowsA}, "Mouse": ${b}, "MOUSE": ${rowsC}` };
});

await run("TC-PRO-05", "Búsqueda por SKU parcial en minúsculas (mon-24)", async (p) => {
  await admin(p);
  await search(p, "mon-24");
  const txt = await p.locator("#products-table").innerText();
  const found = txt.includes("MON-24-04");
  await search(p, "MON-24");
  const found2 = (await p.locator("#products-table").innerText()).includes("MON-24-04");
  await search(p, "mon-24");
  return { status: st(found && found2), actual: `"mon-24" encuentra el monitor: ${found ? "sí" : "no (Sin resultados)"}; "MON-24": ${found2 ? "sí" : "no"}` };
});

await run("TC-PRO-06", "Filtro por categoría Periféricos", async (p) => {
  await admin(p);
  await view(p, "products");
  await p.locator("#filter-category").selectOption("Periféricos");
  await p.getByRole("button", { name: "Buscar" }).click();
  await p.waitForTimeout(300);
  const skus = await p.locator("#products-table tbody td.sku").allTextContents();
  return { status: st(skus.length === 2 && skus.includes("MOU-WL-02") && skus.includes("TEC-MEC-03")), actual: `Resultados: ${skus.join(", ")}` };
});

await run("TC-PRO-07", "Filtro Solo stock bajo", async (p) => {
  await admin(p);
  await view(p, "products");
  await p.locator("#filter-low").check();
  await p.getByRole("button", { name: "Buscar" }).click();
  await p.waitForTimeout(300);
  const skus = await p.locator("#products-table tbody td.sku").allTextContents();
  return { status: st(skus.length === 3 && ["MOU-WL-02", "MON-24-04", "AUD-BT-05"].every((s) => skus.includes(s))), actual: `Resultados: ${skus.join(", ")}` };
});

await run("TC-MOV-01", "Entrada IN suma al stock (CAB-USB-01 40 + 15)", async (p) => {
  await admin(p);
  const m = await movement(p, "CAB-USB-01", "IN", 15, "Compra orden 2026-118");
  const r = await row(p, "CAB-USB-01");
  return { status: st(!m.err && r.stock === 55), actual: `Stock después del IN: ${r.stock} (esperado 55)` };
});

await run("TC-MOV-02", "Salida OUT resta del stock (TEC-MEC-03 22 - 7)", async (p) => {
  await admin(p);
  const m = await movement(p, "TEC-MEC-03", "OUT", 7, "Entrega laboratorio de redes");
  const r = await row(p, "TEC-MEC-03");
  return { status: st(!m.err && r.stock === 15), actual: `Stock después del OUT: ${r.stock} (esperado 15)` };
});

await run("TC-MOV-03", "OUT igual al stock deja 0 y estado Agotado (MON-24-04 3 - 3)", async (p) => {
  await admin(p);
  await movement(p, "MON-24-04", "OUT", 3, "Entrega sala de cómputo");
  const r = await row(p, "MON-24-04");
  return { status: st(r.stock === 0 && r.estado === "Agotado"), actual: `Stock: ${r.stock}, estado: ${r.estado}` };
});

await run("TC-MOV-04", "ADJUST fija el stock al conteo físico (TEC-MEC-03 22 → 20)", async (p) => {
  await admin(p);
  const m = await movement(p, "TEC-MEC-03", "ADJUST", 20, "Conteo físico noviembre");
  const r = await row(p, "TEC-MEC-03");
  return { status: st(!m.err && r.stock === 20), actual: `Stock después del ADJUST a 20: ${r.stock}` };
});

await run("TC-MOV-05", "El movimiento queda en el historial con usuario y motivo", async (p) => {
  await oper(p);
  await movement(p, "CAB-USB-01", "OUT", 2, "Entrega lab electrónica");
  await view(p, "movements");
  const first = (await p.locator("#movements-table tbody tr").first().locator("td").allTextContents()).map((t) => t.trim());
  return { status: st(first[1] === "CAB-USB-01" && first[3] === "OUT" && first[4] === "2" && first[5] === "Entrega lab electrónica" && first[6] === "operador"), actual: `Primera fila: ${first.join(" | ")}` };
});

await run("TC-ALE-01", "Alertas lista productos con stock <= mínimo", async (p) => {
  await admin(p);
  await view(p, "alerts");
  const skus = await p.locator("#alerts-table tbody td.sku").allTextContents();
  return { status: st(skus.length === 3 && ["MOU-WL-02", "MON-24-04", "AUD-BT-05"].every((s) => skus.includes(s))), actual: `Alertas: ${skus.join(", ")}` };
});

await run("TC-ALE-02", "Frontera: stock igual al mínimo aparece en alertas", async (p) => {
  await admin(p);
  await createProduct(p, { sku: "TON-HP-11", name: "Tóner HP 85A", category: "General", price: 210000, stock: 5, min: 5, location: "D-02" });
  await view(p, "alerts");
  const skus = await p.locator("#alerts-table tbody td.sku").allTextContents();
  return { status: st(skus.includes("TON-HP-11")), actual: `Alertas: ${skus.join(", ")}` };
});

await run("TC-DAS-01", "Dashboard: métricas y valor de inventario con datos semilla", async (p) => {
  await admin(p);
  const m = await metrics(p);
  const esperado = 40 * 18900 + 8 * 45900 + 22 * 189000 + 3 * 520000 + 0 * 99000; // 6.841.200
  const ok = m["Productos activos"] === "5" && m["Stock bajo"] === "3" && m["Agotados"] === "1" && m["Movimientos"] === "2" && m["Valor inventario"].replace(/\D/g, "") === String(esperado);
  return { status: st(ok), actual: `Métricas: ${JSON.stringify(m)}. Valor esperado Σ stock×precio = $ ${esperado.toLocaleString("es-CO")}` };
});

await run("TC-EXP-01", "CSV exporta todos los productos", async (p, shot) => {
  await admin(p);
  const csv = await exportCsv(p, `${OUT}/csv_TC-EXP-01.csv`);
  const lines = csv.trim().split("\n");
  await showCsv(p, csv, "TC-EXP-01 — CSV descargado (5 productos en pantalla)", shot);
  return { status: st(lines.length - 1 === 5), actual: `Filas de datos en CSV: ${lines.length - 1} de 5 productos. Faltan: ${["CAB-USB-01", "MOU-WL-02", "TEC-MEC-03", "MON-24-04", "AUD-BT-05"].filter((s) => !csv.includes(s)).join(", ") || "ninguno"}` };
});

await run("TC-EXP-02", "CSV mantiene columnas con nombre que contiene coma", async (p, shot) => {
  await admin(p);
  await createProduct(p, { sku: "PIL-AA-12", name: "Pilas AA, paquete x4", category: "General", price: 12000, stock: 30, min: 10, location: "A-05" });
  // se crean 2 productos extra para que el producto con coma no quede entre los últimos 2 (ver TC-EXP-01)
  await createProduct(p, { sku: "AUX-1", name: "Relleno 1", category: "General", price: 1, stock: 1, min: 0, location: "Z" });
  await createProduct(p, { sku: "AUX-2", name: "Relleno 2", category: "General", price: 1, stock: 1, min: 0, location: "Z" });
  const csv = await exportCsv(p, `${OUT}/csv_TC-EXP-02.csv`);
  const line = csv.split("\n").find((l) => l.startsWith("PIL-AA-12")) || "";
  const naive = line.split(",").length;
  await showCsv(p, csv, "TC-EXP-02 — CSV con producto 'Pilas AA, paquete x4'", shot);
  const quoted = line.includes('"Pilas AA, paquete x4"');
  return { status: st(quoted), actual: `Línea exportada: ${line} → ${naive} columnas al separar por coma (deberían ser 7); nombre entre comillas: ${quoted ? "sí" : "no"}` };
});

await run("TC-NEG-01", "OUT mayor al stock debe rechazarse (MON-24-04 stock 3, OUT 10)", async (p, shot) => {
  await admin(p);
  const m = await movement(p, "MON-24-04", "OUT", 10, "Entrega laboratorio");
  const r = await row(p, "MON-24-04");
  await p.screenshot({ path: shot });
  return { status: st(r.stock === 3 && m.err), actual: `Respuesta: ${m.err ? "error " + m.err : "se registró sin error"}. Stock final: ${r.stock}, estado ${r.estado}` };
});

await run("TC-NEG-02", "SKU duplicado debe rechazarse (CAB-USB-01)", async (p) => {
  await admin(p);
  const res = await createProduct(p, { sku: "CAB-USB-01", name: "Cable USB-C 2m", category: "Accesorios", price: 22000, stock: 5, min: 2, location: "A-01" });
  await view(p, "products");
  const n = await p.locator("#products-table tbody tr", { hasText: "CAB-USB-01" }).count();
  return { status: st(n === 1 && res.err), actual: `Error mostrado: ${res.err || "ninguno"}. Filas con SKU CAB-USB-01: ${n}` };
});

await run("TC-NEG-03", "Precio negativo debe rechazarse (-5000)", async (p) => {
  await admin(p);
  const res = await createProduct(p, { sku: "NEG-PRE-13", name: "Marcador borrable", category: "General", price: -5000, stock: 10, min: 2, location: "E-01" });
  const r = await row(p, "NEG-PRE-13");
  return { status: st(!r && res.err), actual: r ? `Se creó con precio ${r.price}` : `Rechazado: ${res.err}` };
});

await run("TC-NEG-04", "Stock inicial negativo debe rechazarse (-10)", async (p) => {
  await admin(p);
  const res = await createProduct(p, { sku: "NEG-STK-14", name: "Resma papel carta", category: "General", price: 18000, stock: -10, min: 5, location: "E-02" });
  const r = await row(p, "NEG-STK-14");
  return { status: st(!r && res.err), actual: r ? `Se creó con stock ${r.stock} (estado ${r.estado})` : `Rechazado: ${res.err}` };
});

await run("TC-NEG-05", "Cantidad 0 en movimiento debe rechazarse", async (p, shot) => {
  await admin(p);
  const m = await movement(p, "CAB-USB-01", "IN", 0, "prueba cero");
  await p.screenshot({ path: shot });
  await p.keyboard.press("Escape");
  const r = await row(p, "CAB-USB-01");
  return { status: st(r.stock === 40 && (m.err || m.validity)), actual: `Bloqueado: "${m.err || m.validity}". Stock sigue en ${r.stock}` };
});

await run("TC-NEG-06", "Cantidad -1 en movimiento OUT debe rechazarse", async (p, shot) => {
  await admin(p);
  const m = await movement(p, "CAB-USB-01", "OUT", -1, "prueba negativo");
  await p.screenshot({ path: shot });
  await p.keyboard.press("Escape");
  const r = await row(p, "CAB-USB-01");
  return { status: st(r.stock === 40 && (m.err || m.validity)), actual: `Bloqueado: "${m.err || m.validity}". Stock sigue en ${r.stock}` };
});

await run("TC-NEG-07", "Producto sin SKU debe rechazarse", async (p) => {
  await admin(p);
  const res = await createProduct(p, { name: "Borrador de tablero", category: "General", price: 3500, stock: 20, min: 5, location: "E-03" });
  await view(p, "products");
  const n = await p.locator("#products-table tbody tr", { hasText: "Borrador de tablero" }).count();
  const sku = n ? (await p.locator("#products-table tbody tr", { hasText: "Borrador de tablero" }).locator("td.sku").textContent()) : null;
  return { status: st(n === 0 && res.err), actual: n ? `Se creó con SKU vacío ("${sku}")` : `Rechazado: ${res.err}` };
});

await run("TC-NEG-08", "Editar precio a negativo debe rechazarse", async (p) => {
  await admin(p);
  await view(p, "products");
  await p.locator("#products-table tbody tr", { hasText: "CAB-USB-01" }).getByRole("button", { name: "Editar" }).click();
  const dlg = p.locator("#product-dialog");
  await dlg.getByLabel("Precio (COP)").fill("-18900");
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await p.waitForTimeout(400);
  const r = await row(p, "CAB-USB-01");
  return { status: st(!r.price.startsWith("-")), actual: `Precio después de editar: ${r.price}` };
});

await run("TC-SEG-04", "XSS: nombre con <img src=x onerror=alert(1)> no debe ejecutarse", async (p, shot) => {
  await admin(p);
  await createProduct(p, { sku: "XSS-01", name: "<img src=x onerror=alert('XSS-StockPascual')>", category: "General", price: 1000, stock: 5, min: 1, location: "X" });
  await view(p, "products");
  const before = p.dialogs.length;
  await p.getByRole("button", { name: "+ Movimiento" }).click();
  await p.waitForTimeout(800);
  const alerts = p.dialogs.slice(before).filter((d) => d.startsWith("alert"));
  const imgs = await p.locator("#m-product img").count();
  await p.screenshot({ path: shot });
  return { status: st(alerts.length === 0 && imgs === 0), actual: `En Productos el nombre se ve como texto. Al abrir "+ Movimiento": alertas ejecutadas = ${alerts.length} (${alerts.join(" | ")}); etiquetas <img> inyectadas en el select = ${imgs}` };
});

await run("TC-INT-01", "Integridad: IN de 10 a TEC-MEC-03 sube el valor en $1.890.000 y +1 movimiento", async (p) => {
  await admin(p);
  const a = await metrics(p);
  await movement(p, "TEC-MEC-03", "IN", 10, "Compra");
  const b = await metrics(p);
  const n = (s) => Number(s.replace(/\D/g, ""));
  const dif = n(b["Valor inventario"]) - n(a["Valor inventario"]);
  return { status: st(dif === 1890000 && n(b["Movimientos"]) === n(a["Movimientos"]) + 1), actual: `Valor antes ${a["Valor inventario"]}, después ${b["Valor inventario"]} (diferencia $ ${dif.toLocaleString("es-CO")}, esperada $ 1.890.000). Movimientos ${a["Movimientos"]} → ${b["Movimientos"]}` };
});

await run("TC-INT-02", "Integridad: eliminar producto con movimientos no deja inconsistencias", async (p) => {
  await admin(p);
  const a = await metrics(p);
  await view(p, "products");
  await p.locator("#products-table tbody tr", { hasText: "CAB-USB-01" }).getByRole("button", { name: "Eliminar" }).click();
  await p.waitForTimeout(400);
  const b = await metrics(p);
  await view(p, "movements");
  const txt = await p.locator("#movements-table").innerText();
  const huerfanos = (txt.match(/\(producto eliminado\)/g) || []).length;
  return { status: st(huerfanos === 0), actual: `Movimientos en historial con "(producto eliminado)" y SKU "—": ${huerfanos}. Contador de movimientos del dashboard: ${a["Movimientos"]} → ${b["Movimientos"]} (sigue contando los del producto borrado)` };
});

await run("TC-INT-03", "Integridad: stock igual en Productos, selector de movimientos y CSV", async (p) => {
  await admin(p);
  await movement(p, "MOU-WL-02", "IN", 12, "Compra");
  const r = await row(p, "MOU-WL-02");
  await p.getByRole("button", { name: "+ Movimiento" }).click();
  const opt = await p.locator("#m-product option", { hasText: "MOU-WL-02" }).textContent();
  await p.locator("#movement-dialog").getByRole("button", { name: "Cancelar" }).click();
  const csv = await exportCsv(p, `${OUT}/csv_TC-INT-03.csv`);
  const line = csv.split("\n").find((l) => l.startsWith("MOU-WL-02"));
  const csvStock = Number(line.split(",")[4]);
  return { status: st(r.stock === 20 && opt.includes("stock: 20") && csvStock === 20), actual: `Productos: ${r.stock} | selector: "${opt}" | CSV: ${csvStock}` };
});

await run("TC-E2E-01", "E2E negocio: crear → IN 20 → OUT 17 → alerta → CSV", async (p, shot) => {
  await admin(p);
  await createProduct(p, { sku: "E2E-LAB-01", name: "Multímetro digital", category: "General", price: 85000, stock: 0, min: 5, location: "L-01" });
  await movement(p, "E2E-LAB-01", "IN", 20, "Compra laboratorio");
  await movement(p, "E2E-LAB-01", "OUT", 17, "Entrega laboratorio electrónica");
  const r = await row(p, "E2E-LAB-01");
  await view(p, "alerts");
  const enAlertas = (await p.locator("#alerts-table tbody td.sku").allTextContents()).includes("E2E-LAB-01");
  await p.screenshot({ path: `${CAP}/TC-E2E-01_alertas.png` });
  const csv = await exportCsv(p, `${OUT}/csv_TC-E2E-01.csv`);
  const enCsv = csv.includes("E2E-LAB-01");
  await showCsv(p, csv, "TC-E2E-01 — CSV después del flujo (6 productos en el sistema)", shot);
  return { status: st(r.stock === 3 && enAlertas && enCsv), actual: `Stock final ${r.stock} (esperado 3); aparece en Alertas: ${enAlertas ? "sí" : "no"}; aparece en CSV: ${enCsv ? "sí" : "no"}` };
});

await run("TC-UX-01", "Botón Cancelar cierra el formulario de nuevo producto vacío", async (p, shot) => {
  await admin(p);
  await p.getByRole("button", { name: "+ Producto" }).click();
  const dlg = p.locator("#product-dialog");
  await dlg.getByRole("button", { name: "Cancelar" }).click();
  await p.waitForTimeout(400);
  const open = await dlg.evaluate((e) => e.open);
  const msg = await dlg.getByLabel("Nombre").evaluate((e) => e.validationMessage);
  await p.screenshot({ path: shot });
  return { status: st(!open), actual: open ? `El modal sigue abierto; el navegador pide llenar Nombre ("${msg}")` : "El modal se cerró" };
});

await browser.close();
try { execSync("pkill -f 'node server.js'"); } catch {}
fs.writeFileSync(process.env.ONLY ? `${OUT}/resultados_reejecucion.json` : `${OUT}/resultados_ejecucion.json`, JSON.stringify({ fecha: new Date().toISOString(), results }, null, 2));
const c = (s) => results.filter((r) => r.status === s).length;
console.log(`\nTotal ${results.length} | PASS ${c("PASS")} | FAIL ${c("FAIL")} | BLOCKED ${c("BLOCKED")}`);

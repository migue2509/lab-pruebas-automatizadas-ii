// Sesión exploratoria — Misión A (integridad de stock) + verificaciones extra de permisos.
// Registra cada experimento con hora, dato y resultado observado.
// Uso: node scripts/exploracion_mision_a.mjs  (app recién iniciada en http://localhost:3080)
import { chromium } from "@playwright/test";
import fs from "node:fs";

const OUT = "../evidencias/paso4_ejecucion/exploracion";
fs.mkdirSync(OUT, { recursive: true });
const BASE = "http://localhost:3080";
const log = [];
const t0 = Date.now();
const note = (exp, dato, obs, candidato = "") => {
  const hora = new Date().toLocaleTimeString("es-CO", { timeZone: "America/Bogota" });
  log.push({ hora, exp, dato, obs, candidato });
  console.log(`[${hora}] ${exp} | ${dato} | ${obs} ${candidato ? "| BUG? " + candidato : ""}`);
};

async function api(path, { token, method = "GET", body } = {}) {
  const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text();
  let data; try { data = JSON.parse(txt); } catch { data = txt; }
  return { status: r.status, data };
}
const tok = async (u, p) => (await api("/api/login", { method: "POST", body: { username: u, password: p } })).data.token;
const A = await tok("admin", "Admin123!");
const O = await tok("operador", "Oper123!");
const stock = async (id) => (await api(`/api/products/${id}`, { token: A })).data.product.stock;
const mov = (id, type, quantity, token = A) => api("/api/movements", { token, method: "POST", body: { productId: id, type, quantity, reason: "exploración" } });

// Producto propio para no depender de la semilla
const P = (await api("/api/products", { token: A, method: "POST", body: { sku: "EXP-A-01", name: "Protoboard 830 puntos", category: "General", price: 12000, stock: 10, minStock: 3, location: "L-02" } })).data.product;
note("Preparación", "Crear EXP-A-01 stock 10, mín 3, precio 12000", `Creado id ${P.id}, stock ${P.stock}`);

let r = await mov(P.id, "OUT", 1); note("OUT de 1", "stock 10", `HTTP ${r.status}, stock ${await stock(P.id)}`);
r = await mov(P.id, "OUT", 9); note("OUT igual al stock", "stock 9, OUT 9", `HTTP ${r.status}, stock ${await stock(P.id)}`);
r = await mov(P.id, "OUT", 1); note("OUT de 1 con stock 0", "stock 0", `HTTP ${r.status}, stock ${await stock(P.id)}`, (await stock(P.id)) < 0 ? "Stock negativo con stock 0 (mismo defecto que TC-NEG-01)" : "");
r = await mov(P.id, "IN", 1); note("IN para recuperar", "IN 1", `stock ${await stock(P.id)}`);
r = await mov(P.id, "ADJUST", 10); note("ADJUST a 10 (conteo físico 10)", `stock antes 0`, `stock ${await stock(P.id)}`, "Con stock 0 el ADJUST parece correcto; solo se nota el error cuando el stock no es 0");
r = await mov(P.id, "ADJUST", 4); note("ADJUST por debajo del stock", "stock 10, conteo 4", `stock ${await stock(P.id)} (esperado 4)`, "ADJUST suma");
r = await mov(P.id, "ADJUST", 0); note("ADJUST a 0 (conteo físico vacío)", "quantity 0", `HTTP ${r.status} ${JSON.stringify(r.data.error || "")}; stock ${await stock(P.id)}`, r.status >= 400 ? "No se puede registrar un conteo físico de 0" : "");
r = await mov(P.id, "IN", 2.5); note("IN decimal vía API", "quantity 2.5", `HTTP ${r.status}, stock ${await stock(P.id)}`, Number.isInteger(await stock(P.id)) ? "" : "Acepta cantidades decimales en unidades (API)");
r = await mov(P.id, "IN", ""); note("Cantidad vacía vía API", 'quantity ""', `HTTP ${r.status} ${r.data.error || ""}`);
r = await mov(P.id, "IN", 999999999); note("Cantidad extrema", "IN 999999999", `HTTP ${r.status}, stock ${await stock(P.id)}`);
r = await mov(P.id, "OUT", 5, O); note("OUT desde operador", "token operador, OUT 5", `HTTP ${r.status}, user ${r.data.movement?.user}`);
r = await mov(P.id, "ADJUST", 7, O); note("ADJUST desde operador", "token operador, ADJUST 7", `HTTP ${r.status}, stock ${await stock(P.id)}`, "El operador puede hacer ajustes (permitido por RF-04, pero es una pregunta para el negocio)");
r = await mov("no-existe", "IN", 1); note("Producto inexistente", "productId no-existe", `HTTP ${r.status} ${r.data.error}`);
r = await mov(P.id, "SALIDA", 1); note("Tipo inválido", "type SALIDA", `HTTP ${r.status} ${r.data.error}`);
r = await mov(P.id, "out", 1); note("Tipo en minúsculas", "type out", `HTTP ${r.status} (lo acepta y lo convierte a OUT)`);

// Extra (misión C, verificación rápida de permisos)
r = await api("/api/products", { token: O, method: "POST", body: { sku: "OP-01", name: "x", price: 1 } }); note("Operador crea producto por API", "POST /api/products", `HTTP ${r.status} ${r.data.error || ""}`);
r = await api(`/api/products/${P.id}`, { token: O, method: "PUT", body: { price: 1 } }); note("Operador edita precio por API", "PUT price 1", `HTTP ${r.status} ${r.data.error || ""}`);
r = await api(`/api/products/${P.id}`, { token: O, method: "DELETE" }); note("Operador elimina por API", "DELETE", `HTTP ${r.status} ${r.data.error || ""}`);
r = await api("/api/products"); note("API sin token", "GET /api/products", `HTTP ${r.status} ${r.data.error || ""}`);

// Token después de cerrar sesión (UI): el logout solo borra localStorage
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await page.goto(BASE);
await page.getByLabel("Usuario").fill("operador");
await page.getByLabel("Contraseña").fill("Oper123!");
await page.getByRole("button", { name: "Ingresar" }).click();
await page.locator(".metric").first().waitFor();
const uiTok = await page.evaluate(() => localStorage.getItem("sp_token"));
await page.getByRole("button", { name: "Cerrar sesión" }).click();
r = await api("/api/me", { token: uiTok });
note("Token tras cerrar sesión", "token del operador después de 'Cerrar sesión'", `GET /api/me → HTTP ${r.status} ${JSON.stringify(r.data.user || r.data)}`, r.status === 200 ? "La sesión sigue válida en el servidor después de cerrar sesión" : "");
await browser.close();

// Valores de producto extremos
r = await api("/api/products", { token: A, method: "POST", body: { sku: "EXP-A-02", name: "Precio vacío", price: "", stock: 1, minStock: -5 } });
note("Precio vacío y stock mínimo -5", 'price "" minStock -5', `HTTP ${r.status}, price ${r.data.product?.price}, minStock ${r.data.product?.minStock}`, "Acepta stock mínimo negativo y precio vacío → 0");
r = await api("/api/products", { token: A, method: "POST", body: { sku: "EXP-A-03", name: "Precio texto", price: "abc", stock: "diez" } });
note("Precio y stock como texto", 'price "abc", stock "diez"', `HTTP ${r.status}, price ${r.data.product?.price}, stock ${r.data.product?.stock}`, "Acepta valores no numéricos (quedan null/NaN)");
const d = await api("/api/dashboard", { token: A });
note("Dashboard después de NaN", "GET /api/dashboard", `inventoryValue ${d.data.metrics.inventoryValue}`, d.data.metrics.inventoryValue === null ? "Un solo producto con precio inválido daña el valor total del inventario" : "");

const min = ((Date.now() - t0) / 60000).toFixed(1);
fs.writeFileSync(`${OUT}/bitacora_exploracion.json`, JSON.stringify({ inicio: new Date(t0).toISOString(), duracion_script_min: min, log }, null, 2));
console.log(`Duración del script: ${min} min`);

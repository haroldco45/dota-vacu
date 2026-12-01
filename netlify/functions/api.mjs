// API compartida: App de Vacunadores + App Admin (Yorjan)
// Ciclo II de vacunación 2026 — Bajo Cauca (Asogauca / Fedegán)
// Vibras Positivas HM — Derechos reservados
import crypto from "node:crypto";

const TZ = "America/Bogota";

// ---------- almacenamiento ----------
let _store;
async function store() {
  if (_store) return _store;
  if (process.env.LOCAL_BLOBS) {
    // modo pruebas: guarda en una carpeta local
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const dir = process.env.LOCAL_BLOBS;
    await fs.mkdir(dir, { recursive: true });
    const f = (k) => path.join(dir, encodeURIComponent(k));
    _store = {
      async get(k) { try { return JSON.parse(await fs.readFile(f(k), "utf8")); } catch { return null; } },
      async setJSON(k, v) { await fs.writeFile(f(k), JSON.stringify(v)); },
      async delete(k) { try { await fs.unlink(f(k)); } catch {} },
      async list({ prefix }) {
        const names = (await fs.readdir(dir)).map(decodeURIComponent).filter((n) => n.startsWith(prefix));
        return { blobs: names.map((key) => ({ key })) };
      },
    };
  } else {
    // En Netlify se abre el almacén en CADA consulta: el permiso de Blobs vence a los
    // pocos minutos y no se puede reutilizar entre visitas.
    const { getStore } = await import("@netlify/blobs");
    const s = getStore({ name: "vacunacion-bajo-cauca", consistency: "strong" });
    return {
      get: (k) => s.get(k, { type: "json" }),
      setJSON: (k, v) => s.setJSON(k, v),
      delete: (k) => s.delete(k),
      list: (o) => s.list(o),
    };
  }
  return _store;
}

const now = () => new Date().toISOString();
const id = (p) => p + "-" + Date.now().toString(36) + crypto.randomBytes(3).toString("hex");
const hash = (pin, salt) => crypto.createHash("sha256").update(salt + ":" + pin).digest("hex");
const clean = (s, n = 120) => String(s ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const num = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : 0; };

class Fallo extends Error { constructor(m, c = 400) { super(m); this.code = c; } }

// ---------- datos base ----------
// Catálogo: SOLO las jeringas Lhaura y sus repuestos, según las láminas que mandó la
// coordinación (Lhaura-Vet). Cada producto lleva su referencia y su número de pieza.
const CATALOGO_VERSION = 3;
const MF = "Repuestos jeringa Metal Flex × 50";
const FX = "Repuestos jeringa Lhaura Flex";
const JE = "Jeringas Lhaura";
const CATALOGO_INICIAL = [
  // [nombre, categoría, unidad, ¿se devuelve?, foto, referencia, pieza]
  ["Jeringa tipo pistola × 50 cc Metal Flex – Sencilla", JE, "unidad", true, "partes/metalflex-0", "10807", ""],
  ["Jeringa tipo pistola × 50 cc Metal Flex – Completa", JE, "unidad", true, "partes/metalflex-0", "10810", ""],
  ["Empate luer lock Metal Flex", MF, "unidad", false, "partes/metalflex-1", "11096", "1"],
  ["Empaque empate Metal Flex", MF, "unidad", false, "partes/metalflex-2", "110115", "2"],
  ["Cilindro Metal Flex", MF, "unidad", false, "partes/metalflex-3", "11010", "3"],
  ["Pistón jeringa pistola Metal Flex", MF, "unidad", false, "partes/metalflex-4", "11087", "4"],
  ["Empaque pistón Metal Flex", MF, "unidad", false, "partes/metalflex-5", "11011", "5"],
  ["Felpa lubricación Metal Flex", MF, "unidad", false, "partes/metalflex-6", "110245", "6"],
  ["Tuerca casquillo guía pistola", MF, "unidad", false, "partes/metalflex-7", "11012", "7"],
  ["Empuñadura fija pistola", MF, "unidad", false, "partes/metalflex-8", "11013", "8"],
  ["Casquillo guía pistola", MF, "unidad", false, "partes/metalflex-9", "11014", "9"],
  ["O ring nitrilo 011", MF, "unidad", false, "partes/metalflex-10", "110132", "10"],
  ["Dosificador estriado pistola", MF, "unidad", false, "partes/metalflex-11", "11016", "11"],
  ["Estrella dosificadora pistola", MF, "unidad", false, "partes/metalflex-12", "11017", "12"],
  ["Chapola pistola", MF, "unidad", false, "partes/metalflex-13", "11018", "13"],
  ["Tornillo central pistola", MF, "unidad", false, "partes/metalflex-14", "11019", "14"],
  ["Resorte central L-9", MF, "unidad", false, "partes/metalflex-15", "11020", "15"],
  ["Empuñadura móvil pistola", MF, "unidad", false, "partes/metalflex-16", "11021", "16"],
  ["Resorte de uña L-13", MF, "unidad", false, "partes/metalflex-17", "11022", "17"],
  ["Eje de uña pistola", MF, "unidad", false, "partes/metalflex-18", "11023", "18"],
  ["Uña impulsadora pistola", MF, "unidad", false, "partes/metalflex-19", "11024", "19"],
  ["Extensión flexible", MF, "unidad", false, "partes/lamina-metalflex", "11055", ""],
  ["Tensilato", MF, "unidad", false, "partes/lamina-metalflex", "11025", ""],
  ["Empate luer lock Flex", FX, "unidad", false, "partes/flex-1", "11001", "1"],
  ["Empaque empate luer lock Flex", FX, "unidad", false, "partes/flex-2", "11002", "2"],
  ["Cilindro Lhaura Flex × 10", FX, "unidad", false, "partes/flex-3", "11003", "3"],
  ["Cilindro Lhaura Flex × 20", FX, "unidad", false, "partes/flex-3", "11015", "3"],
  ["Cilindro Lhaura Flex × 30", FX, "unidad", false, "partes/flex-3", "110381", "3"],
  ["Cilindro Lhaura Flex × 50", FX, "unidad", false, "partes/flex-3", "11067", "3"],
  ["Empaque pistón Flex × 10", FX, "unidad", false, "partes/flex-4", "11004", "4"],
  ["Empaque pistón Flex × 20", FX, "unidad", false, "partes/flex-4", "11063", "4"],
  ["Empaque pistón Flex × 50 / 30", FX, "unidad", false, "partes/flex-4", "11068", "4"],
  ["Pistón metálico × 10", FX, "unidad", false, "partes/flex-5", "11005", "5"],
  ["Pistón metálico × 20", FX, "unidad", false, "partes/flex-5", "110119", "5"],
  ["Pistón Flex × 50 / 30", FX, "unidad", false, "partes/flex-5", "11069", "5"],
  ["Dosificador Flex × 10", FX, "unidad", false, "partes/flex-6", "11008", "6"],
  ["Dosificador Flex × 20", FX, "unidad", false, "partes/flex-6", "11066", "6"],
  ["Dosificador Flex × 30", FX, "unidad", false, "partes/flex-6", "110382", "6"],
  ["Dosificador Flex × 50", FX, "unidad", false, "partes/flex-6", "11071", "6"],
  ["Tapa Flex × 10", FX, "unidad", false, "partes/flex-7", "11006", "7"],
  ["Tapa Flex × 20", FX, "unidad", false, "partes/flex-7", "11065", "7"],
  ["Tapa Flex × 50 / 30", FX, "unidad", false, "partes/flex-7", "11070", "7"],
  ["Tuerca dosificadora Flex", FX, "unidad", false, "partes/flex-8", "11007", "8"],
  ["Chapola Flex", FX, "unidad", false, "partes/flex-9", "11009", "9"],
];
const nuevoProd = ([nombre, categoria, unidad, retornable, foto, ref, pieza]) => ({
  id: "r" + ref, nombre, categoria, unidad, retornable, foto, ref, pieza, stock: 0, minimo: 0, activo: true,
});
async function getInv(s) {
  let inv = await s.get("inv");
  if (!inv || ((await s.get("catv")) || {}).v !== CATALOGO_VERSION) {
    // Versión 3: el inventario queda SOLO con las jeringas y repuestos Lhaura de las láminas.
    // Si ya había existencias cargadas de alguno de estos productos (misma referencia), se conservan.
    const antes = new Map((inv || []).filter((p) => p.ref).map((p) => [p.ref, p]));
    inv = CATALOGO_INICIAL.map((c) => {
      const p = nuevoProd(c), viejo = antes.get(p.ref);
      if (viejo) Object.assign(p, { stock: viejo.stock, minimo: viejo.minimo, activo: viejo.activo });
      return p;
    });
    await s.setJSON("inv", inv);
    await s.setJSON("catv", { v: CATALOGO_VERSION });
  }
  return inv;
}
async function getCfg(s) {
  let c = await s.get("config");
  if (!c) {
    c = { secreto: crypto.randomBytes(24).toString("hex"), whatsapp: "", coordinador: "Yorjan", aprobacionAutomatica: false, avisos: [] };
    await s.setJSON("config", c);
  }
  return c;
}
async function listar(s, prefix) {
  const { blobs } = await s.list({ prefix });
  const out = await Promise.all(blobs.map((b) => s.get(b.key)));
  return out.filter(Boolean);
}
async function movimiento(s, m) {
  const k = "mov/" + Date.now().toString(36) + crypto.randomBytes(2).toString("hex");
  await s.setJSON(k, { ...m, fecha: now() });
}

const disponibilidad = (p) => (p.stock <= 0 ? "agotado" : p.stock <= Math.max(p.minimo, 0) ? "poco" : "disponible");
const publicoVac = (v) => ({ id: v.id, nombre: v.nombre, cedula: v.cedula, celular: v.celular, municipio: v.municipio, vereda: v.vereda, certificado: v.certificado, estado: v.estado, creado: v.creado, equipos: v.equipos || {} });

// ---------- autenticación ----------
function tokenAdmin(cfg) {
  const ts = Date.now();
  const firma = crypto.createHmac("sha256", cfg.secreto).update("admin:" + ts).digest("hex");
  return ts + "." + firma;
}
function verAdmin(cfg, tok) {
  const [ts, firma] = String(tok || "").split(".");
  if (!ts || !firma) throw new Fallo("Sesión de administrador no válida", 401);
  const ok = crypto.createHmac("sha256", cfg.secreto).update("admin:" + ts).digest("hex");
  if (ok.length !== firma.length || !crypto.timingSafeEqual(Buffer.from(ok), Buffer.from(firma))) throw new Fallo("Sesión de administrador no válida", 401);
  if (Date.now() - Number(ts) > 1000 * 60 * 60 * 24 * 30) throw new Fallo("La sesión venció, ingrese de nuevo", 401);
}
async function verVac(s, b) {
  const ced = clean(b.cedula, 20).replace(/\D/g, "");
  const v = await s.get("vac/" + ced);
  if (!v || !b.token || v.token !== b.token) throw new Fallo("Sesión no válida, ingrese de nuevo", 401);
  return v;
}

// ---------- acciones ----------
const acciones = {
  // ===== públicas =====
  async inicio(s) {
    const [inv, cfg] = await Promise.all([getInv(s), getCfg(s)]);
    return {
      catalogo: inv.filter((p) => p.activo).map((p) => ({ id: p.id, nombre: p.nombre, categoria: p.categoria, unidad: p.unidad, foto: p.foto, ref: p.ref || "", pieza: p.pieza || "", retornable: p.retornable, disponibilidad: disponibilidad(p) })),
      avisos: (cfg.avisos || []).slice(0, 12),
      coordinador: cfg.coordinador,
      whatsapp: cfg.whatsapp,
      hora: now(),
    };
  },

  async registrar(s, b) {
    const cedula = clean(b.cedula, 20).replace(/\D/g, "");
    const nombre = clean(b.nombre, 80);
    const celular = clean(b.celular, 20).replace(/\D/g, "");
    const pin = String(b.pin || "");
    if (cedula.length < 5) throw new Fallo("Escriba una cédula válida");
    if (nombre.length < 5) throw new Fallo("Escriba su nombre completo");
    if (celular.length < 10) throw new Fallo("Escriba un celular de 10 dígitos");
    if (!/^\d{4,6}$/.test(pin)) throw new Fallo("La clave debe tener de 4 a 6 números");
    if (await s.get("vac/" + cedula)) throw new Fallo("Esa cédula ya está registrada. Use Ingresar.");
    const cfg = await getCfg(s);
    const salt = crypto.randomBytes(8).toString("hex");
    const v = {
      id: cedula, cedula, nombre, celular,
      municipio: clean(b.municipio, 40), vereda: clean(b.vereda, 80), certificado: clean(b.certificado, 40),
      salt, pinHash: hash(pin, salt), token: crypto.randomBytes(18).toString("hex"),
      estado: cfg.aprobacionAutomatica ? "activo" : "pendiente", creado: now(), equipos: {},
    };
    await s.setJSON("vac/" + cedula, v);
    return { token: v.token, vacunador: publicoVac(v) };
  },

  async ingresar(s, b) {
    const cedula = clean(b.cedula, 20).replace(/\D/g, "");
    const v = await s.get("vac/" + cedula);
    if (!v || v.pinHash !== hash(String(b.pin || ""), v.salt)) throw new Fallo("Cédula o clave incorrecta", 401);
    v.token = crypto.randomBytes(18).toString("hex");
    await s.setJSON("vac/" + cedula, v);
    return { token: v.token, vacunador: publicoVac(v) };
  },

  // ===== vacunador =====
  async yo(s, b) {
    const v = await verVac(s, b);
    const peds = (await listar(s, "ped/")).filter((p) => p.vacunadorId === v.id).sort((a, z) => z.creado.localeCompare(a.creado));
    return { vacunador: publicoVac(v), pedidos: peds };
  },

  async pedir(s, b) {
    const v = await verVac(s, b);
    if (v.estado !== "activo") throw new Fallo("Su registro todavía no está aprobado por la coordinación");
    const inv = await getInv(s);
    const items = (Array.isArray(b.items) ? b.items : []).map((it) => {
      const p = inv.find((x) => x.id === it.id && x.activo);
      const cantidad = num(it.cantidad);
      if (!p || cantidad <= 0 || cantidad > 999) return null;
      return { id: p.id, nombre: p.nombre, ref: p.ref || "", unidad: p.unidad, cantidad, entregado: 0 };
    }).filter(Boolean);
    if (!items.length) throw new Fallo("Agregue al menos un producto al pedido");
    const p = {
      id: id("PED"), vacunadorId: v.id, vacunador: v.nombre, celular: v.celular, municipio: v.municipio, vereda: v.vereda,
      items, urgencia: b.urgencia === "urgente" ? "urgente" : "normal", entrega: clean(b.entrega, 120), nota: clean(b.nota, 400),
      estado: "pendiente", creado: now(), historial: [{ estado: "pendiente", fecha: now(), por: v.nombre }],
    };
    await s.setJSON("ped/" + p.id, p);
    return { pedido: p };
  },

  async cancelar(s, b) {
    const v = await verVac(s, b);
    const p = await s.get("ped/" + clean(b.pedidoId, 60));
    if (!p || p.vacunadorId !== v.id) throw new Fallo("Pedido no encontrado", 404);
    if (p.estado !== "pendiente") throw new Fallo("Solo se puede cancelar un pedido pendiente");
    p.estado = "cancelado"; p.historial.push({ estado: "cancelado", fecha: now(), por: v.nombre });
    await s.setJSON("ped/" + p.id, p);
    return { pedido: p };
  },

  // ===== admin =====
  async admin_estado(s) {
    const cfg = await getCfg(s);
    return { configurado: !!(process.env.ADMIN_PIN || cfg.adminHash) };
  },

  async admin_login(s, b) {
    const cfg = await getCfg(s);
    const pin = String(b.pin || "");
    if (process.env.ADMIN_PIN) {
      if (pin !== process.env.ADMIN_PIN) throw new Fallo("Clave incorrecta", 401);
    } else if (cfg.adminHash) {
      if (hash(pin, cfg.secreto) !== cfg.adminHash) throw new Fallo("Clave incorrecta", 401);
    } else {
      if (!/^\d{6,10}$/.test(pin)) throw new Fallo("Cree una clave de 6 a 10 números");
      cfg.adminHash = hash(pin, cfg.secreto);
      await s.setJSON("config", cfg);
    }
    return { token: tokenAdmin(cfg) };
  },

  async admin_todo(s) {
    const [inv, cfg, vacs, peds, movs] = await Promise.all([getInv(s), getCfg(s), listar(s, "vac/"), listar(s, "ped/"), listar(s, "mov/")]);
    return {
      inventario: inv,
      vacunadores: vacs.map(publicoVac).sort((a, z) => z.creado.localeCompare(a.creado)),
      pedidos: peds.sort((a, z) => z.creado.localeCompare(a.creado)),
      movimientos: movs.sort((a, z) => z.fecha.localeCompare(a.fecha)).slice(0, 300),
      config: { whatsapp: cfg.whatsapp, coordinador: cfg.coordinador, aprobacionAutomatica: cfg.aprobacionAutomatica, avisos: cfg.avisos || [] },
      hora: now(),
    };
  },

  async admin_vac_estado(s, b) {
    const v = await s.get("vac/" + clean(b.id, 20));
    if (!v) throw new Fallo("Vacunador no encontrado", 404);
    if (!["activo", "pendiente", "inactivo"].includes(b.estado)) throw new Fallo("Estado no válido");
    v.estado = b.estado;
    await s.setJSON("vac/" + v.id, v);
    return { vacunador: publicoVac(v) };
  },

  async admin_vac_clave(s, b) {
    const v = await s.get("vac/" + clean(b.id, 20));
    if (!v) throw new Fallo("Vacunador no encontrado", 404);
    if (!/^\d{4,6}$/.test(String(b.pin || ""))) throw new Fallo("La clave debe tener de 4 a 6 números");
    v.salt = crypto.randomBytes(8).toString("hex"); v.pinHash = hash(String(b.pin), v.salt); v.token = "";
    await s.setJSON("vac/" + v.id, v);
    return { ok: true };
  },

  async admin_prod_guardar(s, b) {
    const inv = await getInv(s);
    const d = b.producto || {};
    const nombre = clean(d.nombre, 90);
    if (nombre.length < 3) throw new Fallo("Escriba el nombre del producto");
    let p = inv.find((x) => x.id === d.id);
    if (!p) {
      p = { id: "p" + Date.now().toString(36), stock: 0, activo: true };
      inv.push(p);
      if (num(d.stock) > 0) { p.stock = num(d.stock); await movimiento(s, { producto: nombre, tipo: "entrada", cantidad: p.stock, nota: "Stock inicial" }); }
    }
    Object.assign(p, { nombre, categoria: clean(d.categoria, 40) || "Otros", unidad: clean(d.unidad, 20) || "unidad", ref: clean(d.ref, 20), pieza: clean(d.pieza, 6), minimo: Math.max(0, num(d.minimo)), retornable: !!d.retornable, foto: clean(d.foto, 40) || "partes/lamina-metalflex", activo: d.activo !== false });
    await s.setJSON("inv", inv);
    return { inventario: inv };
  },

  async admin_prod_borrar(s, b) {
    const inv = (await getInv(s)).filter((x) => x.id !== b.id);
    await s.setJSON("inv", inv);
    return { inventario: inv };
  },

  async admin_stock(s, b) {
    const inv = await getInv(s);
    const p = inv.find((x) => x.id === b.id);
    if (!p) throw new Fallo("Producto no encontrado", 404);
    const c = num(b.cantidad);
    if (b.tipo === "entrada") p.stock += Math.abs(c);
    else if (b.tipo === "salida") p.stock = Math.max(0, p.stock - Math.abs(c));
    else if (b.tipo === "ajuste") p.stock = Math.max(0, c);
    else throw new Fallo("Tipo de movimiento no válido");
    await s.setJSON("inv", inv);
    await movimiento(s, { producto: p.nombre, tipo: b.tipo, cantidad: c, stock: p.stock, nota: clean(b.nota, 200) });
    return { inventario: inv };
  },

  async admin_pedido(s, b) {
    const p = await s.get("ped/" + clean(b.id, 60));
    if (!p) throw new Fallo("Pedido no encontrado", 404);
    const nuevo = b.estado;
    const flujo = { pendiente: ["aprobado", "despachado", "rechazado"], aprobado: ["despachado", "rechazado"], despachado: ["entregado"], entregado: [], rechazado: [], cancelado: [] };
    if (!(flujo[p.estado] || []).includes(nuevo)) throw new Fallo(`No se puede pasar de ${p.estado} a ${nuevo}`);
    let inv;
    if (nuevo === "despachado") {
      inv = await getInv(s);
      const ent = b.entregas || {};
      const faltan = [];
      for (const it of p.items) {
        const cant = Math.max(0, Math.min(it.cantidad, ent[it.id] !== undefined ? num(ent[it.id]) : it.cantidad));
        const prod = inv.find((x) => x.id === it.id);
        if (prod && prod.stock < cant) faltan.push(`${prod.nombre} (hay ${prod.stock})`);
        // si se despacha "con lo que hay", nunca se entrega más de lo que existe
        it.entregado = prod ? Math.min(cant, prod.stock) : 0;
      }
      if (faltan.length && !b.forzar) throw new Fallo("No alcanza el inventario: " + faltan.join(", "));
      const v = await s.get("vac/" + p.vacunadorId);
      for (const it of p.items) {
        const prod = inv.find((x) => x.id === it.id);
        if (!prod || !it.entregado) continue;
        prod.stock = Math.max(0, prod.stock - it.entregado);
        await movimiento(s, { producto: prod.nombre, tipo: "salida", cantidad: it.entregado, stock: prod.stock, nota: `Pedido ${p.id} – ${p.vacunador}` });
        if (prod.retornable && v) { v.equipos = v.equipos || {}; v.equipos[prod.id] = (v.equipos[prod.id] || 0) + it.entregado; }
      }
      await s.setJSON("inv", inv);
      if (v) await s.setJSON("vac/" + v.id, v);
    }
    p.estado = nuevo;
    if (b.nota) p.respuesta = clean(b.nota, 300);
    p.historial.push({ estado: nuevo, fecha: now(), por: "Coordinación", nota: clean(b.nota, 300) });
    await s.setJSON("ped/" + p.id, p);
    return { pedido: p, inventario: inv };
  },

  async admin_devolucion(s, b) {
    const v = await s.get("vac/" + clean(b.vacId, 20));
    const inv = await getInv(s);
    const prod = inv.find((x) => x.id === b.prodId);
    if (!v || !prod) throw new Fallo("Datos no encontrados", 404);
    const tiene = (v.equipos || {})[prod.id] || 0;
    const c = Math.min(tiene, Math.abs(num(b.cantidad)));
    if (c <= 0) throw new Fallo("Ese vacunador no tiene ese equipo");
    v.equipos[prod.id] = tiene - c;
    if (b.danado) { await movimiento(s, { producto: prod.nombre, tipo: "baja", cantidad: c, stock: prod.stock, nota: `Devuelto dañado por ${v.nombre}` }); }
    else { prod.stock += c; await movimiento(s, { producto: prod.nombre, tipo: "devolución", cantidad: c, stock: prod.stock, nota: `Devuelto por ${v.nombre}` }); }
    await s.setJSON("inv", inv); await s.setJSON("vac/" + v.id, v);
    return { inventario: inv, vacunador: publicoVac(v) };
  },

  async admin_config(s, b) {
    const cfg = await getCfg(s);
    const c = b.config || {};
    if (c.whatsapp !== undefined) cfg.whatsapp = clean(c.whatsapp, 15).replace(/\D/g, "");
    if (c.coordinador !== undefined) cfg.coordinador = clean(c.coordinador, 60);
    if (c.aprobacionAutomatica !== undefined) cfg.aprobacionAutomatica = !!c.aprobacionAutomatica;
    if (Array.isArray(c.avisos)) cfg.avisos = c.avisos.slice(0, 30).map((a) => ({ id: a.id || id("AV"), titulo: clean(a.titulo, 100), texto: clean(a.texto, 600), fecha: a.fecha || now() }));
    await s.setJSON("config", cfg);
    return { config: { whatsapp: cfg.whatsapp, coordinador: cfg.coordinador, aprobacionAutomatica: cfg.aprobacionAutomatica, avisos: cfg.avisos } };
  },
};

export async function manejar(body) {
  const s = await store();
  const fn = acciones[body?.accion];
  if (!fn) throw new Fallo("Acción no válida", 404);
  if (body.accion.startsWith("admin_") && !["admin_login", "admin_estado"].includes(body.accion)) verAdmin(await getCfg(s), body.adminToken);
  return fn(s, body);
}

export default async (req) => {
  const h = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  if (req.method !== "POST") return new Response(JSON.stringify({ ok: true, servicio: "vacunadores-bajo-cauca", hora: new Date().toLocaleString("es-CO", { timeZone: TZ }) }), { headers: h });
  try {
    const body = await req.json();
    const data = await manejar(body);
    return new Response(JSON.stringify({ ok: true, ...data }), { headers: h });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: e.message || "Error" }), { status: e.code || 500, headers: h });
  }
};

export const config = { path: "/api" };

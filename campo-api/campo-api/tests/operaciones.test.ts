import assert from "node:assert/strict";
import { after, test } from "node:test";
import express from "express";
import { Prisma } from "@prisma/client";
import campos from "../src/routes/campos.routes.js";
import cosechas from "../src/routes/cosechas.routes.js";
import insumos from "../src/routes/insumos.routes.js";
import cereal from "../src/routes/cereal.routes.js";
import servicios from "../src/routes/servicios.routes.js";
import remitos from "../src/routes/remitos.routes.js";
import cheques from "../src/routes/cheques.routes.js";
import { errorHandler } from "../src/middleware/error.js";
import { prisma } from "../src/lib/prisma.js";

const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.usuario = { id: "usuario", nombre: "Prueba", rol: "ADMIN" };
  next();
});
app.use("/campos", campos);
app.use("/cosechas", cosechas);
app.use("/insumos", insumos);
app.use("/cereal", cereal);
app.use("/servicios", servicios);
app.use("/remitos", remitos);
app.use("/cheques", cheques);
app.use(errorHandler);
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const address = server.address();
if (!address || typeof address === "string") throw new Error("No se pudo iniciar el servidor de prueba");
const base = `http://127.0.0.1:${address.port}`;
after(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  await prisma.$disconnect();
});

async function request(path: string, method: string, body: unknown) {
  const res = await fetch(base + path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, data: res.status === 204 ? null : await res.json() };
}

function replace(t: any, target: any, key: string, value: any) {
  const original = target[key];
  target[key] = value;
  t.after(() => { target[key] = original; });
}

test("guarda los productos del remito sin alterar su importe", async (t) => {
  const create = t.mock.fn(async (args: any) => ({ id: "r", ...args.data }));
  const audit = t.mock.fn(async () => ({}));
  replace(t, prisma, "$transaction", async (fn: any) => fn({ remito: { create }, auditoria: { create: audit } }));
  const body = { tipo: "COMPRA", numero: "0001-00000001", fecha: "2026-01-01", terceroId: "t", importe: "150.00", productos: [" Semilla ", "Fertilizante"] };
  assert.equal((await request("/remitos", "POST", body)).status, 201);
  const data = (create.mock.calls[0].arguments[0] as any).data;
  assert.equal(data.importe.toString(), "150");
  assert.deepEqual(data.productos.create, [{ descripcion: "Semilla", posicion: 0 }, { descripcion: "Fertilizante", posicion: 1 }]);
  assert.equal(audit.mock.callCount(), 1);
  assert.equal((await request("/remitos", "POST", { ...body, productos: ["  "] })).status, 400);
  const { productos: _productos, ...anterior } = body;
  assert.equal((await request("/remitos", "POST", anterior)).status, 201);
  assert.deepEqual((create.mock.calls[1].arguments[0] as any).data.productos.create, []);
});

test("permite completar o vaciar los productos de un remito anterior", async (t) => {
  const update = t.mock.fn(async () => ({ id: "r", productos: [] }));
  replace(t, prisma, "$transaction", async (fn: any) => fn({ remito: { update }, auditoria: { create: async () => ({}) } }));
  assert.equal((await request("/remitos/r/productos", "PATCH", { productos: ["Maíz"] })).status, 200);
  assert.deepEqual((update.mock.calls[0].arguments[0] as any).data.productos.create, [{ descripcion: "Maíz", posicion: 0 }]);
  assert.equal((await request("/remitos/r/productos", "PATCH", { productos: [] })).status, 200);
  assert.deepEqual((update.mock.calls[1].arguments[0] as any).data.productos, { deleteMany: {}, create: [] });
});

test("guarda o quita el destinatario sin modificar el estado del cheque", async (t) => {
  const update = t.mock.fn(async () => ({ id: "c" }));
  const audit = t.mock.fn(async () => ({}));
  replace(t, prisma, "$transaction", async (fn: any) => fn({ cheque: { update }, auditoria: { create: audit } }));
  assert.equal((await request("/cheques/c/destinatario", "PATCH", { destinatario: " Proveedor " })).status, 200);
  assert.deepEqual((update.mock.calls[0].arguments[0] as any).data, { destinatario: "Proveedor" });
  assert.equal((await request("/cheques/c/destinatario", "PATCH", { destinatario: null })).status, 200);
  assert.equal((await request("/cheques/c/destinatario", "PATCH", { destinatario: " " })).status, 400);
  assert.equal(audit.mock.callCount(), 2);
});

test("registra destinatario al crear un cheque sin alterar el estado predeterminado", async (t) => {
  const create = t.mock.fn(async (args: any) => ({ id: "c", ...args.data }));
  replace(t, prisma.cheque, "create", create);
  replace(t, prisma.auditoria, "create", async () => ({}));
  const body = { tipo: "TERCERO", numero: "1", banco: "A", importe: "15.00", fechaEmision: "2026-01-01", fechaPago: "2026-02-01", destinatario: " Proveedor ", ingresoRegistrado: false };
  assert.equal((await request("/cheques", "POST", body)).status, 201);
  const data = (create.mock.calls[0].arguments[0] as any).data;
  assert.equal(data.destinatario, "Proveedor");
  assert.equal(data.estado, "EN_CARTERA");
  assert.equal(data.ingresoRegistrado, false);
});

test("registra y revierte el ingreso sin cambiar el estado financiero", async (t) => {
  const update = t.mock.fn(async (args: any) => ({ id: "c", ...args.data }));
  const audit = t.mock.fn(async () => ({}));
  replace(t, prisma, "$transaction", async (fn: any) => fn({ cheque: { update }, auditoria: { create: audit } }));
  for (const ingresoRegistrado of [true, false, null]) {
    assert.equal((await request("/cheques/c/ingreso", "PATCH", { ingresoRegistrado })).status, 200);
  }
  assert.deepEqual(update.mock.calls.map((c: any) => c.arguments[0].data), [
    { ingresoRegistrado: true }, { ingresoRegistrado: false }, { ingresoRegistrado: null },
  ]);
  assert.equal((await request("/cheques/c/ingreso", "PATCH", { ingresoRegistrado: "false" })).status, 400);
  assert.equal((await request("/cheques/c/ingreso", "PATCH", {})).status, 400);
  assert.equal(audit.mock.callCount(), 3);
});

test("valida superficies y crea lote con siembra en una sola transacción", async (t) => {
  const create = t.mock.fn(async (args: unknown) => ({ id: "lote", args }));
  const audit = t.mock.fn(async () => ({}));
  replace(t, prisma, "$transaction", async (fn: any) => fn({ lote: { create }, auditoria: { create: audit } }));
  const siembra = { campaniaId: "c", cultivo: "SOJA", sembradoHa: 11 };
  assert.equal((await request("/campos/establecimientos/e/lotes", "POST", { nombre: "L", hectareas: 10, siembra })).status, 400);
  assert.equal(create.mock.callCount(), 0);
  siembra.sembradoHa = 9;
  assert.equal((await request("/campos/establecimientos/e/lotes", "POST", { nombre: "L", hectareas: 10, siembra })).status, 201);
  assert.equal(create.mock.callCount(), 1);
  assert.equal((create.mock.calls[0].arguments[0] as any).data.campanias.create.campaniaId, "c");
  assert.equal(audit.mock.callCount(), 1);
});

test("impide siembras mayores al lote y cambios con servicios", async (t) => {
  replace(t, prisma.lote, "findUnique", async () => ({ hectareas: new Prisma.Decimal(10) }));
  replace(t, prisma.loteCampania, "findUnique", async () => ({ cultivo: "SOJA", _count: { cargas: 0, servicios: 1 } }));
  const body = { campaniaId: "c", cultivo: "MAIZ", sembradoHa: 11 };
  assert.equal((await request("/campos/lotes/l/campanias", "POST", body)).status, 400);
  body.sembradoHa = 9;
  assert.equal((await request("/campos/lotes/l/campanias", "POST", body)).status, 409);
});

test("la entrega concurrente no duplica el ingreso de cereal", async (t) => {
  const ingreso = t.mock.fn(async () => ({}));
  replace(t, prisma, "$transaction", async (fn: any) => fn({
    cargaCosecha: {
      findUnique: async () => ({ id: "c", estado: "EN_TRANSITO", loteCampania: { cultivo: "SOJA" } }),
      updateMany: async () => ({ count: 0 }),
    },
    movimientoCereal: { create: ingreso },
  }));
  assert.equal((await request("/cosechas/c/entregar", "PATCH", {})).status, 409);
  assert.equal(ingreso.mock.callCount(), 0);
});

test("al entregar una carga se registra un único ingreso asociado", async (t) => {
  const ingreso = t.mock.fn(async () => ({}));
  const audit = t.mock.fn(async () => ({}));
  replace(t, prisma, "$transaction", async (fn: any) => fn({
    cargaCosecha: {
      findUnique: async () => ({ id: "c", estado: "EN_TRANSITO", loteCampania: { cultivo: "SOJA" } }),
      updateMany: async () => ({ count: 1 }),
      findUniqueOrThrow: async () => ({ id: "c", fecha: new Date("2026-01-01"), kg: new Prisma.Decimal(100), estado: "ENTREGADA" }),
    },
    movimientoCereal: { create: ingreso },
    auditoria: { create: audit },
  }));
  assert.equal((await request("/cosechas/c/entregar", "PATCH", {})).status, 200);
  assert.equal(ingreso.mock.callCount(), 1);
  assert.equal((ingreso.mock.calls[0].arguments[0] as any).data.cargaId, "c");
  assert.equal(audit.mock.callCount(), 1);
});

test("valida kilogramos y admite ajustes negativos de insumos", async (t) => {
  const create = t.mock.fn(async (args: any) => ({ id: "m", ...args.data }));
  replace(t, prisma.movimientoInsumo, "create", create);
  replace(t, prisma.auditoria, "create", async () => ({}));
  const baseMov = { fecha: "2026-01-01", deposito: "D", cantidad: "-2.500" };
  assert.equal((await request("/insumos/i/movimientos", "POST", { ...baseMov, tipo: "SALIDA" })).status, 400);
  assert.equal((await request("/insumos/i/movimientos", "POST", { ...baseMov, tipo: "AJUSTE" })).status, 201);
  assert.equal((create.mock.calls[0].arguments[0] as any).data.cantidad.toString(), "-2.5");
  assert.equal((await request("/cereal/movimientos", "POST", { fecha: "2026-01-01", cultivo: "SOJA", tipo: "EGRESO", kg: "0" })).status, 400);
  assert.equal((await request("/cosechas", "POST", { fecha: "2026-01-01", loteCampaniaId: "l", patente: "ABC123", kg: "0" })).status, 400);
});

test("editar servicio permite quitar proveedor y lote", async (t) => {
  const update = t.mock.fn(async (args: any) => ({ id: "s", ...args.data }));
  replace(t, prisma.servicioAgro, "update", update);
  replace(t, prisma.auditoria, "create", async () => ({}));
  assert.equal((await request("/servicios/s", "PATCH", { terceroId: null, loteCampaniaId: null, costo: "0.00" })).status, 200);
  assert.equal((update.mock.calls[0].arguments[0] as any).data.terceroId, null);
});

test("el factor de calidad solo se admite en trigo y girasol y los datos se pueden limpiar", async (t) => {
  const update = t.mock.fn(async (args: any) => ({ id: "c", ...args.data }));
  let cultivo = "SOJA";
  replace(t, prisma, "$transaction", async (fn: any) => fn({
    cargaCosecha: { findUnique: async () => ({ id: "c", loteCampania: { cultivo } }), update },
    auditoria: { create: async () => ({}) },
  }));
  assert.equal((await request("/cosechas/c/datos", "PATCH", { factor: "94.70" })).status, 400);
  assert.equal((await request("/cosechas/c/datos", "PATCH", { kgLimpios: "23698.00", humedad: "17.80" })).status, 200);
  cultivo = "TRIGO";
  assert.equal((await request("/cosechas/c/datos", "PATCH", { factor: "1000" })).status, 400);
  assert.equal((await request("/cosechas/c/datos", "PATCH", { factor: "120.70" })).status, 200);
  assert.equal((await request("/cosechas/c/datos", "PATCH", { factor: "94.70", cartaPorte: null })).status, 200);
  const data = (update.mock.calls[2].arguments[0] as any).data;
  assert.equal(data.factor.toString(), "94.7");
  assert.equal(data.cartaPorte, null);
});

test("al cargar kilos limpios de una carga entregada se corrige el ingreso de stock", async (t) => {
  const ajuste = t.mock.fn(async () => ({ count: 1 }));
  replace(t, prisma, "$transaction", async (fn: any) => fn({
    cargaCosecha: {
      findUnique: async () => ({ id: "c", loteCampania: { cultivo: "TRIGO" } }),
      update: async (args: any) => ({ id: "c", estado: "ENTREGADA", kg: new Prisma.Decimal(31100), kgTransporte: null, ...args.data }),
    },
    movimientoCereal: { updateMany: ajuste },
    auditoria: { create: async () => ({}) },
  }));
  assert.equal((await request("/cosechas/c/datos", "PATCH", { kgLimpios: "23698.00" })).status, 200);
  assert.equal((ajuste.mock.calls[0].arguments[0] as any).data.kg.toString(), "23698");
});

test("importa filas con estado explícito, auditoría e ingreso solo para entregadas", async (t) => {
  const lock = t.mock.fn(async () => 0);
  const crear = t.mock.fn(async (args: any) => ({ id: `c${crear.mock.callCount()}`, ...args.data }));
  const ingreso = t.mock.fn(async () => ({}));
  const audit = t.mock.fn(async () => ({}));
  replace(t, prisma, "$transaction", async (fn: any) => fn({
    $executeRaw: lock,
    cargaCosecha: { findMany: async () => [], create: crear },
    loteCampania: { findUnique: async () => ({ cultivo: "TRIGO" }) },
    camion: { upsert: async () => ({ id: "camion" }) },
    movimientoCereal: { create: ingreso },
    auditoria: { create: audit },
  }));
  const fila = { fecha: "2026-01-01", loteCampaniaId: "l", patente: "ab-c 123", kg: "100" };
  assert.equal((await request("/cosechas/importar", "POST", { cargas: [fila] })).status, 400);
  assert.equal(lock.mock.callCount(), 0);
  const res = await request("/cosechas/importar", "POST", { cargas: [
    { ...fila, estado: "EN_TRANSITO" },
    { ...fila, cartaPorte: " CP1 ", kg: "101", kgLimpios: "80", estado: "ENTREGADA" },
  ] });
  assert.equal(res.status, 201);
  assert.equal(res.data.cargas.length, 2);
  assert.match(String((lock.mock.calls[0].arguments[0] as TemplateStringsArray).join("")), /LOCK TABLE "CargaCosecha" IN SHARE ROW EXCLUSIVE MODE/);
  assert.equal((crear.mock.calls[0].arguments[0] as any).data.estado, "EN_TRANSITO");
  assert.equal((crear.mock.calls[1].arguments[0] as any).data.cartaPorte, "CP1");
  assert.equal(ingreso.mock.callCount(), 1);
  assert.equal((ingreso.mock.calls[0].arguments[0] as any).data.kg.toString(), "80");
  assert.equal(audit.mock.callCount(), 2);
  assert.equal((audit.mock.calls[1].arguments[0] as any).data.usuarioId, "usuario");
});

test("informa duplicados existentes y entre filas sin realizar escrituras", async (t) => {
  const crear = t.mock.fn(async () => ({}));
  replace(t, prisma, "$transaction", async (fn: any) => fn({
    $executeRaw: async () => 0,
    cargaCosecha: {
      findMany: async () => [
        { id: "existente-carta", cartaPorte: " cp-1 ", fecha: new Date("2020-01-01"), loteCampaniaId: "otro", kg: new Prisma.Decimal(1), camion: { patente: "ZZZ111" } },
        { id: "existente-datos", cartaPorte: null, fecha: new Date("2026-01-01T10:00:00Z"), loteCampaniaId: "l", kg: new Prisma.Decimal(100), camion: { patente: "ABC123" } },
      ],
      create: crear,
    },
  }));
  const fila = { fecha: "2026-01-01", loteCampaniaId: "l", patente: "ABC-123", kg: "100.00", estado: "ENTREGADA" };
  const res = await request("/cosechas/importar", "POST", { cargas: [
    { ...fila, cartaPorte: "CP-1" }, { ...fila, cartaPorte: " cp-1 " }, fila,
    { ...fila, kg: "101" }, { ...fila, patente: "abc 123", kg: "101.0" },
  ] });
  assert.equal(res.status, 409);
  assert.deepEqual(res.data.detalles.conflictos, [
    { filas: [1, 2], existentes: ["existente-carta"] },
    { filas: [1, 2, 3], existentes: ["existente-datos"] },
    { filas: [4, 5], existentes: [] },
  ]);
  assert.equal(crear.mock.callCount(), 0);
});

test("si falla una fila la transacción revierte cargas, ingresos y auditorías", async (t) => {
  const persistidas: string[] = [];
  replace(t, prisma, "$transaction", async (fn: any) => {
    const pendientes: string[] = [];
    const resultado = await fn({
      $executeRaw: async () => 0,
      cargaCosecha: {
        findMany: async () => [],
        create: async (args: any) => { pendientes.push("carga"); return { id: "c", ...args.data }; },
      },
      loteCampania: { findUnique: async (args: any) => args.where.id === "inexistente" ? null : { cultivo: "SOJA" } },
      camion: { upsert: async () => ({ id: "camion" }) },
      movimientoCereal: { create: async () => { pendientes.push("ingreso"); } },
      auditoria: { create: async () => { pendientes.push("auditoria"); } },
    });
    persistidas.push(...pendientes);
    return resultado;
  });
  const fila = { fecha: "2026-01-01", loteCampaniaId: "l", patente: "ABC123", kg: "100", estado: "ENTREGADA" };
  assert.equal((await request("/cosechas/importar", "POST", { cargas: [fila, { ...fila, loteCampaniaId: "inexistente" }] })).status, 404);
  assert.deepEqual(persistidas, []);
});

test("importaciones concurrentes del mismo lote se serializan antes de consultar duplicados", async (t) => {
  let anterior = Promise.resolve();
  const persistidas: any[] = [];
  replace(t, prisma, "$transaction", async (fn: any) => {
    let liberar!: () => void;
    const espera = anterior;
    anterior = new Promise<void>((resolve) => { liberar = resolve; });
    try {
      return await fn({
        $executeRaw: async () => { await espera; },
        cargaCosecha: {
          findMany: async () => persistidas,
          create: async (args: any) => {
            const carga = { id: "c", ...args.data, camion: { patente: "ABC123" } };
            persistidas.push(carga);
            return carga;
          },
        },
        loteCampania: { findUnique: async () => ({ cultivo: "SOJA" }) },
        camion: { upsert: async () => ({ id: "camion" }) },
        auditoria: { create: async () => ({}) },
      });
    } finally { liberar(); }
  });
  const body = { cargas: [{ fecha: "2026-01-01", loteCampaniaId: "l", patente: "ABC123", kg: "100", estado: "EN_TRANSITO" }] };
  const resultados = await Promise.all([request("/cosechas/importar", "POST", body), request("/cosechas/importar", "POST", body)]);
  assert.deepEqual(resultados.map((r) => r.status).sort(), [201, 409]);
  assert.equal(persistidas.length, 1);
});

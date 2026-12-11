import { Router } from "express";
import { Prisma, type Cultivo } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { D, montoSchema } from "../lib/dinero.js";
import { HttpError } from "../lib/errors.js";
import { authorize } from "../middleware/auth.js";

const router = Router();

router.use(authorize("ADMIN", "ENCARGADO"));

const patenteSchema = z
  .string()
  .transform((p) => p.toUpperCase().replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^[A-Z0-9]{6,7}$/, "Patente inválida (ej. AC482QZ o ABC123)"));

const porcentaje = (nombre: string, max = 100) =>
  z
    .string()
    .regex(/^\d{1,3}(\.\d{1,2})?$/, `${nombre} inválido (use punto y hasta 2 decimales)`)
    .refine((v) => D(v).greaterThan(0) && D(v).lessThanOrEqualTo(max), `${nombre} debe ser mayor a 0 y hasta ${max}`);

const kgOpcional = montoSchema.refine((v) => D(v).greaterThan(0), "Los kilogramos deben ser mayores a cero");
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((t) => t || null);

const datosCargaSchema = z.object({
  fechaTransporte: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de transporte inválida")
    .transform((v) => new Date(v))
    .nullable()
    .optional(),
  humedad: porcentaje("La humedad").nullable().optional(),
  cartaPorte: textoOpcional(40).nullable().optional(),
  kgTransporte: kgOpcional.nullable().optional(),
  kgLimpios: kgOpcional.nullable().optional(),
  factor: porcentaje("El factor", 999.99).nullable().optional(),
  equipoTrilla: textoOpcional(60).nullable().optional(),
  observaciones: textoOpcional(300).nullable().optional(),
});

const CULTIVOS_CON_FACTOR: Cultivo[] = ["TRIGO", "GIRASOL"];

function datosDeCarga(d: z.infer<typeof datosCargaSchema>, cultivo: Cultivo) {
  if (d.factor && !CULTIVOS_CON_FACTOR.includes(cultivo)) {
    throw new HttpError(400, "El factor de calidad solo se aplica a trigo y girasol");
  }
  const decimal = (v: string | null | undefined) => (v === undefined ? undefined : v === null ? null : D(v));
  return {
    fechaTransporte: d.fechaTransporte,
    humedad: decimal(d.humedad),
    cartaPorte: d.cartaPorte,
    kgTransporte: decimal(d.kgTransporte),
    kgLimpios: decimal(d.kgLimpios),
    factor: decimal(d.factor),
    equipoTrilla: d.equipoTrilla,
    observaciones: d.observaciones,
  };
}

const cargaSchema = z
  .object({
    fecha: z.coerce.date(),
    loteCampaniaId: z.string().min(1),
    patente: patenteSchema,
    transportistaId: z.string().min(1).optional(),
    destinoId: z.string().min(1).optional(),
    kg: montoSchema.refine((v) => D(v).greaterThan(0), "Los kilogramos deben ser mayores a cero"),
    estado: z.enum(["EN_TRANSITO", "ENTREGADA"]).default("EN_TRANSITO"),
  })
  .merge(datosCargaSchema);

const importacionSchema = z.object({
  cargas: z.array(cargaSchema.extend({ estado: z.enum(["EN_TRANSITO", "ENTREGADA"]) })).min(1).max(500),
});

const include = {
  loteCampania: { include: { lote: { include: { establecimiento: true } }, campania: true } },
  camion: true,
  transportista: { select: { id: true, nombre: true } },
  destino: { select: { id: true, nombre: true } },
} as const;

type KgCarga = {
  kg: Prisma.Decimal;
  kgTransporte?: Prisma.Decimal | null;
  kgLimpios?: Prisma.Decimal | null;
};

// El stock refleja el peso más confiable disponible: limpios, luego balanza de destino y por último el de campo.
const kgParaStock = (c: KgCarga) => c.kgLimpios ?? c.kgTransporte ?? c.kg;

async function registrarIngreso(
  tx: Prisma.TransactionClient,
  carga: { id: string; fecha: Date } & KgCarga,
  cultivo: Cultivo,
) {
  await tx.movimientoCereal.create({
    data: {
      fecha: carga.fecha,
      cultivo,
      tipo: "INGRESO",
      kg: kgParaStock(carga),
      cargaId: carga.id,
      observaciones: "Ingreso automático por carga de cosecha entregada",
    },
  });
}

async function crearCarga(tx: Prisma.TransactionClient, d: z.infer<typeof cargaSchema>, usuarioId: string) {
  const loteCampania = await tx.loteCampania.findUnique({
    where: { id: d.loteCampaniaId },
    include: { lote: { include: { establecimiento: true } }, campania: true },
  });
  if (!loteCampania) throw new HttpError(404, "Lote/campaña no encontrado");

  const camion = await tx.camion.upsert({
    where: { patente: d.patente },
    update: {},
    create: { patente: d.patente },
  });

  const creada = await tx.cargaCosecha.create({
    data: {
      fecha: d.fecha,
      loteCampaniaId: d.loteCampaniaId,
      camionId: camion.id,
      transportistaId: d.transportistaId,
      destinoId: d.destinoId,
      kg: D(d.kg),
      estado: d.estado,
      ...datosDeCarga(d, loteCampania.cultivo),
    },
    include,
  });

  if (d.estado === "ENTREGADA") await registrarIngreso(tx, creada, loteCampania.cultivo);
  await tx.auditoria.create({
    data: { usuarioId, accion: "CREAR", entidad: "CargaCosecha", entidadId: creada.id },
  });
  return creada;
}

function clavesCarga(c: { cartaPorte?: string | null; fecha: Date; patente: string; loteCampaniaId: string; kg: Prisma.Decimal.Value }) {
  const carta = c.cartaPorte?.trim().toUpperCase();
  const datos = JSON.stringify(["datos", c.fecha.toISOString().slice(0, 10), c.patente.toUpperCase().replace(/[\s-]/g, ""), c.loteCampaniaId, D(c.kg).toString()]);
  return carta ? [JSON.stringify(["cartaPorte", carta]), datos] : [datos];
}

router.get("/", async (_req, res) => {
  const cargas = await prisma.cargaCosecha.findMany({ include, orderBy: { fecha: "desc" } });
  res.json(cargas);
});

router.post("/", async (req, res) => {
  const d = cargaSchema.parse(req.body);

  const carga = await prisma.$transaction((tx) => crearCarga(tx, d, req.usuario!.id));

  res.status(201).json(carga);
});

router.post("/importar", async (req, res) => {
  const { cargas: filas } = importacionSchema.parse(req.body);
  const cargas = await prisma.$transaction(async (tx) => {
    // Bloquea también las escrituras de rutas que no participan en el protocolo de importación.
    await tx.$executeRaw`LOCK TABLE "CargaCosecha" IN SHARE ROW EXCLUSIVE MODE`;
    const existentes = await tx.cargaCosecha.findMany({
      select: { id: true, cartaPorte: true, fecha: true, loteCampaniaId: true, kg: true, camion: { select: { patente: true } } },
    });
    const porClave = new Map<string, { filas: number[]; existentes: string[] }>();
    for (const existente of existentes) {
      for (const clave of clavesCarga({ ...existente, patente: existente.camion.patente })) {
        const grupo = porClave.get(clave) ?? { filas: [], existentes: [] };
        grupo.existentes.push(existente.id);
        porClave.set(clave, grupo);
      }
    }
    filas.forEach((fila, i) => {
      for (const clave of clavesCarga(fila)) {
        const grupo = porClave.get(clave) ?? { filas: [], existentes: [] };
        grupo.filas.push(i + 1);
        porClave.set(clave, grupo);
      }
    }, { timeout: 120_000 });
    const conflictos = [...porClave.values()].filter((g) => g.filas.length > 0 && (g.filas.length > 1 || g.existentes.length > 0));
    if (conflictos.length) throw new HttpError(409, "Hay cargas duplicadas", { conflictos });
    const creadas = [];
    for (const fila of filas) creadas.push(await crearCarga(tx, fila, req.usuario!.id));
    return creadas;
  });
  res.status(201).json({ cargas });
});

router.patch("/:id/datos", async (req, res) => {
  const d = datosCargaSchema.parse(req.body);
  const carga = await prisma.$transaction(async (tx) => {
    const actual = await tx.cargaCosecha.findUnique({
      where: { id: String(req.params.id) },
      include: { loteCampania: true },
    });
    if (!actual) throw new HttpError(404, "Carga no encontrada");
    const actualizada = await tx.cargaCosecha.update({
      where: { id: actual.id },
      data: datosDeCarga(d, actual.loteCampania.cultivo),
      include,
    });
    if (actualizada.estado === "ENTREGADA") {
      await tx.movimientoCereal.updateMany({
        where: { cargaId: actual.id, tipo: "INGRESO" },
        data: { kg: kgParaStock(actualizada) },
      });
    }
    await tx.auditoria.create({
      data: { usuarioId: req.usuario!.id, accion: "EDITAR", entidad: "CargaCosecha", entidadId: actual.id },
    });
    return actualizada;
  });
  res.json(carga);
});

router.patch("/:id/entregar", async (req, res) => {
  const carga = await prisma.$transaction(async (tx) => {
    const actual = await tx.cargaCosecha.findUnique({
      where: { id: req.params.id },
      include: { loteCampania: true },
    });
    if (!actual) throw new HttpError(404, "Carga no encontrada");
    if (actual.estado === "ENTREGADA") throw new HttpError(409, "La carga ya está entregada");

    const cambio = await tx.cargaCosecha.updateMany({
      where: { id: actual.id, estado: "EN_TRANSITO" },
      data: { estado: "ENTREGADA" },
    });
    if (cambio.count === 0) throw new HttpError(409, "La carga ya está entregada");
    const actualizada = await tx.cargaCosecha.findUniqueOrThrow({
      where: { id: actual.id },
      include,
    });
    await registrarIngreso(tx, actualizada, actual.loteCampania.cultivo);
    await tx.auditoria.create({
      data: { usuarioId: req.usuario!.id, accion: "EDITAR", entidad: "CargaCosecha", entidadId: actual.id },
    });
    return actualizada;
  });
  res.json(carga);
});

router.delete("/:id", authorize("ADMIN"), async (req, res) => {
  await prisma.$transaction(async (tx) => {
    const actual = await tx.cargaCosecha.findUnique({ where: { id: String(req.params.id) } });
    if (!actual) throw new HttpError(404, "Carga no encontrada");
    await tx.movimientoCereal.deleteMany({ where: { cargaId: actual.id } });
    await tx.cargaCosecha.delete({ where: { id: actual.id } });
    await tx.auditoria.create({
      data: { usuarioId: req.usuario!.id, accion: "ELIMINAR", entidad: "CargaCosecha", entidadId: actual.id },
    });
  });
  res.status(204).end();
});

export default router;

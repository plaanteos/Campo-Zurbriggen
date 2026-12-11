import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { D } from "../lib/dinero.js";
import { authorize } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";

const router = Router();

router.use(authorize("ADMIN", "ENCARGADO"));

const establecimientoSchema = z.object({
  nombre: z.string().trim().min(1),
  localidad: z.string().trim().min(1),
  hectareas: z.coerce.number().min(0.01),
});

const loteSchema = z.object({
  nombre: z.string().trim().min(1),
  hectareas: z.coerce.number().min(0.01),
  siembra: z.object({
    campaniaId: z.string().min(1),
    cultivo: z.enum(["SOJA", "MAIZ", "TRIGO", "CEBADA", "GIRASOL", "SORGO", "OTRO"]),
    sembradoHa: z.coerce.number().min(0.01),
  }).optional(),
});

const campaniaSchema = z.object({
  nombre: z
    .string()
    .trim()
    .regex(/^\d{4}\/\d{4}$/, "Usá el formato 2024/2025")
    .refine((n) => Number(n.slice(5)) === Number(n.slice(0, 4)) + 1, "La campaña debe abarcar dos años consecutivos"),
});

const asociarSchema = z.object({
  campaniaId: z.string().min(1),
  cultivo: z.enum(["SOJA", "MAIZ", "TRIGO", "CEBADA", "GIRASOL", "SORGO", "OTRO"]),
  sembradoHa: z.coerce.number().min(0.01),
  fechaSiembra: z.coerce.date().optional(),
});

const loteCampaniaInclude = {
  lote: { include: { establecimiento: true } },
  campania: { select: { nombre: true } },
} as const;

router.get("/establecimientos", async (_req, res) => {
  const establecimientos = await prisma.establecimiento.findMany({
    include: { lotes: { include: { campanias: { include: loteCampaniaInclude } } } },
    orderBy: { nombre: "asc" },
  });
  res.json(establecimientos);
});

router.post("/establecimientos", async (req, res) => {
  const d = establecimientoSchema.parse(req.body);
  const creado = await prisma.establecimiento.create({
    data: { ...d, hectareas: D(d.hectareas.toFixed(2)) },
    include: { lotes: true },
  });
  await prisma.auditoria.create({
    data: { usuarioId: req.usuario!.id, accion: "CREAR", entidad: "Establecimiento", entidadId: creado.id },
  });
  res.status(201).json(creado);
});

router.patch("/establecimientos/:id", async (req, res) => {
  const d = establecimientoSchema.partial().parse(req.body);
  const actualizado = await prisma.establecimiento.update({
    where: { id: req.params.id },
    data: { ...d, hectareas: d.hectareas ? D(d.hectareas.toFixed(2)) : undefined },
    include: { lotes: true },
  });
  res.json(actualizado);
});

router.post("/establecimientos/:id/lotes", async (req, res) => {
  const d = loteSchema.parse(req.body);
  if (d.siembra && d.siembra.sembradoHa > d.hectareas) {
    throw new HttpError(400, "Las hectáreas sembradas no pueden superar la superficie del lote");
  }
  const lote = await prisma.$transaction(async (tx) => {
    const creado = await tx.lote.create({
      data: {
        establecimientoId: String(req.params.id),
        nombre: d.nombre,
        hectareas: D(d.hectareas.toFixed(2)),
        campanias: d.siembra ? { create: {
          campaniaId: d.siembra.campaniaId,
          cultivo: d.siembra.cultivo,
          sembradoHa: D(d.siembra.sembradoHa.toFixed(2)),
        } } : undefined,
      },
    });
    await tx.auditoria.create({
      data: { usuarioId: req.usuario!.id, accion: "CREAR", entidad: "Lote", entidadId: creado.id },
    });
    return creado;
  });
  res.status(201).json(lote);
});

router.get("/campanias", async (_req, res) => {
  res.json(await prisma.campania.findMany({ orderBy: { nombre: "desc" } }));
});

router.post("/campanias", async (req, res) => {
  const d = campaniaSchema.parse(req.body);
  const campania = await prisma.campania.create({ data: d });
  await prisma.auditoria.create({
    data: { usuarioId: req.usuario!.id, accion: "CREAR", entidad: "Campania", entidadId: campania.id },
  });
  res.status(201).json(campania);
});

router.get("/lotes-campania", async (_req, res) => {
  const filas = await prisma.loteCampania.findMany({
    include: loteCampaniaInclude,
    orderBy: [{ lote: { nombre: "asc" } }],
  });
  res.json(filas);
});

router.post("/lotes/:id/campanias", async (req, res) => {
  const d = asociarSchema.parse(req.body);
  const lote = await prisma.lote.findUnique({ where: { id: String(req.params.id) } });
  if (!lote) throw new HttpError(404, "Lote no encontrado");
  if (D(d.sembradoHa).greaterThan(lote.hectareas)) {
    throw new HttpError(400, "Las hectáreas sembradas no pueden superar la superficie del lote");
  }
  const previa = await prisma.loteCampania.findUnique({
    where: { loteId_campaniaId: { loteId: String(req.params.id), campaniaId: d.campaniaId } },
    include: { _count: { select: { cargas: true, servicios: true } } },
  });
  if (previa && previa.cultivo !== d.cultivo && (previa._count.cargas > 0 || previa._count.servicios > 0)) {
    throw new HttpError(409, "Ese lote ya tiene cargas o servicios registrados con otro cultivo en esa campaña");
  }
  const fila = await prisma.loteCampania.upsert({
    where: { loteId_campaniaId: { loteId: String(req.params.id), campaniaId: d.campaniaId } },
    update: { cultivo: d.cultivo, sembradoHa: D(d.sembradoHa.toFixed(2)), fechaSiembra: d.fechaSiembra },
    create: {
      loteId: String(req.params.id),
      campaniaId: d.campaniaId,
      cultivo: d.cultivo,
      sembradoHa: D(d.sembradoHa.toFixed(2)),
      fechaSiembra: d.fechaSiembra,
    },
    include: loteCampaniaInclude,
  });
  await prisma.auditoria.create({
    data: { usuarioId: req.usuario!.id, accion: "CREAR", entidad: "LoteCampania", entidadId: fila.id },
  });
  res.status(201).json(fila);
});

router.delete("/lotes-campania/:id", authorize("ADMIN"), async (req, res) => {
  const fila = await prisma.loteCampania.findUnique({
    where: { id: String(req.params.id) },
    include: { _count: { select: { cargas: true, servicios: true } } },
  });
  if (!fila) throw new HttpError(404, "Siembra no encontrada");
  if (fila._count.cargas > 0 || fila._count.servicios > 0) {
    throw new HttpError(409, "No se puede quitar: ya tiene cargas o servicios registrados");
  }
  await prisma.loteCampania.delete({ where: { id: fila.id } });
  await prisma.auditoria.create({
    data: { usuarioId: req.usuario!.id, accion: "ELIMINAR", entidad: "LoteCampania", entidadId: fila.id },
  });
  res.status(204).end();
});

export default router;

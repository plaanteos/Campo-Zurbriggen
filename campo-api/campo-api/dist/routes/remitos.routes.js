import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { D, montoSchema } from "../lib/dinero.js";
import { authorize } from "../middleware/auth.js";
const router = Router();
// El encargado puede cargar y consultar remitos y corregir su detalle de productos.
router.use(authorize("ADMIN", "ENCARGADO"));
const productosSchema = z.array(z.string().trim().min(1).max(200)).max(100);
const remitoSchema = z.object({
    tipo: z.enum(["COMPRA", "ENTREGA", "TRASLADO"]),
    numero: z.string().regex(/^\d{4}-\d{8}$/, "Formato esperado 0000-00000000"),
    fecha: z.coerce.date(),
    terceroId: z.string().min(1),
    importe: montoSchema,
    productos: productosSchema.default([]),
});
router.get("/", async (req, res) => {
    const { terceroId, pendientes } = req.query;
    const remitos = await prisma.remito.findMany({
        where: {
            terceroId: typeof terceroId === "string" ? terceroId : undefined,
            estado: pendientes === "true" ? "PENDIENTE_FACTURA" : undefined,
        },
        include: { tercero: { select: { nombre: true, cuit: true } }, productos: { orderBy: { posicion: "asc" } } },
        orderBy: { fecha: "desc" },
    });
    res.json(remitos);
});
router.post("/", async (req, res) => {
    const d = remitoSchema.parse(req.body);
    const { productos, ...datos } = d;
    const remito = await prisma.$transaction(async (tx) => {
        const creado = await tx.remito.create({
            data: { ...datos, importe: D(d.importe), productos: { create: productos.map((descripcion, posicion) => ({ descripcion, posicion })) } },
            include: { productos: { orderBy: { posicion: "asc" } } },
        });
        await tx.auditoria.create({
            data: { usuarioId: req.usuario.id, accion: "CREAR", entidad: "Remito", entidadId: creado.id },
        });
        return creado;
    });
    res.status(201).json(remito);
});
router.patch("/:id/productos", async (req, res) => {
    const { productos } = z.object({ productos: productosSchema }).parse(req.body);
    const remito = await prisma.$transaction(async (tx) => {
        const actualizado = await tx.remito.update({
            where: { id: req.params.id },
            data: { productos: { deleteMany: {}, create: productos.map((descripcion, posicion) => ({ descripcion, posicion })) } },
            include: { productos: { orderBy: { posicion: "asc" } } },
        });
        await tx.auditoria.create({
            data: { usuarioId: req.usuario.id, accion: "EDITAR", entidad: "Remito", entidadId: actualizado.id },
        });
        return actualizado;
    });
    res.json(remito);
});
export default router;

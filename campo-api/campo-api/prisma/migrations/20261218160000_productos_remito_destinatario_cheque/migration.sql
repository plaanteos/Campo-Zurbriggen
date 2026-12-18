CREATE TABLE "ProductoRemito" (
    "id" TEXT NOT NULL,
    "remitoId" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "posicion" INTEGER NOT NULL,
    CONSTRAINT "ProductoRemito_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ProductoRemito" ADD CONSTRAINT "ProductoRemito_remitoId_fkey"
    FOREIGN KEY ("remitoId") REFERENCES "Remito"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "ProductoRemito_remitoId_idx" ON "ProductoRemito"("remitoId");

ALTER TABLE "Cheque" ADD COLUMN "destinatario" TEXT;

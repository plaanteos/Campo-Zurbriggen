-- AlterTable
ALTER TABLE "CargaCosecha" ADD COLUMN     "cartaPorte" TEXT,
ADD COLUMN     "equipoTrilla" TEXT,
ADD COLUMN     "factor" DECIMAL(5,2),
ADD COLUMN     "fechaTransporte" TIMESTAMP(3),
ADD COLUMN     "humedad" DECIMAL(5,2),
ADD COLUMN     "kgLimpios" DECIMAL(12,2),
ADD COLUMN     "kgTransporte" DECIMAL(12,2),
ADD COLUMN     "observaciones" TEXT;

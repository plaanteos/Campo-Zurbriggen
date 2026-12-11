import assert from "node:assert/strict"
import { test } from "node:test"
import ExcelJS from "exceljs"
import { leerHojaCosecha, leerLibroCosecha } from "../src/lib/importarCosechas.ts"

test("lee columnas por encabezado, conserva factores altos y señala filas incompletas", async () => {
  const libro = new ExcelJS.Workbook()
  const hoja = libro.addWorksheet("Prueba")
  hoja.addRow(["GIRASOL 25/26"])
  hoja.addRow(["Fecha Trilla", "Fecha Tranporte", "Humedad", "Carta De Porte", "Patente", "Ubicación", "Kilos Campo", "Kilos Transporte", "Kilos Limpios", "Factor", "Total Kilos", "Equipo Trilla", "Observaciones"])
  hoja.addRow([new Date("2026-01-03T00:00:00Z"), new Date("2026-01-04T00:00:00Z"), 7.7, "10123", "ABC 123", "Campo", 27700, 27060, 26920, 120.7, 26920, "1 y 2", ""])
  hoja.addRow([new Date("2026-01-03T00:00:00Z"), null, 31600, null, "TOLVA", "Campo", 4200])
  const buffer = await libro.xlsx.writeBuffer()
  const cargado = await leerLibroCosecha(buffer as ArrayBuffer)
  const filas = leerHojaCosecha(cargado.worksheets[0])
  assert.equal(filas[0].fecha, "2026-01-03")
  assert.equal(filas[0].fechaTransporte, "2026-01-04")
  assert.equal(filas[0].patente, "ABC123")
  assert.equal(filas[0].factor, "120.7")
  assert.equal(filas[0].equipoTrilla, "1 y 2")
  assert.deepEqual(filas[0].problemas, [])
  assert.ok(filas[1].problemas.some((p) => p.includes("Patente")))
  assert.ok(filas[1].problemas.some((p) => p.includes("Humedad")))
})

test("rechaza hojas que no tienen los encabezados necesarios", () => {
  const libro = new ExcelJS.Workbook()
  const hoja = libro.addWorksheet("Otra")
  hoja.addRow(["Ventas", "Total"])
  assert.throws(() => leerHojaCosecha(hoja), /encabezado/)
})

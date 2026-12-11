import type { CellValue, Workbook, Worksheet } from "exceljs"

export type FilaCosechaExcel = {
  fila: number
  fecha: string
  fechaTransporte?: string
  ubicacion: string
  patente: string
  kg: string
  humedad?: string
  cartaPorte?: string
  kgTransporte?: string
  kgLimpios?: string
  factor?: string
  equipoTrilla?: string
  observaciones?: string
  problemas: string[]
}

const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "")
const valor = (v: CellValue): string | number | Date | null => {
  if (v == null) return null
  if (typeof v === "string" || typeof v === "number" || v instanceof Date) return v
  if (typeof v === "object" && "result" in v) {
    const r = v.result
    return typeof r === "string" || typeof r === "number" || r instanceof Date ? r : null
  }
  if (typeof v === "object" && "text" in v && typeof v.text === "string") return v.text
  return null
}
const texto = (v: CellValue) => {
  const x = valor(v)
  return x == null ? "" : String(x).trim()
}
const fecha = (v: CellValue) => {
  const x = valor(v)
  if (x instanceof Date && !Number.isNaN(x.valueOf())) return x.toISOString().slice(0, 10)
  if (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x)) return x
  return ""
}
const numero = (v: CellValue) => {
  const x = valor(v)
  if (typeof x === "number" && Number.isFinite(x)) return String(x)
  if (typeof x === "string" && /^\d+(?:[.,]\d{1,2})?$/.test(x.trim())) return x.trim().replace(",", ".")
  return ""
}

export function leerHojaCosecha(hoja: Worksheet): FilaCosechaExcel[] {
  let encabezado = 0
  const columnas = new Map<string, number>()
  hoja.eachRow((row, i) => {
    if (encabezado) return
    const actuales = new Map<string, number>()
    row.eachCell((cell, j) => actuales.set(normalizar(texto(cell.value)), j))
    if (actuales.has("fechatrilla") && actuales.has("kiloscampo") && actuales.has("ubicacion")) {
      encabezado = i
      actuales.forEach((v, k) => columnas.set(k, v))
    }
  })
  if (!encabezado) throw new Error("No se encontró el encabezado de cosecha en esta hoja.")
  const filas: FilaCosechaExcel[] = []
  for (let i = encabezado + 1; i <= hoja.rowCount; i++) {
    const row = hoja.getRow(i)
    const celda = (...claves: string[]) => {
      const col = claves.map((k) => columnas.get(k)).find((v) => v !== undefined)
      return col ? row.getCell(col).value : null
    }
    if (!row.hasValues) continue
    const problemas: string[] = []
    const fechaTrilla = fecha(celda("fechatrilla"))
    const patente = texto(celda("patente")).toUpperCase().replace(/[\s-]/g, "")
    const ubicacion = texto(celda("ubicacion"))
    const kg = numero(celda("kiloscampo"))
    const opcional = (nombre: string, ...claves: string[]) => {
      const raw = celda(...claves)
      const n = numero(raw)
      if (texto(raw) && (!n || Number(n) <= 0 || !/^\d+(?:\.\d{1,2})?$/.test(n))) problemas.push(`${nombre} inválido`)
      return n || undefined
    }
    const fechaTransporteRaw = celda("fechatranporte", "fechatransporte")
    const fechaTransporte = fecha(fechaTransporteRaw)
    if (!fechaTrilla) problemas.push("Fecha de trilla faltante o inválida")
    if (!/^[A-Z0-9]{6,7}$/.test(patente)) problemas.push("Patente faltante o inválida (tolvas u otros movimientos requieren revisión)")
    if (!ubicacion) problemas.push("Ubicación faltante")
    if (!kg || Number(kg) <= 0 || !/^\d+(?:\.\d{1,2})?$/.test(kg)) problemas.push("Kilos de campo faltantes o inválidos")
    if (texto(fechaTransporteRaw) && !fechaTransporte) problemas.push("Fecha de transporte inválida")
    const humedad = opcional("Humedad", "humedad")
    if (humedad && Number(humedad) > 100) problemas.push("Humedad mayor a 100 %")
    const factor = opcional("Factor", "factor")
    if (factor && Number(factor) > 999.99) problemas.push("Factor fuera de rango")
    filas.push({
      fila: i, fecha: fechaTrilla, fechaTransporte: fechaTransporte || undefined, ubicacion, patente, kg,
      humedad, cartaPorte: texto(celda("cartadeporte")) || undefined,
      kgTransporte: opcional("Kilos transporte", "kilostransporte"),
      kgLimpios: opcional("Kilos limpios", "kiloslimpios"),
      factor, equipoTrilla: texto(celda("equipotrilla")) || undefined,
      observaciones: texto(celda("observaciones")) || undefined, problemas,
    })
  }
  return filas
}

export async function leerLibroCosecha(datos: ArrayBuffer): Promise<Workbook> {
  const excel = await import("exceljs")
  const libro = new (excel.default?.Workbook ?? excel.Workbook)()
  await libro.xlsx.load(datos)
  return libro
}

import assert from "node:assert/strict"
import { after, test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createServer } from "vite"

const server = await createServer({
  configFile: false,
  logLevel: "silent",
  appType: "custom",
  server: { middlewareMode: true, watch: null },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const { cantidadOperativa, cantidadDesdeApi, limpiarMonto, saldoParaImputar, ServicioForm, RemitoForm } = await server.ssrLoadModule("/src/components/forms.tsx")
const { extraerDatos } = await server.ssrLoadModule("/src/lib/documento.ts")

test("interpreta puntos como miles y comas como decimales en todos los campos", () => {
  for (const precision of [2, 3]) {
    assert.equal(cantidadOperativa("1.000", precision), precision === 2 ? "1000.00" : "1000.000")
    assert.equal(cantidadOperativa("1.234.567,5", precision), precision === 2 ? "1234567.50" : "1234567.500")
  }
  assert.equal(cantidadOperativa("-1.000,125", 3, true), "-1000.125")
  assert.throws(() => cantidadOperativa("-1.000", 3))
})

test("rechaza separadores ambiguos, agrupaciones inválidas y exceso de precisión", () => {
  for (const value of ["1.2", "1234.567", "1.23.456", "1,234.56", "1,", "1,234"]) {
    assert.throws(() => cantidadOperativa(value, 2), value)
  }
  assert.throws(() => cantidadOperativa("1,2345", 3))
})

test("convierte decimales de API antes de editarlos o usarlos como valores por defecto", () => {
  for (const [input, expected, precision] of [
    ["1234.50", "1234.50", 2],
    ["1.000", "1.000", 3],
    ["0.25", "0.25", 2],
  ]) {
    assert.equal(cantidadOperativa(cantidadDesdeApi(input), precision), expected)
  }
  const service = {
    id: "s", fecha: "2026-01-01", labor: "Siembra", tipo: "PROPIO", estado: "PENDIENTE",
    costo: "1234.50", loteCampaniaId: null, terceroId: null, observaciones: null,
  }
  const html = renderToStaticMarkup(createElement(ServicioForm, { inicial: service, onDone() {}, onClose() {} }))
  assert.match(html, /value="1234,50"/)
})

test("el saldo preseleccionado conserva su valor al imputarse al pago", () => {
  for (const [total, pagado, editable, api] of [
    ["121.00", "0.00", "121,00", "121.00"],
    ["1250.75", "16.25", "1234,50", "1234.50"],
    ["100.00", "99.99", "0,01", "0.01"],
  ]) {
    const saldo = saldoParaImputar({ total, pagado })
    assert.equal(saldo, editable)
    assert.equal(Number(limpiarMonto(saldo)).toFixed(2), api)
  }
})

test("los importes de PDF se extraen con coma decimal y no se confunden con punto decimal", () => {
  const datos = extraerDatos("TOTAL $ 2.845.300,00")
  assert.equal(datos.importe, "2.845.300,00")
  const html = renderToStaticMarkup(createElement(RemitoForm, { initial: datos, onDone() {}, onClose() {} }))
  assert.match(html, /value="2\.845\.300,00"/)
  assert.equal(Number(limpiarMonto(datos.importe)).toFixed(2), "2845300.00")
  assert.equal(extraerDatos("TOTAL $ 121.00").importe, undefined)
})

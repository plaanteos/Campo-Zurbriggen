import assert from "node:assert/strict"
import { test } from "node:test"
import { acumularCheques, filtrarCheques, resumenIngreso } from "../src/lib/cheques.ts"
import type { Cheque } from "../src/lib/types.ts"

const base: Cheque = {
  id: "1", tipo: "PROPIO", numero: "1", banco: "Banco A", importe: "0.10",
  fechaEmision: "2026-12-01T00:00:00.000Z", fechaPago: "2027-01-15T00:00:00.000Z",
  librador: null, cuitLibrador: null, destinatario: "Proveedor", ingresoRegistrado: null, estado: "ENTREGADO", pago: null,
}
const cheques: Cheque[] = [
  base,
  { ...base, id: "2", numero: "2", importe: "0.20", estado: "ANULADO" },
  { ...base, id: "3", banco: "Banco B", fechaPago: "2027-02-01T00:00:00.000Z", tipo: "TERCERO" },
]

test("filtra tipo, banco, mes de pago y destinatario sin mezclar períodos", () => {
  const resultado = filtrarCheques(cheques, { tipo: "PROPIO", banco: "Banco A", mes: "2027-01", busqueda: "proveedor" })
  assert.deepEqual(resultado.map((c) => c.id), ["1", "2"])
  assert.deepEqual(filtrarCheques(cheques, { tipo: "TERCERO", banco: "", mes: "2027-01", busqueda: "" }), [])
  const conPago = { ...base, destinatario: null, pago: { sentido: "EMITIDO" as const, tercero: { nombre: "Destino" } } }
  assert.equal(filtrarCheques([conPago], { tipo: "TODOS", banco: "", mes: "", busqueda: "destino" }).length, 1)
})

test("acumula importes visibles incluidos los anulados sin errores de centavos", () => {
  assert.deepEqual(acumularCheques(cheques.slice(0, 2)).map((f) => f.acumulado), [0.1, 0.3])
  assert.deepEqual(acumularCheques([]), [])
})

test("calcula solo pendientes confirmados y advierte importes sin confirmar, sin anulados", () => {
  const pendientes: Cheque[] = [
    { ...base, ingresoRegistrado: false, importe: "0.10" },
    { ...base, id: "2", ingresoRegistrado: false, importe: "0.20" },
    { ...base, id: "3", ingresoRegistrado: true, importe: "20.00" },
    { ...base, id: "4", ingresoRegistrado: null, importe: "5.25" },
    { ...base, id: "5", ingresoRegistrado: false, estado: "ANULADO", importe: "100.00" },
    { ...base, id: "6", ingresoRegistrado: null, estado: "ANULADO", importe: "90.00" },
  ]
  assert.deepEqual(resumenIngreso(pendientes), { pendiente: 0.3, sinConfirmar: 5.25, cantidadSinConfirmar: 1 })
  assert.equal(resumenIngreso([{ ...pendientes[0], ingresoRegistrado: true }, ...pendientes.slice(1)]).pendiente, 0.2)
  assert.equal(resumenIngreso(pendientes).pendiente, 0.3)
})

test("el saldo mensual se limita al tipo y banco elegidos", () => {
  const muestra = [
    { ...base, ingresoRegistrado: false },
    { ...base, id: "2", ingresoRegistrado: false, banco: "Banco B", importe: "10.00" },
    { ...base, id: "3", ingresoRegistrado: false, fechaPago: "2027-02-01T00:00:00Z", importe: "20.00" },
    { ...base, id: "4", ingresoRegistrado: false, tipo: "TERCERO" as const, importe: "30.00" },
  ]
  const mesBanco = filtrarCheques(muestra, { tipo: "PROPIO", banco: "Banco A", mes: "2027-01", busqueda: "" })
  assert.equal(resumenIngreso(mesBanco).pendiente, 0.1)
})

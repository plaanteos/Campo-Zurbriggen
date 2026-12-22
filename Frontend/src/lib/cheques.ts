import type { Cheque } from "./types"
import { num } from "./format.ts"

export function filtrarCheques(
  cheques: Cheque[],
  filtros: { tipo: "TODOS" | Cheque["tipo"]; banco: string; mes: string; busqueda: string },
) {
  const busqueda = filtros.busqueda.toLowerCase()
  return cheques.filter((c) =>
    (filtros.tipo === "TODOS" || c.tipo === filtros.tipo) &&
    (!filtros.banco || c.banco === filtros.banco) &&
    (!filtros.mes || c.fechaPago.slice(0, 7) === filtros.mes) &&
    `${c.numero} ${c.banco} ${c.librador ?? ""} ${c.destinatario ?? ""} ${c.pago?.sentido === "EMITIDO" ? c.pago.tercero.nombre : ""}`.toLowerCase().includes(busqueda),
  )
}

export function acumularCheques(cheques: Cheque[]) {
  let centavos = 0
  return cheques.map((cheque) => {
    centavos += Math.round(num(cheque.importe) * 100)
    return { cheque, acumulado: centavos / 100 }
  })
}

export function resumenIngreso(cheques: Cheque[]) {
  let pendiente = 0
  let sinConfirmar = 0
  let cantidadSinConfirmar = 0
  for (const cheque of cheques) {
    if (cheque.estado === "ANULADO") continue
    const centavos = Math.round(num(cheque.importe) * 100)
    if (cheque.ingresoRegistrado === false) pendiente += centavos
    if (cheque.ingresoRegistrado === null) {
      sinConfirmar += centavos
      cantidadSinConfirmar++
    }
  }
  return { pendiente: pendiente / 100, sinConfirmar: sinConfirmar / 100, cantidadSinConfirmar }
}

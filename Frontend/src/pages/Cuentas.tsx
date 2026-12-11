import { useEffect, useMemo, useState } from "react"
import type { CuentaCorriente, Tercero } from "../lib/types"
import { useApiData } from "../lib/useApiData"
import { fecha, money, num } from "../lib/format"
import { Button, ErrorState, Icon, Loading, PageHeader, Pagination } from "../components/ui"
import { PagoForm } from "../components/forms"

export function Cuentas() {
  const terceros = useApiData<Tercero[]>("/terceros")
  const [terceroId, setTerceroId] = useState("")
  const [direccion, setDireccion] = useState<"COMPRA" | "VENTA">("COMPRA")
  const [nuevoPago, setNuevoPago] = useState(false)
  const [errorExportacion, setErrorExportacion] = useState<string | null>(null)

  useEffect(() => {
    if (!terceroId && terceros.data && terceros.data.length > 0) {
      setTerceroId(terceros.data[0].id)
    }
  }, [terceroId, terceros.data])

  const { data, loading, error, reload } = useApiData<CuentaCorriente>(
    terceroId
      ? `/pagos/cuenta-corriente?terceroId=${encodeURIComponent(terceroId)}&direccion=${direccion}`
      : null,
  )

  const tercero = useMemo(
    () => terceros.data?.find((t) => t.id === terceroId),
    [terceros.data, terceroId],
  )

  const totalDebe = (data?.movimientos ?? []).reduce((acc, m) => acc + num(m.debe), 0)
  const totalHaber = (data?.movimientos ?? []).reduce((acc, m) => acc + num(m.haber), 0)

  const imprimirExtracto = () => {
    if (!data || !tercero) return

    const ventana = window.open("", "_blank", "width=900,height=700")
    if (!ventana) {
      setErrorExportacion("No se pudo abrir la ventana de impresión. Permití las ventanas emergentes e intentá de nuevo.")
      return
    }

    const escapar = (valor: string) =>
      valor.replace(/[&<>"']/g, (caracter) => {
        const entidades: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }
        return entidades[caracter]
      })
    const movimientos = data.movimientos
      .map(
        (movimiento) => `
          <tr>
            <td>${escapar(fecha(movimiento.fecha))}</td>
            <td>${escapar(movimiento.comprobante)}</td>
            <td>${escapar(movimiento.comprobante.startsWith("OP") ? "Pago" : movimiento.comprobante.startsWith("RC") ? "Cobro" : "Comprobante")}</td>
            <td class="number">${num(movimiento.debe) ? escapar(money(movimiento.debe)) : "—"}</td>
            <td class="number">${num(movimiento.haber) ? escapar(money(movimiento.haber)) : "—"}</td>
            <td class="number">${escapar(money(movimiento.saldo))}</td>
          </tr>`,
      )
      .join("")

    ventana.document.write(`<!doctype html>
      <html lang="es">
        <head>
          <meta charset="utf-8">
          <title>Extracto de cuenta corriente</title>
          <style>
            body{font:14px Arial,sans-serif;color:#26352b;margin:32px}
            h1{font-size:20px;margin:0 0 6px}
            p{color:#58665d;margin:4px 0}
            table{width:100%;border-collapse:collapse;margin-top:24px}
            th,td{padding:9px 8px;border-bottom:1px solid #dfe5df;text-align:left}
            th{background:#f2f5f2;font-size:11px;text-transform:uppercase}
            .number{text-align:right;white-space:nowrap}
            tfoot td{font-weight:bold;background:#f2f5f2}
            @media print{body{margin:12mm}}
          </style>
        </head>
        <body>
          <h1>Extracto de cuenta corriente</h1>
          <p>${escapar(direccion === "COMPRA" ? "Proveedor" : "Cliente")}: ${escapar(tercero.nombre)}</p>
          <p>CUIT: ${escapar(tercero.cuit)}</p>
          <table>
            <thead><tr><th>Fecha</th><th>Comprobante</th><th>Concepto</th><th class="number">Débito</th><th class="number">Crédito</th><th class="number">Saldo</th></tr></thead>
            <tbody>${movimientos || '<tr><td colspan="6">Sin movimientos</td></tr>'}</tbody>
            <tfoot><tr><td colspan="3">Saldos del período</td><td class="number">${escapar(money(totalDebe))}</td><td class="number">${escapar(money(totalHaber))}</td><td class="number">${escapar(money(data.saldo))}</td></tr></tfoot>
          </table>
        </body>
      </html>`)
    ventana.document.close()
    ventana.focus()
    ventana.print()
    setErrorExportacion(null)
  }

  return (
    <div className="content">
      <PageHeader
        eyebrow="FINANZAS"
        title="Cuentas corrientes"
        subtitle="Saldos y movimientos de clientes y proveedores"
      />
      <div className="account-selector">
        <div className="entity-mark">
          {(tercero?.nombre ?? "CC")
            .split(" ")
            .slice(0, 2)
            .map((x) => x[0])
            .join("")
            .toUpperCase()}
        </div>
        <div>
          <span>{direccion === "COMPRA" ? "PROVEEDOR SELECCIONADO" : "CLIENTE SELECCIONADO"}</span>
          <strong>{tercero?.nombre ?? "Seleccioná un tercero"}</strong>
          <small>CUIT {tercero?.cuit ?? "—"}</small>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            className="selectlike"
            onClick={() => setDireccion(direccion === "COMPRA" ? "VENTA" : "COMPRA")}
          >
            {direccion === "COMPRA" ? "Compras (a pagar)" : "Ventas (a cobrar)"} <span>⌄</span>
          </button>
          <select
            className="selectlike"
            value={terceroId}
            onChange={(e) => setTerceroId(e.target.value)}
          >
            {(terceros.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>
      {terceros.error && <ErrorState error={terceros.error} onRetry={terceros.reload} />}
      <div className="account-balance">
        {loading ? (
          <Loading />
        ) : !error ? (
          <>
            <div>
              <span>Saldo actual</span>
              <strong>{money(data?.saldo ?? 0)}</strong>
              <small>{direccion === "COMPRA" ? "Saldo a pagar" : "Saldo a cobrar"}</small>
            </div>
            <div>
              <span>Movimientos</span>
              <strong>{data?.movimientos.length ?? 0}</strong>
              <small>Débitos y créditos del período</small>
            </div>
            <div>
              <span>Último movimiento</span>
              <strong>{data?.movimientos.length ? fecha(data.movimientos[data.movimientos.length - 1].fecha) : "—"}</strong>
              <small>{data?.movimientos.length ? data.movimientos[data.movimientos.length - 1].comprobante : "Sin movimientos"}</small>
            </div>
            <div className="account-actions">
              <Button variant="secondary" icon="download" onClick={imprimirExtracto} disabled={!data || Boolean(error)}>
                Imprimir extracto
              </Button>
              <Button icon="plus" onClick={() => setNuevoPago(true)} disabled={!terceroId}>
                Registrar pago
              </Button>
            </div>
          </>
        ) : null}
      </div>
      {errorExportacion && <p className="form-error" role="alert">{errorExportacion}</p>}
      <div className="ledger">
        <div className="ledger-head">
          <div>
            <h2>Extracto de movimientos</h2>
            <p>Facturas, notas y pagos del tercero</p>
          </div>
          <div className="ledger-legend">
            <span>
              <i className="debit" />
              Débitos
            </span>
            <span>
              <i className="credit" />
              Créditos
            </span>
          </div>
        </div>
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>FECHA</th>
                  <th>COMPROBANTE</th>
                  <th>CONCEPTO</th>
                  <th className="right">DÉBITO</th>
                  <th className="right">CRÉDITO</th>
                  <th className="right">SALDO</th>
                </tr>
              </thead>
              <tbody>
                {(data?.movimientos ?? []).map((m, i) => (
                  <tr key={`${m.comprobante}-${i}`}>
                    <td>{fecha(m.fecha)}</td>
                    <td>
                      <strong>{m.comprobante}</strong>
                    </td>
                    <td>{m.comprobante.startsWith("OP") ? "Pago" : m.comprobante.startsWith("RC") ? "Cobro" : "Comprobante"}</td>
                    <td className="right debit-value">{num(m.debe) ? money(m.debe) : "—"}</td>
                    <td className="right credit-value">{num(m.haber) ? money(m.haber) : "—"}</td>
                    <td className="right amount">{money(m.saldo)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>SALDOS DEL PERÍODO</td>
                  <td className="right">{money(totalDebe)}</td>
                  <td className="right">{money(totalHaber)}</td>
                  <td className="right">{money(data?.saldo ?? 0)}</td>
                </tr>
              </tfoot>
            </table>
            {(data?.movimientos ?? []).length === 0 && (
              <p className="table-empty">El tercero no tiene movimientos en esta cuenta.</p>
            )}
          </div>
        )}
        <Pagination total={`Mostrando ${data?.movimientos.length ?? 0} movimientos`} />
      </div>
      <p className="hint" style={{ marginTop: 8 }}>
        <Icon name="warning" size={13} /> El extracto incluye facturas, notas de crédito y pagos del tercero.
      </p>
      {nuevoPago && (
        <PagoForm
          onClose={() => setNuevoPago(false)}
          onDone={() => {
            setNuevoPago(false)
            void reload()
          }}
        />
      )}
    </div>
  )
}

import { Fragment, useMemo, useState } from "react"
import type { Remito } from "../lib/types"
import { useApiData } from "../lib/useApiData"
import { ETIQUETA_ESTADO_REMITO, fecha, money, num } from "../lib/format"
import {
  Badge,
  ErrorState,
  Filters,
  Loading,
  PageHeader,
  Pagination,
  type BadgeTone,
} from "../components/ui"
import { RemitoForm } from "../components/forms"
import { ApiError, apiPatch } from "../lib/api"

const TONO: Record<string, BadgeTone> = {
  PENDIENTE_FACTURA: "warning",
  FACTURADO: "success",
  ANULADO: "neutral",
}

const TIPO: Record<string, string> = {
  COMPRA: "Compra",
  ENTREGA: "Entrega",
  TRASLADO: "Traslado",
}

export function Remitos() {
  const { data, loading, error, reload } = useApiData<Remito[]>("/remitos")
  const [busqueda, setBusqueda] = useState("")
  const [nuevo, setNuevo] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const [productos, setProductos] = useState("")
  const [guardando, setGuardando] = useState(false)
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null)

  const guardarProductos = async (id: string) => {
    setGuardando(true)
    setErrorDetalle(null)
    try {
      await apiPatch(`/remitos/${id}/productos`, {
        productos: productos.split("\n").map((p) => p.trim()).filter(Boolean),
      })
      await reload()
      setEditando(null)
    } catch (error) {
      setErrorDetalle(error instanceof ApiError ? error.message : "No se pudo guardar el detalle. Verificá tu conexión.")
    } finally {
      setGuardando(false)
    }
  }

  const remitos = useMemo(
    () =>
      (data ?? []).filter((r) =>
        `${r.numero} ${r.tercero?.nombre ?? ""} ${r.tercero?.cuit ?? ""}`
          .toLowerCase()
          .includes(busqueda.toLowerCase()),
      ),
    [data, busqueda],
  )

  const hoyLocal = new Date()
  const mesActual = `${hoyLocal.getFullYear()}-${String(hoyLocal.getMonth() + 1).padStart(2, "0")}`
  // Las fechas de negocio llegan en UTC: se comparan por día calendario.

  const delMes = remitos.filter((r) => r.fecha.slice(0, 7) === mesActual).length
  const sinFacturar = remitos.filter((r) => r.estado === "PENDIENTE_FACTURA").length
  const facturados = remitos.filter((r) => r.estado === "FACTURADO").length
  const montoPendiente = remitos
    .filter((r) => r.estado === "PENDIENTE_FACTURA")
    .reduce((acc, r) => acc + num(r.importe), 0)

  return (
    <div className="content">
      <PageHeader
        eyebrow="ADMINISTRACIÓN"
        title="Remitos"
        subtitle="Comprobantes de compra, entrega y traslado"
        action="Nuevo remito"
        onAction={() => setNuevo(true)}
      />
      <div className="summary-line compact-summary">
        <div>
          <span>Remitos del mes</span>
          <strong>{delMes}</strong>
        </div>
        <div>
          <span>Sin facturar</span>
          <strong>{sinFacturar}</strong>
        </div>
        <div>
          <span>Facturados</span>
          <strong>{facturados}</strong>
        </div>
        <div>
          <span>Monto sin facturar</span>
          <strong>{money(montoPendiente)}</strong>
        </div>
      </div>
      <div className="table-panel">
        <Filters
          search="Buscar número, proveedor o CUIT..."
          value={busqueda}
          onChange={setBusqueda}
        />
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>NÚMERO</th>
                  <th>FECHA</th>
                  <th>TIPO</th>
                  <th>PROVEEDOR / DESTINO</th>
                  <th className="right">IMPORTE</th>
                  <th>ESTADO</th>
                  <th>PRODUCTOS</th>
                </tr>
              </thead>
              <tbody>
                {remitos.map((r) => (
                  <Fragment key={r.id}>
                  <tr>
                    <td>
                      <strong>{r.numero}</strong>
                    </td>
                    <td>{fecha(r.fecha)}</td>
                    <td>{TIPO[r.tipo]}</td>
                    <td>
                      <strong className="regular">{r.tercero?.nombre ?? "—"}</strong>
                      <small>{r.tercero?.cuit}</small>
                    </td>
                    <td className="right amount">{money(r.importe)}</td>
                    <td>
                      <Badge tone={TONO[r.estado]}>{ETIQUETA_ESTADO_REMITO[r.estado]}</Badge>
                    </td>
                    <td>
                      <button type="button" className="btn secondary" disabled={guardando} onClick={() => {
                        setEditando(editando === r.id ? null : r.id)
                        setProductos(r.productos.map((p) => p.descripcion).join("\n"))
                        setErrorDetalle(null)
                      }}>
                        {r.productos.length ? `Ver / editar (${r.productos.length})` : "Agregar detalle"}
                      </button>
                    </td>
                  </tr>
                  {editando === r.id && (
                    <tr><td colSpan={7}>
                      <div className="form-grid"><label className="full">
                        Productos del remito {r.numero} (uno por línea)
                        <textarea value={productos} onChange={(e) => setProductos(e.target.value)} rows={4} disabled={guardando} />
                      </label></div>
                      <p className="hint">El detalle no modifica stock ni importe.</p>
                      {errorDetalle && <p className="form-error" role="alert">{errorDetalle}</p>}
                      <button type="button" className="btn primary" disabled={guardando} onClick={() => void guardarProductos(r.id)}>
                        {guardando ? "Guardando..." : "Guardar detalle"}
                      </button>
                    </td></tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
            {remitos.length === 0 && <p className="table-empty">No hay remitos para mostrar.</p>}
          </div>
        )}
        <Pagination total={`Mostrando ${remitos.length} remitos`} />
      </div>
      {nuevo && (
        <RemitoForm
          onClose={() => setNuevo(false)}
          onDone={() => {
            setNuevo(false)
            void reload()
          }}
        />
      )}
    </div>
  )
}

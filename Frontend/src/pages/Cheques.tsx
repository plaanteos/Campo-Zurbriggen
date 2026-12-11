import { useMemo, useState } from "react"
import type { Cheque } from "../lib/types"
import { useApiData } from "../lib/useApiData"
import { ETIQUETA_ESTADO_CHEQUE, fecha, money, num } from "../lib/format"
import {
  Badge,
  ErrorState,
  Filters,
  Loading,
  PageHeader,
  Pagination,
  type BadgeTone,
} from "../components/ui"
import { ChequeForm } from "../components/forms"
import { ApiError, apiPatch } from "../lib/api"

const TONO: Record<string, BadgeTone> = {
  EN_CARTERA: "warning",
  DEPOSITADO: "success",
  COBRADO: "success",
  RECHAZADO: "danger",
  ENTREGADO: "info",
  ANULADO: "neutral",
}

const ESTADOS: Cheque["estado"][] = [
  "EN_CARTERA",
  "DEPOSITADO",
  "COBRADO",
  "RECHAZADO",
  "ENTREGADO",
  "ANULADO",
]

export function Cheques() {
  const { data, loading, error, reload } = useApiData<Cheque[]>("/cheques")
  const [busqueda, setBusqueda] = useState("")
  const [nuevo, setNuevo] = useState(false)
  const [actualizandoId, setActualizandoId] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<{ id: string; mensaje: string } | null>(null)

  const cambiarEstado = async (cheque: Cheque, estado: Cheque["estado"]) => {
    if (estado === cheque.estado) return
    const nombreEstado = ETIQUETA_ESTADO_CHEQUE[estado]
    if (!window.confirm(`¿Confirmás cambiar el estado del cheque ${cheque.numero} a “${nombreEstado}”?`)) {
      return
    }

    setActualizandoId(cheque.id)
    setErrorAccion(null)
    try {
      await apiPatch(`/cheques/${cheque.id}/estado`, { estado })
      await reload()
    } catch (error) {
      setErrorAccion({
        id: cheque.id,
        mensaje: error instanceof ApiError ? error.message : "No se pudo conectar con el servidor. Verificá tu conexión e intentá de nuevo.",
      })
    } finally {
      setActualizandoId(null)
    }
  }

  const cheques = useMemo(
    () =>
      (data ?? []).filter((c) =>
        `${c.numero} ${c.banco} ${c.librador ?? ""}`.toLowerCase().includes(busqueda.toLowerCase()),
      ),
    [data, busqueda],
  )

  const suma = (estado: string) =>
    cheques.filter((c) => c.estado === estado).reduce((acc, c) => acc + num(c.importe), 0)

  const enCartera = suma("EN_CARTERA")
  const depositados = suma("DEPOSITADO")
  const rechazados = cheques.filter((c) => c.estado === "RECHAZADO").length
  // fechaPago llega como fecha UTC; se compara por día calendario para no perder el día actual en UTC-3.
  const diaLocal = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  const ahora = new Date()
  const hoy = diaLocal(ahora)
  ahora.setDate(ahora.getDate() + 15)
  const limite = diaLocal(ahora)
  const porVencer = cheques
    .filter((c) => {
      const vencimiento = c.fechaPago.slice(0, 10)
      return c.estado === "EN_CARTERA" && vencimiento >= hoy && vencimiento <= limite
    })
    .reduce((acc, c) => acc + num(c.importe), 0)

  return (
    <div className="content">
      <PageHeader
        eyebrow="FINANZAS"
        title="Gestión de cheques"
        subtitle="Cheques propios y de terceros · cartera y vencimientos"
        action="Registrar cheque"
        onAction={() => setNuevo(true)}
      />
      <div className="summary-line compact-summary">
        <div>
          <span>En cartera</span>
          <strong>{money(enCartera)}</strong>
        </div>
        <div>
          <span>A vencer (15 días)</span>
          <strong>{money(porVencer)}</strong>
        </div>
        <div>
          <span>Depositados</span>
          <strong>{money(depositados)}</strong>
        </div>
        <div>
          <span>Rechazados</span>
          <strong>{rechazados}</strong>
        </div>
      </div>
      <div className="table-panel">
        <Filters search="Buscar número, banco o librador..." value={busqueda} onChange={setBusqueda} />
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
                  <th>BANCO</th>
                  <th>TITULAR</th>
                  <th>TIPO</th>
                  <th>EMISIÓN</th>
                  <th>VENCIMIENTO</th>
                  <th className="right">IMPORTE</th>
                  <th>ESTADO</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                {cheques.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.numero}</strong>
                    </td>
                    <td>{c.banco}</td>
                    <td>{c.librador ?? c.pago?.tercero.nombre ?? "—"}</td>
                    <td>{c.tipo === "PROPIO" ? "Propio" : "Tercero"}</td>
                    <td>{fecha(c.fechaEmision)}</td>
                    <td>{fecha(c.fechaPago)}</td>
                    <td className="right amount">{money(c.importe)}</td>
                    <td>
                      <Badge tone={TONO[c.estado]}>{ETIQUETA_ESTADO_CHEQUE[c.estado]}</Badge>
                    </td>
                    <td>
                      <select
                        id={`estado-cheque-${c.id}`}
                        className="selectlike"
                        aria-label={`Cambiar estado de ${c.numero}`}
                        value={c.estado}
                        disabled={actualizandoId !== null}
                        onChange={(event) => void cambiarEstado(c, event.target.value as Cheque["estado"])}
                      >
                        {ESTADOS.map((estado) => (
                          <option key={estado} value={estado}>
                            {ETIQUETA_ESTADO_CHEQUE[estado]}
                          </option>
                        ))}
                      </select>
                      {errorAccion?.id === c.id && <small className="form-error" role="alert">{errorAccion.mensaje}</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {cheques.length === 0 && <p className="table-empty">No hay cheques registrados.</p>}
          </div>
        )}
        <Pagination total={`Mostrando ${cheques.length} cheques`} />
      </div>
      {nuevo && (
        <ChequeForm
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

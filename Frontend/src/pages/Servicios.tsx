import { useMemo, useState } from "react"
import { apiDelete } from "../lib/api"
import type { Servicio } from "../lib/types"
import { useApiData } from "../lib/useApiData"
import { ETIQUETA_CULTIVO, ETIQUETA_ESTADO_SERVICIO, money, num, numero } from "../lib/format"
import {
  Badge,
  Button,
  ErrorState,
  Filters,
  Loading,
  PageHeader,
  Pagination,
  type BadgeTone,
} from "../components/ui"
import { ServicioForm } from "../components/forms"

const TONO: Record<string, BadgeTone> = {
  PENDIENTE: "warning",
  EN_EJECUCION: "info",
  FINALIZADO: "success",
}
const fecha = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-AR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" })
}

export function Servicios() {
  const { data, loading, error, reload } = useApiData<Servicio[]>("/servicios")
  const [busqueda, setBusqueda] = useState("")
  const [formulario, setFormulario] = useState<"nuevo" | Servicio | null>(null)
  const [borrando, setBorrando] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)

  const servicios = useMemo(
    () =>
      (data ?? []).filter((s) =>
        `${s.labor} ${s.loteCampania?.lote.establecimiento.nombre ?? ""} ${s.tercero?.nombre ?? ""}`
          .toLowerCase()
          .includes(busqueda.toLowerCase()),
      ),
    [data, busqueda],
  )

  const ahora = new Date()
  const mesActual = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`
  const delMes = servicios.filter((s) => s.fecha.slice(0, 7) === mesActual)
  const costoTotal = servicios.reduce((acc, s) => acc + num(s.costo), 0)
  const superficie = servicios.reduce(
    (acc, s) => acc + num(s.loteCampania?.sembradoHa ?? 0),
    0,
  )

  return (
    <div className="content">
      <PageHeader
        eyebrow="OPERACIONES"
        title="Servicios agropecuarios"
        subtitle="Planificación y control de labores propias y contratadas"
        action="Nuevo servicio"
        onAction={() => setFormulario("nuevo")}
      />
      {errorAccion && <p className="form-error" role="alert">{errorAccion}</p>}
      <div className="summary-line compact-summary">
        <div>
          <span>Trabajos del mes</span>
          <strong>{delMes.length}</strong>
        </div>
        <div>
          <span>Costo acumulado</span>
          <strong>{money(costoTotal)}</strong>
        </div>
        <div>
          <span>En ejecución</span>
          <strong>{servicios.filter((s) => s.estado === "EN_EJECUCION").length}</strong>
        </div>
        <div>
          <span>Superficie intervenida</span>
          <strong>{numero(superficie, 0)} ha</strong>
        </div>
      </div>
      <div className="table-panel">
        <Filters search="Buscar labor, campo o proveedor..." value={busqueda} onChange={setBusqueda} />
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>FECHA</th>
                  <th>LABOR</th>
                  <th>CAMPO / LOTE</th>
                  <th>PROVEEDOR</th>
                  <th className="right">SUPERFICIE</th>
                  <th className="right">COSTO</th>
                  <th>TIPO</th>
                  <th>ESTADO</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {servicios.map((s) => (
                  <tr key={s.id}>
                    <td>{fecha(s.fecha)}</td>
                    <td>
                      <strong>{s.labor}</strong>
                    </td>
                    <td>
                      {s.loteCampania
                        ? `${s.loteCampania.lote.establecimiento.nombre} · ${s.loteCampania.lote.nombre}`
                        : "Sin asignar"}
                      {s.loteCampania && (
                        <small>{ETIQUETA_CULTIVO[s.loteCampania.cultivo] ?? s.loteCampania.cultivo}</small>
                      )}
                    </td>
                    <td>{s.tercero?.nombre ?? (s.tipo === "PROPIO" ? "Equipo propio" : "Sin asignar")}</td>
                    <td className="right amount">
                      {s.loteCampania ? `${numero(s.loteCampania.sembradoHa, 0)} ha` : "—"}
                    </td>
                    <td className="right amount">{money(s.costo)}</td>
                    <td>{s.tipo === "PROPIO" ? "Propio" : "Contratado"}</td>
                    <td>
                      <Badge tone={TONO[s.estado]}>{ETIQUETA_ESTADO_SERVICIO[s.estado]}</Badge>
                    </td>
                    <td>
                      <Button variant="ghost" disabled={!!borrando} onClick={() => setFormulario(s)}>Editar</Button>
                      <Button variant="ghost" disabled={!!borrando} onClick={async () => {
                        if (!confirm(`¿Eliminar el servicio "${s.labor}"?`)) return
                        setBorrando(s.id)
                        setErrorAccion(null)
                        try {
                          await apiDelete(`/servicios/${s.id}`)
                          await reload()
                        } catch (e) {
                          setErrorAccion(e instanceof Error ? e.message : "No se pudo eliminar el servicio")
                        } finally {
                          setBorrando(null)
                        }
                      }}>{borrando === s.id ? "Eliminando..." : "Eliminar"}</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {servicios.length === 0 && <p className="table-empty">No hay servicios registrados.</p>}
          </div>
        )}
        <Pagination total={`Mostrando ${servicios.length} servicios`} />
      </div>
      {formulario && (
        <ServicioForm
          inicial={formulario === "nuevo" ? undefined : formulario}
          onClose={() => setFormulario(null)}
          onDone={() => {
            setFormulario(null)
            void reload()
          }}
        />
      )}
    </div>
  )
}

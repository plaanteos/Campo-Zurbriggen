import { useState } from "react"
import type { Workbook } from "exceljs"
import { ApiError, apiPost } from "../lib/api"
import { leerHojaCosecha, leerLibroCosecha, type FilaCosechaExcel } from "../lib/importarCosechas"
import type { LoteCampania } from "../lib/types"
import { Button } from "./ui"
import { FormError, Modal } from "./Modal"

export function ImportarCosechas({ lotes, onClose, onDone }: {
  lotes: LoteCampania[]
  onClose: () => void
  onDone: () => void
}) {
  const [libro, setLibro] = useState<Workbook | null>(null)
  const [hoja, setHoja] = useState("")
  const [filas, setFilas] = useState<FilaCosechaExcel[]>([])
  const [asignaciones, setAsignaciones] = useState<Record<string, string>>({})
  const [seleccion, setSeleccion] = useState<number[]>([])
  const [estado, setEstado] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cargar = async (archivo: File | undefined) => {
    setError(null)
    setLibro(null)
    setHoja("")
    setFilas([])
    setSeleccion([])
    setAsignaciones({})
    if (!archivo) return
    if (!archivo.name.toLowerCase().endsWith(".xlsx") || archivo.size > 10 * 1024 * 1024) {
      setError("Elegí un archivo .xlsx de hasta 10 MB.")
      return
    }
    try {
      setLibro(await leerLibroCosecha(await archivo.arrayBuffer()))
    } catch {
      setError("No se pudo leer el archivo Excel. Comprobá que sea un .xlsx válido.")
    }
  }
  const elegirHoja = (nombre: string) => {
    setHoja(nombre)
    setFilas([])
    setSeleccion([])
    setAsignaciones({})
    setError(null)
    if (!nombre || !libro) return
    try {
      const elegida = libro.getWorksheet(nombre)
      if (!elegida) throw new Error("No se encontró la hoja seleccionada.")
      setFilas(leerHojaCosecha(elegida))
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo leer la hoja.")
    }
  }
  const ubicaciones = [...new Set(filas.map((f) => f.ubicacion).filter(Boolean))]
  const problemas = (f: FilaCosechaExcel) => {
    const errores = [...f.problemas]
    const lote = lotes.find((l) => l.id === asignaciones[f.ubicacion])
    if (!lote) errores.push("Asigná un lote y campaña a la ubicación")
    if (f.factor && lote && !["TRIGO", "GIRASOL"].includes(lote.cultivo)) errores.push("Factor no admitido para este cultivo; revisá la fila en Excel")
    if ((f.cartaPorte?.length ?? 0) > 40 || (f.equipoTrilla?.length ?? 0) > 60 || (f.observaciones?.length ?? 0) > 300)
      errores.push("Texto demasiado largo para importar")
    return errores
  }
  const guardar = async () => {
    setError(null)
    const elegidas = filas.filter((f) => seleccion.includes(f.fila))
    if (!estado || !elegidas.length || elegidas.length > 500 || elegidas.some((f) => problemas(f).length)) {
      setError("Elegí el estado y seleccioná únicamente filas válidas con lote asignado.")
      return
    }
    if (!confirm(`¿Importar ${elegidas.length} viajes como ${estado === "ENTREGADA" ? "entregados (sumarán stock)" : "en tránsito"}?`)) return
    setGuardando(true)
    try {
      const cargas = elegidas.map(({ fila: _fila, problemas: _problemas, ubicacion, ...f }) => ({
        ...f, loteCampaniaId: asignaciones[ubicacion], estado,
      }))
      await apiPost("/cosechas/importar", { cargas })
      onDone()
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.detalles && typeof e.detalles === "object" && "conflictos" in e.detalles && Array.isArray(e.detalles.conflictos)) {
        const posiciones = e.detalles.conflictos.flatMap((c: unknown) =>
          c && typeof c === "object" && "filas" in c && Array.isArray(c.filas) ? c.filas : []
        ).filter((i: unknown): i is number => typeof i === "number")
        const duplicadas = [...new Set(posiciones.map((i: number) => elegidas[i - 1]?.fila).filter((i): i is number => i !== undefined))]
        setError(`No se importó ninguna fila: posibles duplicados en filas del Excel ${duplicadas.join(", ") || "(sin identificar)"}. Revisá los viajes existentes o la selección.`)
      } else {
        setError(e instanceof Error ? e.message : "No se pudo importar el archivo.")
      }
    } finally {
      setGuardando(false)
    }
  }
  return (
    <Modal title="Importar viajes desde Excel" eyebrow="COSECHAS" wide onClose={guardando ? () => {} : onClose}
      footer={<><span>{seleccion.length} viajes seleccionados</span><div>
        <Button variant="secondary" disabled={guardando} onClick={onClose}>Cancelar</Button>
        <Button disabled={guardando || !seleccion.length || !estado} onClick={() => void guardar()}>
          {guardando ? "Importando..." : "Importar seleccionados"}
        </Button>
      </div></>}>
      <div className="form-section">
        <p>El archivo se lee en tu navegador. Revisá las filas y asigná cada ubicación a una siembra existente. Las tolvas, ventas y filas incompletas no se importan como camiones.</p>
        <label>Archivo Excel (.xlsx)
          <input type="file" accept=".xlsx" disabled={guardando} onChange={(e) => void cargar(e.target.files?.[0])} />
        </label>
        {libro && <label>Hoja
          <select value={hoja} onChange={(e) => elegirHoja(e.target.value)} disabled={guardando}>
            <option value="">Seleccionar</option>
            {libro.worksheets.map((h) => <option key={h.id} value={h.name}>{h.name}</option>)}
          </select>
        </label>}
        {filas.length > 0 && <>
          <p>Asigná la campaña y cultivo correctos para cada ubicación; no se crean campos ni lotes automáticamente.</p>
          {ubicaciones.map((ubicacion) => <label key={ubicacion}>{ubicacion}
            <select value={asignaciones[ubicacion] ?? ""} disabled={guardando} onChange={(e) => {
              setAsignaciones({ ...asignaciones, [ubicacion]: e.target.value })
              setSeleccion([])
            }}>
              <option value="">Seleccionar lote / campaña / cultivo</option>
              {lotes.map((l) => <option key={l.id} value={l.id}>{l.lote.establecimiento.nombre} · {l.lote.nombre} · {l.campania.nombre} · {l.cultivo}</option>)}
            </select>
          </label>)}
          <label>Estado para los viajes seleccionados
            <select value={estado} disabled={guardando} onChange={(e) => setEstado(e.target.value)}>
              <option value="">Seleccionar explícitamente</option>
              <option value="EN_TRANSITO">En tránsito (sin ingreso de stock)</option>
              <option value="ENTREGADA">Entregada (genera ingreso de stock)</option>
            </select>
          </label>
          <p>Revisá los valores de factor: el Excel también contiene cifras que podrían no ser porcentajes de pago. No se calcula liquidación automáticamente.</p>
          <div className="table-scroll"><table><thead><tr><th>Importar</th><th>Fila</th><th>Fecha trilla</th><th>Fecha transporte</th><th>Ubicación</th><th>Patente</th><th>Carta de porte</th><th>Humedad</th><th>Kg campo</th><th>Kg transporte</th><th>Kg limpios</th><th>Factor</th><th>Equipo</th><th>Observaciones</th><th>Revisión</th></tr></thead>
            <tbody>{filas.map((f) => {
              const errores = problemas(f)
              return <tr key={f.fila}><td><input aria-label={`Seleccionar fila ${f.fila}`} type="checkbox" disabled={guardando || !!errores.length}
                checked={seleccion.includes(f.fila)} onChange={(e) => setSeleccion(e.target.checked ? [...seleccion, f.fila] : seleccion.filter((i) => i !== f.fila))} /></td>
                <td>{f.fila}</td><td>{f.fecha || "—"}</td><td>{f.fechaTransporte ?? "—"}</td><td>{f.ubicacion || "—"}</td><td>{f.patente || "—"}</td>
                <td>{f.cartaPorte ?? "—"}</td><td>{f.humedad ?? "—"}</td><td>{f.kg || "—"}</td><td>{f.kgTransporte ?? "—"}</td><td>{f.kgLimpios ?? "—"}</td>
                <td>{f.factor ?? "—"}</td><td>{f.equipoTrilla ?? "—"}</td><td>{f.observaciones ?? "—"}</td><td>{errores.join("; ") || "Lista para revisar"}</td></tr>
            })}</tbody></table></div>
        </>}
        {hoja && !filas.length && !error && <p>No hay filas en esta hoja.</p>}
        <FormError error={error} />
      </div>
    </Modal>
  )
}

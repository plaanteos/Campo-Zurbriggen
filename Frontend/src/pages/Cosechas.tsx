import { useMemo, useState } from "react"
import { apiPatch } from "../lib/api"
import type { Cosecha } from "../lib/types"
import { useApiData } from "../lib/useApiData"
import { ETIQUETA_CULTIVO, ETIQUETA_ESTADO_CARGA, fecha, kg, num, numero, tn } from "../lib/format"
import { Badge, Button, ErrorState, Filters, Icon, Loading, PageHeader } from "../components/ui"
import { CosechaForm } from "../components/forms"

const nombreCultivo = (c: string) => ETIQUETA_CULTIVO[c] ?? c

const sumKg = (l: Cosecha[]) => l.reduce((a, c) => a + num(c.kg), 0)

const agrupar = <T,>(lista: Cosecha[], clave: (c: Cosecha) => string, armar: (k: string, l: Cosecha[]) => T) => {
  const m = new Map<string, Cosecha[]>()
  lista.forEach((c) => m.set(clave(c), [...(m.get(clave(c)) ?? []), c]))
  return [...m.entries()].map(([k, l]) => armar(k, l))
}

// Superficie sembrada: se cuenta una sola vez por lote/campaña aunque haya muchos camiones.
const hectareas = (l: Cosecha[]) => {
  const m = new Map<string, number>()
  l.forEach((c) => m.set(c.loteCampaniaId, num(c.loteCampania.sembradoHa)))
  return [...m.values()].reduce((a, b) => a + b, 0)
}

const rinde = (total: number, ha: number) => (ha > 0 ? `${numero(total / ha, 0)} kg/ha` : "—")

const exportar = (cargas: Cosecha[], nombre: string) => {
  const celda = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const filas = [
    ["Fecha", "Campo", "Lote", "Campaña", "Cultivo", "Patente", "Transportista", "Kilogramos", "Destino", "Estado"],
    ...cargas.map((c) => [
      fecha(c.fecha),
      c.loteCampania.lote.establecimiento.nombre,
      c.loteCampania.lote.nombre,
      c.loteCampania.campania.nombre,
      nombreCultivo(c.loteCampania.cultivo),
      c.camion.patente,
      c.transportista?.nombre ?? "",
      num(c.kg),
      c.destino?.nombre ?? "",
      ETIQUETA_ESTADO_CARGA[c.estado],
    ]),
  ]
  const csv = "\uFEFF" + filas.map((f) => f.map(celda).join(";")).join("\r\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = url
  a.download = `${nombre.replace(/[^\w-]+/g, "-").toLowerCase()}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function Cosechas() {
  const { data, loading, error, reload } = useApiData<Cosecha[]>("/cosechas")
  const [nueva, setNueva] = useState(false)
  const [seleccion, setSeleccion] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState("")
  const [entregando, setEntregando] = useState<string | null>(null)

  const clave = (c: Cosecha) => `${c.loteCampania.campania.nombre}|${c.loteCampania.cultivo}`

  const cosechas = useMemo(
    () =>
      agrupar(data ?? [], clave, (k, cargas) => {
        const [campania, cultivo] = k.split("|")
        const total = sumKg(cargas)
        const ha = hectareas(cargas)
        return {
          k,
          campania,
          cultivo,
          cargas,
          total,
          ha,
          camiones: new Set(cargas.map((c) => c.camion.patente)).size,
          enTransito: cargas.filter((c) => c.estado === "EN_TRANSITO").length,
          ultima: cargas.map((c) => c.fecha).sort().reverse()[0],
        }
      }).sort((a, b) => b.campania.localeCompare(a.campania) || a.cultivo.localeCompare(b.cultivo)),
    [data],
  )

  const actual = cosechas.find((c) => c.k === seleccion)

  const entregar = async (id: string) => {
    setEntregando(id)
    try {
      await apiPatch(`/cosechas/${id}/entregar`, {})
      await reload()
    } finally {
      setEntregando(null)
    }
  }

  const formulario = nueva && (
    <CosechaForm
      onClose={() => setNueva(false)}
      onDone={() => {
        setNueva(false)
        void reload()
      }}
    />
  )

  if (loading && !data) {
    return (
      <div className="content">
        <Loading />
      </div>
    )
  }

  if (error) {
    return (
      <div className="content">
        <ErrorState error={error} onRetry={reload} />
      </div>
    )
  }

  if (actual) {
    const { cargas } = actual
    const visibles = cargas.filter((c) =>
      `${c.camion.patente} ${c.transportista?.nombre ?? ""} ${c.destino?.nombre ?? ""} ${c.loteCampania.lote.nombre}`
        .toLowerCase()
        .includes(busqueda.toLowerCase()),
    )
    const porLote = agrupar(cargas, (c) => c.loteCampaniaId, (_, l) => ({ l, lc: l[0].loteCampania }))
    const porCamion = agrupar(cargas, (c) => c.camion.patente, (patente, l) => ({
      patente,
      l,
      transportistas: [...new Set(l.map((c) => c.transportista?.nombre).filter(Boolean))].join(", ") || "—",
    }))
    const porDestino = agrupar(cargas, (c) => c.destino?.nombre ?? "Sin destino", (destino, l) => ({ destino, l }))
    const titulo = `${nombreCultivo(actual.cultivo)} · Campaña ${actual.campania}`

    return (
      <div className="content">
        <PageHeader
          eyebrow="COSECHA"
          title={titulo}
          subtitle="Detalle completo de la cosecha: lotes, camiones, destinos y viajes"
          action="Registrar carga"
          onAction={() => setNueva(true)}
        >
          <Button variant="secondary" onClick={() => setSeleccion(null)}>
            ← Volver a cosechas
          </Button>
          <Button variant="secondary" icon="download" onClick={() => exportar(cargas, titulo)}>
            Exportar a Excel (CSV)
          </Button>
        </PageHeader>
        <div className="summary-line">
          <div>
            <span>Total cosechado</span>
            <strong>{tn(actual.total)}</strong>
            <small>{kg(actual.total)}</small>
          </div>
          <div>
            <span>Camiones distintos</span>
            <strong>{actual.camiones}</strong>
            <small>{cargas.length} viajes</small>
          </div>
          <div>
            <span>Superficie sembrada</span>
            <strong>{numero(actual.ha, 1)} ha</strong>
            <small>{porLote.length} lotes</small>
          </div>
          <div>
            <span>Rendimiento</span>
            <strong>{rinde(actual.total, actual.ha)}</strong>
            <small>{actual.enTransito} en tránsito</small>
          </div>
        </div>

        <div className="table-panel">
          <h3 className="panel-title">Por lote</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>CAMPO · LOTE</th>
                  <th>SIEMBRA</th>
                  <th className="right">HA SEMBRADAS</th>
                  <th className="right">VIAJES</th>
                  <th className="right">TOTAL</th>
                  <th className="right">RENDIMIENTO</th>
                </tr>
              </thead>
              <tbody>
                {porLote.map(({ l, lc }) => (
                  <tr key={lc.id}>
                    <td>
                      <strong>
                        {lc.lote.establecimiento.nombre} · {lc.lote.nombre}
                      </strong>
                    </td>
                    <td>{fecha(lc.fechaSiembra)}</td>
                    <td className="right">{numero(num(lc.sembradoHa), 1)} ha</td>
                    <td className="right">{l.length}</td>
                    <td className="right amount">{kg(sumKg(l))}</td>
                    <td className="right">{rinde(sumKg(l), num(lc.sembradoHa))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="table-panel">
          <h3 className="panel-title">Por camión</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>PATENTE</th>
                  <th>TRANSPORTISTA</th>
                  <th className="right">VIAJES</th>
                  <th className="right">TOTAL</th>
                  <th>PRIMER VIAJE</th>
                  <th>ÚLTIMO VIAJE</th>
                </tr>
              </thead>
              <tbody>
                {porCamion.map(({ patente, l, transportistas }) => {
                  const fechas = l.map((c) => c.fecha).sort()
                  return (
                    <tr key={patente}>
                      <td>
                        <span className="plate">{patente}</span>
                      </td>
                      <td>{transportistas}</td>
                      <td className="right">{l.length}</td>
                      <td className="right amount">{kg(sumKg(l))}</td>
                      <td>{fecha(fechas[0])}</td>
                      <td>{fecha(fechas[fechas.length - 1])}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="table-panel">
          <h3 className="panel-title">Por destino</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>DESTINO</th>
                  <th className="right">VIAJES</th>
                  <th className="right">TOTAL</th>
                  <th className="right">% DEL TOTAL</th>
                </tr>
              </thead>
              <tbody>
                {porDestino.map(({ destino, l }) => (
                  <tr key={destino}>
                    <td>{destino}</td>
                    <td className="right">{l.length}</td>
                    <td className="right amount">{kg(sumKg(l))}</td>
                    <td className="right">
                      {actual.total > 0 ? `${numero((sumKg(l) / actual.total) * 100, 1)} %` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="table-panel">
          <h3 className="panel-title">Todos los viajes</h3>
          <Filters search="Buscar patente, transportista, destino o lote..." value={busqueda} onChange={setBusqueda} />
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>FECHA</th>
                  <th>ORIGEN</th>
                  <th>PATENTE</th>
                  <th>TRANSPORTISTA</th>
                  <th className="right">CANTIDAD</th>
                  <th>DESTINO</th>
                  <th>ESTADO</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((c) => (
                  <tr key={c.id}>
                    <td>{fecha(c.fecha)}</td>
                    <td>
                      {c.loteCampania.lote.establecimiento.nombre} · {c.loteCampania.lote.nombre}
                    </td>
                    <td>
                      <span className="plate">{c.camion.patente}</span>
                    </td>
                    <td>{c.transportista?.nombre ?? "—"}</td>
                    <td className="right amount">{kg(c.kg)}</td>
                    <td>{c.destino?.nombre ?? "—"}</td>
                    <td>
                      <Badge tone={c.estado === "ENTREGADA" ? "success" : "info"}>
                        {ETIQUETA_ESTADO_CARGA[c.estado]}
                      </Badge>
                    </td>
                    <td>
                      {c.estado === "EN_TRANSITO" && (
                        <Button variant="ghost" onClick={() => void entregar(c.id)} disabled={entregando === c.id}>
                          {entregando === c.id ? "..." : "Entregar"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visibles.length === 0 && <p className="table-empty">No hay viajes que coincidan.</p>}
          </div>
        </div>
        {formulario}
      </div>
    )
  }

  const totalGeneral = sumKg(data ?? [])

  return (
    <div className="content">
      <PageHeader
        eyebrow="OPERACIONES"
        title="Cosechas, cargas y entregas"
        subtitle="Una cosecha por cultivo y campaña, con todos sus camiones. Tocá una para ver el detalle"
        action="Registrar carga"
        onAction={() => setNueva(true)}
      />
      <div className="operation-band">
        <div>
          <span>Cosechas registradas</span>
          <strong>{cosechas.length}</strong>
        </div>
        <div>
          <span>Viajes totales</span>
          <strong>{(data ?? []).length}</strong>
        </div>
        <div>
          <span>Volumen total</span>
          <strong>{tn(totalGeneral)}</strong>
        </div>
        <div>
          <span>En tránsito</span>
          <strong>{(data ?? []).filter((c) => c.estado === "EN_TRANSITO").length} cargas</strong>
        </div>
        <div className="band-action">
          <Icon name="truck" size={30} />
          <span>
            Última carga registrada
            <strong>{data?.[0] ? fecha(data[0].fecha) : "—"}</strong>
          </span>
        </div>
      </div>
      <div className="table-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>CAMPAÑA</th>
                <th>CULTIVO</th>
                <th className="right">CAMIONES</th>
                <th className="right">VIAJES</th>
                <th className="right">TOTAL</th>
                <th className="right">RENDIMIENTO</th>
                <th>ÚLTIMA CARGA</th>
                <th>ESTADO</th>
              </tr>
            </thead>
            <tbody>
              {cosechas.map((c) => (
                <tr
                  key={c.k}
                  className="clickable-row"
                  tabIndex={0}
                  onClick={() => {
                    setBusqueda("")
                    setSeleccion(c.k)
                  }}
                  onKeyDown={(e) => e.key === "Enter" && setSeleccion(c.k)}
                >
                  <td>
                    <strong>Campaña {c.campania}</strong>
                  </td>
                  <td>
                    <span className={`crop-dot ${c.cultivo.toLowerCase()}`} />
                    {nombreCultivo(c.cultivo)}
                  </td>
                  <td className="right">{c.camiones}</td>
                  <td className="right">{c.cargas.length}</td>
                  <td className="right amount">{tn(c.total)}</td>
                  <td className="right">{rinde(c.total, c.ha)}</td>
                  <td>{fecha(c.ultima)}</td>
                  <td>
                    <Badge tone={c.enTransito > 0 ? "info" : "success"}>
                      {c.enTransito > 0 ? `${c.enTransito} en tránsito` : "Todo entregado"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {cosechas.length === 0 && <p className="table-empty">No hay cargas registradas.</p>}
        </div>
      </div>
      {formulario}
    </div>
  )
}

import { useMemo, useState } from "react"
import { apiDelete, apiPatch, leerSesion } from "../lib/api"
import type { Campania, Cosecha, LoteCampania, Sesion } from "../lib/types"
import { useApiData } from "../lib/useApiData"
import { ETIQUETA_CULTIVO, ETIQUETA_ESTADO_CARGA, kg, num, numero, tn } from "../lib/format"
import { Badge, Button, ErrorState, Filters, Icon, Loading, PageHeader } from "../components/ui"
import { CargaDatosForm, CosechaForm, NuevoCampaniaForm, SiembraForm } from "../components/forms"
import { ImportarCosechas } from "../components/ImportarCosechas"

const nombreCultivo = (c: string) => ETIQUETA_CULTIVO[c] ?? c
const fecha = (iso?: string | null) => {
  const d = new Date(iso ?? "")
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-AR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" })
}
const sumKg = (l: Cosecha[]) => l.reduce((a, c) => a + num(c.kg), 0)
const sumOpc = (l: Cosecha[], campo: "kgTransporte" | "kgLimpios") => l.reduce((a, c) => a + (c[campo] ? num(c[campo]) : 0), 0)
const rinde = (total: number, ha: number) => (ha > 0 && total > 0 ? `${numero(total / ha, 0)} kg/ha` : "—")

const agrupar = <T,>(lista: Cosecha[], clave: (c: Cosecha) => string, armar: (k: string, l: Cosecha[]) => T) => {
  const m = new Map<string, Cosecha[]>()
  lista.forEach((c) => m.set(clave(c), [...(m.get(clave(c)) ?? []), c]))
  return [...m.entries()].map(([k, l]) => armar(k, l))
}

const exportar = (cargas: Cosecha[], nombre: string) => {
  const celda = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const filas = [
    ["Fecha trilla", "Fecha transporte", "Campo", "Lote", "Campaña", "Cultivo", "Patente", "Carta de porte", "Transportista", "Humedad %", "Kg campo", "Kg transporte", "Kg limpios", "Factor %", "Equipo de trilla", "Destino", "Estado", "Observaciones"],
    ...cargas.map((c) => [
      fecha(c.fecha),
      c.fechaTransporte ? fecha(c.fechaTransporte) : "",
      c.loteCampania.lote.establecimiento.nombre,
      c.loteCampania.lote.nombre,
      c.loteCampania.campania.nombre,
      nombreCultivo(c.loteCampania.cultivo),
      c.camion.patente,
      c.cartaPorte ?? "",
      c.transportista?.nombre ?? "",
      c.humedad ? num(c.humedad) : "",
      num(c.kg),
      c.kgTransporte ? num(c.kgTransporte) : "",
      c.kgLimpios ? num(c.kgLimpios) : "",
      c.factor ? num(c.factor) : "",
      c.equipoTrilla ?? "",
      c.destino?.nombre ?? "",
      ETIQUETA_ESTADO_CARGA[c.estado],
      c.observaciones ?? "",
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

type Resumen = {
  k: string
  campania: string
  cultivo: string
  siembras: LoteCampania[]
  cargas: Cosecha[]
  total: number
  ha: number
  camiones: number
  enTransito: number
  ultima?: string
}

export function Cosechas() {
  const cargasApi = useApiData<Cosecha[]>("/cosechas")
  const siembrasApi = useApiData<LoteCampania[]>("/campos/lotes-campania")
  const campaniasApi = useApiData<Campania[]>("/campos/campanias")
  const esAdmin = leerSesion<Sesion>()?.rol === "ADMIN"

  const [formulario, setFormulario] = useState<
    null | "carga" | "cosecha" | "campania" | "importar" | { datos: Cosecha } | { carga: { campania: string; cultivo: string } } | { cosecha: { campania?: string; cultivo?: string } }
  >(null)
  const [seleccion, setSeleccion] = useState<string | null>(null)
  const [filtroCampania, setFiltroCampania] = useState("")
  const [busqueda, setBusqueda] = useState("")
  const [trabajando, setTrabajando] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const [avisoImportacion, setAvisoImportacion] = useState("")

  const recargar = async () => {
    await Promise.all([cargasApi.reload(), siembrasApi.reload(), campaniasApi.reload()])
  }

  const cosechas: Resumen[] = useMemo(() => {
    const cargas = cargasApi.data ?? []
    const siembras = siembrasApi.data ?? []
    const claves = new Set<string>([
      ...siembras.map((s) => `${s.campania.nombre}|${s.cultivo}`),
      ...cargas.map((c) => `${c.loteCampania.campania.nombre}|${c.loteCampania.cultivo}`),
    ])
    return [...claves]
      .map((k) => {
        const [campania, cultivo] = k.split("|")
        const delGrupo = cargas.filter((c) => c.loteCampania.campania.nombre === campania && c.loteCampania.cultivo === cultivo)
        const sembradas = siembras.filter((s) => s.campania.nombre === campania && s.cultivo === cultivo)
        const total = sumKg(delGrupo)
        return {
          k,
          campania,
          cultivo,
          siembras: sembradas,
          cargas: delGrupo,
          total,
          ha: sembradas.reduce((a, s) => a + num(s.sembradoHa), 0),
          camiones: new Set(delGrupo.map((c) => c.camion.patente)).size,
          enTransito: delGrupo.filter((c) => c.estado === "EN_TRANSITO").length,
          ultima: delGrupo.map((c) => c.fecha).sort().reverse()[0],
        }
      })
      .sort((a, b) => b.campania.localeCompare(a.campania) || a.cultivo.localeCompare(b.cultivo))
  }, [cargasApi.data, siembrasApi.data])

  const accion = async (id: string, fn: () => Promise<unknown>) => {
    setTrabajando(id)
    setErrorAccion(null)
    try {
      await fn()
      await recargar()
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : "No se pudo completar la acción")
    } finally {
      setTrabajando(null)
    }
  }

  const cargando = (cargasApi.loading && !cargasApi.data) || (siembrasApi.loading && !siembrasApi.data) || (campaniasApi.loading && !campaniasApi.data)
  const falla = cargasApi.error ?? siembrasApi.error ?? campaniasApi.error

  const cerrar = () => setFormulario(null)
  const hecho = () => {
    setFormulario(null)
    void recargar()
  }

  const modales = (
    <>
      {formulario === "carga" && <CosechaForm onClose={cerrar} onDone={hecho} />}
      {typeof formulario === "object" && formulario && "carga" in formulario && (
        <CosechaForm onClose={cerrar} onDone={hecho} cosecha={formulario.carga} />
      )}
      {typeof formulario === "object" && formulario && "datos" in formulario && (
        <CargaDatosForm carga={formulario.datos} onClose={cerrar} onDone={hecho} />
      )}
      {formulario === "cosecha" && <SiembraForm onClose={cerrar} onDone={hecho} />}
      {typeof formulario === "object" && formulario && "cosecha" in formulario && (
        <SiembraForm onClose={cerrar} onDone={hecho} inicial={formulario.cosecha} />
      )}
      {formulario === "campania" && <NuevoCampaniaForm onClose={cerrar} onDone={hecho} />}
      {formulario === "importar" && <ImportarCosechas lotes={siembrasApi.data ?? []} onClose={cerrar} onDone={() => {
        setAvisoImportacion("Los viajes seleccionados se importaron correctamente.")
        hecho()
      }} />}
    </>
  )

  if (cargando) {
    return (
      <div className="content">
        <Loading />
      </div>
    )
  }
  if (falla) {
    return (
      <div className="content">
        <ErrorState error={falla} onRetry={recargar} />
      </div>
    )
  }

  const actual = cosechas.find((c) => c.k === seleccion)

  if (actual) {
    const { cargas } = actual
    const visibles = cargas.filter((c) =>
      `${c.camion.patente} ${c.transportista?.nombre ?? ""} ${c.destino?.nombre ?? ""} ${c.loteCampania.lote.nombre}`
        .toLowerCase()
        .includes(busqueda.toLowerCase()),
    )
    const porCamion = agrupar(cargas, (c) => c.camion.patente, (patente, l) => ({
      patente,
      l,
      transportistas: [...new Set(l.map((c) => c.transportista?.nombre).filter(Boolean))].join(", ") || "—",
    }))
    const porDestino = agrupar(cargas, (c) => c.destino?.nombre ?? "Sin destino", (destino, l) => ({ destino, l }))
    const titulo = `${nombreCultivo(actual.cultivo)} · Campaña ${actual.campania}`
    const parcial = { campania: actual.campania, cultivo: actual.cultivo }

    return (
      <div className="content">
        <PageHeader
          eyebrow="COSECHA"
          title={titulo}
          subtitle="Lotes sembrados, camiones y entregas de esta cosecha"
          action="Registrar camión"
          onAction={() => setFormulario({ carga: parcial })}
        >
          <Button variant="secondary" onClick={() => setSeleccion(null)}>
            ← Volver
          </Button>
          <Button variant="secondary" icon="plus" onClick={() => setFormulario({ cosecha: parcial })}>
            Agregar lote
          </Button>
          <Button variant="secondary" icon="download" onClick={() => exportar(cargas, titulo)} disabled={cargas.length === 0}>
            Exportar a Excel (CSV)
          </Button>
        </PageHeader>
        {errorAccion && <p className="form-error">{errorAccion}</p>}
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
            <small>{actual.siembras.length} lotes</small>
          </div>
          <div>
            <span>Rendimiento</span>
            <strong>{rinde(actual.total, actual.ha)}</strong>
            <small>{actual.enTransito} en tránsito</small>
          </div>
        </div>
        <div className="summary-line">
          <div>
            <span>Kilos en campo</span>
            <strong>{kg(actual.total)}</strong>
            <small>Pesaje de salida</small>
          </div>
          <div>
            <span>Kilos en transporte</span>
            <strong>{kg(sumOpc(cargas, "kgTransporte"))}</strong>
            <small>{cargas.filter((c) => c.kgTransporte).length} de {cargas.length} viajes con dato</small>
          </div>
          <div>
            <span>Kilos limpios</span>
            <strong>{kg(sumOpc(cargas, "kgLimpios"))}</strong>
            <small>{cargas.filter((c) => c.kgLimpios).length} de {cargas.length} viajes con dato</small>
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
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {actual.siembras.map((s) => {
                  const l = cargas.filter((c) => c.loteCampaniaId === s.id)
                  return (
                    <tr key={s.id}>
                      <td>
                        <strong>
                          {s.lote.establecimiento.nombre} · {s.lote.nombre}
                        </strong>
                      </td>
                      <td>{fecha(s.fechaSiembra)}</td>
                      <td className="right">{numero(num(s.sembradoHa), 1)} ha</td>
                      <td className="right">{l.length}</td>
                      <td className="right amount">{kg(sumKg(l))}</td>
                      <td className="right">{rinde(sumKg(l), num(s.sembradoHa))}</td>
                      <td>
                        {esAdmin && l.length === 0 && (
                          <Button
                            variant="ghost"
                            disabled={!!trabajando}
                            onClick={() => {
                              if (confirm("¿Quitar este lote de la cosecha?"))
                                void accion(s.id, () => apiDelete(`/campos/lotes-campania/${s.id}`))
                            }}
                          >
                            Quitar
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {cargas.length === 0 ? (
          <div className="table-panel">
            <p className="table-empty">
              Todavía no hay camiones en esta cosecha. Usá «Registrar camión» para cargar el primero; podés cargar todos
              los que necesites.
            </p>
          </div>
        ) : (
          <>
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
                      <th>CARTA DE PORTE</th>
                      <th>TRANSPORTISTA</th>
                      <th className="right">KG CAMPO</th>
                      <th className="right">KG TRANSPORTE</th>
                      <th className="right">KG LIMPIOS</th>
                      <th className="right">FACTOR</th>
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
                        <td>{c.cartaPorte ?? "—"}</td>
                        <td>{c.transportista?.nombre ?? "—"}</td>
                        <td className="right amount">{kg(c.kg)}</td>
                        <td className="right amount">{c.kgTransporte ? kg(c.kgTransporte) : "—"}</td>
                        <td className="right amount">{c.kgLimpios ? kg(c.kgLimpios) : "—"}</td>
                        <td className="right">{c.factor ? `${numero(num(c.factor), 2)} %` : "—"}</td>
                        <td>{c.destino?.nombre ?? "—"}</td>
                        <td>
                          <Badge tone={c.estado === "ENTREGADA" ? "success" : "info"}>
                            {ETIQUETA_ESTADO_CARGA[c.estado]}
                          </Badge>
                        </td>
                        <td>
                          <Button variant="ghost" disabled={!!trabajando} onClick={() => setFormulario({ datos: c })}>
                            Datos
                          </Button>
                          {c.estado === "EN_TRANSITO" && (
                            <Button
                              variant="ghost"
                              disabled={!!trabajando}
                              onClick={() => void accion(c.id, () => apiPatch(`/cosechas/${c.id}/entregar`, {}))}
                            >
                              {trabajando === c.id ? "..." : "Entregar"}
                            </Button>
                          )}
                          {esAdmin && (
                            <Button
                              variant="ghost"
                              disabled={!!trabajando}
                              onClick={() => {
                                if (confirm(`¿Eliminar el viaje del camión ${c.camion.patente}? Se descuenta del stock si estaba entregado.`))
                                  void accion(c.id, () => apiDelete(`/cosechas/${c.id}`))
                              }}
                            >
                              Eliminar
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
          </>
        )}
        {modales}
      </div>
    )
  }

  const lista = cosechas.filter((c) => !filtroCampania || c.campania === filtroCampania)
  const todasCargas = cargasApi.data ?? []
  const sinCosechas =
    (campaniasApi.data ?? []).filter((c) => !cosechas.some((x) => x.campania === c.nombre) && (!filtroCampania || filtroCampania === c.nombre))

  return (
    <div className="content">
      <PageHeader
        eyebrow="OPERACIONES"
        title="Cosechas, cargas y entregas"
        subtitle="Una cosecha por cultivo y campaña, con todos sus camiones. Tocá una para ver el detalle"
        action="Registrar camión"
        onAction={() => setFormulario("carga")}
      >
        <Button variant="secondary" onClick={() => setFormulario("importar")}>
          Importar Excel
        </Button>
        <Button variant="secondary" onClick={() => setFormulario("campania")}>
          Nueva campaña
        </Button>
        <Button variant="secondary" icon="plus" onClick={() => setFormulario("cosecha")}>
          Nueva cosecha
        </Button>
      </PageHeader>
      {avisoImportacion && <p className="form-ok" role="status">{avisoImportacion}</p>}
      <div className="operation-band">
        <div>
          <span>Cosechas registradas</span>
          <strong>{cosechas.length}</strong>
        </div>
        <div>
          <span>Viajes totales</span>
          <strong>{todasCargas.length}</strong>
        </div>
        <div>
          <span>Volumen total</span>
          <strong>{tn(sumKg(todasCargas))}</strong>
        </div>
        <div>
          <span>En tránsito</span>
          <strong>{todasCargas.filter((c) => c.estado === "EN_TRANSITO").length} cargas</strong>
        </div>
        <div className="band-action">
          <Icon name="truck" size={30} />
          <span>
            Última carga registrada
            <strong>{todasCargas[0] ? fecha(todasCargas[0].fecha) : "—"}</strong>
          </span>
        </div>
      </div>
      <div className="table-panel">
        <div className="harvest-filters">
          <label>
            Campaña
            <select value={filtroCampania} onChange={(e) => setFiltroCampania(e.target.value)}>
              <option value="">Todas</option>
              {(campaniasApi.data ?? []).map((c) => (
                <option key={c.id} value={c.nombre}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>CAMPAÑA</th>
                <th>CULTIVO</th>
                <th className="right">LOTES</th>
                <th className="right">CAMIONES</th>
                <th className="right">VIAJES</th>
                <th className="right">TOTAL</th>
                <th className="right">RENDIMIENTO</th>
                <th>ÚLTIMA CARGA</th>
                <th>ESTADO</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr
                  key={c.k}
                  className="clickable-row"
                  tabIndex={0}
                  onClick={() => {
                    setBusqueda("")
                    setErrorAccion(null)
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
                  <td className="right">{c.siembras.length}</td>
                  <td className="right">{c.camiones}</td>
                  <td className="right">{c.cargas.length}</td>
                  <td className="right amount">{tn(c.total)}</td>
                  <td className="right">{rinde(c.total, c.ha)}</td>
                  <td>{fecha(c.ultima)}</td>
                  <td>
                    <Badge tone={c.enTransito > 0 ? "info" : c.cargas.length === 0 ? "neutral" : "success"}>
                      {c.enTransito > 0
                        ? `${c.enTransito} en tránsito`
                        : c.cargas.length === 0
                          ? "Sin camiones"
                          : "Todo entregado"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {lista.length === 0 && (
            <p className="table-empty">
              {sinCosechas.length > 0
                ? `La campaña ${sinCosechas[0].nombre} todavía no tiene cosechas. Usá «Nueva cosecha» para elegir cultivo y lote.`
                : "No hay cosechas. Creá una campaña y luego una cosecha para empezar."}
            </p>
          )}
        </div>
      </div>
      {modales}
    </div>
  )
}

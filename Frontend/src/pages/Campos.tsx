import { useEffect, useMemo, useState } from "react"
import type { Campania, Establecimiento } from "../lib/types"
import { useApiData } from "../lib/useApiData"
import { ETIQUETA_CULTIVO, numero } from "../lib/format"
import { Badge, Button, ErrorState, Icon, Loading, PageHeader } from "../components/ui"
import { EstablecimientoForm, LoteForm, NuevoCampaniaForm, SiembraForm } from "../components/forms"

export function Campos() {
  const { data, loading, error, reload } = useApiData<Establecimiento[]>("/campos/establecimientos")
  const campaniasApi = useApiData<Campania[]>("/campos/campanias")
  const [selected, setSelected] = useState(0)
  const [nuevo, setNuevo] = useState(false)
  const [nuevoLote, setNuevoLote] = useState(false)
  const [nuevaCampania, setNuevaCampania] = useState(false)
  const [siembra, setSiembra] = useState<string | null>(null)
  const [campaniaSel, setCampaniaSel] = useState("")

  useEffect(() => {
    if (selected >= (data?.length ?? 0)) setSelected(0)
  }, [data, selected])

  const establecimientos = data ?? []
  const f = establecimientos[selected]

  const totalHa = useMemo(
    () => establecimientos.reduce((acc, e) => acc + Number(e.hectareas), 0),
    [establecimientos],
  )

  const lotes = f?.lotes ?? []
  const nombresCampania = (campaniasApi.data ?? []).map((c) => c.nombre)
  const campania = nombresCampania.includes(campaniaSel) ? campaniaSel : nombresCampania[0]
  const siembraDe = (l: (typeof lotes)[number]) => (l.campanias ?? []).find((c) => c.campania.nombre === campania)
  const superficies = lotes.reduce((acc, l) => acc + Number(l.hectareas), 0)
  const implantada = lotes.reduce((acc, l) => acc + Number(siembraDe(l)?.sembradoHa ?? 0), 0)

  if (loading && !data) return <div className="content"><Loading /></div>
  if (error) return <div className="content"><ErrorState error={error} onRetry={reload} /></div>
  if (campaniasApi.loading && !campaniasApi.data) return <div className="content"><Loading /></div>
  if (campaniasApi.error) return <div className="content"><ErrorState error={campaniasApi.error} onRetry={campaniasApi.reload} /></div>

  return (
    <div className="content">
      <PageHeader
        eyebrow="OPERACIONES"
        title="Campos, lotes y campañas"
        subtitle="Administración territorial y planificación agrícola"
        action="Nuevo campo"
        onAction={() => setNuevo(true)}
      >
        <Button variant="secondary" onClick={() => setNuevaCampania(true)}>
          Nueva campaña
        </Button>
      </PageHeader>
      <div className="fields-layout">
        <div className="field-list">
          <div className="field-list-head">
            <strong>Establecimientos</strong>
            <span>
              {establecimientos.length} campos · {numero(totalHa, 0)} ha
            </span>
          </div>
          {establecimientos.map((x, i) => (
            <button
              key={x.id}
              className={`field-card ${selected === i ? "active" : ""}`}
              onClick={() => setSelected(i)}
            >
              <div className="field-thumb">
                <Icon name="map" size={24} />
              </div>
              <div>
                <strong>{x.nombre}</strong>
                <span>{x.localidad}</span>
                <small>
                  {numero(x.hectareas, 0)} ha · {x.lotes.length} lotes
                </small>
              </div>
              <Icon name="arrow" size={16} />
            </button>
          ))}
          {establecimientos.length === 0 && <p className="hint">Todavía no hay campos cargados.</p>}
        </div>
        <section className="field-detail">
          {f ? (
            <>
              <div className="field-hero">
                <div>
                  <div className="eyebrow">FICHA DEL ESTABLECIMIENTO</div>
                  <h2>{f.nombre}</h2>
                  <p>{f.localidad}</p>
                </div>
                <Button variant="secondary" onClick={() => setNuevoLote(true)}>
                  Asociar lote
                </Button>
              </div>
              <div className="field-stats">
                <div>
                  <span>Superficie total</span>
                  <strong>{numero(f.hectareas, 0)} ha</strong>
                </div>
                <div>
                  <span>Superficie implantada</span>
                  <strong>{numero(implantada, 0)} ha</strong>
                </div>
                <div>
                  <span>Lotes activos</span>
                  <strong>{lotes.length}</strong>
                </div>
                <div>
                  <span>Campaña</span>
                  <strong>{campania ?? "—"}</strong>
                </div>
              </div>
              <div className="detail-section-head">
                <div>
                  <h3>Lotes y cultivos</h3>
                  <p>{campania ? `Campaña agrícola ${campania}` : "Sin campaña asignada"}</p>
                </div>
                {nombresCampania.length > 1 && (
                  <select value={campania} onChange={(e) => setCampaniaSel(e.target.value)} aria-label="Campaña">
                    {nombresCampania.map((n) => (
                      <option key={n} value={n}>
                        Campaña {n}
                      </option>
                    ))}
                  </select>
                )}
                <Button variant="secondary" icon="plus" onClick={() => setNuevoLote(true)}>
                  Asociar lote
                </Button>
              </div>
              <div className="lot-grid">
                {lotes.map((l) => {
                  const siembra = siembraDe(l)
                  return (
                    <div className="lot" key={l.id}>
                      <div>
                        <strong>{l.nombre}</strong>
                        <Badge tone="success">
                          {siembra ? ETIQUETA_CULTIVO[siembra.cultivo] ?? siembra.cultivo : "Sin cultivo"}
                        </Badge>
                      </div>
                      <span>
                        Superficie <b>{numero(l.hectareas, 0)} ha</b>
                      </span>
                      <span>
                        Sembrado <b>{siembra ? `${numero(siembra.sembradoHa, 0)} ha` : "—"}</b>
                      </span>
                      <div className="progress">
                        <i
                          style={{
                            width: `${
                              Number(l.hectareas) > 0 && siembra
                                ? Math.min(100, (Number(siembra.sembradoHa) / Number(l.hectareas)) * 100)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <Button variant="ghost" onClick={() => setSiembra(l.id)}>
                        {siembra ? "Cambiar cultivo" : "Asignar cultivo"}
                      </Button>
                    </div>
                  )
                })}
                {lotes.length === 0 && <p className="hint">El establecimiento no tiene lotes.</p>}
              </div>
              <p className="hint">
                Superficie de lotes: {numero(superficies, 0)} ha · Implantada: {numero(implantada, 0)} ha
              </p>
            </>
          ) : (
            <p className="hint">Seleccioná o creá un establecimiento para ver el detalle.</p>
          )}
        </section>
      </div>
      {nuevaCampania && (
        <NuevoCampaniaForm
          onClose={() => setNuevaCampania(false)}
          onDone={() => {
            setNuevaCampania(false)
            void campaniasApi.reload()
          }}
        />
      )}
      {siembra && (
        <SiembraForm
          inicial={{ loteId: siembra, campania: campania }}
          onClose={() => setSiembra(null)}
          onDone={() => {
            setSiembra(null)
            void reload()
            void campaniasApi.reload()
          }}
        />
      )}
      {nuevo && (
        <EstablecimientoForm
          onClose={() => setNuevo(false)}
          onDone={() => {
            setNuevo(false)
            void reload()
          }}
        />
      )}
      {nuevoLote && f && (
        <LoteForm
          establecimientoId={f.id}
          onClose={() => setNuevoLote(false)}
          onDone={() => {
            setNuevoLote(false)
            void reload()
          }}
        />
      )}
    </div>
  )
}

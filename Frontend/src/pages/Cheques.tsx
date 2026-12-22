import { Fragment, useMemo, useState } from "react"
import type { Cheque } from "../lib/types"
import { useApiData } from "../lib/useApiData"
import { ETIQUETA_ESTADO_CHEQUE, fecha, money2, num } from "../lib/format"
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
import { acumularCheques, filtrarCheques, resumenIngreso } from "../lib/cheques"

const TONO: Record<string, BadgeTone> = {
  EN_CARTERA: "warning",
  DEPOSITADO: "success",
  COBRADO: "success",
  RECHAZADO: "danger",
  ENTREGADO: "info",
  ANULADO: "neutral",
}

const moneyCheque = (value: string | number) => `$ ${money2(value)}`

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
  const [tipo, setTipo] = useState<"TODOS" | Cheque["tipo"]>("TODOS")
  const [banco, setBanco] = useState("")
  const [mes, setMes] = useState("")
  const [editando, setEditando] = useState<string | null>(null)
  const [destinatario, setDestinatario] = useState("")

  const cambiarIngreso = async (cheque: Cheque, ingresoRegistrado: boolean | null) => {
    if (ingresoRegistrado === cheque.ingresoRegistrado) return
    setActualizandoId(cheque.id)
    setErrorAccion(null)
    try {
      await apiPatch(`/cheques/${cheque.id}/ingreso`, { ingresoRegistrado })
      await reload()
    } catch (error) {
      setErrorAccion({
        id: cheque.id,
        mensaje: error instanceof ApiError ? error.message : "No se pudo guardar el ingreso. Verificá tu conexión.",
      })
    } finally {
      setActualizandoId(null)
    }
  }

  const guardarDestinatario = async (cheque: Cheque) => {
    setActualizandoId(cheque.id)
    setErrorAccion(null)
    try {
      await apiPatch(`/cheques/${cheque.id}/destinatario`, { destinatario: destinatario.trim() || null })
      await reload()
      setEditando(null)
    } catch (error) {
      setErrorAccion({
        id: cheque.id,
        mensaje: error instanceof ApiError ? error.message : "No se pudo guardar el destinatario. Verificá tu conexión.",
      })
    } finally {
      setActualizandoId(null)
    }
  }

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

  const bancos = useMemo(() => [...new Set((data ?? []).map((c) => c.banco))].sort((a, b) => a.localeCompare(b)), [data])
  const cheques = useMemo(
    () => filtrarCheques(data ?? [], { tipo, banco, mes, busqueda }),
    [data, busqueda, tipo, banco, mes],
  )
  const filas = acumularCheques(cheques)
  const totalListado = filas.length ? filas[filas.length - 1].acumulado : 0
  const resumenMes = useMemo(() => resumenIngreso(
    filtrarCheques(data ?? [], { tipo, banco, mes, busqueda: "" }),
  ), [data, tipo, banco, mes])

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
          <strong>{moneyCheque(enCartera)}</strong>
        </div>
        <div>
          <span>A vencer (15 días)</span>
          <strong>{moneyCheque(porVencer)}</strong>
        </div>
        <div>
          <span>Depositados</span>
          <strong>{moneyCheque(depositados)}</strong>
        </div>
        <div>
          <span>Rechazados</span>
          <strong>{rechazados}</strong>
        </div>
      </div>
      <div className="table-panel">
        <Filters search="Buscar número, banco, librador o destinatario..." value={busqueda} onChange={setBusqueda} />
        <div className="form-grid">
          <label>
            Tipo
            <select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
              <option value="TODOS">Todos</option>
              <option value="PROPIO">Propios</option>
              <option value="TERCERO">De terceros</option>
            </select>
          </label>
          <label>
            Banco
            <select value={banco} onChange={(e) => setBanco(e.target.value)}>
              <option value="">Todos los bancos</option>
              {bancos.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>
          <label>
            Mes de pago
            <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
          </label>
        </div>
        {data && !error && (mes ? (
          <div className="cheques-control-mes" aria-live="polite">
            <strong>Pendiente de ingreso identificado: {moneyCheque(resumenMes.pendiente)}</strong>
            <p>
              Mes {mes} · {tipo === "TODOS" ? "todos los tipos" : tipo === "PROPIO" ? "cheques propios" : "cheques de terceros"} · {banco || "todos los bancos"}.
              No incluye anulados ni depende de la búsqueda. No es un saldo bancario.
            </p>
            {resumenMes.cantidadSinConfirmar > 0 && (
              <p role="status">
                Saldo incompleto: {resumenMes.cantidadSinConfirmar} cheque(s) por {moneyCheque(resumenMes.sinConfirmar)} sin confirmar.
                Indicá si cada uno ingresó o sigue pendiente.
              </p>
            )}
          </div>
        ) : <p className="hint">Elegí un mes de pago para ver lo pendiente de ingreso.</p>)}
        <p className="hint">Listado: {cheques.length} cheques · {moneyCheque(totalListado)}. El acumulado suma todos los importes visibles, incluidos los anulados y rechazados; no representa un saldo bancario.</p>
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
                  <th>DESTINATARIO</th>
                  <th>TIPO</th>
                  <th>EMISIÓN</th>
                  <th>VENCIMIENTO</th>
                  <th className="right">IMPORTE</th>
                  <th className="right">ACUMULADO LISTADO</th>
                  <th>CONTROL DE INGRESO</th>
                  <th>ESTADO</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                {filas.map(({ cheque: c, acumulado }) => (
                  <Fragment key={c.id}>
                  <tr className={c.ingresoRegistrado === true ? "cheque-ingresado" : undefined}>
                    <td>
                      <strong>{c.numero}</strong>
                    </td>
                    <td>{c.banco}</td>
                    <td>{c.librador ?? (c.pago?.sentido === "RECIBIDO" ? c.pago.tercero.nombre : "—")}</td>
                    <td>
                      {c.destinatario ?? (c.pago?.sentido === "EMITIDO" ? c.pago.tercero.nombre : "—")}
                      {" "}
                      <button type="button" className="btn ghost" disabled={actualizandoId !== null} onClick={() => {
                        setEditando(editando === c.id ? null : c.id)
                        setDestinatario(c.destinatario ?? "")
                        setErrorAccion(null)
                      }}>Editar</button>
                    </td>
                    <td>{c.tipo === "PROPIO" ? "Propio" : "Tercero"}</td>
                    <td>{fecha(c.fechaEmision)}</td>
                    <td>{fecha(c.fechaPago)}</td>
                    <td className="right amount">{moneyCheque(c.importe)}</td>
                    <td className="right amount">{moneyCheque(acumulado)}</td>
                    <td>
                      <select
                        className="selectlike"
                        aria-label={`Control de ingreso del cheque ${c.numero} del banco ${c.banco}`}
                        value={c.ingresoRegistrado === null ? "" : String(c.ingresoRegistrado)}
                        disabled={actualizandoId !== null}
                        onChange={(event) => {
                          const valor = event.target.value
                          void cambiarIngreso(c, valor === "" ? null : valor === "true")
                        }}
                      >
                        <option value="">Sin confirmar</option>
                        <option value="false">Pendiente</option>
                        <option value="true">Ya ingresó</option>
                      </select>
                    </td>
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
                  {editando === c.id && (
                    <tr><td colSpan={12}>
                      <div className="form-grid"><label className="full">
                        Destinatario del cheque {c.numero}
                        <input value={destinatario} onChange={(e) => setDestinatario(e.target.value)} maxLength={200} disabled={actualizandoId !== null} />
                      </label></div>
                      <p className="hint">Dato informativo: no registra un pago ni cambia el estado del cheque.</p>
                      <button type="button" className="btn primary" disabled={actualizandoId !== null} onClick={() => void guardarDestinatario(c)}>
                        {actualizandoId === c.id ? "Guardando..." : "Guardar destinatario"}
                      </button>
                    </td></tr>
                  )}
                  </Fragment>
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

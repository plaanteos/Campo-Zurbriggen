import { useState } from "react"
import { Button, PageHeader } from "../components/ui"

type Tema = {
  id: string
  titulo: string
  admin?: boolean
  resumen: string
  pasos: string[]
  tips?: string[]
}

const temas: Tema[] = [
  {
    id: "dashboard",
    titulo: "Inicio",
    resumen: "Resumen general del establecimiento: cobranzas y pagos del mes, saldos y vencimientos.",
    pasos: ["Entrá al sistema y mirá los indicadores principales.", "Usá los atajos para ir a las tareas más comunes."],
  },
  {
    id: "campos",
    titulo: "Campos y campañas",
    resumen: "Dónde se cargan los campos, sus lotes y las campañas. Es la base para registrar cosechas y servicios.",
    pasos: [
      "Nuevo campo: nombre, localidad y hectáreas.",
      "Asociar lote: nombre, superficie y, si corresponde, campaña, cultivo y hectáreas sembradas.",
      "Nueva campaña: escribila como 2024/2025 (podés cargar campañas anteriores).",
      "En cada lote, «Asignar cultivo» / «Cambiar cultivo» define qué se sembró en la campaña elegida.",
      "Si hay varias campañas, elegí cuál ver con el selector de campaña.",
    ],
    tips: ["Para ver las cosechas de una campaña, el lote debe estar asociado a esa campaña y a su cultivo."],
  },
  {
    id: "servicios",
    titulo: "Servicios agropecuarios",
    resumen: "Labores propias o contratadas: siembra, fumigación, cosecha, etc.",
    pasos: ["Tocá «Nuevo servicio».", "Completá fecha, labor, tipo, estado y costo.", "Opcional: campo/lote, proveedor y observaciones."],
  },
  {
    id: "cosechas",
    titulo: "Cosechas y entregas",
    resumen: "Una cosecha es un cultivo de una campaña (por ejemplo Trigo 2024/2025). Cada cosecha puede tener todos los camiones que hagan falta.",
    pasos: [
      "Si la campaña no existe (también las anteriores), tocá «Nueva campaña» y escribila como 2023/2024.",
      "Tocá «Nueva cosecha»: elegí campaña, cultivo, campo, lote y hectáreas sembradas. Repetí para agregar más lotes.",
      "Tocá «Registrar camión» (o entrá a la cosecha y usá el mismo botón): completá fecha, patente, kilos, transportista y destino.",
      "Con «Guardar y cargar otro camión» cargás varios camiones seguidos sin cerrar la ventana.",
      "Tocá una cosecha para ver el detalle: totales, rendimiento, resumen por lote, por camión, por destino y todos los viajes.",
      "Cuando un camión llega, tocá «Entregar»: los kilos pasan al stock de cereal.",
      "Con «Exportar a Excel (CSV)» descargás todos los viajes de esa cosecha.",
    ],
    tips: [
      "Un mismo camión puede aparecer en varios viajes: en «Por camión» se suman sus kilos.",
      "La patente se acepta con o sin espacios (AC 482 QZ o AC482QZ).",
      "El Administrador puede eliminar un viaje cargado por error o quitar un lote que no tenga camiones.",
      "Un lote tiene un solo cultivo por campaña.",
    ],
  },
  {
    id: "insumos",
    titulo: "Inventario de insumos",
    resumen: "Stock de semillas, agroquímicos, fertilizantes y otros insumos.",
    pasos: ["«Nuevo insumo»: nombre, categoría y unidad.", "Registrá entradas y salidas desde cada insumo.", "Consultá el historial de movimientos."],
  },
  {
    id: "cereal",
    titulo: "Stock de cereal",
    resumen: "Kilogramos de cada cultivo almacenados.",
    pasos: ["Tocá «Registrar movimiento».", "Indicá fecha, cultivo, tipo (entrada o salida) y kilogramos."],
  },
  {
    id: "remitos",
    titulo: "Remitos",
    resumen: "Comprobantes de compra, entrega y traslado.",
    pasos: [
      "Tocá «Nuevo remito» y completá tipo, número, fecha, proveedor o destino e importe.",
      "Agregá los productos, uno por línea. También podés completar o editar el detalle desde el listado.",
    ],
    tips: [
      "El detalle de productos es informativo: no cambia el importe ni el stock.",
      "Un remito queda pendiente de factura hasta que se lo incluye en una.",
    ],
  },
  {
    id: "facturas",
    titulo: "Facturación",
    admin: true,
    resumen: "Facturas recibidas (compras) y emitidas (ventas).",
    pasos: [
      "Tocá «Nueva factura» y elegí dirección, clase, tipo, punto de venta, número y fecha.",
      "Elegí el proveedor o cliente y tildá los remitos pendientes: el neto se calcula solo.",
      "El IVA 21 % se calcula en facturas tipo A.",
    ],
    tips: ["Estados: pendiente, parcial y pagada."],
  },
  {
    id: "documentos",
    titulo: "Procesar documentos",
    admin: true,
    resumen: "Carga un PDF de remito o factura y precarga el formulario con los datos detectados.",
    pasos: [
      "Arrastrá el PDF o elegí el archivo (hasta 15 MB y 20 páginas).",
      "Revisá los datos detectados: pueden tener errores.",
      "Elegí si es remito o factura, confirmá y guardá.",
    ],
    tips: ["El PDF se procesa en tu computadora y no se envía a ningún servidor."],
  },
  {
    id: "pagos",
    titulo: "Pagos y cobranzas",
    admin: true,
    resumen: "Pagos emitidos y cobros recibidos aplicados a facturas.",
    pasos: ["Tocá «Registrar operación».", "Elegí sentido, tercero, fecha y medio.", "Seleccioná las facturas a cancelar; si es cheque, cargá sus datos."],
  },
  {
    id: "cheques",
    titulo: "Gestión de cheques",
    admin: true,
    resumen: "Cartera y vencimientos de cheques propios y de terceros.",
    pasos: [
      "Tocá «Registrar cheque» y completá tipo, banco, número, importe, fechas y destinatario si corresponde.",
      "Filtrá por tipo, banco y mes de pago. En «Control de ingreso», indicá si cada cheque está pendiente o ya ingresó.",
      "Los ingresados se destacan en amarillo y dejan de sumar al pendiente del mes. Podés corregir la marca sin cambiar el estado financiero.",
    ],
    tips: [
      "Los cheques anteriores y los creados desde pagos quedan sin confirmar hasta que indiques su situación; mientras haya importes sin confirmar, el pendiente está incompleto.",
      "El pendiente excluye anulados y no es un saldo bancario. Los rechazados marcados como pendientes siguen incluidos.",
      "El destinatario es informativo: editarlo no crea un pago ni cambia el estado del cheque.",
    ],
  },
  {
    id: "cuentas",
    titulo: "Cuentas corrientes",
    admin: true,
    resumen: "Saldo y movimientos de cada cliente o proveedor.",
    pasos: ["Elegí un tercero para ver su detalle.", "Podés registrar un pago desde la misma pantalla."],
  },
  {
    id: "informes",
    titulo: "Informes y reportes",
    admin: true,
    resumen: "Resumen del mes: cobranzas, pagos y saldos a cobrar y a pagar.",
    pasos: ["Entrá para consultar los totales actualizados."],
  },
  {
    id: "usuarios",
    titulo: "Usuarios y permisos",
    admin: true,
    resumen: "Alta de usuarios y asignación de rol (Administrador o Encargado).",
    pasos: ["Tocá «Nuevo usuario» y completá nombre, correo, rol y clave inicial.", "Desactivá a quien ya no deba ingresar."],
    tips: ["Cada persona debe tener su propio usuario."],
  },
]

export function Ayuda({
  rol,
  onNavigate,
}: {
  rol: "ADMIN" | "ENCARGADO"
  onNavigate: (id: string) => void
}) {
  const [abierto, setAbierto] = useState<string | null>("cosechas")
  const visibles = temas.filter((t) => !t.admin || rol === "ADMIN")

  return (
    <div className="content">
      <PageHeader
        eyebrow="SISTEMA"
        title="Ayuda"
        subtitle="Qué hay en cada sección y cómo gestionarla"
      />
      <p className="hint">
        Tocá una sección para ver para qué sirve y cómo se usa. Los campos con * son obligatorios en los formularios.
        {rol !== "ADMIN" && " Se muestran solo las secciones habilitadas para tu rol."}
      </p>
      <div className="help-layout">
        {visibles.map((t) => {
          const open = abierto === t.id
          return (
            <section className="help-card" key={t.id}>
              <button onClick={() => setAbierto(open ? null : t.id)} aria-expanded={open}>
                <span>
                  {t.titulo}
                  {t.admin && <span className="help-tag">Administrador</span>}
                </span>
                <span>{open ? "−" : "+"}</span>
              </button>
              {open && (
                <>
                  <p>{t.resumen}</p>
                  <h4>Cómo se usa</h4>
                  <ol>
                    {t.pasos.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ol>
                  {t.tips && (
                    <>
                      <h4>Tené en cuenta</h4>
                      <ul>
                        {t.tips.map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  <div className="help-go">
                    <Button variant="secondary" onClick={() => onNavigate(t.id)}>
                      Ir a {t.titulo}
                    </Button>
                  </div>
                </>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

# Agrogestión — Manual de usuario

Agrogestión es el sistema de gestión del establecimiento. Reúne en un solo lugar los campos y lotes, los servicios, las cosechas, el stock, los remitos, las facturas, los pagos, los cheques y las cuentas corrientes.

## 1. Cómo ingresar

1. Abrí la dirección del sistema en el navegador (Chrome, Edge o Firefox).
2. Escribí tu **correo** y tu **contraseña**.
3. Podés tocar el ícono del ojo para ver la contraseña mientras la escribís. Si desmarcás **Recordarme**, la sesión se conserva solo en esa pestaña mientras esté abierta.
4. Tocá **Ingresar**.

Para salir, usá el botón **Cerrar sesión** (ícono de salida) al pie del menú lateral. La sesión también se cierra sola cuando vence; en ese caso hay que volver a ingresar.

Si aparece **"Credenciales inválidas"**, revisá el correo y la contraseña. Si aparece **"No se pudo conectar con el servidor"**, revisá tu conexión a internet y probá de nuevo en unos minutos.

### Roles

| Rol | Qué puede ver |
|---|---|
| **Administrador** | Todas las secciones. |
| **Encargado** | Inicio, Campos y campañas, Servicios, Cosechas y entregas, Inventario de insumos, Stock de cereal y Remitos. |

Las secciones de Facturación, Procesar documentos, Pagos, Cheques, Cuentas corrientes, Informes y Usuarios son solo para el Administrador.

## 2. Cómo está organizada la pantalla

- **Menú lateral (izquierda):** agrupa las secciones en General, Operaciones, Stock, Administración, Finanzas y Sistema. El botón de las tres rayas lo achica. En el celular se abre desde ese mismo botón.
- **Barra superior:** muestra dónde estás, un buscador de secciones, los recordatorios y tu usuario. Escribí el nombre de una sección y elegí un resultado para abrirla.
- **Recordatorios (campana):** sugieren revisar los vencimientos y el control de stock; no son alertas personalizadas.
- **Botón principal de cada sección:** arriba a la derecha (por ejemplo "Nuevo remito"). Abre un formulario.

En los formularios, los campos marcados con **\*** son obligatorios. Si falta alguno o hay un dato inválido, el sistema lo avisa y no guarda.
Para cantidades e importes, usá coma para los decimales y punto para los miles (por ejemplo, `1.234,50`).

## 3. Inicio

Es el resumen general. Muestra los indicadores principales (cobranzas y pagos del mes, saldos a cobrar y a pagar, comprobantes vencidos), las alertas y atajos para ir directo a las tareas más comunes. Usalo al comenzar el día para ver qué requiere atención.

## 4. Campos y campañas

Sirve para administrar los establecimientos, sus lotes y las campañas agrícolas.

- **Nuevo campo:** completá nombre, localidad y hectáreas.
- **Asociar lote:** dentro de un campo, cargá nombre, superficie en hectáreas y, opcionalmente, campaña, cultivo y hectáreas sembradas.
- **Nueva campaña:** escribila como `2024/2025` (podés cargar campañas anteriores).
- **Asignar / Cambiar cultivo:** en cada lote, define qué se sembró en la campaña elegida.

Los lotes y las campañas se usan después en servicios y cosechas.

## 5. Servicios agropecuarios

Registra las labores realizadas, propias o contratadas (siembra, fumigación, cosecha, etc.).

1. Tocá **Nuevo servicio**.
2. Completá fecha, labor, tipo, estado y costo.
3. Si corresponde, elegí el campo/lote y el proveedor, y agregá observaciones.
4. En el listado podés editar un servicio o eliminarlo después de confirmar.

## 6. Cosechas y entregas

Una **cosecha** es un cultivo de una campaña (por ejemplo, Trigo 2024/2025). Cada cosecha puede tener todos los camiones que hagan falta.

1. **Nueva campaña:** si la campaña no existe (también sirve para campañas anteriores), escribila como `2023/2024`.
2. **Nueva cosecha:** elegí campaña, cultivo, campo, lote y hectáreas sembradas. Repetí para agregar más lotes a la misma cosecha.
3. **Registrar camión:** completá fecha, patente, kilogramos, estado y, si querés, transportista y destino. Con **Guardar y cargar otro camión** cargás varios seguidos.
4. Cuando el camión llega, tocá **Entregar**: los kilos pasan al stock de cereal.

Para importar viajes históricos desde un archivo `.xlsx`, elegí **Importar Excel** en Cosechas, seleccioná una hoja y asigná cada ubicación a una siembra existente. Revisá y seleccioná individualmente las filas válidas y elegí si están en tránsito o entregadas; estas últimas generan ingresos de stock. La importación se cancela completa si detecta posibles duplicados. Las tolvas, ventas, filas sin patente válida y otros datos inconsistentes requieren revisión manual y no se importan como viajes. El factor se conserva solo en trigo y girasol; no se usa para calcular liquidaciones automáticamente.

Para consultar una cosecha completa:

- La pantalla lista una cosecha por cultivo y campaña, con un filtro por campaña.
- Tocá una cosecha para ver su detalle: total, camiones distintos, superficie y rendimiento (kg/ha), y las tablas **Por lote**, **Por camión**, **Por destino** y **Todos los viajes** (con patente, transportista, kilos y estado).
- **Exportar a Excel (CSV)** descarga todos los viajes de esa cosecha.

Notas: la patente se acepta con o sin espacios; un lote tiene un solo cultivo por campaña; el Administrador puede eliminar un viaje cargado por error o quitar un lote sin camiones.

## 7. Inventario de insumos

Controla semillas, agroquímicos, fertilizantes y otros insumos.

- **Nuevo insumo:** nombre, categoría y unidad de medida.
- **Registrar movimiento:** en cada insumo, cargá fecha, tipo (entrada o salida), cantidad, depósito y una referencia opcional.
- **Historial de movimientos:** muestra todas las entradas y salidas del insumo.

Los insumos marcados para reposición necesitan compra.

## 8. Stock de cereal

Controla los kilogramos de cada cultivo.

1. Tocá **Registrar movimiento**.
2. Completá fecha, cultivo, tipo (entrada o salida), kilogramos y observaciones.

El historial permite consultar los movimientos de cereal registrados.

## 9. Remitos

Comprobantes de compra, entrega y traslado.

1. Tocá **Nuevo remito**.
2. Completá tipo, número, fecha, proveedor o destino e importe.
3. Si conocés los productos, escribí uno por línea. También podés agregarlos o corregirlos después desde **Ver / editar** en el listado.

El número se ordena solo con el formato `0000-00000000`. Un remito queda **pendiente de factura** hasta que se lo incluye en una factura.
El detalle de productos es informativo: no cambia el importe ni genera movimientos de stock.

## 10. Facturación *(Administrador)*

Gestiona los comprobantes recibidos (compras) y emitidos (ventas).

1. Tocá **Nueva factura**.
2. Elegí la **dirección** (recibida o emitida), la **clase**, el **tipo**, el punto de venta, el número y la fecha.
3. Indicá el vencimiento (opcional) y el proveedor o cliente.
4. Los remitos pendientes de ese tercero aparecen para tildar: el **neto** sale de la suma de los seleccionados.
5. El **IVA (21 %)** se calcula solo para facturas tipo A. El **total** se calcula automáticamente.

Estados de una factura: **pendiente**, **parcial** (con pagos incompletos) y **pagada**. En el listado podés buscar comprobantes.
Abrí el detalle para revisar sus datos. Los comprobantes sin pagos y no anulados pueden anularse después de confirmar.

## 11. Procesar documentos *(Administrador)*

Permite cargar el PDF de un remito o factura y cargar sus datos con menos escritura.

1. Arrastrá el PDF a la zona indicada o elegí el archivo.
2. El sistema lee el texto. Si el PDF es una imagen escaneada, usa reconocimiento de texto (OCR) en español, lo que puede demorar unos segundos.
3. Se muestran una vista previa y los datos detectados: número, fecha, tipo de factura, importe total y CUIT.
4. **Revisá todo con atención**: los datos pueden tener errores.
5. Elegí si es **remito** o **factura**, marcá la casilla de confirmación y continuá.
6. Se abre el formulario correspondiente con los datos precargados. Completá lo que falte (tipo, dirección y tercero) y guardá.

Importante:
- El PDF **no se envía a ningún servidor**: se procesa en tu computadora. Solo se guardan los datos que confirmás.
- Límites: hasta **15 MB** y **20 páginas**. No se aceptan PDF protegidos con contraseña ni archivos que no sean PDF.
- Si el número ya existe, el sistema avisa y no lo duplica.
- En facturas, se avisa si el total calculado no coincide con el del PDF.

## 12. Pagos y cobranzas *(Administrador)*

Registra pagos emitidos y cobranzas recibidas.

1. Tocá **Registrar operación**.
2. Elegí el **sentido** (pago o cobro), el tercero, la fecha y el medio (efectivo, transferencia, cheque, etc.).
3. Seleccioná las facturas a las que se aplica el pago. El monto total se suma solo.
4. Si el medio es cheque, cargá banco, número, importe, librador y las fechas de emisión y pago.

El número de operación se genera solo (**OP-** para pagos emitidos y **RC-** para recibos de cobranza). Las facturas cambian de estado según lo pagado.

## 13. Gestión de cheques *(Administrador)*

Controla la cartera y los vencimientos de cheques propios y de terceros.

- **Registrar cheque:** tipo, banco, número, importe, fechas de emisión y de pago, librador, CUIT y destinatario cuando corresponda.
- Filtrá por tipo, banco y mes de pago. En **Control de ingreso**, seleccioná **Pendiente** o **Ya ingresó**; los ingresados se destacan en amarillo. Podés corregir la marca sin cambiar el estado financiero.
- Al elegir un mes se muestra lo **pendiente de ingreso identificado** para el banco y tipo seleccionados: suma los pendientes, excluye ingresados y anulados. Los rechazados siguen incluidos si están marcados como pendientes. El cálculo no depende de la búsqueda por texto y no es el saldo bancario.
- Los cheques anteriores y los creados desde pagos quedan **sin confirmar** hasta que indiques si ingresaron. El sistema informa cantidad e importe sin confirmar: mientras existan, el saldo pendiente mostrado está incompleto. Al registrar un cheque también podés indicar su situación.
- El acumulado de las filas visibles es una suma separada que incluye todos los estados; no es el pendiente del mes ni un saldo bancario.
- Usá **Editar** junto al destinatario para registrar a quién se entregó un cheque. Es un dato informativo: no crea un pago ni cambia el estado. En un pago emitido se muestra el tercero del pago si no se cargó otro destinatario.
- Estados: **en cartera**, **depositado**, **cobrado**, **rechazado**, **entregado** y **anulado**. Cambiá el estado por separado según corresponda.

## 14. Cuentas corrientes *(Administrador)*

Muestra el saldo y los movimientos de cada cliente o proveedor.

- Elegí un tercero para ver su detalle.
- **Registrar pago:** carga un pago o cobro desde acá.
- **Imprimir extracto:** abre el detalle para imprimirlo o guardarlo como PDF desde el navegador.

## 15. Informes y reportes *(Administrador)*

Muestra el resumen del mes: cobranzas, pagos, saldo a cobrar y saldo a pagar, con la cantidad de comprobantes vencidos. La exportación de informes aún no está disponible.

## 16. Usuarios y permisos *(Administrador)*

- **Nuevo usuario:** nombre y apellido, correo, rol (Administrador o Encargado) y clave inicial.
- Podés **activar o desactivar** un usuario. Un usuario desactivado no puede ingresar.

Recomendaciones: dale a cada persona su propio usuario, usá claves largas (mínimo 12 caracteres) y desactivá a quien ya no trabaje en el establecimiento.

## 17. Ayuda

Dentro del sistema, la sección **Ayuda** (grupo Sistema, visible para todos los roles) explica qué hay en cada sección y cómo gestionarla, con botones para ir directo a cada una.

## 18. Flujo recomendado de trabajo

1. Cargar campos, lotes y campañas (una sola vez).
2. Registrar la actividad diaria: servicios, cargas y movimientos de stock.
3. Cargar los **remitos** a medida que llegan.
4. Emitir o registrar la **factura** incluyendo los remitos pendientes.
5. Registrar el **pago o cobro** aplicado a la factura.
6. Seguir los **cheques** en cartera hasta su cobro.
7. Consultar la **cuenta corriente** y el **Inicio** para ver saldos y vencimientos.

## 18. Preguntas frecuentes

**Me dice "Credenciales inválidas".** Verificá correo y contraseña (cuidado con mayúsculas). Si no la recordás, pedile al Administrador que te cree un usuario o una clave nueva.

**No veo algunas secciones.** Tu usuario tiene rol Encargado; esas secciones son solo para el Administrador.

**Me pidió ingresar de nuevo.** La sesión venció por seguridad. Volvé a ingresar.

**El PDF no se puede leer.** Debe ser PDF, no estar protegido con contraseña, pesar hasta 15 MB y tener hasta 20 páginas. Si el escaneo es de mala calidad, cargá el comprobante manualmente.

**Me equivoqué en un dato.** Contactá al Administrador para corregirlo.

**No se pudo conectar con el servidor.** Revisá tu internet y volvé a intentar. Si persiste, avisá al soporte.

## 19. Buenas prácticas

- Cargá los comprobantes el mismo día para no perder información.
- Revisá siempre los datos leídos de un PDF antes de confirmar.
- No compartas tu usuario ni tu contraseña.
- Cerrá sesión al usar una computadora compartida.

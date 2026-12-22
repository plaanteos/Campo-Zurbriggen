# Agrogestión

**Sistema de gestión agropecuaria para organizar la actividad del campo y su administración en una sola aplicación.**

Agrogestión reúne información operativa y financiera que suele estar dispersa entre planillas, remitos y comprobantes. Permite registrar campañas, seguir las cargas de cosecha y controlar insumos, facturación, pagos y cuentas corrientes.

## Funcionalidades principales

### Operaciones del campo

- **Campos, lotes y campañas:** registro de establecimientos, superficie, cultivos y campañas, incluidas campañas anteriores.
- **Servicios agropecuarios:** seguimiento de labores propias y contratadas, costos y estados.
- **Cosechas y entregas:** registro de viajes de camiones con patente, lote, kilogramos, transportista, destino y estado. El detalle agrupa la información por campaña y cultivo, lote, camión y destino, y permite exportar los viajes a CSV.
- **Inventario:** movimientos de insumos y consulta de stock de cereal por cultivo.

### Administración y finanzas

- **Remitos y facturación:** registro de comprobantes, detalle informativo de productos y asociación de remitos pendientes a facturas.
- **Pagos y cobranzas:** imputación de operaciones a facturas y seguimiento de saldos.
- **Cheques y cuentas corrientes:** consulta de cartera, vencimientos y destinatarios; filtros por tipo, banco y mes, con control manual de ingresos y pendientes identificados.
- **Inicio e informes:** indicadores de pagos, cobranzas, saldos y vencimientos.

### Documentos y acceso

- **Procesamiento de PDF:** extracción de texto y reconocimiento óptico en español para documentos escaneados. La información detectada se revisa antes de registrar un remito o una factura. El PDF se procesa en el navegador; se envían al servidor los datos confirmados.
- **Usuarios y roles:** autenticación con JWT y permisos diferenciados para administradores y encargados.
- **Ayuda integrada:** guía de las secciones disponible desde la aplicación.

## Tecnologías

| Área | Herramientas |
| --- | --- |
| Frontend | React, TypeScript, Vite y Tailwind CSS |
| Backend | Node.js, Express y TypeScript |
| Base de datos | PostgreSQL y Prisma |
| Autenticación y validación | JWT, bcrypt y Zod |
| Procesamiento de documentos | PDF.js y Tesseract.js |

El frontend consume una API REST que centraliza las reglas de negocio y el acceso a la base de datos. Por ejemplo, al marcar una carga como entregada se registra un ingreso de cereal asociado al cultivo.

## Estructura del repositorio

```text
.
├── Frontend/                 # Interfaz React y procesamiento local de PDF
├── campo-api/campo-api/      # API Express, esquema y migraciones Prisma
├── Manual-de-usuario.md      # Guía funcional para usuarios
└── README-backend.md         # Documentación técnica ampliada de la API
```

## Ejecución local

### Requisitos

- Node.js compatible con las dependencias del frontend, por ejemplo **22.13 o superior**.
- npm y PostgreSQL.
- Una base de datos PostgreSQL disponible y sus datos de conexión.

### Backend

Desde la raíz del repositorio, en PowerShell:

```powershell
cd campo-api\campo-api
npm ci
```

Creá un archivo `.env` local a partir de [`.env.example`](campo-api/campo-api/.env.example) y configurá:

| Variable | Descripción |
| --- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL. |
| `JWT_SECRET` | Clave larga y aleatoria para firmar tokens. |
| `PORT` | Puerto de la API; por defecto, `3000`. |
| `FRONTEND_URL` | Orígenes autorizados para CORS, separados por comas. Para la configuración local indicada abajo, incluí `http://localhost:8443`. |

Aplicá las migraciones e iniciá la API:

```powershell
npx prisma migrate deploy
npm run dev
```

La API queda disponible en `http://localhost:3000/api`; el estado del servicio se puede consultar en `http://localhost:3000/health`.

### Actualización de producción

Antes de desplegar una versión con migraciones, hacé una copia de seguridad y comprobá que `DATABASE_URL` apunte a la base correcta. Desde `campo-api\campo-api`, ejecutá `npx prisma migrate status` y luego `npx prisma migrate deploy` con la conexión de producción configurada de forma segura, sin publicarla ni guardarla en el repositorio. No uses `migrate dev` en producción. Si el estado muestra migraciones fallidas o inesperadas, detené el despliegue y revisalas primero.

Aplicá primero la migración, desplegá el backend (su compilación regenera el cliente Prisma) y después el frontend. Verificá remitos y cheques una vez desplegados.

### Frontend

En otra terminal, desde la raíz:

```powershell
cd Frontend
npm ci
npm run dev
```

Abrí `http://localhost:8443`. Por defecto, la aplicación utiliza `http://localhost:3000/api`. Para usar otra API, configurá `VITE_API_URL` en `Frontend\.env`, incluyendo el sufijo `/api`.

### Primer acceso y datos de prueba

Las migraciones crean la estructura de la base, pero no usuarios. Para probar el sistema con datos ficticios en una base **vacía y dedicada a pruebas**, consultá las instrucciones del [script de demostración](README-backend.md#datos-de-demostración-opcionales). No lo uses en producción ni publiques el script editado con contraseñas.

## Comandos útiles

| Ubicación | Comando | Función |
| --- | --- | --- |
| `Frontend` | `npm run build` | Compilar el frontend para producción. |
| `Frontend` | `npx tsc --noEmit` | Comprobar tipos. |
| `Frontend` | `node --experimental-strip-types --test tests/documento.test.ts` | Ejecutar las pruebas de extracción de documentos. |
| `campo-api/campo-api` | `npm run build` | Compilar la API. |
| `campo-api/campo-api` | `npm run db:studio` | Abrir Prisma Studio. |

## Documentación adicional

- [Manual de usuario](Manual-de-usuario.md): guía para recorrer y gestionar cada sección.
- [Documentación del backend](README-backend.md): puesta en marcha, reglas de negocio y endpoints.

## Seguridad de la configuración

Las credenciales de base de datos y la clave JWT deben configurarse fuera del código y no publicarse en el repositorio. `VITE_API_URL` es una variable pública incluida en el frontend y no debe contener secretos.

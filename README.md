This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3003](http://localhost:3003) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Base de datos y archivos (VPS)

Desde diciembre de 2026 todo corre en la VPS con Dokploy (antes en Supabase):

- **Base**: Compose `sta-db` = Postgres 17 + PostgREST
  ([deploy/sta-db/docker-compose.yml](deploy/sta-db/docker-compose.yml)).
  PostgREST es el mismo servidor que había detrás de la API de Supabase, así
  que el código sigue usando `.from()` y `.rpc()`. Sin dominio: la app llega
  por la red `dokploy-network`.
- **Archivos** (comprobantes): MinIO `marea-minio-llpt3k`, bucket `comprobantes`,
  usuario `sta-app` con acceso solo a ese bucket. Sin dominio: el admin ve cada
  archivo a través de `/admin/pagos/archivo/[id]`, que lo reenvía tras comprobar
  la sesión.

Variables de la app (Dokploy → sta_landing → Environment):

| Variable | Valor |
|---|---|
| `POSTGREST_URL` | `http://sta-postgrest:3000` |
| `POSTGREST_TOKEN` | JWT HS256 `{"role":"service_role"}` firmado con `STA_JWT_SECRET` |
| `STORAGE_ENDPOINT` | `http://marea-minio-llpt3k-minio-1:9000` (nombre del contenedor: vetly tiene otra MinIO en la misma red) |
| `STORAGE_ACCESS_KEY` / `STORAGE_SECRET_KEY` | usuario `sta-app` de MinIO |

Montar la base desde cero: crear el Compose, luego
[deploy/sta-db/roles.sql](deploy/sta-db/roles.sql), el esquema
(`supabase/migrations/` en orden, o un `pg_dump -n public`) y
[deploy/sta-db/permisos.sql](deploy/sta-db/permisos.sql).

**Operación diaria** (Supabase → Table Editor → `reservations`):

- Confirmar un pago: `status` → `confirmed`. Es un ENUM, así que sale como
  desplegable: no hay que escribirlo.
- Liberar un cupo: `status` → `cancelled` (es el único estado que no ocupa plaza).
- Cerrar las ventas sin tocar código: `taller_editions.is_open` → `false`.
- Ampliar el aforo: subir `taller_editions.total_seats`.

## Certificados

Una reserva da derecho a certificado cuando cumple **las dos** condiciones:
`status = confirmed` (pagó) y `attended = true` (se presentó). Son casillas
distintas a propósito: quien paga y no va no debe certificarse.

**Al terminar el taller:**

1. En `reservations`, marca `attended` a quien asistió.
2. Entra en `/admin/certificados` con la contraseña de `CERTIFICADOS_PASSWORD`.
3. Desde ahí: «Imprimir los N en un PDF» genera un PDF con una página por
   asistente, o copia el enlace de cada uno para mandarlo por WhatsApp.

Cada certificado vive en `/certificado/STA-XXXXXXXX` (la misma referencia de la
reserva). El enlace es público y sirve como verificación: se comprueba contra la
base en cada visita, así que si desmarcas `attended` deja de acreditar al
instante. La página no muestra email ni ciudad.

**Datos del certificado** — salen de `taller_editions`, no del código, para que
un certificado emitido hoy siga siendo correcto cuando programes otra edición:

| Columna        | Qué imprime                                        |
| -------------- | -------------------------------------------------- |
| `course_title` | El nombre del taller                               |
| `dates_label`  | Las fechas                                         |
| `hours`        | Horas académicas. **Pendiente**: mientras sea `NULL` el certificado no las menciona |
| `endorsement`  | El aval                                            |

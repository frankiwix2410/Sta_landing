import { AwsClient } from "aws4fetch";

/**
 * Archivos privados (comprobantes de pago) en MinIO, por su API S3.
 *
 * MinIO no está expuesta a internet: la app llega por la red interna de Docker
 * (`STORAGE_ENDPOINT=http://marea-minio-llpt3k-minio-1:9000`) y el admin ve
 * los archivos a través de /admin/pagos/archivo/[id], que los descarga y los
 * entrega tras comprobar la sesión. Ninguna URL de MinIO llega al navegador.
 *
 * Solo servidor: las claves dan acceso de escritura al bucket.
 */

type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string };

const endpoint = process.env.STORAGE_ENDPOINT?.replace(/\/+$/, "");
const accessKeyId = process.env.STORAGE_ACCESS_KEY;
const secretAccessKey = process.env.STORAGE_SECRET_KEY;

let client: AwsClient | null = null;

function cliente(): AwsClient | null {
  if (!endpoint || !accessKeyId || !secretAccessKey) return null;
  client ??= new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "us-east-1" });
  return client;
}

/** URL de un objeto: `<endpoint>/<bucket>/<ruta>`, cada segmento codificado. */
function urlObjeto(bucket: string, ruta: string) {
  const segmentos = ruta.split("/").map(encodeURIComponent).join("/");
  return `${endpoint}/${encodeURIComponent(bucket)}/${segmentos}`;
}

async function fallo(r: Response): Promise<{ ok: false; error: string }> {
  const cuerpo = await r.text().catch(() => "");
  const codigo = /<Code>([^<]+)<\/Code>/.exec(cuerpo)?.[1];
  return { ok: false, error: `HTTP ${r.status}${codigo ? ` ${codigo}` : ""}` };
}

export async function subirArchivo(
  bucket: string,
  ruta: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<Resultado<null>> {
  const s3 = cliente();
  if (!s3) return { ok: false, error: "almacenamiento sin configurar" };
  try {
    const r = await s3.fetch(urlObjeto(bucket, ruta), {
      method: "PUT",
      body: new Blob([bytes as Uint8Array<ArrayBuffer>]),
      // Como `upsert: false`: nunca pisa un archivo que ya exista.
      headers: { "Content-Type": contentType, "If-None-Match": "*" },
    });
    return r.ok ? { ok: true, valor: null } : fallo(r);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "error de red" };
  }
}

/** Borra cada ruta; devuelve las que no se pudieron borrar. */
export async function borrarArchivos(bucket: string, rutas: string[]): Promise<Resultado<null>> {
  const s3 = cliente();
  if (!s3) return { ok: false, error: "almacenamiento sin configurar" };
  const fallidas: string[] = [];
  await Promise.all(
    rutas.map(async (ruta) => {
      try {
        const r = await s3.fetch(urlObjeto(bucket, ruta), { method: "DELETE" });
        // S3 responde 204 también si no existía.
        if (!r.ok) fallidas.push(ruta);
      } catch {
        fallidas.push(ruta);
      }
    }),
  );
  return fallidas.length ? { ok: false, error: `sin borrar: ${fallidas.length}` } : { ok: true, valor: null };
}

/** El objeto tal cual, para reenviarlo al navegador; `null` si no existe. */
export async function leerArchivo(
  bucket: string,
  ruta: string,
): Promise<Resultado<{ cuerpo: ReadableStream<Uint8Array>; tipo: string; bytes: string | null } | null>> {
  const s3 = cliente();
  if (!s3) return { ok: false, error: "almacenamiento sin configurar" };
  try {
    const r = await s3.fetch(urlObjeto(bucket, ruta));
    if (r.status === 404) return { ok: true, valor: null };
    if (!r.ok || !r.body) return fallo(r);
    return {
      ok: true,
      valor: {
        cuerpo: r.body,
        tipo: r.headers.get("Content-Type") ?? "application/octet-stream",
        bytes: r.headers.get("Content-Length"),
      },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "error de red" };
  }
}

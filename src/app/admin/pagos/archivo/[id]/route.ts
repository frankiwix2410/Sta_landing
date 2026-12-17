import { isAdmin } from "@/lib/admin-auth";
import { esUuid } from "@/lib/inscripciones/formulario";
import { archivoComprobante } from "@/lib/inscripciones/repo";

// Lee la cookie de sesión en cada petición: nada que cachear.
export const dynamic = "force-dynamic";

/**
 * Abre el comprobante. El bucket es privado y MinIO no está expuesta: la app
 * lo descarga y lo reenvía solo si hay sesión de admin, así que no existe una
 * URL que se pueda copiar y abrir sin iniciar sesión.
 * La cookie del admin tiene `path=/admin`, por eso la ruta vive aquí.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return new Response("No encontrado", { status: 404 });

  const { id } = await ctx.params;
  if (!esUuid(id)) return new Response("No encontrado", { status: 404 });

  const archivo = await archivoComprobante(id);
  if (!archivo) return new Response("No encontrado", { status: 404 });

  const headers = new Headers({
    "Content-Type": archivo.tipo,
    // inline: el navegador lo muestra (imagen o PDF) en vez de descargarlo.
    "Content-Disposition": `inline; filename="${archivo.nombre.replace(/[^\w.-]/g, "_")}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (archivo.bytes) headers.set("Content-Length", archivo.bytes);

  return new Response(archivo.cuerpo, { headers });
}

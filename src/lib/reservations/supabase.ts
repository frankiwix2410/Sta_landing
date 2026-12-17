import { PostgrestClient } from "@supabase/postgrest-js";

/**
 * Cliente de la base de datos, de servidor.
 *
 * Habla con PostgREST, el mismo servidor que hay detrás de la API de Supabase,
 * así que `.from()` y `.rpc()` funcionan igual que antes. Corre en la VPS
 * (Compose `sta-db` en Dokploy, ver deploy/sta-db/docker-compose.yml) y solo
 * es accesible desde la red interna de Docker.
 *
 * `POSTGREST_TOKEN` es un JWT con el rol `service_role`, que se salta RLS y
 * puede leer todas las inscripciones: NUNCA debe llegar al navegador. Por eso
 * la variable no lleva `NEXT_PUBLIC_` y este módulo solo se importa desde
 * server actions y componentes de servidor.
 */

const url = process.env.POSTGREST_URL;
const token = process.env.POSTGREST_TOKEN;

let client: PostgrestClient | null = null;

/**
 * Devuelve el cliente, o `null` si faltan credenciales.
 *
 * La inicialización es perezosa a propósito: así el sitio compila y despliega
 * sin base y el server action cae al modo "solo logs".
 */
export function getSupabase(): PostgrestClient | null {
  if (!url || !token) return null;

  client ??= new PostgrestClient(url.replace(/\/+$/, ""), {
    headers: { Authorization: `Bearer ${token}` },
  });

  return client;
}

/** `true` si el proyecto tiene la base configurada. */
export const supabaseConfigured = Boolean(url && token);

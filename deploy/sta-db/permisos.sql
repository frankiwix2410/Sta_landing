-- ---------------------------------------------------------------------------
-- Tras restaurar el esquema public desde Supabase: solo service_role entra.
--
-- Supabase da a anon y authenticated ALL sobre todo lo que se crea en public
-- y deja que RLS (sin políticas) cierre la puerta. Aquí además se quitan esos
-- permisos: la app solo usa service_role y PostgREST no está expuesto, pero
-- así una petición sin token no ve ni el esquema. Idempotente.
-- ---------------------------------------------------------------------------

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke usage on schema public from anon, authenticated;

alter default privileges for role postgres in schema public revoke all on tables    from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from public, anon, authenticated;

-- Lo que service_role necesita (ya venía del dump; se repite por si acaso).
grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges for role postgres in schema public grant all on tables    to service_role;
alter default privileges for role postgres in schema public grant all on sequences to service_role;
alter default privileges for role postgres in schema public grant execute on functions to service_role;

-- PostgREST recarga el esquema sin reiniciar.
notify pgrst, 'reload schema';

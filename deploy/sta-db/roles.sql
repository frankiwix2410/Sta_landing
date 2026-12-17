-- ---------------------------------------------------------------------------
-- Roles de PostgREST en la base `sta` (Compose sta-db). Idempotente.
--
-- Reproduce los de Supabase que usan las migraciones:
--   service_role   el de la app (token POSTGREST_TOKEN); se salta RLS.
--   anon           peticiones sin token: sin ningún permiso.
--   authenticated  no se usa; existe porque las migraciones lo nombran.
--   authenticator  con el que PostgREST se conecta y cambia al rol del token.
--
-- Uso (desde la VPS):
--   docker exec -i <contenedor sta-postgres> psql -U postgres -d sta \
--     -v authenticator_password="'<STA_AUTHENTICATOR_PASSWORD>'" < roles.sql
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticator') then
    create role authenticator login noinherit;
  end if;
end
$$;

alter role authenticator with password :authenticator_password;
grant anon, authenticated, service_role to authenticator;

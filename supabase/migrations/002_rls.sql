-- =============================================================
-- CareMe — 002_rls.sql
-- Row Level Security + privilegios por rol
-- Ejecutar DESPUÉS de 001_schema.sql (segundo script)
--
-- Modelo de seguridad (defensa en profundidad):
--   * Backend (service layer) valida autenticación, permisos y
--     transiciones de estado.
--   * RLS protege la capa de datos por si algo llega directo.
--   * Anónimos: sin acceso. Residente: solo lo propio, nunca UPDATE.
--     Administrador: gestión total de solicitudes.
-- =============================================================

-- -------------------------------------------------------------
-- 0) Helper: rol del usuario autenticado según public.perfiles.
--    security definer → puede leer perfiles pese al RLS de esa
--    tabla; devuelve NULL si no hay sesión o perfil (deniega).
-- -------------------------------------------------------------
create function public.rol_actual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.rol
  from public.perfiles p
  where p.id = auth.uid();
$$;

-- -------------------------------------------------------------
-- 1) Privilegios base: anon sin NADA; authenticated lo mínimo
--    (sin grant de DELETE → nadie borra solicitudes por API)
-- -------------------------------------------------------------
revoke all on table public.perfiles    from anon, authenticated;
revoke all on table public.solicitudes from anon, authenticated;

grant select on table public.perfiles to authenticated;

grant select, insert, update on table public.solicitudes to authenticated;

-- -------------------------------------------------------------
-- 2) RLS activa en ambas tablas (deniega por defecto)
-- -------------------------------------------------------------
alter table public.perfiles    enable row level security;
alter table public.solicitudes enable row level security;

-- -------------------------------------------------------------
-- 3) perfiles — SELECT: cada usuario ve el suyo; el admin todos
--    (sin políticas de insert/update/delete → nadie se
--     auto-asigna roles ni edita perfiles por API)
-- -------------------------------------------------------------
create policy perfiles_select
  on public.perfiles
  for select
  to authenticated
  using (id = auth.uid() or public.rol_actual() = 'administrador');

-- -------------------------------------------------------------
-- 4) solicitudes — SELECT: residente solo las propias;
--    administrador, todas las del edificio
-- -------------------------------------------------------------
create policy solicitudes_select
  on public.solicitudes
  for select
  to authenticated
  using (
    public.rol_actual() = 'administrador'
    or residente_id = auth.uid()
  );

-- -------------------------------------------------------------
-- 5) solicitudes — INSERT: solo el propio residente, a su nombre,
--    y siempre naciendo en estado 'Pendiente'
-- -------------------------------------------------------------
create policy solicitudes_insert
  on public.solicitudes
  for insert
  to authenticated
  with check (
    residente_id = auth.uid()
    and estado = 'Pendiente'
  );

-- -------------------------------------------------------------
-- 6) solicitudes — UPDATE: SOLO administradores.
--    El residente no tiene política de update → no puede tocar
--    el estado desde ningún cliente (web, móvil o SQL directo).
--    Las TRANSICIONES válidas las valida además la máquina de
--    estados del backend (service layer).
-- -------------------------------------------------------------
create policy solicitudes_update_admin
  on public.solicitudes
  for update
  to authenticated
  using (public.rol_actual() = 'administrador')
  with check (public.rol_actual() = 'administrador');

-- Nota: no existe política DELETE → borrado denegado para todos.

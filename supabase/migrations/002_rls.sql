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

revoke all on table public.perfiles    from anon, authenticated;
revoke all on table public.solicitudes from anon, authenticated;

grant select on table public.perfiles to authenticated;

grant select, insert, update on table public.solicitudes to authenticated;

alter table public.perfiles    enable row level security;
alter table public.solicitudes enable row level security;

create policy perfiles_select
  on public.perfiles
  for select
  to authenticated
  using (id = auth.uid() or public.rol_actual() = 'administrador');

create policy solicitudes_select
  on public.solicitudes
  for select
  to authenticated
  using (
    public.rol_actual() = 'administrador'
    or residente_id = auth.uid()
  );

create policy solicitudes_insert
  on public.solicitudes
  for insert
  to authenticated
  with check (
    residente_id = auth.uid()
    and estado = 'Pendiente'
  );

create policy solicitudes_update_admin
  on public.solicitudes
  for update
  to authenticated
  using (public.rol_actual() = 'administrador')
  with check (public.rol_actual() = 'administrador');

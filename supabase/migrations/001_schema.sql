create table public.perfiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nombre      text not null,
  apartamento text,
  rol         text not null default 'residente'
    constraint perfiles_rol_check check (rol in ('residente', 'administrador'))
);

comment on table public.perfiles is 'Perfil de usuario: datos de la app ligados a auth.users';

create table public.solicitudes (
  id                  uuid primary key default gen_random_uuid(),
  residente_id        uuid not null references public.perfiles (id) on delete cascade,
  apartamento         text not null,
  tipo_servicio       text not null
    constraint solicitudes_tipo_servicio_check
    check (tipo_servicio in ('Plomería', 'Electricidad', 'Cerrajería', 'Otro')),
  descripcion         text not null
    constraint solicitudes_descripcion_check check (length(trim(descripcion)) > 0),
  estado              text not null default 'Pendiente'
    constraint solicitudes_estado_check
    check (estado in ('Pendiente', 'En proceso', 'Finalizada')),
  fecha_creacion      timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

comment on table public.solicitudes is 'Solicitudes de mantenimiento del edificio';

create index solicitudes_estado_idx    on public.solicitudes (estado);
create index solicitudes_residente_idx on public.solicitudes (residente_id);

create function public.al_crear_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, apartamento, rol)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'apartamento',
    'residente'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.al_crear_usuario();

create function public.al_actualizar_solicitud()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.fecha_actualizacion = now();
  return new;
end;
$$;

create trigger solicitudes_before_update
  before update on public.solicitudes
  for each row execute function public.al_actualizar_solicitud();

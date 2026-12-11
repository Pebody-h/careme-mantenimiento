-- =============================================================
-- CareMe — seed.sql
-- Datos de prueba: perfiles de los usuarios ya creados en
-- Supabase Auth + solicitudes de ejemplo para el residente.
--
-- REQUISITO: los usuarios ya deben existir en
-- Authentication → Users (creados en el panel):
--   * residente@careme.test      → rol residente
--   * administrador@careme.test  → rol administrador
--
-- Ejecutar DESPUÉS de 001_schema.sql y 002_rls.sql (tercer script).
-- Es idempotente: puede re-ejecutarse sin duplicar datos.
-- =============================================================

-- -------------------------------------------------------------
-- 1) Perfil del residente (apartamento 101)
-- -------------------------------------------------------------
insert into public.perfiles (id, nombre, apartamento, rol)
select u.id, 'Residente de Prueba', '101', 'residente'
from auth.users u
where u.email = 'residente@careme.test'
on conflict (id) do update
  set nombre      = excluded.nombre,
      apartamento = excluded.apartamento,
      rol         = excluded.rol;

-- -------------------------------------------------------------
-- 2) Perfil del administrador (sin apartamento)
-- -------------------------------------------------------------
insert into public.perfiles (id, nombre, apartamento, rol)
select u.id, 'Administrador de Prueba', null, 'administrador'
from auth.users u
where u.email = 'administrador@careme.test'
on conflict (id) do update
  set nombre      = excluded.nombre,
      apartamento = excluded.apartamento,
      rol         = excluded.rol;

-- -------------------------------------------------------------
-- 3) Solicitudes de ejemplo (solo si la tabla está vacía):
--    una por estado, útiles para demostrar la app y los filtros
--    y para las capturas de evidencia
-- -------------------------------------------------------------
do $$
declare
  v_residente uuid;
begin
  select p.id into v_residente
  from public.perfiles p
  join auth.users u on u.id = p.id
  where u.email = 'residente@careme.test';

  if v_residente is not null and not exists (select 1 from public.solicitudes) then
    insert into public.solicitudes (residente_id, apartamento, tipo_servicio, descripcion, estado)
    values
      (v_residente, '101', 'Plomería',
       'Fuga de agua debajo del lavaplatos de la cocina.', 'Pendiente'),
      (v_residente, '101', 'Electricidad',
       'Los interruptores del pasillo no encienden desde ayer.', 'En proceso'),
      (v_residente, '101', 'Cerrajería',
       'La cerradura de la puerta principal está dura y a veces se traba.', 'Finalizada');
  end if;
end;
$$;

-- -------------------------------------------------------------
-- Verificación rápida (quitar el comentario y ejecutar de nuevo):
--   select rol, count(*) from public.perfiles group by rol;
--   select estado, count(*) from public.solicitudes group by estado;
-- Resultado esperado: 2 perfiles (1 residente, 1 administrador)
-- y 3 solicitudes (1 por cada estado).
-- =============================================================

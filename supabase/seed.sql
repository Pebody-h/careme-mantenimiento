insert into public.perfiles (id, nombre, apartamento, rol)
select u.id, 'Residente de Prueba', '101', 'residente'
from auth.users u
where u.email = 'residente@careme.test'
on conflict (id) do update
  set nombre      = excluded.nombre,
      apartamento = excluded.apartamento,
      rol         = excluded.rol;

insert into public.perfiles (id, nombre, apartamento, rol)
select u.id, 'Administrador de Prueba', null, 'administrador'
from auth.users u
where u.email = 'administrador@careme.test'
on conflict (id) do update
  set nombre      = excluded.nombre,
      apartamento = excluded.apartamento,
      rol         = excluded.rol;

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

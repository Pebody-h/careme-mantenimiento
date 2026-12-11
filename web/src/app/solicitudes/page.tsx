// Página del panel administrativo.
//
// Cache Components (Next 16.5): TODO lo que toca `cookies()` / sesión
// vive detrás del boundary <Suspense> — la shell estática prerendera y
// el panel autenticado streamea (guía oficial "Authentication with
// Cache Components").
//
// Gate de seguridad en dos pasos: sesión válida + rol administrador.
// El proxy ya redirige sin sesión; acá verificamos de nuevo el rol
// (defensa en profundidad: proxy → página → service → RLS).
//
// El primer render del panel llega con datos: esta página usa el
// MISMO service que expone la API REST (el backend), y las
// interacciones del panel (filtro, actualizar estado) van por la API.

import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { PanelSolicitudes } from "@/components/panel-solicitudes";
import { crearRepositorioSupabase } from "@/features/solicitudes/repository";
import { crearServicioSolicitudes } from "@/features/solicitudes/service";

export const metadata: Metadata = {
  title: "Solicitudes",
};

export default function PaginaSolicitudes() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <PanelAutenticado />
    </Suspense>
  );
}

async function PanelAutenticado() {
  // Marca explícita de I/O request-time (Cache Components + Partial
  // Prefetching): con cookies() resolviendo en runtime, el código que
  // sigue (cliente Supabase, sesiones, consultas) lee tiempo/valores
  // inestables y debe quedar fuera de todo prerender (doc: functions/io).
  await io();

  const cookieStore = await cookies();
  const cliente = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (lista) => {
          try {
            lista.forEach(({ name, value }) => cookieStore.set(name, value));
          } catch {
            // En Server Components no se pueden escribir cookies:
            // el proxy ya refrescó la sesión. Tolerable aquí.
          }
        },
      },
    },
  );

  const { data: datos } = await cliente.auth.getUser();
  if (!datos.user) {
    redirect("/login");
  }

  const usuario = { id: datos.user.id, email: datos.user.email ?? null };

  // El service consulta con la identidad del usuario → RLS aplica.
  const servicio = crearServicioSolicitudes({
    repositorio: crearRepositorioSupabase(cliente),
  });
  const listado = await servicio.listarSolicitudes(usuario);
  if (!listado.ok) {
    redirect("/login?sinRol=1");
  }

  const { data: perfil } = await cliente
    .from("perfiles")
    .select("nombre, rol")
    .eq("id", datos.user.id)
    .single();

  // Sesión válida pero sin rol de administrador → login con aviso.
  if (perfil?.rol !== "administrador") {
    redirect("/login?sinRol=1");
  }

  return (
    <PanelSolicitudes
      nombreAdmin={perfil.nombre}
      iniciales={listado.valor}
    />
  );
}

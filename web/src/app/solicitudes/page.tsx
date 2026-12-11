// Página del panel administrativo. Gate: sesión válida + rol
// administrador; el listado inicial sale del mismo service que expone
// la API, y las interacciones del panel van por la API REST.
// Cache Components: TODO lo que toca cookies()/sesión streamea dentro
// de <Suspense>, precedido de `await io()` (Partial Prefetching).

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
  // Con Partial Prefetching, cookies() puede resolver durante el
  // prerender runtime: io() excluye del prerender todo lo que sigue
  // (cliente Supabase, sesión, consultas).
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
            // Server Components no pueden escribir cookies; el proxy
            // ya refrescó la sesión.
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

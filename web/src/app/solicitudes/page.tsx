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

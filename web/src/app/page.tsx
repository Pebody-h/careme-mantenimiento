import { Suspense } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";

export default function Inicio() {
  return (
    <Suspense fallback={null}>
      <Repartidor />
    </Suspense>
  );
}

async function Repartidor() {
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
  return redirect(datos.user ? "/solicitudes" : "/login");
}

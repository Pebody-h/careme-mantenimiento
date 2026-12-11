// Página raíz: reparte caminos según la sesión.
//
// Cache Components (Next 16.5): la sesión (`cookies()`) es dato de
// runtime → la lectura y el redirect viven dentro de <Suspense>.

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
  // I/O request-time explícito: el cliente Supabase que sigue lee
  // valores inestables → fuera del prerender (doc: functions/io).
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
            // Ver proxy.ts: el refresh de sesión vive allí.
          }
        },
      },
    },
  );

  const { data: datos } = await cliente.auth.getUser();
  return redirect(datos.user ? "/solicitudes" : "/login");
}

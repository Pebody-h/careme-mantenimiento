// Página raíz: reparte caminos según la sesión.
// Con sesión → panel; sin sesión → login.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";

export default async function Inicio() {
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
  redirect(datos.user ? "/solicitudes" : "/login");
}

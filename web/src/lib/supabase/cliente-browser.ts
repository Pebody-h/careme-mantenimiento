// Cliente Supabase para componentes en el navegador (login, logout).
// createBrowserClient gestiona document.cookie automáticamente:
// la sesión que crea acá es la que luego lee la API por cookies.

import { createBrowserClient } from "@supabase/ssr";

export function crearClienteBrowser() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  );
}

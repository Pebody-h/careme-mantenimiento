import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LLAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export interface ContextoAuth {
  cliente: SupabaseClient;
  usuario: {
    id: string;
    email: string | null;
  };
}

async function crearClienteConCookies(): Promise<SupabaseClient> {
  const cookieStore = await cookies();
  return createServerClient(URL_SUPABASE, LLAVE_PUBLICA, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value }) => cookieStore.set(name, value));
        } catch {
        }
      },
    },
  });
}

function crearClienteDesdeToken(token: string): SupabaseClient {
  return createClient(URL_SUPABASE, LLAVE_PUBLICA, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function obtenerContextoAuth(
  request: Request,
): Promise<ContextoAuth | null> {
  const clienteCookies = await crearClienteConCookies();
  const { data: datosSesion } = await clienteCookies.auth.getUser();
  if (datosSesion.user) {
    return {
      cliente: clienteCookies,
      usuario: {
        id: datosSesion.user.id,
        email: datosSesion.user.email ?? null,
      },
    };
  }

  const encabezado = request.headers.get("authorization");
  if (!encabezado?.startsWith("Bearer ")) return null;
  const token = encabezado.slice("Bearer ".length).trim();
  if (!token) return null;

  const clienteToken = crearClienteDesdeToken(token);
  const { data: datosToken, error: errorToken } =
    await clienteToken.auth.getUser(token);
  if (errorToken || !datosToken.user) return null;
  return {
    cliente: clienteToken,
    usuario: {
      id: datosToken.user.id,
      email: datosToken.user.email ?? null,
    },
  };
}

// Autenticación de la API: dos vías de entrada, una sola salida.
//
//   1. Cookies de sesión (@supabase/ssr) → plataforma web.
//   2. Header Authorization: Bearer <jwt> → app móvil.
//
// En ambos casos el cliente devuelto opera con la identidad del
// usuario autenticado → la RLS aplica en cada consulta.

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LLAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export interface ContextoAuth {
  /** Cliente Supabase con la identidad del usuario (RLS activa). */
  cliente: SupabaseClient;
  usuario: {
    id: string;
    email: string | null;
  };
}

/** Cliente con sesión leída de las cookies de la petición (web). */
async function crearClienteConCookies(): Promise<SupabaseClient> {
  const cookieStore = await cookies();
  return createServerClient(URL_SUPABASE, LLAVE_PUBLICA, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value }) => cookieStore.set(name, value));
        } catch {
          // En Server Components no se pueden escribir cookies; el
          // middleware de la plataforma las refresca. Tolerable aquí.
        }
      },
    },
  });
}

/**
 * Cliente a partir del access token del móvil: el JWT del usuario viaja
 * en Authorization → PostgREST lo usa como contexto y la RLS aplica.
 */
function crearClienteDesdeToken(token: string): SupabaseClient {
  return createClient(URL_SUPABASE, LLAVE_PUBLICA, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Resuelve el usuario autenticado de una petición, o null si no lo hay.
 * Consulta primero la sesión en cookies y luego el Bearer token.
 */
export async function obtenerContextoAuth(
  request: Request,
): Promise<ContextoAuth | null> {
  // 1) Sesión en cookies (plataforma web).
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

  // 2) Token Bearer (app móvil).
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

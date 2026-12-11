// Proxy (antes "middleware"): corre en el servidor ANTES de renderizar
// cualquier ruta. Acá viven dos responsabilidades:
//   1. Refrescar la sesión de Supabase (patrón OBLIGATORIO de
//      @supabase/ssr: los Server Components no pueden escribir cookies).
//   2. Proteger las rutas del panel: sin sesión → /login.
// La verificación de ROL no vive acá: la hace la página del panel
// (defensa en profundidad: proxy → página → service → RLS).

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LLAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export async function proxy(request: NextRequest) {
  let respuesta = NextResponse.next({ request });

  const cliente = createServerClient(URL_SUPABASE, LLAVE_PUBLICA, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) =>
          respuesta.cookies.set(name, value, options),
        );
      },
    },
  });

  // Refresca el access token si expiró y sincroniza las cookies.
  const { data: datos } = await cliente.auth.getUser();

  const ruta = request.nextUrl.pathname;

  // Las rutas de la API responden con sus propios códigos (401 etc.);
  // no las redirigimos, solo les dejamos la sesión refrescada.
  if (!ruta.startsWith("/api")) {
    // Raíz: reparto inmediato según sesión (sin shell ni flash).
    if (ruta === "/") {
      return NextResponse.redirect(
        new URL(datos.user ? "/solicitudes" : "/login", request.url),
      );
    }

    // Panel protegido: sin sesión → login.
    if (!datos.user && ruta.startsWith("/solicitudes")) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    // Con sesión activa, /login no tiene sentido… salvo que lleguemos
    // por ?sinRol=1 (el login cierra esa sesión al montarse).
    if (
      datos.user &&
      ruta === "/login" &&
      request.nextUrl.searchParams.get("sinRol") !== "1"
    ) {
      return NextResponse.redirect(new URL("/solicitudes", request.url));
    }
  }

  return respuesta;
}

export const config = {
  matcher: [
    // Todo excepto estáticos, imágenes y favicon.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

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

  const { data: datos } = await cliente.auth.getUser();

  const ruta = request.nextUrl.pathname;

  if (!ruta.startsWith("/api")) {
    if (ruta === "/") {
      return NextResponse.redirect(
        new URL(datos.user ? "/solicitudes" : "/login", request.url),
      );
    }

    if (!datos.user && ruta.startsWith("/solicitudes")) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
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
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

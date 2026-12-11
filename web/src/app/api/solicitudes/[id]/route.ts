import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { crearRepositorioSupabase } from "@/features/solicitudes/repository";
import { crearServicioSolicitudes } from "@/features/solicitudes/service";
import { esUuid, manejarRespuesta, respuestaError } from "@/lib/http";
import { obtenerContextoAuth } from "@/lib/supabase/contexto-auth";

function crearServicio(cliente: SupabaseClient) {
  return crearServicioSolicitudes({
    repositorio: crearRepositorioSupabase(cliente),
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!esUuid(id)) {
    return respuestaError("SOLICITUD_NO_ENCONTRADA", "La solicitud no existe.");
  }

  const contexto = await obtenerContextoAuth(request);
  if (!contexto) {
    return respuestaError(
      "NO_AUTENTICADO",
      "Debes iniciar sesión para consultar solicitudes.",
    );
  }

  const servicio = crearServicio(contexto.cliente);
  return manejarRespuesta(
    () => servicio.obtenerSolicitud(contexto.usuario, id),
    (valor) => NextResponse.json(valor),
  );
}

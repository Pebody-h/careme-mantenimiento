// API REST — /api/solicitudes/:id/estado
//   PATCH → actualiza el estado de una solicitud.
//           Solo administradores; valida la transición con la máquina
//           de estados (Pendiente → En proceso → Finalizada, terminal).

import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { crearRepositorioSupabase } from "@/features/solicitudes/repository";
import { crearServicioSolicitudes } from "@/features/solicitudes/service";
import { esUuid, manejarRespuesta, respuestaError } from "@/lib/http";
import { obtenerContextoAuth } from "@/lib/supabase/contexto-auth";

// Validación de FORMA únicamente: cualquier string no vacío pasa el
// esquema. La semántica (estado válido / transición permitida) la
// evalúa el service y responde 422, según el contrato HTTP del
// proyecto: 400 = forma, 422 = regla de negocio del estado.
const esquemaCambioEstado = z.object({
  estado: z.string().min(1, "El campo estado es obligatorio."),
});

function crearServicio(cliente: SupabaseClient) {
  return crearServicioSolicitudes({
    repositorio: crearRepositorioSupabase(cliente),
  });
}

export async function PATCH(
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
      "Debes iniciar sesión para actualizar solicitudes.",
    );
  }

  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return respuestaError(
      "CAMPOS_INVALIDOS",
      "El cuerpo de la petición debe ser JSON válido.",
    );
  }

  const parseo = esquemaCambioEstado.safeParse(cuerpo);
  if (!parseo.success) {
    return respuestaError(
      "CAMPOS_INVALIDOS",
      "Campos inválidos o incompletos.",
      parseo.error.issues,
    );
  }

  const servicio = crearServicio(contexto.cliente);
  return manejarRespuesta(
    () =>
      servicio.actualizarEstado(contexto.usuario, id, {
        nuevo_estado: parseo.data.estado,
      }),
    (valor) => NextResponse.json(valor),
  );
}

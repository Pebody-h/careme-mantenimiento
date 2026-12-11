// API REST — /api/solicitudes
//   POST → registra una nueva solicitud (residente autenticado)
//   GET  → lista solicitudes según el rol del usuario autenticado
//          (query opcional: ?estado=Pendiente|En proceso|Finalizada)

import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { crearRepositorioSupabase } from "@/features/solicitudes/repository";
import { crearServicioSolicitudes } from "@/features/solicitudes/service";
import {
  ESTADOS_SOLICITUD,
  TIPOS_SERVICIO,
  type EstadoSolicitud,
} from "@/features/solicitudes/tipos";
import { manejarRespuesta, respuestaError } from "@/lib/http";
import { obtenerContextoAuth } from "@/lib/supabase/contexto-auth";

// Validación de entrada (Zod): forma y tipos. Las reglas de negocio
// (roles, transiciones) viven en el service.

const esquemaRegistro = z.object({
  tipo_servicio: z.enum(TIPOS_SERVICIO),
  descripcion: z
    .string()
    .trim()
    .min(1, "La descripción del problema es obligatoria.")
    .max(2000, "La descripción no puede superar los 2000 caracteres."),
});

const esquemaListado = z.object({
  estado: z.enum(ESTADOS_SOLICITUD).optional(),
});

/** Composición: service + repository sobre el cliente del usuario. */
function crearServicio(cliente: SupabaseClient) {
  return crearServicioSolicitudes({
    repositorio: crearRepositorioSupabase(cliente),
  });
}

export async function POST(request: Request) {
  const contexto = await obtenerContextoAuth(request);
  if (!contexto) {
    return respuestaError(
      "NO_AUTENTICADO",
      "Debes iniciar sesión para registrar solicitudes.",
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

  const parseo = esquemaRegistro.safeParse(cuerpo);
  if (!parseo.success) {
    return respuestaError(
      "CAMPOS_INVALIDOS",
      "Campos inválidos o incompletos.",
      parseo.error.issues,
    );
  }

  const servicio = crearServicio(contexto.cliente);
  return manejarRespuesta(
    () => servicio.registrarSolicitud(contexto.usuario, parseo.data),
    (valor) => NextResponse.json(valor, { status: 201 }),
  );
}

export async function GET(request: Request) {
  const contexto = await obtenerContextoAuth(request);
  if (!contexto) {
    return respuestaError(
      "NO_AUTENTICADO",
      "Debes iniciar sesión para consultar solicitudes.",
    );
  }

  const { searchParams } = new URL(request.url);
  const parseo = esquemaListado.safeParse({
    estado: searchParams.get("estado") ?? undefined,
  });
  if (!parseo.success) {
    return respuestaError(
      "CAMPOS_INVALIDOS",
      "Filtro de estado inválido.",
      parseo.error.issues,
    );
  }

  const estado: EstadoSolicitud | undefined = parseo.data.estado;
  const servicio = crearServicio(contexto.cliente);
  return manejarRespuesta(
    () => servicio.listarSolicitudes(contexto.usuario, estado),
    (valor) => NextResponse.json(valor),
  );
}

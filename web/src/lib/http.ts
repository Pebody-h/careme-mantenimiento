// Utilidades HTTP de la API: una sola forma de responder en todos
// los endpoints. Éxitos → DTO directo; errores → { error: { codigo,
// mensaje, detalles? } } con el código HTTP correspondiente.

import { NextResponse } from "next/server";
import type { CodigoError, ErrorNegocio, Resultado } from "@/features/solicitudes/errores";

const ESTADO_HTTP_POR_CODIGO: Record<CodigoError, number> = {
  CAMPOS_INVALIDOS: 400,
  NO_AUTENTICADO: 401,
  SIN_PERMISOS: 403,
  SOLICITUD_NO_ENCONTRADA: 404,
  ESTADO_INVALIDO: 422,
  TRANSICION_INVALIDA: 422,
  ERROR_INESPERADO: 500,
};

/** Formato UUID v4 genérico: los id de las solicitudes son uuid. */
const ES_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** ¿El valor tiene forma de UUID? (un id malformado no puede existir → 404) */
export function esUuid(valor: string): boolean {
  return ES_UUID.test(valor);
}

export function respuestaError(
  codigo: CodigoError,
  mensaje: string,
  detalles?: unknown,
): NextResponse {
  const cuerpo: {
    error: { codigo: CodigoError; mensaje: string; detalles?: unknown };
  } = { error: { codigo, mensaje } };
  if (detalles !== undefined) {
    cuerpo.error.detalles = detalles;
  }
  return NextResponse.json(cuerpo, {
    status: ESTADO_HTTP_POR_CODIGO[codigo],
  });
}

/**
 * Envoltorio uniforme de las operaciones de los endpoints:
 * traduce Resultado del service a JSON y captura cualquier excepción
 * como 500 (errores inesperados durante el procesamiento).
 */
export async function manejarRespuesta<T>(
  operacion: () => Promise<Resultado<T>>,
  exito: (valor: T) => NextResponse,
): Promise<NextResponse> {
  try {
    const resultado = await operacion();
    if (!resultado.ok) {
      return respuestaDesdeError(resultado.error);
    }
    return exito(resultado.valor);
  } catch (excepcion) {
    console.error("[api] error inesperado:", excepcion);
    return respuestaError(
      "ERROR_INESPERADO",
      "Ocurrió un error inesperado procesando la operación.",
    );
  }
}

function respuestaDesdeError(err: ErrorNegocio): NextResponse {
  return respuestaError(err.codigo, err.mensaje);
}

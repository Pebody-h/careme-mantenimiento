// Errores de negocio del módulo: el service los produce y las rutas
// los traducen a códigos HTTP (mapa en src/lib/http.ts).

export type CodigoError =
  | "CAMPOS_INVALIDOS" // 400
  | "NO_AUTENTICADO" // 401
  | "SIN_PERMISOS" // 403
  | "SOLICITUD_NO_ENCONTRADA" // 404
  | "ESTADO_INVALIDO" // 422
  | "TRANSICION_INVALIDA" // 422
  | "ERROR_INESPERADO"; // 500

export interface ErrorNegocio {
  codigo: CodigoError;
  mensaje: string;
}

/**
 * Resultado de una operación de negocio: éxito o error tipado.
 * Sin excepciones de control de flujo → trivial de probar con vitest
 * (afirmar sobre resultado.ok y resultado.error.codigo).
 */
export type Resultado<T> =
  | { ok: true; valor: T }
  | { ok: false; error: ErrorNegocio };

export function error<T>(codigo: CodigoError, mensaje: string): Resultado<T> {
  return { ok: false, error: { codigo, mensaje } };
}

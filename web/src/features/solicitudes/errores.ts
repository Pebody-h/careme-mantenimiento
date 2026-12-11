export type CodigoError =
  | "CAMPOS_INVALIDOS"
  | "NO_AUTENTICADO"
  | "SIN_PERMISOS"
  | "SOLICITUD_NO_ENCONTRADA"
  | "ESTADO_INVALIDO"
  | "TRANSICION_INVALIDA"
  | "ERROR_INESPERADO";

export interface ErrorNegocio {
  codigo: CodigoError;
  mensaje: string;
}

export type Resultado<T> =
  | { ok: true; valor: T }
  | { ok: false; error: ErrorNegocio };

export function error<T>(codigo: CodigoError, mensaje: string): Resultado<T> {
  return { ok: false, error: { codigo, mensaje } };
}

// Máquina de estados de las solicitudes (regla de negocio central):
//   Pendiente → En proceso → Finalizada (terminal e inmutable)
//
// Una sola fuente de verdad: el PATCH de la API y las pruebas
// automatizadas consumen estas mismas definiciones, así que la
// interfaz y el backend nunca pueden discrepar.

import { ESTADOS_SOLICITUD, type EstadoSolicitud } from "./tipos";

export const TRANSICIONES_VALIDAS: Readonly<
  Record<EstadoSolicitud, readonly EstadoSolicitud[]>
> = {
  Pendiente: ["En proceso"],
  "En proceso": ["Finalizada"],
  Finalizada: [],
};

/** ¿El valor es uno de los estados válidos del dominio? */
export function esEstadoValido(valor: string): valor is EstadoSolicitud {
  return (ESTADOS_SOLICITUD as readonly string[]).includes(valor);
}

/** Transiciones permitidas desde un estado dado. */
export function transicionesDesde(
  estado: EstadoSolicitud,
): readonly EstadoSolicitud[] {
  return TRANSICIONES_VALIDAS[estado];
}

/** ¿La transición actual → nueva está permitida? */
export function puedeTransicionar(
  actual: EstadoSolicitud,
  nueva: EstadoSolicitud,
): boolean {
  return TRANSICIONES_VALIDAS[actual].includes(nueva);
}

/** Un estado terminal no admite ninguna transición. */
export function esTerminal(estado: EstadoSolicitud): boolean {
  return TRANSICIONES_VALIDAS[estado].length === 0;
}

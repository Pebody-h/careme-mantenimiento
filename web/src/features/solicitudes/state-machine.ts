import { ESTADOS_SOLICITUD, type EstadoSolicitud } from "./tipos";

export const TRANSICIONES_VALIDAS: Readonly<
  Record<EstadoSolicitud, readonly EstadoSolicitud[]>
> = {
  Pendiente: ["En proceso"],
  "En proceso": ["Finalizada"],
  Finalizada: [],
};

export function esEstadoValido(valor: string): valor is EstadoSolicitud {
  return (ESTADOS_SOLICITUD as readonly string[]).includes(valor);
}

export function transicionesDesde(
  estado: EstadoSolicitud,
): readonly EstadoSolicitud[] {
  return TRANSICIONES_VALIDAS[estado];
}

export function puedeTransicionar(
  actual: EstadoSolicitud,
  nueva: EstadoSolicitud,
): boolean {
  return TRANSICIONES_VALIDAS[actual].includes(nueva);
}

export function esTerminal(estado: EstadoSolicitud): boolean {
  return TRANSICIONES_VALIDAS[estado].length === 0;
}

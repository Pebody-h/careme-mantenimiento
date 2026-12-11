// Tipos de dominio del módulo de solicitudes.
// Los literales son EXACTAMENTE los que viven en los CHECK de la base
// de datos (con tildes): son parte del contrato de la API y de la app.

export const TIPOS_SERVICIO = [
  "Plomería",
  "Electricidad",
  "Cerrajería",
  "Otro",
] as const;
export type TipoServicio = (typeof TIPOS_SERVICIO)[number];

export const ESTADOS_SOLICITUD = [
  "Pendiente",
  "En proceso",
  "Finalizada",
] as const;
export type EstadoSolicitud = (typeof ESTADOS_SOLICITUD)[number];

export const ROLES = ["residente", "administrador"] as const;
export type Rol = (typeof ROLES)[number];

/** Fila de public.perfiles (datos de la app ligados a auth.users). */
export interface Perfil {
  id: string;
  nombre: string;
  apartamento: string | null;
  rol: Rol;
}

/** Fila de public.solicitudes con el nombre del residente embebido. */
export interface SolicitudFila {
  id: string;
  residente_id: string;
  apartamento: string;
  tipo_servicio: TipoServicio;
  descripcion: string;
  estado: EstadoSolicitud;
  fecha_creacion: string;
  fecha_actualizacion: string;
  perfiles?: { nombre: string } | null;
}

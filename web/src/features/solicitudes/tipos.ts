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

export interface Perfil {
  id: string;
  nombre: string;
  apartamento: string | null;
  rol: Rol;
}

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

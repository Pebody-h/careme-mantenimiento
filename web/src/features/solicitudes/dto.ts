import type { EstadoSolicitud, SolicitudFila, TipoServicio } from "./tipos";

export interface SolicitudDTO {
  id: string;
  residente_nombre: string | null;
  apartamento: string;
  tipo_servicio: TipoServicio;
  descripcion: string;
  estado: EstadoSolicitud;
  fecha_creacion: string;
  fecha_actualizacion: string;
}

export function aDTO(fila: SolicitudFila): SolicitudDTO {
  return {
    id: fila.id,
    residente_nombre: fila.perfiles?.nombre ?? null,
    apartamento: fila.apartamento,
    tipo_servicio: fila.tipo_servicio,
    descripcion: fila.descripcion,
    estado: fila.estado,
    fecha_creacion: fila.fecha_creacion,
    fecha_actualizacion: fila.fecha_actualizacion,
  };
}

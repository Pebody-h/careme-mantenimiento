import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  EstadoSolicitud,
  Perfil,
  Rol,
  SolicitudFila,
} from "./tipos";

const SELECT_SOLICITUD = "*, perfiles(nombre)";

export interface SolicitudRepository {
  obtenerPerfil(usuarioId: string): Promise<Perfil | null>;

  listarSolicitudes(params: {
    rol: Rol;
    usuarioId: string;
    estado?: EstadoSolicitud;
  }): Promise<SolicitudFila[]>;

  obtenerSolicitud(id: string): Promise<SolicitudFila | null>;

  crearSolicitud(input: {
    residenteId: string;
    apartamento: string;
    tipoServicio: string;
    descripcion: string;
  }): Promise<SolicitudFila>;

  actualizarEstado(
    id: string,
    estadoActual: EstadoSolicitud,
    nuevoEstado: EstadoSolicitud,
  ): Promise<SolicitudFila | null>;
}

export function crearRepositorioSupabase(
  cliente: SupabaseClient,
): SolicitudRepository {
  return {
    async obtenerPerfil(usuarioId: string) {
      const { data, error: err } = await cliente
        .from("perfiles")
        .select("id, nombre, apartamento, rol")
        .eq("id", usuarioId)
        .maybeSingle();
      if (err) throw err;
      return (data as Perfil | null) ?? null;
    },

    async listarSolicitudes({ rol, usuarioId, estado }) {
      let consulta = cliente.from("solicitudes").select(SELECT_SOLICITUD);

      if (rol === "residente") {
        consulta = consulta.eq("residente_id", usuarioId);
      }
      if (estado) {
        consulta = consulta.eq("estado", estado);
      }

      const { data, error: err } = await consulta.order("fecha_creacion", {
        ascending: false,
      });
      if (err) throw err;
      return (data ?? []) as SolicitudFila[];
    },

    async obtenerSolicitud(id: string) {
      const { data, error: err } = await cliente
        .from("solicitudes")
        .select(SELECT_SOLICITUD)
        .eq("id", id)
        .maybeSingle();
      if (err) throw err;
      return (data as SolicitudFila | null) ?? null;
    },

    async crearSolicitud({ residenteId, apartamento, tipoServicio, descripcion }) {
      const { data, error: err } = await cliente
        .from("solicitudes")
        .insert({
          residente_id: residenteId,
          apartamento,
          tipo_servicio: tipoServicio,
          descripcion,
          estado: "Pendiente",
        })
        .select(SELECT_SOLICITUD)
        .single();
      if (err) throw err;
      return data as SolicitudFila;
    },

    async actualizarEstado(id, estadoActual, nuevoEstado) {
      const { data, error: err } = await cliente
        .from("solicitudes")
        .update({ estado: nuevoEstado })
        .eq("id", id)
        .eq("estado", estadoActual)
        .select(SELECT_SOLICITUD)
        .maybeSingle();
      if (err) throw err;
      return (data as SolicitudFila | null) ?? null;
    },
  };
}

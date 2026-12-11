// Repository Pattern: ÚNICA capa que habla con Supabase/PostgREST.
// La interfaz SolicitudRepository permite un mock en las pruebas del
// service (transiciones válidas/inválidas) sin base de datos real.
//
// El cliente recibido SIEMPRE opera con la identidad del usuario
// (cookies de sesión o Bearer token) → la RLS aplica en todo momento.

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  EstadoSolicitud,
  Perfil,
  Rol,
  SolicitudFila,
} from "./tipos";

/** SELECT estándar: la solicitud + el nombre del residente (join). */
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

  /**
   * Actualiza el estado SOLO si la fila sigue en estadoActual
   * (guarda de concurrencia: dos administradores simultáneos).
   * Devuelve null si ninguna fila coincidió.
   */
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

      // Defensa en profundidad: la RLS ya limita al residente a sus
      // propias filas; este filtro explícito no depende de ella.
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
          // Regla de negocio: toda solicitud nace Pendiente.
          // (La política RLS de INSERT también lo exige en la capa de datos.)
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
        // Guarda de concurrencia: solo si sigue en el estado leído.
        .eq("estado", estadoActual)
        .select(SELECT_SOLICITUD)
        .maybeSingle();
      if (err) throw err;
      return (data as SolicitudFila | null) ?? null;
    },
  };
}

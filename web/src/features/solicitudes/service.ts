import { aDTO, type SolicitudDTO } from "./dto";
import { error, type Resultado } from "./errores";
import type { SolicitudRepository } from "./repository";
import { TIPOS_SERVICIO, type EstadoSolicitud, type Perfil } from "./tipos";
import {
  esEstadoValido,
  puedeTransicionar,
  transicionesDesde,
} from "./state-machine";

export interface UsuarioAutenticado {
  id: string;
  email: string | null;
}

export interface EntradaRegistro {
  tipo_servicio: string;
  descripcion: string;
}

export interface EntradaCambioEstado {
  nuevo_estado: string;
}

const NO_ENCONTRADA =
  "La solicitud no existe o no tienes acceso a ella.";

export function crearServicioSolicitudes({
  repositorio,
}: {
  repositorio: SolicitudRepository;
}) {
  async function cargarPerfil(
    usuario: UsuarioAutenticado,
  ): Promise<Resultado<Perfil>> {
    const perfil = await repositorio.obtenerPerfil(usuario.id);
    if (!perfil) {
      return error(
        "SIN_PERMISOS",
        "El usuario autenticado no tiene perfil asignado en el sistema.",
      );
    }
    return { ok: true, valor: perfil };
  }

  async function registrarSolicitud(
    usuario: UsuarioAutenticado,
    entrada: EntradaRegistro,
  ): Promise<Resultado<SolicitudDTO>> {
    const resultadoPerfil = await cargarPerfil(usuario);
    if (!resultadoPerfil.ok) return resultadoPerfil;
    const perfil = resultadoPerfil.valor;

    if (perfil.rol !== "residente") {
      return error(
        "SIN_PERMISOS",
        "Solo un residente puede registrar solicitudes de mantenimiento.",
      );
    }
    if (!(TIPOS_SERVICIO as readonly string[]).includes(entrada.tipo_servicio)) {
      return error(
        "CAMPOS_INVALIDOS",
        `Tipo de servicio no permitido. Valores válidos: ${TIPOS_SERVICIO.join(", ")}.`,
      );
    }
    if (entrada.descripcion.trim().length === 0) {
      return error(
        "CAMPOS_INVALIDOS",
        "La descripción del problema es obligatoria.",
      );
    }
    if (!perfil.apartamento) {
      return error(
        "CAMPOS_INVALIDOS",
        "El perfil del residente no tiene apartamento asignado.",
      );
    }

    const fila = await repositorio.crearSolicitud({
      residenteId: usuario.id,
      apartamento: perfil.apartamento,
      tipoServicio: entrada.tipo_servicio,
      descripcion: entrada.descripcion.trim(),
    });
    return { ok: true, valor: aDTO(fila) };
  }

  async function listarSolicitudes(
    usuario: UsuarioAutenticado,
    estado?: EstadoSolicitud,
  ): Promise<Resultado<SolicitudDTO[]>> {
    const resultadoPerfil = await cargarPerfil(usuario);
    if (!resultadoPerfil.ok) return resultadoPerfil;
    const perfil = resultadoPerfil.valor;

    const filas = await repositorio.listarSolicitudes({
      rol: perfil.rol,
      usuarioId: usuario.id,
      estado,
    });
    return { ok: true, valor: filas.map(aDTO) };
  }

  async function obtenerSolicitud(
    usuario: UsuarioAutenticado,
    id: string,
  ): Promise<Resultado<SolicitudDTO>> {
    const resultadoPerfil = await cargarPerfil(usuario);
    if (!resultadoPerfil.ok) return resultadoPerfil;
    const perfil = resultadoPerfil.valor;

    const fila = await repositorio.obtenerSolicitud(id);
    if (!fila) {
      return error("SOLICITUD_NO_ENCONTRADA", NO_ENCONTRADA);
    }
    if (perfil.rol === "residente" && fila.residente_id !== usuario.id) {
      return error("SOLICITUD_NO_ENCONTRADA", NO_ENCONTRADA);
    }
    return { ok: true, valor: aDTO(fila) };
  }

  async function actualizarEstado(
    usuario: UsuarioAutenticado,
    id: string,
    entrada: EntradaCambioEstado,
  ): Promise<Resultado<SolicitudDTO>> {
    const resultadoPerfil = await cargarPerfil(usuario);
    if (!resultadoPerfil.ok) return resultadoPerfil;
    const perfil = resultadoPerfil.valor;

    if (perfil.rol !== "administrador") {
      return error(
        "SIN_PERMISOS",
        "Solo un administrador puede actualizar el estado de las solicitudes.",
      );
    }
    if (!esEstadoValido(entrada.nuevo_estado)) {
      return error(
        "ESTADO_INVALIDO",
        `Estado no válido: "${entrada.nuevo_estado}". Estados válidos: Pendiente, En proceso, Finalizada.`,
      );
    }
    const nuevoEstado = entrada.nuevo_estado;

    const fila = await repositorio.obtenerSolicitud(id);
    if (!fila) {
      return error("SOLICITUD_NO_ENCONTRADA", "La solicitud no existe.");
    }
    if (!puedeTransicionar(fila.estado, nuevoEstado)) {
      return error(
        "TRANSICION_INVALIDA",
        `Transición no permitida: de "${fila.estado}" a "${nuevoEstado}". ` +
          `Transiciones válidas desde "${fila.estado}": ${
            transicionesDesde(fila.estado).join(", ") ||
            "ninguna (estado terminal)"
          }.`,
      );
    }

    const actualizada = await repositorio.actualizarEstado(
      id,
      fila.estado,
      nuevoEstado,
    );
    if (!actualizada) {
      const fresca = await repositorio.obtenerSolicitud(id);
      if (!fresca) {
        return error("SOLICITUD_NO_ENCONTRADA", "La solicitud no existe.");
      }
      return error(
        "TRANSICION_INVALIDA",
        `Transición no permitida: de "${fresca.estado}" a "${nuevoEstado}".`,
      );
    }
    return { ok: true, valor: aDTO(actualizada) };
  }

  return {
    registrarSolicitud,
    listarSolicitudes,
    obtenerSolicitud,
    actualizarEstado,
  };
}

// Cliente HTTP de la app móvil hacia NUESTRA API REST (Next.js).
// Autenticación por token Bearer: la API valida el JWT con Supabase
// y consulta la base de datos con la identidad del usuario → RLS
// aplica siempre (mismo contrato que consume el panel web).

import type { Session } from "@supabase/supabase-js";

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";

/** Mismo DTO que devuelve la API (contracto compartido). */
export interface SolicitudDTO {
  id: string;
  residente_nombre: string | null;
  apartamento: string;
  tipo_servicio: string;
  descripcion: string;
  estado: string;
  fecha_creacion: string;
  fecha_actualizacion: string;
}

export interface RespuestaAPI<T> {
  ok: boolean;
  estado: number;
  datos?: T;
  codigo?: string;
  mensaje?: string;
}

export async function pedirAPI<T>(
  sesion: Session,
  metodo: "GET" | "POST" | "PATCH",
  ruta: string,
  cuerpo?: unknown,
): Promise<RespuestaAPI<T>> {
  try {
    const respuesta = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${sesion.access_token}`,
        ...(cuerpo !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });

    const texto = await respuesta.text();
    let datos: unknown = null;
    try {
      datos = texto ? JSON.parse(texto) : null;
    } catch {
      datos = null;
    }
    const objeto = (datos ?? {}) as {
      error?: { codigo?: string; mensaje?: string };
    };

    if (!respuesta.ok) {
      return {
        ok: false,
        estado: respuesta.status,
        codigo: objeto.error?.codigo,
        mensaje:
          objeto.error?.mensaje ??
          `Error inesperado (HTTP ${respuesta.status}).`,
      };
    }
    return { ok: true, estado: respuesta.status, datos: datos as T };
  } catch {
    return {
      ok: false,
      estado: 0,
      mensaje:
        "No fue posible conectar con el servidor. Verifica que la API " +
        "esté corriendo (npm run dev en la carpeta web) y que la IP de " +
        "EXPO_PUBLIC_API_URL en el archivo .env sea la correcta.",
    };
  }
}

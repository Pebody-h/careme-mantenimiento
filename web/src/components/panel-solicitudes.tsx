// Panel de gestión de solicitudes (cliente). Consulta la API REST
// (mismo contrato que consume la app móvil) y deriva las acciones de
// la máquina de estados del backend.

"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { SolicitudDTO } from "@/features/solicitudes/dto";
import { transicionesDesde } from "@/features/solicitudes/state-machine";
import type { EstadoSolicitud } from "@/features/solicitudes/tipos";
import { crearClienteBrowser } from "@/lib/supabase/cliente-browser";
import styles from "./panel-solicitudes.module.css";

type Filtro = "Todas" | EstadoSolicitud;

const FILTROS: readonly Filtro[] = [
  "Todas",
  "Pendiente",
  "En proceso",
  "Finalizada",
];

const formatearFecha = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  });

interface PropsPanel {
  nombreAdmin: string;
  iniciales: SolicitudDTO[];
}

export function PanelSolicitudes({ nombreAdmin, iniciales }: PropsPanel) {
  const router = useRouter();
  const [solicitudes, setSolicitudes] = useState<SolicitudDTO[]>(iniciales);
  const [filtro, setFiltro] = useState<Filtro>("Todas");
  const [errorCarga, setErrorCarga] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [actualizando, setActualizando] = useState(false);

  async function aplicarFiltro(nuevo: Filtro) {
    setFiltro(nuevo);
    setErrorCarga(false);
    try {
      const url =
        nuevo === "Todas"
          ? "/api/solicitudes"
          : `/api/solicitudes?estado=${encodeURIComponent(nuevo)}`;
      const respuesta = await fetch(url);
      if (respuesta.status === 401) {
        router.push("/login");
        return;
      }
      if (!respuesta.ok) throw new Error(String(respuesta.status));
      setSolicitudes(await respuesta.json());
    } catch {
      setErrorCarga(true);
    }
  }

  /** Reconsulta con el filtro activo. Silenciosa para el polling. */
  const refrescar = useCallback(
    async (silencioso = false) => {
      try {
        const url =
          filtro === "Todas"
            ? "/api/solicitudes"
            : `/api/solicitudes?estado=${encodeURIComponent(filtro)}`;
        const respuesta = await fetch(url);
        if (respuesta.status === 401) {
          router.push("/login");
          return;
        }
        if (!respuesta.ok) throw new Error(String(respuesta.status));
        setSolicitudes(await respuesta.json());
        setErrorCarga(false);
      } catch {
        if (!silencioso) setErrorCarga(true);
      }
    },
    [filtro, router],
  );

  // Polling discreto: solo cada 20 s y solo con la pestaña visible.
  useEffect(() => {
    const intervalo = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refrescar(true);
      }
    }, 20_000);
    return () => window.clearInterval(intervalo);
  }, [refrescar]);

  async function actualizar() {
    setActualizando(true);
    await refrescar();
    setActualizando(false);
  }

  async function actualizarEstado(id: string, nuevoEstado: EstadoSolicitud) {
    setErrorAccion(null);
    try {
      const respuesta = await fetch(`/api/solicitudes/${id}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      if (respuesta.status === 401) {
        router.push("/login");
        return;
      }
      const datos: SolicitudDTO | { error: { mensaje: string } } =
        await respuesta.json();
      if (!respuesta.ok) {
        setErrorAccion(
          (datos as { error?: { mensaje?: string } })?.error?.mensaje ??
            "No fue posible actualizar la solicitud.",
        );
        return;
      }
      // Actualización local: si la fila ya no pertenece al filtro
      // activo, sale de la vista; si pertenece, se reemplaza.
      setSolicitudes((previas) => {
        if (filtro !== "Todas" && (datos as SolicitudDTO).estado !== filtro) {
          return previas.filter((solicitud) => solicitud.id !== id);
        }
        return previas.map((solicitud) =>
          solicitud.id === id ? (datos as SolicitudDTO) : solicitud,
        );
      });
    } catch {
      setErrorAccion("No fue posible actualizar la solicitud.");
    }
  }

  async function cerrarSesion() {
    await crearClienteBrowser().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <main className={styles.contenedor}>
      <header className={styles.cabecera}>
        <div>
          <span className={styles.marca}>CareMe</span>
          <h1>Gestión de Solicitudes de Mantenimiento</h1>
          <p className={styles.subtitulo}>Panel administrativo · {nombreAdmin}</p>
        </div>
        <button className={styles.botonSalir} onClick={cerrarSesion}>
          Cerrar sesión
        </button>
      </header>

      <nav className={styles.filtros} aria-label="Filtro por estado">
        {FILTROS.map((opcion) => (
          <button
            key={opcion}
            type="button"
            className={
              opcion === filtro
                ? `${styles.filtro} ${styles.filtroActivo}`
                : styles.filtro
            }
            onClick={() => aplicarFiltro(opcion)}
          >
            {opcion}
          </button>
        ))}
        <button
          type="button"
          className={`${styles.filtro} ${styles.actualizar}`}
          onClick={actualizar}
          disabled={actualizando}
        >
          <span
            className={
              actualizando ? styles.iconoActualizando : styles.iconoActualizar
            }
          >
            ↻
          </span>
          {actualizando ? "Actualizando…" : "Actualizar"}
        </button>
      </nav>

      {errorAccion && (
        <div className={styles.avisoError} role="alert">
          {errorAccion}
        </div>
      )}

      {errorCarga ? (
        <div className={styles.estado}>
          <p>Se presentó un error al consultar la información.</p>
          <button
            className={styles.reintentar}
            type="button"
            onClick={() => aplicarFiltro(filtro)}
          >
            Reintentar
          </button>
        </div>
      ) : solicitudes.length === 0 ? (
        <p className={styles.estado}>
          {filtro === "Todas"
            ? "No existen solicitudes registradas."
            : "No existen solicitudes que coincidan con el filtro seleccionado."}
        </p>
      ) : (
        <div className={styles.tablaContenedor}>
          <table className={styles.tabla}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Residente</th>
                <th>Apartamento</th>
                <th>Tipo de servicio</th>
                <th>Descripción</th>
                <th>Estado</th>
                <th>Fecha de creación</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {solicitudes.map((solicitud) => {
                const siguientes = transicionesDesde(solicitud.estado);
                return (
                  <tr key={solicitud.id}>
                    <td className={styles.idCorto} title={solicitud.id}>
                      {solicitud.id.slice(0, 8)}
                    </td>
                    <td>{solicitud.residente_nombre ?? "—"}</td>
                    <td>{solicitud.apartamento}</td>
                    <td>{solicitud.tipo_servicio}</td>
                    <td className={styles.descripcion}>{solicitud.descripcion}</td>
                    <td>
                      <span
                        className={`${styles.insignia} ${
                          styles["estado_" + solicitud.estado.replace(" ", "_")]
                        }`}
                      >
                        {solicitud.estado}
                      </span>
                    </td>
                    <td className={styles.fecha}>
                      {formatearFecha(solicitud.fecha_creacion)}
                    </td>
                    <td>
                      {siguientes.length === 0 ? (
                        <span className={styles.terminal}>—</span>
                      ) : (
                        siguientes.map((nueva) => (
                          <button
                            key={nueva}
                            type="button"
                            className={styles.botonAccion}
                            onClick={() => actualizarEstado(solicitud.id, nueva)}
                          >
                            Pasar a {nueva}
                          </button>
                        ))
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

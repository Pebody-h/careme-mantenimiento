// Pruebas del service con repository mockeado (sin base de datos):
// roles, propiedad, transiciones y validaciones de negocio.
// El mock replica la guarda de concurrencia del repository real.

import { describe, expect, it } from "vitest";
import type { SolicitudRepository } from "./repository";
import { crearServicioSolicitudes } from "./service";
import type {
  EstadoSolicitud,
  Perfil,
  SolicitudFila,
  TipoServicio,
} from "./tipos";

const RESIDENTE = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "residente@careme.test",
};
const ADMIN = {
  id: "22222222-2222-2222-2222-222222222222",
  email: "administrador@careme.test",
};

const PERFIL_RESIDENTE: Perfil = {
  id: RESIDENTE.id,
  nombre: "Residente de Prueba",
  apartamento: "101",
  rol: "residente",
};

const PERFIL_ADMIN: Perfil = {
  id: ADMIN.id,
  nombre: "Administrador de Prueba",
  apartamento: null,
  rol: "administrador",
};

/** Implementación en memoria del contrato del repository. */
function crearRepositorioMock() {
  const perfiles = new Map<string, Perfil>([
    [RESIDENTE.id, PERFIL_RESIDENTE],
    [ADMIN.id, PERFIL_ADMIN],
  ]);
  const solicitudes = new Map<string, SolicitudFila>();

  function fila(
    id: string,
    estado: EstadoSolicitud,
    residenteId = RESIDENTE.id,
  ): SolicitudFila {
    return {
      id,
      residente_id: residenteId,
      apartamento: "101",
      tipo_servicio: "Plomería",
      descripcion: "Fuga de agua debajo del lavaplatos.",
      estado,
      fecha_creacion: "2026-12-11T10:00:00.000Z",
      fecha_actualizacion: "2026-12-11T10:00:00.000Z",
      perfiles: { nombre: perfiles.get(residenteId)?.nombre ?? "" },
    };
  }

  const repositorio: SolicitudRepository = {
    async obtenerPerfil(usuarioId) {
      return perfiles.get(usuarioId) ?? null;
    },

    async listarSolicitudes({ rol, usuarioId, estado }) {
      let listado = [...solicitudes.values()];
      if (rol === "residente") {
        listado = listado.filter((f) => f.residente_id === usuarioId);
      }
      if (estado) {
        listado = listado.filter((f) => f.estado === estado);
      }
      return listado.sort((a, b) =>
        b.fecha_creacion.localeCompare(a.fecha_creacion),
      );
    },

    async obtenerSolicitud(id) {
      return solicitudes.get(id) ?? null;
    },

    async crearSolicitud({ residenteId, apartamento, tipoServicio, descripcion }) {
      const nueva: SolicitudFila = {
        id: "33333333-3333-3333-3333-333333333333",
        residente_id: residenteId,
        apartamento,
        tipo_servicio: tipoServicio as TipoServicio,
        descripcion,
        estado: "Pendiente",
        fecha_creacion: "2026-12-11T12:00:00.000Z",
        fecha_actualizacion: "2026-12-11T12:00:00.000Z",
        perfiles: { nombre: perfiles.get(residenteId)?.nombre ?? "" },
      };
      solicitudes.set(nueva.id, nueva);
      return nueva;
    },

    // Guarda de concurrencia como en el repository real: solo
    // actualiza si la fila sigue en estadoActual.
    async actualizarEstado(id, estadoActual, nuevoEstado) {
      const actual = solicitudes.get(id);
      if (!actual || actual.estado !== estadoActual) return null;
      const actualizada = { ...actual, estado: nuevoEstado };
      solicitudes.set(id, actualizada);
      return actualizada;
    },
  };

  return { repositorio, perfiles, solicitudes, fila };
}

/** Service fresco con datos sembrados: una solicitud por estado. */
function crearEscenario() {
  const { repositorio, solicitudes, fila } = crearRepositorioMock();
  solicitudes.set("aaaa0000-0000-0000-0000-000000000001", fila("aaaa0000-0000-0000-0000-000000000001", "Pendiente"));
  solicitudes.set("aaaa0000-0000-0000-0000-000000000002", fila("aaaa0000-0000-0000-0000-000000000002", "En proceso"));
  solicitudes.set("aaaa0000-0000-0000-0000-000000000003", fila("aaaa0000-0000-0000-0000-000000000003", "Finalizada"));
  return { servicio: crearServicioSolicitudes({ repositorio }), solicitudes };
}

describe("registrarSolicitud", () => {
  it("residente válido → ok: nace Pendiente con datos del perfil", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.registrarSolicitud(RESIDENTE, {
      tipo_servicio: "Electricidad",
      descripcion: "  Los interruptores del pasillo no encienden.  ",
    });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor.estado).toBe("Pendiente");
    expect(resultado.valor.apartamento).toBe("101");
    expect(resultado.valor.residente_nombre).toBe("Residente de Prueba");
    expect(resultado.valor.descripcion).toBe(
      "Los interruptores del pasillo no encienden.",
    );
  });

  it("tipo de servicio no permitido → CAMPOS_INVALIDOS", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.registrarSolicitud(RESIDENTE, {
      tipo_servicio: "Jardinería",
      descripcion: "Césped alto",
    });
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.error.codigo).toBe("CAMPOS_INVALIDOS");
  });

  it("descripción vacía → CAMPOS_INVALIDOS", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.registrarSolicitud(RESIDENTE, {
      tipo_servicio: "Plomería",
      descripcion: "   ",
    });
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.error.codigo).toBe("CAMPOS_INVALIDOS");
  });

  it("administrador → SIN_PERMISOS (solo residentes registran)", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.registrarSolicitud(ADMIN, {
      tipo_servicio: "Plomería",
      descripcion: "prueba",
    });
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.error.codigo).toBe("SIN_PERMISOS");
  });
});

describe("listarSolicitudes", () => {
  it("residente → solo sus solicitudes", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.listarSolicitudes(RESIDENTE);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor).toHaveLength(3);
    expect(resultado.valor.every((s) => s.residente_nombre === "Residente de Prueba")).toBe(true);
  });

  it("administrador → todas las del edificio", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.listarSolicitudes(ADMIN);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor).toHaveLength(3);
  });
});

describe("obtenerSolicitud", () => {
  it("residente consulta una propia → ok", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.obtenerSolicitud(
      RESIDENTE,
      "aaaa0000-0000-0000-0000-000000000001",
    );
    expect(resultado.ok).toBe(true);
  });

  it("residente consulta una inexistente → SOLICITUD_NO_ENCONTRADA", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.obtenerSolicitud(
      RESIDENTE,
      "99999999-9999-9999-9999-999999999999",
    );
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.error.codigo).toBe("SOLICITUD_NO_ENCONTRADA");
  });
});

describe("actualizarEstado (roles y máquina de estados)", () => {
  it("residente → SIN_PERMISOS: jamás actualiza estado", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.actualizarEstado(
      RESIDENTE,
      "aaaa0000-0000-0000-0000-000000000001",
      { nuevo_estado: "En proceso" },
    );
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.error.codigo).toBe("SIN_PERMISOS");
  });

  it("admin, estado fuera del enum → ESTADO_INVALIDO", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.actualizarEstado(
      ADMIN,
      "aaaa0000-0000-0000-0000-000000000001",
      { nuevo_estado: "Cancelada" },
    );
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.error.codigo).toBe("ESTADO_INVALIDO");
  });

  it("admin, salto inválido Pendiente → Finalizada → TRANSICION_INVALIDA", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.actualizarEstado(
      ADMIN,
      "aaaa0000-0000-0000-0000-000000000001",
      { nuevo_estado: "Finalizada" },
    );
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.error.codigo).toBe("TRANSICION_INVALIDA");
  });

  it("admin sobre Finalizada → TRANSICION_INVALIDA (terminal)", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.actualizarEstado(
      ADMIN,
      "aaaa0000-0000-0000-0000-000000000003",
      { nuevo_estado: "En proceso" },
    );
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.error.codigo).toBe("TRANSICION_INVALIDA");
  });

  it("admin, transición válida Pendiente → En proceso → ok", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.actualizarEstado(
      ADMIN,
      "aaaa0000-0000-0000-0000-000000000001",
      { nuevo_estado: "En proceso" },
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor.estado).toBe("En proceso");
  });

  it("admin, transición válida En proceso → Finalizada → ok", async () => {
    const { servicio } = crearEscenario();
    const resultado = await servicio.actualizarEstado(
      ADMIN,
      "aaaa0000-0000-0000-0000-000000000002",
      { nuevo_estado: "Finalizada" },
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor.estado).toBe("Finalizada");
  });

  it("concurrencia: otro admin movió la fila primero → TRANSICION_INVALIDA", async () => {
    const { servicio, solicitudes } = crearEscenario();
    const id = "aaaa0000-0000-0000-0000-000000000002";
    // La fila ya no está en el estado que el admin leyó.
    solicitudes.get(id)!.estado = "Finalizada";
    const resultado = await servicio.actualizarEstado(ADMIN, id, {
      nuevo_estado: "Finalizada",
    });
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.error.codigo).toBe("TRANSICION_INVALIDA");
  });
});

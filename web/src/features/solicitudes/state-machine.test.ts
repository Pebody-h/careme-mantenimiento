// Pruebas de la máquina de estados: la regla central del dominio.
//   Pendiente → En proceso → Finalizada (terminal e inmutable)

import { describe, expect, it } from "vitest";
import {
  esEstadoValido,
  esTerminal,
  puedeTransicionar,
  transicionesDesde,
} from "./state-machine";

describe("máquina de estados de solicitudes", () => {
  it("acepta la transición válida Pendiente → En proceso", () => {
    expect(puedeTransicionar("Pendiente", "En proceso")).toBe(true);
  });

  it("acepta la transición válida En proceso → Finalizada", () => {
    expect(puedeTransicionar("En proceso", "Finalizada")).toBe(true);
  });

  it("rechaza el salto inválido Pendiente → Finalizada", () => {
    expect(puedeTransicionar("Pendiente", "Finalizada")).toBe(false);
  });

  it("rechaza cualquier cambio sobre Finalizada (estado terminal)", () => {
    expect(puedeTransicionar("Finalizada", "En proceso")).toBe(false);
    expect(puedeTransicionar("Finalizada", "Pendiente")).toBe(false);
    expect(puedeTransicionar("Finalizada", "Finalizada")).toBe(false);
  });

  it("Finalizada no ofrece transiciones y es el único estado terminal", () => {
    expect(transicionesDesde("Finalizada")).toHaveLength(0);
    expect(esTerminal("Finalizada")).toBe(true);
    expect(esTerminal("Pendiente")).toBe(false);
    expect(esTerminal("En proceso")).toBe(false);
  });

  it("valida estados del dominio con tildes exactas (contrato con la BD)", () => {
    expect(esEstadoValido("Pendiente")).toBe(true);
    expect(esEstadoValido("En proceso")).toBe(true);
    expect(esEstadoValido("Finalizada")).toBe(true);
    expect(esEstadoValido("pendiente")).toBe(false); // sensible a mayúsculas
    expect(esEstadoValido("Cancelada")).toBe(false); // fuera del enum
    expect(esEstadoValido("")).toBe(false);
  });
});

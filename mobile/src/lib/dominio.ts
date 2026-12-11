// Literales de dominio compartidos con la base de datos (CON tildes,
// tal cual los CHECK en SQL) + utilidades de presentación móvil.

export const TIPOS_SERVICIO = [
  "Plomería",
  "Electricidad",
  "Cerrajería",
  "Otro",
] as const;

export const COLORES_ESTADO: Record<string, { fondo: string; texto: string }> =
  {
    Pendiente: { fondo: "#fef3c7", texto: "#92400e" },
    "En proceso": { fondo: "#dbeafe", texto: "#1e40af" },
    Finalizada: { fondo: "#dcfce7", texto: "#166534" },
  };

/** dd/mm/aaaa hh:mm — sin depender de Intl (Hermes). */
export function formatearFecha(iso: string): string {
  const fecha = new Date(iso);
  const parte = (valor: number) => String(valor).padStart(2, "0");
  const fechaTexto = `${parte(fecha.getDate())}/${parte(
    fecha.getMonth() + 1,
  )}/${fecha.getFullYear()}`;
  const horaTexto = `${parte(fecha.getHours())}:${parte(fecha.getMinutes())}`;
  return `${fechaTexto} ${horaTexto}`;
}

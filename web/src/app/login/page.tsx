// Página de inicio de sesión (server): lee el aviso ?sinRol=1 que
// envía el panel cuando la sesión no tiene rol de administrador,
// y se lo pasa al formulario (cliente) que cierra esa sesión.

import type { Metadata } from "next";
import { FormularioLogin } from "@/components/formulario-login";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

export default async function PaginaLogin({
  searchParams,
}: {
  searchParams: Promise<{ sinRol?: string }>;
}) {
  const params = await searchParams;
  return <FormularioLogin sinRol={params.sinRol === "1"} />;
}

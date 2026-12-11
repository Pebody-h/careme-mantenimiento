// Página de inicio de sesión. `searchParams` es dato de runtime:
// su lectura vive dentro de <Suspense> (Cache Components) y el
// formulario streamea.

import { Suspense } from "react";
import type { Metadata } from "next";
import { FormularioLogin } from "@/components/formulario-login";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

export default function PaginaLogin({
  searchParams,
}: {
  searchParams: Promise<{ sinRol?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <LoginConAviso searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginConAviso({
  searchParams,
}: {
  searchParams: Promise<{ sinRol?: string }>;
}) {
  const params = await searchParams;
  return <FormularioLogin sinRol={params.sinRol === "1"} />;
}

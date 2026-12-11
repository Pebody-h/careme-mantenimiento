// Página de inicio de sesión.
//
// Cache Components (Next 16.5): `searchParams` es dato de runtime, así
// que su lectura vive DENTRO del boundary <Suspense>. La shell estática
// prerendera y el formulario streamea — patrón de la guía oficial
// "Authentication with Cache Components".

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

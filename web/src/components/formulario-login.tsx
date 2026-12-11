// Formulario de acceso al panel administrativo (cliente).
// Flujo: Supabase Auth → verificar rol de administrador → panel.
// Si la cuenta no es administradora, se cierra la sesión y se
// avisa: el enunciado exige verificar el rol, no solo la sesión.

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { crearClienteBrowser } from "@/lib/supabase/cliente-browser";
import styles from "./formulario-login.module.css";

const MENSAJE_SIN_ROL = "La cuenta no tiene permisos de administrador.";

export function FormularioLogin({ sinRol }: { sinRol: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    sinRol ? MENSAJE_SIN_ROL : null,
  );
  const [cargando, setCargando] = useState(false);

  // Llegamos desde el panel con una sesión sin rol admin:
  // la cerramos para que el formulario quede limpio.
  useEffect(() => {
    if (sinRol) {
      crearClienteBrowser().auth.signOut();
    }
  }, [sinRol]);

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const cliente = crearClienteBrowser();
      const { data, error: errorAuth } = await cliente.auth.signInWithPassword({
        email,
        password,
      });

      if (errorAuth || !data.user) {
        setError("Credenciales incorrectas. Verifica tu correo y contraseña.");
        return;
      }

      // Verificación de rol: SOLO administradores entran al panel.
      const { data: perfil } = await cliente
        .from("perfiles")
        .select("rol")
        .eq("id", data.user.id)
        .single();

      if (perfil?.rol !== "administrador") {
        await cliente.auth.signOut();
        setError(MENSAJE_SIN_ROL);
        return;
      }

      router.push("/solicitudes");
      router.refresh();
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className={styles.pantalla}>
      <form className={styles.tarjeta} onSubmit={manejarEnvio}>
        <span className={styles.marca}>CareMe</span>
        <h1>Panel Administrativo</h1>

        <div className={styles.campo}>
          <label htmlFor="email">Correo electrónico</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className={styles.campo}>
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button className={styles.accion} type="submit" disabled={cargando}>
          {cargando ? "Ingresando…" : "Ingresar"}
        </button>

        {error && <p className={styles.error}>{error}</p>}
      </form>
    </main>
  );
}

// Pantalla de inicio de sesión del residente.
// - Credenciales incorrectas → mensaje claro.
// - Administradores → sesión cerrada + aviso: esta app es SOLO
//   para residentes (el admin gestiona desde la plataforma web).
// - El ingreso se confirma con alIngresar() SOLO después de
//   validar el rol (App.tsx mantiene el stack hasta entonces).

import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";

const MENSAJE_SOLO_RESIDENTES =
  "Esta aplicación es solo para residentes. Los administradores gestionan las solicitudes desde la plataforma web.";

export function PantallaLogin({ alIngresar }: { alIngresar: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function manejarEnvio() {
    setError(null);
    if (!email.trim() || !password) {
      setError("Ingresa tu correo y contraseña.");
      return;
    }
    setCargando(true);
    try {
      const { data, error: errorAuth } = await supabase.auth.signInWithPassword(
        {
          email: email.trim(),
          password,
        },
      );

      if (errorAuth || !data.user) {
        setError("Credenciales incorrectas. Verifica tu correo y contraseña.");
        return;
      }

      // Verificación de rol: SOLO residentes usan la app móvil.
      const { data: perfil } = await supabase
        .from("perfiles")
        .select("rol")
        .eq("id", data.user.id)
        .single();

      if (perfil?.rol !== "residente") {
        await supabase.auth.signOut();
        setError(MENSAJE_SOLO_RESIDENTES);
        return;
      }
      // Residente verificado → App.tsx cambia el stack.
      alIngresar();
    } finally {
      setCargando(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.pantalla}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.marca}>CAREME</Text>
        <Text style={styles.titulo}>Solicitudes de Mantenimiento</Text>
        <Text style={styles.subtitulo}>
          Ingresa con tu cuenta de residente para registrar y consultar tus
          solicitudes.
        </Text>

        <View style={styles.tarjeta}>
          <Text style={styles.etiqueta}>Correo electrónico</Text>
          <TextInput
            style={styles.campo}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            inputMode="email"
            keyboardType="email-address"
            placeholder="residente@careme.test"
            editable={!cargando}
          />

          <Text style={styles.etiqueta}>Contraseña</Text>
          <TextInput
            style={styles.campo}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            placeholder="••••••••"
            editable={!cargando}
          />

          <Pressable
            style={({ pressed }) => [
              styles.boton,
              pressed && styles.botonPresionado,
              cargando && styles.botonDeshabilitado,
            ]}
            onPress={manejarEnvio}
            disabled={cargando}
          >
            <Text style={styles.textoBoton}>
              {cargando ? "Ingresando…" : "Ingresar"}
            </Text>
          </Pressable>

          {error && <Text style={styles.error}>{error}</Text>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: "#f3f5f8",
  },
  contenido: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  marca: {
    color: "#1d4ed8",
    fontWeight: "700",
    fontSize: 14,
    letterSpacing: 4,
    textAlign: "center",
  },
  titulo: {
    fontSize: 22,
    fontWeight: "700",
    color: "#16233a",
    textAlign: "center",
    marginTop: 6,
  },
  subtitulo: {
    fontSize: 14,
    color: "#5b6b83",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 24,
  },
  tarjeta: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dde4ee",
    padding: 20,
    elevation: 3,
    shadowColor: "#16233a",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  etiqueta: {
    fontSize: 13,
    fontWeight: "600",
    color: "#5b6b83",
    marginBottom: 6,
  },
  campo: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#dde4ee",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: "#16233a",
    marginBottom: 16,
  },
  boton: {
    backgroundColor: "#1d4ed8",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
  },
  botonPresionado: {
    backgroundColor: "#1e40af",
  },
  botonDeshabilitado: {
    opacity: 0.6,
  },
  textoBoton: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 15,
  },
  error: {
    marginTop: 14,
    color: "#b91c1c",
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    textAlign: "center",
  },
});

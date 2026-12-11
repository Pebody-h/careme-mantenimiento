// Pantalla de registro de solicitud.
// - Nombre y apartamento llegan PRECARGADOS del perfil (read-only):
//   el backend los asigna igual desde la sesión, doble garantía.
// - Tipo de servicio: lista desplegable (modal con las 4 opciones).
// - Descripción multilínea obligatoria.
// - Validación ANTES de enviar + alertas de éxito/error conectadas
//   al endpoint POST /api/solicitudes.

import { useEffect, useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { pedirAPI } from "../lib/api";
import { TIPOS_SERVICIO } from "../lib/dominio";
import { supabase } from "../lib/supabase";

type RaizStack = {
  login: undefined;
  misSolicitudes: undefined;
  nuevaSolicitud: undefined;
};

type Props = NativeStackScreenProps<RaizStack, "nuevaSolicitud">;

interface PerfilResidente {
  nombre: string;
  apartamento: string | null;
}

export function PantallaNuevaSolicitud({ navigation }: Props) {
  const [perfil, setPerfil] = useState<PerfilResidente | null>(null);
  const [tipoServicio, setTipoServicio] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState("");
  const [selectorVisible, setSelectorVisible] = useState(false);
  const [enviando, setEnviando] = useState(false);

  // Perfil precargado: nombre y apartamento del residente autenticado.
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) return;
      const { data } = await supabase
        .from("perfiles")
        .select("nombre, apartamento")
        .eq("id", session.user.id)
        .single();
      if (data) {
        setPerfil({ nombre: data.nombre, apartamento: data.apartamento });
      }
    });
  }, []);

  async function manejarEnvio() {
    // Validación previa al envío (regla del enunciado).
    if (!perfil) {
      Alert.alert("Perfil no disponible", "No fue posible cargar tu perfil.");
      return;
    }
    if (!tipoServicio) {
      Alert.alert(
        "Falta un dato",
        "Selecciona el tipo de servicio de la lista desplegable.",
      );
      return;
    }
    if (!descripcion.trim()) {
      Alert.alert(
        "Falta un dato",
        "La descripción del problema es obligatoria.",
      );
      return;
    }

    setEnviando(true);
    const { data: datosSesion } = await supabase.auth.getSession();
    const session = datosSesion.session;
    if (!session) {
      setEnviando(false);
      return;
    }

    const respuesta = await pedirAPI<unknown>(
      session,
      "POST",
      "/solicitudes",
      { tipo_servicio: tipoServicio, descripcion: descripcion.trim() },
    );
    setEnviando(false);

    if (!respuesta.ok) {
      Alert.alert("No se pudo registrar la solicitud", respuesta.mensaje);
      return;
    }

    Alert.alert(
      "Solicitud registrada",
      `Tu solicitud de ${tipoServicio} quedó registrada en estado "Pendiente".`,
      [{ text: "Aceptar", onPress: () => navigation.goBack() }],
    );
  }

  return (
    <View style={styles.pantalla}>
      <Text style={styles.etiqueta}>Nombre del residente</Text>
      <View style={styles.campoSoloLectura}>
        <Text style={styles.textoSoloLectura}>{perfil?.nombre ?? "…"}</Text>
        <Text style={styles.notaSoloLectura}> precargado del perfil</Text>
      </View>

      <Text style={styles.etiqueta}>Apartamento</Text>
      <View style={styles.campoSoloLectura}>
        <Text style={styles.textoSoloLectura}>{perfil?.apartamento ?? "…"}</Text>
        <Text style={styles.notaSoloLectura}> precargado del perfil</Text>
      </View>

      <Text style={styles.etiqueta}>Tipo de servicio *</Text>
      <Pressable
        style={styles.selector}
        onPress={() => setSelectorVisible(true)}
      >
        <Text
          style={
            tipoServicio ? styles.textoSelector : styles.textoSelectorVacio
          }
        >
          {tipoServicio ?? "Selecciona una opción"}
        </Text>
        <Text style={styles.flecha}>▾</Text>
      </Pressable>

      <Text style={styles.etiqueta}>Descripción del problema *</Text>
      <TextInput
        style={styles.descripcion}
        value={descripcion}
        onChangeText={setDescripcion}
        placeholder="Describe el problema que necesita atención…"
        placeholderTextColor="#9aa7ba"
        multiline
        numberOfLines={4}
        textAlignVertical="top"
        editable={!enviando}
      />

      <Pressable
        style={({ pressed }) => [
          styles.boton,
          pressed && styles.botonPresionado,
          enviando && styles.botonDeshabilitado,
        ]}
        onPress={manejarEnvio}
        disabled={enviando}
      >
        <Text style={styles.textoBoton}>
          {enviando ? "Enviando…" : "Registrar solicitud"}
        </Text>
      </Pressable>

      {/* Lista desplegable de tipos de servicio (Modal de RN puro). */}
      <Modal
        transparent
        visible={selectorVisible}
        animationType="fade"
        onRequestClose={() => setSelectorVisible(false)}
      >
        <Pressable
          style={styles.selectorFondo}
          onPress={() => setSelectorVisible(false)}
        >
          <View style={styles.selectorTarjeta}>
            <Text style={styles.selectorTitulo}>Tipo de servicio</Text>
            {TIPOS_SERVICIO.map((tipo) => (
              <Pressable
                key={tipo}
                style={({ pressed }) => [
                  styles.opcion,
                  pressed && styles.opcionPresionada,
                ]}
                onPress={() => {
                  setTipoServicio(tipo);
                  setSelectorVisible(false);
                }}
              >
                <Text style={styles.textoOpcion}>{tipo}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: "#f3f5f8",
    padding: 20,
  },
  etiqueta: {
    fontSize: 13,
    fontWeight: "600",
    color: "#5b6b83",
    marginBottom: 6,
  },
  campoSoloLectura: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#dde4ee",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  textoSoloLectura: {
    fontSize: 15,
    color: "#16233a",
    fontWeight: "600",
  },
  notaSoloLectura: {
    fontSize: 11,
    color: "#9aa7ba",
  },
  selector: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#dde4ee",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  textoSelector: {
    fontSize: 15,
    color: "#16233a",
  },
  textoSelectorVacio: {
    fontSize: 15,
    color: "#9aa7ba",
  },
  flecha: {
    color: "#5b6b83",
    fontSize: 16,
  },
  descripcion: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#dde4ee",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: "#16233a",
    minHeight: 110,
    marginBottom: 20,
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
  selectorFondo: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: 24,
  },
  selectorTarjeta: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
  },
  selectorTitulo: {
    fontSize: 15,
    fontWeight: "700",
    color: "#16233a",
    marginBottom: 8,
    textAlign: "center",
  },
  opcion: {
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
  },
  opcionPresionada: {
    backgroundColor: "#eef2ff",
  },
  textoOpcion: {
    fontSize: 15,
    color: "#16233a",
  },
});

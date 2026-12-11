// Pantalla "Mis solicitudes".
// - Listado obtenido desde GET /api/solicitudes (con token Bearer:
//   la API devuelve SOLO las del residente autenticado).
// - Actualización manual: pull-to-refresh + botón "Refrescar" en la
//   cabecera (y recarga automática al volver de crear una solicitud).
// - Muestra tipo de servicio, descripción, fecha de creación y estado.

import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { pedirAPI, type SolicitudDTO } from "../lib/api";
import { COLORES_ESTADO, formatearFecha } from "../lib/dominio";
import { supabase } from "../lib/supabase";

type RaizStack = {
  login: undefined;
  misSolicitudes: undefined;
  nuevaSolicitud: undefined;
};

type Props = NativeStackScreenProps<RaizStack, "misSolicitudes">;

export function PantallaMisSolicitudes({ navigation }: Props) {
  const [solicitudes, setSolicitudes] = useState<SolicitudDTO[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data: datosSesion } = await supabase.auth.getSession();
    const session = datosSesion.session;
    if (!session) return;

    setCargando(true);
    setError(null);
    const respuesta = await pedirAPI<SolicitudDTO[]>(
      session,
      "GET",
      "/solicitudes",
    );
    setCargando(false);

    if (!respuesta.ok) {
      setError(respuesta.mensaje ?? "No fue posible consultar tus solicitudes.");
      return;
    }
    setSolicitudes(respuesta.datos ?? []);
  }, []);

  // Recarga al enfocar la pantalla (vuelve de crear una solicitud
  // y muestra el cambio hecho desde el panel web).
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  // Botones de la cabecera: salir + refrescar manual.
  useEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <Pressable onPress={salir} hitSlop={12}>
          <Text style={styles.textoCabecera}>Salir</Text>
        </Pressable>
      ),
      headerRight: () => (
        <Pressable onPress={cargar} hitSlop={12}>
          <Text style={styles.textoCabecera}>Refrescar</Text>
        </Pressable>
      ),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargar]);

  async function salir() {
    await supabase.auth.signOut();
  }

  function renderItem({ item }: { item: SolicitudDTO }) {
    const colores = COLORES_ESTADO[item.estado] ?? {
      fondo: "#e2e8f0",
      texto: "#334155",
    };
    return (
      <View style={styles.tarjeta}>
        <View style={styles.fila}>
          <Text style={styles.tipoServicio}>{item.tipo_servicio}</Text>
          <View
            style={[styles.insignia, { backgroundColor: colores.fondo }]}
          >
            <Text style={[styles.textoInsignia, { color: colores.texto }]}>
              {item.estado}
            </Text>
          </View>
        </View>
        <Text style={styles.descripcion}>{item.descripcion}</Text>
        <Text style={styles.fecha}>
          Creada: {formatearFecha(item.fecha_creacion)}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.pantalla}>
      {cargando && solicitudes.length === 0 ? (
        <View style={styles.estado}>
          <ActivityIndicator size="large" color="#1d4ed8" />
          <Text style={styles.textoEstado}>Cargando tus solicitudes…</Text>
        </View>
      ) : error ? (
        <View style={styles.estado}>
          <Text style={styles.textoEstado}>{error}</Text>
          <Pressable style={styles.botonSecundario} onPress={cargar}>
            <Text style={styles.textoBotonSecundario}>Reintentar</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={solicitudes}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.lista}
          refreshControl={
            <RefreshControl
              refreshing={cargando}
              onRefresh={cargar}
              colors={["#1d4ed8"]}
              tintColor="#1d4ed8"
            />
          }
          ListEmptyComponent={
            <View style={styles.estado}>
              <Text style={styles.textoEstado}>
                No tienes solicitudes registradas todavía.
              </Text>
            </View>
          }
          ListHeaderComponent={
            <Pressable
              style={({ pressed }) => [
                styles.boton,
                pressed && styles.botonPresionado,
              ]}
              onPress={() => navigation.navigate("nuevaSolicitud")}
            >
              <Text style={styles.textoBoton}>+ Nueva solicitud</Text>
            </Pressable>
          }
          ListFooterComponent={<View style={{ height: 20 }} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: "#f3f5f8",
  },
  lista: {
    padding: 16,
  },
  textoCabecera: {
    color: "#1d4ed8",
    fontWeight: "600",
    fontSize: 15,
  },
  tarjeta: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#dde4ee",
    padding: 14,
    marginBottom: 12,
    elevation: 2,
    shadowColor: "#16233a",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  fila: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  tipoServicio: {
    fontSize: 16,
    fontWeight: "700",
    color: "#16233a",
    flexShrink: 1,
  },
  insignia: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginLeft: 8,
  },
  textoInsignia: {
    fontSize: 12,
    fontWeight: "700",
  },
  descripcion: {
    fontSize: 14,
    color: "#334155",
    lineHeight: 20,
  },
  fecha: {
    fontSize: 12,
    color: "#5b6b83",
    marginTop: 8,
  },
  boton: {
    backgroundColor: "#1d4ed8",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
    marginBottom: 16,
  },
  botonPresionado: {
    backgroundColor: "#1e40af",
  },
  textoBoton: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 15,
  },
  botonSecundario: {
    marginTop: 12,
    backgroundColor: "#1d4ed8",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 22,
  },
  textoBotonSecundario: {
    color: "#ffffff",
    fontWeight: "600",
  },
  estado: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 8,
  },
  textoEstado: {
    color: "#5b6b83",
    fontSize: 14,
    textAlign: "center",
  },
});

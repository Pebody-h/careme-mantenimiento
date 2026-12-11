// App CareMe (residente).
// - Sesión persistida en AsyncStorage → arranque directo sin login.
// - React Navigation (native-stack): Login / MisSolicitudes / NuevaSolicitud.
// - Flujo de entrada: la pantalla de login VERIFICA EL ROL antes de
//   confirmar el ingreso (alIngresar). El evento SIGNED_IN no cambia el
//   stack por sí solo — así el admin rechazado nunca ve la app y el
//   mensaje de error no se pierde.

import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./src/lib/supabase";
import { PantallaLogin } from "./src/pantallas/Login";
import { PantallaMisSolicitudes } from "./src/pantallas/MisSolicitudes";
import { PantallaNuevaSolicitud } from "./src/pantallas/NuevaSolicitud";

type RaizStack = {
  login: undefined;
  misSolicitudes: undefined;
  nuevaSolicitud: undefined;
};

const Stack = createNativeStackNavigator<RaizStack>();

export default function App() {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    // Sesión persistida (AsyncStorage): si existe, entra directo.
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session);
      setCargando(false);
    });

    // SIGNED_IN lo maneja el login (verifica rol primero); el resto de
    // eventos (SIGNED_OUT, TOKEN_REFRESHED, INITIAL_SESSION) sí
    // actualiza la app entera.
    const { data: suscripcion } = supabase.auth.onAuthStateChange(
      (evento, nuevaSesion) => {
        if (evento === "SIGNED_IN") return;
        setSesion(nuevaSesion);
      },
    );
    return () => suscripcion.subscription.unsubscribe();
  }, []);

  /** Confirma el ingreso después de que el login validó el rol. */
  async function confirmarIngreso() {
    const { data } = await supabase.auth.getSession();
    setSesion(data.session);
  }

  if (cargando) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#1d4ed8" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {!sesion ? (
          <Stack.Screen name="login" options={{ headerShown: false }}>
            {(props) => (
              <PantallaLogin {...props} alIngresar={confirmarIngreso} />
            )}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen
              name="misSolicitudes"
              component={PantallaMisSolicitudes}
              options={{ title: "Mis solicitudes" }}
            />
            <Stack.Screen
              name="nuevaSolicitud"
              component={PantallaNuevaSolicitud}
              options={{ title: "Nueva solicitud" }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

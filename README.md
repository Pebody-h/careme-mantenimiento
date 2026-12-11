# CareMe — Gestión de Solicitudes de Mantenimiento

Solución de la **prueba técnica de CareMe (Full Stack Engineer)**: el residente registra y consulta solicitudes de mantenimiento desde una app móvil, el administrador las gestiona desde un panel web, y el backend de Next.js valida **todas** las reglas de negocio sobre PostgreSQL (Supabase) con Row Level Security como capa final de defensa.

| Pieza | Tecnología |
|---|---|
| Panel web + API REST | Next.js 16.5.1 (App Router) · React 19.3 · TypeScript |
| App móvil | Expo SDK 58 · React Native 0.88 · React Navigation (native-stack) |
| Base de datos y autenticación | PostgreSQL · Supabase (Auth + RLS) |
| Validación de backend | Zod 4 |
| Pruebas | Vitest 5 — 21 tests unitarios, corren sin base de datos |

**Ruta rápida:** crear el proyecto en Supabase → ejecutar 2 migraciones + seed → crear 2 usuarios de prueba → copiar los `.env.example` de `web/` y `mobile/` → `npm run dev` (panel) y `npx expo start` (móvil). La guía paso a paso está en la [sección 2](#2-guía-de-instalación-y-ejecución).

## Contenido

1. [Descripción general y arquitectura](#1-descripción-general-y-arquitectura)
2. [Guía de instalación y ejecución](#2-guía-de-instalación-y-ejecución)
3. [Decisiones de diseño: patrones y SOLID](#3-decisiones-de-diseño-patrones-y-solid)
4. [Funcionalidades implementadas y pendientes](#4-funcionalidades-implementadas-y-pendientes)
5. [Problemas técnicos encontrados y soluciones](#5-problemas-técnicos-encontrados-y-soluciones)
6. [Evolución y escalamiento](#6-evolución-y-escalamiento)
7. [Uso de herramientas de IA](#7-uso-de-herramientas-de-ia)
8. [Resumen](#8-resumen)

---

## 1. Descripción general y arquitectura

### Flujo de la aplicación

```
 Residente (app móvil Expo)            Administrador (panel web)
          │                                        │
          │ HTTP + Bearer (JWT)                    │ HTTP + cookies de sesión
          └─────────────────┬──────────────────────┘
                            ▼
       ┌──────────────────────────────────────────┐
       │ API REST — route handlers (web/)         │
       │ Zod → auth → service → HTTP              │
       └────────────────────┬─────────────────────┘
                            ▼
       ┌──────────────────────────────────────────┐
       │ Service layer — reglas de negocio        │
       │ roles · máquina de estados               │
       │ propiedad de cada residente              │
       └────────────────────┬─────────────────────┘
                            ▼
       ┌──────────────────────────────────────────┐
       │ Repository — interfaz inyectada           │
       │ cliente Supabase con la sesión del       │
       │ usuario (JWT): RLS siempre activa        │
       └────────────────────┬─────────────────────┘
                            ▼
       ┌──────────────────────────────────────────┐
       │ Supabase — PostgreSQL + Auth             │
       │ tablas perfiles y solicitudes           │
       │ CHECK de dominio + triggers              │
       │ RLS — capa final de defensa              │
       └──────────────────────────────────────────┘
```

La API autentica por dos vías con una sola salida: cookies de sesión (panel web, vía `@supabase/ssr`) o header `Authorization: Bearer <JWT>` (app móvil). En ambos casos el backend opera **con la identidad del usuario** — nunca con la clave de servicio —, por lo que la RLS de Supabase aplica en cada consulta.

### Modelo de dominio

Estados (máquina estricta — el detalle está en la [sección 3](#3-decisiones-de-diseño-patrones-y-solid)):

| Estado | Descripción | Puede pasar a |
|---|---|---|
| `Pendiente` | Estado inicial de toda solicitud; lo asigna el backend | `En proceso` |
| `En proceso` | El administrador está atendiendo la solicitud | `Finalizada` |
| `Finalizada` | Trabajo terminado — **terminal e inmutable** | — |

Tipos de servicio: `Plomería` · `Electricidad` · `Cerrajería` · `Otro`.
Roles: `residente` (crea y consulta **sus** solicitudes) · `administrador` (gestiona todo).

### API REST

| Método y ruta | Rol | Qué hace | Códigos |
|---|---|---|---|
| `POST /api/solicitudes` | Residente | Registra la solicitud: el backend asigna id, residente, apartamento, estado `Pendiente` y fecha | 201 · 400 · 401 · 403 · 500 |
| `GET /api/solicitudes` | Según rol | Residente → solo las propias · admin → todas · filtro opcional `?estado=` | 200 · 400 · 401 · 403 · 500 |
| `GET /api/solicitudes/:id` | Según rol | Detalle; 404 si no existe o si es ajena al residente | 200 · 401 · 403 · 404 · 500 |
| `PATCH /api/solicitudes/:id/estado` | Admin | Cambio de estado validado por la máquina (400 = forma · 422 = regla) | 200 · 400 · 401 · 403 · 404 · 422 · 500 |

Convención de errores: cuerpo JSON `{ "error": { "codigo", "mensaje" } }` con códigos semánticos estables.

| Código | Significado |
|---|---|
| 400 | Forma inválida (JSON ilegible o campo con tipo/formato incorrecto) |
| 401 | No autenticado |
| 403 | Autenticado pero sin permiso de rol |
| 404 | La solicitud no existe (o es ajena al residente) |
| 422 | Estado o transición inválida (regla de negocio del flujo) |
| 500 | Error inesperado del servidor |

### Estructura de carpetas

```
careme/
├── web/                          # Panel administrativo + API REST (Next.js 16.5)
│   ├── src/
│   │   ├── app/                  # Páginas (login, panel) y route handlers /api/solicitudes
│   │   ├── components/           # UI cliente: panel de solicitudes y formulario de login
│   │   ├── features/solicitudes/ # Módulo de dominio: state-machine, service,
│   │   │                         #   repository, dto, tipos, errores + tests (vitest)
│   │   ├── lib/                  # Clientes Supabase (SSR) y helpers HTTP
│   │   └── proxy.ts              # Proxy de Next 16 (antes middleware): sesión + rutas
│   ├── .env.example              # Variables de entorno de referencia
│   └── package.json              # npm run dev · npm run lint · npm test
├── mobile/                       # App del residente (Expo SDK 58 · React Native)
│   ├── src/
│   │   ├── pantallas/            # Login · NuevaSolicitud · MisSolicitudes
│   │   └── lib/                  # supabase (AsyncStorage) · api (fetch + Bearer) · dominio
│   ├── .env.example              # Variables de entorno de referencia (EXPO_PUBLIC_*)
│   └── app.json                  # Configuración de Expo
└── supabase/
    ├── migrations/001_schema.sql # Tablas, CHECK de dominio y triggers
    ├── migrations/002_rls.sql    # RLS: políticas por rol y operación
    └── seed.sql                  # Perfiles de prueba (linkeo por email) + solicitudes demo
```

---

## 2. Guía de instalación y ejecución

### Requisitos previos

- Node.js v24+ y npm.
- Una cuenta gratuita en [supabase.com](https://supabase.com).
- La app **Expo Go** instalada en el teléfono (misma red WiFi que la PC).
- Windows/PowerShell: los comandos de esta guía son de una sola línea; si encadenas varios, usa `;` en lugar de `&&` (PowerShell 5.1 no soporta `&&`).

### Paso 1 — Crear el proyecto en Supabase y ejecutar las migraciones

1. Crea un proyecto nuevo en el panel de Supabase (región cercana a tu ubicación).
2. Abre **SQL Editor → New query**, pega el contenido de `supabase/migrations/001_schema.sql` y ejecútalo (**Run**). Crea las tablas `perfiles` y `solicitudes`, los CHECK de dominio y los triggers.
3. En otra query, ejecuta `supabase/migrations/002_rls.sql`. Crea la función `rol_actual()` y todas las políticas RLS.

### Paso 2 — Crear los usuarios de prueba en el panel de Auth

En **Authentication → Users → Add user**, crea estos dos usuarios (contraseñas a tu elección):

| Email | Rol esperado |
|---|---|
| `residente@careme.test` | `residente` |
| `administrador@careme.test` | `administrador` |

Notas:

- Si el proyecto tiene confirmación de email activa, desactívala para esta prueba (o confirma los usuarios manualmente desde el panel).
- El trigger `on_auth_user_created` crea automáticamente el perfil de cada usuario con rol `residente`. El siguiente paso corrige el rol del administrador — no es un error.

### Paso 3 — Ejecutar el seed

En **SQL Editor**, ejecuta `supabase/seed.sql`. Hace dos cosas:

1. **Linkea los perfiles por email** (`INSERT ... SELECT` desde `auth.users` con `ON CONFLICT (id) DO UPDATE`): crea el perfil si falta y corrige el rol de `administrador@careme.test` a `administrador`. Es idempotente: puedes re-ejecutarlo.
2. **Inserta 3 solicitudes demo** para el residente del apartamento 101 — una por cada estado (`Pendiente`, `En proceso`, `Finalizada`) — solo si la tabla está vacía.

> Importante: los usuarios deben existir **antes** de ejecutar el seed. Si aún no existen, los `INSERT ... SELECT` no encuentran filas y el seed no crea nada (tampoco falla).

Verificación: en **Table Editor → perfiles** deben verse dos filas con los roles correctos.

### Paso 4 — Variables de entorno del panel web

```powershell
Copy-Item web\.env.example web\.env.local
```

Completa `web/.env.local` con los valores de **Project Settings → API** de tu proyecto:

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto (expuesta al cliente) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública del cliente |
| `SUPABASE_SERVICE_ROLE_KEY` | **Solo server-side.** Para este módulo puede dejarse vacía: el backend de solicitudes nunca la usa (opera siempre con la sesión del usuario). Queda declarada para operaciones administrativas futuras |

> En los paneles nuevos de Supabase las claves aparecen renombradas: la "anon key" como **Publishable** (`sb_publishable_…`) y la "service_role" como **Secret** (`sb_secret_…`). Usa esas equivalencias.

### Paso 5 — Variables de entorno de la app móvil

```powershell
Copy-Item mobile\.env.example mobile\.env
```

Completa `mobile/.env`:

| Variable | Uso |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | URL del proyecto (Expo lee el prefijo `EXPO_PUBLIC_*`, **no** `NEXT_PUBLIC_*`) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clave pública del cliente |
| `EXPO_PUBLIC_API_URL` | URL de la API REST, p. ej. `http://192.168.1.10:3000/api` |

> Desde el teléfono, `localhost` no funciona (apunta al propio teléfono). Usa la IP LAN de la PC donde corre el backend: en Windows, `ipconfig` → "Dirección IPv4". Si cambias de red WiFi, actualiza la IP y reinicia `npx expo start`.

### Paso 6 — Arrancar el backend y el panel web

```powershell
cd web
npm install
npm run dev
```

Abre <http://localhost:3000> e inicia sesión con `administrador@careme.test`: verás la tabla de solicitudes con los datos demo.

### Paso 7 — Arrancar la app móvil

En otra terminal:

```powershell
cd mobile
npm install
npx expo start
```

Escanea el QR con Expo Go e inicia sesión con `residente@careme.test`. La app móvil es **solo para residentes**: si entra un administrador, se cierra la sesión con un aviso.

### Paso 8 — Ejecutar las pruebas automatizadas

```powershell
cd web
npm test
```

Corre los 21 tests de Vitest (máquina de estados + service con repository mockeado) **sin base de datos real**. Comandos de calidad adicionales: `npm run lint` y `npx tsc --noEmit` en `web/`, y `npx tsc --noEmit` en `mobile/`.

### Checklist de verificación

- [ ] Dos filas en `perfiles` con roles `residente` y `administrador`.
- [ ] Login de admin en la web → tabla con las 3 solicitudes demo y filtro por estado.
- [ ] Login de residente en el móvil → "Mis solicitudes" con las 3 demo.
- [ ] Crear una solicitud en el móvil → aparece en el panel web como `Pendiente`.
- [ ] Botón "Pasar a En proceso" → el estado cambia; "Pasar a Finalizada" → la solicitud queda terminal (sin acciones).
- [ ] `npm test` en verde (21 tests).

---

## 3. Decisiones de diseño: patrones y SOLID

### Repository Pattern — `web/src/features/solicitudes/repository.ts`

La interfaz `SolicitudRepository` declara los 5 métodos que el negocio necesita (`obtenerPerfil`, `listarSolicitudes`, `obtenerSolicitud`, `crearSolicitud`, `actualizarEstado`) y la implementación concreta `crearRepositorioSupabase(cliente)` la traduce a Supabase. Beneficios:

- El **service nunca importa supabase-js**: depende de una abstracción, por lo que los tests lo corren con un mock en memoria y no requieren base de datos.
- Cambiar la fuente de datos (otra BD, otra API) no toca una línea de reglas de negocio.
- `actualizarEstado` es un **UPDATE condicional** (`.eq("estado", estadoActual)`) que devuelve `null` si la fila ya no está en el estado leído: es el guard de concurrencia entre dos administradores actuando a la vez.

### Service Layer — `web/src/features/solicitudes/service.ts`

Los route handlers son deliberadamente delgados: `parse Zod → auth → service → mapeo HTTP`. Todo el negocio vive en el service, creado como `crearServicioSolicitudes({ repositorio })`:

- **Roles**: solo residentes registran; solo administradores cambian estado; el listado se acota según el rol.
- **Propiedad**: un residente solo puede ver sus solicitudes; consultar una ajena devuelve 404.
- **Máquina de estados**: toda transición pasa por el módulo de transiciones.
- Los resultados usan el tipo `Resultado<T>` (`ok/error` tipado) en lugar de excepciones de control de flujo: los códigos de error del negocio (`SIN_PERMISOS`, `TRANSICION_INVALIDA`, …) se declaran una vez y `http.ts` los mapea a los códigos HTTP pactados.

### Máquina de estados estricta — `state-machine.ts`

```ts
export const TRANSICIONES_VALIDAS = {
  Pendiente: ["En proceso"],
  "En proceso": ["Finalizada"],
  Finalizada: [],   // terminal: no ofrece transiciones
} as const;
```

- `Pendiente → Finalizada` está rechazado explícitamente (no es un camino válido), y `Finalizada` es inmutable.
- Es un **mapa de datos**, no lógica ramificada: la función `puedeTransicionar(actual, nueva)` consulta la tabla.
- La UI del panel **deriva sus botones** de `transicionesDesde(estado)`: backend y frontend comparten la misma fuente de verdad — al ser un estado terminal, los botones desaparecen solos.

### RLS — defensa en profundidad — `supabase/migrations/002_rls.sql`

El backend valida **y** la base de datos vuelve a validar. Ninguna capa depende de la otra: si mañana un nuevo cliente (script, otra app) toca la BD, las reglas siguen aplicando. El helper `rol_actual()` (función `security definer`) resuelve el rol desde `perfiles` para las políticas. Detalle clave: el backend **nunca usa la clave de servicio** para este módulo — el cliente Supabase siempre opera con la sesión del usuario (JWT), así que la RLS aplica en cada consulta, por diseño.

| Regla de negocio | En el backend (service) | En la base de datos (RLS + CHECK) |
|---|---|---|
| Solo residentes registran | `rol === "residente"`, si no → `SIN_PERMISOS` (403) | `solicitudes_insert`: `residente_id = auth.uid() AND estado = 'Pendiente'` |
| Residente solo ve lo suyo | listado filtrado por `residente_id`; consulta ajena → 404 | `solicitudes_select`: `residente_id = auth.uid() OR rol = 'administrador'` |
| Solo administradores cambian estado | `rol !== "administrador"` → `SIN_PERMISOS` (403) | `solicitudes_update_admin`: `rol_actual() = 'administrador'` (USING y WITH CHECK) — el residente no tiene política UPDATE |
| Solo transiciones válidas | máquina de estados → 422 | `CHECK estado IN ('Pendiente','En proceso','Finalizada')` + update condicional |
| Dominio de tipos y descripción | enums Zod + trim/longitud | `CHECK tipo_servicio IN ('Plomería','Electricidad','Cerrajería','Otro')` + `CHECK length(trim(descripcion)) > 0` |
| Nadie borra solicitudes | el service no expone borrado | sin política `DELETE` y sin grant → denegado para todos |
| Anónimos sin acceso | 401 en la API | `REVOKE ALL` a `anon` y sin políticas para `anon` |

### DTO / Mapper — `dto.ts`

`aDTO(fila)` traduce filas de PostgREST al contrato de salida `SolicitudDTO`. La API nunca expone la tabla cruda: los nombres en español (`residente_nombre`, `fecha_creacion`) son estables aunque el esquema evolucione. La app móvil declara el mismo DTO localmente como contrato compartido.

### SOLID aplicado

| Principio | Dónde se ve en el código |
|---|---|
| **S** — Responsabilidad única | Cada archivo del módulo tiene un motivo de cambio: `state-machine.ts` solo decide transiciones, `service.ts` solo negocio, `repository.ts` solo acceso a datos, `dto.ts` solo la forma de salida, `http.ts` solo el mapeo a HTTP. |
| **O** — Abierto/cerrado | Nuevos estados o transiciones se agregan en el mapa `TRANSICIONES_VALIDAS` (dato) sin tocar `puedeTransicionar`; la UI del panel deriva los botones de ese mismo mapa y se extiende sola. |
| **L** — Sustitución de Liskov | El mock en memoria de los tests implementa la misma interfaz `SolicitudRepository` y es intercambiable por el repositorio Supabase sin que el service lo note (así corren los 21 tests sin BD). |
| **I** — Segregación de interfaz | La interfaz expone solo los 5 métodos que el service usa; nada más filtra hacia el negocio. |
| **D** — Inversión de dependencias | `crearServicioSolicitudes({ repositorio })` recibe la dependencia por parámetro; el service depende de la abstracción y no de un cliente concreto de Supabase. |

---

## 4. Funcionalidades implementadas y pendientes

### Implementadas

- [x] Autenticación con Supabase en dos clientes: web (cookies vía `@supabase/ssr` + refresco de sesión en `proxy.ts`) y móvil (AsyncStorage + `Authorization: Bearer` hacia la API).
- [x] Registro de solicitudes por el residente: id, residente, apartamento, estado inicial y fecha los asigna el backend.
- [x] Listado según rol con filtro por estado en el panel.
- [x] Detalle de solicitud con 404 para inexistentes o ajenas.
- [x] Cambio de estado solo por el administrador, validado por la máquina, con guard de concurrencia.
- [x] Panel administrativo: tabla completa, filtro por estado, botones por transición válida, polling discreto cada 20 s (solo si la pestaña está visible) + refresco manual.
- [x] App móvil: login con validación de rol, nueva solicitud con selector de tipo, "Mis solicitudes" con pull-to-refresh y recarga al volver.
- [x] RLS completa + CHECK de dominio (literales con tildes exactas, contrato entre app y BD).
- [x] 21 tests unitarios con Vitest que cubren máquina de estados, roles, validaciones y concurrencia — sin base de datos real.
- [x] Códigos HTTP semánticos (400/401/403/404/422/500) con cuerpo de error `{ codigo, mensaje }`.

### Pendientes / mejoras futuras

- [ ] Paginación y orden configurable en los listados.
- [ ] Comentarios o notas del administrador sobre cada solicitud.
- [ ] Historial/auditoría de cambios de estado (quién y cuándo pasó cada solicitud a cada estado).
- [ ] Evidencia fotográfica, notificaciones push, despliegue productivo y monitoreo — propuestas de arquitectura en la [sección 6](#6-evolución-y-escalamiento), fuera del alcance del MVP.
- [ ] Multi-edificio (multi-tenant): deliberadamente fuera de alcance en esta prueba.
- [ ] Tests end-to-end (Playwright) y pipeline de CI.

---

## 5. Problemas técnicos encontrados y soluciones

### 5.1 Políticas de ejecución y shell en Windows

- **Endurecimiento de `allow-scripts` en npm**: el entorno de trabajo restringe la ejecución de scripts de paquetes, y los scaffolds oficiales (`create-next-app`, `create-expo-app`) y `expo install` pasan el flag `--allow-scripts`, que npm 11 rechaza en instalaciones de proyecto. **Solución:** scaffoldear con `--no-install` y correr `npm install` manualmente después. `expo install` igualmente escribe las versiones alineadas al SDK en `package.json` antes de fallar el paso de npm, así que un `npm install` posterior completa la instalación.
- **PowerShell 5.1 no soporta `&&`**: encadenar comandos con `;` o con `if ($?) { … }`.
- **Vitest 5 exige `@types/node ^22 || >=24`**: se subió la dependencia a `^24` (la versión real de Node es v24).
- Ruido de peer-dependencies de ESLint 10 (ecosistema recién estrenado): warnings del ecosistema, no bloquean lint ni build.

### 5.2 Next.js 16.5: `proxy.ts` y Cache Components con `Suspense` / `io()`

- **`middleware` se renombró a `proxy`** en Next.js 16 (archivo `proxy.ts`, export `proxy`): el archivo `web/src/proxy.ts` refresca la sesión de Supabase con el patrón de cookies `getAll`/`setAll` de `@supabase/ssr`, protege `/solicitudes` (redirige a `/login` sin sesión) y dirige `/` según el estado de sesión. El matcher excluye estáticos, imágenes y favicon.
- **Cache Components** (`cacheComponents: true` en `next.config.ts`): el prerender estático pasa a ser el comportamiento por defecto. Como la sesión viaja en **cookies** (dato request-time por definición), leer `cookies()` o `searchParams` fuera de un límite de `<Suspense>` produce el error `blocking-prerender-runtime` en build. **Solución aplicada en las tres páginas:** el shell estático de cada página (título, layout) queda en el prerender, y todo lo que depende de la sesión vive en un componente server async separado, envuelto en `<Suspense>` y precedido de `await io()` (import de `next/cache`), que marca el límite del prerender: el panel (componente cliente) se streamea en request time. En login, el único dato runtime es `searchParams` (el aviso `?sinRol=1`) y también quedó dentro del límite. `partialPrefetching` complementa prefetcheando el shell antes de conocer la sesión.

### 5.3 Orden del seed frente al trigger de Supabase

- **Problema:** el trigger `on_auth_user_created` (función `security definer`) inserta el perfil automáticamente cuando se crea un usuario en el panel de Auth, con rol fijo `residente`. Consecuencias: el administrador "nacía" como residente, y un seed con `INSERT` directo chocaría con la FK o duplicaría perfiles.
- **Solución:** `seed.sql` linkea por email — `INSERT INTO perfiles SELECT u.id, … FROM auth.users u WHERE u.email = …` con `ON CONFLICT (id) DO UPDATE`: crea el perfil si falta y **corrige** el rol del administrador si el trigger ya lo insertó. Es idempotente (re-ejecutable) y las solicitudes demo solo se insertan si la tabla está vacía. El orden correcto quedó documentado en la guía: `001_schema.sql` → `002_rls.sql` → crear usuarios en el panel → `seed.sql`.

---

## 6. Evolución y escalamiento

Propuestas de arquitectura para los puntos complementarios de la prueba — **no construidas** en este MVP.

### 6.1 Carga de evidencias fotográficas — Supabase Storage + URLs firmadas

- Bucket **privado** `evidencias-solicitudes` con carpetas por solicitud (`solicitudes/{id}/…`); los objetos nunca son públicos.
- RLS sobre `storage.objects` en la misma línea que el resto del módulo: el residente puede hacer `INSERT` solo en la carpeta de sus solicitudes; el administrador puede leer.
- Columna `evidencia` (ruta del objeto) en `solicitudes`, expuesta en el DTO.
- Flujo: el móvil sube la foto con `expo-image-picker` + `supabase.storage.from(…).upload()`; para verla, la API genera una **URL firmada de TTL corto** (p. ej. 5 minutos) con `createSignedUrl` y la devuelve — la imagen se sirve sin exponer el bucket. Coherente con la filosofía del módulo: permisos centralizados en la capa de datos, nunca en la interfaz.

### 6.2 Notificaciones push en tiempo real — Expo Push + Supabase Realtime

- Columna `expo_push_token` en `perfiles`; la app móvil la registra al iniciar sesión (`expo-notifications` → `getExpoPushTokenAsync`).
- **Server-side:** un Database Webhook sobre `UPDATE` de `solicitudes` dispara una Edge Function que envía la notificación al token del residente (`POST https://exp.host/-/api/v2/push/send`) cuando el administrador cambia el estado — el residente sabe que su solicitud pasó a `En proceso` o `Finalizada` sin abrir la app.
- La Edge Function usa la clave de servicio **solo server-side** para el envío — mismo principio de este módulo: el cliente nunca maneja claves privilegiadas.
- **Panel web en vivo:** suscribir el panel a Supabase Realtime (`postgres_changes` sobre `solicitudes`) para refrescar la tabla al instante, reemplazando el polling discreto actual (20 s).

### 6.3 Despliegue productivo — Vercel

- Importar el repo en Vercel con la carpeta `web/` (framework Next.js autodetectado); las variables de entorno — incluida `SUPABASE_SERVICE_ROLE_KEY`, solo en runtime de servidor — se configuran en el panel de Vercel, nunca en el repo.
- Las cookies de sesión de `@supabase/ssr` ya funcionan en producción; con dominio propio y HTTPS el refresh de sesión del `proxy.ts` queda completo.
- Base de datos: Supabase ya es el PostgreSQL gestionado — las migraciones se replican al proyecto de producción con el mismo SQL.
- Móvil: para equipos internos basta Expo Go; para distribución formal, EAS Build genera los binarios firmados (stores u OTA).

### 6.4 Monitoreo y observabilidad

- **Supabase:** logs de API y base de datos, `pg_stat_statements` para detectar queries lentas, alertas de uso de cuota.
- **Vercel:** Analytics + logs de runtime por despliegue.
- **Errores:** Sentry en el panel web con sourcemaps para triage rápido.
- **Sintético:** endpoint `/api/health` liviano para chequeos de disponibilidad.
- **Métricas de negocio:** sobre las columnas `fecha_creacion`/`fecha_actualizacion` se pueden calcular SLA operativos, p. ej. solicitudes en `Pendiente` hace más de N días, o tiempo promedio `Pendiente → Finalizada`.

---

## 7. Uso de herramientas de IA

Durante el desarrollo se utilizaron asistentes de IA como **apoyo puntual** en dos frentes acotados:

- la generación de la **batería de pruebas unitarias con Vitest** (los casos de la máquina de estados y del service con el repository mockeado), y
- la **estructuración de esta documentación técnica** (`README.md`).

Las decisiones de arquitectura, las reglas de negocio y el resto del código fueron diseñados y escritos por el autor. Todo el material asistido se revisó, ajustó y validó manualmente: los 21 tests pasan, el typecheck y el lint no reportan errores, y el flujo completo se verificó funcionalmente en web y móvil.

---

## 8. Resumen

| Área | Decisión clave |
|---|---|
| Arquitectura | Route handler delgado → service (negocio) → repository inyectado → Supabase con la sesión del usuario (nunca la clave de servicio). |
| Reglas | Defensa en profundidad: backend (service + máquina de estados) **y** base de datos (RLS + CHECK). Tabla por regla en la [sección 3](#3-decisiones-de-diseño-patrones-y-solid). |
| Estados | `Pendiente → En proceso → Finalizada`; `Finalizada` terminal e inmutable; salto `Pendiente → Finalizada` rechazado; update condicional contra concurrencia. |
| Plataformas | Panel admin en Next.js 16.5 con cookies `@supabase/ssr` · app residente en Expo 58 con Bearer JWT hacia la misma API. |
| Calidad | 21 tests Vitest sin BD (mock del repository), Zod en el borde, códigos HTTP semánticos, typecheck y lint limpios. |
| Pendiente | Evidencias fotográficas, push, despliegue y monitoreo — propuestas de arquitectura en la [sección 6](#6-evolución-y-escalamiento), fuera del alcance del MVP. |

MVP funcional completo: residente móvil que crea y consulta, administrador web que gestiona con la máquina de estados estricta, y una base de datos que defiende las reglas por sí sola.

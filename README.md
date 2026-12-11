# CareMe — Módulo de Gestión de Solicitudes de Mantenimiento

Prototipo funcional para la prueba técnica de **CareMe** (Full Stack Engineer):
el residente registra y consulta solicitudes de mantenimiento desde una app móvil;
el administrador las gestiona desde una plataforma web; el backend valida todas
las reglas de negocio y PostgreSQL/Supabase persiste con Row Level Security.

## Estructura

| Carpeta | Contenido |
|---|---|
| `web/` | Panel administrativo + API REST (Next.js App Router + TypeScript) |
| `mobile/` | App del residente (React Native + Expo + TypeScript) |
| `supabase/` | Migraciones SQL (schema + RLS) y seed de datos de prueba |

> README en construcción — se completa en la Fase 5: instalación, configuración,
> pruebas, justificación de arquitectura/patrones/SOLID, puntos de sustentación
> (Supabase Storage, Expo Push, Vercel, monitoreo) y declaración de uso de IA.

# Agenda de reuniones Billease

Agenda de reuniones hecha con Next.js y preparada para desplegarse en Vercel. Los administradores pueden agendar sesiones de 30 minutos entre las 2:00 p. m. y las 5:00 p. m., durante los próximos siete días. Cada cita queda asociada al administrador que la creó y únicamente esa cuenta puede cancelarla.

## Probar localmente

1. Instala Node.js 22.5 o posterior y ejecuta `npm install`.
2. `.env.local` ya contiene las credenciales locales de `emilio`. Es la única cuenta administradora permitida. El archivo está excluido de Git; no lo publiques ni lo agregues al repositorio.
3. Ejecuta `npm run dev` y abre <http://localhost:3000>.
4. Inicia sesión como `emilio` para agendar y cancelar citas. Cada reunión solo puede cancelarla la misma cuenta administradora que la agendó. En desarrollo, las reservas se guardan en `.data/meetings.sqlite`, una base local que se crea automáticamente y se excluye de Git.

Si prefieres probar la integración real con Neon localmente, copia `.env.example` a `.env.local`, configura `DATABASE_URL` y aplica `database/schema.sql`. Al definir `DATABASE_URL`, se usa Neon en vez de la base local.

## Desplegar en Vercel

1. Crea una base de datos en Neon y ejecuta `database/schema.sql` sobre ella. El esquema añade la columna `created_by` de forma compatible con tablas de citas existentes; las reservas anteriores sin propietario no se pueden cancelar hasta que se les asigne uno.
2. Importa el proyecto en Vercel.
3. En **Project Settings → Environment Variables**, configura `DATABASE_URL`, `AUTH_PASSWORD` y `SESSION_SECRET`. Elimina `AUTH_USERNAMES` si aún existe; la única cuenta admitida ahora es `emilio`.
   - Usa una contraseña privada y una `SESSION_SECRET` aleatoria de al menos 32 caracteres.
4. Despliega de nuevo. En producción, si falta `DATABASE_URL`, el servicio de agenda falla explícitamente; nunca cambia silenciosamente a almacenamiento local.

El panel superior muestra la fecha, la hora y el tiempo restante hasta la próxima reunión. El aviso del equipo se programa 10 minutos antes. Las notificaciones del sistema son opcionales y requieren autorización del navegador y que la agenda siga abierta.

## Verificaciones

- `npm test`: pruebas de validación.
- `npm run build`: compilación de producción.

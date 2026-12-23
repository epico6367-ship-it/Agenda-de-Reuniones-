# Agenda de reuniones

Agenda de reuniones hecha con Next.js y preparada para desplegarse en Vercel. Los administradores pueden agendar sesiones de 30 minutos entre las 2:00 p. m. y las 5:00 p. m., durante los próximos siete días. Cada cita queda asociada al administrador que la creó y únicamente esa cuenta puede cancelarla.

## Probar localmente

1. Instala Node.js 22.5 o posterior y ejecuta `npm install`.
2. `.env.local` contiene la cuenta local `user`, su contraseña de desarrollo y un código de invitación generado. El archivo está excluido de Git; no lo publiques ni lo agregues al repositorio. Usa el código que figura en `ADMIN_INVITE_CODE` de ese archivo para crear otras cuentas.
3. Ejecuta `npm run dev` y abre <http://localhost:3000>.
4. Inicia sesión como `user` para agendar y cancelar citas. Cada reunión solo puede cancelarla la misma cuenta administradora que la agendó. Las nuevas cuentas requieren un código de invitación y una contraseña de al menos 12 caracteres. En desarrollo, los datos se guardan en `.data/meetings.sqlite`, una base local que se crea automáticamente y se excluye de Git.

Si prefieres probar la integración real con Neon localmente, copia `.env.example` a `.env.local`, configura `DATABASE_URL` y aplica `database/schema.sql`. Al definir `DATABASE_URL`, se usa Neon en vez de la base local.

## Desplegar en Vercel

1. Crea una base de datos en Neon y ejecuta `database/schema.sql` sobre ella. El esquema añade la columna `created_by` de forma compatible con tablas de citas existentes y crea la tabla de administradores; las reservas anteriores sin propietario no se pueden cancelar hasta que se les asigne uno.
2. Importa el proyecto en Vercel.
3. En **Project Settings → Environment Variables**, configura `DATABASE_URL`, `AUTH_USERNAME`, `AUTH_PASSWORD`, `ADMIN_INVITE_CODE` y `SESSION_SECRET`.
   - Usa una contraseña inicial única de al menos 16 caracteres y genera valores aleatorios de al menos 32 caracteres para `ADMIN_INVITE_CODE` y `SESSION_SECRET`. No reutilices los valores locales de `.env.local`.
   - La cuenta inicial se crea de forma segura la primera vez que se inicia sesión; las contraseñas de todas las cuentas se almacenan con scrypt, nunca en texto plano.
4. Despliega de nuevo. En producción, si falta `DATABASE_URL`, el servicio de agenda falla explícitamente; nunca cambia silenciosamente a almacenamiento local.

El panel superior muestra la fecha, la hora y el tiempo restante hasta la próxima reunión. El aviso del equipo se programa 10 minutos antes. Las notificaciones del sistema son opcionales y requieren autorización del navegador y que la agenda siga abierta.

## Verificaciones

- `npm test`: pruebas de validación.
- `npm run build`: compilación de producción.

## Preparar el repositorio

Los archivos `.env*` (salvo `.env.example`), `.data/`, dependencias y artefactos de compilación están excluidos por `.gitignore`. Revisa siempre `git status` antes de publicar y no subas credenciales, bases de datos locales ni el código de invitación.

# MiConta (versión de pruebas v0.1)

App web de economía doméstica. Next.js 16 + Supabase. Esquema de base de datos ya existente en el proyecto Supabase `MiConta Pruebas`
(más las migraciones `budgets` y `classification_rules`).

## Arrancar en local
1. `npm install`
2. Copia `.env.example` a `.env.local` y pon la URL y la clave publicable de Supabase.
3. `npm run dev` → http://localhost:3000
4. `npm test` ejecuta las pruebas del importador de Excel.

## Variables de entorno (Vercel)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (también vale `NEXT_PUBLIC_SUPABASE_ANON_KEY`)

No se necesita ninguna clave secreta en esta versión.

## Pantallas por rol
- Superadmin / Admin: Panel, Movimientos, Nuevo, Importar, Presupuestos, Reglas (+ Usuarios solo superadmin, solo en PC).
- Contable: todo menos Panel y Usuarios.
- Grabador: solo Nuevo y Ajustes.

## Pendiente
- Enviar invitaciones por correo (hoy: la persona crea su cuenta con el mismo correo y entra con el rol asignado).
- Añadir en Supabase → Authentication → URL Configuration la URL de Vercel (para los enlaces de confirmación y recuperación).
- Activar la protección contra contraseñas filtradas en Supabase → Authentication.

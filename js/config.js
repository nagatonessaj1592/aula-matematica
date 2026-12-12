/* =====================================================================
   CONFIGURACIÓN · este es el ÚNICO archivo que debes editar para conectar la web
   con tu proyecto de Supabase (Supabase → Project Settings → API Keys).
   ===================================================================== */
window.AULA_CONFIG = {
  // Dirección de tu proyecto. Ejemplo: 'https://abcdefghijk.supabase.co'
  SUPABASE_URL: 'https://mhpzjlibcefnchiqsqtm.supabase.co',

  // Clave PÚBLICA ("anon" o "publishable"). Puede estar en la web sin problema.
  // NUNCA pegues aquí la clave "service_role" o "secret".
  SUPABASE_ANON_KEY: 'sb_publishable_V5_hRWiQTL4wF0DGTfW55g_TXsyA5Ba',

  // Los alumnos escriben solo su usuario (ej. alumno01). Por dentro se convierte en
  // alumno01@aula.example.com. Debe ser el MISMO dominio con el que creas las cuentas.
  DOMINIO_USUARIOS: 'aula.example.com',

  // Largo mínimo al cambiar la contraseña desde "Mi perfil".
  CLAVE_MINIMA: 8,
   // Secciones que aparecen en el formulario de registro.
  SECCIONES: ['1A', '1B', '2A', '2B', '3A', '3B', '4A', '4B', '5A', '5B']
};

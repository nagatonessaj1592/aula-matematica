/* =====================================================================
   CONFIGURACIÓN · este es el ÚNICO archivo que debes editar para conectar la web
   con tu proyecto de Supabase (Supabase → Project Settings → API Keys).
   ===================================================================== */
window.AULA_CONFIG = {
  // Dirección de tu proyecto. Ejemplo: 'https://abcdefghijk.supabase.co'
  SUPABASE_URL: 'PEGA_AQUI_LA_URL_DE_TU_PROYECTO',

  // Clave PÚBLICA ("anon" o "publishable"). Puede estar en la web sin problema.
  // NUNCA pegues aquí la clave "service_role" o "secret".
  SUPABASE_ANON_KEY: 'PEGA_AQUI_LA_CLAVE_PUBLICA',

  // Los alumnos escriben solo su usuario (ej. alumno01). Por dentro se convierte en
  // alumno01@aula.example.com. Debe ser el MISMO dominio con el que creas las cuentas.
  DOMINIO_USUARIOS: 'aula.example.com',

  // Largo mínimo al cambiar la contraseña desde "Mi perfil".
  CLAVE_MINIMA: 8,

  // Secciones que aparecen en el formulario de registro.
  SECCIONES: ['A', 'B', 'C', 'D', 'E']
};

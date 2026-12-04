/* ============================================================
   Madriguera · configuración de tu nube (Supabase)
   ------------------------------------------------------------
   1. En supabase.com abre tu proyecto.
   2. Ve a  Project Settings → API  (o "Connect" → "App Frameworks").
   3. Copia "Project URL" y la clave "anon public" y pégalas abajo,
      entre las comillas.

   La clave "anon public" está hecha para ir en páginas web: no es
   secreta. Lo que protege tus datos son los permisos del archivo
   supabase.sql (cada quien solo ve lo suyo).
   NUNCA pegues aquí la clave "service_role".
   ============================================================ */
window.MADRIGUERA_CONFIG = {
  supabaseUrl: 'https://fqxjrotcjdxrbgvhetem.supabase.co',      // ej. https://abcdefghijkl.supabase.co
  supabaseAnonKey: 'sb_publishable_MqEKKFMoiq1Sjnf1okMgDQ_cAsCHcyp'      // empieza con eyJ... o sb_publishable_...
};

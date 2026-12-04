# Madriguera independiente — guía paso a paso

Con esto Madriguera vive en **tu propio enlace** y no necesitas Claude para usarla.
Tus datos y archivos se guardan en **tu** proyecto de Supabase (gratis) y se
sincronizan entre el celular y la compu.

Tiempo aproximado: 20–30 minutos, una sola vez.

---

## Qué hay en esta carpeta

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La app (se genera con `python crear_independiente.py`) |
| `config.js` | **Aquí pegas tus 2 datos de Supabase** (paso 3) |
| `madriguera-nube.js` | Conecta la app con Supabase: cuenta, guardado y archivos |
| `supabase.sql` | Crea las tablas y los permisos (paso 2) |
| `sw.js`, `manifest.webmanifest`, `icon-*.png` | Para instalarla como app en el celular |

---

## 1. Crea tu proyecto en Supabase

1. Entra a **supabase.com** → *Start your project* → crea tu cuenta (puedes usar GitHub o tu correo).
2. *New project*:
   - **Name:** `madriguera`
   - **Database password:** inventa una y guárdala (no la vas a necesitar en la app).
   - **Region:** la más cercana a ti (por ejemplo *East US*).
3. Espera 1–2 minutos a que termine de crearse.

## 2. Crea las tablas y los permisos

1. En el menú izquierdo: **SQL Editor** → *New query*.
2. Abre `supabase.sql`, copia **todo** su contenido y pégalo.
3. Presiona **Run**. Debe decir *Success. No rows returned*.

Esto crea:
- una tabla privada donde cada quien solo ve **sus** datos;
- una carpeta privada `materiales` para tus archivos (hasta 20 MB cada uno);
- los cambios en vivo para que el celular y la compu se actualicen solos.

## 3. Conecta la app con tu proyecto

1. En Supabase: **Project Settings** (engranaje) → **API** (o el botón **Connect** arriba).
2. Copia:
   - **Project URL** (algo como `https://abcd1234.supabase.co`)
   - la clave **anon / public** (o *publishable*). **No** uses la `service_role`.
3. Abre `config.js` con el Bloc de notas y pégalos entre las comillas:

```js
window.MADRIGUERA_CONFIG = {
  supabaseUrl: 'https://abcd1234.supabase.co',
  supabaseAnonKey: 'eyJhbGciOi...'
};
```

> La clave *anon* está hecha para ir en páginas web; lo que protege tus datos
> son los permisos del paso 2.

## 4. Publica la app con tu propio enlace (GitHub Pages, gratis)

1. Crea una cuenta en **github.com** (si no tienes).
2. Arriba a la derecha **+** → *New repository* → nombre `madriguera` → **Public** → *Create repository*.
3. En el repositorio nuevo: *uploading an existing file* → arrastra **todos los archivos de esta carpeta**
   (`index.html`, `config.js`, `madriguera-nube.js`, `sw.js`, `manifest.webmanifest` y los `.png`) → *Commit changes*.
4. **Settings** → **Pages** → *Branch:* `main` y carpeta `/ (root)` → *Save*.
5. En 1–2 minutos aparece tu enlace: `https://TU-USUARIO.github.io/madriguera/`

*Alternativa aún más rápida:* entra a **app.netlify.com/drop** y arrastra la carpeta completa.

## 5. Dile a Supabase cuál es tu enlace

En Supabase → **Authentication** → **URL Configuration**:
- **Site URL:** tu enlace (por ejemplo `https://TU-USUARIO.github.io/madriguera/`)
- En **Redirect URLs** agrega el mismo enlace.

Así funcionan los correos de "confirma tu cuenta" y "olvidé mi contraseña".

*Opcional:* en **Authentication → Sign In / Providers → Email** puedes apagar
**Confirm email** para entrar directo sin confirmar el correo.

## 6. Crea tu cuenta y pasa tus datos

1. Abre tu enlace → **Crear cuenta** con tu correo y una contraseña → confirma el correo si te lo pide → **Entrar**.
2. En la versión de Claude: **Inicio → Ajustes → Respaldo → Descargar respaldo** (o *Copiar respaldo*).
3. En tu versión nueva: **Inicio → Ajustes → Respaldo → Importar respaldo** → elige el archivo `.json`
   (o pega el texto) → **Importar**.
4. Los archivos que subiste dentro de Claude no se pasan solos: ábrelos desde Materiales, descárgalos y súbelos otra vez.
   Aquí **sí** puedes subir Word, PowerPoint y Excel.

## 7. Instálala en tu celular

- **Android (Chrome):** abre tu enlace → menú ⋮ → **Instalar app** (o *Agregar a pantalla principal*).
- **iPhone (Safari):** abre tu enlace → botón Compartir → **Agregar a inicio**.

Queda con el ícono de Canela y se abre a pantalla completa, como una app normal.
En el celular entra con **el mismo correo** y verás todo lo de la compu.

## 8. Notificaciones

Toca la campana → **Activar notificaciones**.
- Funcionan con la app abierta o en segundo plano (instalada en la pantalla de inicio).
- Con la app **totalmente cerrada** el celular no despierta a una página web por sí solo; para eso
  sigue estando el botón *Pasar todo a mi calendario* dentro de la campana.

---

## Bueno saber

- **Proyecto en pausa:** en el plan gratis, Supabase pausa el proyecto si pasa **7 días sin uso**.
  Si un día la app no carga tus datos, entra a supabase.com y toca **Restore project**. Usándola
  seguido no pasa.
- **Límites gratis:** 500 MB de datos y 1 GB de archivos. Para apuntes y PDFs alcanza de sobra.
- **Sin cuenta:** el botón *Usar sin cuenta* guarda todo solo en ese dispositivo. Luego puedes ir a
  *Ajustes → Entrar o crear cuenta* y tus datos se suben a la nube.
- **Cerrar sesión** (Ajustes) borra la copia local de ese dispositivo; tus datos siguen en tu cuenta.
- **Actualizar la app:** cuando cambiemos algo en Madriguera, se vuelve a generar `index.html` con
  `python crear_independiente.py` y solo subes ese archivo a GitHub (*Add file → Upload files*).
  **No** vuelvas a subir `config.js` si ya tiene tus datos… o súbelo con ellos puestos.

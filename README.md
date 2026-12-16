# Recomnd — Bitácora Cultural de Recomendaciones por Mood

Aplicación web interactiva desarrollada en **React + Vite (JavaScript)**, conectada a **Firebase (Authentication + Cloud Firestore)** e integrada con APIs culturales externas (**OMDb** y **Open Library**) para la materia **Desarrollo Frontend II** (UADE).

## Parte 1: ¿Qué es Recomnd, qué hace y cómo surgió?

### Cómo surgió el proyecto

**Recomnd** nació como el Trabajo Práctico II de **Belén Bourg** y **Julieta Trejo** para la materia *Desarrollo Frontend II* (docente: Joaquín Cerviño). La idea surgió a partir de una necesidad cotidiana y real: cuando amigos, familiares, compañeros de cursada o redes sociales nos recomiendan una película, una serie o un libro, muchas veces olvidamos a los pocos días el título o quién nos lo sugirió.

A lo largo de **seis versiones iterativas** (desde un primer MVP funcional en *v1.0*, pasando por la consolidación de su identidad editorial y modo oscuro en *v5.0*, hasta la versión final *v6.0* con pantalla de bienvenida, pestañas de estado, formulario modal, autenticación anónima e integración con APIs externas), construimos una bitácora cultural dinámica, ágil y *serverless* con identidad visual propia, pensada tanto para computadora como para dispositivos móviles.

### Qué hace la aplicación

Recomnd funciona como un *tracker* personal para centralizar recomendaciones culturales y encontrar rápidamente qué ver o leer según el momento:

- **Pantalla de bienvenida interactiva por mood:** portada inicial (*"¿Cómo te sentís hoy?"*) que presenta los **8 estados de ánimo** disponibles con un contador dinámico de recomendaciones guardadas en cada uno. Permite entrar directamente con un mood filtrado, acceder a la bitácora completa o abrir el formulario para cargar una recomendación nueva, con posibilidad de volver al inicio en cualquier momento desde el encabezado.

- **Registro completo en modal con autocompletado por API:** botón **`+ Nueva recomendación`** en el encabezado que abre una ventana modal (cerrable con `✕`, tecla `Esc` o clic externo) con validaciones, estado de envío y notificaciones visuales en pantalla. Permite guardar **Título**, **Categoría** (*Película*, *Serie* o *Libro*), **Mood / Ocasión** (8 estados de ánimo: *Para reflexionar*, *Para maratonear*, *Para reírse*, *Para inspirarse*, *Para Desconectar*, *Para asustarse*, *Para emocionarse* y *Para enamorarse*), **Quién lo recomendó** y **Motivo / Por qué vale la pena**.
  - **Enriquecimiento automático y traducción con APIs externas:** mientras se escribe el título (desde 3 caracteres, con *debounce* de 350 ms), la aplicación consulta **OMDb** (para películas y series, admitiendo búsquedas en español o inglés) u **Open Library** (para libros, sin requerir API key), ofrece hasta 5 sugerencias en vivo y adjunta automáticamente **póster**, **año**, **género/autor**, **director** y **sinopsis** traducidos al español (conservando el título original entre paréntesis cuando difiere).

- **Navegación por pestañas, búsqueda y filtrado en tiempo real:**
  - **Pestañas por estado:** barra superior con **Todas**, **⏳ Pendientes** y **✅ Vistas / Leídos** (con contadores actualizados dinámicamente según los filtros activos).
  - **Barra de búsqueda instantánea:** filtra dinámicamente por título de la obra o por el nombre de la persona que hizo la recomendación.
  - **Selector horizontal de estados de ánimo:** barra de filtros rápidos (*"¿Cómo te sentís?"* fijo a la izquierda y píldoras con scroll horizontal independiente) con normalización de texto para explorar recomendaciones según el mood.
  - **Ordenamiento dinámico:** selector para ordenar la lista por **Recientes** o **Alfabéticamente (A - Z)** respetando el orden alfabético en español.

- **Gestión CRUD completa y autenticación anónima sincronizada con Firebase:**
  - **Acceso anónimo por usuario:** autenticación automática mediante **Firebase Authentication (Anonymous)** para identificar cada navegador sin pantalla de registro y aislar la lista propia de cada visitante.
  - **Consulta y persistencia en la nube:** lectura y creación de recomendaciones conectadas a **Cloud Firestore** con indicadores de carga y mensajes integrados de éxito o error, manteniendo toda la colección intacta al recargar la página.
  - **Modificación de estado (*Pendiente* / *Finalizado*):** botón interactivo en cada tarjeta que alterna el estado directamente en Cloud Firestore (`updateDoc`), mostrando **Vista** en películas/series y **Leído** en libros cuando la recomendación está finalizada.
  - **Eliminación:** borrado permanente de tarjetas con confirmación previa sincronizado con la base de datos.

- **Diseño adaptativo y modo oscuro:**
  - **Interfaz *responsive*:** gracias al formulario modal, el listado aprovecha todo el ancho de pantalla en una grilla editorial de **dos columnas** en escritorio y **columna única** en dispositivos móviles.
  - **Modo claro / Modo oscuro:** alternancia visual entre el tema editorial crema cálido (`#F7F2EA`) y un tema nocturno en tonos ciruela profundo (`#140F1D`) y lavanda —aplicado a la portada, la bitácora, las pestañas y el modal—, persistido mediante `localStorage`.

---

## Parte 2: Arquitectura técnica, funcionamiento con Firebase y configuración

### Arquitectura general y separación de código y datos

Recomnd está construida bajo una arquitectura *serverless* en **React + Vite** escrita íntegramente en **JavaScript (`.js` y `.jsx`)**. El proyecto separa la interfaz visual de la configuración de Firebase, el servicio de base de datos y las integraciones con APIs externas:

- **`src/App.jsx`**: componente principal que coordina las dos vistas (pantalla de bienvenida y bitácora principal), el formulario en modal, las pestañas de estado (`Todas`, `Pendientes`, `Vistas / Leídos`), los filtros combinados con `useMemo`, el autocompletado con *debounce*, los mensajes de feedback, el cambio de estado y la alternancia de tema claro/oscuro.
- **`src/index.css`**: hoja de estilos globales que define la tipografía editorial (`Fraunces` y `Plus Jakarta Sans`), la grilla adaptativa de 2 columnas, los estilos de la portada, las pestañas, las animaciones del modal, las barras de desplazamiento personalizadas y las reglas del modo oscuro (`.dark-theme`).
- **`src/firebase/config.js`**: inicializa la aplicación de Firebase (`initializeApp`), exporta la instancia de **Cloud Firestore** (`getFirestore`) y gestiona la sesión anónima (`ensureAnonymousUser` con `getAuth` y `signInAnonymously`) utilizando las variables de entorno de Vite.
- **`src/services/recommendationsService.js`**: centraliza las operaciones CRUD filtradas por `uid` contra la colección `recommendations` en Cloud Firestore (`query`, `where`, `getDocs`, `addDoc`, `updateDoc`, `deleteDoc`, `serverTimestamp`) mediante `fetchUserRecommendations`, `createRecommendation`, `toggleRecommendationStatus` y `removeRecommendation`, ordenando los resultados por `createdAt` descendente.
- **`src/services/mediaApi.js`**: encapsula las consultas a **OMDb** (películas y series), **Open Library** (libros y portadas) y la traducción automática de consultas, títulos, géneros y sinopsis mediante `searchMediaInApi` y `fetchMediaDetailsByImdbId`.
- **`public/logo-recomnd.png`**: isotipo gráfico de la aplicación utilizado en la pantalla de bienvenida y el encabezado principal.

### Variables de entorno (`.env` y `.env.example`)

La conexión con Firebase y la API de OMDb se gestiona mediante variables de entorno con el prefijo `VITE_`, que Vite inyecta en tiempo de compilación a través de `import.meta.env`. Para mantener limpio el repositorio, `.env`, `node_modules` y `dist` están excluidos en `.gitignore`, mientras que `.env.example` documenta las claves necesarias sin valores reales:

```env
VITE_FIREBASE_API_KEY=valor_de_apiKey
VITE_FIREBASE_AUTH_DOMAIN=valor_de_authDomain
VITE_FIREBASE_PROJECT_ID=valor_de_projectId
VITE_FIREBASE_APP_ID=valor_de_appId
VITE_OMDB_API_KEY=valor_de_omdbApiKey
```

En entorno local estas variables se leen desde `.env` en la raíz del proyecto; en el despliegue productivo de **Vercel**, se cargan en *Settings → Environment Variables* para el entorno *Production* (utilizando tipo **Config** para variables públicas `VITE_`).

### Modelo de datos en Cloud Firestore

La base de datos en **Cloud Firestore** organiza la información en una colección principal llamada **`recommendations`**, donde cada documento representa una recomendación asociada a un usuario anónimo con la siguiente estructura:

- **`uid`** *(string)*: identificador único asignado por Firebase Authentication Anonymous para aislar las recomendaciones de cada usuario.
- **`title`** *(string)*: título de la película, serie o libro recomendado.
- **`category`** *(string)*: formato de la obra (`"Película"`, `"Serie"` o `"Libro"`).
- **`mood`** *(string)*: estado de ánimo u ocasión asociada (`"Para reflexionar"`, `"Para maratonear"`, `"Para reírse"`, `"Para inspirarse"`, `"Para Desconectar"`, `"Para asustarse"`, `"Para emocionarse"` o `"Para enamorarse"`).
- **`recommendedBy`** *(string)*: persona, red social o fuente que recomendó el título.
- **`reason`** *(string)*: reseña breve o motivo opcional por el cual vale la pena ver o leer la obra.
- **`status`** *(string)*: estado de seguimiento de la recomendación (`"Pendiente"` o `"Finalizado"`).
- **`mediaData`** *(object | null)*: metadatos opcionales obtenidos desde OMDb u Open Library (`imdbID`, `title`, `originalTitle`, `year`, `genre`, `director`, `plot`, `poster` y, en el caso de libros, `isBook`).
- **`createdAt`** *(timestamp)*: marca de tiempo generada por el servidor (`serverTimestamp()`) utilizada para ordenar cronológicamente las recomendaciones.

### Reglas de seguridad (`firestore.rules`)

La base de datos cuenta con reglas definidas en `firestore.rules` y publicadas en Firebase Console para garantizar que solo usuarios autenticados de forma anónima puedan leer, crear, modificar y eliminar sus propios documentos dentro de la colección `recommendations`, bloqueando el acceso al resto de la base:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /recommendations/{docId} {
      allow read, create, update, delete: if request.auth != null
        && (
          (request.resource != null && request.resource.data.uid == request.auth.uid)
          || (resource != null && resource.data.uid == request.auth.uid)
        );
    }
  }
}
```

### Instalación y ejecución local

1. Clonar el repositorio y entrar a la carpeta del proyecto.
2. Instalar las dependencias con `npm install`.
3. En **Firebase Console**, habilitar **Authentication → Sign-in method → Anonymous / Anónimo** y crear una base de **Cloud Firestore**.
4. Crear un archivo `.env` en la raíz (junto a `package.json`) tomando como base `.env.example` y completarlo con las credenciales del proyecto de Firebase y la API key de OMDb.
5. Publicar el contenido de `firestore.rules` en **Firebase Console → Firestore Database → Reglas**.
6. Iniciar el servidor de desarrollo con `npm run dev` y abrir la URL local indicada por Vite.

### Comandos del proyecto

Con Node.js (v18+) instalado, el proyecto utiliza los siguientes scripts definidos en `package.json`:

| Comando | Función |
| :--- | :--- |
| `npm install` | Instala las dependencias del proyecto (`react`, `react-dom`, `vite`, `firebase`). |
| `npm run dev` | Levanta el servidor local de desarrollo con Vite (`http://localhost:5173`). |
| `npm run build` | Genera la compilación optimizada de producción en el directorio `dist/` (utilizada por Vercel). |
| `npm run preview` | Previsualiza localmente la build de producción generada en `dist/`. |

---

**Creadoras de Recomnd:** Belén Bourg y Julieta Trejo · **Docente:** Joaquín Cerviño · **Materia:** Desarrollo Frontend II (UADE).
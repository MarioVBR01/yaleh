# CLAUDE.md — YALEH

YALEH es un entorno de estudio para estudiantes del TECBA con problemas de concentración (proyecto de grado de Mario Víctor Brañez Rodriguez). Tiene dos aplicaciones sobre una misma base de código:

- **Web** (Firebase Hosting): landing → "Iniciar sesión" → "Registrarse con Google" (el registro es el primer ingreso) → **"Mis sesiones"** → carga de materiales (se extrae el texto) y preparación de la sesión, que termina con la descarga de un **archivo de sesión `.yaleh`**. Sin IA (revisión 1.6).
- **Escritorio** (Electron): bloquea el sistema operativo durante la sesión (kiosko), con o sin internet. No inicia sesión con Google: abre el `.yaleh` o empieza una sesión local. Dentro del kiosko: espacio de trabajo con IA (Gemini con conexión; modelo local sin conexión, revisión 1.8), pestañas internas, historial, estadísticas y configuración. La Ofimática se eliminó (ORION #12).

Las dos aplicaciones funcionan por separado y se unen solo con el archivo `.yaleh` (como Safe Exam Browser; brief, revisión 1.5). El diseño anterior (enlaces `yaleh://`) queda en el tag de git `demo-antes-archivo`.

**Fuente de verdad:** [docs/BRIEF_YALEH.md](docs/BRIEF_YALEH.md). Si el código contradice el brief, gana el brief. El análisis del MVP de partida ("Safe Research Browser") está en [docs/INFORME_ANALISIS_SRB.md](docs/INFORME_ANALISIS_SRB.md).

## Estado

Rama de trabajo: `v1-yaleh` (el MVP original está en `main`). Remoto: GitHub `MarioVBR01/yaleh`.

| Fase | Estado |
| --- | --- |
| 1. Preparación (renombre, limpieza, temporizador, tsc, Vitest) | Hecha |
| 2. Seguridad del kiosko en el proceso principal | Hecha |
| 3. Modos, plataforma y SQLite básico | Hecha |
| 4. Firebase (Auth, Firestore, App Check, paso web → escritorio) | Hecha |
| 5. Vista principal estilo NotebookLM y sidebar | Hecha |
| 6. Archivos (extracción de texto) | Hecha |
| 7. IA (Gemini + búsqueda en Wikipedia) | Hecha |
| 8. Pestañas con WebContentsView, herramientas y YouTube | Hecha |
| 9. Editores de ofimática con exportación | Hecha (eliminados después en ORION #12; queda la exportación a .pptx) |
| 10. Historial y estadísticas (SQLite; la sincronización pasa a v2) | Hecha |
| 10b. IA sin conexión (Qwen3.5-4B con node-llama-cpp, FTS5; revisión 1.8) | Hecha |
| 11. Pruebas y empaquetado | Instalador publicado (v1.0.1 en GitHub Releases, descarga desde la landing); falta probarlo en otra computadora |

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor Vite en `http://localhost:5173` (solo la interfaz, en el navegador) |
| `npm run electron:dev` | Compila `electron/`, levanta Vite y abre Electron contra el servidor de desarrollo (`--dev-server`) |
| `npm run electron:preview` | Compila todo y abre Electron con la versión compilada (`dist/`), sin empaquetar. Para probar un `.yaleh` sin instalar: `npm run electron:preview -- "C:\ruta\archivo.yaleh"` (npm agrega la ruta a `electron .`; un `.yaleh` válido empieza la sesión y bloquea de inmediato) |
| `npm run build` | Compila la interfaz (`dist/`) y el proceso principal (`dist-electron/`) |
| `npm run build:electron` | Solo el proceso principal y el preload, con esbuild |
| `npm run typecheck` | `tsc --noEmit` (interfaz, `shared/` y `electron/`) |
| `npm test` | Pruebas con Vitest (una ejecución), **con el Node de Electron** (`scripts/test.mjs`): el SQLite de Node 22 no tiene FTS5 |
| `npm run test:watch` | Vitest en modo observación (también con el Node de Electron) |
| `npm run bench:local-ai` | Mide el asistente sin conexión con el modelo real (chat, resumen, tarjetas) y escribe `docs/mediciones/ia-local-{gpu,cpu}.md` (`BENCH_GPU=off` o `auto`). Necesita el modelo descargado en `%APPDATA%\yaleh\models` |
| `npm run smoke:electron` | Compila y abre la app sin ventana visible, con una carpeta de datos temporal: comprueba que la interfaz carga con la CSP, que el preload expone `electronAPI`, que la IPC responde, que SQLite se crea con sus migraciones y que los botones de la esquina de la bienvenida reciben los clics de verdad. No activa el kiosko ni toca la base real |
| `firebase deploy --only hosting --project yaleh-fbe1c` | Publica `dist/` en `https://yaleh-fbe1c.web.app` (ejecutar `npm run build` antes). Incluye `youtube.html`, el reproductor que usan las pestañas del escritorio |
| `firebase deploy --only firestore:rules --project yaleh-fbe1c` | Publica `firestore.rules` |
| `npm run dist` | Compila todo y genera el instalador NSIS para Windows x64 en `release/YALEH-Setup-<versión>.exe` (electron-builder, configuración en `electron-builder.yml`). Por usuario, sin administrador, accesos directos y asociación de `.yaleh` |
| `npm run deploy:web` | Compila y publica la web (landing + preparación de sesiones) en Firebase Hosting |
| `npm run release:github` | Publica `release/YALEH-Setup-<versión>.exe` en GitHub Releases (`MarioVBR01/yaleh`, release `v<versión>`; si ya existe, reemplaza el archivo). Necesita `gh` con sesión. Va después de `npm run dist` |
| `npm run icon` | Regenera `build/icon.ico` a partir de `docs/diseno/logo/logo-yaleh.svg` (con Electron; 16 a 256 px) |
| `npm run db:inspect` | Muestra las últimas sesiones y eventos de la base local (solo lectura; funciona con la app abierta). Opciones: `-- --sessions 20 --events 50 --db <ruta>` |

Al cerrar cada fase deben pasar `typecheck`, `build` y `test` (y conviene `smoke:electron`).

**Node del sistema:** `npm test`, `db:inspect` y `bench:local-ai` usan el Node de Electron 42 (Node 24.19), así que no dependen del Node instalado (hoy 22.12, cuyo SQLite no trae FTS5). Ejecutar `npx vitest` directamente con Node 22 hace fallar las pruebas de FTS5.

**Problema conocido:** si `ELECTRON_RUN_AS_NODE` está definida en el entorno (la heredan, por ejemplo, los procesos lanzados por extensiones de VS Code), Electron arranca como Node y falla con `Cannot read properties of undefined (reading 'isPackaged')`. `smoke:electron` la quita automáticamente; para los demás comandos, ejecútalos desde una terminal normal.

## Estructura

```
electron/                   Proceso principal (TypeScript → esbuild → dist-electron/*.cjs)
  main.ts                   Ventana, IPC, apertura de .yaleh, guardias de red y navegación, arranque
  splash.ts                 Pantalla de bienvenida al abrir la app (logo, versión, barra de carga)
  preload.ts                contextBridge → window.electronAPI (un único archivo CommonJS por sandbox)
  connectivity.ts           Detección del modo online/offline (net.isOnline + petición HTTPS a la web de YALEH)
  session/controller.ts     Controlador de sesión: idle → active → finished (+ resumable). Única autoridad del tiempo
  session/store.ts          Interfaz SessionStore + implementaciones JSON (solo para importar la fase 2) y en memoria
  db/database.ts            Apertura de yaleh.db (WAL), settings y perfil local
  db/migrations.ts          Migraciones versionadas (schema_migrations)
  db/sqlite-session-store.ts  SessionStore sobre SQLite (el que se usa)
  db/import-json.ts         Importación única de session.json / events.json de la fase 2
  kiosk/window.ts           Bloqueo y liberación de la ventana, recuperación del foco
  kiosk/shortcuts.ts        Atajos bloqueados y salida de desarrollo
  ipc/validate.ts           Origen del remitente, duración, ids, fuentes y notas
  navigation-policy.ts      Qué páginas y marcos pueden cargarse
  session-file-service.ts   Abrir un .yaleh: validar, uso único, guardar fuentes en SQLite, empezar la sesión
  db/workspace-repository.ts  Fuentes (texto en partes) y notas del modo offline
  db/history.ts             Historial de sesiones con contadores de eventos (fase 10)
  local-ai/service.ts       Asistente sin conexión: estado, requisitos, descarga, worker y generación (revisión 1.8)
  local-ai/worker.ts        utilityProcess con node-llama-cpp (→ dist-electron/ai-worker.mjs, ESM)
  local-ai/downloader.ts    Descarga reanudable (Range) con verificación SHA-256
  local-ai/retrieval.ts     Fragmentos relevantes con FTS5 (chat) o repartidos (resumen y tarjetas)
  local-ai/prompts.ts       Instrucciones y esquemas JSON del modelo local
  local-ai/requirements.ts  RAM mínima y espacio en disco
  local-ai/bench.ts         Medición (npm run bench:local-ai)
  tabs/tab-manager.ts       Pestañas internas con WebContentsView (máximo 8, ventanas nuevas → pestañas)
  tabs/resolve.ts           URL de una pestaña: sitio permitido, reproductor de YouTube o rechazo
  tabs/blocked-frames.ts    Marco principal bloqueado por pestaña y el aviso que lo explica
  office/export.ts          .pptx con PptxGenJS: tema de YALEH (dos patrones, Segoe UI, 5 diseños), nombre con fecha y guardado sin sobrescribir
  history-export.ts         PDF del historial (printToPDF en una ventana oculta)
  settings-store.ts         Configuración (SQLite) y nombre del estudiante
  smoke.ts                  Prueba de humo (extracción, .yaleh, pestañas, .pptx, PDF, historial, configuración)
shared/                     Usado por el proceso principal y la interfaz (sin Node ni DOM)
  config.ts                 Sitios permitidos, herramientas, límites (8 pestañas, 500 MB, 1–180 min)
  presentation.ts           Contenido de la presentación: diseños, marca, deckSlides() y el ajuste del texto
  allowlist.ts              isUrlAllowed()
  ipc-types.ts              Canales IPC y tipo ElectronAPI
  text.ts                   splitText(): partes de 200 000 caracteres (límite de 1 MiB de Firestore)
  session-file.ts           Formato .yaleh: creación (web), checksum y validación (escritorio)
  youtube.ts                extractYouTubeId() y URL del reproductor propio
src/                        Interfaz React (web y escritorio). Alias: @/ → src, @shared/ → shared
  App.tsx                   Fases. Web: landing (inicio, revisión 1.10) → login → sessions-home ("Mis sesiones") → dropzone → timer-select → confirm-session (descarga .yaleh; luego "Tu sesión está lista" con tres pasos, "Descargar otra vez" o "Ir a Mis sesiones", ORION #39).
                            Escritorio: desktop-start (bienvenida) → dropzone → timer-select → confirm-session → kiosk → session-complete,
                            o desktop-start → .yaleh → kiosk. Nunca login. + resume-offer con una sesión interrumpida
  lib/session-file.ts       Web: generar y descargar el .yaleh. Escritorio: aplicar al estado un .yaleh abierto
  lib/mode.ts               useModeFlags(): qué se muestra según plataforma y modo (herramientas online, IA, aviso)
  firebase/                 app.ts (inicialización + App Check), auth.ts (Google), sessions.ts (users/{uid}/sessions)
  data/                     workspace.ts (Firestore / SQLite por IPC / memoria), sources.ts (Firestore),
                            file-types.ts + extract.ts + useIngest.ts (validación y extracción de PDF/DOCX/TXT)
  ai/                       provider.ts (proveedor común: Gemini y modelo local, selectAssistant),
                            gemini.ts (AI Logic, respaldo de modelos), search.ts (Wikipedia, SearchProvider),
                            study-items.ts (esquemas y validación), errors.ts (429, App Check, red)
  workspace/                WorkspaceView (Fuentes · Chat · Estudio), columnas, NotesBox, Markdown,
                            StudioViewer + studio-viewer.ts (visor de un resultado y visor expandido),
                            StudyPractice (cuestionario y tarjetas), SlideDeck (diapositivas y .pptx),
                            MindMapTree, StudyVisuals (tabla e infografía), slide-icons (PNG de los íconos)
  store/appStore.ts         Estado global y reducer
  context/AppContext.tsx    Provider + useApp (acepta `initial` para pruebas)
  lib/electron.ts           isElectron(), getElectronAPI(), closeApp()
  lib/stats.ts              computeStats(): minutos por día/semana, completadas, interrumpidas, foco
  lib/useSessionHistory.ts  Historial por IPC (vacío en el navegador)
  kiosk/useExternalTabs.ts  Abrir pestañas externas y sincronizar su visibilidad con el proceso principal
  panels/ExternalTabPanel.tsx  Hueco donde se dibuja la WebContentsView (informa sus límites)
  panels/HistoryPanel.tsx, StatsPanel.tsx  Historial y estadísticas desde SQLite (recharts)
  youtube/main.ts           Página del reproductor (youtube.html, entrada propia de Vite)
  landing/                  Landing page: fase 'landing', el inicio de la web (presentación, preparar la sesión y descargar)
  test/electron-mock.ts     window.electronAPI simulada para las pruebas de la interfaz
  phases/ kiosk/ panels/    Pantallas, layout del kiosko y paneles (phases/LocalAiCard.tsx: descarga del modelo, en Configuración)
  index.css                 Tokens de color (@theme) y estilos globales
scripts/                    build-electron.mjs, smoke-electron.mjs, db-inspect.mjs, test.mjs, bench-local-ai.mjs, make-icon.cjs
build/                      icon.ico (y icon-256.png) del instalador y de la app
electron-builder.yml        Instalador NSIS (fase 11)
docs/                       Brief, informe del MVP y BUGS.md (registro de errores con plantilla)
```

Una sola compilación de la interfaz (`dist/`, `base: './'`, entradas `index.html` y `youtube.html`) sirve para Firebase Hosting y para `file://` en Electron.

## Archivo de sesión .yaleh (revisión 1.5)

- **Web** (independiente; `npm run dev` o Hosting): "Iniciar sesión" → "Registrarse con Google" → **Mis sesiones** → Nueva sesión o abrir una → dropzone → tiempo → confirmación → **"Descargar archivo de sesión"** → instrucciones (revisión 1.6). Diseño (ORION #37 a #39): entrar con la composición de la bienvenida; barra superior fija (`WebAccountBar`: logo que lleva a Mis sesiones, "← Mis sesiones", pasos Material · Duración · Confirmar · Descargar, la cuenta con "Cambiar" y "Cerrar sesión", y Sol/Luna; en Mis sesiones, sin pasos y con "Inicio" para volver a la landing) en los pasos; el paso 4 usa `state.downloadedFile`. La web nunca bloquea nada ni abre el escritorio.
- **Mis sesiones (web, fase `sessions-home`, `src/phases/SessionsHomePhase.tsx` + `SessionDialogs.tsx`):** la pantalla principal después de ingresar. Lista o cuadrícula (recordada en `localStorage`; en el celular, siempre cuadrícula), búsqueda en el cliente por título y archivos, orden Recientes / Nombre A–Z y menú ⋮ (Abrir, Descargar .yaleh, Cambiar nombre, Eliminar). Abrir: con archivos y duración va a Confirmar; con archivos sin duración, a Duración; sin archivos, a Material. "Descargar .yaleh" genera uno nuevo (otro `sessionId`) sin pasar por Confirmar. En Confirmar el título se cambia con el lápiz (`SessionTitleEditor`). `useGoToMySessions` vuelve a la lista y descarta el borrador si quedó vacío. La regla del archivo no cambia: 24 horas y un solo uso.
- **Documento de sesión** (`users/{uid}/sessions/{id}`, `src/firebase/sessions.ts`): `title`, `createdAt`, `updatedAt`, `status` ('draft' | 'exported'), `durationSeconds`, `sourceCount`, `sourceNames`, `totalSize`, `lastExportedAt` y `exportCount`. El borrador se crea con "Nueva sesión" (`createDraftSession`), no al ingresar, y sin `updatedAt`, así que uno vacío no aparece (`listMySessions`: las últimas 50 por `updatedAt`). Agregar o quitar una fuente actualiza el resumen (`refreshSessionSummary`, en cola por sesión porque las fuentes se guardan en paralelo) y, si no hay título, pone el nombre del primer archivo sin extensión (máximo 60). `TimerSelectPhase` guarda la duración; `markSessionExported` (no bloquea la descarga si falla) también actualiza `updatedAt`. Compatibilidad: en la primera carga de cada cuenta, las sesiones descargadas antes de este cambio reciben `updatedAt = lastExportedAt` y su título. `deleteSession` borra fuentes (con sus partes), notas, resultados y, al final, el documento. El perfil va en `users/{uid}` (`ensureUserProfile`: `displayName`, `email`, `photoURL`, `lastLoginAt` y `createdAt` solo la primera vez).
- **Formato** (`shared/session-file.ts`): JSON con `format` "yaleh-session", `version` 1, `sessionId` (nuevo en cada descarga), `createdAt`, `expiresAt` (24 h), `createdBy`, `durationSeconds`, `sources` [{id, name, type, size, text}] (**ids nuevos en cada descarga**, como el `sessionId`: cada archivo es un paquete independiente, BUG-005) y `checksum` SHA-256 de `canonicalPayload()` (orden de campos fijo; solo integridad). Máximo 50 MB (`LIMITS`).
- **Escritorio:** bienvenida con "Iniciar" (flujo local; módulo IA Local, siempre sin conexión; debajo, una línea según el modelo esté instalado o el equipo no cumpla los requisitos; diseño ORION #30, sin recuadro ni saludo, con engranaje de Configuración y botón Sol/Luna; con conexión, una nota de solo texto explica cómo preparar la sesión completa en la web; sin conexión, el aviso con qué se va a estudiar). El archivo se abre por los argumentos de arranque o por `second-instance` (doble clic: el instalador asocia la extensión, fase 11). El `.yaleh` se abre **solo con doble clic** (en desarrollo: `electron:preview` con la ruta); no hay botón, arrastre ni ventana de archivos de Windows. La dirección de la web sale de `YALEH_WEB_HOST` / `YALEH_WEB_URL` (`shared/config.ts`). `openSessionFile` (proceso principal) valida, rechaza si hay sesión en curso o si el `sessionId` ya está en SQLite (uso único), guarda las fuentes en SQLite y llama a `controller.start`: **bloquea y empieza el tiempo de inmediato**. Los rechazos se registran como `session-file-rejected`.
- **Ids de las fuentes en SQLite (BUG-005):** `sources.id` es la clave primaria de toda la tabla (migración 2), así que cada `.yaleh` guarda sus fuentes con un id propio de esa sesión: `localSourceId` (`electron/session-file-service.ts`), los primeros 32 hexadecimales de `sha256Hex("<sessionId>:<sourceId>")`. Si no, dos archivos de la misma sesión de la web comparten ids y la sesión nueva abre sin fuentes. `WorkspaceRepository.addSource` además rechaza un id que ya pertenece a otra sesión.
- **Modo:** lo decide el proceso principal según la conexión al empezar (archivo o flujo local). En el escritorio los datos van siempre a SQLite.
- **Doble clic (fase 11):** el instalador asocia `.yaleh` con YALEH (`fileAssociations`); Windows ejecuta `YALEH.exe "archivo.yaleh"` y `main.ts` lo toma de `argv` (app cerrada) o de `second-instance` (app abierta). Probado con la app empaquetada.

## Firebase (fase 4)

- Configuración en `.env` (no versionado; plantilla en `.env.example`). Proyecto `yaleh-fbe1c`. Reglas: `firestore.rules` (cada usuario solo `users/{su uid}/**`). Firestore solo lo usa la web.
- Web: se entra solo con Google (`signInWithPopup`); el registro es el primer ingreso. Hay un solo botón para entrar, "Iniciar sesión"; en la pantalla de login dice "Registrarse con Google" (si la cuenta existe, entra; si no, la crea). La barra de cuenta tiene "Cerrar sesión". El escritorio no inicia sesión.
- **App Check:** AI Logic lo exige. Web publicada: reCAPTCHA Enterprise (clave en `.env`). Escritorio y localhost: token de depuración `VITE_APPCHECK_DEBUG_TOKEN`, registrado en la consola como "YALEH escritorio demo (borrar)". `VITE_APPCHECK_DEBUG_ON_WEB=false`.

## Espacio de trabajo, fuentes e IA (fases 5 a 7)

- `WorkspaceView` reemplaza al Dashboard: Fuentes · Chat · Estudio (pestañas en pantallas angostas). **Solo en el kiosko del escritorio** (revisión 1.6). `state.workspaceId` es el id de la sesión (local o el `sessionId` del `.yaleh`) en SQLite; en la web es un borrador en Firestore donde se guardan las fuentes extraídas antes de descargar el `.yaleh`.
- **Diseño (ORION #35):** Fuentes con tamaño (no páginas) y la marca de que se usan (todas se usan siempre); la columna solo muestra los archivos (ORION #45: sin zona para soltar ni botón para agregar; los archivos arrastrados al kiosko no hacen nada). Chat: burbuja oscura, ícono del asistente y cita con el nombre de los archivos (citar páginas: versión 2). Estudio: 8 herramientas en dos columnas (sin conexión solo las del modelo local), "Generado en esta sesión" y Notas abajo.
- **Visor de Estudio** (`StudioViewer`): "Generado en esta sesión" es una lista de filas compactas; un clic abre el resultado en un visor que reemplaza a las herramientas y a la lista ("←" vuelve), y al terminar de generarse se abre solo. El encabezado lleva el ícono, el título, el detalle, las acciones del tipo ("Copiar", "Descargar .pptx") y "Expandir el visor". Las notas se pliegan en una barra al pie (`NotesBox collapsible`).
- **Visor expandido:** Estudio ocupa todo el ancho de `WorkspaceView`; Fuentes y Chat quedan con `display:none` pero **siguen montados** (una respuesta del chat a medio escribir no se pierde). El ancho cambia con `layout` de framer-motion y Esc contrae. En pantallas angostas (columnas como pestañas) el botón no aparece. El estado vive en `WorkspaceView` y se comparte con `studio-viewer.ts`; como el kiosko deja todas las pestañas montadas, el visor sigue como estaba al volver.
- **Atajos de las vistas de Estudio** (`useStudyKeys`): no actúan con el foco en un campo de texto (`isTypingTarget`) ni cuando el espacio de trabajo no está en pantalla. Esc contrae el visor; flechas en la presentación y las tarjetas; 1–4 / A–D y Enter en el cuestionario; Espacio voltea la tarjeta.
- **Fuentes:** PDF/DOCX/TXT validados por extensión + MIME + firma; texto extraído en el cliente (pdf.js 6, mammoth) y guardado en partes: Firestore `sources/{id}/chunks/{n}` (web) o SQLite `source_chunks` (escritorio, migración 2). En el escritorio no se agregan fuentes dentro del kiosko.
- **IA:** `AI.models` en `shared/config.ts` (`gemini-3.5-flash-lite` → `gemini-3.8-flash` si hay 429/500/503). Chat con streaming basado solo en las fuentes de la sesión (ORION #45 quitó "Buscar también en Wikipedia" del chat; `search.ts` queda sin uso en la interfaz). Resumen/cuestionario/tarjetas con esquema JSON validado; informe en markdown (`react-markdown`, sin HTML, enlaces como texto). En Firestore se guardan como `studyItems`. `BASE_INSTRUCTION` pide ortografía con tildes y signos de apertura, y el cuestionario pide distractores del mismo tema (nunca nombres de personas ajenas a la pregunta).
- **Cómo se ve cada resultado:** el cuestionario va de una pregunta a la vez (progreso, puntaje, pista opcional, "Repasar las falladas"); las tarjetas se voltean en 3D y llevan la cuenta de lo que sabe; la infografía es un póster con encabezado oscuro de marca, datos, puntos, pasos y "Para recordar"; el mapa mental es un árbol (horizontal en SVG al expandir, vertical con sangría en la columna); la tabla tiene encabezado fijo y filas alternadas.
- **Presentación con diseño:** la IA da el contenido en JSON validado (`shared/presentation.ts`: 5 diseños — `bullets`, `two-columns`, `big-number`, `steps`, `quote` — con ícono, notas del orador y `takeaways`) y la app lo dibuja con la marca de YALEH; no se usan modelos de imágenes (exigen plan de pago). `deckSlides()` arma la misma secuencia (portada, contenido, el deck y "Para recordar") para la vista previa HTML y para el .pptx, así se ven iguales. La validación es tolerante: si a una diapositiva le falta lo de su diseño se dibuja como `bullets`, y la forma anterior (`title` + `bullets`) sigue siendo válida.
- Sin conexión: responde el modelo local si está instalado (ver abajo); si no, "Disponible próximamente" con la indicación para descargarlo. Las notas funcionan siempre.

## IA Local: asistente sin conexión (revisión 1.8)

- **Nombre en la interfaz:** el modo en el que no responde Gemini se llama **"IA Local"** en todas partes (chat, Estudio, Configuración, bienvenida, historial, landing): la sesión de "Iniciar" ("Módulo IA Local") y un `.yaleh` abierto sin internet. La sesión con Gemini se llama "en línea". "Sin conexión" se usa solo para el estado de la red. En el código siguen los nombres internos (`offline`, `local`, `LOCAL_AI`, `quick-*`).
- **Modelo:** Qwen3.5-4B, GGUF Q4_K_M (2,74 GB), Apache 2.0, solo texto (sin `mmproj`). URL con revisión fija y SHA-256 en `LOCAL_AI` (`shared/config.ts`). Se guarda en `userData/models` (desarrollo: `%APPDATA%\yaleh\models`). **No va en el instalador.**
- **Motor:** node-llama-cpp 3.22 (binarios precompilados para Windows; **primer módulo nativo del proyecto**) en un `utilityProcess` (`dist-electron/ai-worker.mjs`, ESM, `node-llama-cpp` externo en esbuild). Se crea con el primer pedido y se cierra al terminar la sesión (libera ~4 GB). `QwenChatWrapper({ variation: '3.5', thoughts: 'discourage' })`: sin "pensamiento". GPU automática (`LOCAL_AI.gpu = 'auto'`: Vulkan en la Iris Xe, CPU si no hay); tras una caída del proceso, solo CPU.
- **Descarga:** desde Configuración → IA Local (ORION #30; la descarga desde la página de YALEH queda para la etapa final), con conexión y fuera de la sesión (`LocalAiService` lo vuelve a comprobar); al empezar una sesión se pausa (`lock` del controlador). `.part` + Range para reanudar; SHA-256 al terminar; si no coincide, se borra. Al arrancar se considera instalado si el archivo final tiene el tamaño exacto (no se vuelve a calcular el hash).
- **Requisitos:** RAM ≥ 7,5 GiB (equipos de "8 GB") y espacio libre ≥ lo que falta descargar + 512 MB. Si no, estado `unsupported` con el motivo y sin botón.
- **Recuperación:** migración 3: `source_passages` (fragmentos de 1 000 caracteres de cada fuente) + `source_passages_fts` (FTS5, `unicode61 remove_diacritics 2`, con triggers). `WorkspaceRepository` los mantiene; `indexMissingPassages()` indexa al arrancar las fuentes anteriores. Chat: consulta con prefijos de las palabras de la pregunta, ranking bm25; resumen y tarjetas: fragmentos repartidos. Presupuesto: `LOCAL_AI.sourceBudgetChars`.
- **Proveedor común** (`src/ai/provider.ts`): `selectAssistant` → web o sesión online con conexión: Gemini; si no, local si está instalado; si no, ninguno (`needs-download` / `unsupported`). Local: chat y todo Estudio menos la presentación (ORION #17; JSON con gramática de llama.cpp, el informe en markdown). Presentación y Wikipedia: solo en línea (botón deshabilitado). Gemini además hace mapa mental, tabla, infografía y presentación .pptx (ORION #18). La pista del cuestionario también es solo de Gemini: con IA Local el botón "Pista" no aparece.
- **Respuestas breves:** chat de 160 tokens (500 si la pregunta pide detalle: `wantsDetail`), resumen de 4 ideas clave, 5 tarjetas, 5 preguntas de 3 opciones, informe de 200–300 palabras, mapa mental de 3–4 ramas, tabla de 5 filas e infografía de 3 datos y 3 puntos (`LOCAL_AI.maxTokens`, `LOCAL_SCHEMAS`). Aviso fijo `LOCAL_SLOW_NOTICE` en el chat y en Estudio.
- **Interfaz:** etiqueta "Asistente en línea" / "IA Local"; el chat muestra el texto a medida que se genera y tiene botón para detener; Estudio muestra los tokens generados.
- **Tiempos medidos:** `docs/MEDICIONES_IA_LOCAL.md` (resumen y decisión CPU/GPU) y `docs/mediciones/` (cada corrida). Presupuesto de fragmentos: 6 000 caracteres (leer el contexto es lo más lento).

## Pestañas, exportaciones, historial (fases 8 a 10)

- **Pestañas (`TabManager`):** cada página externa es una `WebContentsView` con sandbox, dibujada encima del hueco de `ExternalTabPanel` (la interfaz informa los límites; se oculta mientras hay un diálogo). Máximo `LIMITS.maxTabs` (8): al llegar, aviso en la interfaz. Ventanas nuevas de sitios permitidos → `tabs:open-request` → pestaña nueva. Los enlaces de YouTube se convierten en `YOUTUBE_PLAYER_URL?v=<id>` (página propia en Hosting con `youtube-nocookie` y `referrerpolicy`); youtube.com sigue bloqueado. Al terminar la sesión se cierran todas.
- **Cuenta de Google (ORION #26, `electron/tabs/google-account.ts`):** las pestañas usan la partición en memoria `yaleh-tabs` (con la misma lista de sitios y permisos que la sesión por defecto): se inicia sesión una vez y Docs, Hojas, Presentaciones y Drive la comparten. El `.yaleh` solo aporta el correo (`createdBy.email`); cuando Google pide la cuenta, el proceso principal agrega `login_hint`/`Email` a la página de inicio de sesión (`googleSignInRedirect`). Al terminar la sesión se borran cookies, almacenamiento y caché de la partición (la cuenta se cierra), salvo con la opción "Recordar mi cuenta de Google en este equipo" (ORION #43, apagada por defecto), que usa `persist:yaleh-tabs` y la conserva. En el flujo local o al retomar tras reiniciar no hay correo: Google pide la cuenta sin completar.
- **Abrir una herramienta sin sesión (ORION #41 y #42, medido contra Google con Electron):** las raíces de Google encadenan redirecciones y alguna cae en una página comercial que la lista de sitios bloquea (`drive.google.com` → `www.google.com/intl/es-419/drive/`). Por eso `WORKSPACE_LINKS` abre la página que pide la cuenta: `/document/u/0/`, `/spreadsheets/u/0/`, `/presentation/u/0/` y `/drive/my-drive`. Y en cualquier `accounts.google.com/ServiceLogin` con `passive` (Google solo comprueba si ya hay sesión) `googleSignInRedirect` quita ese parámetro y conserva `continue` y `service`, para que muestre el inicio de sesión; la URL nueva ya no cumple la condición, así que no hay bucle.
- **Página bloqueada en una pestaña (ORION #42, `electron/tabs/blocked-frames.ts`):** cuando la lista de sitios corta el marco principal, `guardSession` anota el host por `webContentsId` y `TabManager` lo usa en `did-fail-load` para avisar "YALEH no permite abrir esta página (`<host>`). Usa Recargar para volver a la herramienta."; Recargar vuelve a la URL con la que se abrió la pestaña. El aviso del panel se dibuja **debajo** de la vista, así que una pestaña con error oculta la `WebContentsView` (`useExternalTabsSync`): sin eso el estudiante veía la página en blanco de Chromium y ningún mensaje. El bloqueo llega como `ERR_BLOCKED_BY_CLIENT` (-20) o como navegación cancelada (-3).
- **Ofimática: eliminada (ORION #12).** Los editores eran muy sencillos frente a Office. Con conexión se usan Google Docs, Hojas y Presentaciones en las pestañas; sin conexión, las notas y la IA Local. Se quitaron TipTap, `docx` y ExcelJS. Queda `office:export` solo para `.pptx` (la presentación generada por Gemini): el pedido es `{ kind, title, deck, icons }`, el proceso principal valida (`parseOfficeRequest`: forma, diseños, máximo 20 diapositivas, textos ≤ 600 y notas ≤ 1 500 caracteres, íconos PNG de menos de 300 KB) y guarda en la carpeta de exportaciones como `Título AAAA-MM-DD HH-mm-ss.pptx`, sin sobrescribir ni diálogo. El archivo usa `defineSlideMaster` (patrón oscuro y claro), Segoe UI y los 5 diseños, con pie y notas del orador; los íconos van como PNG porque PptxGenJS no dibuja SVG y el proceso principal no tiene DOM (los rasteriza la interfaz en `slide-icons.ts`). `pptxgenjs` es externo en esbuild.
- **Historial y estadísticas:** filtros de un clic (Todo, Hoy, 7 días, Este mes, Elegir fechas), estado, modo y cantidad, con resumen debajo; la tabla muestra "X de Y min" y el PDF exporta lo filtrado (`shared/history-filter.ts`, ORION #36). `history:list` → `listSessionHistory(db)` (contadores de `focus-lost`, `connection-lost`, `session-interrupted` y motivo del fin). `computeStats` en la interfaz. **Regla de los minutos (ORION #11):** el tiempo realmente estudiado de cada sesión (`studiedSeconds`, migración 5): el controlador lo mide y lo guarda cada 15 s y al terminar; incluye extensiones, interrumpidas y liberadas; la sesión en curso no cuenta. La barra de cada día = suma de "Tiempo estudiado" del Historial. Sesiones anteriores a la migración: completadas = duración; liberadas = desde el inicio hasta el fin registrado; interrumpidas = 0. En el navegador: "Disponible en la aplicación de escritorio".
- **Sincronización con Firestore:** versión 2 (revisión 1.7).

## Configuración (ORION #7)

- **Dónde:** botón "Configuración" en la bienvenida (fase `settings`, todo editable) y en la barra lateral del kiosko (pestaña `settings`, solo lo inofensivo). Vista: `src/settings/SettingsView.tsx`.
- **Datos:** `shared/settings.ts` (tipo, valores predeterminados, validación, `KIOSK_SAFE_SETTINGS`); `electron/settings-store.ts` guarda en `settings` (clave `app-settings`) y el nombre en `local_profile`. IPC `settings:*` e `history:clear`.
- **Regla:** nunca afloja el kiosko. Durante la sesión el proceso principal solo acepta `KIOSK_SAFE_SETTINGS` (tamaño del texto, reducir animaciones, alto contraste, tipografía para dislexia, volumen y sonido de las alarmas, aviso de fin; ORION #19) y el nombre del estudiante; duración predeterminada, extender, GPU, recordar la cuenta de Google y borrado del historial, solo fuera. `exportDir` se elige con el selector de carpetas propio (ORION #25, también durante la sesión: es inofensivo) y el proceso principal valida que esté dentro de las ubicaciones permitidas; nunca con la ventana de Windows.
- **Qué hace cada opción:** duración predeterminada (vista de duración), aviso de fin en la barra inferior, permitir extender (también lo comprueba `session:extend`), GPU/CPU del modelo local, carpeta de exportaciones (.pptx y PDF del historial), exportar o borrar el historial (migración 4: `used_session_ids` conserva el uso único de los .yaleh), tamaño del texto (escala la raíz) y reducir animaciones (clase `reduce-motion` + `MotionConfig`), nombre del estudiante (saludo y PDF), Acerca de.
- **Recordar la cuenta de Google (ORION #43):** opción `rememberGoogleAccount`, **apagada por defecto**. Apagada, las pestañas usan `yaleh-tabs` (en memoria) y al terminar la sesión se borra: el estudiante vuelve a iniciar sesión cada vez y Google puede pedir la verificación en dos pasos. Encendida, usan `persist:yaleh-tabs` (`tabsPartition(true)`), con la misma lista de sitios, permisos y correo del `.yaleh`, y el fin de la sesión no la borra. La partición se congela al empezar la sesión (`rememberTabsAccount`, en el `lock` del controlador), así que cambiar la opción no mueve una sesión en curso. "Cerrar sesión de Google en este equipo" (`settings:forget-google-account`, fuera de la sesión) y apagar la opción borran cookies, almacenamiento y caché de la partición persistente. Solo para la computadora personal: en una compartida el siguiente estudiante entraría con la cuenta anterior.
- **Alarmas (ORION #19):** `src/lib/alarm.ts` (Web Audio, sin archivos): sonido campana/suave/digital y volumen 0–100 para el Pomodoro y el aviso de fin. Aviso de fin con minutos libres (0–60, 0 = desactivado). Alto contraste: clase `high-contrast` redefine tokens y grises; dislexia: OpenDyslexic incluida con `@fontsource/opendyslexic` (OFL), clase `dyslexia-font`.
- **Modo nocturno (ORION #29):** el interruptor de Configuración y el botón Sol/Luna de la bienvenida cambian entre claro y oscuro (`data-theme` en `<html>`; se guarda en la configuración y se puede cambiar durante la sesión). El escritorio arranca en oscuro hasta leer la configuración; la web usa `useWebTheme` (`src/lib/useWebTheme.ts`): `localStorage` `yaleh-web-theme` o, si no hay, el sistema, aplicado en `main.tsx` antes de dibujar, con botón Sol/Luna (`WebThemeToggle`) en la landing, el login y la barra de cuenta. En la web, modo claro, la clase `web-contrast` oscurece el texto de apoyo y el naranja de textos para llegar a 4,5:1; el escritorio conserva sus colores.

## Modos online / offline (fase 3)

- **Detección (proceso principal, `connectivity.ts`):** online si `net.isOnline()` y la web de YALEH responde una petición HEAD en menos de 5 s (cualquier código HTTP cuenta). Se repite cada 30 s, al volver de la suspensión (`powerMonitor`) y cuando la interfaz ve eventos `online`/`offline` (solo piden una nueva comprobación; decide el proceso principal). Parámetros en `CONNECTIVITY` (`shared/config.ts`).
- **Escritorio sin login:** arranca en la bienvenida (`desktop-start`), con una nota distinta según haya conexión o no.
- **Modo de la sesión** (`sessionMode`, guardado en `sessions.mode`). **"Iniciar" (flujo local) es siempre offline, aunque haya internet** (`controller.startLocal`): el módulo IA Local, sin cuenta. **La sesión online solo se abre con un `.yaleh`**: online si hay conexión al empezar, offline si no. Lo decide el proceso principal con `connectivity.sessionMode()`, que comprueba la conexión en el momento de empezar (reutiliza la comprobación en curso si la hay; sin red es inmediato, con red tarda lo que responda la web, como máximo 5 s; BUG-003).
- **Qué se muestra (`useModeFlags`):** en la web, todo. En el escritorio, las herramientas online y la IA solo en una sesión online con conexión. Si se corta la red en una sesión online: aviso "Sin conexión: puedes seguir con los módulos locales"; el kiosko y el tiempo no cambian; el proceso principal registra `connection-lost` / `connection-restored` (solo en sesiones online). En el módulo IA Local con internet no hay herramientas ni Gemini, ni aviso de sin conexión; sin el modelo local, el aviso remite a Configuración o a la web (motivos `quick-*` de `selectAssistant`).

## SQLite (fase 3)

- `userData/yaleh.db` (en desarrollo: `%APPDATA%\yaleh\yaleh.db`), WAL, `node:sqlite`. Solo el proceso principal la abre; la interfaz usa IPC.
- Tablas: `sessions`, `session_events`, `local_profile`, `settings` y `schema_migrations` (esquema en el brief, sección 8.5).
- **Migraciones:** `electron/db/migrations.ts`. Nunca editar una migración publicada; agregar una nueva con la versión siguiente. `runMigrations` es idempotente y cada migración va en una transacción.
- **Pruebas de contrato** (`electron/db/store-contract.test.ts`): las mismas pruebas corren contra JSON, memoria y SQLite. Toda implementación nueva de `SessionStore` debe pasarlas.

## Seguridad del kiosko (fase 2)

Todo el bloqueo vive en el proceso principal. La interfaz pide iniciar la sesión (`startSession`) pero **no puede terminarla**: no existe canal para desactivar el kiosko.

- **Sesión:** `SessionController` guarda `sessionEndsAt`, envía `session:tick` cada segundo y `session:ended` al terminar. El tiempo se calcula con el reloj, no contando ticks. En Electron la interfaz no tiene temporizador propio; en el navegador queda uno de vista previa (no bloquea nada).
- **Mientras la sesión está activa:** se rechaza `app:close`, se cancela el evento `close` de la ventana (salvo cuando Windows se apaga o cierra la sesión), se bloquean atajos con `before-input-event` y `globalShortcut`, y la ventana está en kiosko, pantalla completa, sin menú y siempre al frente (`screen-saver`). Si pierde el foco, lo recupera y registra la pérdida.
- **Sin salida anticipada:** no hay código ni salida de emergencia (brief, revisión 1.2).
- **Extender la sesión (ORION #2 y #10):** +15/+25/+50 min o minutos propios (`ExtendControls`), en la pantalla de sesión completada y durante los últimos 5 minutos (`EXTEND_ACTIVE_WINDOW_SECONDS`) en un recuadro flotante sobre la barra lateral (`FloatingExtend`, ORION #44: ninguna pestaña de Google lo tapa; no se puede cerrar, sigue hasta que se extienda o se acabe el tiempo; colapsada, columna con los tres botones; la barra inferior de 64 px solo tiene el reloj "Quedan" con anillo, ORION #32) y desde el aviso de tiempo restante (franja naranja con "+15 min" y "Otro tiempo", ORION #33). `controller.extend`: si la sesión acaba de terminar (en esta ejecución) la reactiva (mismo id) y vuelve a bloquear; si está en curso, suma al tiempo restante sin liberar el kiosko. Siempre suma la duración y registra `session-extended`.
- **Batería (ORION #40, `src/kiosk/battery.tsx`):** el kiosko tapa el ícono de Windows; en portátiles la barra inferior muestra el porcentaje (`navigator.getBattery()`, naranja ≤ 20 %, rojo ≤ 10 %, rayo al cargar) y sale el aviso "Batería baja" al 20 % y al 10 % (se cierra al conectar el cargador). Sin batería no se muestra nada (una portátil al 100 % enchufada da la misma lectura y aparece al desenchufarla). Si se apaga igual, la sesión queda interrumpida.
- **Sesión interrumpida:** al arrancar, `controller.recover()` detecta una sesión `active` guardada; la registra como interrumpida y, si queda tiempo, la interfaz ofrece retomarla (`resume-offer`).
- **Red:** `webRequest.onBeforeRequest` bloquea `mainFrame` y `subFrame` fuera de `ALLOWED_SITES`. `will-navigate`: la ventana principal solo puede mostrar la interfaz propia. `setWindowOpenHandler` deniega todas las ventanas nuevas; en las pestañas, las de sitios permitidos se convierten en pestañas internas. Permisos: solo `fullscreen` y `clipboard-sanitized-write`.
- **IPC:** cada handler comprueba que el mensaje venga del marco principal de la ventana con la interfaz propia (`dist/index.html` o `localhost:5173` con `--dev-server`).
- **Sin salidas al exterior:** no hay `shell.openExternal` ni protocolo `yaleh://` (revisión 1.5). `requestSingleInstanceLock` antes de `whenReady`: una segunda instancia solo entrega su archivo `.yaleh`.
- **Diálogo de archivos:** la aplicación **nunca** abre una ventana de archivos de Windows (desde ella se puede abrir el Explorador); el canal del diálogo se eliminó y el `.yaleh` llega solo por doble clic: para elegir dónde exportar el historial hay un selector de carpetas propio (ORION #22, `src/panels/FolderPicker.tsx` + `electron/folder-browser.ts`), solo carpetas, sin menú contextual ni barra de direcciones, dentro de Documentos, Escritorio, Descargas, Imágenes, otras unidades y la carpeta de exportaciones; el proceso principal valida cada ruta.
- **Electron:** `contextIsolation`, `sandbox`, `webSecurity` activados; `nodeIntegration` desactivado; DevTools deshabilitadas cuando la app está empaquetada.
- **CSP:** se inyecta en `index.html` solo al compilar (`vite.config.ts`), sin `'unsafe-inline'` para scripts; `frame-src` se genera desde `ALLOWED_SITES`. El servidor de desarrollo no tiene CSP porque Vite necesita un script en línea para la recarga en caliente.

### Limitaciones (Windows)

- **Alt+Tab, la tecla Windows y Ctrl+Alt+Supr no se pueden bloquear** desde una aplicación. Mitigación: ventana siempre al frente en nivel `screen-saver`, recuperación inmediata del foco y registro de cada pérdida.
- Desde Ctrl+Alt+Supr se puede abrir el Administrador de tareas y forzar el cierre, cerrar la sesión de Windows o apagar. Al reabrir YALEH la sesión aparece como **interrumpida**.
- Algunos atajos pueden no registrarse con `globalShortcut` si otra aplicación ya los tiene; se avisa en la consola y `before-input-event` los sigue bloqueando mientras YALEH tiene el foco.

### Salida de desarrollo

**Ctrl+Shift+F12** libera el kiosko de inmediato y lo registra (`dev-release`). Solo existe cuando la app **no** está empaquetada (`electron:dev` y `electron:preview`). En la versión empaquetada no se registra el atajo.

### Registro de eventos

Tabla `session_events` de `yaleh.db`: inicio, fin, retomada, interrumpida, pérdidas de foco, cortes y vueltas de la conexión, salida de desarrollo y enlaces inválidos, con fecha y hora. Consúltalos con `npm run db:inspect`. Si quedas en un estado raro durante el desarrollo, cierra la app y borra `%APPDATA%\yaleh\yaleh.db*` (se vuelve a crear vacía). Los JSON de la fase 2 quedan como `%APPDATA%\yaleh\session\*.json.migrated`.

## Reglas de trabajo

- **Una fase a la vez.** Al terminar: ejecutar `typecheck`, `build` y `test`; resumir lo hecho y lo pendiente; estimar la duración de las fases siguientes; hacer commit con un mensaje claro; **esperar la aprobación** antes de seguir.
- **Diseño (ORION #29):** referencia en `docs/diseno/` (maquetas, `yaleh.css`, logo). Los colores viven en los tokens de `src/index.css` (`bg-canvas`, `text-ink`, `border-line`, `bg-accent`, `text-accent-soft`, `text-on-accent`, `bg-inverse`, …) con valores claro (`@theme`) y oscuro (`[data-theme="dark"]`); los grises `slate-*` y el azul `blue-*` de Tailwind apuntan a esos tokens para los componentes que aún no migraron. Letras incluidas con @fontsource: Lexend (texto), Bricolage Grotesque (títulos, `font-display`) y JetBrains Mono (reloj y cifras). Logo: `src/components/Logo.tsx` (SVG en `src/assets/logo/`). Los componentes nuevos usan tokens.
- **Solo servicios gratuitos.** Firebase plan Spark: Authentication, Firestore, Hosting, AI Logic y App Check. **Nunca** Cloud Storage ni Cloud Functions. Sin servidores propios.
- **Nada de secretos en el código.** Configuración de Firebase en variables de entorno de Vite (`.env`, con `.env.example` versionado). Modelos de Gemini, proveedor de App Check, sitios permitidos y límites en un único módulo: `shared/config.ts`.
- **Todo el bloqueo vive en el proceso principal.** La interfaz nunca decide si el kiosko se abre o se cierra.
- **Textos de la interfaz en español.** Código, variables y commits pueden ir en inglés.
- Si una librería o API no funciona como dice el brief, **detenerse y avisar** con alternativas en lugar de improvisar un cambio de alcance.
- Antes de eliminar o reescribir un archivo grande que el brief no menciona, **preguntar**.
- Mantener este archivo actualizado al cerrar cada fase.

## Datos clave

- Firebase: proyecto `Yaleh`, ID `yaleh-fbe1c`, plan Spark.
- Unión web → escritorio: archivo de sesión `.yaleh` (24 h, uso único, máximo 50 MB).
- IA: `gemini-3.5-flash-lite` (respaldo `gemini-3.8-flash`) vía Firebase AI Logic (API de desarrollador). Búsqueda: API de Wikipedia en español detrás de `SearchProvider`. App Check obligatorio para AI Logic: Fraud Defense (`ReCaptchaEnterpriseProvider`) en la web y token de depuración en el escritorio.
- IA sin conexión: Qwen3.5-4B Q4_K_M (Apache 2.0) con node-llama-cpp en un `utilityProcess`; descarga aparte (2,74 GB) desde Configuración; FTS5 para los fragmentos (migración 3). Requisito: 8 GB de RAM.
- SQLite: `node:sqlite` en el proceso principal (Electron 42, Node 24).

## Instalador (fase 11)

- **electron-builder** (`electron-builder.yml`): NSIS x64, `oneClick: false`, `perMachine: false` (se instala en `%LOCALAPPDATA%\Programs\YALEH` sin administrador), accesos directos en el escritorio y el menú Inicio, `deleteAppDataOnUninstall: false`. Versión: la de `package.json` (hoy 1.0.1; v1.0.0 tenía el BUG-003). Icono: `build/icon.ico`.
- **Qué entra:** `dist/`, `dist-electron/` (sin `bench-local-ai.cjs` ni mapas) y `package.json`. Nunca `.env` ni el modelo. **Dependencias:** en `dependencies` van solo los paquetes que el proceso principal carga al ejecutarse (`node-llama-cpp`, `pptxgenjs`); todo lo de la interfaz (React, Firebase, pdf.js…) va en `devDependencies` porque Vite lo compila dentro de `dist/`. Si se agrega una dependencia del proceso principal que no se empaqueta con esbuild, va en `dependencies`.
- **node-llama-cpp:** fuera del asar (`asarUnpack`), solo `@node-llama-cpp/win-x64` (CPU) y `win-x64-vulkan`; sin CUDA, ARM ni `llama/gitRelease.bundle` (código fuente). `npmRebuild: false`. Probado: el ejecutable empaquetado carga los binarios (Vulkan y CPU) y genera texto con el modelo.
- **Pantalla de bienvenida** (`electron/splash.ts`): ventana chica sin bordes con el logo, "YALEH.", la versión, el copyright y una barra de carga; aparece al arrancar y se cierra cuando la ventana principal está dibujada (mínimo `SPLASH_MIN_MS`, 1,5 s; a los 15 s se muestra igual). Si al abrir con un `.yaleh` empieza la sesión, se cierra en el acto para no quedar encima del kiosko. Aislada: partición propia que solo acepta su página `data:`, sin JavaScript. No aparece en la prueba de humo.
- **Carpeta de datos:** `main.ts` la fija en `%APPDATA%\yaleh` (el nombre del producto es "YALEH"); la app instalada y la de desarrollo comparten historial, configuración y modelo.
- **Tamaño:** instalador de ~120 MB (Electron ~85 MB comprimido + binarios de llama.cpp ~100 MB sin comprimir).
- **Sin firma de código:** Windows SmartScreen avisa "Windows protegió su PC" la primera vez (Más información → Ejecutar de todas formas). Firmar requiere un certificado pago.

## Landing page (revisión 1.10)

- **Inicio de sesión (`src/phases/LoginPhase.tsx`):** dos columnas. A la izquierda el panel de marca (55 %, siempre oscuro aunque el tema sea claro: es la marca) con el logo que flota, "YALEH.", la frase, 12 destellos de 4 puntas que titilan y la franja diagonal naranja que corta las dos columnas; abajo de todo en pantallas angostas, donde el panel queda como una franja de 200 px. A la derecha, sobre manchas desenfocadas (`.login-blob`: fuertes en claro, suaves en oscuro para no quitarle contraste al texto), la tarjeta de vidrio (`.glass-card` en `src/index.css`: `backdrop-filter`, con superficie sólida de respaldo si el navegador no lo admite) con el título, el botón de Google y los avisos. "Volver al inicio" arriba a la izquierda (solo la flecha en el celular) y el tema arriba a la derecha. Para cambiar la composición por una ilustración propia: ponerla en `src/assets/login/` y reemplazar `BrandArtwork`.
- **Es el inicio de la web:** fase `landing` (`src/landing/LandingPage.tsx`), la primera que muestra `App.tsx` en el navegador (`startPhase`). Presenta YALEH (cómo funciona, funciones, asistente sin conexión, requisitos, preguntas; explica que la sesión completa se prepara en la web y que "Iniciar" es la sesión rápida) con dos caminos: **"Iniciar sesión"** (al login; con la cuenta abierta, "Ir a Mis sesiones") y **"Descargar para Windows"**. El encabezado tiene el botón de tema, "Iniciar sesión" y "Descargar para Windows"; con la cuenta abierta, en lugar de "Iniciar sesión", el ícono del usuario (`UserAvatar`, el mismo de la barra de cuenta) con su primer nombre y un menú con "Mis sesiones" y "Cerrar sesión" (`src/landing/AccountMenu.tsx`). Al cerrar sesión se vuelve a la landing; el login tiene "Volver al inicio". La barra de cuenta y pasos aparece después de entrar. El escritorio nunca la muestra (arranca en `desktop-start`). Animaciones con framer-motion (entrada escalonada, secciones con `whileInView`, preguntas con apertura animada), respetando "reducir movimiento".
- **Descargas** (`DOWNLOADS` y `APP_VERSION` en `shared/config.ts`; una prueba exige que `APP_VERSION` sea la de `package.json`): el instalador en **GitHub Releases** (`DOWNLOADS.installerUrl`, repositorio público), porque Firebase Hosting gratis **no admite archivos ejecutables** (el deploy con el `.exe` falló: "Executable files are forbidden on the Spark billing plan"). Nueva versión: subir `version` en `package.json` y `APP_VERSION`, `npm run dist`, `npm run release:github` y `npm run deploy:web`. El asistente sin conexión: recomendado desde la app; alternativa, descarga directa desde Hugging Face (`LOCAL_AI.url`) y copiarlo a `%APPDATA%\yaleh\models` con su nombre (la app lo da por instalado si el tamaño coincide).
- El reproductor de YouTube sigue en el hosting de la web (pendiente de revisar).

## Pendientes conocidos

- **Registro:** en la versión 1 la cuenta se crea solo con Google (Firebase Authentication, el primer ingreso registra al usuario en `users/{uid}`). Una versión futura podrá migrar los datos a una base de datos y un servidor propios y agregar registro con correo y contraseña.
- **Token de depuración de App Check** en el escritorio: provisional (se puede extraer del instalador). Borrarlo de la consola cuando exista una alternativa.
- **Sincronización:** pasa a la versión 2 (el escritorio no tiene cuenta de Google).
- **Instalador:** probarlo en otra computadora con Windows 10 y 11 (instalación, doble clic, sesiones, desinstalación); sin firma de código (SmartScreen).
- **Asistente sin conexión:** responde más lento que Gemini (ver mediciones); con documentos largos solo lee una parte (presupuesto de fragmentos); el historial del chat local también vive en memoria.
- **Exportación a PDF** de documentos: versión 2.
- **Errores encontrados al probar:** en [docs/BUGS.md](docs/BUGS.md); se corrigen antes de la fase 11.
- `npm audit`: quedan avisos sin uso explotable (`@grpc/grpc-js` del SDK de Firestore para Node, `image-size` de PptxGenJS, que solo afecta a imágenes y no se usan). `uuid` se fuerza a ^11.1.1 con `overrides`.
- El reproductor de YouTube vive en Hosting: sin conexión o sin publicar `youtube.html`, la pestaña muestra un error.
- Iniciar sesión de Google dentro de una pestaña (Drive, por ejemplo) puede abrir ventanas emergentes que se descartan si no son de sitios permitidos.
- El registro de Windows puede conservar el protocolo `yaleh://` de ejecuciones anteriores (apunta a Electron en desarrollo); ya no se usa.
- El historial del chat vive en memoria.
- El tiempo estudiado de una sesión interrumpida puede perder hasta 15 s (se guarda cada 15 s).
- Sin pruebas de reglas con el emulador ni del login de Google.
- `local_profile` y `settings` existen, pero todavía nadie las lee (serán la cuenta de destino de la sincronización, versión 2).
- `state.activityHistory` (registro de actividad del MVP) sigue en el reducer pero ya no se muestra.
- El bundle de la interfaz pesa ~900 KB (Vite avisa); dividirlo con carga diferida queda para más adelante.
- `public/ai-banner.jpg` no se usa en ningún componente.

<!-- ORION:inicio (sección generada por ORION; se actualiza al volver a preparar la carpeta) -->
## Tablero ORION (proyecto YLH · YALEH)

Este proyecto se gestiona en el tablero ORION. Trabajas sus tarjetas con el comando `orion` (ver `orion ayuda`).
Flujo: Backlog → Por hacer → En progreso → En revisión QA → **En revisión humano** (ahí terminas tú).
Una persona prueba la aplicación y mueve a Hecho o reporta nuevos errores. **Tú nunca mueves a Hecho.**

Cuando te pidan "trabaja el backlog de ORION" (o "toma la siguiente tarjeta"), repite para cada tarjeta:

1. `orion siguiente`: toma la tarjeta (pasa a Por hacer → En progreso y queda asignada a ti).
   Lee todo: descripción, criterios, comentarios, y abre las imágenes (`orion ver <N>` muestra sus rutas).
   - Si falta información para hacerla bien, no adivines: `orion bloquear <N> -c "qué falta"` y sigue con la siguiente.
2. Implementa **solo** lo que pide la tarjeta, en la rama actual (no crees ramas ni hagas push).
3. Haz **un commit por tarjeta** con el mensaje `<tipo>: <resumen> (ORION #<N>)` (tipo: fix, feat, refactor…)
   y regístralo: `orion trabajo <N> --commit <sha corto> --rama <rama actual>`.
4. `orion qa <N> -c "qué cambiaste y archivos clave"`: pasa a En revisión QA.
5. Verificación (QA): ejecuta `npm test`, `npm run typecheck`. Revisa cada criterio de aceptación y márcalo con `orion criterio <N> <i>`.
   - Si algo falla, corrige, actualiza el mismo commit (`git commit --amend`), vuelve a registrar el sha y verifica de nuevo.
6. `orion entregar <N> -c "qué se verificó y cómo probarlo en la app, paso a paso"`: pasa a En revisión humano.
7. Continúa con la siguiente hasta que `orion siguiente` diga que no hay más o te pidan parar.
   Al final, resume qué tarjetas entregaste, cuáles bloqueaste y por qué.

Reglas: no toques tarjetas en "En revisión humano" ni en "Hecho"; no hagas `git push` salvo que te lo pidan;
responde y comenta en español.
<!-- ORION:fin -->

/**
 * @file config.ts
 * @description Módulo de configuración único de YALEH (brief, secciones 3 y 9).
 * Lo usan el proceso principal de Electron y la interfaz. No debe importar
 * nada de Node ni del DOM: solo datos y tipos.
 */

// ─── Sitios permitidos ───────────────────────────────────────────────────────

export interface AllowedSite {
  /** Nombre de host exacto, sin esquema ni puerto. */
  host: string;
  /** Acepta también cualquier subdominio de `host`. */
  includeSubdomains?: boolean;
  /** Si se indica, solo se permiten rutas que empiecen por este prefijo. */
  pathPrefix?: string;
  /** Motivo por el que está en la lista (documentación). */
  reason: string;
}

/** Dirección de la web de YALEH: la única definición (para pasar a un dominio propio se cambia aquí). */
export const YALEH_WEB_HOST = 'yaleh-fbe1c.web.app';
export const YALEH_WEB_URL = `https://${YALEH_WEB_HOST}` as const;

/** Orígenes de la web de YALEH (Firebase Hosting). */
export const YALEH_WEB_ORIGINS = [YALEH_WEB_URL, 'https://yaleh-fbe1c.firebaseapp.com'] as const;

/** Canales de vista previa de Firebase Hosting (`firebase hosting:channel:deploy`): yaleh-fbe1c--<canal>.web.app. */
export const YALEH_PREVIEW_ORIGIN = /^https:\/\/yaleh-fbe1c--[a-z0-9-]+\.web\.app$/;

/**
 * Lista de sitios que pueden cargarse como página o marco (brief, sección 9).
 * Todo lo demás se bloquea. Solo HTTPS.
 */
export const ALLOWED_SITES: readonly AllowedSite[] = [
  { host: YALEH_WEB_HOST, reason: 'Web de YALEH' },
  { host: 'yaleh-fbe1c.firebaseapp.com', reason: 'Web de YALEH y marco de Firebase Auth' },

  { host: 'workspace.google.com', reason: 'Google Workspace' },
  { host: 'docs.google.com', reason: 'Documentos, Hojas y Presentaciones de Google' },
  { host: 'sheets.google.com', reason: 'Redirige a docs.google.com' },
  { host: 'slides.google.com', reason: 'Redirige a docs.google.com' },
  { host: 'drive.google.com', reason: 'Google Drive' },
  { host: 'accounts.google.com', reason: 'Inicio de sesión de Google' },
  { host: 'accounts.youtube.com', reason: 'Paso del inicio de sesión de Google que fija la sesión' },
  { host: 'www.google.com', pathPrefix: '/recaptcha/', reason: 'App Check (Fraud Defense) en la fase 4' },

  { host: 'www.youtube-nocookie.com', reason: 'Reproductor de YouTube embebido (fase 8)' },
];

/**
 * Reproductor propio de YALEH (brief, sección 6.2): página publicada en Firebase Hosting que
 * inserta youtube-nocookie.com/embed/<id>. Debe ser HTTPS: YouTube exige un Referer válido.
 */
export const YOUTUBE_PLAYER_URL = `${YALEH_WEB_ORIGINS[0]}/youtube.html`;

/** Servidor de desarrollo de Vite. Solo se permite cuando la app no está empaquetada. */
export const DEV_SERVER_ORIGIN = 'http://localhost:5173';

// ─── Herramientas visibles en la interfaz ────────────────────────────────────

export interface ToolLink {
  id: string;
  name: string;
  url: string;
  icon: string;
}

/**
 * Otras herramientas autorizadas (brief, secciones 5.3 y 9), además de las de Workspace.
 * Hoy no queda ninguna: Moodle, Canva y Gamma se retiraron (ORION #14 a #16) y Classroom también
 * (ORION #42: no hace falta para estudiar y su inicio de sesión daba vueltas por páginas bloqueadas).
 */
export const TOOL_LINKS: readonly ToolLink[] = [];

/** Aplicaciones de Google Workspace del sidebar. */
export const WORKSPACE_LINKS: readonly ToolLink[] = [
  // Cada app se abre en la página que pide la cuenta (ORION #41 y #42). Las raíces
  // (docs/sheets/slides/drive.google.com) encadenan redirecciones sin sesión y alguna puede caer en una
  // página comercial que el kiosko bloquea (medido: drive.google.com → www.google.com/intl/es-419/drive/).
  { id: 'docs', name: 'Google Docs', url: 'https://docs.google.com/document/u/0/', icon: '📝' },
  { id: 'sheets', name: 'Google Sheets', url: 'https://docs.google.com/spreadsheets/u/0/', icon: '📊' },
  { id: 'slides', name: 'Google Slides', url: 'https://docs.google.com/presentation/u/0/', icon: '🖥️' },
  { id: 'drive', name: 'Google Drive', url: 'https://drive.google.com/drive/my-drive', icon: '📁' },
];

// ─── Límites ─────────────────────────────────────────────────────────────────

export const LIMITS = {
  /** Pestañas internas abiertas a la vez (brief, sección 10). */
  maxTabs: 8,
  /** Tamaño total de los archivos de la dropzone (brief, sección 8.4). */
  maxUploadBytes: 500 * 1024 * 1024,
  /** Duración mínima de una sesión de concentración, en minutos. */
  minSessionMinutes: 1,
  /** Duración máxima de una sesión de concentración, en minutos. */
  maxSessionMinutes: 180,
  /** Tamaño máximo de un archivo de sesión .yaleh (incluye el texto de las fuentes). */
  maxSessionFileBytes: 50 * 1024 * 1024,
  /** Validez de un archivo de sesión .yaleh desde que se crea, en horas. */
  sessionFileTtlHours: 24,
} as const;

/** Aviso al llegar al límite de pestañas (brief, sección 10; texto de ORION #34). */
export const TAB_LIMIT_MESSAGE = `Tenés ${LIMITS.maxTabs} pestañas abiertas. Es el máximo de la sesión. Cerrá una para abrir otra.`;

// ─── Conexión ────────────────────────────────────────────────────────────────

/**
 * Detección del modo en el escritorio (brief, sección 4): online si el sistema
 * tiene red y la web de YALEH responde (cualquier respuesta HTTP) a tiempo.
 */
export const CONNECTIVITY = {
  probeUrl: `${YALEH_WEB_ORIGINS[0]}/`,
  probeTimeoutMs: 5000,
  recheckIntervalMs: 30_000,
} as const;

/** Opciones rápidas de la pantalla de selección de tiempo, en minutos. */
export const QUICK_SESSION_MINUTES = [25, 50, 90] as const;

/** Minutos para extender una sesión al terminar (ORION #2). */
export const EXTEND_SESSION_MINUTES = [15, 25, 50] as const;

/** Desde la barra inferior se puede extender durante los últimos 5 minutos (ORION #10). */
export const EXTEND_ACTIVE_WINDOW_SECONDS = 5 * 60;

// ─── Inteligencia artificial (brief, sección 7) ──────────────────────────────

export const AI = {
  /**
   * Gemini vía Firebase AI Logic (API de desarrollador, nivel gratuito). Se usa en orden:
   * si un modelo está saturado o sin cuota (429/500/503), se prueba el siguiente.
   * gemini-3.5-flash-lite es el más disponible en el nivel gratuito (verificado el 29/09/2026).
   */
  models: ['gemini-3.5-flash-lite', 'gemini-3.8-flash'],
  /** Proveedor de App Check de la web publicada (Google Cloud Fraud Defense). */
  appCheckProvider: 'recaptcha-enterprise',
  /**
   * Máximo de caracteres de las fuentes que se envían como contexto
   * (~100 000 tokens; el modelo admite mucho más, pero cuida la cuota gratuita).
   */
  maxSourceChars: 400_000,
} as const;

/**
 * Asistente sin conexión (brief, revisión 1.8): llama.cpp (node-llama-cpp) en un utilityProcess.
 * El modelo no va en el instalador: se descarga desde la bienvenida del escritorio, con conexión
 * y fuera de la sesión, a userData/models. Solo el modelo de texto (sin el módulo de visión, mmproj).
 */
export const LOCAL_AI = {
  displayName: 'Qwen3.5-4B',
  author: 'equipo Qwen (Alibaba Cloud)',
  license: 'Apache 2.0',
  licenseUrl: 'https://www.apache.org/licenses/LICENSE-2.0',
  fileName: 'Qwen3.5-4B-Q4_K_M.gguf',
  /** Revisión fija del repositorio: el archivo y su SHA-256 no cambian. */
  url: 'https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf',
  sha256: '00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4',
  sizeBytes: 2_740_937_888,
  /**
   * Mínimo de 8 GB de RAM. Windows informa algo menos de lo instalado (memoria reservada
   * para el hardware y la gráfica integrada), así que el umbral real es 7,5 GiB.
   */
  minRamBytes: 7.5 * 1024 ** 3,
  minRamLabel: '8 GB',
  /** Espacio libre que se exige además del archivo. */
  diskMarginBytes: 512 * 1024 ** 2,
  /**
   * Aceleración por GPU de llama.cpp: 'auto' usa la GPU si hay (Vulkan, CUDA) y si no la CPU; false = solo CPU.
   * Medido en el equipo de desarrollo (i7-1255U, Iris Xe; docs/MEDICIONES_IA_LOCAL.md): con Vulkan el
   * primer texto llega en ~18 s (CPU: ~55 s) y el chat termina antes, aunque genera más lento (4 frente
   * a 6 tokens/s). Si el proceso del modelo se cae, el siguiente intento usa solo la CPU.
   */
  gpu: 'auto' as false | 'auto',
  /** Tokens de contexto del modelo cargado (sistema + fragmentos + historial + respuesta). */
  contextSize: 8192,
  /**
   * Caracteres de las fuentes que se envían al modelo (~1 700 tokens). Leer el contexto es lo más
   * lento en CPU (~36 tokens/s en el i7-1255U): con 12 000 caracteres tardaba ~110 s en empezar a responder.
   */
  sourceBudgetChars: 6_000,
  /** Tamaño de los fragmentos indexados con FTS5. */
  passageChars: 1_000,
  /** Turnos anteriores del chat que se envían (los más recientes). */
  historyTurns: 6,
  /**
   * Límites de salida. Respuestas breves para que el estudiante no espere de más: el chat responde en
   * ~150 tokens salvo que pida más detalle (chatDetailed). Resumen: 4 ideas clave; tarjetas: 5.
   * Los límites de los resultados con esquema dejan margen sobre su largo máximo (el JSON debe cerrar).
   * Cuestionario de 5 preguntas, informe de 200–300 palabras, mapa mental, tabla e infografía chicos (ORION #17).
   */
  maxTokens: { chat: 160, chatDetailed: 500, summary: 600, flashcards: 700, quiz: 900, report: 800, mindmap: 450, table: 500, infographic: 500 },
} as const;

/** Búsqueda de información (brief, sección 7.2): API pública de Wikipedia en español. */
export const WIKIPEDIA = {
  apiUrl: 'https://es.wikipedia.org/w/api.php',
  maxResults: 3,
  /** Wikimedia pide identificar a los clientes con Api-User-Agent. */
  userAgent: 'YALEH/0.1 (proyecto de grado TECBA; https://yaleh-fbe1c.web.app)',
} as const;

// ─── Landing page: descargas ────────────────────────────────────────────────

/** Versión del escritorio que se descarga (igual a la de package.json; lo comprueba una prueba). */
export const APP_VERSION = '1.0.2';

/**
 * Descarga de la landing page (el inicio de la web). Firebase Hosting gratis no admite archivos ejecutables,
 * así que el instalador se publica en GitHub Releases del repositorio público (`npm run release:github`)
 * y el botón lo descarga directamente desde ahí.
 */
export const GITHUB_REPO = 'MarioVBR01/yaleh';
export const DOWNLOADS = {
  installerFile: `YALEH-Setup-${APP_VERSION}.exe`,
  installerUrl: `https://github.com/${GITHUB_REPO}/releases/download/v${APP_VERSION}/YALEH-Setup-${APP_VERSION}.exe`,
  installerSizeLabel: '120 MB',
} as const;

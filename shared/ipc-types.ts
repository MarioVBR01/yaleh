/**
 * @file ipc-types.ts
 * @description Contrato de los canales IPC entre el proceso principal y la interfaz.
 * El preload expone `window.electronAPI` con la forma de `ElectronAPI`.
 */

import type { HistoryFilter } from './history-filter';
import type { InfographicIcon, PresentationContent } from './presentation';
import type { SettingsPatch, SettingsSnapshot } from './settings';

/** Canales invocables desde la interfaz (ipcRenderer.invoke → ipcMain.handle). */
export const IPC_INVOKE = {
  appGetInfo: 'app:get-info',
  sessionStart: 'session:start',
  sessionGetState: 'session:get-state',
  sessionResume: 'session:resume',
  sessionExtend: 'session:extend',
  sessionDiscardResume: 'session:discard-resume',
  sessionFileOpenContent: 'session-file:open-content',
  connectionGet: 'connection:get',
  connectionRecheck: 'connection:recheck',
  workspaceAddSource: 'workspace:add-source',
  workspaceListSources: 'workspace:list-sources',
  workspaceSourceText: 'workspace:source-text',
  workspaceRemoveSource: 'workspace:remove-source',
  workspaceListNotes: 'workspace:list-notes',
  workspaceSaveNote: 'workspace:save-note',
  workspaceDeleteNote: 'workspace:delete-note',
  officeExport: 'office:export',
  historyList: 'history:list',
  historyExportPdf: 'history:export-pdf',
  historyClear: 'history:clear',
  foldersRoots: 'folders:roots',
  foldersList: 'folders:list',
  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  settingsSetProfileName: 'settings:set-profile-name',
  settingsSetExportDir: 'settings:set-export-dir',
  settingsResetExportDir: 'settings:reset-export-dir',
  settingsForgetGoogleAccount: 'settings:forget-google-account',
  localAiStatus: 'local-ai:status',
  localAiDownload: 'local-ai:download',
  localAiPause: 'local-ai:pause',
  localAiRemove: 'local-ai:remove',
  localAiGenerate: 'local-ai:generate',
  localAiAbort: 'local-ai:abort',
  tabsOpen: 'tabs:open',
  tabsClose: 'tabs:close',
  tabsShow: 'tabs:show',
  tabsSetBounds: 'tabs:set-bounds',
  tabsReload: 'tabs:reload',
  appClose: 'app:close',
} as const;

/** Eventos que el proceso principal envía a la interfaz (webContents.send). */
export const IPC_EVENT = {
  sessionTick: 'session:tick',
  sessionEnded: 'session:ended',
  connectionChanged: 'connection:changed',
  /** Resultado de abrir un .yaleh que llegó por los argumentos de arranque o una segunda instancia. */
  sessionFileResult: 'session-file:result',
  /** Título o error de una pestaña interna. */
  tabsUpdated: 'tabs:updated',
  /** Una pestaña pidió abrir otra (ventana nueva o enlace de YouTube). */
  tabsOpenRequest: 'tabs:open-request',
  /** Estado del asistente sin conexión (requisitos, descarga, instalación). */
  localAiStatusChanged: 'local-ai:status-changed',
  /** Texto parcial de una respuesta del asistente sin conexión. */
  localAiChunk: 'local-ai:chunk',
} as const;

/**
 * Estado de la sesión de concentración.
 * - idle: no hay sesión.
 * - resumable: se encontró una sesión interrumpida con tiempo restante.
 * - active: el kiosko está bloqueado y el tiempo corre.
 * - finished: la última sesión terminó.
 */
export type SessionStatus = 'idle' | 'resumable' | 'active' | 'finished';

export type SessionEndReason = 'completed' | 'dev-release';

/** Modo de una sesión: con herramientas online e IA, o solo con módulos locales. */
export type SessionMode = 'online' | 'offline';

/** Estado de la conexión detectado por el proceso principal. `unknown` hasta la primera comprobación. */
export type ConnectionMode = 'online' | 'offline' | 'unknown';

export interface SessionSnapshot {
  status: SessionStatus;
  sessionId: string | null;
  mode: SessionMode | null;
  durationSeconds: number;
  remainingSeconds: number;
}

export interface AppInfo {
  version: string;
  /** false durante el desarrollo (electron:dev, electron:preview). */
  isPackaged: boolean;
}

export interface SessionTickPayload {
  remainingSeconds: number;
}

export interface SessionEndedPayload {
  reason: SessionEndReason;
}

export interface ConnectionChangedPayload {
  mode: ConnectionMode;
}

/** Fuente guardada en SQLite. */
export interface LocalSourceInfo {
  id: string;
  name: string;
  type: string;
  size: number;
  charCount: number;
  createdAt: string;
}

export interface LocalNote {
  id: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Resultado de abrir un archivo de sesión .yaleh. Si es válido, la sesión ya
 * empezó (equipo bloqueado); si no, `message` explica el motivo.
 */
export type OpenSessionFileResult =
  | {
      ok: true;
      snapshot: SessionSnapshot;
      sources: LocalSourceInfo[];
      createdBy: { name: string; email: string };
    }
  | { ok: false; message: string };

/** Una sesión del historial del escritorio (SQLite). */
export interface SessionHistoryEntry {
  id: string;
  mode: SessionMode;
  /** Epoch en milisegundos. */
  startedAt: number;
  endsAt: number;
  durationSeconds: number;
  /** Tiempo realmente estudiado (segundos). Es lo que suman las estadísticas (ORION #11). */
  studiedSeconds: number;
  status: 'active' | 'finished' | 'interrupted';
  focusLost: number;
  connectionLost: number;
  /** Veces que la sesión se interrumpió (apagado, reinicio o cierre forzado). */
  interruptions: number;
  /** Cómo terminó: tiempo cumplido o salida de desarrollo (null si no terminó). */
  endReason: SessionEndReason | null;
  /** Nombres de los archivos cargados en la sesión, en orden de carga (ORION #20). */
  files: string[];
}

/**
 * Exportación a .pptx de la presentación generada por Gemini (los editores de ofimática se
 * eliminaron, ORION #12). El contenido va tal como lo validó la interfaz y los íconos como PNG
 * (data URL), porque PptxGenJS no dibuja SVG y el proceso principal no tiene DOM.
 */
export type OfficeExportRequest = {
  kind: 'pptx';
  title: string;
  deck: PresentationContent;
  icons: Partial<Record<InfographicIcon, string>>;
};

/** Ruta del archivo guardado en la carpeta de exportaciones, o el motivo del error. */
export type OfficeExportResult = { ok: true; path: string } | { ok: false; message: string };

/** Resultado de abrir una pestaña interna (WebContentsView). */
export type OpenTabResult = { ok: true; tabId: string; url: string; title: string } | { ok: false; message: string };

export interface TabUpdatedPayload {
  tabId: string;
  title?: string;
  /** Mensaje de error; null = se recargó y ya no hay error (ORION #24). */
  error?: string | null;
}

export interface TabBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Pestañas internas con WebContentsView, controladas por el proceso principal. */
export interface TabsAPI {
  /** Valida la URL (lista de sitios o YouTube) y crea la vista. */
  open: (url: string) => Promise<OpenTabResult>;
  close: (tabId: string) => Promise<void>;
  /** Muestra la vista indicada sobre la interfaz, o ninguna (null). */
  show: (tabId: string | null) => Promise<void>;
  /** Dónde dibujar la vista (coordenadas de la ventana, en píxeles CSS). */
  setBounds: (tabId: string, bounds: TabBounds) => Promise<void>;
  /** Vuelve a cargar la página actual de la pestaña (no la de inicio), con la lista de sitios de siempre (ORION #24). */
  reload: (tabId: string) => Promise<void>;
  onUpdated: (callback: (payload: TabUpdatedPayload) => void) => () => void;
  onOpenRequest: (callback: (payload: { url: string }) => void) => () => void;
}

/** Datos del espacio de trabajo del escritorio, guardados por el proceso principal en SQLite. */
export interface LocalWorkspaceAPI {
  addSource: (
    workspaceId: string,
    source: { id: string; name: string; type: string; size: number },
    text: string
  ) => Promise<void>;
  listSources: (workspaceId: string) => Promise<LocalSourceInfo[]>;
  getSourceText: (workspaceId: string, sourceId: string) => Promise<string>;
  removeSource: (workspaceId: string, sourceId: string) => Promise<void>;
  listNotes: (workspaceId: string) => Promise<LocalNote[]>;
  saveNote: (workspaceId: string, note: { id: string; text: string }) => Promise<void>;
  deleteNote: (workspaceId: string, noteId: string) => Promise<void>;
}

// ─── Asistente sin conexión (revisión 1.8) ──────────────────────────────────

/**
 * - unsupported: el equipo no cumple los requisitos (RAM o disco); no se ofrece la descarga.
 * - not-installed: sin modelo ni descarga empezada.
 * - paused: hay una descarga a medias que se puede reanudar.
 * - downloading / verifying: descarga en curso o comprobación del SHA-256.
 * - installed: modelo listo.
 * - error: la última descarga o verificación falló (message explica por qué).
 */
export type LocalAiState = 'unsupported' | 'not-installed' | 'paused' | 'downloading' | 'verifying' | 'installed' | 'error';

export interface LocalAiRequirements {
  ok: boolean;
  ramBytes: number;
  minRamBytes: number;
  /** null si no se pudo medir. */
  freeDiskBytes: number | null;
  requiredDiskBytes: number;
  /** Motivos legibles por los que no se cumple (vacío si ok). */
  problems: string[];
}

export interface LocalAiStatus {
  state: LocalAiState;
  requirements: LocalAiRequirements;
  receivedBytes: number;
  totalBytes: number;
  message: string | null;
  model: { name: string; author: string; license: string; licenseUrl: string; sizeBytes: number };
}

export type LocalAiTask = 'chat' | 'summary' | 'flashcards' | 'quiz' | 'report' | 'mindmap' | 'table' | 'infographic';

export interface LocalAiTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface LocalAiRequest {
  requestId: string;
  task: LocalAiTask;
  workspaceId: string;
  /** Pregunta del chat (solo task = chat). */
  question?: string;
  /** Turnos anteriores del chat (sin la pregunta actual). */
  history?: LocalAiTurn[];
}

export interface LocalAiStats {
  /** Tokens generados. */
  tokens: number;
  /** Desde el pedido hasta el primer texto (incluye leer el contexto). */
  firstTokenMs: number;
  totalMs: number;
  /** Tokens por segundo durante la generación (sin el tiempo hasta el primer texto). */
  tokensPerSecond: number;
  /** Caracteres de las fuentes enviados al modelo y cuántos fragmentos. */
  sourceChars: number;
  passages: number;
  /** Primer uso: tiempo de carga del modelo en memoria (0 si ya estaba cargado). */
  loadMs: number;
}

export type LocalAiResult = { ok: true; text: string; stats: LocalAiStats } | { ok: false; message: string; aborted?: boolean };

export interface LocalAiChunk {
  requestId: string;
  /** Texto acumulado hasta ahora. */
  text: string;
  tokens: number;
}

export interface LocalAiAPI {
  getStatus: () => Promise<LocalAiStatus>;
  /** Empieza o reanuda la descarga. Solo con conexión y fuera de la sesión. */
  startDownload: () => Promise<LocalAiStatus>;
  pauseDownload: () => Promise<LocalAiStatus>;
  /** Borra el modelo y la descarga a medias (solo fuera de la sesión). */
  removeModel: () => Promise<LocalAiStatus>;
  generate: (request: LocalAiRequest) => Promise<LocalAiResult>;
  abort: (requestId: string) => Promise<void>;
  onStatus: (callback: (status: LocalAiStatus) => void) => () => void;
  onChunk: (callback: (chunk: LocalAiChunk) => void) => () => void;
}

/** Selector de carpetas propio (ORION #22): ubicaciones permitidas y subcarpetas. */
export interface FolderRoot {
  name: string;
  path: string;
}

export interface FolderListing {
  path: string;
  /** Carpeta de arriba, o null si ya es una ubicación raíz. */
  parent: string | null;
  rootName: string;
  folders: FolderRoot[];
}

export interface FoldersAPI {
  /** Ubicaciones permitidas y la carpeta donde arranca (la de exportaciones). */
  roots: () => Promise<{ roots: FolderRoot[]; start: string }>;
  list: (path: string) => Promise<FolderListing>;
}

/** Configuración del escritorio (ORION #7). Lo que afecta a la sesión solo se cambia fuera de ella. */
export interface SettingsAPI {
  get: () => Promise<SettingsSnapshot>;
  update: (patch: SettingsPatch) => Promise<SettingsSnapshot>;
  setProfileName: (name: string | null) => Promise<SettingsSnapshot>;
  /** Carpeta de exportaciones elegida con el selector propio (ORION #25); el proceso principal la valida. */
  setExportDir: (folder: string) => Promise<SettingsSnapshot>;
  resetExportDir: () => Promise<SettingsSnapshot>;
  /** Cierra la cuenta de Google guardada por las herramientas en este equipo (ORION #43). */
  forgetGoogleAccount: () => Promise<void>;
}

/** API expuesta por el preload en `window.electronAPI`. */
export interface ElectronAPI {
  /** Versión de la aplicación de escritorio. */
  version: string;
  getAppInfo: () => Promise<AppInfo>;
  /**
   * Inicia una sesión local (flujo "Iniciar"); el proceso principal bloquea el equipo
   * y decide el modo según la conexión. `sessionId`: id local del espacio de trabajo.
   */
  startSession: (durationSeconds: number, sessionId?: string) => Promise<SessionSnapshot>;
  getSessionState: () => Promise<SessionSnapshot>;
  /** Retoma una sesión interrumpida (estado `resumable`). */
  resumeSession: () => Promise<SessionSnapshot>;
  /**
   * Extiende la sesión que acaba de terminar con más tiempo (estado `finished`): el proceso
   * principal vuelve a bloquear el equipo y suma la duración a la misma sesión.
   */
  extendSession: (extraSeconds: number) => Promise<SessionSnapshot>;
  /** Descarta la sesión interrumpida; queda registrada como tal. */
  discardResume: () => Promise<SessionSnapshot>;
  onSessionTick: (callback: (payload: SessionTickPayload) => void) => () => void;
  onSessionEnded: (callback: (payload: SessionEndedPayload) => void) => () => void;
  /** Abre un .yaleh cuyo contenido ya se leyó (lo usa la prueba de humo). */
  openSessionFileContent: (content: string) => Promise<OpenSessionFileResult>;
  /** .yaleh abierto por los argumentos de arranque o por una segunda instancia. */
  onSessionFileResult: (callback: (result: OpenSessionFileResult) => void) => () => void;
  /** Modo de conexión actual según el proceso principal. */
  getConnectionMode: () => Promise<ConnectionMode>;
  /** Fuerza una nueva comprobación de la conexión y devuelve el resultado. */
  recheckConnection: () => Promise<ConnectionMode>;
  onConnectionChange: (callback: (payload: ConnectionChangedPayload) => void) => () => void;
  /** Cierra la aplicación. Se rechaza mientras la sesión está activa. */
  closeApp: () => Promise<void>;
  /** Fuentes y notas del escritorio (SQLite). */
  workspace: LocalWorkspaceAPI;
  /** Pestañas internas (herramientas y YouTube). */
  tabs: TabsAPI;
  /** Exporta un documento, hoja o presentación a Documentos\\YALEH (sin diálogo del sistema). */
  exportOffice: (request: OfficeExportRequest) => Promise<OfficeExportResult>;
  /** Historial de sesiones (SQLite), de la más reciente a la más antigua. */
  listSessionHistory: () => Promise<SessionHistoryEntry[]>;
  /** Exporta el historial a PDF en la carpeta de exportaciones (sin diálogo; también durante el kiosko). Con filtro, solo esas sesiones (ORION #23). */
  exportSessionHistoryPdf: (filter?: HistoryFilter, directory?: string) => Promise<OfficeExportResult>;
  /** Selector de carpetas propio de YALEH (nunca la ventana de Windows; ORION #22). */
  folders: FoldersAPI;
  /** Borra el historial y las estadísticas (solo fuera de la sesión). Devuelve cuántas sesiones borró. */
  clearSessionHistory: () => Promise<number>;
  settings: SettingsAPI;
  /** Asistente sin conexión (modelo local). */
  localAi: LocalAiAPI;
}

/**
 * @file tab-manager.ts
 * @description Pestañas internas con WebContentsView (brief, sección 10).
 * Las herramientas de Google Workspace y el reproductor de YouTube se cargan
 * en vistas controladas por el proceso principal, no en iframes.
 *
 * La interfaz dibuja la barra de pestañas y avisa dónde mostrar la vista activa
 * (setBounds/show). Las ventanas nuevas y los enlaces de YouTube se convierten en
 * un "pedido de pestaña" para la interfaz, que aplica el límite de pestañas.
 */

import { randomUUID } from 'node:crypto';
import { WebContentsView, type BrowserWindow, type Rectangle, type Session } from 'electron';
import { LIMITS, TAB_LIMIT_MESSAGE } from '../../shared/config';
import type { OpenTabResult } from '../../shared/ipc-types';
import { extractYouTubeId } from '../../shared/youtube';
import { resolveTabUrl } from './resolve';
import { forgetBlockedFrame, tabLoadError, takeBlockedFrame } from './blocked-frames';

export interface TabManagerDeps {
  window: () => BrowserWindow | null;
  send: (channel: string, payload: unknown) => void;
  playerPage: string;
  /**
   * Sesión de red de las pestañas (ORION #26): en memoria, o persistente si el estudiante pidió
   * recordar su cuenta (ORION #43). Se consulta al crear cada vista, no al construir el gestor,
   * porque la partición se elige cuando empieza la sesión.
   */
  session: () => Session;
  devTools: boolean;
  events: { updated: string; openRequest: string };
}

export class TabManager {
  private readonly views = new Map<string, WebContentsView>();
  private readonly bounds = new Map<string, Rectangle>();
  /** URL con la que se abrió cada pestaña: a ella vuelve Recargar si la página quedó bloqueada. */
  private readonly toolUrls = new Map<string, string>();
  /** Pestañas cuya última navegación bloqueó la lista de sitios. */
  private readonly blockedTabs = new Set<string>();
  private active: string | null = null;

  constructor(private readonly deps: TabManagerDeps) {}

  open(rawUrl: string): OpenTabResult {
    const target = resolveTabUrl(rawUrl, this.deps.playerPage);
    if (!target) return { ok: false, message: 'Ese sitio no está permitido en YALEH.' };
    if (this.views.size >= LIMITS.maxTabs) {
      return { ok: false, message: TAB_LIMIT_MESSAGE };
    }
    const win = this.deps.window();
    if (!win || win.isDestroyed()) return { ok: false, message: 'La ventana no está disponible.' };

    const id = randomUUID();
    const view = new WebContentsView({
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        devTools: this.deps.devTools,
        spellcheck: false,
        // Todas comparten la misma cuenta de Google durante la sesión (ORION #26).
        session: this.deps.session(),
      },
    });
    const wc = view.webContents;

    // Ventanas nuevas (window.open, target=_blank): si son de un sitio permitido o de
    // YouTube, la interfaz las abre como pestaña interna; lo demás se bloquea.
    wc.setWindowOpenHandler(({ url }) => {
      if (resolveTabUrl(url, this.deps.playerPage)) this.deps.send(this.deps.events.openRequest, { url });
      else console.warn(`[pestañas] Ventana nueva bloqueada: ${url.slice(0, 120)}`);
      return { action: 'deny' };
    });

    // Un enlace de YouTube dentro de la pestaña se abre en el reproductor propio.
    // (Los demás destinos no permitidos los bloquea guardWebContents en main.ts.)
    wc.on('will-navigate', (event, url) => {
      if (extractYouTubeId(url)) {
        event.preventDefault();
        this.deps.send(this.deps.events.openRequest, { url });
      }
    });

    wc.on('page-title-updated', (_event, title) => this.deps.send(this.deps.events.updated, { tabId: id, title }));
    // Si la lista de sitios cortó el marco principal, el aviso dice qué host fue (ORION #42): la vista
    // se queda en blanco y antes solo llegaba el aviso de conexión, que no explicaba nada.
    wc.on('did-fail-load', (_event, code, _description, _url, isMainFrame) => {
      if (!isMainFrame) return;
      const blockedHost = takeBlockedFrame(wc.id);
      if (blockedHost !== null) this.blockedTabs.add(id);
      const error = tabLoadError(code, blockedHost);
      if (error !== null) this.deps.send(this.deps.events.updated, { tabId: id, error });
    });

    view.setVisible(false);
    win.contentView.addChildView(view);
    this.views.set(id, view);
    this.toolUrls.set(id, target.url);
    void wc.loadURL(target.url);

    return { ok: true, tabId: id, url: target.url, title: target.kind === 'youtube' ? 'YouTube' : '' };
  }

  setBounds(id: string, rect: Rectangle): void {
    this.bounds.set(id, rect);
    if (this.active === id) this.views.get(id)?.setBounds(rect);
  }

  /** Muestra solo la vista indicada (o ninguna, por ejemplo con un diálogo abierto). */
  show(id: string | null): void {
    this.active = id && this.views.has(id) ? id : null;
    for (const [viewId, view] of this.views) {
      const visible = viewId === this.active;
      if (visible) {
        const rect = this.bounds.get(viewId);
        if (rect) view.setBounds(rect);
      }
      view.setVisible(visible);
    }
  }

  /**
   * Recarga la página en la que está el estudiante (ORION #24). Recargar no cambia la URL: la
   * lista de sitios permitidos (webRequest) se sigue aplicando como en cualquier carga. Si la última
   * navegación quedó bloqueada, en vez de repetirla vuelve a la URL de la herramienta (ORION #42).
   */
  reload(id: string): void {
    const view = this.views.get(id);
    if (!view || view.webContents.isDestroyed()) return;
    this.deps.send(this.deps.events.updated, { tabId: id, error: null });
    const toolUrl = this.toolUrls.get(id);
    if (this.blockedTabs.delete(id) && toolUrl !== undefined) void view.webContents.loadURL(toolUrl);
    else view.webContents.reload();
  }

  close(id: string): void {
    const view = this.views.get(id);
    if (!view) return;
    this.views.delete(id);
    this.bounds.delete(id);
    this.toolUrls.delete(id);
    this.blockedTabs.delete(id);
    if (!view.webContents.isDestroyed()) forgetBlockedFrame(view.webContents.id);
    if (this.active === id) this.active = null;
    const win = this.deps.window();
    if (win && !win.isDestroyed()) win.contentView.removeChildView(view);
    if (!view.webContents.isDestroyed()) view.webContents.close();
  }

  closeAll(): void {
    for (const id of [...this.views.keys()]) this.close(id);
  }

  count(): number {
    return this.views.size;
  }
}

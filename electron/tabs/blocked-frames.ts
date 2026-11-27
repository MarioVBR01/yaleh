/**
 * @file blocked-frames.ts
 * @description Marcos principales que la lista de sitios bloqueó, por WebContents (ORION #42).
 * `guardSession` (main.ts) anota el host y la pestaña lo lee en `did-fail-load` para explicar
 * la página que no se abrió: antes la vista quedaba en blanco con un aviso genérico de conexión.
 * No importa nada de Electron: así se puede probar sin abrir la app.
 */

import { displayHost } from '../../shared/allowlist';

/** Tope de la tabla: un bloqueo que nadie lee (la ventana principal, por ejemplo) no la hace crecer. */
const MAX_ENTRIES = 16;

const blocked = new Map<number, string>();

/** Anota el host del marco principal bloqueado. El pedido puede no tener pestaña (`undefined`). */
export function rememberBlockedFrame(webContentsId: number | undefined, url: string): void {
  if (typeof webContentsId !== 'number') return;
  if (!blocked.has(webContentsId) && blocked.size >= MAX_ENTRIES) {
    const oldest = blocked.keys().next();
    if (!oldest.done) blocked.delete(oldest.value);
  }
  blocked.set(webContentsId, displayHost(url));
}

/** Host del último bloqueo de ese WebContents; se olvida al leerlo. */
export function takeBlockedFrame(webContentsId: number): string | null {
  const host = blocked.get(webContentsId);
  if (host === undefined) return null;
  blocked.delete(webContentsId);
  return host;
}

/** Olvida el bloqueo de una pestaña que se cierra. */
export function forgetBlockedFrame(webContentsId: number): void {
  blocked.delete(webContentsId);
}

/**
 * Qué se le dice al estudiante cuando falla la carga del marco principal de una pestaña:
 * el host bloqueado si la lista de sitios lo frenó, el aviso de conexión si falló de verdad,
 * y nada si solo se canceló la navegación (código -3, ERR_ABORTED: por ejemplo una redirección).
 */
export function tabLoadError(code: number, blockedHost: string | null): string | null {
  if (blockedHost !== null) {
    return `YALEH no permite abrir esta página (${blockedHost}). Usa Recargar para volver a la herramienta.`;
  }
  return code === -3 ? null : 'No se pudo cargar la página. Revisa tu conexión.';
}

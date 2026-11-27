// @vitest-environment node
/**
 * Páginas bloqueadas por la lista de sitios en una pestaña (ORION #42): el estudiante recibe
 * el aviso con el host en lugar de una pestaña en blanco.
 */

import { describe, expect, it } from 'vitest';
import { forgetBlockedFrame, rememberBlockedFrame, tabLoadError, takeBlockedFrame } from './blocked-frames';

describe('bloqueos anotados por WebContents', () => {
  it('guarda el host y lo olvida al leerlo', () => {
    rememberBlockedFrame(7, 'https://www.google.com/intl/es-419/drive/');
    expect(takeBlockedFrame(7)).toBe('google.com');
    expect(takeBlockedFrame(7)).toBeNull();
  });

  it('cada pestaña tiene el suyo y se puede olvidar al cerrarla', () => {
    rememberBlockedFrame(1, 'https://edu.google.com/workspace-for-education/classroom/');
    rememberBlockedFrame(2, 'https://www.canva.com/');
    forgetBlockedFrame(1);
    expect(takeBlockedFrame(1)).toBeNull();
    expect(takeBlockedFrame(2)).toBe('canva.com');
  });

  it('un pedido sin pestaña no anota nada', () => {
    rememberBlockedFrame(undefined, 'https://www.google.com/sheets/about/');
    expect(takeBlockedFrame(0)).toBeNull();
  });

  it('la tabla no crece sin límite: los bloqueos que nadie lee se van saliendo', () => {
    for (let id = 100; id < 140; id++) rememberBlockedFrame(id, 'https://www.google.com/sheets/about/');
    expect(takeBlockedFrame(100)).toBeNull();
    expect(takeBlockedFrame(139)).toBe('google.com');
  });
});

describe('qué se le dice al estudiante', () => {
  it('con el marco principal bloqueado: el host y cómo volver', () => {
    expect(tabLoadError(-20, 'google.com')).toBe(
      'YALEH no permite abrir esta página (google.com). Usa Recargar para volver a la herramienta.'
    );
    // El bloqueo también puede llegar como navegación cancelada.
    expect(tabLoadError(-3, 'edu.google.com')).toContain('(edu.google.com)');
  });

  it('sin bloqueo: aviso de conexión, y nada si solo se canceló la navegación', () => {
    expect(tabLoadError(-106, null)).toBe('No se pudo cargar la página. Revisa tu conexión.');
    expect(tabLoadError(-3, null)).toBeNull();
  });
});

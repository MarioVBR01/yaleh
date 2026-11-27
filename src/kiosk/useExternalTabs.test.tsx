/**
 * Pestañas internas: cuándo se muestra la vista del proceso principal.
 * ORION #42: el aviso del panel se dibuja debajo de la vista, así que una pestaña con error tiene
 * que ocultarla; si no, el estudiante ve la página en blanco de Chromium y ningún mensaje.
 */

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { initialState, type AppState, type Tab } from '../store/appStore';
import { createElectronMock, uninstallElectronMock } from '../test/electron-mock';
import KioskLayout from './KioskLayout';

afterEach(uninstallElectronMock);

const TAB: Tab = { id: 't1', type: 'workspace-url', title: 'Google Sheets', url: 'https://docs.google.com/spreadsheets/u/0/' };

function renderWithTab(tab: Tab) {
  const mock = createElectronMock({ connection: 'online' });
  mock.install();
  const initial: AppState = {
    ...initialState,
    phase: 'kiosk',
    kioskActive: true,
    sessionMode: 'online',
    connection: 'online',
    tabs: [tab],
    activeTabId: tab.id,
  };
  render(
    <AppProvider initial={initial}>
      <KioskLayout />
    </AppProvider>
  );
  return mock;
}

describe('vista de una pestaña interna', () => {
  it('sin error se muestra la vista y el panel solo dice que está cargando', () => {
    const mock = renderWithTab(TAB);
    expect(mock.api.tabs.show).toHaveBeenCalledWith('t1');
    expect(screen.getByText(/Cargando/)).toBeTruthy();
  });

  it('con una página bloqueada se oculta la vista y se lee el aviso con el host', () => {
    const error = 'YALEH no permite abrir esta página (google.com). Usa Recargar para volver a la herramienta.';
    const mock = renderWithTab({ ...TAB, error });
    expect(mock.api.tabs.show).toHaveBeenCalledWith(null);
    expect(mock.api.tabs.show).not.toHaveBeenCalledWith('t1');
    expect(screen.getByRole('alert').textContent).toContain(error);
    expect(screen.getByLabelText('Recargar la página')).toBeTruthy();
  });
});

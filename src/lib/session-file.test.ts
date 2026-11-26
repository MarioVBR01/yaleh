// @vitest-environment node
/**
 * Web: el .yaleh que se descarga. Cada descarga es un paquete independiente (BUG-005).
 */

import { describe, expect, it } from 'vitest';
import type { SessionFile } from '@shared/session-file';
import { initialState, type AppState, type UploadedFile } from '../store/appStore';
import type { WorkspaceStore } from '../data/workspace';
import { buildSessionFileBlob } from './session-file';

const files = [
  { id: 'firestore-1', name: 'biología.txt', size: 10, type: 'text/plain', status: 'ready' },
  { id: 'firestore-2', name: 'genética.txt', size: 20, type: 'text/plain', status: 'ready' },
] as UploadedFile[];

const TEXTS: Record<string, string> = { 'firestore-1': 'Las células…', 'firestore-2': 'Los genes…' };

const state: AppState = {
  ...initialState,
  uploadedFiles: files,
  sessionDuration: 2700,
  session: { ...initialState.session, displayName: 'Mario', email: 'mario@tecba.edu.bo' },
};

/** Solo lo que usa buildSessionFileBlob: el texto de cada fuente, por su id de Firestore. */
const store = { getSourceText: async (id: string) => TEXTS[id] } as WorkspaceStore;

const read = async (blob: Blob) => JSON.parse(await blob.text()) as SessionFile;

describe('buildSessionFileBlob', () => {
  it('lleva el texto de cada fuente, con su nombre y la duración', async () => {
    const file = await read((await buildSessionFileBlob(state, store)).blob);
    expect(file.durationSeconds).toBe(2700);
    expect(file.sources.map(s => [s.name, s.text])).toEqual([
      ['biología.txt', 'Las células…'],
      ['genética.txt', 'Los genes…'],
    ]);
  });

  it('dos descargas de la misma sesión dan ids distintos (de sesión y de fuentes) con el mismo texto', async () => {
    const uno = await read((await buildSessionFileBlob(state, store)).blob);
    const dos = await read((await buildSessionFileBlob(state, store)).blob);

    expect(uno.sessionId).not.toBe(dos.sessionId);
    const ids = (f: SessionFile) => f.sources.map(s => s.id);
    expect(ids(uno)).toHaveLength(2);
    // Ninguna fuente repite id entre los dos archivos ni dentro del mismo.
    expect(new Set([...ids(uno), ...ids(dos)]).size).toBe(4);
    // Tampoco se usa el id de Firestore.
    expect([...ids(uno), ...ids(dos)].some(id => id.startsWith('firestore-'))).toBe(false);
    expect(dos.sources.map(s => s.text)).toEqual(uno.sources.map(s => s.text));
  });
});

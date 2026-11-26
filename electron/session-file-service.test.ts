// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createSessionFile, type SessionFileSource } from '../shared/session-file';
import type { SessionMode, SessionSnapshot } from '../shared/ipc-types';
import { DatabaseSync } from 'node:sqlite';
import { runMigrations } from './db/migrations';
import { WorkspaceRepository } from './db/workspace-repository';
import { findSessionFileInArgv, localSourceId, openSessionFile, sha256Hex, type OpenSessionFileDeps } from './session-file-service';

const NOW = new Date('2026-09-29T15:30:00Z');

async function rawFile(overrides: { sessionId?: string; now?: Date } = {}) {
  const file = await createSessionFile(
    {
      sessionId: overrides.sessionId ?? 'sesion123',
      durationSeconds: 120,
      createdBy: { name: 'Mario', email: 'mario@tecba.edu.bo' },
      sources: [{ id: 'f1', name: 'apuntes.txt', type: 'text/plain', size: 10, text: 'hola' }],
      now: overrides.now ?? NOW,
    },
    sha256Hex
  );
  return JSON.stringify(file);
}

function deps(overrides: Partial<OpenSessionFileDeps> = {}) {
  const used = new Set<string>();
  const d: OpenSessionFileDeps = {
    isLocked: vi.fn(() => false),
    isUsed: vi.fn((id: string) => used.has(id)),
    saveSources: vi.fn((_id: string, sources: SessionFileSource[]) =>
      sources.map(s => ({ id: s.id, name: s.name, type: s.type, size: s.size, charCount: s.text.length, createdAt: '' }))
    ),
    currentMode: vi.fn(() => 'online' as const),
    start: vi.fn((durationSeconds: number, mode: SessionMode, sessionId: string): SessionSnapshot => {
      used.add(sessionId);
      return { status: 'active', sessionId, mode, durationSeconds, remainingSeconds: durationSeconds };
    }),
    now: () => NOW,
    ...overrides,
  };
  return d;
}

describe('openSessionFile', () => {
  it('archivo válido: guarda las fuentes y empieza la sesión con el modo de la conexión', async () => {
    const d = deps();
    const result = await openSessionFile(await rawFile(), d);

    expect(result).toMatchObject({ ok: true, snapshot: { status: 'active', sessionId: 'sesion123', mode: 'online' } });
    expect(d.saveSources).toHaveBeenCalledWith('sesion123', [
      expect.objectContaining({ id: localSourceId('sesion123', 'f1'), name: 'apuntes.txt', text: 'hola' }),
    ]);
    expect(d.start).toHaveBeenCalledWith(120, 'online', 'sesion123');
  });

  it('sin conexión la sesión empieza en modo offline', async () => {
    const d = deps({ currentMode: () => 'offline' });
    await openSessionFile(await rawFile(), d);
    expect(d.start).toHaveBeenCalledWith(120, 'offline', 'sesion123');
  });

  it('al abrir la app con el archivo espera el modo de la conexión: si llega "online", la sesión empieza online', async () => {
    let answer: (mode: SessionMode) => void = () => {};
    const currentMode = vi.fn(() => new Promise<SessionMode>(resolve => (answer = resolve)));
    const d = deps({ currentMode });
    const result = openSessionFile(await rawFile(), d);
    await vi.waitFor(() => expect(currentMode).toHaveBeenCalled());
    expect(d.start).not.toHaveBeenCalled();
    answer('online');
    expect(await result).toMatchObject({ ok: true, snapshot: { mode: 'online' } });
    expect(d.start).toHaveBeenCalledWith(120, 'online', 'sesion123');
  });

  it('si mientras espera la conexión empieza otra sesión, no empieza una segunda', async () => {
    let locked = false;
    let answer: (mode: SessionMode) => void = () => {};
    const currentMode = vi.fn(() => new Promise<SessionMode>(resolve => (answer = resolve)));
    const d = deps({ isLocked: () => locked, currentMode });
    const result = openSessionFile(await rawFile(), d);
    await vi.waitFor(() => expect(currentMode).toHaveBeenCalled());
    locked = true;
    answer('online');
    expect(await result).toMatchObject({ ok: false, message: 'Ya hay una sesión en curso.' });
    expect(d.start).not.toHaveBeenCalled();
    expect(d.saveSources).not.toHaveBeenCalled();
  });

  it('uso único: el mismo archivo no se puede abrir dos veces', async () => {
    const d = deps();
    expect((await openSessionFile(await rawFile(), d)).ok).toBe(true);
    const second = await openSessionFile(await rawFile(), d);
    expect(second).toMatchObject({ ok: false, message: expect.stringMatching(/ya se usó/) });
    expect(d.start).toHaveBeenCalledTimes(1);
  });

  it('caducado: muestra el mensaje y no bloquea', async () => {
    const d = deps({ now: () => new Date(NOW.getTime() + 25 * 3_600_000) });
    const result = await openSessionFile(await rawFile(), d);
    expect(result).toMatchObject({ ok: false, message: expect.stringMatching(/caducó/) });
    expect(d.start).not.toHaveBeenCalled();
    expect(d.saveSources).not.toHaveBeenCalled();
  });

  it('archivo inválido: no guarda nada ni bloquea', async () => {
    const d = deps();
    expect(await openSessionFile('{"format":"otro"}', d)).toMatchObject({ ok: false });
    expect(d.start).not.toHaveBeenCalled();
  });

  it('con una sesión en curso no se abre otro archivo', async () => {
    const d = deps({ isLocked: () => true });
    expect(await openSessionFile(await rawFile(), d)).toMatchObject({ ok: false, message: 'Ya hay una sesión en curso.' });
    expect(d.start).not.toHaveBeenCalled();
  });
});

describe('findSessionFileInArgv', () => {
  it('encuentra el .yaleh entre los argumentos de Windows', () => {
    expect(findSessionFileInArgv(['C:\\YALEH\\YALEH.exe', '--flag', 'C:\\Users\\x\\Downloads\\YALEH-sesion.YALEH'])).toBe(
      'C:\\Users\\x\\Downloads\\YALEH-sesion.YALEH'
    );
    expect(findSessionFileInArgv(['electron.exe', '.', '--dev-server'])).toBeUndefined();
  });
});

describe('BUG-005: volver a descargar la misma sesión', () => {
  /** Archivo con su propia sesión; las fuentes conservan el id que tenían en Firestore. */
  async function fileWith(sessionId: string, sourceId: string, text: string) {
    const file = await createSessionFile(
      {
        sessionId,
        durationSeconds: 120,
        createdBy: { name: 'Mario', email: 'mario@tecba.edu.bo' },
        sources: [{ id: sourceId, name: 'biología.txt', type: 'text/plain', size: text.length, text }],
        now: NOW,
      },
      sha256Hex
    );
    return JSON.stringify(file);
  }

  /** Las mismas dependencias que arma main.ts, pero contra una base en memoria. */
  function sqliteDeps() {
    const db = new DatabaseSync(':memory:');
    runMigrations(db);
    const workspace = new WorkspaceRepository(db);
    const used = new Set<string>();
    const deps: OpenSessionFileDeps = {
      isLocked: () => false,
      isUsed: (id: string) => used.has(id),
      saveSources: (sessionId, sources) => {
        for (const s of sources) workspace.addSource(sessionId, { id: s.id, name: s.name, type: s.type, size: s.size }, s.text);
        return workspace.listSources(sessionId);
      },
      currentMode: () => 'offline' as const,
      start: (durationSeconds, mode, sessionId): SessionSnapshot => {
        used.add(sessionId);
        return { status: 'active', sessionId, mode, durationSeconds, remainingSeconds: durationSeconds };
      },
      now: () => NOW,
    };
    const passages = (workspaceId: string) =>
      (db.prepare('SELECT COUNT(*) AS n FROM source_passages WHERE workspace_id = ?').get(workspaceId) as { n: number }).n;
    return { deps, workspace, passages };
  }

  it('el segundo archivo abre con sus fuentes, y el primero conserva las suyas', async () => {
    const { deps, workspace, passages } = sqliteDeps();
    const text = 'Las células son la unidad de los seres vivos.';

    // La web descarga dos veces la misma sesión: distinto sessionId, la misma fuente de Firestore.
    const primero = await openSessionFile(await fileWith('s1', 'x', text), deps);
    const segundo = await openSessionFile(await fileWith('s2', 'x', text), deps);

    expect(primero).toMatchObject({ ok: true });
    expect(segundo).toMatchObject({ ok: true });
    if (!segundo.ok) throw new Error(segundo.message);

    // La sesión nueva tiene su fuente, con su texto y sus fragmentos.
    expect(segundo.sources.map(s => s.name)).toEqual(['biología.txt']);
    expect(workspace.listSources('s2')).toHaveLength(1);
    expect(workspace.getSourceText('s2', localSourceId('s2', 'x'))).toBe(text);
    expect(passages('s2')).toBeGreaterThan(0);

    // Y la anterior sigue completa, con su propio id.
    expect(workspace.listSources('s1')).toHaveLength(1);
    expect(workspace.getSourceText('s1', localSourceId('s1', 'x'))).toBe(text);
    expect(passages('s1')).toBeGreaterThan(0);
    expect(localSourceId('s1', 'x')).not.toBe(localSourceId('s2', 'x'));
  });

  it('el id local es estable (los .yaleh ya descargados también abren bien) y tiene 32 hexadecimales', () => {
    expect(localSourceId('s1', 'x')).toBe(localSourceId('s1', 'x'));
    expect(localSourceId('s1', 'x')).toMatch(/^[0-9a-f]{32}$/);
    expect(localSourceId('s1', 'x')).not.toBe(localSourceId('s1', 'y'));
  });
});

// @vitest-environment node
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { runMigrations } from './migrations';
import { WorkspaceRepository } from './workspace-repository';

function setup() {
  const db = new DatabaseSync(':memory:');
  runMigrations(db);
  return { db, workspace: new WorkspaceRepository(db) };
}

const file = { id: 'f1', name: 'apuntes.txt', type: 'text/plain', size: 4 };

describe('WorkspaceRepository.addSource', () => {
  it('guarda la fuente con su texto y sus fragmentos', () => {
    const { workspace } = setup();
    workspace.addSource('s1', file, 'hola');
    expect(workspace.listSources('s1')).toMatchObject([{ id: 'f1', name: 'apuntes.txt', charCount: 4 }]);
    expect(workspace.getSourceText('s1', 'f1')).toBe('hola');
  });

  it('en la misma sesión, el mismo id actualiza la fuente', () => {
    const { workspace } = setup();
    workspace.addSource('s1', file, 'hola');
    workspace.addSource('s1', { ...file, name: 'apuntes v2.txt' }, 'hola de nuevo');
    expect(workspace.listSources('s1')).toMatchObject([{ id: 'f1', name: 'apuntes v2.txt' }]);
    expect(workspace.getSourceText('s1', 'f1')).toBe('hola de nuevo');
  });

  // BUG-005: antes la fuente se quedaba en la sesión anterior y la nueva empezaba vacía.
  it('con el id de una fuente de otra sesión avisa y no toca nada', () => {
    const { workspace } = setup();
    workspace.addSource('s1', file, 'hola');

    expect(() => workspace.addSource('s2', file, 'hola')).toThrow('La fuente ya pertenece a otra sesión.');

    expect(workspace.listSources('s2')).toEqual([]);
    expect(workspace.listSources('s1')).toHaveLength(1);
    expect(workspace.getSourceText('s1', 'f1')).toBe('hola');
  });
});

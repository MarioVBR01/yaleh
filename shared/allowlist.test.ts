// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { displayHost, isUrlAllowed } from './allowlist';
import { TOOL_LINKS, WORKSPACE_LINKS } from './config';

describe('isUrlAllowed', () => {
  it.each([
    'https://yaleh-fbe1c.web.app/',
    'https://yaleh-fbe1c.firebaseapp.com/__/auth/iframe',
    'https://docs.google.com/document/d/abc/edit',
    'https://accounts.google.com/signin',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    'https://www.google.com/recaptcha/enterprise/anchor?k=x',
  ])('permite %s', url => {
    expect(isUrlAllowed(url)).toBe(true);
  });

  it.each([
    ['otro dominio', 'https://es.wikipedia.org/wiki/Tortuga'],
    ['HTTP sin cifrar', 'http://docs.google.com/'],
    ['subdominio no autorizado de Google', 'https://mail.google.com/'],
    ['google.com fuera de reCAPTCHA', 'https://www.google.com/search?q=x'],
    ['Classroom (ORION #42)', 'https://classroom.google.com/c/123'],
    ['youtube.com', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['Moodle del TECBA (ORION #14)', 'https://moodle-108854-0.cloudclusters.net/login/'],
    ['Canva (ORION #15)', 'https://www.canva.com/design/xyz'],
    ['Canva sin www (ORION #15)', 'https://canva.com/'],
    ['Gamma (ORION #16)', 'https://gamma.app/docs/abc'],
    ['dominio que solo termina igual', 'https://xyaleh-fbe1c.web.app/'],
    ['dominio con sufijo engañoso', 'https://docs.google.com.evil.io/'],
    ['credenciales incrustadas', 'https://user@docs.google.com/'],
    ['puerto no estándar', 'https://docs.google.com:8443/'],
    ['esquema javascript', 'javascript:alert(1)'],
    ['esquema file', 'file:///C:/Windows/System32'],
    ['URL inválida', 'no es una url'],
    ['servidor de desarrollo sin habilitar', 'http://localhost:5173/'],
  ])('bloquea %s', (_name, url) => {
    expect(isUrlAllowed(url)).toBe(false);
  });

  it('permite el servidor de desarrollo solo si se habilita', () => {
    expect(isUrlAllowed('http://localhost:5173/', { allowDevServer: true })).toBe(true);
    expect(isUrlAllowed('http://localhost:5174/', { allowDevServer: true })).toBe(false);
  });

  it('ignora mayúsculas en el host', () => {
    expect(isUrlAllowed('https://DOCS.Google.com/')).toBe(true);
  });
});

describe('displayHost', () => {
  it('quita www. y devuelve el host', () => {
    expect(displayHost('https://www.youtube-nocookie.com/embed/x')).toBe('youtube-nocookie.com');
  });
});

describe('herramientas (ORION #14 a #16 y #42)', () => {
  it('quedan las cuatro de Google Workspace (Classroom se retiró, ORION #42)', () => {
    expect([...WORKSPACE_LINKS, ...TOOL_LINKS].map(t => t.name)).toEqual(['Google Docs', 'Google Sheets', 'Google Slides', 'Google Drive']);
    expect(TOOL_LINKS).toEqual([]);
  });

  it('cada app de Workspace abre la página que pide la cuenta, no la raíz (ORION #42)', () => {
    // Sin sesión, las raíces encadenan redirecciones y alguna cae en una página comercial bloqueada.
    expect(WORKSPACE_LINKS.map(t => t.url)).toEqual([
      'https://docs.google.com/document/u/0/',
      'https://docs.google.com/spreadsheets/u/0/',
      'https://docs.google.com/presentation/u/0/',
      'https://drive.google.com/drive/my-drive',
    ]);
  });

  it('todas las herramientas están en la lista de sitios permitidos', () => {
    for (const tool of [...WORKSPACE_LINKS, ...TOOL_LINKS]) expect(isUrlAllowed(tool.url)).toBe(true);
  });
});

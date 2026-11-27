import { describe, expect, it } from 'vitest';
import { googleSignInRedirect, isUsableEmail, tabsPartition } from './google-account';

const EMAIL = 'ana@tecba.edu.bo';

describe('Cuenta de Google en las herramientas (ORION #26, #41 y #42)', () => {
  it('agrega el correo a la página de inicio de sesión de Google', () => {
    const url = 'https://accounts.google.com/ServiceLogin?service=writely&continue=https://docs.google.com/';
    const hinted = new URL(googleSignInRedirect(url, EMAIL)!);
    expect(hinted.searchParams.get('login_hint')).toBe(EMAIL);
    expect(hinted.searchParams.get('Email')).toBe(EMAIL);
    expect(hinted.searchParams.get('continue')).toBe('https://docs.google.com/');
    expect(googleSignInRedirect('https://accounts.google.com/v3/signin/identifier?flowName=GlifWebSignIn', EMAIL)).toContain('login_hint=');
    expect(googleSignInRedirect('https://accounts.google.com/AccountChooser?continue=x', EMAIL)).toContain('Email=');
  });

  it('inicio "pasivo": le quita `passive` para que Google pida la cuenta, con o sin correo', () => {
    // Medido contra Google: sin sesión, abrir una app de Workspace pasa por este ServiceLogin "pasivo",
    // que puede terminar en una página comercial bloqueada en el kiosko (ORION #41 y #42).
    const url = 'https://accounts.google.com/ServiceLogin?service=wise&passive=1209600&osid=1&continue=https://docs.google.com/spreadsheets/u/0/';
    const withEmail = new URL(googleSignInRedirect(url, EMAIL)!);
    expect(withEmail.searchParams.has('passive')).toBe(false);
    expect(withEmail.searchParams.get('login_hint')).toBe(EMAIL);
    // El destino y el servicio no se tocan: la página dice a qué app se entra.
    expect(withEmail.searchParams.get('continue')).toBe('https://docs.google.com/spreadsheets/u/0/');
    expect(withEmail.searchParams.get('service')).toBe('wise');
    // Sin correo (flujo local o sesión retomada) también se quita.
    const local = new URL(googleSignInRedirect(url, null)!);
    expect(local.searchParams.has('passive')).toBe(false);
    expect(local.searchParams.has('Email')).toBe(false);
    // Sin bucles: la URL nueva ya no se vuelve a cambiar.
    expect(googleSignInRedirect(withEmail.toString(), EMAIL)).toBeNull();
    expect(googleSignInRedirect(local.toString(), null)).toBeNull();
  });

  it('no redirige si ya trae el correo (sin bucles), si no es el inicio de sesión o sin correo', () => {
    expect(googleSignInRedirect(`https://accounts.google.com/ServiceLogin?login_hint=${EMAIL}`, EMAIL)).toBeNull();
    expect(googleSignInRedirect('https://accounts.google.com/ServiceLogin?Email=otro@x.com', EMAIL)).toBeNull();
    expect(googleSignInRedirect('https://accounts.google.com/CheckCookie?continue=x', EMAIL)).toBeNull();
    expect(googleSignInRedirect('https://docs.google.com/ServiceLogin', EMAIL)).toBeNull();
    expect(googleSignInRedirect('http://accounts.google.com/ServiceLogin', EMAIL)).toBeNull();
    expect(googleSignInRedirect('https://accounts.google.com/ServiceLogin?service=wise', null)).toBeNull();
    expect(googleSignInRedirect('https://accounts.google.com/ServiceLogin', '')).toBeNull();
    expect(googleSignInRedirect('no es una url', EMAIL)).toBeNull();
  });

  it('la partición solo sobrevive a la sesión si se pide recordar la cuenta (ORION #43)', () => {
    expect(tabsPartition(false)).toBe('yaleh-tabs');
    expect(tabsPartition(false).startsWith('persist:')).toBe(false);
    expect(tabsPartition(true)).toBe('persist:yaleh-tabs');
  });

  it('solo acepta correos razonables', () => {
    expect(isUsableEmail(EMAIL)).toBe(true);
    expect(isUsableEmail('sin-arroba')).toBe(false);
    expect(isUsableEmail('a b@c.com')).toBe(false);
    expect(isUsableEmail(42)).toBe(false);
  });
});

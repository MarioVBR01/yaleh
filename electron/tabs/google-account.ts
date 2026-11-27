/**
 * @file google-account.ts
 * @description Cuenta de Google en las herramientas (ORION #26).
 * - El .yaleh solo lleva el correo de la cuenta de la web (nunca contraseñas, cookies ni tokens).
 * - Las pestañas usan una partición propia en memoria (`TABS_PARTITION`): el estudiante inicia
 *   sesión una vez y Docs, Hojas, Presentaciones y Drive la comparten durante la sesión. Con la
 *   opción "Recordar mi cuenta de Google en este equipo" usan `TABS_PARTITION_REMEMBERED`.
 * - Cuando Google pide la cuenta, se agrega el correo a la página de inicio de sesión
 *   (`login_hint` y `Email`) para que aparezca ya completado. Probado contra Google con Electron
 *   en Docs, Hojas, Presentaciones y Drive (ORION #41 y #42).
 * - Al terminar la sesión del kiosko se borra todo lo de la partición (se cierra la cuenta).
 */

/** Partición de las pestañas: sin "persist:", vive solo en memoria. */
export const TABS_PARTITION = 'yaleh-tabs';

/**
 * Partición de las pestañas cuando el estudiante pide recordar su cuenta en este equipo
 * (ORION #43, opción apagada por defecto): la misma lista de sitios y permisos, pero guardada
 * en disco, así que Google no vuelve a pedir la cuenta ni la verificación en dos pasos.
 */
export const TABS_PARTITION_REMEMBERED = 'persist:yaleh-tabs';

/**
 * Partición que usan las pestañas según la opción "Recordar mi cuenta de Google en este equipo".
 * Lo que la hace sobrevivir a la sesión es el prefijo `persist:`.
 */
export function tabsPartition(remember: boolean): string {
  return remember ? TABS_PARTITION_REMEMBERED : TABS_PARTITION;
}

const SIGN_IN_PATHS = [/^\/ServiceLogin/i, /^\/AccountChooser/i, /^\/InteractiveLogin/i, /^\/(v3\/)?signin\/(v2\/)?identifier/i, /^\/v3\/signin\/accountchooser/i];

/** Correo razonable para usar como pista (el .yaleh ya se validó; esto es solo defensa). */
export function isUsableEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * Ajusta la página de inicio de sesión de Google en las pestañas; devuelve la URL nueva o null si no
 * hay que redirigir (así no hay bucles: la URL nueva ya no cumple las condiciones).
 * - Inicio "pasivo" (ORION #41 y #42): con `passive`, Google solo comprueba si ya hay sesión y, si no
 *   la hay, puede mandar a una página comercial que el kiosko bloquea (así se perdía Classroom en
 *   edu.google.com). Se le quita `passive` para que muestre el inicio de sesión, conservando el
 *   destino (`continue`) y el servicio (`service`, que pone el nombre de la app en la página).
 *   Aplica aunque no haya correo.
 * - Con el correo del .yaleh, se agrega `login_hint` y `Email` para que aparezca ya escrito.
 */
export function googleSignInRedirect(url: string, email: string | null): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'accounts.google.com') return null;
  if (!SIGN_IN_PATHS.some(re => re.test(parsed.pathname))) return null;
  let changed = false;
  if (/^\/ServiceLogin/i.test(parsed.pathname) && parsed.searchParams.has('passive')) {
    parsed.searchParams.delete('passive');
    changed = true;
  }
  if (isUsableEmail(email) && !parsed.searchParams.has('login_hint') && !parsed.searchParams.has('Email')) {
    parsed.searchParams.set('login_hint', email);
    parsed.searchParams.set('Email', email);
    changed = true;
  }
  return changed ? parsed.toString() : null;
}

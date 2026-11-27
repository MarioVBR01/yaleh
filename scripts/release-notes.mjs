/**
 * Novedades por versión para las notas de GitHub Releases (scripts/release-github.mjs).
 * Cada lista es lo que lee quien entra a descargar el instalador: español neutro, con "tú",
 * una línea por cambio visible. Al publicar una versión nueva se agrega su clave aquí;
 * las anteriores quedan como historia. Si una versión no está, la release sale sin el bloque.
 */
export const RELEASE_HIGHLIGHTS = {
  '1.0.3': [
    'Estudio abre cada resultado en un visor que se puede ampliar a todo el ancho.',
    'Presentación con diseño y vista previa de las diapositivas; el .pptx sale igual.',
    'Cuestionario de una pregunta a la vez, con pista y repaso de las falladas.',
    'Tarjetas que se voltean, con "La sé" / "No la sé".',
    'Infografía tipo póster y mapa mental como diagrama.',
    'Docs, Sheets y Slides abren directo en el inicio de sesión de Google; Classroom ya no está.',
    'Opción para recordar tu cuenta de Google en tu computadora (desactivada por defecto).',
    'Los .yaleh que vuelves a descargar desde Mis sesiones abren con sus archivos.',
  ],
};

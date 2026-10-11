import { SIN_TIPO, TIPOS_CONOCIDOS } from './estadisticas';

/**
 * Hash determinista (djb2) para asignar un slot ESTABLE a tipos desconocidos.
 * Se devuelve sin signo (`>>> 0`) para que el módulo nunca dé negativo.
 */
function hashTipo(tipo: string): number {
  let hash = 5381;
  for (let i = 0; i < tipo.length; i++) {
    hash = (hash * 33) ^ tipo.charCodeAt(i);
  }
  return hash >>> 0;
}

/**
 * Mapea determinísticamente cada tipo de membresía a un color de la paleta.
 *
 * El color se asigna por el ORDEN FIJO de `TIPOS_CONOCIDOS`, NO por la posición
 * del tipo dentro de `tipos`. Eso garantiza la identidad "un color = un tipo":
 * un mismo tipo conserva su color aunque cambie el conjunto de tipos presentes
 * al alternar el rango (Mes / 3m / 6m / Año).
 *
 * - Tipo conocido → `palette[TIPOS_CONOCIDOS.indexOf(tipo)]`.
 * - `SIN_TIPO` ('Sin tipo') → último token (el gris `--estado-sin-membresia`).
 * - Tipo desconocido → slot estable derivado del string (hash djb2), reservando
 *   el último token para 'Sin tipo'. Es determinista POR TIPO y no "salta" según
 *   qué otros tipos estén presentes; puede compartir color con otro tipo (la
 *   paleta es finita), pero nunca cambia.
 *
 * Reutiliza `TIPOS_CONOCIDOS` / `SIN_TIPO` de `estadisticas.ts` (misma fuente que
 * usa `ordenarTipos`) para que el índice de color y el orden de la leyenda no se
 * desincronicen. No hardcodea ningún color: la paleta llega resuelta desde los
 * tokens CSS (`useChartColors`).
 */
export function paletaPorTipo(tipos: string[], palette: string[]): Record<string, string> {
  const mapa: Record<string, string> = {};
  if (palette.length === 0) return mapa;

  const indiceGris = palette.length - 1;
  const slotsDesconocidos = Math.max(1, indiceGris); // 0..indiceGris-1

  for (const tipo of tipos) {
    const indiceConocido = TIPOS_CONOCIDOS.indexOf(tipo);
    if (indiceConocido >= 0) {
      mapa[tipo] = palette[indiceConocido % palette.length];
    } else if (tipo === SIN_TIPO) {
      mapa[tipo] = palette[indiceGris];
    } else {
      mapa[tipo] = palette[hashTipo(tipo) % slotsDesconocidos];
    }
  }

  return mapa;
}

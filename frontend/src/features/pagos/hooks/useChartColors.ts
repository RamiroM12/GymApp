import { useEffect, useMemo, useState } from 'react';
import type { ChartColors } from '../types';
import { paletaPorTipo } from '../utils/colores';

/**
 * Tokens de la paleta de series, en orden: 5 tipos conocidos + 'Sin tipo'.
 * Se leen en runtime de los design tokens CSS (nunca hex hardcodeado acá).
 */
const TOKENS_SERIE = [
  '--accent',
  '--success',
  '--warning',
  '--danger',
  '--estado-pausado',
  '--estado-sin-membresia',
] as const;

/** Tokens semánticos de ejes, grilla y tooltip. */
const TOKENS_SEMANTICOS = {
  axis: '--text-secondary',
  grid: '--border-color',
  text: '--text-primary',
  textMuted: '--text-muted',
  tooltipBg: '--bg-secondary',
  tooltipBorder: '--border-color',
} as const;

/**
 * Fallback para tokens en OKLCH cuando el navegador no soporta `oklch()`:
 * se reemplazan por tokens equivalentes en hex (`--warning` / `--text-muted`).
 * Los primeros cuatro de la paleta ya son hex, no necesitan fallback.
 */
const FALLBACK_OKLCH: Record<string, string> = {
  '--estado-pausado': '--warning',
  '--estado-sin-membresia': '--text-muted',
};

type TokensChart = Omit<ChartColors, 'byTipo'>;

function leerToken(nombre: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
}

/** OKLCH en `fill`/`stroke` de SVG: amplio soporte, pero con fallback defensivo. */
function soportaOklch(): boolean {
  return (
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('color', 'oklch(0 0 0)')
  );
}

function resolverToken(nombre: string, oklchOk: boolean): string {
  const token = oklchOk ? nombre : (FALLBACK_OKLCH[nombre] ?? nombre);
  return leerToken(token);
}

function leerTokens(): TokensChart {
  const oklchOk = soportaOklch();
  return {
    series: TOKENS_SERIE.map((token) => resolverToken(token, oklchOk)),
    axis: resolverToken(TOKENS_SEMANTICOS.axis, oklchOk),
    grid: resolverToken(TOKENS_SEMANTICOS.grid, oklchOk),
    text: resolverToken(TOKENS_SEMANTICOS.text, oklchOk),
    textMuted: resolverToken(TOKENS_SEMANTICOS.textMuted, oklchOk),
    tooltipBg: resolverToken(TOKENS_SEMANTICOS.tooltipBg, oklchOk),
    tooltipBorder: resolverToken(TOKENS_SEMANTICOS.tooltipBorder, oklchOk),
  };
}

/**
 * Colores de los charts resueltos en runtime desde los design tokens CSS,
 * reactivos al dark mode.
 *
 * Por qué `MutationObserver` y no `useMemo([theme])`: los effects de los hijos
 * corren ANTES del efecto de `ThemeProvider` que agrega la clase `.dark` a
 * `<html>`, así que un cálculo atado al valor de `theme` leería los tokens
 * CLAROS. El observer sobre `documentElement` re-lee los tokens DESPUÉS de la
 * mutación de clase, cuando los tokens `:root.dark` ya están aplicados.
 *
 * @param tipos tipos de membresía presentes; define `byTipo` (tipo → color).
 */
export function useChartColors(tipos: string[] = []): ChartColors {
  const [tokens, setTokens] = useState<TokensChart>(leerTokens);

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;

    const observer = new MutationObserver(() => {
      setTokens(leerTokens());
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => observer.disconnect();
  }, []);

  const byTipo = useMemo(() => paletaPorTipo(tipos, tokens.series), [tipos, tokens.series]);

  return { ...tokens, byTipo };
}
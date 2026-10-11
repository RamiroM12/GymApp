import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useChartColors } from '../useChartColors';

/** Tokens simulados en modo claro (mismos valores que `:root` de index.css). */
const TOKENS_CLARO: Record<string, string> = {
  '--accent': '#3b82f6',
  '--success': '#10b981',
  '--warning': '#f59e0b',
  '--danger': '#ef4444',
  '--estado-pausado': 'oklch(65% 0.18 85)',
  '--estado-sin-membresia': 'oklch(55% 0.02 240)',
  '--text-secondary': '#64748b',
  '--border-color': '#e2e8f0',
  '--text-primary': '#0f172a',
  '--text-muted': '#94a3b8',
  '--bg-secondary': '#ffffff',
};

/** Tokens simulados en modo oscuro (mismos valores que `:root.dark`). */
const TOKENS_DARK: Record<string, string> = {
  '--accent': '#60a5fa',
  '--success': '#34d399',
  '--warning': '#fbbf24',
  '--danger': '#f87171',
  '--estado-pausado': 'oklch(70% 0.18 85)',
  '--estado-sin-membresia': 'oklch(60% 0.02 240)',
  '--text-secondary': '#94a3b8',
  '--border-color': '#334155',
  '--text-primary': '#f1f5f9',
  '--text-muted': '#64748b',
  '--bg-secondary': '#1e293b',
};

/** happy-dom no computa stylesheets: simulamos getComputedStyle según la clase `.dark`. */
function mockGetComputedStyle(): void {
  vi.spyOn(window, 'getComputedStyle').mockImplementation((() => {
    const dark = document.documentElement.classList.contains('dark');
    const valores = dark ? TOKENS_DARK : TOKENS_CLARO;
    return {
      getPropertyValue: (nombre: string) => valores[nombre] ?? '',
    } as unknown as CSSStyleDeclaration;
  }) as typeof window.getComputedStyle);
}

describe('useChartColors', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('dark');
    mockGetComputedStyle();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.documentElement.classList.remove('dark');
  });

  it('resuelve la paleta y los colores semánticos desde los tokens CSS', () => {
    const { result } = renderHook(() => useChartColors(['Diario', 'Anual']));

    expect(result.current.series).toEqual([
      '#3b82f6',
      '#10b981',
      '#f59e0b',
      '#ef4444',
      'oklch(65% 0.18 85)',
      'oklch(55% 0.02 240)',
    ]);
    expect(result.current.axis).toBe('#64748b');
    expect(result.current.grid).toBe('#e2e8f0');
    expect(result.current.tooltipBg).toBe('#ffffff');
    // Color por ORDEN CONOCIDO (independiente de qué otros tipos estén presentes):
    // Diario → slot 0 (--accent), Anual → slot 4 (--estado-pausado).
    expect(result.current.byTipo).toEqual({ Diario: '#3b82f6', Anual: 'oklch(65% 0.18 85)' });
  });

  it('se recolorea al alternar dark mode (flip de la clase .dark)', async () => {
    const { result } = renderHook(() => useChartColors(['Diario']));
    expect(result.current.byTipo.Diario).toBe('#3b82f6');

    // Simula el efecto de ThemeProvider aplicando la clase después del montaje.
    document.documentElement.classList.add('dark');

    await waitFor(() => {
      expect(result.current.byTipo.Diario).toBe('#60a5fa');
    });
    expect(result.current.grid).toBe('#334155');
  });

  it('registra el observer sobre <html> y sigue los cambios de .dark en ambos sentidos', async () => {
    // El "flash" inicial de color es un problema de TIMING DE PINTADO: no es
    // testeable en happy-dom sin un navegador real. Acá probamos el MECANISMO
    // que lo autocorrige —el observer re-lee los tokens al mutar la clase—.
    const observeSpy = vi.spyOn(MutationObserver.prototype, 'observe');

    const { result } = renderHook(() => useChartColors(['Diario']));
    expect(result.current.grid).toBe('#e2e8f0');

    // El observer queda enganchado sobre <html>, filtrando la clase.
    expect(observeSpy).toHaveBeenCalledWith(
      document.documentElement,
      expect.objectContaining({ attributes: true })
    );

    // Agregar `.dark` → recomputa con los tokens oscuros.
    document.documentElement.classList.add('dark');
    await waitFor(() => expect(result.current.grid).toBe('#334155'));

    // Quitar `.dark` → vuelve a recomputar con los tokens claros (autocorrección).
    document.documentElement.classList.remove('dark');
    await waitFor(() => expect(result.current.grid).toBe('#e2e8f0'));
  });

  it('cae a tokens hex cuando el navegador no soporta OKLCH', () => {
    vi.stubGlobal('CSS', { supports: () => false });

    const { result } = renderHook(() => useChartColors([]));
    const serie = result.current.series;

    expect(serie[0]).toBe('#3b82f6'); // --accent (ya es hex)
    expect(serie[3]).toBe('#ef4444'); // --danger (ya es hex)
    expect(serie[4]).toBe('#f59e0b'); // --estado-pausado → fallback --warning
    expect(serie[5]).toBe('#94a3b8'); // --estado-sin-membresia → fallback --text-muted
  });
});
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

/**
 * Aísla la API de red: solo necesitamos que `getAll` resuelva (con lista vacía)
 * para ejercitar el estado inicial de la página. La rama de Estadísticas es
 * `React.lazy` y NO se monta con la vista por defecto, así que Recharts no entra
 * en este test.
 */
vi.mock('../../api', () => ({
  pagoApi: {
    getAll: vi.fn().mockResolvedValue([]),
  },
}));

import { PagosPage } from '../PagosPage';

describe('PagosPage', () => {
  it('arranca en la vista Lista (tab seleccionado y acciones de export visibles)', async () => {
    render(<PagosPage />);

    const tabLista = screen.getByRole('tab', { name: 'Lista de pagos' });
    const tabEstadisticas = screen.getByRole('tab', { name: 'Estadísticas' });

    expect(tabLista.getAttribute('aria-selected')).toBe('true');
    expect(tabEstadisticas.getAttribute('aria-selected')).toBe('false');

    // La exportación existe SOLO en la Lista (Estadísticas la oculta).
    expect(screen.getByRole('button', { name: /Exportar todos/i })).toBeTruthy();

    // Espera la carga inicial (getAll mockeado) para no dejar updates fuera de act.
    await waitFor(() =>
      expect(screen.queryByRole('status', { name: 'Cargando datos' })).toBeNull()
    );
  });
});

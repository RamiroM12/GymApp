import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Pago } from '@/types/pago';

/**
 * Recharts se mockea a componentes nulos: en happy-dom no hay layout real, así
 * que el `ResponsiveContainer` no mediría nada. Lo relevante para el test es lo
 * que queda FUERA del SVG: headings, tabla `sr-only` por chart y el ranking.
 */
vi.mock('recharts', () => ({
  ResponsiveContainer: () => null,
  LineChart: () => null,
  BarChart: () => null,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Legend: () => null,
  Line: () => null,
  Bar: () => null,
}));

import { EstadisticasView } from '../EstadisticasView';

/** Fecha date-only LOCAL (mismo formato que sirve la API), con offset en días. */
function fechaLocal(offsetDias = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDias);
  const anio = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function pago(over: Partial<Pago>): Pago {
  return {
    id: 1,
    clienteId: 1,
    membresiaId: 1,
    metodoPagoId: 1,
    fechaPago: fechaLocal(),
    monto: 1000,
    descripcion: 'Cuota',
    estado: 'Completado',
    ...over,
  };
}

function renderView(props: Partial<Parameters<typeof EstadisticasView>[0]> = {}) {
  return render(
    <EstadisticasView pagos={[]} loading={false} error="" onReload={vi.fn()} {...props} />
  );
}

describe('EstadisticasView', () => {
  it('renderiza ambos charts y el ranking cuando hay pagos completados', () => {
    renderView({
      pagos: [
        pago({ id: 1, membresiaTipo: 'Mensual', monto: 15000 }),
        pago({ id: 2, membresiaTipo: 'Mensual', monto: 15000 }),
        pago({ id: 3, membresiaTipo: 'Anual', monto: 50000 }),
      ],
    });

    expect(screen.getByRole('heading', { name: 'Ventas en el tiempo' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Ventas por tipo de membresía' })).toBeTruthy();

    // Ranking histórico: presente, con el revenue como valor primario.
    // Cada tipo aparece DOS veces (podio top-3 + lista completa): por eso AllBy.
    const ranking = screen.getByRole('region', { name: 'Ranking por revenue' });
    expect(within(ranking).getAllByText('Anual').length).toBeGreaterThan(0);
    expect(within(ranking).getAllByText(/\$\s*50\.000,00/).length).toBeGreaterThan(0);
    expect(within(ranking).getAllByText('Mensual').length).toBeGreaterThan(0);
  });

  it('expone cada chart con role=img, aria-label no vacío y resumen sr-only', () => {
    renderView({
      pagos: [
        pago({ id: 1, membresiaTipo: 'Mensual', monto: 15000 }),
        pago({ id: 2, membresiaTipo: 'Anual', monto: 50000 }),
      ],
    });

    // Cada chart es un `role="img"` con nombre accesible: aria-label no vacío.
    const ventas = screen.getByRole('img', { name: /Ventas en el tiempo/ });
    expect(ventas.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(0);

    const porTipo = screen.getByRole('img', { name: /Ventas por tipo de membresía/ });
    expect(porTipo.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(0);

    // Resumen textual `sr-only` de cada chart (el `<figcaption>` de ChartCard).
    expect(screen.getByText(/^Ventas en el tiempo: /)).toBeTruthy();
    expect(screen.getByText(/^Ventas por tipo de membresía: /)).toBeTruthy();

    // Alternativa tabular `sr-only` por chart.
    expect(screen.getByText('Pagos completados por período')).toBeTruthy();
    expect(screen.getByText('Pagos completados por tipo de membresía y período')).toBeTruthy();
  });

  it('muestra el estado vacío y oculta el ranking si no hay Completado en el rango', () => {
    renderView({
      pagos: [pago({ id: 1, membresiaTipo: 'Mensual', estado: 'Pendiente' })],
    });

    expect(screen.getByText('Sin pagos completados en el período')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Ventas en el tiempo' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Ranking por revenue' })).toBeNull();
  });

  it('renderiza el skeleton de carga con role=status', () => {
    renderView({ loading: true });
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('muestra el error y dispara onReload al hacer click en Recargar', async () => {
    const onReload = vi.fn();
    const user = userEvent.setup();
    renderView({ error: 'No se pudieron cargar los pagos', onReload });

    expect(screen.getByRole('alert').textContent).toContain('No se pudieron cargar los pagos');

    await user.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('arranca en 6 meses y cambia de rango desde el radiogroup', async () => {
    const user = userEvent.setup();
    renderView({ pagos: [pago({ membresiaTipo: 'Mensual' })] });

    const grupo = screen.getByRole('radiogroup', { name: 'Rango de tiempo de las estadísticas' });
    expect(within(grupo).getByRole('radio', { name: '6 meses' }).getAttribute('aria-checked')).toBe(
      'true'
    );

    await user.click(within(grupo).getByRole('radio', { name: 'Año' }));
    expect(within(grupo).getByRole('radio', { name: 'Año' }).getAttribute('aria-checked')).toBe(
      'true'
    );
  });
});

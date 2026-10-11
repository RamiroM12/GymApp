import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import type { ClienteDetail } from '../../types';

const clienteVencido: ClienteDetail = {
  id: 1,
  nombre: 'Juan',
  apellido: 'Perez',
  dni: '12345678',
  telefono: '1122334455',
  email: 'juan@test.com',
  fechaRegistro: '2024-01-01',
  activo: true,
  membresiaActual: undefined,
  historialMembresias: [
    {
      id: 10,
      tipoMembresiaId: 2,
      tipoMembresiaNombre: 'Mensual',
      fechaInicio: '2024-01-01',
      fechaFin: '2024-02-01',
      activa: false,
      duracionDias: 30,
      precio: 15000,
    },
  ],
  pagos: [],
};

vi.mock('../../hooks', () => ({
  useClienteDetail: () => ({
    data: clienteVencido,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useRegistrarPago: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReintentarPago: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCondonarPago: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateCliente: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/api/tipoMembresiaApi', () => ({
  tipoMembresiaApi: {
    getAll: () =>
      Promise.resolve([
        { id: 2, nombre: 'Mensual', duracionDias: 30, precio: 15000, activa: true },
      ]),
  },
}));

import { SocioProfilePage } from '../SocioProfilePage';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/clientes/1']}>
      <Routes>
        <Route path="/clientes/:id" element={<SocioProfilePage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('SocioProfilePage', () => {
  it('abre el modal de pago al hacer click en Renovar Plan (cliente vencido)', async () => {
    const user = userEvent.setup();
    renderPage();

    const btn = screen.getByRole('button', { name: /renovar plan/i }) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);

    await user.click(btn);

    // Regresión: PagoModal debe montar sin crashear (useEffect importado).
    expect(await screen.findByRole('heading', { name: /registrar pago/i })).toBeTruthy();
  });
});

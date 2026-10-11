import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PagosViewSwitcher } from '../PagosViewSwitcher';

describe('PagosViewSwitcher', () => {
  it('renderiza las dos vistas dentro de un tablist', () => {
    render(<PagosViewSwitcher view="lista" onChange={vi.fn()} />);

    const tablist = screen.getByRole('tablist', { name: 'Vista de pagos' });
    const tabs = screen.getAllByRole('tab');

    expect(tabs).toHaveLength(2);
    expect(screen.getByRole('tab', { name: 'Lista de pagos' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Estadísticas' })).toBeTruthy();
    tabs.forEach((tab) => expect(tablist.contains(tab)).toBe(true));
  });

  it('marca la vista activa con aria-selected y roving tabindex', () => {
    render(<PagosViewSwitcher view="lista" onChange={vi.fn()} />);

    const lista = screen.getByRole('tab', { name: 'Lista de pagos' });
    const estadisticas = screen.getByRole('tab', { name: 'Estadísticas' });

    expect(lista.getAttribute('aria-selected')).toBe('true');
    expect(lista.getAttribute('tabindex')).toBe('0');
    expect(estadisticas.getAttribute('aria-selected')).toBe('false');
    expect(estadisticas.getAttribute('tabindex')).toBe('-1');
  });

  it('llama a onChange con la vista elegida al hacer click', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PagosViewSwitcher view="lista" onChange={onChange} />);

    await user.click(screen.getByRole('tab', { name: 'Estadísticas' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('estadisticas');
  });

  it('navega con flechas, Home y End moviendo el foco (roving tabindex)', () => {
    const onChange = vi.fn();
    render(<PagosViewSwitcher view="lista" onChange={onChange} />);

    const lista = screen.getByRole('tab', { name: 'Lista de pagos' });
    const estadisticas = screen.getByRole('tab', { name: 'Estadísticas' });

    fireEvent.keyDown(lista, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('estadisticas');
    expect(document.activeElement).toBe(estadisticas);

    fireEvent.keyDown(estadisticas, { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith('lista');
    expect(document.activeElement).toBe(lista);

    // ArrowLeft desde el primero cicla (wrap-around) hacia el último.
    fireEvent.keyDown(lista, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('estadisticas');

    fireEvent.keyDown(lista, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith('estadisticas');
  });

  it('se activa con Enter (comportamiento nativo del botón) llamando a onChange', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PagosViewSwitcher view="lista" onChange={onChange} />);

    screen.getByRole('tab', { name: 'Estadísticas' }).focus();
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith('estadisticas');
  });
});

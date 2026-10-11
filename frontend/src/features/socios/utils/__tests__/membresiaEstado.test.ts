import { describe, it, expect } from 'vitest';
import {
  calcularEstadoMembresia,
  calcularContadores,
  aplicarFiltrosMembresias,
  paginarMembresias,
  DIAS_POR_VENCER,
} from '../membresiaEstado';
import { getDaysRemaining } from '../formatters';
import type { MembresiaDto } from '@/types/membresia';

const HOY = new Date('2026-06-15T12:00:00');

/** Construye una membresía con fechaFin relativa a HOY en días */
function membresia(overrides: Partial<MembresiaDto> = {}): MembresiaDto {
  return {
    id: 1,
    clienteId: 1,
    clienteNombre: 'Juan Pérez',
    clienteDni: '30111222',
    tipoMembresiaId: 1,
    tipoMembresiaNombre: 'Mensual',
    fechaInicio: '2026-06-01',
    fechaFin: '2026-06-15',
    activa: true,
    ...overrides,
  };
}

/** FechaFin a N días desde HOY (a medianoche) */
function enDias(dias: number): string {
  const d = new Date(HOY);
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

describe('calcularEstadoMembresia', () => {
  it('devuelve Vencidas si activa es false, sin importar la fecha', () => {
    const m = membresia({ activa: false, fechaFin: enDias(100) });
    expect(calcularEstadoMembresia(m, HOY)).toBe('Vencidas');
  });

  it('devuelve Activas si vencen en más de DIAS_POR_VENCER días', () => {
    const m = membresia({ fechaFin: enDias(DIAS_POR_VENCER + 1) });
    expect(calcularEstadoMembresia(m, HOY)).toBe('Activas');
  });

  it('devuelve Activas si vencen en muchos meses', () => {
    const m = membresia({ fechaFin: enDias(365) });
    expect(calcularEstadoMembresia(m, HOY)).toBe('Activas');
  });

  it('devuelve PorVencer si vencen dentro de DIAS_POR_VENCER días', () => {
    const m = membresia({ fechaFin: enDias(3) });
    expect(calcularEstadoMembresia(m, HOY)).toBe('PorVencer');
  });

  it('devuelve PorVencer si vencen exactamente en DIAS_POR_VENCER días (borde inclusivo)', () => {
    const m = membresia({ fechaFin: enDias(DIAS_POR_VENCER) });
    expect(calcularEstadoMembresia(m, HOY)).toBe('PorVencer');
  });

  it('devuelve PorVencer si vencen hoy', () => {
    const m = membresia({ fechaFin: enDias(0) });
    expect(calcularEstadoMembresia(m, HOY)).toBe('PorVencer');
  });

  it('devuelve Vencidas si la fecha ya pasó', () => {
    const m = membresia({ activa: true, fechaFin: enDias(-1) });
    expect(calcularEstadoMembresia(m, HOY)).toBe('Vencidas');
  });

  it('respeta el flag activa si la fecha es inválida', () => {
    const m = membresia({ activa: true, fechaFin: 'no-es-una-fecha' });
    expect(calcularEstadoMembresia(m, HOY)).toBe('Activas');
  });
});

describe('calcularContadores', () => {
  it('devuelve todos en cero para lista vacía', () => {
    expect(calcularContadores([])).toEqual({
      todas: 0,
      activas: 0,
      porVencer: 0,
      vencidas: 0,
    });
  });

  it('cuantifica cada estado correctamente', () => {
    const lista = [
      membresia({ id: 1, fechaFin: enDias(30) }),
      membresia({ id: 2, fechaFin: enDias(60) }),
      membresia({ id: 3, fechaFin: enDias(2) }),
      membresia({ id: 4, fechaFin: enDias(0) }),
      membresia({ id: 5, fechaFin: enDias(-5) }),
      membresia({ id: 6, activa: false, fechaFin: enDias(90) }),
    ];

    expect(calcularContadores(lista, HOY)).toEqual({
      todas: 6,
      // activas = no vencidas: las 2 lejanas (+30d, +60d) y las 2 por vencer
      activas: 4,
      porVencer: 2,
      vencidas: 2,
    });
  });

  it('cuenta el primer día del año como fecha de calendario exacta', () => {
    // 15/06/2026 → 01/01/2026 son exactamente 165 días antes.
    // Si el parser volviera a caer en 31/12/2025 daría 166.
    expect(getDaysRemaining('2026-01-01', HOY)).toBe(-165);
  });

  it('activas + vencidas suman el total (por vencer es subconjunto)', () => {
    const lista = [
      membresia({ id: 1, fechaFin: enDias(30) }),
      membresia({ id: 2, fechaFin: enDias(2) }),
      membresia({ id: 3, fechaFin: enDias(-3) }),
    ];

    const c = calcularContadores(lista, HOY);
    expect(c.activas + c.vencidas).toBe(c.todas);
    // Por vencer es un subconjunto de activas, no un estado aparte
    expect(c.porVencer).toBeLessThanOrEqual(c.activas);
  });
});

describe('aplicarFiltrosMembresias', () => {
  const lista = [
    membresia({ id: 1, clienteNombre: 'Ana Gómez', clienteDni: '30111222', tipoMembresiaNombre: 'Mensual', fechaFin: enDias(30) }),
    membresia({ id: 2, clienteNombre: 'Bruno Díaz', clienteDni: '28444555', tipoMembresiaNombre: 'Trimestral', fechaFin: enDias(2) }),
    membresia({ id: 3, clienteNombre: 'Carla Ruiz', clienteDni: '27333666', tipoMembresiaNombre: 'Mensual', fechaFin: enDias(-4) }),
  ];

  it('filtra por Activas incluyendo las que están por vencer', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: '',
      estado: 'Activas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    // id 1 (30d) e id 2 (2d) siguen vigentes; id 3 está vencida
    expect(r.map((m) => m.id)).toEqual([2, 1]);
  });

  it('con el toggle venceProximo devuelve solo las por vencer', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: '',
      estado: 'Activas',
      venceProximo: true,
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r.map((m) => m.id)).toEqual([2]);
  });

  it('el toggle venceProximo no incluye las ya vencidas', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: '',
      estado: 'Todas',
      venceProximo: true,
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r.map((m) => m.id)).toEqual([2]);
  });

  it('filtra por estado Vencidas', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: '',
      estado: 'Vencidas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r.map((m) => m.id)).toEqual([3]);
  });

  it('con estado Todas devuelve todas', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: '',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r).toHaveLength(3);
  });

  it('busca por nombre de cliente, case-insensitive', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: 'bruno',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r.map((m) => m.id)).toEqual([2]);
  });

  it('busca por DNI (fragmento parcial)', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: '4455',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r.map((m) => m.id)).toEqual([2]);
  });

  it('el email ya no matchea', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: 'carla@test.com',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r).toHaveLength(0);
  });

  it('no rompe la búsqueda cuando el DNI es undefined (backend viejo)', () => {
    const sinDni = [
      membresia({ id: 1, clienteNombre: 'Ana Gómez', clienteDni: undefined }),
    ];
    const r = aplicarFiltrosMembresias(sinDni, {
      search: 'ana',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r.map((m) => m.id)).toEqual([1]);
  });

  it('busca por plan', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: 'trimestral',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r.map((m) => m.id)).toEqual([2]);
  });

  it('devuelve vacío si nada coincide', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: 'zzzz',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r).toHaveLength(0);
  });

  it('combina búsqueda + estado', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: 'mensual',
      estado: 'Activas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r.map((m) => m.id)).toEqual([1]);
  });

  it('ordena por fecha de vencimiento ascendente', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: '',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'asc',
      now: HOY,
    });
    // 3 (hace 4d) → 2 (en 2d) → 1 (en 30d)
    expect(r.map((m) => m.id)).toEqual([3, 2, 1]);
  });

  it('ordena por fecha de vencimiento descendente', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: '',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'desc',
      now: HOY,
    });
    expect(r.map((m) => m.id)).toEqual([1, 2, 3]);
  });

  it('ordena por nombre de cliente ascendente', () => {
    const r = aplicarFiltrosMembresias(lista, {
      search: '',
      estado: 'Todas',
      ordenPor: 'clienteNombre',
      ordenDir: 'asc',
      now: HOY,
    });
    expect(r.map((m) => m.clienteNombre)).toEqual([
      'Ana Gómez',
      'Bruno Díaz',
      'Carla Ruiz',
    ]);
  });

  it('ordena por plan sin diferenciar mayúsculas', () => {
    const r = aplicarFiltrosMembresias(
      [
        membresia({ id: 1, tipoMembresiaNombre: 'anual' }),
        membresia({ id: 2, tipoMembresiaNombre: 'Mensual' }),
        membresia({ id: 3, tipoMembresiaNombre: 'DIARIO' }),
      ],
      {
        search: '',
        estado: 'Todas',
        ordenPor: 'tipoMembresiaNombre',
        ordenDir: 'asc',
        now: HOY,
      }
    );
    expect(r.map((m) => m.tipoMembresiaNombre)).toEqual(['anual', 'DIARIO', 'Mensual']);
  });

  it('no muta el array de entrada', () => {
    const original = [...lista];
    aplicarFiltrosMembresias(lista, {
      search: '',
      estado: 'Todas',
      ordenPor: 'fechaFin',
      ordenDir: 'desc',
      now: HOY,
    });
    expect(lista).toEqual(original);
  });
});

describe('paginarMembresias', () => {
  const items = Array.from({ length: 12 }, (_, i) => i + 1);

  it('devuelve la primera página', () => {
    const r = paginarMembresias(items, 1, 5);
    expect(r.visibles).toEqual([1, 2, 3, 4, 5]);
    expect(r.totalPaginas).toBe(3);
    expect(r.paginaActual).toBe(1);
  });

  it('devuelve la última página parcial', () => {
    const r = paginarMembresias(items, 3, 5);
    expect(r.visibles).toEqual([11, 12]);
  });

  it('devuelve vacío para lista vacía con una sola página', () => {
    const r = paginarMembresias([], 1, 5);
    expect(r.visibles).toEqual([]);
    expect(r.totalPaginas).toBe(1);
  });

  it('clampea una página fuera de rango hacia la última', () => {
    const r = paginarMembresias(items, 99, 5);
    expect(r.paginaActual).toBe(3);
  });

  it('clampea una página menor a 1', () => {
    const r = paginarMembresias(items, 0, 5);
    expect(r.paginaActual).toBe(1);
  });
});
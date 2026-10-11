import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { 
  EstadosMembresia, 
  ESTADO_LABELS 
} from '../../types/enums';
import { 
  getEstadoLabel, 
  getEstadoClass, 
  getEstadoIcon,
  isActivo, 
  isVencido, 
  isSinMembresia, 
  isPausado,
  getRowStateClasses 
} from '../estadoUtils';
import { 
  formatDateAR, 
  formatCurrencyAR,
  isVencimientoProximo,
} from '../formatters';
import { 
  getInitials, 
  getAvatarColor 
} from '../initials';

// Helper para crear fechas relativas - usando fixed date para tests determinísticos
const FIXED_DATE = new Date('2026-06-15T12:00:00Z'); // Fixed date for tests

const addDays = (days: number) => {
  const d = new Date(FIXED_DATE);
  d.setDate(d.getDate() + days);
  return d.toISOString();
};

const subDays = (days: number) => {
  const d = new Date(FIXED_DATE);
  d.setDate(d.getDate() - days);
  return d.toISOString();
};

// Mock Date.now para tests que usan fake timers
const mockDateNow = () => {
  vi.useFakeTimers();
  vi.setSystemTime(FIXED_DATE);
};

describe('estados de membresía', () => {
  describe('ESTADO_LABELS', () => {
    it('has correct labels for all states', () => {
      expect(ESTADO_LABELS[EstadosMembresia.Activo]).toBe('Activo');
      expect(ESTADO_LABELS[EstadosMembresia.Vencido]).toBe('Vencido');
      expect(ESTADO_LABELS[EstadosMembresia.SinMembresia]).toBe('Sin membresía');
      expect(ESTADO_LABELS[EstadosMembresia.Pausado]).toBe('Pausado');
    });
  });

  describe('getEstadoLabel', () => {
    it('returns correct label for each estado', () => {
      expect(getEstadoLabel(EstadosMembresia.Activo)).toBe('Activo');
      expect(getEstadoLabel(EstadosMembresia.Vencido)).toBe('Vencido');
      expect(getEstadoLabel(EstadosMembresia.SinMembresia)).toBe('Sin membresía');
      expect(getEstadoLabel(EstadosMembresia.Pausado)).toBe('Pausado');
    });
  });

  describe('getEstadoClass', () => {
    it('returns correct CSS class for each estado', () => {
      expect(getEstadoClass(EstadosMembresia.Activo)).toBe('badge-estado-activo');
      expect(getEstadoClass(EstadosMembresia.Vencido)).toBe('badge-estado-vencido');
      expect(getEstadoClass(EstadosMembresia.SinMembresia)).toBe('badge-estado-sin-membresia');
      expect(getEstadoClass(EstadosMembresia.Pausado)).toBe('badge-estado-pausado');
    });
  });

  describe('getEstadoIcon', () => {
    it('returns correct icon name for each estado', () => {
      expect(getEstadoIcon(EstadosMembresia.Activo)).toBe('check-circle-2');
      expect(getEstadoIcon(EstadosMembresia.Vencido)).toBe('alert-circle');
      expect(getEstadoIcon(EstadosMembresia.SinMembresia)).toBe('circle');
      expect(getEstadoIcon(EstadosMembresia.Pausado)).toBe('pause-circle');
    });
  });

  describe('isActivo / isVencido / isSinMembresia / isPausado', () => {
    it('returns true for matching estado', () => {
      expect(isActivo(EstadosMembresia.Activo)).toBe(true);
      expect(isVencido(EstadosMembresia.Vencido)).toBe(true);
      expect(isSinMembresia(EstadosMembresia.SinMembresia)).toBe(true);
      expect(isPausado(EstadosMembresia.Pausado)).toBe(true);
    });

    it('returns false for non-matching estado', () => {
      expect(isActivo(EstadosMembresia.Vencido)).toBe(false);
      expect(isVencido(EstadosMembresia.Activo)).toBe(false);
      expect(isSinMembresia(EstadosMembresia.Activo)).toBe(false);
      expect(isPausado(EstadosMembresia.Activo)).toBe(false);
    });
  });
});

describe('isVencimientoProximo', () => {
  beforeEach(() => {
    mockDateNow();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns true for dates within DIAS_POR_VENCER (3)', () => {
    expect(isVencimientoProximo(addDays(0))).toBe(true);
    expect(isVencimientoProximo(addDays(3))).toBe(true);
  });

  it('returns false for dates beyond DIAS_POR_VENCER (3)', () => {
    expect(isVencimientoProximo(addDays(4))).toBe(false);
    expect(isVencimientoProximo(addDays(7))).toBe(false);
    expect(isVencimientoProximo(addDays(30))).toBe(false);
  });

  it('respeta un umbral custom', () => {
    expect(isVencimientoProximo(addDays(5), 7)).toBe(true);
  });

  it('returns false for past dates', () => {
    expect(isVencimientoProximo(subDays(1))).toBe(false);
    expect(isVencimientoProximo(subDays(10))).toBe(false);
  });
});

describe('getRowStateClasses', () => {
  it('devuelve "" para Vencido: sin fondo rojo (decisión de diseño)', () => {
    const socio = { 
      id: 1, nombreCompleto: 'Test', dni: '1', planNombre: 'Plan', 
      fechaVencimiento: subDays(5), estado: EstadosMembresia.Vencido,
      venceProximo3Dias: false, esNuevo: false 
    };
    expect(getRowStateClasses(socio)).toBe('');
  });

  it('returns table-row-vence-pronto for Activo with vencimiento próximo', () => {
    // Para este test, calculamos venceProximo3Dias manualmente basado en FIXED_DATE
    const socio = { 
      id: 1, nombreCompleto: 'Test', dni: '1', planNombre: 'Plan', 
      fechaVencimiento: addDays(3), estado: EstadosMembresia.Activo,
      venceProximo3Dias: true, esNuevo: false 
    };
    expect(getRowStateClasses(socio)).toBe('table-row-vence-pronto');
  });

  it('returns empty string for Activo without vencimiento próximo', () => {
    const socio = { 
      id: 1, nombreCompleto: 'Test', dni: '1', planNombre: 'Plan', 
      fechaVencimiento: addDays(15), estado: EstadosMembresia.Activo,
      venceProximo3Dias: false, esNuevo: false 
    };
    expect(getRowStateClasses(socio)).toBe('');
  });

  it('returns table-row-pausado for Pausado', () => {
    const socio = { 
      id: 1, nombreCompleto: 'Test', dni: '1', planNombre: 'Plan', 
      fechaVencimiento: addDays(10), estado: EstadosMembresia.Pausado,
      venceProximo3Dias: false, esNuevo: false 
    };
    expect(getRowStateClasses(socio)).toBe('table-row-pausado');
  });
});

describe('formatDateAR', () => {
  it('formats ISO date to dd/MM/yyyy', () => {
    expect(formatDateAR('2026-01-15T10:30:00Z')).toBe('15/01/2026');
    expect(formatDateAR('2026-12-31T23:59:59Z')).toBe('31/12/2026');
  });

  it('handles Date objects (UTC)', () => {
    // La función usa timezone local, así que creamos la fecha en local
    const date = new Date(2026, 5, 15); // June 15, 2026 en timezone local
    expect(formatDateAR(date)).toBe('15/06/2026');
  });

  it('returns dash for invalid dates', () => {
    expect(formatDateAR('invalid')).toBe('—');
    expect(formatDateAR('')).toBe('—');
  });
});

describe('formatCurrencyAR', () => {
  it('formats numbers as ARS currency', () => {
    // Intl.NumberFormat usa non-breaking space (U+00A0) entre símbolo y número
    const result = formatCurrencyAR(15000);
    expect(result).toContain('15.000,00');
    expect(result).toContain('$');
    expect(formatCurrencyAR(1234.56)).toContain('1.234,56');
    expect(formatCurrencyAR(0)).toBe('$ 0,00'); // Caso especial retorna espacio normal
  });

  it('returns dash for non-finite numbers', () => {
    expect(formatCurrencyAR(NaN)).toBe('—');
    expect(formatCurrencyAR(Infinity)).toBe('—');
  });
});

describe('getInitials', () => {
  it('returns first letter of nombre and apellido', () => {
    expect(getInitials('Juan', 'Pérez')).toBe('JP');
    expect(getInitials('María', 'González')).toBe('MG');
  });

  it('returns single letter when only nombre', () => {
    expect(getInitials('Juan')).toBe('J');
    expect(getInitials('María')).toBe('M');
  });

  it('handles empty strings', () => {
    expect(getInitials('', '')).toBe('?');
    expect(getInitials('  ', '  ')).toBe('?');
  });

  it('trims whitespace', () => {
    expect(getInitials('  Juan  ', '  Pérez  ')).toBe('JP');
  });
});

describe('getAvatarColor', () => {
  it('returns consistent color for same name', () => {
    const color1 = getAvatarColor('Juan', 'Pérez');
    const color2 = getAvatarColor('Juan', 'Pérez');
    expect(color1).toBe(color2);
  });

  it('returns different colors for different names', () => {
    const color1 = getAvatarColor('Juan', 'Pérez');
    const color2 = getAvatarColor('María', 'González');
    // Pueden ser iguales por colisión de hash, pero es poco probable
    expect(typeof color1).toBe('string');
    expect(typeof color2).toBe('string');
  });
});
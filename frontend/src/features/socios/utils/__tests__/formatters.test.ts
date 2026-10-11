import { describe, it, expect } from 'vitest';
import {
  parseFechaLocal,
  formatDateAR,
  formatDateTimeAR,
  getDaysRemaining,
  getEstadoTiempoTexto,
  isVencimientoProximo,
  venceEnDias,
  getMonthKey,
  DIAS_POR_VENCER,
} from '../formatters';

const HOY = new Date(2026, 5, 15, 12, 0, 0); // 15/06/2026 12:00 local

describe('parseFechaLocal', () => {
  it('interpreta un string date-only como fecha LOCAL, no UTC', () => {
    // Este es el bug: new Date('2026-01-01') es medianoche UTC y en
    // Argentina (UTC-3) cae en 31/12/2025.
    const d = parseFechaLocal('2026-01-01');

    expect(d).not.toBeNull();
    expect(d!.getFullYear()).toBe(2026);
    expect(d!.getMonth()).toBe(0);
    expect(d!.getDate()).toBe(1);
  });

  it('no corre el primer día del año al año anterior', () => {
    expect(formatDateAR('2026-01-01')).toBe('01/01/2026');
  });

  it('no corre el último día del año', () => {
    expect(formatDateAR('2026-12-31')).toBe('31/12/2026');
  });

  it('preserva una fecha de mitad de año', () => {
    expect(formatDateAR('2026-06-23')).toBe('23/06/2026');
  });

  it('parsea un string con hora sin tocarlo', () => {
    const d = parseFechaLocal('2026-06-23T10:30:00');
    expect(d!.getFullYear()).toBe(2026);
    expect(d!.getDate()).toBe(23);
    expect(d!.getHours()).toBe(10);
  });

  it('acepta un objeto Date', () => {
    const d = parseFechaLocal(HOY);
    expect(d!.getTime()).toBe(HOY.getTime());
  });

  it('devuelve null para una fecha imposible', () => {
    expect(parseFechaLocal('2026-02-31')).toBeNull();
  });

  it('devuelve null para basura', () => {
    expect(parseFechaLocal('no-es-una-fecha')).toBeNull();
  });

  it('devuelve null para un Date inválido', () => {
    expect(parseFechaLocal(new Date('nope'))).toBeNull();
  });
});

describe('formatDateAR', () => {
  it('formatea en dd/MM/yyyy', () => {
    expect(formatDateAR('2026-06-23')).toBe('23/06/2026');
  });

  it('devuelve — para valores inválidos', () => {
    expect(formatDateAR('basura')).toBe('—');
    expect(formatDateAR('')).toBe('—');
  });
});

describe('formatDateTimeAR', () => {
  it('incluye la hora', () => {
    expect(formatDateTimeAR('2026-06-23T14:30:00')).toMatch(
      /23\/06\/2026/
    );
  });
});

describe('getDaysRemaining', () => {
  it('devuelve 0 si vence hoy', () => {
    expect(getDaysRemaining('2026-06-15', HOY)).toBe(0);
  });

  it('devuelve un número positivo si vence en el futuro', () => {
    expect(getDaysRemaining('2026-06-23', HOY)).toBe(8);
  });

  it('devuelve un número negativo si ya venció', () => {
    expect(getDaysRemaining('2026-06-10', HOY)).toBe(-5);
  });

  it('cuenta la distancia de calendario exacta al primer día del año', () => {
    // 15/06/2026 → 01/01/2026 son exactamente 165 días.
    // Si el parser cayera en 31/12/2025 daría 166.
    expect(getDaysRemaining('2026-01-01', HOY)).toBe(-165);
  });

  it('devuelve null para fecha inválida', () => {
    expect(getDaysRemaining('basura', HOY)).toBeNull();
  });
});

describe('getEstadoTiempoTexto', () => {
  it('dice "Vence hoy"', () => {
    expect(getEstadoTiempoTexto('2026-06-15', HOY)).toBe('Vence hoy');
  });

  it('usa singular para 1 día restante', () => {
    expect(getEstadoTiempoTexto('2026-06-16', HOY)).toBe('1 día restante');
  });

  it('indica días restantes en plural', () => {
    expect(getEstadoTiempoTexto('2026-06-20', HOY)).toBe('5 días restantes');
  });

  it('indica cuánto venció', () => {
    expect(getEstadoTiempoTexto('2026-06-12', HOY)).toBe('Vencido hace 3 días');
  });

  it('usa singular para 1 día vencido', () => {
    expect(getEstadoTiempoTexto('2026-06-14', HOY)).toBe('Vencido hace 1 día');
  });

  it('devuelve vacío para fecha inválida', () => {
    expect(getEstadoTiempoTexto('basura', HOY)).toBe('');
  });
});

describe('isVencimientoProximo', () => {
  it('true si vence dentro de 7 días', () => {
    expect(isVencimientoProximo('2026-06-20', 7, HOY)).toBe(true);
  });

  it('true si vence en exactamente 7 días', () => {
    expect(isVencimientoProximo('2026-06-22', 7, HOY)).toBe(true);
  });

  it('false si vence en más de 7 días', () => {
    expect(isVencimientoProximo('2026-06-23', 7, HOY)).toBe(false);
  });

  it('false si ya venció', () => {
    expect(isVencimientoProximo('2026-06-10', 7, HOY)).toBe(false);
  });
});

describe('venceEnDias', () => {
  it('respeta el umbral custom', () => {
    expect(venceEnDias('2026-06-18', 3, HOY)).toBe(true);
    expect(venceEnDias('2026-06-18', 2, HOY)).toBe(false);
  });
});

describe('DIAS_POR_VENCER', () => {
  it('es 3 días', () => {
    expect(DIAS_POR_VENCER).toBe(3);
  });

  it('el default de isVencimientoProximo usa ese umbral', () => {
    expect(isVencimientoProximo('2026-06-18', undefined, HOY)).toBe(true); // +3
    expect(isVencimientoProximo('2026-06-19', undefined, HOY)).toBe(false); // +4
  });

  it('el default de venceEnDias usa ese umbral', () => {
    expect(venceEnDias('2026-06-18', undefined, HOY)).toBe(true);
    expect(venceEnDias('2026-06-19', undefined, HOY)).toBe(false);
  });
});

describe('getMonthKey', () => {
  it('devuelve YYYY-MM para una fecha date-only', () => {
    expect(getMonthKey('2026-06-15', HOY)).toBe('2026-06');
  });

  it('no corre el último día del mes al mes siguiente (bug de toISOString)', () => {
    // new Date('2026-06-30').toISOString() en UTC-3 puede dar '2026-07-01'
    expect(getMonthKey('2026-06-30', HOY)).toBe('2026-06');
  });

  it('no corre el último día del año', () => {
    expect(getMonthKey('2026-12-31', HOY)).toBe('2026-12');
  });

  it('no corre el primer día del año al anterior', () => {
    expect(getMonthKey('2026-01-01', HOY)).toBe('2026-01');
  });

  it('respeta una fecha con hora del último día del mes', () => {
    expect(getMonthKey('2026-06-30T23:30:00', HOY)).toBe('2026-06');
  });

  it('cae a now si la fecha es inválida', () => {
    expect(getMonthKey('basura', HOY)).toBe('2026-06');
  });
});
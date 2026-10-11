import { describe, expect, it } from 'vitest';
import type { Pago } from '@/types/pago';
import {
  SIN_TIPO,
  agruparPorTipo,
  bucketizar,
  getDayKey,
  getMonthKey,
  getWeekKey,
  rankingPorRevenue,
} from '../estadisticas';

/** Factory de pagos con defaults sensatos para no repetir el shape completo. */
function pago(overrides: Partial<Pago> = {}): Pago {
  return {
    id: 1,
    clienteId: 1,
    membresiaId: 1,
    metodoPagoId: 1,
    fechaPago: '2026-10-11T15:00:00Z',
    monto: 10000,
    descripcion: '',
    estado: 'Completado',
    membresiaTipo: 'Mensual',
    ...overrides,
  };
}

// domingo 2026-10-11 12:00 LOCAL (mediodía: lejos de la frontera de medianoche)
const NOW = new Date(2026, 9, 11, 12, 0, 0);

describe('getDayKey / getWeekKey / getMonthKey', () => {
  it('getDayKey formatea YYYY-MM-DD en hora local', () => {
    expect(getDayKey(new Date(2026, 9, 11))).toBe('2026-10-11');
    expect(getDayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('getDayKey usa el día LOCAL, nunca el día UTC (frontera ART)', () => {
    // 2026-10-12T02:00:00Z = 2026-10-11 23:00 en Argentina (UTC-3)
    const fecha = new Date('2026-10-12T02:00:00Z');
    expect(getDayKey(fecha)).toBe('2026-10-11');
    expect(getDayKey(fecha)).not.toBe('2026-10-12');
  });

  it('getMonthKey formatea YYYY-MM en hora local', () => {
    expect(getMonthKey(new Date(2026, 9, 11))).toBe('2026-10');
    expect(getMonthKey(new Date(2026, 0, 1))).toBe('2026-01');
  });

  it('getWeekKey genera clave ISO con la semana arrancando lunes', () => {
    // 2026-10-11 es domingo → pertenece a la semana del lunes 2026-10-05
    expect(getWeekKey(new Date(2026, 9, 11))).toBe('2026-W41');
    expect(getWeekKey(new Date(2026, 9, 5))).toBe('2026-W41');
    expect(getWeekKey(new Date(2026, 9, 4))).toBe('2026-W40');
    // 1 de enero de 2026 (jueves) cae en la semana ISO 1 de 2026
    expect(getWeekKey(new Date(2026, 0, 1))).toBe('2026-W01');
  });
});

describe('bucketizar', () => {
  it('mes → 30 buckets diarios contiguos, de hoy−29 a hoy', () => {
    const buckets = bucketizar([], NOW, 'mes');
    expect(buckets).toHaveLength(30);
    expect(buckets[0].key).toBe('2026-09-12');
    expect(buckets[29].key).toBe('2026-10-11');
    expect(buckets[29].label).toBe('11 oct');

    const claves = buckets.map((b) => b.key);
    expect(new Set(claves).size).toBe(30); // sin solape
  });

  it('3m → 13 buckets semanales (etiqueta de día)', () => {
    const buckets = bucketizar([], NOW, '3m');
    expect(buckets).toHaveLength(13);
    expect(buckets[0].key).toBe('2026-W29');
    expect(buckets[12].key).toBe('2026-W41');
    expect(buckets[12].label).toBe('5 oct');
  });

  it('6m → 6 buckets mensuales (etiqueta mes+año `oct 26`)', () => {
    const buckets = bucketizar([], NOW, '6m');
    expect(buckets).toHaveLength(6);
    expect(buckets[0].key).toBe('2026-05');
    expect(buckets[5].key).toBe('2026-10');
    expect(buckets[0].label).toBe('may 26');
    expect(buckets[5].label).toBe('oct 26');
  });

  it('año → 12 buckets mensuales desde hace 11 meses', () => {
    const buckets = bucketizar([], NOW, 'anio');
    expect(buckets).toHaveLength(12);
    expect(buckets[0].key).toBe('2025-11');
    expect(buckets[11].key).toBe('2026-10');
  });

  it('los buckets vacíos quedan en 0 (gaps explícitos, nunca omitidos)', () => {
    const buckets = bucketizar([], NOW, 'mes');
    expect(buckets.every((b) => b.count === 0)).toBe(true);
  });

  it('solo suma pagos Completado', () => {
    const pagos = [
      pago({ id: 1, fechaPago: '2026-10-11T15:00:00Z', estado: 'Completado' }),
      pago({ id: 2, fechaPago: '2026-10-11T16:00:00Z', estado: 'Pendiente' }),
      pago({ id: 3, fechaPago: '2026-10-10T15:00:00Z', estado: 'Fallido' }),
      pago({ id: 4, fechaPago: '2026-10-10T15:00:00Z', estado: 'Condonado' }),
    ];
    const buckets = bucketizar(pagos, NOW, 'mes');
    const total = buckets.reduce((suma, b) => suma + b.count, 0);
    expect(total).toBe(1);
    expect(buckets.find((b) => b.key === '2026-10-11')?.count).toBe(1);
    expect(buckets.find((b) => b.key === '2026-10-10')?.count).toBe(0);
  });

  it('frontera ART: 2026-10-12T02:00Z cae el día 11 en Argentina', () => {
    const pagos = [pago({ id: 1, fechaPago: '2026-10-12T02:00:00Z' })];
    const buckets = bucketizar(pagos, NOW, 'mes');
    expect(buckets.find((b) => b.key === '2026-10-11')?.count).toBe(1);
    // El 12 de octubre no existe como bucket: hoy (11) es el último del rango rodante.
    expect(buckets.some((b) => b.key === '2026-10-12')).toBe(false);
  });

  it('límite superior EXCLUSIVO: la medianoche de mañana no cuenta', () => {
    // 2026-10-12T03:00:00Z = 2026-10-12 00:00 ART = `fin` del rango (exclusivo)
    const dentro = pago({ id: 1, fechaPago: '2026-10-12T02:59:59Z' });
    const afuera = pago({ id: 2, fechaPago: '2026-10-12T03:00:00Z' });
    const buckets = bucketizar([dentro, afuera], NOW, 'mes');
    const total = buckets.reduce((suma, b) => suma + b.count, 0);
    expect(total).toBe(1);
    expect(buckets.find((b) => b.key === '2026-10-11')?.count).toBe(1);
  });

  it('ignora pagos fuera del rango rodante', () => {
    const viejo = pago({ id: 1, fechaPago: '2020-01-15T15:00:00Z' });
    const buckets = bucketizar([viejo], NOW, 'mes');
    expect(buckets.reduce((suma, b) => suma + b.count, 0)).toBe(0);
  });
});

describe('agruparPorTipo', () => {
  it('arma la matriz bucket × tipo con las cantidades', () => {
    const pagos = [
      pago({ id: 1, fechaPago: '2026-10-05T15:00:00Z', membresiaTipo: 'Mensual' }),
      pago({ id: 2, fechaPago: '2026-10-06T15:00:00Z', membresiaTipo: 'Anual' }),
      pago({ id: 3, fechaPago: '2026-10-05T16:00:00Z', membresiaTipo: 'Mensual' }),
    ];
    const { buckets, tipos } = agruparPorTipo(pagos, NOW, 'mes');

    expect(tipos).toEqual(['Mensual', 'Anual']); // conocidos primero
    const dia05 = buckets.find((b) => b.key === '2026-10-05');
    expect(dia05?.Mensual).toBe(2);
    expect(buckets.find((b) => b.key === '2026-10-06')?.Anual).toBe(1);
    expect(buckets.find((b) => b.key === '2026-10-11')?.Mensual).toBe(0);
  });

  it('asigna pagos sin membresiaTipo (o vacío) a "Sin tipo"', () => {
    const pagos = [
      pago({ id: 1, fechaPago: '2026-10-10T15:00:00Z', membresiaTipo: undefined }),
      pago({ id: 2, fechaPago: '2026-10-11T15:00:00Z', membresiaTipo: '   ' }),
      pago({ id: 3, fechaPago: '2026-10-11T16:00:00Z', membresiaTipo: 'Mensual' }),
    ];
    const { buckets, tipos } = agruparPorTipo(pagos, NOW, 'mes');

    expect(tipos).toEqual(['Mensual', SIN_TIPO]);
    const totalSinTipo = buckets.reduce((suma, b) => suma + (b[SIN_TIPO] as number), 0);
    expect(totalSinTipo).toBe(2);
  });

  it('ordena: conocidos → desconocidos (alfabético) → "Sin tipo" al final', () => {
    const pagos = [
      pago({ id: 1, fechaPago: '2026-10-11T15:00:00Z', membresiaTipo: 'VIP' }),
      pago({ id: 2, fechaPago: '2026-10-11T16:00:00Z', membresiaTipo: 'Mensual' }),
      pago({ id: 3, fechaPago: '2026-10-11T17:00:00Z', membresiaTipo: 'Anual' }),
      pago({ id: 4, fechaPago: '2026-10-11T18:00:00Z', membresiaTipo: undefined }),
    ];
    const { tipos } = agruparPorTipo(pagos, NOW, 'mes');
    expect(tipos).toEqual(['Mensual', 'Anual', 'VIP', SIN_TIPO]);
  });

  it('la suma de segmentos por bucket coincide con el total de bucketizar', () => {
    const pagos = [
      pago({ id: 1, fechaPago: '2026-09-20T15:00:00Z', membresiaTipo: 'Mensual' }),
      pago({ id: 2, fechaPago: '2026-10-05T15:00:00Z', membresiaTipo: 'Anual' }),
      pago({ id: 3, fechaPago: '2026-10-05T16:00:00Z', membresiaTipo: 'Mensual' }),
      pago({ id: 4, fechaPago: '2026-10-11T15:00:00Z', membresiaTipo: 'Diario' }),
      pago({ id: 5, fechaPago: '2026-10-11T16:00:00Z', estado: 'Pendiente' }),
    ];
    const rango = '6m';
    const { buckets } = agruparPorTipo(pagos, NOW, rango);
    const ventas = bucketizar(pagos, NOW, rango);

    for (const v of ventas) {
      const bucket = buckets.find((b) => b.key === v.key);
      expect(bucket).toBeDefined();
      if (!bucket) throw new Error(`Falta el bucket ${v.key}`);
      const suma = Object.entries(bucket)
        .filter(([clave]) => clave !== 'key' && clave !== 'label')
        .reduce((acc, [, valor]) => acc + (valor as number), 0);
      expect(suma).toBe(v.count);
    }
  });
});

describe('rankingPorRevenue', () => {
  it('ordena por revenue DESC e incluye la cantidad de ventas', () => {
    const pagos = [
      pago({ id: 1, monto: 10000, membresiaTipo: 'Mensual' }),
      pago({ id: 2, monto: 50000, membresiaTipo: 'Anual' }),
      pago({ id: 3, monto: 10000, membresiaTipo: 'Mensual' }),
    ];
    const ranking = rankingPorRevenue(pagos);

    expect(ranking).toHaveLength(2);
    expect(ranking[0]).toEqual({ tipo: 'Anual', revenue: 50000, cantidad: 1 });
    expect(ranking[1]).toEqual({ tipo: 'Mensual', revenue: 20000, cantidad: 2 });
  });

  it('desempata estable por nombre cuando el revenue es igual', () => {
    const pagos = [
      pago({ id: 1, monto: 10000, membresiaTipo: 'Anual' }),
      pago({ id: 2, monto: 10000, membresiaTipo: 'Mensual' }),
      pago({ id: 3, monto: 10000, membresiaTipo: 'Diario' }),
    ];
    const ranking = rankingPorRevenue(pagos);
    expect(ranking.map((r) => r.tipo)).toEqual(['Anual', 'Diario', 'Mensual']);
  });

  it('excluye Pendiente / Fallido / Condonado', () => {
    const pagos = [
      pago({ id: 1, monto: 100000, estado: 'Pendiente' }),
      pago({ id: 2, monto: 50000, estado: 'Fallido' }),
      pago({ id: 3, monto: 10000, estado: 'Condonado' }),
      pago({ id: 4, monto: 7000, membresiaTipo: 'Diario' }), // Completado
    ];
    const ranking = rankingPorRevenue(pagos);
    expect(ranking).toHaveLength(1);
    expect(ranking[0]).toEqual({ tipo: 'Diario', revenue: 7000, cantidad: 1 });
  });

  it('agrupa los pagos sin membresiaTipo bajo "Sin tipo"', () => {
    const pagos = [pago({ id: 1, monto: 15000, membresiaTipo: undefined })];
    const ranking = rankingPorRevenue(pagos);
    expect(ranking[0]?.tipo).toBe(SIN_TIPO);
    expect(ranking[0]?.revenue).toBe(15000);
  });
});
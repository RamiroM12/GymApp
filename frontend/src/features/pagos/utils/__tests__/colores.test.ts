import { describe, expect, it } from 'vitest';
import { paletaPorTipo } from '../colores';

/** Paleta de 6 slots: 5 tipos conocidos + 'Sin tipo' (gris, último token). */
const PALETA = ['#a', '#b', '#c', '#d', '#e', '#gris'];

describe('paletaPorTipo', () => {
  it('mapea cada tipo conocido a un color fijo por su orden conocido', () => {
    expect(
      paletaPorTipo(['Diario', 'Semanal', 'Mensual', 'Trimestral', 'Anual'], PALETA)
    ).toEqual({
      Diario: '#a',
      Semanal: '#b',
      Mensual: '#c',
      Trimestral: '#d',
      Anual: '#e',
    });
  });

  it('mantiene el MISMO color de un tipo aunque cambie el conjunto de tipos presentes', () => {
    const soloAnual = paletaPorTipo(['Anual'], PALETA);
    const conDiario = paletaPorTipo(['Diario', 'Anual'], PALETA);

    expect(soloAnual.Anual).toBe('#e');
    expect(conDiario.Anual).toBe('#e');
    expect(soloAnual.Anual).toBe(conDiario.Anual);

    // Y también al revés: 'Diario' no se corre por cambiar el set.
    expect(paletaPorTipo(['Diario'], PALETA).Diario).toBe('#a');
    expect(paletaPorTipo(['Mensual', 'Diario'], PALETA).Diario).toBe('#a');
  });

  it("mapea 'Sin tipo' al último token de la paleta (gris) sin importar el set", () => {
    const solo = paletaPorTipo(['Sin tipo'], PALETA);
    const conOtros = paletaPorTipo(['Sin tipo', 'Mensual'], PALETA);

    expect(solo['Sin tipo']).toBe('#gris');
    expect(conOtros['Sin tipo']).toBe('#gris');
    expect(conOtros.Mensual).toBe('#c');
  });

  it('asigna un color estable y determinista a tipos desconocidos (sin pisar el gris)', () => {
    const soloVip = paletaPorTipo(['VIP'], PALETA);
    const conOtro = paletaPorTipo(['VIP', 'Nocturno'], PALETA);

    // No cambia por la presencia de otros tipos.
    expect(soloVip.VIP).toBe(conOtro.VIP);
    // Queda dentro de los 5 slots de color y NUNCA toma el gris reservado.
    expect(PALETA.slice(0, 5)).toContain(soloVip.VIP);
    expect(soloVip.VIP).not.toBe('#gris');
  });

  it('devuelve un mapa vacío si no hay tipos', () => {
    expect(paletaPorTipo([], PALETA)).toEqual({});
  });

  it('devuelve un mapa vacío si la paleta está vacía', () => {
    expect(paletaPorTipo(['Diario', 'Anual'], [])).toEqual({});
  });
});

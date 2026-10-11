import { describe, it, expect } from 'vitest';
import { 
  DEFAULT_FILTERS, 
  getTotalPages, 
  getPaginationText 
} from '../../types/filters';
import { ClientesListResponse } from '../../types/filters';

describe('ClientesFilters types y helpers', () => {
  describe('DEFAULT_FILTERS', () => {
    it('has correct default values', () => {
      expect(DEFAULT_FILTERS.search).toBe('');
      expect(DEFAULT_FILTERS.estado).toBe('Activo');
      expect(DEFAULT_FILTERS.venceProximo3Dias).toBe(false);
      expect(DEFAULT_FILTERS.nuevosDelMes).toBe(false);
      expect(DEFAULT_FILTERS.orderBy).toBe('nombre');
      expect(DEFAULT_FILTERS.orderDir).toBe('asc');
      expect(DEFAULT_FILTERS.page).toBe(1);
      expect(DEFAULT_FILTERS.pageSize).toBe(20);
    });
  });

  describe('getTotalPages', () => {
    it('calculates total pages correctly', () => {
      const response: ClientesListResponse = {
        items: [],
        totalRegistros: 0,
        page: 1,
        pageSize: 25,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getTotalPages(response)).toBe(0);
    });

    it('returns 1 page for exactly pageSize items', () => {
      const response: ClientesListResponse = {
        items: [],
        totalRegistros: 25,
        page: 1,
        pageSize: 25,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getTotalPages(response)).toBe(1);
    });

    it('returns 2 pages for 26 items with pageSize 25', () => {
      const response: ClientesListResponse = {
        items: [],
        totalRegistros: 26,
        page: 1,
        pageSize: 25,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getTotalPages(response)).toBe(2);
    });

    it('returns 3 pages for 51 items with pageSize 25', () => {
      const response: ClientesListResponse = {
        items: [],
        totalRegistros: 51,
        page: 1,
        pageSize: 25,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getTotalPages(response)).toBe(3);
    });

    it('handles custom pageSize', () => {
      const response: ClientesListResponse = {
        items: [],
        totalRegistros: 100,
        page: 1,
        pageSize: 50,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getTotalPages(response)).toBe(2);
    });
  });

  describe('getPaginationText', () => {
    it('returns "No hay clientes" for empty results', () => {
      const response: ClientesListResponse = {
        items: [],
        totalRegistros: 0,
        page: 1,
        pageSize: 25,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getPaginationText(response)).toBe('No hay clientes');
    });

    it('shows correct range for first page', () => {
      const response: ClientesListResponse = {
        items: Array(25).fill(null),
        totalRegistros: 100,
        page: 1,
        pageSize: 25,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getPaginationText(response)).toBe('Mostrando 1 a 25 de 100 clientes');
    });

    it('shows correct range for middle page', () => {
      const response: ClientesListResponse = {
        items: Array(25).fill(null),
        totalRegistros: 100,
        page: 3,
        pageSize: 25,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getPaginationText(response)).toBe('Mostrando 51 a 75 de 100 clientes');
    });

    it('shows correct range for last partial page', () => {
      const response: ClientesListResponse = {
        items: Array(5).fill(null),
        totalRegistros: 55,
        page: 3,
        pageSize: 25,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getPaginationText(response)).toBe('Mostrando 51 a 55 de 55 clientes');
    });

    it('handles pageSize larger than total', () => {
      const response: ClientesListResponse = {
        items: Array(10).fill(null),
        totalRegistros: 10,
        page: 1,
        pageSize: 25,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
      expect(getPaginationText(response)).toBe('Mostrando 1 a 10 de 10 clientes');
    });
  });
});
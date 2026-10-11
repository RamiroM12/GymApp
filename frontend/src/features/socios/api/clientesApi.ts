import { api } from '@/shared/api/client';
import { 
  ClientesFilters, 
  ClientesListResponse, 
  ClienteDetail, 
  CreateClienteDto, 
  UpdateClienteDto 
} from '../types';
import { 
  validateClientesListResponse,
  validateClienteDetail,
  validateCreateCliente,
  validateUpdateCliente,
} from './schemas';

/**
 * Mapea filtros del frontend a parámetros del backend
 * El backend usa: page, pageSize, orderBy, orderDir, search, filtroEstado, filtroVenceProximo, filtroNuevos
 */
function mapFiltersToParams(filters: ClientesFilters): Record<string, string> {
  const params: Record<string, string> = {
    page: filters.page.toString(),
    pageSize: filters.pageSize.toString(),
    orderBy: filters.orderBy.charAt(0).toUpperCase() + filters.orderBy.slice(1), // nombre -> Nombre
    orderDir: filters.orderDir,
  };

  if (filters.search.trim()) {
    params.search = filters.search.trim();
  }

  // Mapear estado de tab a filtroEstado del backend
  if (filters.estado !== 'Todos') {
    params.filtroEstado = filters.estado;
  }

  if (filters.venceProximo3Dias) {
    params.filtroVenceProximo = 'true';
  }

  if (filters.nuevosDelMes) {
    params.filtroNuevos = 'true';
  }

  return params;
}

/**
 * Construye query string desde objeto de parámetros
 */
function buildQueryString(params: Record<string, string>): string {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, value);
    }
  });
  return searchParams.toString();
}

/**
 * API para gestión de clientes
 * Usa safeParse en boundary para validar respuesta del backend
 */
export const clientesApi = {
  /**
   * Obtiene lista paginada de clientes con filtros, búsqueda y ordenamiento
   * Valida respuesta con Zod
   */
  getAll: async (filters: ClientesFilters): Promise<ClientesListResponse> => {
    const params = mapFiltersToParams(filters);
    const queryString = buildQueryString(params);
    const url = `/Cliente/ObtenerSocios${queryString ? `?${queryString}` : ''}`;
    
    const response = await api.get(url);
    
    // Validar con Zod en boundary
    const result = validateClientesListResponse(response.data);
    
    if (!result.success) {
      console.error('[clientesApi.getAll] Validation failed:', result.error.format());
      // En desarrollo, lanzar error para detectar problemas temprano
      if (import.meta.env.DEV) {
        throw new Error(`Respuesta inválida del backend: ${result.error.message}`);
      }
      // En producción, retornar estructura vacía para no romper UI
      return {
        items: [],
        totalRegistros: 0,
        page: filters.page,
        pageSize: filters.pageSize,
        contadores: { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 },
      };
    }
    
    return result.data;
  },

  /**
   * Obtiene detalle completo de un cliente (perfil)
   * Combina GetById + GetEstado + Membresias + Pagos
   */
  getById: async (id: number): Promise<ClienteDetail> => {
    const [clienteRes, _estadoRes, membresiasRes, pagosRes] = await Promise.all([
      api.get(`/Cliente/GetById/${id}`),
      api.get(`/Cliente/GetEstado/${id}`),
      api.get(`/Membresias/GetById/${id}`),
      api.get(`/Pagos/GetPagosByCliente/${id}`),
    ]);

    const cliente = clienteRes.data;
    const membresias = membresiasRes.data;
    const pagos = pagosRes.data;

    // Construir ClienteDetail combinando datos
    const membresiaActiva = membresias.find((m: { activa: boolean }) => m.activa);
    // Orden lexicográfico: las fechas llegan como YYYY-MM-DD y ese formato
    // ordena igual que cronológicamente. new Date() las parsearía como UTC.
    const historialOrdenado = [...membresias].sort(
      (a: { fechaFin: string }, b: { fechaFin: string }) =>
        b.fechaFin.localeCompare(a.fechaFin)
    );

    const clienteDetail: ClienteDetail = {
      id: cliente.id,
      nombre: cliente.nombre,
      apellido: cliente.apellido,
      dni: cliente.dni || '',
      telefono: cliente.telefono || '',
      email: cliente.email || '',
      fechaRegistro: cliente.fechaRegistro,
      activo: cliente.activo,
      membresiaActual: membresiaActiva ? {
        id: membresiaActiva.id,
        tipoMembresiaId: membresiaActiva.tipoMembresiaId,
        tipoMembresiaNombre: membresiaActiva.tipoMembresiaNombre,
        fechaInicio: membresiaActiva.fechaInicio,
        fechaFin: membresiaActiva.fechaFin,
        activa: membresiaActiva.activa,
        duracionDias: membresiaActiva.duracionDias ?? 0,
        precio: membresiaActiva.precio ?? 0,
      } : undefined,
      historialMembresias: historialOrdenado.map((m: any) => ({
        id: m.id,
        tipoMembresiaId: m.tipoMembresiaId,
        tipoMembresiaNombre: m.tipoMembresiaNombre,
        fechaInicio: m.fechaInicio,
        fechaFin: m.fechaFin,
        activa: m.activa,
        duracionDias: m.duracionDias ?? 0,
        precio: m.precio ?? 0,
      })),
      pagos: pagos.map((p: any) => ({
        id: p.id,
        fechaPago: p.fechaPago,
        monto: p.monto,
        metodoPago: p.metodoPagoNombre || p.metodoPago || 'N/A',
        estado: p.estado,
        descripcion: p.descripcion,
        motivoFallo: p.motivoFallo,
      })),
    };

    // Validar estructura
    const result = validateClienteDetail(clienteDetail);
    
    if (!result.success) {
      console.error('[clientesApi.getById] Validation failed:', result.error.format());
      if (import.meta.env.DEV) {
        throw new Error(`Respuesta inválida del backend: ${result.error.message}`);
      }
    }
    
    return clienteDetail;
  },

  /**
   * Crea un nuevo cliente (alta rápida)
   */
  create: async (data: CreateClienteDto): Promise<ClienteDetail> => {
    // Validar input antes de enviar
    const inputValidation = validateCreateCliente(data);
    if (!inputValidation.success) {
      throw new Error(`Datos inválidos: ${inputValidation.error.message}`);
    }

    const response = await api.post('/Cliente/CreateCliente', inputValidation.data);
    
    // El backend retorna ClienteDto, necesitamos obtener el detalle completo
    return clientesApi.getById(response.data.id);
  },

  /**
   * Actualiza un cliente existente
   */
  update: async (id: number, data: UpdateClienteDto): Promise<void> => {
    const inputValidation = validateUpdateCliente(data);
    if (!inputValidation.success) {
      throw new Error(`Datos inválidos: ${inputValidation.error.message}`);
    }

    await api.put(`/Cliente/UpdateCliente/${id}`, inputValidation.data);
  },

  /**
   * Desactiva un cliente (baja lógica)
   */
  desactivate: async (id: number): Promise<void> => {
    await api.put(`/Cliente/DesactivateCliente/${id}`);
  },

  /**
   * Activa un cliente
   */
  activate: async (id: number): Promise<void> => {
    await api.put(`/Cliente/ActivateCliente/${id}`);
  },

  /**
   * Registra un pago para un cliente (renovación o pago suelto)
   */
  registrarPago: async (data: {
    clienteId: number;
    tipoMembresiaId: number;
    metodoPagoId: number;
    monto: number;
    descripcion?: string;
  }): Promise<{ success: boolean; mensaje: string }> => {
    const response = await api.post('/Automatizacion/ComprarMembresia', data);
    return response.data;
  },

  /**
   * Reintenta un pago fallido
   */
  reintentarPago: async (pagoId: number): Promise<{ success: boolean; mensaje: string }> => {
    const response = await api.post(`/Pagos/Reintentar/${pagoId}`);
    return response.data;
  },

  /**
   * Condona un pago fallido
   */
  condonarPago: async (pagoId: number): Promise<{ success: boolean; mensaje: string }> => {
    const response = await api.post(`/Pagos/Condonar/${pagoId}`);
    return response.data;
  },
};

/**
 * Hook helper para invalidar queries (usar con TanStack Query)
 */
export const clientesApiKeys = {
  all: ['clientes'] as const,
  list: (filters: ClientesFilters) => ['clientes', 'list', filters] as const,
  detail: (id: number) => ['clientes', 'detail', id] as const,
};
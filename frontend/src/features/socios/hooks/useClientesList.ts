import { 
  useQuery, 
  useMutation, 
  useQueryClient, 
  keepPreviousData 
} from '@tanstack/react-query';
import { clientesApi, clientesApiKeys } from '../api';
import { ClientesFilters, CreateClienteDto, UpdateClienteDto } from '../types';

/**
 * Hook para obtener lista de clientes con TanStack Query
 * Incluye: paginación, búsqueda, filtros, ordenamiento
 * Usa keepPreviousData para transiciones suaves entre páginas/filtros
 */
export function useClientesList(filters: ClientesFilters) {
  return useQuery({
    queryKey: clientesApiKeys.list(filters),
    queryFn: () => clientesApi.getAll(filters),
    placeholderData: keepPreviousData, // Mantiene datos previos mientras carga
    staleTime: 30_000, // 30 segundos - datos frescos por 30s
    gcTime: 5 * 60 * 1000, // 5 minutos en cache
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook para obtener detalle de un cliente (perfil)
 */
export function useClienteDetail(id: number | null, enabled: boolean = true) {
  return useQuery({
    queryKey: clientesApiKeys.detail(id ?? 0),
    queryFn: () => clientesApi.getById(id!),
    enabled: enabled && id !== null && id > 0,
    staleTime: 60_000,
    gcTime: 10 * 60 * 1000,
    retry: 1,
  });
}

/**
 * Hook para crear cliente
 * Invalida lista de clientes al éxito
 */
export function useCreateCliente() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateClienteDto) => clientesApi.create(data),
    onSuccess: () => {
      // Invalidar todas las queries de lista
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.all });
    },
  });
}

/**
 * Hook para actualizar cliente
 */
export function useUpdateCliente() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateClienteDto }) => 
      clientesApi.update(id, data),
    onSuccess: (_, { id }) => {
      // Invalidar detalle y lista
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.all });
    },
  });
}

/**
 * Hook para desactivar/activar cliente
 */
export function useToggleClienteActivo() {
  const queryClient = useQueryClient();

  const desactivate = useMutation({
    mutationFn: (id: number) => clientesApi.desactivate(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.all });
    },
  });

  const activate = useMutation({
    mutationFn: (id: number) => clientesApi.activate(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.all });
    },
  });

  return { desactivate, activate };
}

/**
 * Hook para registrar pago
 */
export function useRegistrarPago() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      clienteId: number;
      tipoMembresiaId: number;
      metodoPagoId: number;
      monto: number;
      descripcion?: string;
    }) => clientesApi.registrarPago(data),
    onSuccess: (_, { clienteId }) => {
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.detail(clienteId) });
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.all });
    },
  });
}

/**
 * Hook para reintentar pago
 */
export function useReintentarPago() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (pagoId: number) => clientesApi.reintentarPago(pagoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.all });
    },
  });
}

/**
 * Hook para condonar pago
 */
export function useCondonarPago() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (pagoId: number) => clientesApi.condonarPago(pagoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: clientesApiKeys.all });
    },
  });
}
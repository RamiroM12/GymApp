import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, CreditCard, DollarSign, AlertCircle,
  RotateCcw, MinusCircle, Calendar, Edit, X
} from 'lucide-react';
import { 
  useClienteDetail, 
  useUpdateCliente,
  useRegistrarPago, 
  useReintentarPago, 
  useCondonarPago 
} from '../hooks';
import { UpdateClienteDto } from '../types';
import { EstadoBadge } from '../components/ui/Badge';
import { formatDateAR, formatCurrencyAR, formatDateTimeAR, formatEstadoPago, getDaysRemaining } from '../utils/formatters';
import { calcularEstadoMembresia } from '../utils/membresiaEstado';
import { cn } from '@/shared/utils/cn';

/**
 * Perfil completo del socio
 * - Header: avatar, nombre, DNI, badge estado
 * - Tarjetas resumen: Plan, Vencimiento, Estado de pago
 * - Botones acción: Registrar pago, Renovar plan
 * - Pestañas: Membresía, Pagos (con motivo fallido + reintentar/condonar)
 * - Tablet-friendly: botones grandes, sin hover dependency
 */
export function SocioProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const socioId = id ? parseInt(id, 10) : null;
  
  const [activeTab, setActiveTab] = useState<'membresia' | 'pagos'>('membresia');
  const [showPagoModal, setShowPagoModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [pagoError, setPagoError] = useState('');

  // Fetch cliente detail
  const { data: cliente, isLoading, error, refetch } = useClienteDetail(socioId, !!socioId);
  
  // Mutations
  const registrarPago = useRegistrarPago();
  const reintentarPago = useReintentarPago();
  const condonarPago = useCondonarPago();
  const updateCliente = useUpdateCliente();
  const [editError, setEditError] = useState('');

  const handleGuardarDatos = async (data: UpdateClienteDto) => {
    if (!socioId) return;
    try {
      setEditError('');
      await updateCliente.mutateAsync({ id: socioId, data });
      setShowEditModal(false);
      refetch();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Error al actualizar los datos');
    }
  };

  const handleRegistrarPago = async (data: { tipoMembresiaId: number; metodoPagoId: number; monto: number }) => {
    if (!socioId) return;
    
    try {
      setPagoError('');
      await registrarPago.mutateAsync({
        clienteId: socioId,
        ...data,
      });
      setShowPagoModal(false);
      refetch();
    } catch (err) {
      setPagoError(err instanceof Error ? err.message : 'Error al registrar pago');
    }
  };

  const handleReintentarPago = async (pagoId: number) => {
    try {
      await reintentarPago.mutateAsync(pagoId);
      refetch();
    } catch (err) {
      console.error('Error reintentando pago:', err);
    }
  };

  const handleCondonarPago = async (pagoId: number) => {
    if (!window.confirm('¿Condonar este pago fallido? El socio quedará al día.')) return;
    try {
      await condonarPago.mutateAsync(pagoId);
      refetch();
    } catch (err) {
      console.error('Error condonando pago:', err);
    }
  };

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <button 
            onClick={() => navigate(-1)} 
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <ArrowLeft size={24} style={{ color: 'var(--text-primary)' }} />
          </button>
          <div className="flex-1">
            <div className="h-8 w-64 bg-gray-200 dark:bg-gray-700 rounded animate-pulse mb-2" />
            <div className="h-4 w-48 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          {[1,2,3].map(i => <div key={i} className="h-24 bg-gray-200 dark:bg-gray-700 rounded-xl animate-pulse" />)}
        </div>
        <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded-xl animate-pulse" />
      </div>
    );
  }

  // Error state
  if (error || !cliente) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus:ring-2 focus:ring-accent">
            <ArrowLeft size={24} style={{ color: 'var(--text-primary)' }} />
          </button>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Cliente no encontrado</h1>
        </div>
        <div className="rounded-xl p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-center">
          <p className="text-red-700 dark:text-red-400">No se pudo cargar el perfil del cliente</p>
          <button onClick={() => refetch()} className="mt-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-colors">
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const { 
    nombre, apellido, dni, telefono, email,
    membresiaActual, historialMembresias, pagos 
  } = cliente;

  const nombreCompleto = `${nombre} ${apellido}`;
  const iniciales = nombre.charAt(0) + apellido.charAt(0);

  // Estado actual
  const estadoActual = membresiaActual?.activa
    ? ((getDaysRemaining(membresiaActual.fechaFin) ?? -1) >= 0 ? 1 : 2) // Activo : Vencido
    : (historialMembresias.length > 0 ? 2 : 3); // Vencido : Sin membresía

  // Último pago
  const ultimoPago = pagos[0];
  const estadoPago = ultimoPago ? formatEstadoPago(ultimoPago.estado) : { label: 'Sin pagos', variant: 'default' as const };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header con botón volver */}
      <div className="flex items-center gap-4 mb-6">
        <button 
          onClick={() => navigate(-1)} 
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus:ring-2 focus:ring-accent"
          aria-label="Volver a la lista"
        >
          <ArrowLeft size={24} style={{ color: 'var(--text-secondary)' }} />
        </button>
        
        <div className="flex-1">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold text-white flex-shrink-0"
                style={{ backgroundColor: `hsl(${((nombre.charCodeAt(0) + apellido.charCodeAt(0)) * 137) % 360} 60% 50%)` }}
                aria-hidden="true"
              >
                {iniciales.toUpperCase()}
              </div>
              <div>
                <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{nombreCompleto}</h1>
                <div className="mt-1 space-y-1 text-sm">
                  <p className="text-gray-600 dark:text-gray-400">DNI: {dni || 'No registrado'}</p>
                  <p className="text-gray-600 dark:text-gray-400">Teléfono: {cliente.telefono || 'No registrado'}</p>
                  <p className="text-gray-600 dark:text-gray-400">Email: {cliente.email || 'No registrado'}</p>
                </div>
              </div>
            </div>
            <EstadoBadge estado={estadoActual as 1|2|3|4} size="lg" />
          </div>
        </div>
      </div>

      {/* Error toast para pago */}
      {pagoError && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" aria-hidden="true" />
          <span className="text-red-700 dark:text-red-400">{pagoError}</span>
        </div>
      )}

      {/* Tarjetas resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {/* Plan actual */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">Plan Actual</h3>
          </div>
          <p className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {membresiaActual?.tipoMembresiaNombre || 'Sin plan activo'}
          </p>
          {membresiaActual && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {formatDateAR(membresiaActual.fechaInicio)} - {formatDateAR(membresiaActual.fechaFin)}
            </p>
          )}
        </div>

        {/* Vencimiento */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">Vencimiento</h3>
          </div>
          <p className={cn(
            'text-xl font-bold',
            membresiaActual && calcularEstadoMembresia(membresiaActual) === 'Vencidas'
              ? 'text-red-600 dark:text-red-400'
              : 'var(--text-primary)'
          )}>
            {membresiaActual
              ? formatDateAR(membresiaActual.fechaFin)
              : '—'}
          </p>
          {membresiaActual && (
            <p className={cn(
              'text-sm mt-1',
              calcularEstadoMembresia(membresiaActual) === 'Vencidas'
                ? 'text-red-600 dark:text-red-400'
                : calcularEstadoMembresia(membresiaActual) === 'PorVencer'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-green-600 dark:text-green-400'
            )}>
              {(() => {
                const dias = getDaysRemaining(membresiaActual.fechaFin);
                if (dias === null) return '—';
                if (dias === 0) return 'Vence hoy';
                if (dias > 0) return `${dias} día${dias === 1 ? '' : 's'} restante${dias === 1 ? '' : 's'}`;
                return 'Vencida';
              })()}
            </p>
          )}
        </div>

        {/* Estado de pago */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">Último Pago</h3>
          </div>
          <p className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {ultimoPago ? formatCurrencyAR(ultimoPago.monto) : '—'}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className={cn(
              'px-2 py-0.5 rounded-full text-xs font-medium',
              estadoPago.variant === 'success' && 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
              estadoPago.variant === 'error' && 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
              estadoPago.variant === 'warning' && 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
              estadoPago.variant === 'default' && 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
            )}>
              {estadoPago.label}
            </span>
            {ultimoPago && (
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {formatDateAR(ultimoPago.fechaPago)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Botones de acción principal - siempre visibles */}
      {/* Botones de acci�n principal - siempre visibles */}
      <div className="flex flex-wrap gap-3 mb-6" role="group" aria-label="Acciones principales">
        <button
          type="button"
          onClick={() => setShowEditModal(true)}
          className="inline-flex items-center gap-2 px-5 py-3 text-base font-medium rounded-xl border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 transition-colors min-h-[48px]"
        >
          <Edit className="w-5 h-5" aria-hidden="true" />
          Editar datos
        </button>
        <button
          type="button"
          onClick={() => setShowPagoModal(true)}
          disabled={!!membresiaActual || registrarPago.isPending}
          className={cn(
            'inline-flex items-center gap-2 px-5 py-3 text-base font-medium rounded-xl border-2',
            'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
            'transition-colors min-h-[48px]',
            (!!membresiaActual || registrarPago.isPending)
              ? 'border-gray-300 dark:border-gray-600 text-gray-400 dark:text-gray-500 cursor-not-allowed'
              : 'border-accent text-accent hover:bg-accent/10'
          )}
        >
          <RotateCcw className="w-5 h-5" aria-hidden="true" />
          Renovar Plan
        </button>
      </div>

      {/* Pestañas de detalle */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Tab headers */}
        <div className="flex border-b border-gray-200 dark:border-gray-700" role="tablist">
          {[
            { id: 'membresia', label: 'Membresía', icon: CreditCard, count: historialMembresias.length },
            { id: 'pagos', label: 'Pagos', icon: DollarSign, count: pagos.length },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as 'membresia' | 'pagos')}
              className={cn(
                'flex items-center gap-2 px-6 py-4 text-sm font-medium border-b-2 transition-colors',
                'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
                activeTab === tab.id
                  ? 'border-accent text-accent'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              )}
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              id={`tab-${tab.id}`}
            >
              <tab.icon className="w-4 h-4" aria-hidden="true" />
              {tab.label}
              <span className={cn(
                'px-2 py-0.5 rounded-full text-xs font-medium',
                activeTab === tab.id 
                  ? 'bg-accent/20 text-accent' 
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
              )}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Tab panels */}
        <div className="p-6" role="tabpanel" id="panel-membresia" aria-labelledby="tab-membresia" hidden={activeTab !== 'membresia'}>
          <MembresiaTab 
            membresiaActual={membresiaActual} 
            historial={historialMembresias} 
          />
        </div>

        <div className="p-6" role="tabpanel" id="panel-pagos" aria-labelledby="tab-pagos" hidden={activeTab !== 'pagos'}>
          <PagosTab 
            pagos={pagos}
            onReintentar={handleReintentarPago}
            onCondonar={handleCondonarPago}
            reintentando={reintentarPago.isPending}
            condonando={condonarPago.isPending}
          />
        </div>
      </div>

      {/* Modal Registrar Pago / Renovar */}
      {showPagoModal && (
        <PagoModal 
          onClose={() => setShowPagoModal(false)}
          onSubmit={handleRegistrarPago}
          loading={registrarPago.isPending}
          tipoMembresiaId={membresiaActual?.tipoMembresiaId}
        />
      )}

      {/* Modal Editar Datos */}
      {showEditModal && cliente && (
        <EditarDatosModal
          cliente={{
            nombre,
            apellido,
            dni,
            telefono,
            email,
          }}
          onClose={() => setShowEditModal(false)}
          onSubmit={handleGuardarDatos}
          loading={updateCliente.isPending}
          error={editError}
        />
      )}
    </div>
  );
}

/* ===== Sub-componentes ===== */

function MembresiaTab({ 
  membresiaActual, 
  historial 
}: { 
  membresiaActual?: { 
    id: number; 
    tipoMembresiaNombre: string; 
    fechaInicio: string; 
    fechaFin: string; 
    activa: boolean;
    precio: number;
    duracionDias: number;
  }; 
  historial: Array<{
    id: number;
    tipoMembresiaNombre: string;
    fechaInicio: string;
    fechaFin: string;
    activa: boolean;
    precio: number;
  }>;
}) {
  if (!membresiaActual && historial.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500 dark:text-gray-400">
        <CreditCard className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-600" aria-hidden="true" />
        <p className="text-lg">No hay membresías registradas</p>
        <p className="text-sm mt-1">Este socio no tiene historial de membresías</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {membresiaActual && (
        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-5 border border-gray-200 dark:border-gray-700">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-gray-100">Membresía Actual</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">{membresiaActual.tipoMembresiaNombre}</p>
            </div>
            <EstadoBadge 
              estado={membresiaActual.activa && (getDaysRemaining(membresiaActual.fechaFin) ?? -1) >= 0 ? 1 : 2} 
              size="md" 
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-gray-500 dark:text-gray-400">Inicio</p>
              <p className="font-medium">{formatDateAR(membresiaActual.fechaInicio)}</p>
            </div>
            <div>
              <p className="text-gray-500 dark:text-gray-400">Fin</p>
              <p className={cn('font-medium', (getDaysRemaining(membresiaActual.fechaFin) ?? -1) < 0 ? 'text-red-600' : '')}>
                {formatDateAR(membresiaActual.fechaFin)}
              </p>
            </div>
            <div>
              <p className="text-gray-500 dark:text-gray-400">Duración</p>
              <p className="font-medium">{membresiaActual.duracionDias} días</p>
            </div>
            <div>
              <p className="text-gray-500 dark:text-gray-400">Precio</p>
              <p className="font-medium">{formatCurrencyAR(membresiaActual.precio)}</p>
            </div>
          </div>
        </div>
      )}

      {historial.length > 0 && (
        <div>
          <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">Historial de Membresías</h4>
          <div className="space-y-2">
            {historial.map(m => (
              <div key={m.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-gray-500" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-medium">{m.tipoMembresiaNombre}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {formatDateAR(m.fechaInicio)} - {formatDateAR(m.fechaFin)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className={cn(
                    'px-2 py-1 rounded-full font-medium',
                    m.activa ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                  )}>
                    {m.activa ? 'Activa' : 'Finalizada'}
                  </span>
                  <span className="font-medium">{formatCurrencyAR(m.precio)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PagosTab({ 
  pagos, 
  onReintentar, 
  onCondonar,
  reintentando,
  condonando,
}: { 
  pagos: Array<{
    id: number;
    fechaPago: string;
    monto: number;
    metodoPago: string;
    estado: string;
    descripcion?: string;
    motivoFallo?: string;
  }>;
  onReintentar: (id: number) => void;
  onCondonar: (id: number) => void;
  reintentando: boolean;
  condonando: boolean;
}) {
  if (pagos.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500 dark:text-gray-400">
        <DollarSign className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-600" aria-hidden="true" />
        <p className="text-lg">No hay pagos registrados</p>
        <p className="text-sm mt-1">Este socio no tiene historial de pagos</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full" role="table">
        <thead>
          <tr className="border-b border-gray-200 dark:border-gray-700">
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Fecha</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Monto</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Método</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Estado</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Detalle</th>
            <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {pagos.map(pago => {
            const estadoPago = formatEstadoPago(pago.estado);
            const esFallido = pago.estado === 'Fallido';
            
            return (
              <tr key={pago.id} className={cn(esFallido && 'bg-red-50 dark:bg-red-900/10')}>
                <td className="px-4 py-3 text-sm text-gray-900 dark:text-gray-100 whitespace-nowrap">
                  {formatDateTimeAR(pago.fechaPago)}
                </td>
                <td className="px-4 py-3 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  {formatCurrencyAR(pago.monto)}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {pago.metodoPago}
                </td>
                <td className="px-4 py-3">
                  <span className={cn(
                    'inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium',
                    estadoPago.variant === 'success' && 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
                    estadoPago.variant === 'error' && 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
                    estadoPago.variant === 'warning' && 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
                    estadoPago.variant === 'default' && 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
                  )}>
                    {estadoPago.label}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400 max-w-xs truncate">
                  {pago.descripcion || (esFallido && pago.motivoFallo ? `Motivo: ${pago.motivoFallo}` : '—')}
                </td>
                <td className="px-4 py-3 text-right">
                  {esFallido && (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => onReintentar(pago.id)}
                        disabled={reintentando}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors min-h-[40px] min-w-[40px] justify-center"
                        aria-label={`Reintentar pago de ${formatCurrencyAR(pago.monto)}`}
                      >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Reintentar</span>
                      </button>
                      <button
                        onClick={() => onCondonar(pago.id)}
                        disabled={condonando}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded-lg transition-colors min-h-[40px] min-w-[40px] justify-center"
                        aria-label={`Condonar pago de ${formatCurrencyAR(pago.monto)}`}
                      >
                        <MinusCircle className="w-4 h-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Condonar</span>
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PagoModal({ 
  onClose, 
  onSubmit, 
  loading, 
  tipoMembresiaId 
}: { 
  onClose: () => void; 
  onSubmit: (data: { tipoMembresiaId: number; metodoPagoId: number; monto: number }) => void;
  loading: boolean;
  tipoMembresiaId?: number;
}) {
  const [tipoMembresia, setTipoMembresia] = useState<number>(tipoMembresiaId || 0);
  const [metodoPago, setMetodoPago] = useState<number>(1);
  const [monto, setMonto] = useState<number>(0);
  const [descripcion, setDescripcion] = useState<string>('');
  const [tipos, setTipos] = useState<Array<{ id: number; nombre: string; precio: number; duracionDias: number }>>([]);
  const [cargandoTipos, setCargandoTipos] = useState(true);

  const metodosPago = [
    { id: 1, nombre: 'Efectivo' },
    { id: 2, nombre: 'Transferencia' },
    { id: 3, nombre: 'Tarjeta' },
    { id: 4, nombre: 'MercadoPago' },
  ];

  useEffect(() => {
    let cancelado = false;
    const cargar = async () => {
      try {
        const { tipoMembresiaApi } = await import('@/api/tipoMembresiaApi');
        const data = await tipoMembresiaApi.getAll();
        if (cancelado) return;
        const activos = data.filter(t => t.activa !== false);
        setTipos(activos);
        if (activos.length > 0) {
          const inicial = tipoMembresiaId && activos.some(t => t.id === tipoMembresiaId)
            ? tipoMembresiaId
            : activos[0].id;
          setTipoMembresia(inicial);
          const seleccionado = activos.find(t => t.id === inicial);
          if (seleccionado) setMonto(seleccionado.precio);
        }
      } catch (e) {
        console.error('Error cargando tipos de membresía', e);
      } finally {
        if (!cancelado) setCargandoTipos(false);
      }
    };
    cargar();
    return () => { cancelado = true; };
  }, [tipoMembresiaId]);

  useEffect(() => {
    const seleccionado = tipos.find(t => t.id === tipoMembresia);
    if (seleccionado) {
      setMonto(seleccionado.precio);
    }
  }, [tipoMembresia, tipos]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipoMembresia || monto < 0) return;
    onSubmit({ tipoMembresiaId: tipoMembresia, metodoPagoId: metodoPago, monto });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="pago-modal-title">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl max-w-md w-full" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
          <h2 id="pago-modal-title" className="text-lg font-semibold">Registrar Pago</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors" aria-label="Cerrar">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tipo de Membresía</label>
            <select
              value={tipoMembresia}
              onChange={e => setTipoMembresia(parseInt(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
              required
              disabled={cargandoTipos}
            >
              {tipos.map(t => (
                <option key={t.id} value={t.id}>{t.nombre} - ${t.precio.toLocaleString('es-AR')} ({t.duracionDias} días)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Método de Pago</label>
            <select
              value={metodoPago}
              onChange={e => setMetodoPago(parseInt(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
              required
            >
              {metodosPago.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Monto</label>
            <input
              type="number"
              value={monto}
              readOnly
              disabled
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/60 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
              step="0.01"
              min="0"
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Se calcula automáticamente según el tipo de membresía</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Descripción (opcional)</label>
            <textarea
              value={descripcion}
              onChange={e => setDescripcion(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors min-h-[48px]">
              Cancelar
            </button>
          <button type="submit" disabled={loading || cargandoTipos || !tipoMembresia} className="flex-1 px-4 py-3 text-sm font-medium text-white bg-accent rounded-lg hover:opacity-90 disabled:opacity-50 transition-colors min-h-[48px]">
            {loading ? 'Procesando...' : 'Registrar Pago'}
          </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ===== Modal Editar Datos ===== */

function EditarDatosModal({ 
  cliente, 
  onClose, 
  onSubmit, 
  loading, 
  error 
}: { 
  cliente: { nombre: string; apellido: string; dni: string; telefono: string; email: string };
  onClose: () => void;
  onSubmit: (data: UpdateClienteDto) => void;
  loading: boolean;
  error?: string;
}) {
  const [nombre, setNombre] = useState(cliente.nombre);
  const [apellido, setApellido] = useState(cliente.apellido);
  const [dni, setDni] = useState(cliente.dni);
  const [telefono, setTelefono] = useState(cliente.telefono);
  const [email, setEmail] = useState(cliente.email);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !apellido.trim()) return;
    onSubmit({
      nombre: nombre.trim(),
      apellido: apellido.trim(),
      dni: dni.trim(),
      telefono: telefono.trim(),
      email: email.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-lg w-full max-w-md border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 id="edit-modal-title" className="text-lg font-semibold text-gray-900 dark:text-gray-100">Editar datos</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className="mx-5 mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" aria-hidden="true" />
            <span className="text-red-700 dark:text-red-400 text-sm">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nombre</label>
            <input
              type="text"
              value={nombre}
              onChange={e => setNombre(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Apellido</label>
            <input
              type="text"
              value={apellido}
              onChange={e => setApellido(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">DNI</label>
            <input
              type="text"
              value={dni}
              onChange={e => setDni(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Teléfono</label>
            <input
              type="text"
              value={telefono}
              onChange={e => setTelefono(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors min-h-[48px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || !nombre.trim() || !apellido.trim()}
              className="flex-1 px-4 py-3 text-sm font-medium text-white bg-accent rounded-lg hover:opacity-90 disabled:opacity-50 transition-colors min-h-[48px]"
            >
              {loading ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
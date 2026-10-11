import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Select } from '../components/ui';
import {
  membresiaApi,
  clienteApi,
  tipoMembresiaApi,
  automatizacionApi,
} from '../api';
import type { Cliente, TipoMembresia } from '../types';
import { cn } from '@/shared/utils/cn';
import { METODOS_PAGO, METODO_PAGO_DEFAULT } from '@/constants/metodosPago';
import { useDebounce } from '../features/socios/hooks/useDebounce';
import {
  MembresiasTabs,
  MembresiasSearch,
  MembresiasFilters,
  MembresiasTable,
  MembresiasPagination,
} from '../features/socios/components';
import {
  calcularContadores,
  aplicarFiltrosMembresias,
  paginarMembresias,
  type MembresiaEstadoTab,
  type MembresiaOrdenDir,
  type MembresiaOrdenKey,
} from '../features/socios/utils/membresiaEstado';
import {
  formatDateAR,
  formatCurrencyAR,
  parseFechaLocal,
} from '../features/socios/utils/formatters';
import type { MembresiaDto } from '../types/membresia';

/** Filas por página — mismo tamaño que Clientes */
const PAGE_SIZE = 20;

/** Pestaña inicial: mostrar solo las activas, como en Clientes */
const TAB_INICIAL: MembresiaEstadoTab = 'Activas';

/** Orden inicial: las que vencen antes primero (lo que más importa en un gym) */
const ORDEN_INICIAL: MembresiaOrdenKey = 'fechaFin';
const DIRECCION_INICIAL: MembresiaOrdenDir = 'asc';

/**
 * Clave de idempotencia para una compra de membresía.
 *
 * `crypto.randomUUID()` necesita un contexto seguro (https o localhost). Como la
 * app puede llegar a correr en http:// contra una IP de la red del gym, hay un
 * fallback. No importa que sea criptográficamente fuerte: solo tiene que ser
 * único para que el backend no confunda dos compras distintas.
 */
const nuevoRequestId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
};

/**
 * Página de gestión de Membresías.
 *
 * Pestañas por estado (Activas / Por vencer / Vencidas / Todas) con contadores,
 * búsqueda con debounce, ordenamiento controlado asc/desc por vencimiento y
 * paginación client-side.
 *
 * Nota: el backend no expone un endpoint paginado de membresías, así que el
 * filtro, el orden y la paginación se resuelven en el cliente sobre `getAll()`.
 */
export const MembresiasPage: React.FC = () => {
  const navigate = useNavigate();

  // ── Datos ───────────────────────────────────────────────────────────────
  const [membresias, setMembresias] = useState<MembresiaDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);

  // ── Filtros y orden ─────────────────────────────────────────────────────
  const [search, setSearch] = useState('');
  const [estado, setEstado] = useState<MembresiaEstadoTab>(TAB_INICIAL);
  const [venceProximo, setVenceProximo] = useState(false);
  const [ordenPor, setOrdenPor] = useState<MembresiaOrdenKey>(ORDEN_INICIAL);
  const [ordenDir, setOrdenDir] = useState<MembresiaOrdenDir>(DIRECCION_INICIAL);
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 300);

  // ── Formulario de venta ─────────────────────────────────────────────────
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>('');
  const [formOk, setFormOk] = useState<string>('');
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [tiposMembresia, setTiposMembresia] = useState<TipoMembresia[]>([]);
  const [formData, setFormData] = useState({
    clienteId: '',
    tipoMembresiaId: '',
    metodoPagoId: METODO_PAGO_DEFAULT,
  });

  // Clave de idempotencia de la compra EN CURSO. Es un ref y no un state a
  // proposito: cambiarlo no debe disparar re-renders, y tiene que sobrevivir
  // intacto entre un intento fallido y el siguiente. Solo se regenera cuando la
  // compra se confirma, porque ahi empieza una compra distinta.
  const requestIdRef = useRef<string>(nuevoRequestId());

  // ── Carga ───────────────────────────────────────────────────────────────
  const cargarMembresias = useCallback(async (silencioso = false) => {
    if (silencioso) setIsFetching(true);
    else setLoading(true);

    setLoadError(null);

    try {
      const data = await membresiaApi.getAll();
      setMembresias(data);
    } catch (err) {
      console.error('Error cargando membresías:', err);
      setLoadError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las membresías'
      );
    } finally {
      setLoading(false);
      setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    void cargarMembresias();
  }, [cargarMembresias]);

  useEffect(() => {
    let cancelado = false;

    (async () => {
      try {
        const [clientesData, tiposData] = await Promise.all([
          clienteApi.getAll(),
          tipoMembresiaApi.getAll(),
        ]);

        if (cancelado) return;

        setClientes(clientesData.filter((c) => c.activo));
        setTiposMembresia(tiposData.filter((t) => t.activa));
      } catch (err) {
        console.error('Error cargando datos del formulario:', err);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, []);

  // ── Derivados ───────────────────────────────────────────────────────────
  const contadores = useMemo(() => calcularContadores(membresias), [membresias]);

  const filtradas = useMemo(
    () =>
      aplicarFiltrosMembresias(membresias, {
        search: debouncedSearch,
        estado,
        venceProximo,
        ordenPor,
        ordenDir,
      }),
    [membresias, debouncedSearch, estado, venceProximo, ordenPor, ordenDir]
  );

  const { visibles, totalPaginas, paginaActual } = useMemo(
    () => paginarMembresias(filtradas, page, PAGE_SIZE),
    [filtradas, page]
  );

  const hayFiltros = Boolean(debouncedSearch.trim()) || estado !== TAB_INICIAL || venceProximo;

  // ── Handlers ────────────────────────────────────────────────────────────
  const handleTabChange = useCallback((tab: MembresiaEstadoTab) => {
    setEstado(tab);
    setPage(1);
  }, []);

  const handleSearchChange = useCallback((valor: string) => {
    setSearch(valor);
    setPage(1);
  }, []);

  const handleCambiarOrdenPor = useCallback((columna: MembresiaOrdenKey) => {
    setOrdenPor(columna);
    setPage(1);
  }, []);

  const handleAlternarDireccion = useCallback(() => {
    setOrdenDir((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    setPage(1);
  }, []);

  const handleToggleVenceProximo = useCallback(() => {
    setVenceProximo((valor) => !valor);
    setPage(1);
  }, []);

  const handleLimpiarTodo = useCallback(() => {
    setSearch('');
    setEstado(TAB_INICIAL);
    setVenceProximo(false);
    setOrdenPor(ORDEN_INICIAL);
    setOrdenDir(DIRECCION_INICIAL);
    setPage(1);
  }, []);

  const handleRowClick = useCallback(
    (membresia: MembresiaDto) => {
      // El perfil del socio ya muestra el detalle de su membresía
      navigate(`/clientes/${membresia.clienteId}`);
    },
    [navigate]
  );

  const handleToggleActivo = useCallback(
    async (membresia: MembresiaDto) => {
      setPendingId(membresia.id);
      setActionError(null);

      try {
        if (membresia.activa) {
          await membresiaApi.desactivate(membresia.id);
        } else {
          await membresiaApi.activate(membresia.id);
        }

        await cargarMembresias(true);
      } catch (err) {
        console.error('Error cambiando el estado de la membresía:', err);
        setActionError(
          err instanceof Error
            ? err.message
            : 'No se pudo cambiar el estado de la membresía'
        );
      } finally {
        setPendingId(null);
      }
    },
    [cargarMembresias]
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();

      setFormError('');
      setFormOk('');

      const clienteId = Number(formData.clienteId);
      const tipoMembresiaId = Number(formData.tipoMembresiaId);

      if (!clienteId) {
        setFormError('Seleccioná un cliente');
        return;
      }

      if (!tipoMembresiaId) {
        setFormError('Seleccioná un tipo de membresía');
        return;
      }

      try {
        setSaving(true);

        const data = await automatizacionApi.comprarMembresia({
          clienteId,
          tipoMembresiaId,
          metodoPagoId: formData.metodoPagoId,
          // Misma clave mientras el usuario este reintentando la MISMA compra.
          // Si el request llega al server y la respuesta se pierde (red caiu), el
          // reintento con la misma clave devuelve el pago original en vez de
          // cobrar de nuevo. Es lo unico que frena un doble cobro real.
          requestId: requestIdRef.current,
        });

        // Compra confirmada: ahora si, la proxima es una compra nueva y necesita
        // su propia clave.
        requestIdRef.current = nuevoRequestId();

        // Si la membresia arranca manana es porque el backend esta ACUMULANDO los
        // dias que le quedaban al cliente, en vez de reemplazarla desde hoy.
        // Decirlo explicito evita que el empleado piense que se perdio tiempo.
        const inicio = parseFechaLocal(data.fechaInicio);
        const acumula = inicio !== null && inicio.getTime() > Date.now();

        setFormOk(
          data.yaRegistrada
            ? `Esta compra ya estaba registrada, no se volvió a cobrar. ` +
              `Membresía ${data.tipoMembresia} para ${data.clienteNombre}, ` +
              `vigente del ${formatDateAR(data.fechaInicio)} al ${formatDateAR(data.fechaFin)}. ` +
              `Pago: ${formatCurrencyAR(data.monto)} (${data.metodoPago})`
            : `Membresía creada: ${data.tipoMembresia} para ${data.clienteNombre}. ` +
              `Vigente del ${formatDateAR(data.fechaInicio)} al ${formatDateAR(data.fechaFin)}. ` +
              `${acumula ? 'Los días restantes se acumularon. ' : ''}` +
              `Pago: ${formatCurrencyAR(data.monto)} (${data.metodoPago})`
        );
        setFormData({ clienteId: '', tipoMembresiaId: '', metodoPagoId: METODO_PAGO_DEFAULT });

        await cargarMembresias(true);
      } catch (err) {
        console.error('Error comprando membresía:', err);
        setFormError(
          err instanceof Error ? err.message : 'Error al comprar la membresía'
        );
      } finally {
        setSaving(false);
      }
    },
    [formData, cargarMembresias]
  );

  // ── Opciones de los selects ─────────────────────────────────────────────
  const clienteOptions = useMemo(
    () =>
      clientes.map((c) => ({
        value: c.id,
        label: `${c.nombre} ${c.apellido}`,
      })),
    [clientes]
  );

  const tipoOptions = useMemo(
    () =>
      tiposMembresia.map((t) => ({
        value: t.id,
        label: `${t.nombre} — $${t.precio} (${t.duracionDias} días)`,
      })),
    [tiposMembresia]
  );

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{ color: 'var(--text-primary)' }}
          >
            Membresías
          </h1>
          <p
            className="text-sm mt-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            {contadores.todas} membresías · {contadores.porVencer} por vencer ·{' '}
            {contadores.vencidas} vencidas
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => void cargarMembresias(true)}
            disabled={isFetching}
          >
            {isFetching ? 'Recargando...' : 'Recargar'}
          </Button>
          <Button onClick={() => setShowForm((prev) => !prev)}>
            {showForm ? 'Cancelar' : 'Nueva membresía'}
          </Button>
        </div>
      </div>

      {/* Formulario de venta */}
      {showForm && (
        <Card className="mb-6 border border-gray-200 dark:border-gray-700">
          <h2
            className="text-lg font-semibold mb-1"
            style={{ color: 'var(--text-primary)' }}
          >
            Vender membresía
          </h2>
          <p
            className="text-sm mb-4"
            style={{ color: 'var(--text-secondary)' }}
          >
            Asociá un plan a un socio activo y registrá el pago.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Select
                label="Cliente"
                options={clienteOptions}
                value={formData.clienteId}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, clienteId: e.target.value }))
                }
                required
              />
              <Select
                label="Plan"
                options={tipoOptions}
                value={formData.tipoMembresiaId}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    tipoMembresiaId: e.target.value,
                  }))
                }
                required
              />
              <Select
                label="Método de pago"
                options={METODOS_PAGO}
                value={formData.metodoPagoId}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    metodoPagoId: Number(e.target.value),
                  }))
                }
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-4 p-3 rounded-lg text-sm border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
              >
                {formError}
              </div>
            )}

            {formOk && (
              <div
                role="status"
                className="mt-4 p-3 rounded-lg text-sm border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400"
              >
                {formOk}
              </div>
            )}

            <div className="mt-5">
              <Button type="submit" disabled={saving} className="w-full">
                {saving ? 'Procesando...' : 'Confirmar venta'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Error de carga */}
      {loadError && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg text-sm border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
        >
          {loadError}
        </div>
      )}

      {/* Error de acción */}
      {actionError && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg text-sm border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400"
        >
          {actionError}
        </div>
      )}

      {/* Pestañas por estado */}
      <MembresiasTabs
        activeTab={estado}
        onChange={handleTabChange}
        contadores={contadores}
        loading={loading}
      />

      {/* Búsqueda + ordenamiento */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mt-4 mb-4">
        <div className="flex-1 min-w-0">
          <MembresiasSearch
            value={search}
            onChange={handleSearchChange}
            loading={isFetching}
          />
        </div>
        <MembresiasFilters
          venceProximo={venceProximo}
          onToggleVenceProximo={handleToggleVenceProximo}
          ordenPor={ordenPor}
          ordenDir={ordenDir}
          onCambiarOrdenPor={handleCambiarOrdenPor}
          onAlternarDireccion={handleAlternarDireccion}
          hayFiltros={hayFiltros}
          onLimpiarTodo={handleLimpiarTodo}
        />
      </div>

      {/* Tabla */}
      <div
        className={cn(
          'bg-white dark:bg-gray-900 rounded-xl overflow-hidden',
          'border border-gray-200 dark:border-gray-700'
        )}
      >
        <MembresiasTable
          membresias={visibles}
          loading={loading || isFetching}
          onRowClick={handleRowClick}
          onToggleActivo={handleToggleActivo}
          pendingId={pendingId}
          mensajeVacio={
            hayFiltros
              ? 'No se encontraron membresías con los filtros actuales'
              : 'No hay membresías registradas'
          }
        />

        <MembresiasPagination
          paginaActual={paginaActual}
          totalPaginas={totalPaginas}
          totalItems={filtradas.length}
          pageSize={PAGE_SIZE}
          loading={isFetching}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
};
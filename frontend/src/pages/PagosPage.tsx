import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, RotateCw, Search } from 'lucide-react';
import { DataTable, createColumn } from '@/features/socios/components/ui/DataTable';
import { Chip } from '@/features/socios/components/ui/Chip';
import { cn } from '@/shared/utils/cn';
import { pagoApi } from '../api';
import { Pago } from '../types';
import { formatCurrencyAR, formatDateAR, parseFechaLocal } from '@/features/socios/utils/formatters';
import { PagosViewSwitcher } from '@/features/pagos/components/PagosViewSwitcher';
import type { PagosView } from '@/features/pagos/types';

const ITEMS_PER_PAGE = 20;

/**
 * Vista de Estadísticas cargada con `React.lazy` para mantener Recharts FUERA
 * del chunk inicial.
 *
 * OJO: `PagosViewSwitcher` se importa por su módulo DIRECTO (no desde el barril
 * `@/features/pagos`). Si el barril entrara al grafo inicial, arrastraría los
 * charts (y con ellos Recharts) al bundle de entrada y rompería el splitting.
 * El barril sólo se paga dentro del chunk diferido.
 */
const EstadisticasView = lazy(() =>
  import('@/features/pagos').then((modulo) => ({ default: modulo.EstadisticasView }))
);

/**
 * Fallback de `Suspense` con el mismo lenguaje visual de las cards existentes.
 * El contenedor expone `role="status"` + `aria-live="polite"` para anunciar la
 * carga a lectores de pantalla; el esqueleto visual queda `aria-hidden` para no
 * ensuciar el árbol accesible y se acompaña de un texto `sr-only` en español.
 */
function EstadisticasSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Cargando estadísticas…</span>
      <div className="flex flex-col gap-6" aria-hidden="true">
        <div className="h-10 w-64 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 animate-pulse" />
          <div className="h-80 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 animate-pulse" />
        </div>
        <div className="h-64 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 animate-pulse" />
      </div>
    </div>
  );
}

type RangoPreset = 'mes' | 'trimestre' | 'semestre' | 'anio' | 'personalizado';

interface Rango {
  inicio: Date;
  fin: Date;
  label: string;
}

const PRESETS: { key: RangoPreset; label: string }[] = [
  { key: 'mes', label: 'Este mes' },
  { key: 'trimestre', label: 'Este trimestre' },
  { key: 'semestre', label: 'Últimos 6 meses' },
  { key: 'anio', label: 'Este año' },
  { key: 'personalizado', label: 'Mes específico' },
];

function inicioDeMes(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function finDeMes(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

function mesKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** YYYY-MM-DD en hora local (NO usar toISOString: eso pasa a UTC y corre un día). */
function formatoFechaISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function nombreMes(d: Date): string {
  const texto = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(d);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Traduce el preset elegido a un rango [inicio, fin] en fechas LOCALES
 * (medianoche local del primer día → medianoche local del último día).
 */
function calcularRango(preset: RangoPreset, mesPersonalizado: string, now: Date = new Date()): Rango {
  switch (preset) {
    case 'mes':
      return { inicio: inicioDeMes(now), fin: finDeMes(now), label: 'Este mes' };

    case 'trimestre': {
      const trimestre = Math.floor(now.getMonth() / 3);
      const inicio = new Date(now.getFullYear(), trimestre * 3, 1);
      const fin = new Date(now.getFullYear(), trimestre * 3 + 3, 0);
      return { inicio, fin, label: `Q${trimestre + 1} ${now.getFullYear()}` };
    }

    case 'semestre': {
      const inicio = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      return { inicio, fin: finDeMes(now), label: 'Últimos 6 meses' };
    }

    case 'anio':
      return {
        inicio: new Date(now.getFullYear(), 0, 1),
        fin: new Date(now.getFullYear(), 11, 31),
        label: `Año ${now.getFullYear()}`,
      };

    case 'personalizado': {
      const [anio, mes] = mesPersonalizado.split('-').map(Number);
      const base = new Date(anio, mes - 1, 1);
      return { inicio: inicioDeMes(base), fin: finDeMes(base), label: nombreMes(base) };
    }
  }
}

function claseEstado(estado: string): string {
  switch (estado) {
    case 'Completado':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
    case 'Pendiente':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';
    case 'Fallido':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200';
  }
}

function descargarBlob(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

interface ListaPagosPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

/**
 * Paginación client-side con el mismo look que ClientesPagination (socios).
 * A diferencia del `Pagination` viejo, SIEMPRE renderiza el conteo ("Mostrando
 * X–Y de N pagos"), aunque haya una sola página.
 */
function ListaPagosPagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: ListaPagosPaginationProps) {
  if (totalItems === 0) return null;

  const desde = (currentPage - 1) * pageSize + 1;
  const hasta = Math.min(currentPage * pageSize, totalItems);

  const visiblePages = (): (number | 'ellipsis')[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    if (currentPage > 3) pages.push('ellipsis');
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (currentPage < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  };

  const navButtonClass = cn(
    'p-2 rounded-lg text-gray-600 dark:text-gray-400',
    'hover:bg-gray-100 dark:hover:bg-gray-800',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    'focus:outline-none focus:ring-2 focus:ring-accent'
  );

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3 px-4 border-t border-gray-200 dark:border-gray-700">
      <div className="text-sm text-gray-600 dark:text-gray-400" aria-live="polite">
        Mostrando {desde}–{hasta} de {totalItems} pago{totalItems === 1 ? '' : 's'}
      </div>

      <nav className="flex items-center gap-1" aria-label="Paginación">
        <button
          onClick={() => onPageChange(1)}
          disabled={currentPage === 1}
          className={navButtonClass}
          aria-label="Primera página"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
        </button>

        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className={navButtonClass}
          aria-label="Página anterior"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        {visiblePages().map((page, index) =>
          page === 'ellipsis' ? (
            <span key={`ellipsis-${index}`} className="px-2 text-gray-400" aria-hidden="true">…</span>
          ) : (
            <button
              key={page}
              onClick={() => onPageChange(page)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                'focus:outline-none focus:ring-2 focus:ring-accent',
                currentPage === page
                  ? 'bg-accent text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              )}
              aria-label={`Página ${page}`}
              aria-current={currentPage === page ? 'page' : undefined}
            >
              {page}
            </button>
          )
        )}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className={navButtonClass}
          aria-label="Página siguiente"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>

        <button
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage === totalPages}
          className={navButtonClass}
          aria-label="Última página"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7m-8-14l7 7-7 7" />
          </svg>
        </button>
      </nav>
    </div>
  );
}

export function PagosPage() {
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [view, setView] = useState<PagosView>('lista');
  const [busqueda, setBusqueda] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [preset, setPreset] = useState<RangoPreset>('mes');
  const [mesPersonalizado, setMesPersonalizado] = useState<string>(() => mesKey(new Date()));

  const loadPagos = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await pagoApi.getAll();
      setPagos(data);
    } catch (err) {
      console.error('Error cargando pagos:', err);
      setError('Error al cargar pagos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPagos();
  }, [loadPagos]);

  const rango = useMemo(
    () => calcularRango(preset, mesPersonalizado),
    [preset, mesPersonalizado]
  );

  // Filtro por rango. La frontera superior es EXCLUSIVA, para incluir todo el
  // último día sin depender de la hora del pago.
  const pagosDelPeriodo = useMemo(() => {
    const finExclusivo = new Date(rango.fin.getFullYear(), rango.fin.getMonth(), rango.fin.getDate() + 1);
    return pagos.filter((pago) => {
      const fecha = parseFechaLocal(pago.fechaPago);
      return fecha !== null && fecha >= rango.inicio && fecha < finExclusivo;
    });
  }, [pagos, rango]);

  const gananciasDelPeriodo = useMemo(
    () => pagosDelPeriodo
      .filter((p) => p.estado === 'Completado')
      .reduce((sum, p) => sum + p.monto, 0),
    [pagosDelPeriodo]
  );

  const totalHistorico = useMemo(
    () => pagos
      .filter((p) => p.estado === 'Completado')
      .reduce((sum, p) => sum + p.monto, 0),
    [pagos]
  );

  const pagosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return pagosDelPeriodo;
    return pagosDelPeriodo.filter((p) =>
      (p.clienteNombre ?? '').toLowerCase().includes(termino) ||
      (p.clienteDni ?? '').toLowerCase().includes(termino)
    );
  }, [pagosDelPeriodo, busqueda]);

  // Volver a la página 1 cuando cambia cualquier filtro.
  useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, preset, mesPersonalizado]);

  const totalPages = Math.ceil(pagosFiltrados.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const pagosPaginados = pagosFiltrados.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handleExportTodo = useCallback(async () => {
    try {
      setExporting(true);
      const blob = await pagoApi.exportAll();
      descargarBlob(blob, `Pagos_Todos_${formatoFechaISO(new Date())}.xlsx`);
    } catch (err) {
      console.error('Error exportando todos los pagos:', err);
      setError('Error al exportar todos los pagos');
    } finally {
      setExporting(false);
    }
  }, []);

  const handleExportRango = useCallback(async () => {
    try {
      setExporting(true);
      const blob = await pagoApi.exportByDateRange(
        formatoFechaISO(rango.inicio),
        formatoFechaISO(rango.fin)
      );
      descargarBlob(blob, `Pagos_${formatoFechaISO(rango.inicio)}_${formatoFechaISO(rango.fin)}.xlsx`);
    } catch (err) {
      console.error('Error exportando pagos del período:', err);
      setError('Error al exportar los pagos del período');
    } finally {
      setExporting(false);
    }
  }, [rango]);

  const columns = useMemo(
    () => [
      createColumn<Pago>({
        key: 'fecha',
        header: 'Fecha',
        sortable: true,
        width: '13%',
        accessor: (p) => p.fechaPago,
        render: (row) => (
          <span className="font-mono text-gray-700 dark:text-gray-300">
            {formatDateAR(row.fechaPago)}
          </span>
        ),
      }),
      createColumn<Pago>({
        key: 'cliente',
        header: 'Cliente',
        sortable: true,
        width: '26%',
        accessor: (p) => p.clienteNombre ?? '',
        render: (row) => (
          <div className="min-w-0">
            <p className="font-medium text-gray-900 dark:text-gray-100 truncate">
              {row.clienteNombre || `Cliente #${row.clienteId}`}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
              DNI: {row.clienteDni || '—'}
            </p>
          </div>
        ),
      }),
      createColumn<Pago>({
        key: 'membresia',
        header: 'Membresía',
        sortable: true,
        width: '18%',
        accessor: (p) => p.membresiaTipo ?? '',
        render: (row) => (
          <span className="text-gray-700 dark:text-gray-300">
            {row.membresiaTipo || `Membresía #${row.membresiaId}`}
          </span>
        ),
      }),
      createColumn<Pago>({
        key: 'monto',
        header: 'Monto',
        sortable: true,
        align: 'right',
        width: '14%',
        accessor: (p) => p.monto,
        render: (row) => (
          <span className="font-medium text-gray-900 dark:text-gray-100">
            {formatCurrencyAR(row.monto)}
          </span>
        ),
      }),
      createColumn<Pago>({
        key: 'metodo',
        header: 'Método',
        sortable: true,
        width: '14%',
        accessor: (p) => p.metodoPagoNombre ?? '',
        render: (row) => (
          <span className="text-gray-700 dark:text-gray-300">
            {row.metodoPagoNombre || 'N/A'}
          </span>
        ),
      }),
      createColumn<Pago>({
        key: 'estado',
        header: 'Estado',
        sortable: true,
        align: 'center',
        width: '15%',
        accessor: (p) => p.estado,
        render: (row) => (
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${claseEstado(row.estado)}`}
          >
            {row.estado}
          </span>
        ),
      }),
    ],
    []
  );

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Pagos</h1>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadPagos}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            <RotateCw className="w-4 h-4" aria-hidden="true" />
            Recargar
          </button>
          {view === 'lista' && (
            <>
              <button
                onClick={handleExportTodo}
                disabled={exporting}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Exportar todos
              </button>
              <button
                onClick={handleExportRango}
                disabled={exporting}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-accent text-white hover:opacity-90 disabled:opacity-50 transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                {exporting ? 'Exportando...' : `Exportar ${rango.label}`}
              </button>
            </>
          )}
        </div>
      </div>

      <PagosViewSwitcher view={view} onChange={setView} />

      <div id="pagos-tabpanel" role="tabpanel" aria-labelledby={`pagos-tab-${view}`}>
        {view === 'lista' ? (
          <>
      {/* Estadísticas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>
            Ganancias · {rango.label}
          </p>
          <p className="text-3xl font-bold" style={{ color: 'var(--success)' }}>
            {formatCurrencyAR(gananciasDelPeriodo)}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            {pagosDelPeriodo.length} pago{pagosDelPeriodo.length === 1 ? '' : 's'} en el período
          </p>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>Total histórico</p>
          <p className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {formatCurrencyAR(totalHistorico)}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            {pagos.length} pago{pagos.length === 1 ? '' : 's'} registrado{pagos.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-4 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <Chip
              key={p.key}
              variant={preset === p.key ? 'selected' : 'filter'}
              role="button"
              tabIndex={0}
              aria-pressed={preset === p.key}
              onClick={() => setPreset(p.key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setPreset(p.key);
                }
              }}
              className="cursor-pointer select-none"
            >
              {p.label}
            </Chip>
          ))}

          {preset === 'personalizado' && (
            <input
              type="month"
              value={mesPersonalizado}
              onChange={(e) => setMesPersonalizado(e.target.value)}
              aria-label="Mes específico"
              className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          )}
        </div>

        <div className="relative max-w-md">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o DNI..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg" style={{ backgroundColor: 'var(--danger)', color: 'white' }}>
          {error}
        </div>
      )}

      {/* Tabla */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        <DataTable<Pago>
          data={pagosPaginados}
          columns={columns}
          rowKey={(p) => p.id}
          loading={loading}
          compact
          striped
          hoverable
          emptyMessage={
            busqueda
              ? `No se encontraron pagos para "${busqueda}" en ${rango.label}`
              : `No hay pagos registrados en ${rango.label}`
          }
        />

        {!loading && (
          <ListaPagosPagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={pagosFiltrados.length}
            pageSize={ITEMS_PER_PAGE}
            onPageChange={setCurrentPage}
          />
        )}
      </div>
          </>
        ) : (
          <Suspense fallback={<EstadisticasSkeleton />}>
            <EstadisticasView pagos={pagos} loading={loading} error={error} onReload={loadPagos} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
